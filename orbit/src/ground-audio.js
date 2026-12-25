// Sound for the ground fight, as data (directive V2.0 package K-3, first pass).
// One cue for every event kind in the ground contract (docs/abyss/GROUND_RULES_V2.md, EVENT_KINDS
// in ground-kit.js), a few for what the state shows without an event (an attack being wound up, a
// hit taken, a hostile gone, the Keeper's fall), and the recipe for each cue: layers for the audio
// layer's own synthesiser (audio-layer.js: tone, noise, click). No files, no network, no DOM, no
// imports, so `node --test` checks every entry. ground-sound.ts plays them.
//
// Names follow docs/abyss/AUDIO_LAYER.md section 4: <family>.<subject>.<event>. A name says what
// happened, never how it sounds; the first word decides the voice category unless the recipe says.
// Recipes are arrays, never functions: a host page's layer may keep them after this frame is gone.

/** @param {number} freq @param {number} to @param {number} duration seconds @param {number} gain
 *  @param {string} [type] @param {number} [delay] @param {number} [attack] */
const tone=(freq,to,duration,gain,type='sine',delay=0,attack)=>Object.freeze(attack===undefined?{kind:'tone',freq,to,duration,gain,type,delay}:{kind:'tone',freq,to,duration,gain,type,delay,attack})
/** @param {number} from @param {number} to filter sweep, Hz @param {number} duration @param {number} gain
 *  @param {number} [delay] @param {string} [filter] */
const noise=(from,to,duration,gain,delay=0,filter='lowpass')=>Object.freeze({kind:'noise',from,to,duration,gain,delay,filter})
/** @param {string} category @param {any[]} synth @param {Record<string,any>} [more] */
const sound=(category,synth,more)=>Object.freeze({category,synth:Object.freeze(synth),...more})

