import test from 'node:test';
import assert from 'node:assert/strict';
import {entryInput,shippingInput,encryptShipping,decryptShipping,notificationAdapter} from '../server/community-experience.js';
test('new registration vs returning acknowledgement: strict fields, no SP or SMS collection',()=>{
 const base={fingerprint:'a'.repeat(64),mode:'returning'};assert.ok(entryInput(base));assert.equal(entryInput({...base,sp:1}),null);
 const reg={...base,mode:'register',country:'US',state:'VA',ageConfirmed:true,rulesAccepted:true,privacyAccepted:true,anonymousDirectory:false,emailNotices:true};
 assert.ok(entryInput(reg));for(const key of ['ageConfirmed','rulesAccepted','privacyAccepted'])assert.equal(entryInput({...reg,[key]:false}),null);
 assert.equal(entryInput({...reg,phone:'123'}),null);
});
test('address validation and authenticated encryption; wrong campaign or missing key rejects',()=>{
 const input=shippingInput({name:'Fixture',address:'1 Test Way',unit:'',city:'Norfolk',state:'VA',country:'US',postal:'23510',confirmed:true});
 assert.ok(input);assert.equal(shippingInput({...input,confirmed:false}),null);
 const env={UNIVERSE_COMMUNITY_SHIPPING_KEY:'ab'.repeat(32)},cipher=encryptShipping(input,'campaign',env);
 assert.ok(!cipher.includes('Fixture'));assert.deepEqual(decryptShipping(cipher,'campaign',env),input);assert.throws(()=>decryptShipping(cipher,'wrong',env));assert.throws(()=>encryptShipping(input,'campaign',{}));
});
test('notification templates mock only, default disabled',async()=>{
 let sent=0;const provider={send:async m=>{sent++;assert.match(m.text,/No fee/);assert.doesNotMatch(m.subject,/winner/i);return {status:'sent'};}};
 assert.equal((await notificationAdapter({provider}).deliver('winner','fixture','test@example.invalid')).status,'disabled');
 assert.equal((await notificationAdapter({provider,approved:true}).deliver('winner','fixture','test@example.invalid')).status,'sent');assert.equal(sent,1);
});
