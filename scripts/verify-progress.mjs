import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {emptyProfile,validateProfile,importProfile,exportProfile,migrateLegacy,readProfile,currentProfileKey,profileKey,legacyPathKey,selectPath,setUnitStatus,mergeProfile,resetProfile} from '../src/lib/storage/progress.mjs';
import {pathState} from '../src/lib/path-state.mjs';
const units=JSON.parse(await readFile('src/data/learning-path.json','utf8')),paths=JSON.parse(await readFile('src/data/learning/paths.json','utf8')),now='2026-10-10T04:00:00.000Z';
const state=p=>pathState(units,p.unitStatus),update=(p,id,status,checked=false)=>setUnitStatus(p,id,status,units,state(p),checked,now);
let p=emptyProfile(now);assert.equal(state(p).lit.size,0);p=update(p,'first-step','in_progress');assert.equal(state(p).lit.size,0);assert.equal(p.unitStatus['first-step'],'in_progress');assert.equal(update(p,'first-step','completed'),p);p=update(p,'first-step','completed',true);assert(state(p).lit.has('supervised'));
assert(paths.length>0,'At least one public path is required');
const records=structuredClone(p.unitStatus);for(const path of paths){p=selectPath(p,path.id,paths,now);assert.deepEqual(p.unitStatus,records);assert.deepEqual(importProfile(exportProfile(p,units,paths),units,paths),p);}
// Path switching remains covered when the release offers only one generic path.
const switchingPaths=[{id:'test-first-path'},{id:'test-second-path'}];let switched=selectPath(p,switchingPaths[0].id,switchingPaths,now);switched=selectPath(switched,switchingPaths[1].id,switchingPaths,now);assert.deepEqual(switched.unitStatus,records);assert.deepEqual(importProfile(exportProfile(switched,units,switchingPaths),units,switchingPaths),switched);
assert.throws(()=>validateProfile(switched,units,paths),'Unknown local path cannot be imported into a public path list');const transferable={...switched,selectedPath:null};assert.deepEqual(importProfile(exportProfile(transferable,units,paths),units,paths).unitStatus,records);
p=update(p,'first-prediction','completed',true);assert(state(p).lit.has('regression'));const undone=update(p,'first-step','not_started');assert.equal(state(undone).lit.size,0);assert(state(undone).pending.has('first-prediction'));assert.equal(undone.unitStatus['first-prediction'],'completed');p=update(undone,'first-step','completed',true);assert(state(p).lit.has('regression'));
const known=update(emptyProfile(now),'neural-camp','already_known',true);assert(state(known).lit.has('neural-networks'));assert(!state(known).lit.has('linear-algebra'));assert.equal(known.unitStatus['neural-camp'],'already_known');assert.equal(update(emptyProfile(now),'agent-route','completed',true).unitStatus['agent-route'],undefined);
const orphan={...emptyProfile(now),unitStatus:{'agent-route':'completed'}};assert(state(importProfile(exportProfile(orphan,units,paths),units,paths)).pending.has('agent-route'));assert.equal(state(orphan).lit.size,0);
const legacy=migrateLegacy('{"first-step":"done","neural-camp":"prior","unknown":"done"}',units,now);assert.equal(legacy.unitStatus['first-step'],'completed');assert.equal(legacy.unitStatus['neural-camp'],'already_known');assert.equal(Object.keys(legacy.unitStatus).length,2);
const store=new Map([[legacyPathKey,'{"first-step":"done"}'],['zeno-map-learning-v1','{"regression":3}']]);const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};const loaded=readProfile(storage,units,paths,now);assert(loaded.migrated);storage.setItem(profileKey,exportProfile(p,units,paths));assert.deepEqual(readProfile(storage,units,paths).profile,p);const reset=resetProfile(p,now);storage.setItem(profileKey,exportProfile(reset,units,paths));assert.equal(state(readProfile(storage,units,paths).profile).lit.size,0,'Reset must not remigrate old progress');assert.equal(storage.getItem('zeno-map-learning-v1'),'{"regression":3}');
const merge=mergeProfile(p,known,units,paths,now);assert(merge.unitStatus['first-step']&&merge.unitStatus['neural-camp']);assert.deepEqual(importProfile(exportProfile(reset,units,paths),units,paths),reset);
for(const change of [q=>q.schemaVersion=2,q=>q.unitStatus=[],q=>q.unitStatus['missing']='completed',q=>q.unitStatus['first-step']='<img src=x onerror=alert(1)>',q=>q.selectedPath='not-a-path',q=>q.updatedAt='bad',q=>q.privateNotes='unexpected']){const q=structuredClone(p);change(q);assert.throws(()=>validateProfile(q,units,paths));}
assert.throws(()=>importProfile('x'.repeat(200001),units,paths));assert.throws(()=>importProfile('{"schemaVersion":1,"unitStatus":{"__proto__":"completed"},"selectedPath":null,"updatedAt":"2026-10-10T04:00:00Z"}',units,paths));assert.throws(()=>readProfile({getItem:()=>'{bad'},units,paths));
console.log('PASS: four statuses, explicit checkpoints, refresh, shared path switching, legacy migration, safe import/export/merge, undo/reset, blocked completions and independent ability self-assessments.');

