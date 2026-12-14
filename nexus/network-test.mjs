import { WebSocket } from 'ws'
import { attach, validInput, view } from './rooms.mjs'
import { create, map } from './rules.mjs'
import { setTimeout as pause } from 'node:timers/promises'
import http from 'node:http'
import assert from 'node:assert/strict'
assert(!validInput({ damage: 999 }))
assert(!validInput({ dx: 10 }))
assert(!validInput({ cast: 4 }))
assert(view(create(), 0).units[2].hidden)
let server = http.createServer(),
  wins = [],
  sockets = [],
  bytes = 0,
  updates = 0
let host = attach(server, {
  identify: async (r) => ({ id: r.headers.cookie, name: r.headers.cookie }),
  persist: async (...a) => wins.push(a),
  report: async () => {},
  wait: 250,
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
function client(id, mode = 'casual', party = '', origin = 'https://www.sheethole.net') {
  let ws = new WebSocket('ws://127.0.0.1:' + server.address().port + '/nexus-api/live', {
    origin,
    headers: { cookie: id },
  })
  sockets.push(ws)
  ws.on('error', () => {})
  ws.on('open', () => {
    if (mode) ws.send(JSON.stringify({ join: mode, party, pick: 1 }))
  })
  let seq = 0
  ws.on('message', (raw) => {
    bytes += raw.length
    let a = JSON.parse(raw)
    if (a.offer) ws.send(JSON.stringify({ answer: true }))
    if (a.start) ws.slot = a.me
    if (a.state) {
      updates++
      ws.state = a.state
      let k = ++seq
      if (k % 9)
        setTimeout(
          () => {
            if (ws.readyState === 1)
              ws.send(
                JSON.stringify({ seq: k, input: { dx: ws.slot < 2 ? 1 : -1, dz: 0 }, stamp: 0 }),
              )
          },
          15 + ((k * 13) % 63),
        )
    }
  })
  return ws
}
let begin = performance.now(),
  cpu = process.cpuUsage()
try {
  let bad = client('bad', 'casual', '', 'https://invalid.test'),
    a = client('a'),
    b = client('b')
  await pause(650)
  assert.equal(bad.readyState, 3)
  assert.equal(a.slot, 0)
  assert.equal(b.slot, 2)
  let dup = client('a'),
    c = client('c', 'coop'),
    d = client('d', 'coop')
  let four = Array.from({ length: 4 }, (_, i) => client('p' + i, 'private', 'ORBITAL'))
  await pause(900)
  assert.equal(dup.readyState, 3)
  assert.equal(host.rooms.size, 3)
  assert.equal(c.slot, 0)
  assert.equal(d.slot, 1)
  assert.equal(new Set(four.map((w) => w.slot)).size, 4)
  assert(a.state.units[0].x > -map.spawn)
  assert.equal(a.state.units[2].x, undefined)
  a.terminate()
  await pause(400)
  let r = [...host.rooms][0]
  assert(r.g.units[0].think > 0)
  let resumed = client('a', null)
  await pause(520)
  assert.equal(resumed.slot, 0)
  await pause(800)
  for (let room of host.rooms) {
    for (let u of room.g.units.slice(4, 7)) u.hp = 1
    room.g.units[5].hp = room.g.units[6].hp = 0
    let hero = room.g.units[2]
    hero.x = 1 - map.core
    hero.z = 0
    hero.next = 0
  }
  await pause(600)
  assert.equal(wins.length, 2)
  assert.equal(four[0].state.winner, 1)
  assert.equal(resumed.state.winner, b.state.winner)
  const timed = [client('timed-one', 'coop'), client('timed-two', 'coop')]
  await pause(650)
  const match = [...host.rooms][0]
  assert(match)
  match.g.tick = 21599
  await pause(350)
  assert(timed.every((ws) => ws.state?.draw && ws.state.winner === -1 && ws.readyState === 3))
  assert.equal(wins.length, 2)
  console.log('18-minute limit returned a draw to both clients and skipped settlement.')
  console.log(
    'Passed solo + autofill, coop, private four, origin, duplicate, reconnect, takeover, forced final combat, private exclusion.',
  )
  console.log({
    updates,
    bytes,
    ms: performance.now() - begin,
    cpu: process.cpuUsage(cpu),
    rss: process.memoryUsage().rss,
  })
} finally {
  sockets.forEach((w) => w.terminate())
  host.close()
  server.close()
}
