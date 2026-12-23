import test from 'node:test';
import assert from 'node:assert/strict';
import {creatorPage} from '../ecosystem/creator.mjs';
test('empty Creator Corner requests no embedded players',()=>{
  assert.doesNotMatch(creatorPage(),/<iframe|href="https:\/\//);
});
test('configured videos, Shorts, playlist and TikTok use supported player locations',()=>{
  const videos=[['short','abcdefghijk'],['youtube','abcdefghijk'],['playlist','PLabcdefghi'],['tiktok','123456789012345678']].map(([type,id])=>({type,id,title:'A & B',category:'Battlefield'}));
  const html=creatorPage({videos});
  assert.doesNotMatch(html,/<iframe/);
  assert.equal((html.match(/class="clip-play" data-src="https:\/\/www\.(?:youtube-nocookie|tiktok)\.com\//g)||[]).length,4);
  assert.match(html,/videoseries\?list=PLabcdefghi/);
  assert.match(html,/player\/v1\/123456789012345678/);
  assert.match(html,/A &amp; B/);
  assert.throws(()=>creatorPage({youtube:'https://other.example/@creator'}));
});
