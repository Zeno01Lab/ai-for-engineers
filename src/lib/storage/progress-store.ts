import units from '../../data/learning-path.json' with {type:'json'};
import paths from '../../data/learning/paths.json' with {type:'json'};
import {emptyProfile,exportProfile,currentProfileKey,progressSnapshot,readSnapshot} from './progress.mjs';

export type LearningProfile={schemaVersion:number;unitStatus:Record<string,string>;selectedPath:string|null;updatedAt:string};
export type SaveResult='saved'|'memory'|'stale'|'protected'|'invalid';
type Snapshot=Record<'current'|'original'|'legacy',string|null>;

const reasons:Record<string,string>={
  'missing-path':'旧学习目标已不在当前课程目录中，单元记录仍可单独读取。',
  'invalid-path':'旧学习目标缺失或格式变化。',
  'unknown-units':'部分单元已不在当前目录中。',
  'invalid-status':'部分学习状态无法识别。',
  'legacy-items':'部分早期记录无法对应到现有单元。',
  timestamp:'旧时间标记无效，当前副本使用读取时间。',
  extra:'只读取了与课程进度有关的字段。',
  syntax:'保存的内容无法解析为 JSON。',
  shape:'没有找到可读取的单元记录表。',
  version:'进度版本无法识别。',
  'too-large':'进度超过本版可读的大小。'
};

let memory:LearningProfile=emptyProfile();
let seen:Snapshot|null=null;
let dirty=false;
let available=true;
let reading=readSnapshot({current:null,original:null,legacy:null},units,paths);
let notice='';

function same(a:Snapshot|null,b:Snapshot){
  return a!==null && a.current===b.current && a.original===b.original && a.legacy===b.legacy;
}

function load(snapshot:Snapshot){
  reading=readSnapshot(snapshot,units,paths);
  memory=reading.profile??emptyProfile();
  seen=snapshot;
  dirty=false;
  available=true;
  const count=Object.keys(memory.unitStatus).length;
  const reason=reading.issues.map((key:string)=>reasons[key]).join('');
  const skipped=reading.skipped?'另有 '+reading.skipped+' 条只保留在原件中。':'';
  notice='';
  if(reading.source==='original'||reading.source==='legacy'){
    const summary=!reading.profile?'可下载原件核对，或导入有效备份。':
      count===0 && !reading.skipped?'这份记录里没有单元状态。':'已读取 '+count+' 条单元记录。'+skipped;
    notice=reason+summary+'原记录只读，新进度另存。';
  }else if(reading.source==='current' && reason){
    notice=reason+'当前副本已保护，请先下载原件核对。';
  }
}

export function readLearningProgress():LearningProfile{
  if(dirty)return memory;
  try{
    const actual=progressSnapshot(localStorage);
    if(!same(seen,actual)||!available)load(actual);
  }catch{
    available=false;
  }
  return memory;
}

export function progressStorageStatus(){
  const protectedCopy=reading.source==='current' && reading.issues.length>0;
  let warning='';
  if(dirty)warning='新改动只在本页保留，请先导出当前记录。浏览器中的原件未改写。';
  else if(!available)warning='浏览器存储不可用，离开本页前请先导出新进度。';
  else if(!reading.profile || protectedCopy)warning=notice;
  return {
    persistent:available&&!dirty&&!protectedCopy,warning,notice,protectedCopy,
    hasOriginal:seen?.original!=null,hasLegacy:seen?.legacy!=null,
    canCopy:available && !dirty && seen?.current===null && !!reading.profile &&
      Object.keys(memory.unitStatus).length>0,
    canExport:!!(seen&&reading.profile)||dirty
  };
}

// Downloads are local and opt-in. Never pass unrecognized data to the page or diagnostics.
export function originalProgressText(slot:keyof Snapshot){
  if(!seen || (slot==='current'&&!progressStorageStatus().protectedCopy))return null;
  return seen[slot];
}

function notify(){dispatchEvent(new Event('learning-path-change'));}
const changed=():SaveResult=>{
  if(!dirty)readLearningProgress();
  notify();
  return 'stale';
};

export function saveLearningProgress(next:LearningProfile):SaveResult{
  if(!seen&&!dirty){
    // Access may have been blocked when the page opened. Show newly visible data first.
    readLearningProgress();
    if(seen)return changed();
  }
  if(progressStorageStatus().protectedCopy)return 'protected';
  let text:string;
  try{text=exportProfile(next,units,paths);}catch{return 'invalid';}
  try{
    const storage=localStorage;
    const before=progressSnapshot(storage);
    // A newer tab may have changed this record. Never write a stale copy over it.
    if(!same(seen,before))return changed();
    storage.setItem(currentProfileKey,text);
    const after=progressSnapshot(storage);
    if(after.current!==text){
      if(after.current!==before.current)return changed();
      throw Error('Storage did not retain the new copy');
    }
    load(after);
  }catch{
    memory=next;
    dirty=true;
    available=false;
    notify();
    return 'memory';
  }
  notify();
  return 'saved';
}

export function saveMessage(result:SaveResult,success:string){
  switch(result){
    case 'saved':return success;
    case 'memory':return '未能持久保存。请在离开本页前导出当前记录，原记录未覆盖。';
    case 'stale':return '本机记录已经变化。这次操作没有写入，请核对后再试。';
    case 'protected':return '当前副本无法完整读取，已停止写入。请先下载原件。';
    case 'invalid':return '未通过进度检查，没有写入。';
  }
}
