import http from 'node:http'
import pg from 'pg'
import { createHash } from 'node:crypto'
import { attach } from './rooms.mjs'
import { heroes } from './rules.mjs'
const env = process.env,
  origin = 'https://www.sheethole.net'
if (!env.NEXUS_DATABASE_URL || !Number(env.PORT)) throw Error('Configure a verified port and database')
const pool = new pg.Pool({
  connectionString: env.NEXUS_DATABASE_URL,
  max: 4,
  statement_timeout: 3000,
  connectionTimeoutMillis: 3000,
})
const balances = env.NEXUS_BALANCE_READ_URL
  ? new pg.Pool({ connectionString: env.NEXUS_BALANCE_READ_URL, max: 1, statement_timeout: 1500 })
  : null
for (let db of [pool, balances]) db?.on('error', () => console.error('Nexus connection unavailable'))
async function identify(req) {
  const token = req.headers.cookie?.match(/(?:^|;\s*)__Host-onda-session=([^;]+)/)?.[1]
  if (!token) return
  const {
    rows: [u],
  } = await pool.query(
    `SELECT s.subject AS id, left(p.display_name,22) AS name,s.verified_admin_email,s.expires_at
 FROM account_sessions s JOIN sheet_identity_profiles p USING(subject)
 WHERE s.token_hash=$1 AND s.expires_at>now()`,
    [createHash('sha256').update(token).digest('base64url')],
  )
  if (!u?.id.startsWith('google:')) return
  const admin =
    !!u.verified_admin_email &&
    (env.ONDAPULSE_ADMIN_EMAILS || '')
      .split(',')
      .some((x) => x.trim().toLowerCase() === u.verified_admin_email.toLowerCase())
  return { id: u.id, name: u.name || 'Pilot', admin, expires: new Date(u.expires_at).getTime() }
}
async function persist(id, mode, g, ids) {
  const db = await pool.connect()
  try {
    await db.query('BEGIN')
    for (let i = 0; i < 4; i++) {
      if (!ids[i]) continue
      let u = g.units[i],
        win = g.winner === u.team
      await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', [ids[i]])
      await db.query(
        `INSERT INTO nexus_results(match_id,subject,hero,mode,result,duration,xp,stats)
    SELECT $1,$2,$3,$4,$5,$6,CASE WHEN count(*)<20 THEN $7::int ELSE 0 END,$8::jsonb
    FROM nexus_results WHERE subject=$2 AND created>now()-interval '24 hours'
    ON CONFLICT DO NOTHING`,
        [
          id,
          ids[i],
          heroes[u.pick].id,
          mode,
          win ? 'victory' : 'defeat',
          Math.ceil(g.time),
          win ? 80 : 40,
          JSON.stringify({
            kills: u.kills,
            deaths: u.deaths,
            assists: u.assists,
            damage: u.damage,
            healing: u.healing,
            captures: u.captures,
          }),
        ],
      )
    }
    await db.query('COMMIT')
  } catch (e) {
    await db.query('ROLLBACK')
    throw e
  } finally {
    db.release()
  }
}
const server = http.createServer(async (req, res) => {
  const reply = (status, data) => {
    res.writeHead(status, {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json',
    })
    res.end(JSON.stringify(data))
  }
  if (req.url === '/health') return reply(200, { rooms: live.rooms.size, queued: live.waiting.size })
  if (req.method !== 'GET' || req.headers.origin !== origin) return reply(403, {})
  try {
    if (req.url === '/nexus-api/board') {
      const { rows } =
        await pool.query(`SELECT left(display_name,22) AS name,count(*)::int AS wins FROM nexus_results JOIN sheet_identity_profiles USING(subject)
   WHERE valid AND mode='casual' AND result='victory' GROUP BY subject,display_name ORDER BY wins DESC LIMIT 20`)
      return reply(200, rows)
    }
    if (req.url !== '/nexus-api/me') return reply(404, {})
    const user = await identify(req)
    if (!user) return reply(401, {})
    let sp = null
    if (balances)
      try {
        sp = Number(
          (await balances.query('SELECT universe.abyss_balance($1) AS balance', [user.id.slice(7)]))
            .rows[0].balance,
        )
      } catch {}
    let { rows: history } = await pool.query(
      'SELECT hero,result,duration FROM nexus_results WHERE valid AND subject=$1 ORDER BY created DESC LIMIT 12',
      [user.id],
    )
    let { rows: mastery } = await pool.query(
      'SELECT hero,sum(xp)::int AS xp FROM nexus_results WHERE valid AND subject=$1 GROUP BY hero',
      [user.id],
    )
    reply(200, {
      name: user.name,
      admin: user.admin,
      sp,
      history,
      mastery,
      xp: mastery.reduce((a, v) => a + v.xp, 0),
    })
  } catch {
    reply(503, {})
  }
})
const report = (id, a, b) =>
  pool.query(
    'INSERT INTO nexus_reports(match_id,reporter,target) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',
    [id, a, b],
  )
const live = attach(server, { identify, persist, report })
server.listen(Number(env.PORT), '127.0.0.1')
process.on('SIGTERM', () => {
  live.close()
  server.close()
  pool.end()
  balances?.end()
})
