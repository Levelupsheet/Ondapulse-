// Optional isolated PostgreSQL-compatible PGlite harness. No production DB connection.
// Install @electric-sql/pglite@0.3.14 in a temporary directory, then set PGLITE_MODULE to its dist/index.js.
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
if(!process.env.PGLITE_MODULE)throw Error('PGLITE_MODULE required (isolated fixture only)');
const {PGlite}=await import(process.env.PGLITE_MODULE);
const db=new PGlite();
const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002';
const q='00000000-0000-4000-8000-000000000011',r='00000000-0000-4000-8000-000000000012';
await db.exec(`CREATE SCHEMA universe;
CREATE TABLE universe.accounts(id uuid PRIMARY KEY);
CREATE TABLE universe.points_bundles(points int PRIMARY KEY);
CREATE TABLE universe.points_entries(account_id uuid,bucket text,delta int,source text,kind text,ref text UNIQUE);
CREATE FUNCTION universe.post_points(uuid,text,integer,text,text,text) RETURNS void LANGUAGE sql AS $$ INSERT INTO universe.points_entries VALUES($1,$2,$3,$4,$5,$6) $$;
INSERT INTO universe.accounts VALUES('${a}'),('${b}');
INSERT INTO universe.points_bundles VALUES(100);
`);
await db.exec(await readFile(new URL('../migrations/009-sheet-pay.sql',import.meta.url),'utf8'));
await db.exec(`INSERT INTO universe.pay_intents(id,account_id,method,points,cents,token_atomic,deposit_address,expires_at) VALUES
('${q}','${a}','sheet',100,199,1000000,'0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',now()+interval '1 hour'),
('${r}','${b}','sheet',100,199,1000000,'0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',now()+interval '1 hour');`);
const credit=(id,ref,amount=1000000)=>db.query("SELECT universe.pay_credit($1,'sheet',$2,$3) AS points",[id,ref,amount]);
await assert.rejects(credit(q,'receipt1'),/Payments suspended/);
await db.exec('UPDATE universe.pay_control SET emergency_stop=false');
const result=await Promise.all([credit(q,'receipt1'),credit(q,'receipt1')]);
assert.ok(result.every(v=>v.rows[0].points===120));
await assert.rejects(credit(q,'different-receipt'),/Conflicting receipt/);
await assert.rejects(credit(r,'receipt1'),/duplicate key/);
await assert.rejects(credit(r,'receipt2',999999),/Amount mismatch/);
const ledger=(await db.query('SELECT bucket,delta FROM universe.points_entries')).rows;
assert.deepEqual(ledger,[{bucket:'purchased',delta:120}]);
const splits=(await db.query('SELECT burn_reserved_atomic::text AS burn,treasury_atomic::text AS treasury FROM universe.pay_treasury_allocations')).rows;
assert.deepEqual(splits,[{burn:'200000',treasury:'800000'}]);
assert.equal((await db.query('SELECT count(*)::int AS n FROM universe.pay_receipts')).rows[0].n,1);
await db.exec('UPDATE universe.pay_control SET emergency_stop=true');
await assert.rejects(credit(r,'receipt2'),/Payments suspended/);
await db.close();
console.log('PASS: migration syntax; suspension; concurrent duplicate calls; conflicting/provider replay; amount mismatch; atomic purchased-credit and 20/80 allocation; emergency re-suspension. Fixture ledger, not production.');
