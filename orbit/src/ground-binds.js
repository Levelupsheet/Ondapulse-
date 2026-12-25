// Which control does what on the ground, as data (directive V2.0 J-2, J-5): the keyboard and mouse
// scheme, the controller scheme, how a stored choice is read back, how one binding replaces
// another, and what to print on a key or a pad button. No DOM here, so `node --test` covers it.
// The rules never see any of this: whatever is bound, a tick still sends `{x, z, buttons, aim?}`
// with the same five bits (docs/abyss/GROUND_RULES_V2.md).

/** Everything that can be bound, in the order the controls page lists it. */
export const ACTIONS=Object.freeze(['up','down','left','right','strike','dodge','skill1','skill2','ultimate','turnLeft','turnRight','north','pause'])
/** The button bit each action sets; the others are the page's own (movement, view, pause). */
export const ACTION_BITS=Object.freeze({strike:1,dodge:2,skill1:4,skill2:8,ultimate:16})
export const ACTION_NAMES=Object.freeze({up:'Move up',down:'Move down',left:'Move left',right:'Move right',strike:'Strike',dodge:'Dodge',
 skill1:'Skill one',skill2:'Skill two',ultimate:'Ultimate',turnLeft:'Turn view left',turnRight:'Turn view right',north:'Face view north',pause:'Pause'})
/** Two slots an action on the keyboard and mouse. A mouse button is `Mouse0` (left), `Mouse1`
 *  (middle), `Mouse2` (right); everything else is a `KeyboardEvent.code`. '' is an empty slot. */
export const DEFAULT_KEYS=Object.freeze({up:['KeyW','ArrowUp'],down:['KeyS','ArrowDown'],left:['KeyA','ArrowLeft'],right:['KeyD','ArrowRight'],
 strike:['Mouse0','Enter'],dodge:['Space','Mouse2'],skill1:['KeyQ',''],skill2:['KeyE',''],ultimate:['KeyR','KeyF'],
 turnLeft:['KeyJ',''],turnRight:['KeyL',''],north:['KeyC',''],pause:['Escape','']})
/** Standard-mapping gamepad button indices; -1 is an empty slot. The sticks are not bound: the left
 *  one moves and the right one aims. */
export const DEFAULT_PAD=Object.freeze({strike:[0,7],dodge:[1,-1],skill1:[2,-1],skill2:[3,-1],ultimate:[4,5],turnLeft:[14,-1],turnRight:[15,-1],north:[-1,-1],pause:[9,-1]})
/** Actions a controller can be bound to (it moves with the stick). */
export const PAD_ACTIONS=Object.freeze(Object.keys(DEFAULT_PAD))
/** Esc always pauses and always cancels a rebind, and Start always pauses: neither can be given away. */
export const FIXED=Object.freeze({keys:'Escape',pad:9})

const CODE=/^(Mouse[0-4]|[A-Z][A-Za-z0-9]{0,23})$/
const copy=scheme=>Object.fromEntries(Object.entries(scheme).map(([k,v])=>[k,[...v]]))
/** A fresh, editable set of the defaults. */
export const defaultBinds=()=>({keys:copy(DEFAULT_KEYS),pad:copy(DEFAULT_PAD)})

/** Read a stored choice. Anything missing, malformed or duplicated falls back to the default for
 *  that slot (or to empty when the default is taken), so a damaged store can never lose Esc.
 *  @param {string|null|undefined} text */
export function parseBinds(text){
 const out=defaultBinds()
 let raw=null
 try{raw=text?JSON.parse(text):null}catch{raw=null}
 if(!raw||typeof raw!=='object')return out
 const read=(scheme,valid,empty,fixed)=>{
  const from=raw[scheme],table=out[scheme],used=new Set([fixed]),stored=new Set()
  if(!from||typeof from!=='object')return
  // What was stored first, in the page's order; then the defaults of the rest, where still free.
  for(const action of Object.keys(table)){
   const list=Object.hasOwn(from,action)?from[action]:null
   if(!Array.isArray(list))continue
   stored.add(action)
   table[action]=[0,1].map(i=>{
    const v=list[i]
    if(v===fixed&&action==='pause')return v
    if(!valid(v)||used.has(v))return empty
    used.add(v);return v
   })
  }
  for(const action of Object.keys(table))if(!stored.has(action))table[action]=table[action].map(v=>{
   if(v===empty||v===fixed&&action==='pause')return v
   if(used.has(v))return empty
   used.add(v);return v
  })
  if(!table.pause.includes(fixed))table.pause=[fixed,table.pause.find(v=>v!==empty)??empty]
  else if(table.pause[0]===table.pause[1])table.pause[1]=empty
 }
 read('keys',v=>typeof v==='string'&&CODE.test(v),'',FIXED.keys)
 read('pad',v=>Number.isInteger(v)&&v>=0&&v<=16,-1,FIXED.pad)
 return out
}
/** What to store. @param {ReturnType<typeof defaultBinds>} binds */
export const serialiseBinds=binds=>JSON.stringify({v:1,keys:binds.keys,pad:binds.pad})

