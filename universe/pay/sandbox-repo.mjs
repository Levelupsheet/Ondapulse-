// Standalone synthetic ledger. Deliberately never accepts an EC2/prod DATABASE_URL.
import {readFile} from 'node:fs/promises';
import {BUNDLES} from '../../server/pay/policy.js';
export const FIXTURE_ACCOUNT='00000000-0000-4000-8000-000000000001';
export async function sandboxRepository(db){
 await db.exec(`CREATE SCHEMA IF NOT EXISTS universe;
 CREATE TABLE IF NOT EXISTS universe.accounts(id uuid PRIMARY KEY);
 CREATE TABLE IF NOT EXISTS universe.points_bundles(points int PRIMARY KEY);
 CREATE TABLE IF NOT EXISTS universe.points_entries(account_id uuid,bucket text,delta int,source text,kind text,ref text UNIQUE);
 CREATE OR REPLACE FUNCTION universe.post_points(uuid,text,integer,text,text,text) RETURNS void LANGUAGE sql AS $$ INSERT INTO universe.points_entries VALUES($1,$2,$3,$4,$5,$6) $$;
 INSERT INTO universe.accounts VALUES('${FIXTURE_ACCOUNT}') ON CONFLICT DO NOTHING;
 INSERT INTO universe.points_bundles VALUES ${BUNDLES.map(b=>'('+b.points+')').join(',')} ON CONFLICT DO NOTHING;`);
 await db.exec(await readFile(new URL('../migrations/009-sheet-pay.sql',import.meta.url),'utf8'));
 await db.exec(`CREATE TABLE IF NOT EXISTS universe.sandbox_events(id text PRIMARY KEY,kind text NOT NULL);
 CREATE TABLE IF NOT EXISTS universe.sandbox_review(event_id text PRIMARY KEY,intent_id uuid,order_id text,capture_id text,reason text NOT NULL);
 CREATE TABLE IF NOT EXISTS universe.sandbox_bootstrap(singleton boolean PRIMARY KEY CHECK(singleton));
 WITH initial AS (INSERT INTO universe.sandbox_bootstrap VALUES(true) ON CONFLICT DO NOTHING RETURNING singleton) UPDATE universe.pay_control SET emergency_stop=false WHERE EXISTS(SELECT 1 FROM initial);`);
 const rowToIntent=r=>r?{id:r.id,method:r.method,points:r.points,cents:r.cents,providerOrder:r.provider_order,createdAt:new Date(r.created_at).getTime(),expiresAt:new Date(r.expires_at).getTime()}:null;
 async function forAccount(accountId=FIXTURE_ACCOUNT){
 if(!/^[0-9a-f-]{36}$/i.test(accountId))throw Error('Invalid isolated account');
 await db.query('INSERT INTO universe.accounts(id) VALUES($1) ON CONFLICT DO NOTHING',[accountId]);
 async function find(id){return rowToIntent((await db.query('SELECT * FROM universe.pay_intents WHERE id=$1 AND account_id=$2',[id,accountId])).rows[0]);}
 return {db,isolatedFixture:true,find,
  async create(id,price,now){await db.query("INSERT INTO universe.pay_intents(id,account_id,method,points,cents,created_at,expires_at) VALUES($1,$2,'paypal',$3,$4,$5,$6) ON CONFLICT(id) DO NOTHING",[id,accountId,price.points,price.cents,new Date(now).toISOString(),new Date(now+30*60*1000).toISOString()]);const found=await find(id);if(!found)throw Error('Intent belongs to another account');return found;},
  async bind(id,order){const r=await db.query('UPDATE universe.pay_intents SET provider_order=$2 WHERE id=$1 AND account_id=$3 AND (provider_order IS NULL OR provider_order=$2) RETURNING id',[id,order,accountId]);if(r.rows.length!==1)throw Error('Order conflict');},
  async findProvider(order,capture){return rowToIntent((await db.query('SELECT q.* FROM universe.pay_intents q LEFT JOIN universe.pay_receipts r ON r.intent_id=q.id WHERE q.account_id=$1 AND (q.provider_order=$2 OR r.external_id=$3)',[accountId,order||null,capture||null])).rows[0]);},
  async findProviderGlobal(order,capture){return rowToIntent((await db.query('SELECT q.* FROM universe.pay_intents q LEFT JOIN universe.pay_receipts r ON r.intent_id=q.id WHERE q.provider_order=$1 OR r.external_id=$2',[order||null,capture||null])).rows[0]);},
  async eventExists(id){return Boolean((await db.query('SELECT 1 FROM universe.sandbox_events WHERE id=$1',[id])).rows.length);},
  async recordEvent(id,kind){await db.query('INSERT INTO universe.sandbox_events VALUES($1,$2) ON CONFLICT DO NOTHING',[id,kind]);},
  async review(id,intent,order,capture,reason){await db.query('INSERT INTO universe.sandbox_review VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',[id,intent,order,capture,reason]);},
  async hasReview(id,order){return Boolean((await db.query('SELECT 1 FROM universe.sandbox_review WHERE intent_id=$1 OR order_id=$2 OR (intent_id IS NULL AND order_id IS NULL)',[id,order])).rows.length);},
  async balance(){return Number((await db.query("SELECT coalesce(sum(delta),0)::text AS balance FROM universe.points_entries WHERE account_id=$1 AND bucket='purchased'",[accountId])).rows[0].balance);},
  async history(){return (await db.query('SELECT q.id,q.points,q.cents,q.provider_order,r.external_id,r.purchased_points,EXISTS(SELECT 1 FROM universe.sandbox_review v WHERE v.intent_id=q.id OR v.order_id=q.provider_order) AS review FROM universe.pay_intents q LEFT JOIN universe.pay_receipts r ON r.intent_id=q.id WHERE q.account_id=$1 ORDER BY q.created_at DESC LIMIT 100',[accountId])).rows;}
 };
 }
 const root=await forAccount();return {...root,forAccount};
}
