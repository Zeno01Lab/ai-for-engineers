// These optional labs have their own local checkpoints. They never award credit in the main course.
const prefix='ai-for-engineers.workshops.v1.';
export type WorkStatus = 'started' | 'done' | 'prior' | '';
const fallback=new Map<string,WorkStatus>();

export function readWork(id:string):WorkStatus{
  if(fallback.has(id))return fallback.get(id)!;
  try{
    const raw=localStorage.getItem(prefix+id);
    if(raw==='started'||raw==='done'||raw==='prior')return raw;
  }catch{/* This page can still be used when storage is disabled. */}
  return '';
}
export function recordWork(id:string,status:WorkStatus,confirmed=false){
  if((status==='done'||status==='prior')&&!confirmed)return false;
  try{
    if(status) localStorage.setItem(prefix+id,status);
    else localStorage.removeItem(prefix+id);
    fallback.delete(id);
    return true;
  }catch{
    fallback.set(id,status);
    return false;
  }
}

export function workshopResume(ids:string[]){
  const states=ids.map(readWork);
  const started=states.indexOf('started');
  return {fresh:states.every(s=>!s), index:started<0?states.indexOf(''):started};
}
