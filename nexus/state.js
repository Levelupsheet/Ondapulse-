const defaults = {
  quality: matchMedia('(pointer:coarse)').matches ? 1 : 2,
  calm: false,
  access: false,
  perf: false,
  dead: 0.16,
  master: 0.52,
  music: 0.2,
  fx: 0.45,
  alerts: 0.6,
  direct: false,
  layout: 0,
}
function load(k, f) {
  try {
    return JSON.parse(localStorage.getItem('nexus1' + k)) ?? f
  } catch {
    return f
  }
}
function save(k, v) {
  try {
    localStorage.setItem('nexus1' + k, JSON.stringify(v))
  } catch {}
}
const config = { ...defaults, ...load('cfg', {}) }
let pick = 0,
  mode = 0,
  difficulty = 1,
  me = 0,
  game = null,
  online = false,
  paused = false,
  account = null,
  roster = [],
  resolution = 1,
  turn = 0,
  aimPoint = null,
  aimSlot = -1,
  historyList = load('history', []),
  pending = {},
  muted = false
let musicGain,
  audio,
  bus,
  beat = 0
function beep(f, end, d, v, type = 'sine') {
  if (!audio || document.hidden || !v) return
  let a = audio.createOscillator(),
    b = audio.createGain(),
    t = audio.currentTime
  a.frequency.value = f
  a.frequency.exponentialRampToValueAtTime(end, t + d)
  a.type = type
  b.gain.value = v
  b.gain.exponentialRampToValueAtTime(0.0001, t + d)
  a.connect(b).connect(bus)
  a.start()
  a.stop(t + d)
}
function unlock() {
  if (audio) {
    if (audio.state === 'suspended') audio.resume()
    return
  }
  if (!window.AudioContext) return
  audio = new AudioContext()
  bus = audio.createGain()
  bus.gain.value = config.master
  bus.connect(audio.destination)
  musicGain = audio.createGain()
  musicGain.connect(bus)
  musicGain.gain.value = config.music
  const data = Uint8Array.from(atob('@audio'), (x) => x.charCodeAt(0))
  audio
    .decodeAudioData(data.buffer)
    .then((buffer) => {
      let track = audio.createBufferSource()
      track.buffer = buffer
      track.loop = true
      track.connect(musicGain)
      track.start()
    })
    .catch(() => {})
  setInterval(() => {
    musicGain.gain.setTargetAtTime(
      paused || document.hidden ? 0 : config.music,
      audio.currentTime,
      0.08,
    )
    if (paused) return
    let i = beat++ % 32,
      f = [55, 41.2, 49, 65.4][i >> 3]
    if (i % 4 === 0) beep(140, 34, 0.23, config.music * 0.46)
    if (i % 2) beep(f, f, 0.22, config.music * 0.45, 'triangle')
    if (i % 3 === 0) {
      let a = f * [4, 6, 9, 8, 6][i % 5]
      beep(a, a, 0.46, config.music * 0.16)
    }
  }, 160)
}
function sound(k, t = 0, pilot) {
  if(pilot!=null && ['strike','impact','combo','bolt','volley'].includes(k)){
    const tone=[112,970,190,659,530,82,392,246][pilot]
    const volume=config.fx*(k==='impact'?.046:.12)
    beep(tone,tone*(pilot===3?1.5:.29),.14,volume,pilot===4?'sawtooth':'triangle')
    beep(tone*1.5,tone*.6,.22,volume*.4)
    return
  }
  let f = 180 + ((k.charCodeAt(0) * 31 + k.length * 51 + (player()?.pick || 0) * 23) % 470)
  if (k === 'burst') beep(127, 29, 0.4, config.fx * 0.23, 'sawtooth')
  else if (['capture', 'ready', 'win', 'loss'].includes(k))
    beep(k === 'loss' ? 580 : 250, k === 'loss' ? 80 : 1100, 0.6, config.alerts * 0.34)
  else
    beep(
      f,
      k === 'heal' || k === 'click' ? f * 1.6 : 70,
      0.15,
      config.fx * (k === 'impact' ? 0.052 : 0.17),
      'triangle',
    )
}
window.addEventListener('pointerdown', unlock)
