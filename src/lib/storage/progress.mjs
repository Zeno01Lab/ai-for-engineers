export const profileKey='ai-for-engineers.progress.v1';
export const legacyPathKey='zeno-learning-path-v1';
// The two earlier slots are immutable inputs. Keep the portable file schema at v1.
export const currentProfileKey='ai-for-engineers.progress.current.v1';
const statuses=new Set(['not_started','in_progress','completed','already_known']);
const plain=value=>!!value&&typeof value==='object'&&!Array.isArray(value)&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
export function emptyProfile(now=new Date().toISOString()){return{schemaVersion:1,unitStatus:{},selectedPath:null,updatedAt:now};}
export function validateProfile(value,units,paths){
 const fail=message=>{throw Error(message);};
 if(!plain(value))fail('Progress must be a JSON object.');
 const keys=['schemaVersion','unitStatus','selectedPath','updatedAt'];if(Object.keys(value).length!==keys.length||keys.some(k=>!Object.hasOwn(value,k)))fail('Unknown or missing progress fields.');
 if(value.schemaVersion!==1)fail('Unsupported progress schema version.');if(!plain(value.unitStatus))fail('Invalid unit status object.');
 const ids=new Set(units.map(u=>u.id));for(const[id,status]of Object.entries(value.unitStatus))if(!ids.has(id)||!statuses.has(status))fail('Unknown unit ID or status: '+id);
 if(value.selectedPath!==null&&!paths.some(p=>p.id===value.selectedPath))fail('Unknown selected learning path.');
 if(typeof value.updatedAt!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(value.updatedAt)||!Number.isFinite(Date.parse(value.updatedAt)))fail('Invalid progress timestamp.');
 return{schemaVersion:1,unitStatus:Object.fromEntries(Object.entries(value.unitStatus)),selectedPath:value.selectedPath,updatedAt:value.updatedAt};
}
export function importProfile(text,units,paths){if(typeof text!=='string'||text.length>200000)throw Error('Progress file is too large.');return validateProfile(JSON.parse(text),units,paths);}
export function exportProfile(profile,units,paths){return JSON.stringify(validateProfile(profile,units,paths),null,2)+'\n';}
export function migrateLegacy(text,units,now=new Date().toISOString()){
 const profile=emptyProfile(now);let input;try{input=JSON.parse(text);}catch{return profile;}if(!plain(input))return profile;const ids=new Set(units.map(u=>u.id));for(const[id,status]of Object.entries(input))if(ids.has(id)&&['done','prior'].includes(status))profile.unitStatus[id]=status==='done'?'completed':'already_known';return profile;
}
// Only the local reader may reconcile catalog drift. File imports still use validateProfile.
// Never put an unknown path, unit ID, status, or JSON error excerpt into the UI.
export function inspectLocalRecord(raw,units,paths,now=new Date().toISOString(),legacy=false){
 const issues=[];
 const fail=issue=>({profile:null,issues:[issue],skipped:0});
 if(raw.length>200000)return fail('too-large');
 let value;
 try{value=JSON.parse(raw);}catch{return fail('syntax');}
 if(!plain(value))return fail('shape');
 if(legacy){
   const profile=migrateLegacy(raw,units,now);
   const skipped=Object.keys(value).length-Object.keys(profile.unitStatus).length;
   return {profile,issues:skipped?['legacy-items']:[],skipped};
 }
 if(value.schemaVersion!==1)return fail('version');
 if(!plain(value.unitStatus))return fail('shape');

 const ids=new Set(units.map(u=>u.id));
 const kept=[];
 let unknown=0,invalid=0;
 for(const [id,status] of Object.entries(value.unitStatus)){
   if(!ids.has(id))unknown++;
   else if(!statuses.has(status))invalid++;
   else kept.push([id,status]);
 }
 if(unknown)issues.push('unknown-units');
 if(invalid)issues.push('invalid-status');
 const selected=paths.some(p=>p.id===value.selectedPath)?value.selectedPath:null;
 if(value.selectedPath!==null && !selected)issues.push(
   typeof value.selectedPath==='string' && value.selectedPath.length?'missing-path':'invalid-path'
 );
 const dated=typeof value.updatedAt==='string' && /^\d{4}-\d{2}-\d{2}T/.test(value.updatedAt) && Number.isFinite(Date.parse(value.updatedAt));
 if(!dated)issues.push('timestamp');
 if(Object.keys(value).some(key=>!['schemaVersion','unitStatus','selectedPath','updatedAt'].includes(key)))issues.push('extra');
 const profile=validateProfile({
   schemaVersion:1,unitStatus:Object.fromEntries(kept),selectedPath:selected,
   updatedAt:dated?value.updatedAt:now
 },units,paths);
 return {profile,issues,skipped:unknown+invalid};
}

export function progressSnapshot(storage){
 return {
   current:storage.getItem(currentProfileKey),
   original:storage.getItem(profileKey),
   legacy:storage.getItem(legacyPathKey)
 };
}

export function readSnapshot(snapshot,units,paths,now=new Date().toISOString()){
 const source=snapshot.current!==null?'current':snapshot.original!==null?'original':snapshot.legacy!==null?'legacy':'empty';
 if(source==='empty')return {profile:emptyProfile(now),source,issues:[],skipped:0,migrated:false};
 const result=inspectLocalRecord(snapshot[source],units,paths,now,source==='legacy');
 return {...result,source,migrated:source==='legacy'};
}

export function readProfile(storage,units,paths,now=new Date().toISOString()){
 const result=readSnapshot(progressSnapshot(storage),units,paths,now);
 if(!result.profile)throw Error('Unreadable saved progress: '+result.issues[0]);
 return result;
}
export function mergeProfile(current,incoming,units,paths,now=new Date().toISOString()){validateProfile(current,units,paths);validateProfile(incoming,units,paths);return validateProfile({...current,unitStatus:{...current.unitStatus,...incoming.unitStatus},selectedPath:incoming.selectedPath??current.selectedPath,updatedAt:now},units,paths);}
export function selectPath(profile,pathId,paths,now=new Date().toISOString()){if(pathId!==null&&!paths.some(p=>p.id===pathId))throw Error('Unknown learning path.');return{...profile,selectedPath:pathId,updatedAt:now};}
export function resetProfile(profile,now=new Date().toISOString()){return{...emptyProfile(now),selectedPath:profile.selectedPath};}
export function setUnitStatus(profile,id,status,units,state,checked=false,now=new Date().toISOString()){
 if(!units.some(u=>u.id===id)||!statuses.has(status))return profile;
 if(status==='completed'&&(!checked||!state.ready.has(id)))return profile;
 if(status==='already_known'&&(!checked||state.active.has(id)))return profile;
 const unitStatus={...profile.unitStatus};if(status==='not_started')delete unitStatus[id];else unitStatus[id]=status;
 return{...profile,unitStatus,updatedAt:now};
}
