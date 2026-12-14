import {recordCommunityActivity as record} from '../server/community.js';
import test from 'node:test';
import assert from 'node:assert/strict';
test('daily activity coalesces overlapping polls and retries failed inserts',async()=>{
 let inserts=0;
 const pool={query:async()=>{if(++inserts===1)throw Error('offline')}};
 const run=()=>record(pool,'google:pilot','abyss');
 await assert.rejects(run);
 await Promise.all(Array.from({length:800},run));
 assert.equal(inserts,2);
 await record(pool,'google:other','abyss');
 assert.equal(inserts,3);
});