/** Every sound the ground fight can make. @type {Readonly<Record<string,{category:string,synth:readonly any[],minInterval?:number,gain?:number}>>} */
export const SOUNDS=Object.freeze({
 // ---- shots ----
 'weapon.carbine.fire':sound('weapon',[tone(880,220,.07,.1,'square'),noise(5000,800,.05,.08)],{minInterval:.06}),
 'weapon.rail.fire':sound('weapon',[tone(1400,180,.22,.15,'sawtooth'),noise(7000,400,.2,.12),tone(90,45,.25,.14)]),
 'weapon.slug.fire':sound('weapon',[tone(160,48,.2,.22,'square'),noise(1800,120,.22,.2)]),
 'weapon.knife.fire':sound('weapon',[noise(6000,2500,.06,.09,0,'bandpass'),tone(1900,900,.05,.05,'triangle')]),
 'weapon.cinder.fire':sound('weapon',[noise(2400,300,.14,.12),tone(420,160,.14,.09,'sawtooth')]),
 'weapon.drone.fire':sound('weapon',[tone(1500,1100,.05,.05,'square')],{minInterval:.08}),
 'weapon.flame.fire':sound('weapon',[noise(1400,500,.2,.09,0,'bandpass')],{minInterval:.12}),
 'weapon.flame.overheat':sound('weapon',[noise(5000,300,.5,.14,0,'highpass'),tone(520,130,.4,.08,'triangle')]),
 // ---- melee ----
 'weapon.blade.swing':sound('weapon',[noise(3800,900,.1,.11,0,'bandpass')]),
 'weapon.blade.cut':sound('weapon',[noise(5200,1400,.08,.1,0,'bandpass'),tone(1200,500,.07,.05,'triangle')]),
 'weapon.shield.bash':sound('weapon',[tone(140,60,.14,.2,'square'),noise(900,150,.12,.16)]),
 'weapon.dash.strike':sound('weapon',[tone(300,90,.12,.16,'sawtooth'),noise(2600,500,.1,.1)]),
 // ---- dodges ----
 'ability.pilot.dodge':sound('ability',[noise(900,3200,.12,.07,0,'bandpass')]),
 'ability.ember.dash':sound('ability',[noise(700,2800,.16,.1,0,'bandpass'),tone(200,420,.16,.06,'sawtooth')]),
 'ability.wraith.blink':sound('ability',[tone(1800,420,.09,.1),tone(420,1500,.08,.07,'sine',.09)]),
 // ---- skills ----
 'ability.vanguard.frag.cast':sound('ability',[tone(520,300,.09,.07,'triangle'),noise(1200,600,.08,.05)]),
 'ability.vanguard.frag.hit':sound('impact',[noise(2600,90,.42,.3),tone(110,38,.4,.28)]),
 'ability.vanguard.drone.cast':sound('ability',[tone(660,990,.1,.08,'square'),tone(990,1320,.1,.07,'square',.1)]),
 'ability.bulwark.bastion.cast':sound('ability',[tone(120,70,.25,.2,'square'),noise(700,200,.25,.1)]),
 'ability.bulwark.slam.charge':sound('ability',[tone(70,160,.6,.14,'sawtooth',0,.3)]),
 'ability.bulwark.slam.hit':sound('impact',[noise(1800,60,.5,.32),tone(80,30,.5,.3)]),
 'ability.wraith.veil.cast':sound('ability',[tone(900,300,.4,.07),noise(4000,800,.35,.05,0,'highpass')]),
 'ability.ember.meteor.cast':sound('ability',[tone(1300,500,.5,.07)]),
 'ability.ember.meteor.hit':sound('impact',[noise(3000,70,.6,.34),tone(95,32,.55,.3)]),
 'ability.ember.wall.cast':sound('ability',[noise(900,2600,.35,.13,0,'bandpass'),tone(150,90,.3,.1,'sawtooth')]),
 // ---- ultimates ----
 'ability.vanguard.lance.charge':sound('ability',[tone(300,1500,.9,.09,'sawtooth',0,.4)]),
 'ability.vanguard.lance.fire':sound('ability',[tone(1800,120,.5,.2,'sawtooth'),noise(8000,200,.55,.26),tone(60,30,.6,.28)]),
 'ability.bulwark.siege.cast':sound('ability',[tone(90,60,.5,.24,'square'),tone(180,120,.4,.12,'square',.08),noise(500,120,.4,.12)]),
 'ability.wraith.flurry.cast':sound('ability',[tone(600,2400,.25,.1,'triangle'),noise(5000,1500,.3,.1,0,'bandpass')]),
 'ability.ember.nova.fire':sound('ability',[noise(4000,60,1.1,.36),tone(70,28,1,.3),tone(900,200,.5,.08,'sawtooth')]),
 // ---- pickups ----
 'pickup.heal.collect':sound('pickup',[tone(660,880,.1,.09),tone(880,1320,.14,.08,'sine',.09)]),
 'pickup.salvage.collect':sound('pickup',[tone(990,1480,.08,.09,'triangle'),tone(1480,1980,.12,.08,'triangle',.07)]),
 'pickup.orb.drop':sound('pickup',[tone(520,780,.16,.06)]),
 // ---- hostiles: warnings (the second warning channel), attacks, what stops a shot ----
 'enemy.arrival.anticipate':sound('alarm',[tone(220,330,.3,.1,'triangle',0,.12),tone(330,220,.3,.06,'triangle',.3)]),
 'enemy.attack.anticipate':sound('alarm',[tone(740,740,.07,.1,'square')],{minInterval:.12}),
 'enemy.attack.imminent':sound('alarm',[tone(1100,1100,.05,.11,'square'),tone(1100,1100,.05,.11,'square',.09)],{minInterval:.12}),
 'enemy.elite.grab':sound('impact',[tone(180,90,.2,.18,'sawtooth'),noise(800,200,.15,.1)]),
 'enemy.guard.sweep':sound('impact',[noise(2600,600,.14,.13,0,'bandpass')]),
 'enemy.lobber.pool':sound('impact',[noise(600,2400,.3,.1,0,'bandpass')]),
 'enemy.small.death':sound('impact',[noise(3200,300,.16,.14),tone(500,120,.14,.08,'square')]),
 'enemy.medium.death':sound('impact',[noise(2400,140,.3,.2),tone(260,60,.28,.14,'square')]),
 'enemy.large.death':sound('impact',[noise(2000,70,.55,.28),tone(150,36,.5,.24,'sawtooth')]),
 'impact.ground.hit':sound('impact',[noise(1500,100,.25,.2),tone(120,50,.22,.16)]),
 'impact.wall.spark':sound('impact',[noise(7000,3000,.04,.05,0,'highpass')]),
 'impact.pilot.hit':sound('impact',[tone(200,70,.16,.3,'square'),noise(1200,200,.14,.2)],{minInterval:.1}),
 'shield.block':sound('impact',[tone(1300,900,.06,.09,'triangle'),noise(6000,3000,.05,.06,0,'highpass')]),
 'shield.break':sound('impact',[noise(7000,500,.35,.2,0,'highpass'),tone(900,200,.3,.12,'sawtooth')]),
 // ---- the Keeper ----
 'boss.keeper.phase':sound('stinger',[tone(110,55,.9,.26,'sawtooth'),tone(220,880,.7,.1,'square',.05),noise(3000,100,.8,.16)]),
 'boss.keeper.beam.start':sound('alarm',[tone(180,520,.35,.12,'sawtooth',0,.2)]),
 'boss.keeper.beam.loop':sound('ambience',[tone(140,150,.45,.08,'sawtooth',0,.08),tone(283,290,.45,.04,'square',0,.08)],{minInterval:.35}),
 'boss.keeper.panel.anticipate':sound('alarm',[tone(520,520,.09,.1,'square'),tone(520,520,.09,.1,'square',.14),tone(520,520,.09,.1,'square',.28)]),
 'boss.keeper.panel.fire':sound('impact',[noise(5000,200,.3,.22),tone(240,60,.3,.16,'sawtooth')]),
 'boss.keeper.vent':sound('impact',[noise(400,5000,.5,.14,0,'highpass'),tone(300,600,.4,.05)]),
 'boss.keeper.death':sound('stinger',[noise(2400,40,1.6,.34),tone(90,24,1.5,.3,'sawtooth'),tone(440,110,1.1,.1,'square',.1),noise(6000,600,.5,.16,.9)])
})

