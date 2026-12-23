import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {mobileHeader,mobileNavigation} from '../scripts/navigation.mjs';const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
test('native CSS is exposed in production static route and nav icons have intrinsic size',async()=>{assert.match(await read('server/service.js'),/\['native\.css', 'text\/css'\]/);for(const html of [mobileHeader(),mobileNavigation('pulse.html')])assert.match(html,/width="23" height="23"/);});
test('portal logo is packaged and served with image CSP; market guard uses customer text',async()=>{assert.match(await read('deploy/universe/release.py'),/universe-icon\.svg/);assert.match(await read('deploy/universe/portal.mjs'),/img-src 'self'/);assert.match(await read('src/app/dashboard/workspace.js'),/Market search is coming soon/);});

import {execFileSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
test('production portal server is syntactically valid',()=>{execFileSync(process.execPath,['--check',fileURLToPath(new URL('../deploy/universe/portal.mjs',import.meta.url))]);});
