import { score } from './score.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import { heroes, map, talents, factions } from './rules.mjs'
const read = (p) => readFileSync(p, 'utf8')
const catalog = {
  version: 2,
  map,
  heroes,
  factions: factions.map((name) => ({ id: name.toLowerCase().replace(' ', '_'), name })),
  talents: talents.map((choices, i) => ({ id: 'tier_' + (i + 1) * 2, choices })),
  cosmetics: ['outpost', 'prismatic'],
  outcomes: ['victory', 'defeat'],
  progression: ['nexus_xp', 'hero_xp'],
}
writeFileSync('catalog.json', JSON.stringify(catalog, null, 2) + '\n')
let code = [
  'rules.mjs',
  'state.js',
  'art.js',
  'armour.js',
  'station.js',
  'combat.js',
  'menu.js',
  'net.js',
  'client.js',
]
  .map((p) => read(p).replace(/^export /gm, ''))
  .join('\n')
new Function(code)
const music = score()
for (const compact of [false, true]) {
  const asset = (name, ext = 'webp') =>
    readFileSync(compact ? 'mobile/' + name + '.webp' : name + '.' + ext).toString('base64')
  writeFileSync(
    compact ? 'sheety-nexus-mobile.html' : 'sheety-nexus.html',
    read('shell.html')
      .replaceAll(
        'image/png;base64,@asset-',
        compact ? 'image/webp;base64,@asset-' : 'image/png;base64,@asset-',
      )
      .replace(/@asset-(\w+)/g, (_, name) => asset(name, 'png')) +
      '<script>/*' +
      read('LICENSE-three') +
      '*/\n' +
      read('three.min.js') +
      '</script><script>(()=>{try{\n' +
      code
        .replace('@audio', music)
        .replace('@deck', asset('hull'))
        .replace('@reactor', asset('nexus-ring')) +
      '\n}catch(error){document.getElementById("boot").textContent="WebGL 2 initialization failed. "+error.message;throw error}})()</script></html>',
  )
}
