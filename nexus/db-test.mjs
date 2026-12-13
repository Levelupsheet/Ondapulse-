import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { heroes, create } from './rules.mjs'
const db = new PGlite()
await db.exec(`CREATE TABLE account_sessions (subject text,token_hash text,expires_at timestamptz,verified_admin_email text);
CREATE TABLE sheet_identity_profiles(subject text,display_name text);
INSERT INTO sheet_identity_profiles VALUES ('google:test','Synthetic');`)
for (let i = 0; i < 2; i++) await db.exec(readFileSync('schema.sql', 'utf8'))
let token = randomUUID(),
  hash = createHash('sha256').update(token).digest('base64url')
await db.query("INSERT INTO account_sessions VALUES ('google:test',$1,now()+interval '1 hour',NULL)", [
  hash,
])
const service = readFileSync('service.mjs', 'utf8')
const logic = service.slice(service.indexOf('async function identify'), service.indexOf('const server'))
const fake = { query: (...args) => db.query(...args), connect: async () => ({ ...fake, release() {} }) }
const { identify, persist } = new Function(
  'pool',
  'env',
  'heroes',
  'createHash',
  logic + ';return {identify,persist}',
)(fake, {}, heroes, createHash)
const req = { headers: { cookie: '__Host-onda-session=' + token } }
assert.equal((await identify(req)).id, 'google:test')
await db.exec("UPDATE account_sessions SET expires_at=now()-interval '1 hour'")
assert.equal(await identify(req), undefined)
let g = create()
g.winner = 0
g.time = 600
let id = randomUUID()
for (let i = 0; i < 2; i++) await persist(id, 'casual', g, ['google:test'])
let rows = (await db.query('SELECT xp,sp FROM nexus_results')).rows
assert.deepEqual(rows, [{ xp: 80, sp: 0 }])
await assert.rejects(db.exec('UPDATE nexus_results SET sp=1'))
console.log(
  'Passed embedded Postgres schema reapplication, session expiry, idempotent settlement and blocked SP writes.',
)
await db.close()
