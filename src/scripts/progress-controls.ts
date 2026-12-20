import units from '../data/learning-path.json';
import {pathState} from '../lib/path-state.mjs';
import paths from '../data/learning/paths.json';
import {
  readLearningProgress,saveLearningProgress,progressStorageStatus,originalProgressText,
  saveMessage,type LearningProfile
} from '../lib/storage/progress-store';
import {exportProfile,importProfile,mergeProfile,selectPath,resetProfile} from '../lib/storage/progress.mjs';

function download(text:string,filename:string){
  const file=new Blob([text],{type:'application/json;charset=utf-8'});
  const url=URL.createObjectURL(file);
  const link=document.createElement('a');
  link.href=url;
  link.download=filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1200);
}

const root=document.querySelector<HTMLElement>('[data-progress-controls]');
if(root){
  const select=root.querySelector<HTMLSelectElement>('[data-progress-path]')!;
  const open=root.querySelector<HTMLAnchorElement>('[data-progress-open]')!;
  const feedback=root.querySelector<HTMLElement>('[data-progress-feedback]')!;
  const reset=root.querySelector<HTMLButtonElement>('[data-progress-reset]')!;
  const restore=root.querySelector<HTMLButtonElement>('[data-progress-restore]')!;
  const panel=root.querySelector<HTMLElement>('[data-progress-recovery]')!;
  const headline=root.querySelector<HTMLElement>('[data-preserved-title]')!;
  const note=root.querySelector<HTMLElement>('[data-preserved-note]')!;
  const copy=root.querySelector<HTMLButtonElement>('[data-progress-copy]')!;
  const originals=root.querySelectorAll<HTMLButtonElement>('[data-original-slot]');
  const portable=root.querySelector<HTMLButtonElement>('[data-progress-export]')!;
  const input=root.querySelector<HTMLInputElement>('[data-progress-import]')!;
  const mode=root.querySelector<HTMLSelectElement>('[data-progress-import-mode]')!;
  const resetText=reset.textContent;
  let armed=false,backup:LearningProfile|null=null;
  let view=readLearningProgress();

  function disarm(){
    armed=false;
    reset.textContent=resetText;
    backup=null;
    restore.hidden=true;
  }

  function paint(){
    view=readLearningProgress();
    select.value=view.selectedPath||'';
    open.href=select.selectedOptions[0]?.dataset.url||open.href;
    const state=pathState(units,view.unitStatus);
    const status=progressStorageStatus();
    const slots={original:status.hasOriginal,legacy:status.hasLegacy,current:status.protectedCopy};
    panel.hidden=!Object.values(slots).some(Boolean);
    headline.textContent=status.protectedCopy?'已暂停写入，原件保留':'旧记录已保留';
    note.textContent=status.warning||status.notice||'当前进度和旧记录分开存放。导出当前记录可用于换设备或恢复。';
    originals.forEach(button=>button.hidden=!slots[button.dataset.originalSlot as keyof typeof slots]);
    copy.hidden=!status.canCopy;
    portable.disabled=!status.canExport;
    select.disabled=input.disabled=mode.disabled=reset.disabled=status.protectedCopy;
    document.querySelectorAll<HTMLElement>('[data-curated-path-count]').forEach(el=>{
      const path=paths.find(p=>p.id===el.dataset.curatedPathCount);
      if(path)el.textContent=path.unitIds.filter(id=>state.active.has(id)).length+'/'+path.unitIds.length+' covered · 已覆盖';
    });
  }

  const commit=(next:LearningProfile,success:string)=>{
    const result=saveLearningProgress(next);
    paint();
    feedback.textContent=saveMessage(result,success);
    return result;
  };
  copy.addEventListener('click',()=>{
    if(!progressStorageStatus().canCopy)return;
    commit(view,'已另存并回读核对。旧记录原件仍然保留。');
  });
  for(const button of originals)button.addEventListener('click',()=>{
    const slot=button.dataset.originalSlot;
    if(slot!=='original'&&slot!=='legacy'&&slot!=='current')return;
    const raw=originalProgressText(slot);
    if(raw===null)return;
    download(raw,'ai-for-engineers-'+slot+'-backup.json');
    feedback.textContent='已请求下载未经改写的原件。文件仅供个人保管。';
  });
  select.addEventListener('change',()=>{
    commit(selectPath(view,select.value||null,paths),'目标已保存，其他路线的单元记录保留。');
  });
  portable.addEventListener('click',()=>{
    if(!progressStorageStatus().canExport)return;
    download(exportProfile(view,units,paths),'ai-for-engineers-progress.json');
    feedback.textContent='已请求导出当前进度，文件仅供个人保管。';
  });
  input.addEventListener('change',async()=>{
    const file=input.files?.[0];
    if(!file)return;
    const before=view;
    const replace=mode.value==='replace';
    try{
      if(file.size>200000)throw Error('File too large');
      const incoming=importProfile(await file.text(),units,paths);
      if(view!==before){feedback.textContent=saveMessage('stale','');return;}
      const next=replace?incoming:mergeProfile(view,incoming,units,paths);
      commit(next,'已验证并导入当前副本。缺少先修的完成记录会标为待复核。');
    }catch{
      feedback.textContent='导入失败。请使用从当前课程导出的进度 JSON。原记录保留。';
    }finally{input.value='';}
  });
  reset.addEventListener('click',()=>{
    if(!armed){
      armed=true;
      reset.textContent='再点击确认清空当前进度';
      feedback.textContent='只清空当前副本，保留旧记录和能力自评。可立即撤销。';
      return;
    }
    const before=view;
    const result=commit(resetProfile(before),'当前进度已清空，可立即撤销。');
    if(result==='saved'||result==='memory'){
      backup=before;
      restore.hidden=false;
    }
  });
  restore.addEventListener('click',()=>{
    if(backup)commit(backup,'已恢复清空前的进度。');
  });
  addEventListener('storage',()=>{disarm();feedback.textContent='';paint();});
  addEventListener('learning-path-change',()=>{disarm();feedback.textContent='';paint();});
  addEventListener('pageshow',()=>{disarm();paint();});
  // Opening a course, even a different path, is strictly read-only.
  paint();
}