// Use an in-memory adapter. Never read or change a learner's browser during these checks.
const previousStorage=globalThis.localStorage,previousDispatch=globalThis.dispatchEvent;
const writes=[];
let notifications=0,failWrite=false,failRead=false;
globalThis.localStorage={
  getItem:k=>{if(failRead)throw new DOMException('Blocked','SecurityError');return store.get(k)??null;},
  setItem:(k,v)=>{
    assert.equal(k,currentProfileKey,'An original slot must never be written');
    if(failWrite)throw new DOMException('Quota exceeded','QuotaExceededError');
    writes.push(k);
    store.set(k,v);
  }
};
globalThis.dispatchEvent=()=>{notifications++;return true;};
const actual=await import('../src/lib/storage/progress-store.ts');
const read=actual.readLearningProgress,save=actual.saveLearningProgress,status=actual.progressStorageStatus;
const original=store.get(profileKey),early=store.get(legacyPathKey);
failRead=true;
assert.deepEqual(read().unitStatus,{});
assert.equal(status().canExport,false);
failRead=false;
assert.equal(save(p),'stale','Never save over a record hidden at startup');
assert.deepEqual(read(),reset);
assert.equal(writes.length,0);
assert.equal(save(p),'saved');
assert.deepEqual(read(),p);
assert.equal(store.get(profileKey),original);
assert.equal(store.get(legacyPathKey),early);

failWrite=true;
const activeReading=update(p,'chance','in_progress');
assert.equal(save(activeReading),'memory');
assert.deepEqual(read(),activeReading,'A failed write must keep this page session');
assert.equal(status().persistent,false);
assert.equal(store.get(currentProfileKey),exportProfile(p,units,paths));
failWrite=false;
assert.equal(save(activeReading),'saved');
assert.equal(status().persistent,true);
assert.deepEqual(importProfile(store.get(currentProfileKey),units,paths),activeReading);

// A valid current copy takes precedence, including a deliberate reset.
store.set(profileKey,'{bad');
assert.deepEqual(read(),activeReading);
assert.equal(actual.originalProgressText('original'),'{bad');
assert.equal(save(reset),'saved');
assert.deepEqual(read(),reset);
assert.equal(store.get(profileKey),'{bad');
store.delete(currentProfileKey);
assert.deepEqual(read().unitStatus,{});
assert(status().warning.includes('JSON'));
assert.equal(status().canExport,false,'Do not export a fabricated empty profile');
assert.equal(save(p),'saved');
assert.equal(store.get(profileKey),'{bad','Malformed source must survive the next save');
assert.equal(actual.originalProgressText('original'),'{bad');

// If the new slot itself cannot be read, reject writes to it.
store.set(currentProfileKey,'invalid copy');
read();
assert(status().protectedCopy);
assert.equal(save(p),'protected');
assert.equal(store.get(currentProfileKey),'invalid copy');
assert.equal(actual.originalProgressText('current'),'invalid copy');
store.delete(currentProfileKey);