/** The cue for each event kind in the ground contract. Every kind in EVENT_KINDS has one. */
export const CUES=Object.freeze({
 // shots
 arc:'weapon.carbine.fire',rail:'weapon.rail.fire',slug:'weapon.slug.fire',knife:'weapon.knife.fire',cinder:'weapon.cinder.fire',drone:'weapon.drone.fire',
 flame:'weapon.flame.fire',overheat:'weapon.flame.overheat',
 // melee
 slash:'weapon.blade.swing',cut:'weapon.blade.cut',bash:'weapon.shield.bash',dashstrike:'weapon.dash.strike',
 // dodges
 dodge:'ability.pilot.dodge',trail:'ability.ember.dash',blink:'ability.wraith.blink',
 // skills
 frag:'ability.vanguard.frag.cast',blast:'ability.vanguard.frag.hit',dronecall:'ability.vanguard.drone.cast',bastion:'ability.bulwark.bastion.cast',
 slamwind:'ability.bulwark.slam.charge',slam:'ability.bulwark.slam.hit',veil:'ability.wraith.veil.cast',meteormark:'ability.ember.meteor.cast',
 meteor:'ability.ember.meteor.hit',firewall:'ability.ember.wall.cast',
 // ultimates
 lancepaint:'ability.vanguard.lance.charge',lancefire:'ability.vanguard.lance.fire',siege:'ability.bulwark.siege.cast',flurry:'ability.wraith.flurry.cast',nova:'ability.ember.nova.fire',
 // pickups
 heal:'pickup.heal.collect',salvage:'pickup.salvage.collect',orb:'pickup.orb.drop',
 // hostiles
 arrival:'enemy.arrival.anticipate',block:'shield.block',shieldbreak:'shield.break',pool:'enemy.lobber.pool',grab:'enemy.elite.grab',sweep:'enemy.guard.sweep',
 impact:'impact.ground.hit',spark:'impact.wall.spark',
 // the Keeper
 shift:'boss.keeper.phase',spin:'boss.keeper.beam.start',panel:'boss.keeper.panel.anticipate',panelfire:'boss.keeper.panel.fire',vent:'boss.keeper.vent'
})

/** Cues for what the state shows without an event of its own. */
export const STATE_CUES=Object.freeze({
 /** A hostile starts to wind up an attack (`enemy.warn` appears). */
 telegraph:'enemy.attack.anticipate',
 /** The same attack, nine ticks from landing: the moment its mark on the ground turns red. */
 imminent:'enemy.attack.imminent',
 /** The pilot was hit (`player.hurt` rises). */
 hurt:'impact.pilot.hit',
 /** While the Keeper's beam turns (`keeper.spin`). */
 beam:'boss.keeper.beam.loop',
 /** The Keeper falls (`state.defeat`). */
 defeat:'boss.keeper.death',
 deathSmall:'enemy.small.death',deathMedium:'enemy.medium.death',deathLarge:'enemy.large.death'
})
/** Simulation ticks before an attack lands at which the second warning sounds. */
export const IMMINENT=9
/** Simulation ticks between two pulses of the beam's hum. */
export const BEAM_EVERY=12

const SMALL=new Set(['sentry','swarmling','sapper']),LARGE=new Set(['elite'])
/** The sound of a hostile going down, by its size. The Keeper has its own (`STATE_CUES.defeat`).
 *  @param {string} type @returns {string|null} */
export function deathCue(type){
 if(type==='keeper')return null
 return LARGE.has(type)?STATE_CUES.deathLarge:SMALL.has(type)?STATE_CUES.deathSmall:STATE_CUES.deathMedium
}
/** The cue for an event kind, or null for a kind this table has never heard of.
 *  @param {string} kind @returns {string|null} */
export const cueFor=kind=>Object.prototype.hasOwnProperty.call(CUES,kind)?/** @type {Record<string,string>} */(CUES)[kind]:null
/** Every cue name this page can ask for. */
export const CUE_NAMES=Object.freeze([...new Set([...Object.values(CUES),...Object.values(STATE_CUES)])])
