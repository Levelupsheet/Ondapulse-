// End-to-end, isolated loopback PostgreSQL cluster. No production environment inherited.
import { execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { createHash, randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import assert from 'node:assert/strict'
import pg from 'pg'
import { WebSocket } from 'ws'

const dir = mkdtempSync(join(tmpdir(), 'nx-db-'))
const childEnv = { PATH: process.env.PATH, LANG: 'C', HOME: dir }
const pgRun = (name, ...args) =>
  execFileSync(join(process.env.PG_BIN || '/usr/bin', name), args, { env: childEnv, stdio: 'pipe' })
const origin = 'https://www.sheethole.net'
const tokens = Array.from({ length: 4 }, () => randomUUID())
const sockets = []
let service, db, cluster, heartbeat
async function freePort() {
  const probe = createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const port = probe.address().port
  await new Promise((resolve) => probe.close(resolve))
  return port
}
try {
  const dbPort = await freePort(),
    password = randomUUID()
  writeFileSync(dir + '/password', password, { mode: 0o600 })
  pgRun(
    'initdb',
    '-D',
    dir + '/data',
    '-U',
    'nx',
    '-E',
    'UTF8',
    '--no-locale',
    '--auth-local=trust',
    '--auth-host=scram-sha-256',
    '--pwfile=' + dir + '/password',
  )
  pgRun(
    'pg_ctl',
    '-D',
    dir + '/data',
    '-l',
    dir + '/log',
    '-o',
    "-c unix_socket_directories='' -h 127.0.0.1 -p " + dbPort,
    '-w',
    'start',
  )
  cluster = true
  const connectionString = 'postgresql://nx:' + password + '@127.0.0.1:' + dbPort + '/postgres'
  db = new pg.Client({ connectionString })
  assert.equal(db.host, '127.0.0.1')
  await db.connect()
  await db.query(
    'CREATE TABLE account_sessions(subject text,token_hash text,expires_at timestamptz,verified_admin_email text);CREATE TABLE sheet_identity_profiles(subject text,display_name text);',
  )
  await db.query(readFileSync('schema.sql', 'utf8'))
  for (const [i, token] of tokens.entries()) {
    const subject = 'google:fixture' + i
    await db.query("INSERT INTO account_sessions VALUES ($1,$2,now()+interval '1 hour',NULL)", [
      subject,
      createHash('sha256').update(token).digest('base64url'),
    ])
    await db.query('INSERT INTO sheet_identity_profiles VALUES ($1,$2)', [subject, 'Fixture ' + i])
  }
  const port = await freePort()
  // Only accelerate the simulation timer. Leave socket, session and DB clocks real.
  writeFileSync(
    dir + '/scheduler.mjs',
    `const real=global.setInterval
  global.setInterval=(fn,ms,...args)=>real(fn,ms===50&&fn.name==='update'?4:ms,...args)`,
  )
  service = spawn(process.execPath, ['--import', dir + '/scheduler.mjs', 'service.mjs'], {
    env: { ...childEnv, PORT: String(port), NEXUS_DATABASE_URL: connectionString },
    stdio: 'inherit',
  })
  const base = 'http://127.0.0.1:' + port
  const headers = (i) => ({ origin, cookie: '__Host-onda-session=' + tokens[i] })
  const get = (path, i) => fetch(base + '/nexus-api/' + path, { headers: headers(i) })
  for (let n = 0; n < 100; n++) {
    if (await fetch(base + '/health').catch(() => null)) break
    await wait(50)
  }
  assert.equal((await get('me', -1)).status, 401)
  assert.deepEqual(await (await get('board')).json(), [])
  const slots = new Set()
  for (let i = 0; i < 4; i++) {
    const profile = await (await get('me', i)).json()
    assert.equal(profile.name, 'Fixture ' + i)
    const ws = new WebSocket(base.replace('http:', 'ws:') + '/nexus-api/live', {
      headers: headers(i),
    })
    sockets.push(ws)
    ws.seq = 0
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw)
      if (msg.offer) ws.send('{"answer":true}')
      if (msg.start) {
        ws.slot = msg.me
        slots.add(ws.slot)
      }
      if (msg.state) ws.state = msg.state
    })
    await once(ws, 'open')
    ws.send(JSON.stringify({ join: 'casual', party: '', pick: [1, 0, 5, 3][i] }))
  }
  heartbeat = setInterval(() => {
    for (const ws of sockets) {
      if (!ws.state || ws.readyState !== 1) continue
      const s = ws.state,
        team = ws.slot >> 1
      const target =
        s.units
          .filter((u) => u.kind === 'tower' && u.team !== team && u.hp > 0)
          .sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0] ||
        s.units.find((u) => u.kind === 'core' && u.team !== team)
      if (!target) continue
      const input = {
        target: target.id,
        talent: 0,
        cast: ws.seq % 3,
        aim: { x: target.x, z: target.z },
      }
      ws.send(JSON.stringify({ seq: ++ws.seq, stamp: performance.now(), input }))
    }
  }, 85)
  const end = Date.now() + 120000
  while (Date.now() < end && sockets.some((w) => w.readyState !== 3)) await wait(200)
  assert.equal(slots.size, 4)
  const result = sockets.map((w) => w.state?.winner)
  console.log(
    'Service final times',
    sockets.map((w) => w.state?.time),
    'winners',
    result,
  )
  assert(result.every((w) => w === result[0] && [0, 1].includes(w)))
  for (let i = 0; i < 60; i++) {
    if ((await db.query('SELECT * FROM nexus_results')).rowCount === 4) break
    await wait(50)
  }
  const rows = (await db.query('SELECT xp,sp FROM nexus_results ORDER BY xp')).rows
  assert.deepEqual(
    rows.map((r) => r.xp),
    [40, 40, 80, 80],
  )
  assert(rows.every((r) => r.sp === 0))
  assert.equal((await (await get('board')).json()).length, 2)
  for (let i = 0; i < 4; i++) {
    const profile = await (await get('me', i)).json()
    assert.equal(profile.history.length, 1)
    assert.equal(profile.xp, profile.mastery[0].xp)
  }
  console.log(
    'Four active clients, synthetic sessions, PostgreSQL settlement, XP, zero SP, board and profiles passed.',
  )
} finally {
  clearInterval(heartbeat)
  for (const ws of sockets) ws.terminate()
  if (service && service.exitCode === null) {
    service.kill()
    await once(service, 'exit')
  }
  if (db) await db.end()
  if (cluster) pgRun('pg_ctl', '-D', dir + '/data', '-m', 'fast', '-w', 'stop')
  if (!cluster)
    try {
      console.error(readFileSync(dir + '/log', 'utf8'))
    } catch {}
  rmSync(dir, { recursive: true, force: true })
}
