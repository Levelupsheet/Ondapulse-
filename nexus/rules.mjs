export const map = {
  id: 'quantum_outpost',
  width: 120,
  height: 64,
  walls: [
    [-34, -18],
    [34, -18],
    [-34, 18],
    [34, 18],
    [-14, -9],
    [14, -9],
    [-14, 9],
    [14, 9],
  ],
  camps: [
    [0, -24],
    [0, 24],
  ],
  core: 49,
  spawn: 54,
  sanctuary: 52,
  towers: [28, 40],
  reactor: 5,
}
export const factions = ['Continuum Pact', 'Meridian Throne']
export const orders = ['Attack', 'Defend', 'Retreat', 'Follow me', 'Capture', 'Clear camp']
export const talents = [
  ['Sprint +14%', 'Hull +250'],
  ['Reach +20%', 'Cooldown −15%'],
  ['Ultimate A', 'Ultimate B'],
  ['Damage +18%', 'Shield +180'],
  ['Rapid fire', 'Regenerate'],
  ['Overcharge +25%', 'Second wind'],
]
function hero(id, name, role, color, hp, shield, range, power, speed, passive, kit) {
  const abilities = kit.map(([label, effect, value, reach, radius, cooldown, duration = 0], i) => ({
    id: id + '_' + label.toLowerCase().replaceAll(' ', '_'),
    name: label,
    effect,
    value,
    range: reach,
    radius,
    cooldown,
    duration,
    ultimate: i >= 3,
  }))
  return { id, name, role, color, hp, shield, range, power, speed, passive, abilities }
}
export const heroes = [
  hero(
    'vanguard',
    'Vanguard',
    'Tank',
    '#48caff',
    1760,
    240,
    3,
    85,
    5,
    'Bulwark · 16% damage resistance',
    [
      ['Energy Shield', 'shield', 450, 0, 4, 12],
      ['Kinetic Charge', 'dash', 160, 8, 3, 9, 1],
      ['Ground Shockwave', 'stun', 175, 0, 5, 11, 1.1],
      ['Fortress Field', 'guard', 220, 0, 7, 42, 3],
      ['Orbital Slam', 'slam', 480, 11, 5, 38, 1.5],
    ],
  ),
  hero(
    'nova_wraith',
    'Nova Wraith',
    'Ranged assassin',
    '#ec79ff',
    930,
    145,
    9,
    106,
    6,
    'Deadeye · every third attack hits twice as hard',
    [
      ['Charged Quantum Shot', 'bolt', 300, 15, 0.75, 6],
      ['Phase Blink', 'blink', 0, 8, 0, 10, 0.5],
      ['Sensor Dart', 'mark', 80, 12, 3, 9, 5],
      ['Singularity Shot', 'bolt', 680, 19, 1.2, 35],
      ['Phantom Barrage', 'volley', 150, 14, 2, 32],
    ],
  ),
  hero(
    'graviton',
    'Graviton',
    'Controller',
    '#9773ff',
    1230,
    275,
    7,
    75,
    5.3,
    'Mass sink · casts restore 55 shield',
    [
      ['Gravity Pull', 'pull', 120, 10, 5, 9],
      ['Temporal Slow Field', 'slow', 100, 10, 5, 11, 4],
      ['Gravitational Repulsion', 'push', 155, 0, 6, 10],
      ['Gravity Well', 'well', 100, 11, 6, 38, 4],
      ['Event Horizon', 'root', 410, 10, 6, 41, 2],
    ],
  ),
  hero(
    'pulse_medic',
    'Pulse Medic',
    'Support',
    '#45ffc3',
    1050,
    210,
    7,
    72,
    5.8,
    'Triage · attacks heal the most injured nearby hero',
    [
      ['Nanite Healing Beam', 'heal', 290, 11, 0, 5],
      ['Purification Pulse', 'cleanse', 160, 0, 7, 12],
      ['Shield Drone', 'shield', 300, 9, 3, 9],
      ['Restoration Wave', 'cleanse', 700, 0, 13, 38],
      ['Stasis Sanctuary', 'guard', 135, 7, 6, 46, 3],
    ],
  ),
  hero(
    'ion_reaper',
    'Ion Reaper',
    'Melee assassin',
    '#ff6845',
    1120,
    130,
    3.3,
    124,
    6.8,
    'Predator · bonus damage below 35% health',
    [
      ['Ion Dash', 'dash', 145, 9, 3, 6, 0.55],
      ['Plasma Blade Combo', 'combo', 310, 0, 4, 7],
      ['Target Mark', 'mark', 90, 9, 2, 10, 5],
      ['Ion Execution', 'execute', 400, 5, 2, 32],
      ['Phase Storm', 'rift', 145, 4, 5, 39, 3],
    ],
  ),
  hero(
    'sentinel',
    'Sentinel-7',
    'Bruiser',
    '#ffb54c',
    1560,
    190,
    6,
    92,
    4.9,
    'Reactive plating · resistance at low health',
    [
      ['Arm Cannon', 'bolt', 210, 12, 1, 5],
      ['Armor Surge', 'armor', 230, 0, 1, 12, 4],
      ['Seismic Stomp', 'stun', 150, 0, 4, 10, 1],
      ['Siege Mode', 'siege', 0, 0, 1, 36, 10],
      ['Guardian Protocol', 'guard', 340, 0, 6, 44, 2.6],
    ],
  ),
  hero(
    'starforge',
    'Starforge',
    'Specialist',
    '#ffee76',
    1160,
    160,
    7,
    74,
    5.5,
    'Salvager · +35% structure damage',
    [
      ['Deploy Turret', 'turret', 64, 6, 1, 17, 12],
      ['Repair Systems', 'repair', 225, 6, 5, 12],
      ['Quantum Mine', 'mine', 320, 9, 2.6, 10, 20],
      ['Forge Colossus', 'colossus', 150, 6, 2, 50, 28],
      ['Orbital Foundry', 'forge', 80, 6, 3, 48, 25],
    ],
  ),
  hero(
    'void_weaver',
    'Void Weaver',
    'Mage',
    '#b296ff',
    935,
    185,
    7.5,
    78,
    5.7,
    'Entropy · +45% basic damage to slowed targets',
    [
      ['Void Bolt', 'bolt', 240, 13, 1, 5],
      ['Quantum Rift', 'rift', 88, 10, 4, 10, 3],
      ['Dimensional Displacement', 'swap', 165, 8, 4, 11],
      ['Rupture', 'slam', 510, 12, 5, 37, 0.9],
      ['Dimensional Prison', 'prison', 90, 10, 5, 43, 4],
    ],
  ),
]
export const dt = 0.05
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const point = (x, z) => ({ x, z }),
  side = (t) => (t ? 1 : -1)
