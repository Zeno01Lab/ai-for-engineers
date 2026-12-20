import {labCards,checkField} from '../lib/workshop-labs';
import {scenarios,advance,replayLines,replayMarkdown} from '../lib/workshop-sim';
import { lessonNavigation } from './lesson-nav';
import {readWork,recordWork,workshopResume} from '../lib/workshop-progress';

const element=<K extends keyof HTMLElementTagNameMap>(tag:K,value?:string)=>{
  const node=document.createElement(tag);
  if(value!==undefined) node.textContent=value;
  return node;
};
function connectActivity(host:HTMLElement){
  const id=host.dataset.activity!;
  const cards=labCards(id), runs=scenarios(id);
  const feedback=host.querySelector<HTMLElement>('[data-feedback]')!;
  const forms=Array.from(host.querySelectorAll<HTMLFormElement>('[data-activity-card]'));
  const buttons=Array.from(host.querySelectorAll<HTMLButtonElement>('[data-variant]'));
  const reset=host.querySelector<HTMLButtonElement>('[data-work-reset]')!;
  const stepNums=runs.map(()=>0);
  let current=0;
  const show=(message:string,good:boolean)=>{
    feedback.textContent=message;
    feedback.dataset.result=good?'ok':'retry';
    if(message && feedback.getBoundingClientRect().bottom>innerHeight) feedback.scrollIntoView({block:'nearest'});
  };
  function clear(){
    feedback.textContent='';
    delete feedback.dataset.result;
    host.querySelectorAll('[aria-invalid]').forEach(n=>n.removeAttribute('aria-invalid'));
  }
  forms.forEach((form,i)=>{
    const card=cards[i];
    const request=form.querySelector<HTMLButtonElement>('[data-request]');
    const reply=form.querySelector<HTMLElement>('[data-reply]');
    const dataField=(j:number)=>form.querySelector<HTMLInputElement|HTMLTextAreaElement>('[name="field'+j+'"]')!;
    const values=(j:number)=>new FormData(form).getAll('field'+j).map(String);
    function clearReply(){
      if(!reply)return;
      reply.hidden=true;
      reply.textContent='';
      form.querySelectorAll<HTMLInputElement>('[data-choice] input').forEach(n=>n.checked=false);
    }
    form.addEventListener('input',e=>{
      clear();
      if(e.target instanceof HTMLTextAreaElement)clearReply();
    });
    form.addEventListener('reset',clearReply);
    if(request && reply){
      request.disabled=false;
      request.addEventListener('click',()=>{
        clear();
        const reason=checkField(card.fields[0],values(0));
        if(reason){dataField(0).setAttribute('aria-invalid','true');show('未发送。'+reason,false);return;}
        reply.hidden=false;
        reply.textContent='模拟返回\n'+JSON.stringify(JSON.parse(card.response!),null,2);
        if(reply.getBoundingClientRect().bottom>innerHeight)reply.scrollIntoView({block:'nearest'});
      });
    }
    form.addEventListener('submit',e=>{
      e.preventDefault();
      clear();
      for(let j=0;j<card.fields.length;j++){
        if(j===1 && reply?.hidden){show('请求内容正确，请点击“发送模拟查询”后再判断回包。',false);return;}
        const reason=checkField(card.fields[j],values(j));
        if(reason){
          dataField(j).setAttribute('aria-invalid','true');
          show('再试一次。'+reason,false);
          return;
        }
      }
      show('答对了。'+card.result,true);
    });
    form.querySelector<HTMLButtonElement>('button[type=submit]')!.disabled=false;
  });

  const simulation=host.querySelector<HTMLElement>('[data-simulation]');
  function saveReplay(all:boolean){
    const selected=all?runs:[runs[current]];
    if(selected.some(run=>stepNums[runs.indexOf(run)]!==run.steps.length))return;
    const url=URL.createObjectURL(new Blob([replayMarkdown(selected)],{type:'text/markdown;charset=utf-8'}));
    const a=element('a');
    a.href=url;
    a.download='practice-'+id+'-'+(all?'all':current+1)+'.md';
    a.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),1500);
  }
  simulation?.querySelector('[data-replay-download]')?.addEventListener('click',()=>saveReplay(false));
  simulation?.querySelector('[data-replay-bundle]')?.addEventListener('click',()=>saveReplay(true));
  function paintRun(focus=false){
    if(!simulation)return;
    const run=runs[current], cursor=stepNums[current];
    const history=simulation.querySelector<HTMLOListElement>('[data-history]')!;
    const done=run.steps.slice(0,cursor);
    const spent=done.reduce((sum,s)=>sum+s.spent,0);
    const step=run.steps[cursor];
    const pane=simulation.querySelector<HTMLElement>('[data-step]')!;
    const download=simulation.querySelector<HTMLButtonElement>('[data-replay-download]')!;
    const doneCount=runs.filter((r,i)=>stepNums[i]===r.steps.length).length;
    const counter=simulation.querySelector<HTMLElement>('[data-run-count]')!;
    counter.hidden=false;
    counter.textContent='本页已走完 '+doneCount+' / '+runs.length+' 个情境。'+
      (doneCount===runs.length?'可合并下载全部模拟记录。':'切换情境会保留步骤，刷新后清空。');
    buttons.forEach((b,i)=>b.toggleAttribute('data-solved',stepNums[i]===runs[i].steps.length));
    simulation.querySelector<HTMLButtonElement>('[data-replay-bundle]')!.hidden=doneCount!==runs.length;
    simulation.querySelector<HTMLElement>('[data-sim-intro]')!.textContent=run.intro;
    simulation.querySelector<HTMLElement>('.ws-monitor')!.hidden=false;
    simulation.querySelector<HTMLElement>('[data-counter]')!.textContent=step?'第 '+(cursor+1)+' / '+run.steps.length+' 步':'模拟结束';
    simulation.querySelector<HTMLElement>('[data-budget]')!.textContent=(id==='acquire'?'试验':'调用')+'剩余 '+(run.budget-spent)+' / '+run.budget;
    history.replaceChildren();
    const lines=replayLines(run,cursor);
    for(const item of lines)history.append(element('li',item));
    pane.replaceChildren();
    download.hidden=!!step;
    if(!step){
      show('本轮完成。'+run.conclusion,true);
      if(focus)download.focus({preventScroll:true});
      return;
    }
    const heading=element('h4',step.title);
    heading.tabIndex=-1;
    pane.append(heading,element('p',step.prompt));
    if(step.table){
      const table=element('table');
      table.setAttribute('aria-label',step.title);
      const head=element('thead'),body=element('tbody');
      step.table.forEach((cells,i)=>{
        const tr=element('tr');
        cells.forEach((cell,j)=>{
          const th=!i||!j, td=element(th?'th':'td',String(cell));
          if(th)td.scope=i?'row':'col';
          tr.append(td);
        });
        (i?body:head).append(tr);
      });
      table.append(head,body);pane.append(table);
    }
    if(step.note){const note=element('p',step.note);note.className='ws-note';pane.append(note);}
    const actions=element('div');actions.className='ws-actions';
    for(const c of step.choices){
      const button=element('button',c.label);
      button.type='button';
      button.addEventListener('click',()=>{
        if(runs[current]!==run||stepNums[current]!==cursor)return;
        const result=advance(run,cursor,c.key);
        if(!result.ok){show('请再判断。'+result.message,false);return;}
        clear();
        stepNums[current]=result.index;
        paintRun(true);
      });
      actions.append(button);
    }
    pane.append(actions);
    if(focus){
      heading.focus({preventScroll:true});
      if(actions.getBoundingClientRect().bottom>innerHeight || heading.getBoundingClientRect().top<76){
        (history.lastElementChild??heading).scrollIntoView({block:'start'});
      }
    }
  }

  function select(i:number){
    current=i;
    clear();
    buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
    forms.forEach((form,k)=>form.hidden=k!==i);
    paintRun();
  }
  buttons.forEach((b,i)=>b.addEventListener('click',()=>select(i)));
  const picker=host.querySelector<HTMLElement>('.ws-switch');
  if(picker)picker.hidden=false;
  reset.hidden=false;
  reset.addEventListener('click',()=>{
    forms[current]?.reset();
    if(simulation)stepNums[current]=0;
    host.querySelectorAll('details').forEach(d=>d.open=false);
    select(current);
  });
  select(0);
}

