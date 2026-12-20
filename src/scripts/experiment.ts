import { lessonNavigation } from './lesson-nav';
import { evaluate, fmt, gradient, loss } from '../lib/print-lab.mjs';

function connectLab(form: HTMLFormElement) {
  const id = form.dataset.lab!;
  const message = form.querySelector<HTMLElement>('[data-feedback]')!;
  const input = (name:string) => form.elements.namedItem(name) as HTMLInputElement;
  const show = (selector:string, text:string) => { form.querySelector<HTMLElement>(selector)!.textContent = text; };
  const history = [0];
  const current = () => history[history.length-1];

  function draw() {
    form.querySelectorAll<HTMLInputElement>('input[type=range]').forEach(field => {
      const unit = field.name === 'rate' ? '' : field.name === 'overrun' || field.name === 'delay' ? ' 点' : ' 分钟';
      show('[data-out="'+field.name+'"]', field.value + unit);
    });
    if (id === 'first-step') {
      form.querySelector<HTMLElement>('.pair-chart')!.style.setProperty('--cut',((+input('limit').value-35)/35*100)+'%');
    } else if (id === 'first-category') {
      const value = +input('threshold').value;
      form.querySelectorAll<HTMLElement>('[data-decision]').forEach(cell=>{
        cell.textContent = Number(cell.dataset.decision)<=value ? '开机' : '推迟';
      });
    } else if (id === 'vectors') {
      const values = Array.from(form.querySelectorAll<HTMLInputElement>('[name=picks]:checked'), el =>
        el.dataset.number);
      show('[data-vector]', '[ '+values.join(', ')+' ]');
    } else if (id === 'gradient') {
      const b = current();
      show('[data-b]',fmt(b));show('[data-grad]',fmt(gradient(b)));show('[data-loss]',fmt(loss(b)));
      show('[data-formula]', fmt(b)+' − '+input('rate').value+' × ('+fmt(gradient(b))+')');
      const px = (v:number) => String((v+11)*37+32), py = (v:number) => String(170-loss(v)*7.8);
      form.querySelector('[data-trajectory]')!.setAttribute('points',history.map(x=>px(x)+','+py(x)).join(' '));
      const marker = form.querySelector('[data-position]')!;
      marker.setAttribute('cx',px(b)); marker.setAttribute('cy',py(b));
    } else if (id === 'neural-camp') {
      show('[data-net-x]',input('x').value);
    }
  }
  function clear() {
    message.textContent = '';
    delete message.dataset.result;
  }
  function changeSettings() {
    clear();
    form.querySelectorAll<HTMLInputElement>('input[type=number],input[type=radio],input[type=checkbox]').forEach(field => {
      if(field.type==='number') field.value=''; else field.checked=false;
    });
    draw();
  }
  form.addEventListener('input',e=>{
    const target = e.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (target.type==='range') { changeSettings();return; }
    clear();
    if (id==='first-step' && target.checked) {
      form.querySelectorAll<HTMLInputElement>('[name=picks]').forEach(box=>{
        if (box !== target && (target.value==='none'||box.value==='none')) box.checked=false;
      });
    }
    draw();
  });
  form.querySelector('[data-swap]')?.addEventListener('click',()=>{
    const a=input('overrun'), b=input('delay');
    [a.value,b.value]=[b.value,a.value];
    changeSettings();
  });
  form.addEventListener('reset',()=>{
    history.splice(1);
    form.querySelectorAll('details').forEach(d=>d.open=false);
    clear();
    requestAnimationFrame(draw);
  });
  form.addEventListener('submit',e=>{
    e.preventDefault();
    const fields = new FormData(form);
    const response = evaluate(id,{...Object.fromEntries(fields.entries()),picks:fields.getAll('picks')},current());
    if ('next' in response) {
      history.push(response.next);
      input('next').value='';
      draw();
    }
    message.dataset.result = response.ok ? 'ok' : 'retry';
    message.textContent = (response.ok?'答对了。':'再试一次。')+response.message;
    if (message.getBoundingClientRect().bottom > window.innerHeight) message.scrollIntoView({block:'nearest'});
  });
  form.querySelector<HTMLButtonElement>('button[type=submit]')!.disabled=false;
  addEventListener('pageshow',draw);
  draw();
}

const root = document.querySelector<HTMLElement>('[data-experiment]');
if (root) {
  lessonNavigation(root);
  root.querySelectorAll<HTMLFormElement>('[data-lab]').forEach(connectLab);
}