const retired='retired-test-path';
const goalOnly=JSON.stringify({...emptyProfile(now),selectedPath:retired});
store.set(profileKey,goalOnly);
assert.deepEqual(read().unitStatus,{});
assert(status().notice.includes('没有单元状态'));
assert.equal(status().canCopy,false);
assert.equal(store.get(profileKey),goalOnly);
const knownRecords={'first-step':'completed','first-prediction':'in_progress','neural-camp':'already_known','vectors':'not_started'};
const obsolete={...emptyProfile(now),selectedPath:retired,unitStatus:knownRecords};
const raw=' '+JSON.stringify(obsolete,null,3)+'\r\n';
store.set(profileKey,raw);
const beforeReads=writes.length;
for(let i=0;i<5;i++){
  const view=read();
  assert.equal(view.selectedPath,null);
  assert.deepEqual(view.unitStatus,knownRecords);
  assert.equal(view.updatedAt,now);
  assert(status().canCopy);
  assert(status().notice.includes('旧学习目标'));
  assert(!JSON.stringify(status()).includes(retired));
}
assert.equal(writes.length,beforeReads);
assert.throws(()=>importProfile(raw,units,paths),'Manual import stays strict');
assert.equal(save(read()),'saved');
assert.equal(status().canCopy,false);
assert.equal(actual.originalProgressText('original'),raw);
assert.deepEqual(read().unitStatus,knownRecords);
assert.equal(save(resetProfile(read(),now)),'saved');
assert.equal(store.get(profileKey),raw);
assert.equal(store.get(legacyPathKey),early);
assert.deepEqual(read().unitStatus,{});
assert.equal(store.get('zeno-map-learning-v1'),'{"regression":3}');

// Simulate another tab saving a different copy after the first tab painted.
const stale=read();
store.set(currentProfileKey,exportProfile(p,units,paths));
assert.equal(save(stale),'stale');
assert.deepEqual(read(),p);
assert.equal(store.get(currentProfileKey),exportProfile(p,units,paths));
assert.equal(store.get(profileKey),raw);
store.delete(currentProfileKey);
read();
store.set(currentProfileKey,exportProfile(known,units,paths));
assert.equal(save(stale),'stale');
assert.deepEqual(read(),known);

store.delete(currentProfileKey);
const mixed={...obsolete,unitStatus:{...knownRecords,'missing-unit':'completed','chance':'invented'},other:'discarded'};
const mixedText=JSON.stringify(mixed);
store.set(profileKey,mixedText);
assert.deepEqual(read().unitStatus,knownRecords);
assert(status().notice.includes('2 条只保留在原件'));
assert(!JSON.stringify(status()).includes('missing-unit'));
assert.throws(()=>importProfile(mixedText,units,paths));
assert.equal(save(read()),'saved');
assert.equal(store.get(profileKey),mixedText);
assert.equal(store.get(currentProfileKey).includes('discarded'),false);
assert.equal(store.get(currentProfileKey).includes(retired),false);
assert.deepEqual(importProfile(store.get(currentProfileKey),units,paths).unitStatus,knownRecords);

store.delete(currentProfileKey);
for(const broken of ['[]','null','{}','x'.repeat(200001),JSON.stringify({...obsolete,schemaVersion:2}),JSON.stringify({...obsolete,unitStatus:[]})]){
  store.set(profileKey,broken);
  assert.deepEqual(read().unitStatus,{});
  assert(status().warning);
  assert(!status().canCopy);
  assert.equal(actual.originalProgressText('original'),broken);
}
store.set(profileKey,'{"schemaVersion":1,"unitStatus":{"__proto__":"completed","first-step":"in_progress"},"selectedPath":null,"updatedAt":"bad"}');
assert.deepEqual(read().unitStatus,{'first-step':'in_progress'});
assert.equal({}.completed,undefined);
assert(status().notice.includes('时间'));
store.delete(profileKey);
assert.deepEqual(read().unitStatus,{'first-step':'completed'});
assert.equal(actual.originalProgressText('legacy'),early);
failRead=true;
assert.equal(read().unitStatus['first-step'],'completed');
assert.equal(status().persistent,false);
failRead=false;
assert.deepEqual(read().unitStatus,{'first-step':'completed'});
assert.equal(status().persistent,true);
assert(notifications>=4);
assert(writes.every(k=>k===currentProfileKey));

const allStates=['not_started','in_progress','completed','already_known'];
let variants=0;
for(const path of [null,...paths.map(p=>p.id)])for(const unit of units)for(const st of allStates){
  const good={...emptyProfile(now),selectedPath:path,unitStatus:{[unit.id]:st}};
  const text=exportProfile(good,units,paths);
  store.set(profileKey,text);
  assert.deepEqual(read(),good);
  assert.equal(store.get(profileKey),text);
  assert.equal(status().warning,'');
  variants++;
}
globalThis.localStorage=previousStorage;
globalThis.dispatchEvent=previousDispatch;
console.log('PASS: '+variants+' progress round-trips, retired goals, partial records, strict imports, untouched originals, quota, blocked storage and stale tab guards.');
