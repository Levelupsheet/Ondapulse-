import { score } from './score.mjs'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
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
  'regalia.js',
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
const names = ['deck', 'reactor', 'suit', 'lift', 'dock']
  .flatMap((x) => ['color', 'normal', 'surface'].map((role) => x + '-' + role))
  .concat('sky')
const manifest = names.map((name) => {
  const data = readFileSync('hd/' + name + '.png')
  return { name, bytes: data.length, hash: createHash('sha256').update(data).digest('hex') }
})
const sum = manifest.reduce((n, f) => n + f.bytes, 0)
if (sum < 50e6 || sum > 150e6) throw Error('HD texture budget exceeded')
writeFileSync('hd/index.json', JSON.stringify(manifest, null, 2) + '\n')
const desktop = read('hd.js').replace('HD_MANIFEST', JSON.stringify(manifest))
const mobile =
  'function hdOptions(){return ""}function hdControl(){return ""}function hdStatus(){}function hdBoot(){}function interruptHD(){}function updateHD(){}function hdTrim(){return ""}'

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
        .replace('/* desktop assets */', () => (compact ? mobile : desktop))
        .replace('@audio', music)
        .replace('@deck', asset('hull'))
        .replace('@reactor', asset('nexus-ring')) +
      '\n}catch(error){document.getElementById("boot").textContent="WebGL 2 initialization failed. "+error.message;throw error}})()</script></html>',
  )
}

if (process.argv.includes('--full')) {
  mkdirSync('../dist', { recursive: true })
  const embedded =
    '<template id="hd-inline"></template>' +
    names
      .map(
        (name) =>
          '<script type="application/octet-stream" id="' +
          name +
          '-source">' +
          readFileSync('hd/' + name + '.png').toString('base64') +
          '</script>',
      )
      .join('')
  writeFileSync(
    '../dist/SheeTy-Nexus-HD.html',
    read('sheety-nexus.html').replace('<script>/*', () => embedded + '<script>/*'),
  )
}
