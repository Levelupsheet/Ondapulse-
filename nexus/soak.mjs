import { attach } from './rooms.mjs'
import { WebSocket } from 'ws'
import assert from 'node:assert/strict'
import http from 'node:http'
import { setTimeout as wait } from 'node:timers/promises'
let run
const real = setInterval
global.setInterval = (fn, ms) => {
  run = fn
  return real(() => {}, 60000)
}
const server = http.createServer(),
  receipts = []
const host = attach(server, {
  identify: async (req) => ({ id: req.headers.cookie, name: req.headers.cookie }),
  persist: async (...r) => receipts.push(r),
})
global.setInterval = real
await new Promise((done) => server.listen(0, '127.0.0.1', done))
let clients = [],
  bytes = 0,
  count = 0
let cpu = process.cpuUsage(),
  start = performance.now()
try {
  for (let i = 0; i < 4; i++) {
    let ws = new WebSocket('ws://127.0.0.1:' + server.address().port + '/nexus-api/live', {
      origin: 'https://www.sheethole.net',
      headers: { cookie: 'Pilot' + i },
    })
    clients.push(ws)
    ws.on('open', () => ws.send(JSON.stringify({ join: 'casual', party: '', pick: [0, 2, 1, 3][i] })))
    ws.on('message', (raw) => {
      bytes += raw.length
      count++
      let a = JSON.parse(raw)
      if (a.offer) ws.send('{"answer":true}')
      if (a.start) ws.slot = a.me
      if (a.state) ws.state = a.state
    })
  }
  await wait(150)
  run()
  await wait(200)
  let room = [...host.rooms][0]
  assert(room)
  for (let i = 0; i < 32; i++) {
    for (let ws of clients)
      ws.send(JSON.stringify({ seq: i, stamp: i, input: { dx: ws.slot < 2 ? 1 : -1, dz: 0 } }))
    await wait(40)
    run()
  }
  await wait(1900)
  // Let the server use its idle-player policy. Accelerate only the scheduler.
  for (let i = 0; i < 21600 && host.rooms.size; i++) {
    run()
    if (i % 10 === 0) await wait(1)
  }
  await wait(250)
  assert(room.g.winner >= 0)
  assert(clients.every((c) => c.state.winner === room.g.winner))
  assert.equal(receipts.length, 1)
  assert(receipts[0][3].every((id) => id === null))
  console.log({
    seconds: room.g.time,
    winner: room.g.winner,
    bytes,
    count,
    cpu: process.cpuUsage(cpu),
    wall: performance.now() - start,
    rss: process.memoryUsage().rss,
  })
} finally {
  host.close()
  server.close()
  clients.forEach((c) => c.terminate())
}