function checkpoints(root:HTMLElement){
  const panels=Array.from(root.querySelectorAll<HTMLElement>('[data-panel]'));
  const badge=root.querySelector<HTMLElement>('[data-count]')!;
  const next=root.querySelector<HTMLAnchorElement>('[data-next]')!;
  const meter=root.querySelector<HTMLProgressElement>('progress')!;
  const alert=root.querySelector<HTMLElement>('[data-path-message]')!;
  const links=Array.from(root.querySelectorAll<HTMLElement>('[data-lesson-link]'));
  const options=Array.from(root.querySelectorAll<HTMLOptionElement>('[data-mobile-lesson] option'));
  const saveLabels=options.map(o=>o.textContent);
  const labels={'':'未记录',started:'学习中',done:'已完成',prior:'已有基础'};
  function paint(){
    let covered=0;
    const {index:firstOpen,fresh}=workshopResume(panels.map(p=>p.dataset.panel!));
    panels.forEach((panel,i)=>{
      const status=readWork(panel.dataset.panel!);
      const isDone=status==='done'||status==='prior';
      const check=panel.querySelector<HTMLInputElement>('[data-review]')!;
      if(isDone)covered++;
      links[i].dataset.state=isDone?'done':status==='started'?'in-progress':'';
      options[i].textContent=(isDone?'✓ ':status==='started'?'· ':'')+saveLabels[i];
      panel.querySelector<HTMLElement>('[data-current-status]')!.textContent=labels[status];
      if(isDone)check.checked=true;
      check.disabled=isDone;
      panel.querySelectorAll<HTMLButtonElement>('[data-save-status]').forEach(btn=>{
        const action=btn.dataset.saveStatus;
        btn.hidden=action==='undo'?!status:isDone||action===status;
        btn.disabled=(action==='done'||action==='prior')&&!check.checked;
      });
    });
    badge.textContent='已覆盖 '+covered+' / '+panels.length;
    meter.value=covered;
    next.textContent=fresh?'从第一关开始':firstOpen<0?'查看结课任务':'继续 · '+(firstOpen+1).toString().padStart(2,'0');
    next.href=firstOpen<0?'#finish':links[firstOpen].getAttribute('href')!;
  }
  panels.forEach(panel=>{
    const check=panel.querySelector<HTMLInputElement>('[data-review]')!;
    check.addEventListener('change',paint);
    panel.querySelectorAll<HTMLButtonElement>('[data-save-status]').forEach(btn=>{
      btn.addEventListener('click',()=>{
        const action=btn.dataset.saveStatus;
        const status=action==='undo'?'':action;
        if(status!=='done'&&status!=='prior'&&status!=='started'&&status!=='')return;
        if((status==='done'||status==='prior')&&!check.checked)return;
        const ok=recordWork(panel.dataset.panel!,status,check.checked);
        if(!status)check.checked=false;
        paint();
        alert.textContent=ok?(status?'进度已记在本机。':'已撤销本关记录。'):'浏览器限制了存储，本次进度只在当前页面有效。';
      });
    });
  });
  paint();addEventListener('storage',paint);addEventListener('pageshow',paint);
}

const workshop=document.querySelector<HTMLElement>('[data-workshop]');
if(workshop){
  lessonNavigation(workshop);
  workshop.querySelectorAll<HTMLElement>('[data-activity]').forEach(connectActivity);
  checkpoints(workshop);
}
