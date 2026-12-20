// Common deep links and keyboard navigation for the introductory and application lessons.
export function lessonNavigation(root: HTMLElement) {
  const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-panel]'));
  const mobile = root.querySelector<HTMLSelectElement>('[data-mobile-lesson]')!;
  const navigation = root.querySelectorAll<HTMLAnchorElement>('[data-lesson-link]');
  const top = root.querySelector<HTMLElement>('.exp-layout')!;
  const feedback = root.querySelector<HTMLElement>('[data-path-message]')!;
  let timer: number | undefined;
  new MutationObserver(()=>{
    if(!feedback.textContent) return;
    clearTimeout(timer);
    timer = window.setTimeout(()=>{ feedback.textContent=''; },3300);
  }).observe(feedback,{childList:true});
  function display(initial: boolean) {
    let id = '';
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const target = id ? document.getElementById(id) : null;
    const initialPanel = target?.id==='finish' ? panels[panels.length-1] : panels[0];
    const panel = target?.closest<HTMLElement>('[data-panel]') ?? (!target || initial ? initialPanel : null);
    if(!panel) return;
    panels.forEach(el=>el.hidden=el!==panel);
    mobile.value = panel.dataset.panel!;
    navigation.forEach(a=>{
      if (a.dataset.lessonLink===mobile.value) a.setAttribute('aria-current','step');
      else a.removeAttribute('aria-current');
    });
    if(!target) return;
    if(target instanceof HTMLDetailsElement) target.open=true;
    const rail=root.querySelector<HTMLElement>('.exp-rail');
    const current=root.querySelector<HTMLElement>('[aria-current="step"]');
    if(rail && current && current.offsetHeight && rail.scrollHeight > rail.clientHeight){
      const delta = current.getBoundingClientRect().bottom - rail.getBoundingClientRect().bottom;
      if(delta>0) rail.scrollTop+=delta+8;
      if(current.getBoundingClientRect().top<rail.getBoundingClientRect().top) rail.scrollTop=Math.max(0, current.offsetTop-38);
    }
    if (target === panel && !initial) panel.focus({preventScroll:true});
    requestAnimationFrame(()=>{
      if(target===panel) {
        if(initial) window.scrollTo({top:0,behavior:'instant'});
        else top.scrollIntoView({block:'start',behavior:'instant'});
      } else target.scrollIntoView({block:'start',behavior:'instant'});
    });
  }
  mobile.addEventListener('change',()=>{
    location.hash = mobile.value==='extensions'?'extensions':'level-'+mobile.value;
  });
  addEventListener('hashchange',()=>display(false));
  root.addEventListener('click',e=>{
    const anchor = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
    if(anchor && anchor.hash === location.hash && !e.metaKey && !e.ctrlKey) { e.preventDefault();display(false); }
    if(anchor?.hash==='#course-records') root.querySelector<HTMLDetailsElement>('[data-progress-controls]')?.setAttribute('open','');
    if(anchor?.hash==='#course-map') root.querySelector<HTMLDetailsElement>('#course-map')?.setAttribute('open','');
  });
  display(true);
}
