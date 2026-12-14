import assert from 'node:assert/strict'
import { cast, choose, create, tick, heroes, clear, dt } from './rules.mjs'
assert(!clear({ x: 14, z: 0 }, { x: 14, z: 17 }))
for (let [i, h] of heroes.entries()) {
  for (let j = 0; j < 5; j++) {
    let g = create([i, 0, 2, 3], 1, true),
      p = g.units[0],
      e = g.units[2]
    p.x = 0
    p.z = 0
    e.x = 2
    e.z = 0
    e.hp = e.max = 5000
    p.hp -= 500
    p.shield = 0
    for (let k = 0; k < 6; k++) assert(choose(g, p, k === 2 ? +(j === 4) : 0))
    assert(!choose(g, p, 0))
    let index = Math.min(3, j)
    assert(cast(g, p, index, e), h.abilities[j].name)
    assert.equal(p.castSlot, index)
    const warn = g.events.find((e) => e.type === 'warn')
    if (index === 3 || h.abilities[j].effect === 'bolt')
      assert.equal(warn.delay, index === 3 ? 0.55 : 0.2)
    assert(!cast(g, p, index, e))
    for (let k = 0; k < 16; k++) tick(g, [{}, {}, {}, {}])
    assert(p.cd[index] > g.time && Number.isFinite(e.hp))
    let effect = h.abilities[j].effect
    if (['shield', 'guard', 'armor'].includes(effect)) assert(p.shield > 0)
    else if (['heal', 'repair', 'cleanse'].includes(effect)) assert(p.healing > 0)
    else if (['turret', 'colossus', 'forge'].includes(effect)) assert(g.units.some((u) => u.until))
    else if (effect === 'blink') assert(p.x > 1)
    else if (effect === 'siege') assert(p.siege > 0)
    else assert(p.damage > 0, h.abilities[j].name)
  }
}
let g = create()
g.reactor.at = 0
let controls = [{}, {}, {}, {}]
for (let i of [0, 2]) g.units[i].x = 0
for (let i = 0; i < 12; i++) tick(g, controls)
assert(g.reactor.contested && g.reactor.value === 0)
g.units[2].x = 30
for (let i = 0; i < 150; i++) tick(g, controls)
assert.equal(g.reactor.owner, 0)
assert(g.units.some((u) => u.kind === 'siege'))
console.log(
  '40 ability casts, cooldown locks, talent limits, obstruction, contested and captured reactor passed.',
)
let durations = [],
  cpu = process.cpuUsage(),
  begin = performance.now()
for (let i = 0; i < 12; i++) {
  let g = create(
    [0, 1, 2, 3].map((k) => (i + k) % 8),
    i % 3,
  )
  while (g.winner < 0 && g.time < 1080) tick(g)
  assert(g.winner >= 0)
  assert(g.units.some((u) => u.kind === 'core' && !u.hp))
  assert(g.units.some((u) => u.deaths && u.hp))
  durations.push(Math.round(g.time))
}
console.log({
  durations,
  mean: durations.reduce((x, y) => x + y) / durations.length,
  wallMs: performance.now() - begin,
  cpu: process.cpuUsage(cpu),
  rss: process.memoryUsage().rss,
})
// Basic attacks must inflict damage without any player casting or bot planning.
for (let pick = 0; pick < 8; pick++) {
  const sim = create([pick, 1, 3, 4])
  const [u, , enemy] = sim.units
  u.x = -1
  enemy.x = heroes[pick].range > 3.5 ? 4 : 1
  u.z = enemy.z = 0
  const old = enemy.shield + enemy.hp
  tick(sim, [{}, {}, {}, {}])
  assert.equal(u.hits, 1)
  if (heroes[pick].range > 3.5)
    assert(sim.shots.some((s) => s.pick === pick && s.target === enemy.id))
  for (let i = 0; i < 6; i++) tick(sim, [{}, {}, {}, {}])
  assert(enemy.shield + enemy.hp < old)
  assert(
    sim.events.some((e) => e.t === 0 && e.pick === pick && ['impact', 'strike'].includes(e.type)),
  )
}
console.log('All 8 basic attacks fired, hit and emitted a matching visual event.')