/** Put `code` in a slot. Whatever held `code` before takes what this slot held (a swap), so the
 *  only way an action ends up with no control is by taking its last one for a slot that was
 *  empty, and the controls page marks that. The fixed pause control is refused. Returns a new set,
 *  or the same one when nothing may change.
 *  @param {ReturnType<typeof defaultBinds>} binds @param {'keys'|'pad'} scheme @param {string} action @param {number} slot @param {string|number} code */
export function rebind(binds,scheme,action,slot,code){
 const table=binds[scheme],empty=scheme==='keys'?'':-1,fixed=FIXED[scheme]
 if(!table||!Object.hasOwn(table,action)||slot!==0&&slot!==1)return binds
 if(scheme==='keys'?typeof code!=='string'||code!==''&&!CODE.test(code):!Number.isInteger(code)||code<-1||code>16)return binds
 const was=table[action][slot]
 // Esc and Start stay on pause: they cannot be moved to another action, and cannot be taken off it.
 if(code===fixed&&action!=='pause'||was===fixed&&action==='pause')return binds
 if(was===code)return binds
 const next={keys:copy(binds.keys),pad:copy(binds.pad)},to=next[scheme]
 if(code!==empty)for(const list of Object.values(to))for(let i=0;i<list.length;i++)if(list[i]===code)list[i]=was
 to[action][slot]=code
 // The same code twice on one action is one binding.
 if(to[action][0]===to[action][1]&&to[action][1]!==empty)to[action][1]=empty
 return next
}
/** Actions with nothing bound in a scheme (the page marks them). @param {ReturnType<typeof defaultBinds>} binds @param {'keys'|'pad'} scheme */
export function unbound(binds,scheme){
 const empty=scheme==='keys'?'':-1
 return Object.keys(binds[scheme]).filter(action=>action!=='north'&&binds[scheme][action].every(v=>v===empty))
}

/** A set compiled for the frame loop: which bit each key code sets, which codes move, which pad
 *  buttons set which bit. Built when the bindings change, never in play. */
export function compileBinds(binds){
 const bits=new Map(),pad=[]
 for(const [action,bit] of Object.entries(ACTION_BITS)){
  for(const code of binds.keys[action])if(code)bits.set(code,(bits.get(code)||0)|bit)
  for(const index of binds.pad[action])if(index>=0)pad.push([index,bit])
 }
 const codes=action=>binds.keys[action].filter(Boolean),buttons=action=>binds.pad[action].filter(i=>i>=0)
 return {bits,pad,up:codes('up'),down:codes('down'),left:codes('left'),right:codes('right'),
  turnLeft:codes('turnLeft'),turnRight:codes('turnRight'),north:codes('north'),pause:codes('pause'),
  padTurnLeft:buttons('turnLeft'),padTurnRight:buttons('turnRight'),padNorth:buttons('north'),padPause:buttons('pause')}
}
/** Button bits for the key and mouse codes held now. @param {Iterable<string>} held @param {{bits:Map<string,number>}} compiled */
export function heldBits(held,compiled){
 let bits=0
 for(const code of held)bits|=compiled.bits.get(code)||0
 return bits
}
/** Button bits for a gamepad's buttons. @param {ArrayLike<{pressed?:boolean,value?:number}>|undefined|null} buttons @param {{pad:number[][]}} compiled */
export function padBits(buttons,compiled){
 let bits=0
 if(buttons)for(const [index,bit] of compiled.pad){
  const b=buttons[index]
  if(b&&(b.pressed||(b.value||0)>.5))bits|=bit
 }
 return bits
}
/** What a controller reported when the device in use was last settled: its button bits and its
 *  four stick axes. One per page, rewritten in place (the frame loop makes no objects). */
export const padMark=()=>({bits:0,axes:[0,0,0,0]})
/** Take what the pad reports now as the settled state.
 *  @param {{bits:number,axes:number[]}} mark @param {number} bits @param {ArrayLike<number>|undefined|null} axes */
export function padSettle(mark,bits,axes){
 mark.bits=bits
 for(let i=0;i<4;i++)mark.axes[i]=Number(axes?.[i])||0
}
/** True when the pad has been used since `mark`: a button that was not down is down, or a stick
 *  is off its rest (`dead`) and at least `step` from where it was. A drifting stick and a held
 *  button report the same thing every frame, so they claim once at most; a stick that comes home
 *  or a button let go is forgotten, so the next push or press counts. A claim settles the mark.
 *  @param {{bits:number,axes:number[]}} mark @param {number} bits @param {ArrayLike<number>|undefined|null} axes */
