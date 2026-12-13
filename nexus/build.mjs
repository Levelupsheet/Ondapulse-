import { readFileSync, writeFileSync } from 'node:fs'
import { heroes, map, talents, factions } from './rules.mjs'
const read = (p) => readFileSync(p, 'utf8')
const catalog = {
  version: 1,
  map,
  heroes,
  factions: factions.map((name) => ({ id: name.toLowerCase().replace(' ', '_'), name })),
  talents: talents.map((choices, i) => ({ id: 'tier_' + (i + 1) * 2, choices })),
  cosmetics: ['outpost', 'prismatic'],
  outcomes: ['victory', 'defeat'],
  progression: ['nexus_xp', 'hero_xp'],
}
writeFileSync('catalog.json', JSON.stringify(catalog, null, 2) + '\n')
let code = ['rules.mjs', 'state.js', 'art.js', 'menu.js', 'net.js', 'client.js']
  .map((p) => read(p).replace(/^export /gm, ''))
  .join('\n')
new Function(code)
writeFileSync(
  'sheety-nexus.html',
  read('shell.html') +
    '<script>/*' +
    read('LICENSE-three') +
    '*/\n' +
    read('three.min.js') +
    '</script><script>(()=>{try{\n' +
    code +
    '\n}catch(error){document.getElementById("boot").textContent="WebGL 2 initialization failed. "+error.message;throw error}})()</script></html>',
)
