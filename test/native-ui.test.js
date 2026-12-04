import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {mobileNavigation,mobileHeader} from '../scripts/navigation.mjs';
test('native navigation retains approved five destinations and direct market access',()=>{
 const nav=mobileNavigation('portfolio.html');
 assert.equal((nav.match(/data-onda-route/g)||[]).length,5);
 assert.equal((nav.match(/<svg /g)||[]).length,5);
 assert.match(nav,/portfolio.html" data-onda-route aria-current="page"/);
 assert.match(mobileHeader(),/dashboard.html" aria-label="Markets"/);
 assert.match(mobileHeader(),/dashboard.html#watch/);
});
test('mobile layout compacts market controls without removing existing workspace elements',async()=>{
 const html=await readFile(new URL('../src/app/dashboard/page.html',import.meta.url),'utf8');
 for(const id of ['global-query','search','sort','recent','notifications','workspace-sync','swap','wallet','terminal','priorities','asset-dialog','advanced-market-filters'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.ok(html.indexOf('id="workspace"')<html.indexOf('id="terminal"'));
 assert.match(html,/class="native-market-options"/);
});