export function padClaims(mark,bits,axes,dead=.17,step=.25){
 let claim=(bits&~mark.bits)!==0
 mark.bits&=bits
 for(let i=0;i<4;i++){
  const v=Number(axes?.[i])||0
  if(Math.abs(v)<=dead)mark.axes[i]=0
  else if(Math.abs(v-mark.axes[i])>=step)claim=true
 }
 if(claim)padSettle(mark,bits,axes)
 return claim
}
/** True when any of `codes` is held. @param {{has(code:string):boolean}} held @param {string[]} codes */
export const anyHeld=(held,codes)=>{for(const c of codes)if(held.has(c))return true;return false}

const KEY_LABELS={Mouse0:'Click',Mouse1:'Mid click',Mouse2:'R-click',Mouse3:'Mouse 4',Mouse4:'Mouse 5',Space:'Space',Enter:'Enter',Escape:'Esc',Tab:'Tab',
 ShiftLeft:'L Shift',ShiftRight:'R Shift',ControlLeft:'L Ctrl',ControlRight:'R Ctrl',AltLeft:'L Alt',AltRight:'R Alt',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',
 Backquote:'`',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Backslash:'\\',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',CapsLock:'Caps',Backspace:'Bksp'}
/** What to print on a key cap for a code; '' for an empty slot. @param {string} code */
export function keyLabel(code){
 if(!code)return ''
 if(Object.hasOwn(KEY_LABELS,code))return KEY_LABELS[code]
 const m=/^(?:Key([A-Z])|Digit(\d)|Numpad(\w+)|(F\d{1,2}))$/.exec(code)
 return m?m[1]||m[2]||(m[3]?'Num '+m[3]:m[4]):code
}

// ───────── Controllers ─────────
/** Which family of pad this is, from `Gamepad.id`: it decides the glyphs. Vendor numbers first
 *  (they are exact), then the names browsers use. Anything else is drawn by position.
 *  @param {string|null|undefined} id @returns {'xbox'|'playstation'|'generic'} */
export function padFamily(id){
 const s=String(id||'').toLowerCase()
 if(/\b054c\b/.test(s))return 'playstation'
 if(/\b045e\b/.test(s))return 'xbox'
 if(/xbox|xinput|x-box/.test(s))return 'xbox'
 if(/dualshock|dualsense|playstation|ps[345] controller|^wireless controller/.test(s))return 'playstation'
 return 'generic'
}
const NAMES={
 xbox:['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS','RS','D-pad up','D-pad down','D-pad left','D-pad right','Guide'],
 playstation:['Cross','Circle','Square','Triangle','L1','R1','L2','R2','Create','Options','L3','R3','D-pad up','D-pad down','D-pad left','D-pad right','PS'],
 generic:['Bottom button','Right button','Left button','Top button','Left bumper','Right bumper','Left trigger','Right trigger','Select','Start','Left stick click','Right stick click','D-pad up','D-pad down','D-pad left','D-pad right','Home']
}
const SHORT={
 xbox:['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS','RS','↑','↓','←','→','Guide'],
 playstation:['','','','','L1','R1','L2','R2','Create','Options','L3','R3','↑','↓','←','→','PS'],
 generic:['','','','','L1','R1','L2','R2','Select','Start','L3','R3','↑','↓','←','→','Home']
}
/** How a pad button is drawn. `shape` is one of `letter` (a letter in a disc), `cross`, `circle`,
 *  `square`, `triangle` (the PlayStation marks, drawn, never a font's), `spot` (a diamond of four
 *  with one filled: `at` 0 bottom, 1 right, 2 left, 3 top) or `cap` (a lozenge with `text`).
 *  `name` is the spoken name. @param {string} family @param {number} index */
export function padGlyph(family,index){
 const f=Object.hasOwn(NAMES,family)?family:'generic'
 if(!Number.isInteger(index)||index<0||index>16)return {shape:'cap',text:'',name:'',tone:''}
 const name=NAMES[f][index],text=SHORT[f][index]
 if(index<4){
  if(f==='xbox')return {shape:'letter',text,name,tone:['green','red','blue','amber'][index]}
  if(f==='playstation')return {shape:['cross','circle','square','triangle'][index],text:'',name,tone:['blue','red','violet','green'][index]}
  return {shape:'spot',at:index,text:'',name,tone:''}
 }
 return {shape:'cap',text,name,tone:''}
}

/** Rumble for a heavy hit, or null. `trauma` is the effect kit's camera shake (0 to 1, already 0
 *  under reduced motion); a hit is heavy when it adds at least `step` and reaches `floor`.
 *  `enabled` is false when motion is reduced or the pad has no actuator.
 *  @param {number} trauma @param {number} before @param {boolean} enabled */
export function rumblePlan(trauma,before,enabled,floor=.3,step=.12){
 if(!enabled||!(trauma>=floor)||!(trauma-before>=step))return null
 const k=Math.min(1,trauma)
 return {duration:Math.round(80+170*k),strongMagnitude:+(.3+.7*k).toFixed(2),weakMagnitude:+(.15+.45*k).toFixed(2)}
}