export const level = (g, t) => Math.min(12, 1 + Math.floor(g.xp[t] / 340))
const moving = (u) => !['tower', 'core', 'sentry'].includes(u.kind)
const active = (u) => u.hp > 0
const inside = (x, z, r = 0) =>
  map.walls.some(([a, b]) => Math.abs(x - a) < 6 + r && Math.abs(z - b) < 2.5 + r)
export function clear(a, b, r = 0) {
  for (const [x, z] of map.walls) {
    let lo = 0,
      hi = 1
    for (const [v, d, w] of [
      [a.x - x, b.x - a.x, 6 + r],
      [a.z - z, b.z - a.z, 2.5 + r],
    ]) {
      if (Math.abs(d) < 1e-7) {
        if (Math.abs(v) > w) hi = -1
        continue
      }
      let l = (-w - v) / d,
        h = (w - v) / d
      lo = Math.max(lo, Math.min(l, h))
      hi = Math.min(hi, Math.max(l, h))
    }
    if (lo <= hi) return false
  }
  return true
}
function unit(g, kind, team, x, z, hp, range, power, speed = 0) {
  let u = {
    id: g.serial++,
    kind,
    team,
    x,
    z,
    hp,
    max: hp,
    range,
    power,
    speed,
    shield: 0,
    armor: 0,
    next: 0,
    face: team ? -1.57 : 1.57,
    walk: false,
  }
  g.units.push(u)
  return u
}
function wave(g, t, kind = 'drone', z = 0) {
  const siege = kind === 'siege',
    merc = kind === 'merc'
  return unit(
    g,
    kind,
    t,
    kind === 'drone' ? side(t) * (map.core - 3) : 0,
    z,
    siege ? 2700 : merc ? 1000 : 340,
    siege ? 9 : 5,
    siege ? 165 : merc ? 70 : 36,
    siege ? 3.2 : 4.2,
  )
}
export function create(picks = [0, 1, 2, 3], difficulty = 1, practice = false) {
  let g = {
    units: [],
    serial: 0,
    time: 0,
    tick: 0,
    difficulty,
    xp: practice ? [3740, 3740] : [0, 0],
    winner: -1,
    shots: [],
    fields: [],
    events: [],
    reactor: { at: 48, value: 0, owner: -1 },
    camps: map.camps.map(([x, z]) => ({ x, z, at: 0, owner: -1 })),
    commands: [null, null],
  }
  for (let i = 0; i < 4; i++) {
    let t = i >> 1,
      h = heroes[picks[i]],
      u = unit(g, 'hero', t, side(t) * map.spawn, i % 2 ? 2 : -2, h.hp, h.range, h.power, h.speed)
    Object.assign(u, {
      pick: picks[i],
      armor: h.shield,
      shield: h.shield,
      cd: [0, 0, 0, 0],
      choices: [],
      kills: 0,
      deaths: 0,
      assists: 0,
      damage: 0,
      healing: 0,
      captures: 0,
      hits: 0,
      last: {},
      think: 0,
    })
  }
  for (let t of [0, 1]) {
    unit(g, 'core', t, side(t) * map.core, 0, 12500, 8, 115)
    for (let x of map.towers) unit(g, 'tower', t, side(t) * x, 0, 5750, 10, 135)
  }
  return g
}
export function choose(g, u, n) {
  let k = u.choices.length
  if (![0, 1].includes(n) || level(g, u.team) < 2 * k + 2) return false
  u.choices.push(n)
  if (k === 0) {
    if (n) {
      u.max += 250
      u.hp += 250
    } else u.speed *= 1.14
  }
  if (k === 3 && n) {
    u.armor += 180
    u.shield += 180
  }
  return true
}
function effect(g, type, a, b, r = 1, delay) {
  g.events.push({
    pick: a.pick,
    delay,
    type,
    x: a.x,
    z: a.z,
    X: b.x,
    Z: b.z,
    r,
    t: a.team,
    time: g.time,
  })
}
function heal(a, u, n) {
  let value = Math.min(n, u.max - u.hp)
  u.hp += value
  a.healing += value
}
function hurt(g, a, u, p) {
  if (!active(u) || u.safe > g.time || u.team === a.team) return
  if (
    u.kind === 'core' &&
    g.units.some((v) => v.team === u.team && v.kind === 'tower' && active(v))
  )
    return
  if (u.kind === 'hero' && u.x * side(u.team) > map.sanctuary) return
  if (a.kind === 'hero') {
    if (a.choices[3] === 0) p *= 1.18
    if (a.choices[5] === 0) p *= 1.25
    if (a.pick === 4 && u.hp < u.max * 0.35) p *= 1.28
    if (a.pick === 6 && !moving(u)) p *= 1.35
    if (u.last) u.last[a.id] = g.time
  }
  if (u.mark > g.time) p *= 1.28
  if (u.pick === 0) p *= 0.84
  if (u.pick === 5 && u.hp < u.max * 0.4) p *= 0.72
  if (u.guard > g.time) p *= 0.52
  if (!moving(u)) p *= 0.6 + Math.max(0, g.time - 360) / 250
  if (a.kind === 'hero' || u.kind === 'hero') {
    g.events.push({
      type: 'damage',
      x: u.x,
      z: u.z,
      X: u.x,
      Z: u.z,
      t: a.team,
      time: g.time,
      source: a.id,
      target: u.id,
      amount: Math.ceil(Math.min(p, u.hp + u.shield)),
    })
  }
  let blocked = Math.min(p, u.shield)
  u.shield -= blocked
  if (a.kind === 'hero') a.damage += Math.min(p, u.hp + blocked)
  u.hp = Math.max(0, u.hp - p + blocked)
  u.hit = g.time
  u.recall = 0
  if (u.hp) return
  if (u.choices?.[5] === 1 && !(u.wind > g.time)) {
    u.wind = g.time + 90
    u.hp = u.max * 0.32
    u.safe = g.time + 1
    return
  }
  effect(g, 'burst', u, u, 3)
  if (a.team < 2) g.xp[a.team] += { hero: 155, tower: 300, camp: 160 }[u.kind] || 28
  if (u.kind === 'core' && g.winner === -1) g.winner = 1 - u.team
  if (u.kind === 'hero') {
    u.deaths++
    u.back = g.time + 9 + level(g, u.team)
    u.dest = null
    if (a.kind === 'hero') a.kills++
    for (let h of g.units.slice(0, 4))
      if (h !== a && h.team !== u.team && u.last[h.id] > g.time - 7) h.assists++
    u.last = {}
  }
  if (u.kind === 'camp') {
    let camp = g.camps[u.index]
    camp.at = g.time + 85
    camp.owner = a.team
    for (let i of [-1, 1]) wave(g, a.team, 'merc', camp.z + i)
  }
}
function shift(u, x, z) {
  x = clamp(x, 2 - map.width / 2, map.width / 2 - 2)
  z = clamp(z, 2 - map.height / 2, map.height / 2 - 2)
  if (u.team < 2) x = side(u.team) * Math.max(0.2 - map.sanctuary, x * side(u.team))
  if (!inside(x, z, 0.52) && clear(u, { x, z }, 0.5)) {
    u.x = x
    u.z = z
  }
}
function walk(u, b, amount) {
  if (!b || dist(u, b) < 0.22) return
  let goal = b
  if (!clear(u, b, 0.52)) {
    let score = Infinity
    for (let [x, z] of map.walls)
      for (let i of [-7, 7])
        for (let j of [-3.6, 3.6]) {
          let v = point(x + i, z + j),
            d = dist(u, v) + dist(v, b) + (clear(v, b, 0.52) ? 0 : 5)
          if (d < score && dist(u, v) > 0.3 && clear(u, v, 0.52)) {
            goal = v
            score = d
          }
        }
  }
  let d = dist(u, goal),
    s = Math.min(amount / d, 1)
  u.face = Math.atan2(goal.x - u.x, goal.z - u.z)
  u.walk = true
  shift(u, u.x + (goal.x - u.x) * s, u.z + (goal.z - u.z) * s)
}
function closest(g, u, r, filter) {
  let result
  for (let v of g.units) {
    if (!active(v) || !filter(v)) continue
    let d = dist(u, v)
    if (d <= r && clear(u, v)) {
      result = v
      r = d
    }
  }
  return result
}
function patient(g, u, r) {
  return (
    g.units
      .slice(0, 4)
      .filter((v) => v.team === u.team && active(v) && dist(u, v) <= r && clear(u, v))
      .sort((a, b) => a.hp / a.max - b.hp / b.max)[0] || u
  )
}
function crowd(g, u, key, d) {
  if (!moving(u) || u.resist > g.time) return
  u[key] = g.time + d
  if (key !== 'slow') {
    u.resist = g.time + d + 1.8
    u.recall = 0
    if (key === 'stun') u.pending = null
  }
}
function shoot(g, u, b, p, range, r = 0.55, angle = 0, target = -1) {
  let dir = Math.atan2(b.x - u.x, b.z - u.z) + angle
  g.shots.push({
    x: u.x,
    z: u.z,
    vx: Math.sin(dir),
    vz: Math.cos(dir),
    p,
    r,
    left: range,
    source: u.id,
    pick: u.pick,
    team: u.team,
    target,
  })
}
function resolve(g, u, skill, b) {
  let { effect: k, radius: r, value: p, duration: d } = skill
  if (k === 'bolt' || k === 'volley') {
    for (let i of k === 'bolt' ? [0] : [-2, -1, 0, 1, 2])
      shoot(g, u, b, p, skill.range * (u.choices[1] === 0 ? 1.2 : 1), 0.72, i * 0.115)
    return
  }
  if (['dash', 'blink', 'slam'].includes(k)) {
    shift(u, b.x, b.z)
    if (k === 'blink') u.safe = g.time + d
  }
  if (['slow', 'well', 'mine', 'rift', 'prison'].includes(k)) {
    g.fields.push({
      ...b,
      r,
      p,
      k,
      team: u.team,
      source: u.id,
      end: g.time + d,
      next: g.time + 0.25,
    })
    return
  }
  if (k === 'turret' || k === 'colossus' || k === 'forge') {
    for (let i = 0; i < (k === 'forge' ? 3 : 1); i++) {
      let v =
        k === 'turret'
          ? unit(g, 'sentry', u.team, b.x, b.z, 650, 8, p)
          : wave(g, u.team, 'merc', b.z)
      v.x = b.x
      v.z = b.z
      v.max = v.hp = k === 'colossus' ? 2400 : 650
      v.power = p
      v.until = g.time + d
    }
  }
  if (k === 'siege') u.siege = g.time + d
  if (k === 'armor') u.guard = g.time + d
  if (k === 'heal') {
    let v = patient(g, u, skill.range)
    heal(u, v, p)
    effect(g, 'heal', u, v)
    return
  }
  for (let v of g.units) {
    if (!active(v) || dist(b, v) > r || !clear(b, v)) continue
    if (v.team === u.team) {
      if (['shield', 'guard', 'armor'].includes(k) && v.kind === 'hero')
        v.shield = Math.min(v.armor + 600, v.shield + p)
      if (k === 'guard') v.safe = g.time + d
      if (k === 'cleanse') {
        v.mark = v.stun = v.root = v.slow = 0
        heal(u, v, p)
      }
      if (k === 'repair') heal(u, v, p)
      continue
    }
    if (
      [
        'shield',
        'cleanse',
        'guard',
        'repair',
        'turret',
        'forge',
        'colossus',
        'armor',
        'siege',
        'blink',
      ].includes(k)
    )
      continue
    if (k === 'mark') v.mark = g.time + d
    if (['stun', 'dash', 'slam'].includes(k)) crowd(g, v, 'stun', d)
    if (k === 'root') crowd(g, v, 'root', d)
    if (['pull', 'push', 'swap'].includes(k) && moving(v)) {
      let f = k === 'push' ? 1.7 : 0.18
      shift(v, b.x + (v.x - b.x) * f, b.z + (v.z - b.z) * f)
      crowd(g, v, 'slow', 1.4)
    }
    hurt(g, u, v, k === 'execute' && v.hp < v.max * 0.35 ? p * 2 : p)
  }
}
export function cast(g, u, i, aim) {
  if (
    !active(u) ||
    u.stun > g.time ||
    u.pending ||
    u.cd[i] > g.time ||
    (i === 3 && u.choices.length < 3)
  )
    return false
  let s = heroes[u.pick].abilities[i === 3 ? 3 + u.choices[2] : i]
  if (!s || (u.root > g.time && ['dash', 'blink', 'slam'].includes(s.effect))) return false
  let range = s.range * (u.choices[1] === 0 ? 1.2 : 1),
    target =
      aim ||
      closest(g, u, range + 2, (v) => v.team !== u.team) ||
      point(u.x - side(u.team) * range, u.z)
  let ratio = Math.min(1, range / Math.max(0.001, dist(target, u)))
  let b = point(
    clamp(u.x + (target.x - u.x) * ratio, 2 - map.width / 2, map.width / 2 - 2),
    clamp(u.z + (target.z - u.z) * ratio, 2 - map.height / 2, map.height / 2 - 2),
  )
  if (!clear(u, b, 0.52) || inside(b.x, b.z, 0.52)) return false
  u.cd[i] = g.time + s.cooldown * (u.choices[1] === 1 ? 0.85 : 1)
  u.recall = 0
  u.castSlot = i
  u.cast = g.time
  if (u.pick === 2) u.shield = Math.min(u.armor, u.shield + 55)
  if (range) u.face = Math.atan2(b.x - u.x, b.z - u.z)
  let delay = i === 3 ? 0.55 : s.effect === 'bolt' ? 0.2 : 0
  if (s.effect !== 'heal') effect(g, delay ? 'warn' : s.effect, u, b, s.radius, delay || undefined)
  if (delay) u.pending = { s, b, at: g.time + delay }
  else resolve(g, u, s, b)
  return true
}
function plan(g, u) {
  let t = u.team,
    s = side(t),
    cmd = g.commands[t],
    order = cmd?.end > g.time ? cmd.n : -1
  u.think = g.time + [0.89, 0.46, 0.23][g.difficulty]
  if (u.choices.length < 6) choose(g, u, (u.pick + u.choices.length + u.id) % 2)
  let low = u.hp / u.max
  u.retreat = low < 0.18 + g.difficulty * 0.055 || (u.retreat && low < 0.91)
  let enemy = closest(g, u, 13, (v) => v.team !== t && v.team !== 2)
  let base = point(map.core * s, 0),
    react = g.reactor.at - g.time < 6
  let ally = g.units[u.id ^ 1]
  let goal = point(-map.core * s, 0)
  if (react) goal = point(0, u.id % 2 ? 1 : -1)
  else if (u.id % 2 && g.time % 95 < 32 && g.time > 65 && order < 0) order = order < 0 ? 5 : order
  if (order === 5) {
    let camp =
      closest(g, u, 100, (v) => v.kind === 'camp') || g.units.find((v) => v.kind === 'camp' && v.hp)
    if (camp) goal = camp
  }
  if (order === 0) goal = point(-map.core * s, 0)
  if (order === 1 || g.units.some((v) => v.team === 1 - t && active(v) && dist(v, base) < 9))
    goal = base
  if (order === 3) goal = ally
  if (order === 4) goal = point(0, 0)
  if (u.retreat || order === 2) goal = point(map.spawn * s, 0)
  else if (enemy && dist(u, enemy) > u.range * 0.9 && order < 0 && !react && goal.kind !== 'camp')
    goal = enemy
  u.dest = point(goal.x, goal.z)
  let patientHero = patient(g, u, 9)
  if (u.pick === 3 && patientHero.hp < patientHero.max * 0.84) {
    cast(
      g,
      u,
      patientHero.hp < patientHero.max * 0.42 && u.choices.length >= 3 && u.cd[3] <= g.time ? 3 : 0,
      patientHero,
    )
  }
  if (enemy) {
    for (let i of [3, 2, 0, 1]) {
      let skill = heroes[u.pick].abilities[i === 3 ? 3 + (u.choices[2] || 0) : i]
      if (
        dist(u, enemy) > skill.range + skill.radius + 1 ||
        (skill.effect === 'blink' && !u.retreat)
      )
        continue
      if (cast(g, u, i, u.retreat && skill.effect === 'blink' ? goal : enemy)) break
    }
  }
}
function updateUnit(g, u, input) {
  let t = g.time,
    s = side(u.team),
    human = !!input
  u.walk = false
  if (!active(u)) {
    if (u.back != null && u.back <= t) {
      u.hp = u.max
      u.shield = u.armor
      u.x = map.spawn * s
      u.z = u.id % 2 ? 2 : -2
      u.safe = t + 2
      u.back = null
      u.pending = null
      u.dest = null
      effect(g, 'respawn', u, u, 2)
    }
    return
  }
  if (u.until < t) {
    u.hp = 0
    return
  }
  if (u.stun > t) return
  let reach = u.range
  if (u.kind === 'hero') {
    if (u.pending && u.pending.at <= t) {
      let { s: skill, b } = u.pending
      u.pending = null
      resolve(g, u, skill, b)
      effect(g, skill.effect, u, b, skill.radius)
    }
    if (u.x * s > map.sanctuary) {
      u.hp = Math.min(u.max, u.hp + dt * 340)
      u.shield = u.armor
    }
    if (t - (u.hit || 0) > 5) u.shield = Math.min(u.armor, u.shield + dt * 24)
    if (u.choices[4] === 1) u.hp = Math.min(u.max, u.hp + dt * 16)
    if (u.siege > t) reach += 4
    if (human) {
      if (input.talent != null) choose(g, u, input.talent)
      if (input.order != null) g.commands[u.team] = { n: input.order, end: t + 12 }
      if (input.dest) {
        u.dest = input.dest
        u.focus = null
        u.recall = 0
      }
      if (input.target != null) {
        u.focus = input.target
        u.dest = null
        u.recall = 0
      }
      if (input.recall) u.recall = t + 3
      if (input.cast != null) cast(g, u, input.cast, input.aim)
      if (input.dx || input.dz) {
        u.dest = point(u.x + input.dx * 3, u.z + input.dz * 3)
        u.focus = null
        u.recall = 0
      } else if (input.stop) u.dest = null
    } else if (u.think <= t) plan(g, u)
    if (u.recall) {
      if (u.recall <= t) {
        u.x = s * map.spawn
        u.z = 0
        u.dest = null
        u.recall = 0
      }
      return
    }
  } else if (u.kind === 'camp') u.dest = point(Math.sin(t * 0.7) * 2, map.camps[u.index][1])
  else if (moving(u)) u.dest = point(-map.core * s, 0)
  let focus =
    human &&
    g.units.find((v) => v.id === u.focus && active(v) && v.team !== u.team && visible(g, u.team, v))
  let target =
    focus && dist(u, focus) <= reach && clear(u, focus)
      ? focus
      : closest(
          g,
          u,
          reach,
          (v) =>
            v.team !== u.team &&
            (u.kind === 'hero' || v.team !== 2) &&
            (u.kind !== 'camp' || v.kind === 'hero'),
        )
  if (focus && focus !== target) u.dest = point(focus.x, focus.z)
  if (target && u.next <= t) {
    u.face = Math.atan2(target.x - u.x, target.z - u.z)
    u.attack = t
    let p = u.power
    if (u.kind === 'hero') {
      u.hits++
      if (u.pick === 1 && u.hits % 3 === 0) p *= 2
      if (u.pick === 3) heal(u, patient(g, u, 8), 34)
      if (u.pick === 7 && target.slow > t) p *= 1.45
      if (u.siege > t) p *= 1.65
    }
    u.next = t + (u.choices?.[4] === 0 ? 0.59 : 0.84)
    if (reach <= 3.5) {
      hurt(g, u, target, p)
      effect(g, 'strike', u, target)
    } else shoot(g, u, target, p, reach + 3, 0.6, 0, target.id)
  }
  if (!moving(u) || u.root > t || u.pending) return
  if (human && u.dest && dist(u, u.dest) < 0.23) u.dest = null
  if (
    target &&
    !human &&
    !u.retreat &&
    u.kind !== 'camp' &&
    !(u.kind === 'hero' && g.reactor.at <= t && dist(u, point(0, 0)) > 4) &&
    !(g.commands[u.team]?.end > t && u.kind === 'hero')
  )
    return
  if (human && focus === target && focus) return
  walk(u, u.dest, dt * u.speed * (u.slow > t ? 0.5 : 1))
}
function projectiles(g) {
  g.shots = g.shots.filter((o) => {
    let a = g.units.find((v) => v.id === o.source)
    if (!a) return false
    let target = g.units.find((v) => v.id === o.target && active(v)),
      len = Math.min(o.left, dt * 24)
    if (target) {
      let d = dist(o, target) || 1
      o.vx = (target.x - o.x) / d
      o.vz = (target.z - o.z) / d
    }
    let b = point(o.x + o.vx * len, o.z + o.vz * len)
    if (!clear(o, b)) return false
    for (let v of g.units) {
      if (v.team === o.team || !active(v) || (target && target !== v)) continue
      let k = clamp((v.x - o.x) * o.vx + (v.z - o.z) * o.vz, 0, len)
      if (Math.hypot(v.x - o.x - o.vx * k, v.z - o.z - o.vz * k) < o.r + 0.64) {
        hurt(g, a, v, o.p)
        effect(g, 'impact', a, v)
        return false
      }
    }
    Object.assign(o, b)
    o.left -= len
    return o.left > 0
  })
  for (let f of g.fields) {
    if (f.next > g.time) continue
    f.next = g.time + 0.65
    let a = g.units[f.source]
    for (let v of g.units) {
      if (!active(v) || v.team === f.team || dist(f, v) > f.r || !clear(f, v)) continue
      if (f.k === 'well' && moving(v)) shift(v, v.x + (f.x - v.x) * 0.42, v.z + (f.z - v.z) * 0.42)
      if (f.k === 'mine') {
        f.end = 0
        effect(g, 'burst', a, f, 3)
      }
      crowd(g, v, f.k === 'prison' ? 'root' : 'slow', 1.15)
      hurt(g, a, v, f.p)
    }
  }
  g.fields = g.fields.filter((f) => f.end > g.time)
}
function objective(g) {
  let r = g.reactor
  if (g.time < r.at) return
  let here = g.units.slice(0, 4).filter((u) => active(u) && Math.hypot(u.x, u.z) <= map.reactor)
  r.contested = here.some((u) => u.team === 0) && here.some((u) => u.team === 1)
  if (!here.length || r.contested) return
  let t = here[0].team
  r.value += side(t) * dt
  if (Math.abs(r.value) >= 7) {
    for (let u of here) u.captures++
    r.owner = t
    r.value = 0
    r.at = g.time + 85
    g.xp[t] += 260
    let drone = wave(g, t, 'siege')
    effect(g, 'capture', drone, drone, 6)
  }
}
export function tick(g, inputs = []) {
  if (g.winner !== -1) return
  g.time = ++g.tick * dt
  g.events = g.events.filter((e) => e.time > g.time - (e.delay || 0.55))
  if (g.tick % 310 === 1)
    for (let t of [0, 1]) for (let i = -1; i <= 1; i++) wave(g, t, 'drone', i * 1.4)
  g.camps.forEach((c, i) => {
    if (c.at <= g.time) {
      let v = unit(g, 'camp', 2, c.x, c.z, 1300, 6, 65, 2)
      v.index = i
      c.at = Infinity
      c.owner = -1
    }
  })
  for (let u of g.units) updateUnit(g, u, inputs[u.id])
  projectiles(g)
  objective(g)
  g.units = g.units.filter((v) => v.id < 10 || active(v))
}
export function visible(g, t, u) {
  return (
    u.team === t ||
    !moving(u) ||
    u.mark > g.time ||
    g.units.some(
      (v) => v.team === t && active(v) && dist(v, u) < (v.kind === 'hero' ? 16 : 11) && clear(v, u),
    )
  )
}
