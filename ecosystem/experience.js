import { drawScenes } from './scenes.js';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const intro=document.querySelector('#entrance');
const main=document.querySelector('#universe');
let timer;
function animateExit(link, element) {
  element.classList.add('depart');
  document.body.classList.add('launching');
  setTimeout(()=>location.assign(link.href), reduced.matches?0:900);
}
document.querySelectorAll('.launch,[data-return]').forEach(link=>link.addEventListener('click',e=>{
  if(e.altKey || e.ctrlKey || e.shiftKey || e.metaKey || e.button!==0) return;
  e.preventDefault();
  if(!document.body.classList.contains('launching')) animateExit(link,link.closest('article') || document.body);
}));
const preview = document.querySelector('#project-preview');
if (preview) {
  for (const button of document.querySelectorAll('.preview-open')) {
    button.addEventListener('click', () => {
      const card = button.closest('.card');
      preview.querySelector('#preview-role').textContent = card.querySelector('.kicker').textContent;
      preview.querySelector('#preview-title').textContent = button.textContent;
      preview.querySelector('#preview-detail').textContent = button.dataset.preview;
      const action = card.querySelector('.launch,small').cloneNode(true);
      if (action.matches('a')) action.addEventListener('click', event => {
        if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey || event.button !== 0) return;
        event.preventDefault();
        preview.close();
        animateExit(action, card);
      });
      preview.querySelector('#preview-action').replaceChildren(action);
      preview.showModal();
    });
  }
}
window.addEventListener('pageshow',()=>{
  document.body.classList.remove('launching','depart');
  document.querySelectorAll('.depart').forEach(el=>el.classList.remove('depart'));
});
if(intro){
  const video=document.querySelector('#horizon-video');
  const remember=document.querySelector('#remember');
  try { remember.checked=localStorage.getItem('sheety-skip')==='yes'; } catch {}
  function reveal(focus=true){
    clearTimeout(timer);
    intro.classList.remove('entering');
    intro.hidden=true;
    main.hidden=false;
    video?.pause();
    document.body.classList.add('inside');
    if(focus) main.focus({preventScroll:true});
    window.scrollTo(0,0);
    drawScenes();
  }
  function showEntrance(){
    clearTimeout(timer);
    document.body.classList.remove('inside');
    intro.classList.remove('entering');
    intro.hidden=false;
    main.hidden=true;
    if(video && !reduced.matches && !navigator.connection?.saveData) {
      video.src=video.dataset.src;
      video.play().then(()=>video.classList.add('playing')).catch(()=>video.classList.remove('playing'));
    }
    window.scrollTo(0,0);
    drawScenes();
  }
  function enter(skip=false){
    if(intro.hidden)return;
    if(intro.classList.contains('entering') && !skip)return;
    const finish=()=>{history.replaceState(null,'','#universe');reveal();};
    if(skip || reduced.matches)finish();
    else {intro.classList.add('entering');timer=setTimeout(finish,1850);}
  }
  for(const selector of ['.target','.enter','.skip'])intro.querySelector(selector).addEventListener('click',e=>{e.preventDefault();enter(selector==='.skip');});
  document.querySelector('#replay').addEventListener('click',e=>{e.preventDefault();history.replaceState(null,'','#entrance');showEntrance();intro.querySelector('.target').focus();});
  remember.addEventListener('change',()=>{try{localStorage.setItem('sheety-skip',remember.checked?'yes':'no');}catch{}});
  window.addEventListener('hashchange',()=>location.hash==='#entrance'?showEntrance():reveal());
  reduced.addEventListener('change',()=>{if(reduced.matches){video?.pause();if(intro.classList.contains('entering'))enter(true);}});
  if(location.hash==='#universe'||(remember.checked && location.hash!=='#entrance'))reveal(false);else showEntrance();
  new ResizeObserver(drawScenes).observe(document.documentElement);
}
