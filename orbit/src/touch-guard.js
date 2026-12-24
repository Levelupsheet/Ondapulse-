// iOS Safari starts its text loupe (the magnifying glass) and its double-tap zoom from
// the touch itself, before any pointer or click handler can refuse them, and it does so
// even where nothing can be selected. Only a cancelled touchstart stops both.
// Pointer events still arrive for a cancelled touch, so held controls keep working;
// a control that listens for `click` gets one synthesized tap in place of the one iOS drops.
//
// The same file is kept in the planet and race packages (orbit/src, quantum/src).
const NATIVE='input,textarea,select,option,label,a[href],summary,[contenteditable],[data-native-touch]';
const TAP_MS=450,TAP_SLOP=14;

// `held` matches controls driven by pointer events (sticks, fire, gas, the play surface):
// every touch on them is cancelled. Anything else is cancelled only when it is the second
// tap of a double tap or an extra finger, which is exactly when Safari would zoom or magnify.
export function guardTouch({root=document,live=()=>true,held='canvas'}={}){
 // Nothing to guard without a DOM to listen on (unit-test stand-ins, server rendering).
 if(typeof root?.addEventListener!=='function')return ()=>{};
 let lastEnd=-1e9,lastX=0,lastY=0,tap=null;
 const opts={passive:false,capture:true};
 const free=target=>!live()||!target?.closest||target.closest(NATIVE);
 function start(e){
  if(!e.cancelable||free(e.target))return;
  const t=e.changedTouches[0],control=e.target.closest('button,[role=button]');
  const playSurface=!!e.target.closest(held);
  const gap=e.timeStamp-lastEnd;
  const again=gap>=0&&gap<TAP_MS&&Math.hypot(t.clientX-lastX,t.clientY-lastY)<48;
  tap=null;
  if(playSurface||again||e.touches.length>1){
   e.preventDefault();
   // A cancelled touch never becomes a click. Give click-driven buttons their tap back.
   if(!playSurface&&control&&e.touches.length===1)tap={el:control,id:t.identifier,x:t.clientX,y:t.clientY};
  }
 }
 function end(e){
  const t=e.changedTouches[0];
  if(!free(e.target)){lastEnd=e.timeStamp;lastX=t.clientX;lastY=t.clientY;}
  const mine=tap&&t.identifier===tap.id?tap:null;
  if(mine)tap=null;
  if(!mine||e.type==='touchcancel'||e.touches.length||Math.hypot(t.clientX-mine.x,t.clientY-mine.y)>TAP_SLOP)return;
  const el=mine.el;
  if(el.disabled||el.hidden||!el.isConnected||document.elementFromPoint(t.clientX,t.clientY)?.closest('button,[role=button]')!==el)return;
  // detail 1: handlers that treat detail 0 as a keyboard activation are not triggered twice.
  el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,view:window,detail:1,clientX:t.clientX,clientY:t.clientY}));
 }
 const block=e=>{if(e.cancelable&&!free(e.target))e.preventDefault();};
 root.addEventListener('touchstart',start,opts);
 root.addEventListener('touchend',end,opts);
 root.addEventListener('touchcancel',end,opts);
 const blocked=['gesturestart','gesturechange','gestureend','dblclick','selectstart','contextmenu'];
 for(const type of blocked)root.addEventListener(type,block,opts);
 return ()=>{
  root.removeEventListener('touchstart',start,opts);root.removeEventListener('touchend',end,opts);root.removeEventListener('touchcancel',end,opts);
  for(const type of blocked)root.removeEventListener(type,block,opts);
 };
}
