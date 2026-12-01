import test from 'node:test';
import assert from 'node:assert/strict';
import {discoverModels} from '../universe/models.mjs';

test('Gemini discovery follows the same endpoint and deduplicates two fixture pages',async()=>{
  let n=0;
  const rows=await discoverModels('gemini','fixture',async(url,options)=>{
    assert.equal(url.origin,'https://generativelanguage.googleapis.com');
    assert.equal(options.redirect,'error');
    assert.equal(options.headers['x-goog-api-key'],'fixture');
    assert.equal(url.searchParams.has('pageToken'),n>0);
    return Response.json({models:[{name:'models/test',inputTokenLimit:200}],nextPageToken:n++?'':'page2'});
  });
  assert.equal(n,2);assert.equal(rows.length,1);assert.equal(rows[0].inputTokenLimit,200);
});
test('OpenAI catalog reads model IDs without inferring prices or entitlement',async()=>{
  const rows=await discoverModels('openai','fixture',async(url,options)=>{
    assert.equal(url.href,'https://api.openai.com/v1/models');assert.equal(options.headers.Authorization,'Bearer fixture');
    return Response.json({data:[{id:'fixture-model'}]});
  });
  assert.equal(rows[0].id,'fixture-model');assert.equal(rows[0].inputTokenLimit,null);
});
test('catalog fails clearly for missing credentials, quota failure and repeated pages',async()=>{
  await assert.rejects(discoverModels('gemini',''),/API key/);
  await assert.rejects(discoverModels('openai','fixture',async()=>new Response(null,{status:429})),/429/);
  await assert.rejects(discoverModels('gemini','fixture',async()=>Response.json({models:[],nextPageToken:'same'})),/pagination/);
});
