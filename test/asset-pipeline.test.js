// Asset pipeline gates (directive V2.0, sections 2.5 and 5.6). No network, no browser:
// every GLB here is built in memory.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseGlb, inspectGlb, imageInfo, trianglesAtLod } from '../tools/assets/glb.mjs'
import { checkAsset, checkManifest, loadBudgets, resolveArchetype, hasRegisterRow, hasRegisterId, main as validateMain } from '../tools/assets/validate.mjs'
import { checkPaths, checkStaged, parseHashes, recordPrivate, sha256, main as guardMain } from '../tools/assets/private-guard.mjs'

const budgets = loadBudgets()

function png(width, height) {
  const b = Buffer.alloc(33)
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b)
  b.writeUInt32BE(13, 8)
  b.write('IHDR', 12, 'latin1')
  b.writeUInt32BE(width, 16)
  b.writeUInt32BE(height, 20)
  b[24] = 8
  b[25] = 6
  return b
}

function ktx2(width, height) {
  const b = Buffer.alloc(80)
  Buffer.from([0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b)
  b.writeUInt32LE(width, 20)
  b.writeUInt32LE(height, 24)
  return b
}

// A GLB with the shape the gate looks at. Vertex data is zeros: the reader never decodes it.
function makeGlb({
  tris = 1,
  indexed = false,
  lods = null, // e.g. {0: 10, 1: 4}: one mesh per level under nodes named body_lodN
  joints = 0,
  nodes = [],
  clips = [],
  images = [],
  meshopt = true,
  draco = false,
  basisu = undefined
} = {}) {
  const json = { asset: { version: '2.0', generator: 'asset-pipeline.test' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }] }
  const used = new Set()
  const chunks = []
  let size = 0
  const view = (bytes, extra = {}) => {
    const pad = (4 - (size % 4)) % 4
    if (pad) { chunks.push(Buffer.alloc(pad)); size += pad }
    json.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: bytes.length, ...extra })
    chunks.push(bytes)
    size += bytes.length
    return json.bufferViews.length - 1
  }
  const geometry = count => {
    const packed = meshopt ? { extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: 0, byteLength: 4, byteStride: 12, count, mode: 'ATTRIBUTES' } } } : {}
    return view(Buffer.alloc(4), packed)
  }
  const mesh = (name, count) => {
    const vertices = indexed ? 3 : count * 3
    json.accessors.push({ bufferView: geometry(vertices), componentType: 5126, count: vertices, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 1] })
    const primitive = { attributes: { POSITION: json.accessors.length - 1 } }
    if (indexed) {
      json.accessors.push({ bufferView: geometry(count * 3), componentType: 5123, count: count * 3, type: 'SCALAR' })
      primitive.indices = json.accessors.length - 1
    }
    if (draco) primitive.extensions = { KHR_draco_mesh_compression: { bufferView: 0, attributes: { POSITION: 0 } } }
    json.meshes.push({ name, primitives: [primitive] })
    json.nodes.push({ name, mesh: json.meshes.length - 1 })
    json.scenes[0].nodes.push(json.nodes.length - 1)
    return json.nodes.length - 1
  }
  if (lods) for (const [level, count] of Object.entries(lods)) mesh('body_lod' + level, count)
  else mesh('body', tris)
  if (joints) {
    const list = []
    for (let i = 0; i < joints; i++) { json.nodes.push({ name: 'bone_' + i }); list.push(json.nodes.length - 1) }
    json.scenes[0].nodes.push(list[0])
    json.skins = [{ name: 'rig', joints: list }]
    json.nodes[0].skin = 0
  }
  for (const name of nodes) { json.nodes.push({ name }); json.scenes[0].nodes.push(json.nodes.length - 1) }
  if (clips.length) json.animations = clips.map(name => ({ name, channels: [], samplers: [] }))
  if (images.length) {
    json.images = images.map((bytes, i) => {
      const format = imageInfo(bytes).format
      return { name: 'tex_' + i, mimeType: format, bufferView: view(bytes) }
    })
    json.textures = json.images.map((image, i) =>
      image.mimeType === 'image/ktx2' ? { extensions: { KHR_texture_basisu: { source: i } } } : { source: i })
    json.materials = [{ name: 'mat', pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }]
    if (basisu ?? json.images.some(i => i.mimeType === 'image/ktx2')) used.add('KHR_texture_basisu')
  }
  if (meshopt) used.add('EXT_meshopt_compression')
  if (draco) used.add('KHR_draco_mesh_compression')
  if (used.size) json.extensionsUsed = [...used]
  let bin = Buffer.concat(chunks)
  bin = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)])
  json.buffers[0].byteLength = bin.length
  let text = Buffer.from(JSON.stringify(json))
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)])
  const header = Buffer.alloc(12)
  header.writeUInt32LE(0x46546c67, 0)
  header.writeUInt32LE(2, 4)
  header.writeUInt32LE(12 + 8 + text.length + 8 + bin.length, 8)
  const chunk = (type, data) => { const h = Buffer.alloc(8); h.writeUInt32LE(data.length, 0); h.writeUInt32LE(type, 4); return Buffer.concat([h, data]) }
  return Buffer.concat([header, chunk(0x4e4f534a, text), chunk(0x004e4942, bin)])
}

// One clip per pattern of an archetype (`anticipate*` becomes `anticipate`), plus the first oneOf group.
function clipsFor(archetype) {
  const a = resolveArchetype(budgets, archetype)
  return [...a.clips.map(c => c.replace(/\*$/, '')), ...a.oneOf.flatMap(groups => groups[0])]
}

const REGISTER = '| Artifact | Origin |\n|---|---|\n| `orbit/assets/guard.glb` (sha256 `00`) | New Blender work, class 1 |\n'
const good = (over = {}) => ({
  tris: 3000,
  joints: 30,
  nodes: budgets.kinds.hostile.sockets,
  clips: clipsFor('hostile'),
  images: [ktx2(512, 512)],
  ...over
})
const check = (glb, over = {}) => checkAsset(makeGlb(glb), { kind: 'hostile', name: 'guard.glb', provenanceText: REGISTER, ...over })
const codes = result => result.problems.map(p => p.code)

test('budget table carries the nine rows of section 5.6', () => {
  assert.deepEqual(Object.keys(budgets.kinds), ['pilot', 'hostile', 'elite', 'ground-boss', 'ship-hub', 'ship-flight', 'flight-enemy', 'flight-boss', 'track-piece'])
  assert.deepEqual(budgets.kinds.pilot.tris, { phone: 7000, desktop: 18000 })
  assert.equal(budgets.kinds.pilot.bones, 50)
  assert.equal(budgets.kinds['ground-boss'].textures.desktop.sets, 2)
  assert.equal(budgets.kinds['flight-enemy'].textures.phone.size, 256)
  assert.equal(budgets.kinds['ship-hub'].textures.desktop.size, 4096)
  assert.equal(budgets.kinds['ship-flight'].bones, null)
  for (const [name, kind] of Object.entries(budgets.kinds)) {
    for (const socket of kind.sockets) assert.ok(budgets.sockets.includes(socket), name + ' socket ' + socket)
    if (kind.archetype) assert.equal(resolveArchetype(budgets, kind.archetype).kind, name)
  }
  for (const name of Object.keys(budgets.archetypes)) assert.ok(resolveArchetype(budgets, name).clips.length > 0, name)
  assert.ok(resolveArchetype(budgets, 'shieldbearer').clips.includes('shield_break'))
  assert.ok(resolveArchetype(budgets, 'elite').clips.includes('spawn'))
  assert.equal(resolveArchetype(budgets, 'wraith').clips.length, 27)
})

test('GLB reader reports triangles, nodes, skins, clips, images and extensions', () => {
  const glb = makeGlb({ tris: 12, joints: 5, nodes: ['muzzle', 'fx_root'], clips: ['idle'], images: [png(2, 2)], meshopt: false })
  const { json, bin } = parseGlb(glb)
  assert.equal(json.asset.version, '2.0')
  assert.ok(bin.length > 0)
  const report = inspectGlb(glb)
  assert.equal(report.triangles, 12)
  assert.deepEqual(report.meshes.map(m => [m.name, m.triangles]), [['body', 12]])
  assert.ok(report.nodeNames.includes('muzzle') && report.nodeNames.includes('bone_4'))
  assert.equal(report.skins[0].joints, 5)
  assert.equal(report.bones, 5)
  assert.deepEqual(report.animations, ['idle'])
  assert.deepEqual([report.images[0].format, report.images[0].width, report.images[0].height], ['image/png', 2, 2])
  assert.equal(report.compression.meshopt, false)
  assert.deepEqual(report.extensionsUsed, [])
  assert.equal(inspectGlb(makeGlb({ tris: 7, indexed: true })).triangles, 7)
  const packed = inspectGlb(makeGlb({ tris: 2, images: [ktx2(256, 128)] }))
  assert.deepEqual(packed.extensionsUsed.sort(), ['EXT_meshopt_compression', 'KHR_texture_basisu'])
  assert.deepEqual([packed.images[0].format, packed.images[0].width, packed.images[0].height], ['image/ktx2', 256, 128])
  assert.equal(packed.compression.meshoptViews, packed.compression.geometryViews)
})

test('GLB reader respects primitive mode and counts an instanced mesh once per node', () => {
  const glb = makeGlb({ tris: 4 })
  const { json, bin } = parseGlb(glb)
  json.meshes[0].primitives[0].mode = 5 // strip of 12 vertices
  json.nodes.push({ name: 'copy', mesh: 0 })
  json.scenes[0].nodes.push(json.nodes.length - 1)
  json.meshes.push({ name: 'wire', primitives: [{ attributes: { POSITION: 0 }, mode: 1 }] })
  const text = Buffer.from(JSON.stringify(json).padEnd(Math.ceil(JSON.stringify(json).length / 4) * 4))
  const head = Buffer.alloc(20)
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + bin.length, 8)
  head.writeUInt32LE(text.length, 12); head.writeUInt32LE(0x4e4f534a, 16)
  const tail = Buffer.alloc(8)
  tail.writeUInt32LE(bin.length, 0); tail.writeUInt32LE(0x004e4942, 4)
  const report = inspectGlb(Buffer.concat([head, text, tail, bin]))
  assert.equal(report.meshes[0].triangles, 10)
  assert.equal(report.meshes[1].triangles, 0)
  assert.equal(report.triangles, 20)
})

test('GLB reader groups LOD nodes and rejects a file that is not a GLB', () => {
  const report = inspectGlb(makeGlb({ lods: { 0: 30, 1: 12, 2: 5 } }))
  assert.deepEqual(report.lods.levels, { 0: 30, 1: 12, 2: 5 })
  assert.deepEqual(report.lods.nodes.map(n => n.name), ['body_lod0', 'body_lod1', 'body_lod2'])
  assert.equal(trianglesAtLod(report, 1), 12)
  assert.throws(() => parseGlb(Buffer.from('{"asset":{"version":"2.0"}}      ')), /magic/)
  assert.throws(() => parseGlb(makeGlb().subarray(0, 40)), /header says/)
})

test('image headers: PNG, JPEG, WebP and KTX2 sizes', () => {
  assert.deepEqual(imageInfo(png(640, 480)), { format: 'image/png', width: 640, height: 480 })
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 0x01, 0x00, 0x02, 0x00, 3, 0, 0, 0, 0])
  assert.deepEqual(imageInfo(jpeg), { format: 'image/jpeg', width: 512, height: 256 })
  const webp = Buffer.alloc(30)
  webp.write('RIFF', 0, 'latin1'); webp.write('WEBP', 8, 'latin1'); webp.write('VP8X', 12, 'latin1')
  webp.writeUIntLE(1023, 24, 3); webp.writeUIntLE(511, 27, 3)
  assert.deepEqual(imageInfo(webp), { format: 'image/webp', width: 1024, height: 512 })
  assert.deepEqual(imageInfo(ktx2(2048, 1024)), { format: 'image/ktx2', width: 2048, height: 1024 })
  assert.equal(imageInfo(Buffer.alloc(64)).format, null)
})

test('a model inside every budget passes', () => {
  const result = check(good())
  assert.deepEqual(result.problems, [])
  assert.equal(result.ok, true)
  assert.equal(result.report.triangles, 3000)
  const pilot = checkAsset(makeGlb({ tris: 18000, joints: 50, nodes: budgets.kinds.pilot.sockets, clips: clipsFor('wraith'), images: [ktx2(2048, 2048)] }),
    { kind: 'pilot', archetype: 'wraith', tier: 'desktop', name: 'guard.glb', provenanceText: REGISTER })
  assert.deepEqual(pilot.problems, [])
  const ship = checkAsset(makeGlb({ tris: 3000, nodes: budgets.kinds['ship-flight'].sockets, images: [ktx2(512, 512)] }),
    { kind: 'ship-flight', name: 'guard.glb', provenanceText: REGISTER })
  assert.deepEqual(ship.problems, [])
})

test('triangle budget: phone is the default tier, desktop is looser', () => {
  const phone = check(good({ tris: 4001 }))
  assert.deepEqual(codes(phone), ['triangles'])
  assert.match(phone.problems[0].message, /4001 triangles, over the phone budget of 4000 for hostile/)
  assert.equal(check(good({ tris: 4001, images: [ktx2(1024, 1024)] }), { tier: 'desktop' }).ok, true)
  assert.deepEqual(codes(check(good({ tris: 8001 }), { tier: 'desktop' })), ['triangles'])
})

test('LOD groups: lod0 against desktop, lod1 against phone', () => {
  assert.equal(check(good({ lods: { 0: 8000, 1: 4000 } })).ok, true)
  assert.match(check(good({ lods: { 0: 8000, 1: 4500 } })).problems[0].message, /^lod1 has 4500 triangles, over the phone budget/)
  assert.match(check(good({ lods: { 0: 9000, 1: 4000 } })).problems[0].message, /^lod0 has 9000 triangles, over the desktop budget/)
  assert.deepEqual(codes(check(good({ lods: { 0: 3000 } }))), ['lod'])
  assert.equal(check(good({ lods: { 0: 8000, 1: 7000 } }), { tier: 'desktop' }).ok, true)
})

test('bone budget, and no skeleton on a kind built from parts', () => {
  const result = check(good({ joints: 36 }))
  assert.deepEqual(codes(result), ['bones'])
  assert.match(result.problems[0].message, /36 bones, over the budget of 35/)
  const ship = checkAsset(makeGlb({ tris: 100, joints: 3, nodes: budgets.kinds['flight-boss'].sockets }), { kind: 'flight-boss', provenanceText: null })
  assert.deepEqual(codes(ship), ['bones'])
})

test('a missing socket and a missing clip each fail by name', () => {
  const socket = check(good({ nodes: budgets.kinds.hostile.sockets.filter(s => s !== 'fx_root') }))
  assert.deepEqual(codes(socket), ['socket'])
  assert.match(socket.problems[0].message, /"fx_root"/)
  const clip = check(good({ clips: clipsFor('hostile').filter(c => c !== 'death_overkill') }))
  assert.deepEqual(codes(clip), ['clip'])
  assert.match(clip.problems[0].message, /"death_overkill" required by archetype hostile/)
  // The archetype adds its own clips to the regular set.
  const lobber = check(good(), { archetype: 'lobber' })
  assert.match(lobber.problems[0].message, /"lob" required by archetype lobber/)
  assert.equal(check(good({ clips: [...clipsFor('hostile'), 'lob'] }), { archetype: 'lobber' }).ok, true)
})

test('clips: suffixed attacks, one anticipation per attack, and a pilot attack set', () => {
  const base = clipsFor('hostile').filter(c => c !== 'anticipate' && c !== 'attack')
  assert.equal(check(good({ clips: [...base, 'anticipate_1', 'anticipate_2', 'attack_1', 'attack_2'] })).ok, true)
  const uneven = check(good({ clips: [...base, 'anticipate_1', 'attack_1', 'attack_2'] }))
  assert.deepEqual(codes(uneven), ['clip'])
  assert.match(uneven.problems[0].message, /one of each per attack/)
  const pilot = { tris: 100, joints: 10, nodes: budgets.kinds.pilot.sockets, images: [] }
  const noAttack = clipsFor('pilot').filter(c => !/^attack_\d$/.test(c))
  const result = checkAsset(makeGlb({ ...pilot, clips: noAttack }), { kind: 'pilot', provenanceText: null })
  assert.match(result.problems[0].message, /attack_1 \+ attack_2 \+ attack_3, or fire \+ fire_charged/)
  assert.equal(checkAsset(makeGlb({ ...pilot, clips: [...noAttack, 'fire', 'fire_charged'] }), { kind: 'pilot', provenanceText: null }).ok, true)
  assert.deepEqual(codes(check(good(), { archetype: 'pilot' })), ['archetype'])
  assert.deepEqual(codes(check(good(), { archetype: 'nobody' })), ['archetype'])
})

test('uncompressed textures and geometry fail', () => {
  const texture = check(good({ images: [png(2, 2)] }))
  assert.deepEqual(codes(texture), ['texture-format'])
  assert.match(texture.problems[0].message, /is image\/png; the budget requires WebP/)
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, 0, 64, 0, 64, 3, 0, 0, 0, 0, 0, 0, 0, 0])
  assert.match(check(good({ images: [jpeg] })).problems[0].message, /image\/jpeg/)
  const geometry = check(good({ meshopt: false }))
  assert.deepEqual(codes(geometry), ['geometry'])
  assert.match(geometry.problems[0].message, /not meshopt-compressed/)
  assert.match(check(good({ meshopt: false, draco: true })).problems[0].message, /Draco/)
  assert.deepEqual(codes(check(good({ basisu: false }))), ['texture-format'])
})

test('a texture over its size budget fails for that tier only', () => {
  const big = check(good({ images: [ktx2(1024, 512)] }))
  assert.deepEqual(codes(big), ['texture-size'])
  assert.match(big.problems[0].message, /1024x512, over the phone limit of 512 for hostile/)
  assert.equal(check(good({ images: [ktx2(1024, 512)] }), { tier: 'desktop' }).ok, true)
  // A PNG that is also too big is reported for both reasons.
  assert.deepEqual(codes(check(good({ images: [png(4096, 4096)] }))), ['texture-format', 'texture-size'])
})

test('no register row fails; the match is on the whole file name', () => {
  const missing = check(good(), { name: 'sentry.glb' })
  assert.deepEqual(codes(missing), ['register'])
  assert.match(missing.problems[0].message, /"sentry\.glb" in docs\/web-polish\/ASSET_PROVENANCE\.md/)
  assert.equal(hasRegisterRow(REGISTER, 'guard.glb'), true)
  assert.equal(hasRegisterRow(REGISTER, 'ard.glb'), false)
  assert.equal(hasRegisterRow(REGISTER, 'guard.gl'), false)
  assert.equal(hasRegisterRow('guard.glb is mentioned in prose only', 'guard.glb'), false)
  assert.equal(hasRegisterId('| T-01 | Relay Keeper vent state | Codex |', 'T-01'), true)
  assert.equal(hasRegisterId('| T-01 | Relay Keeper vent state | Codex |', 'T-0'), false)
})

test('several problems come back together, and bad input is reported, not thrown', () => {
  const result = check({ tris: 9000, joints: 40, meshopt: false, images: [png(2, 2)] }, { name: 'nothing.glb' })
  assert.deepEqual([...new Set(codes(result))].sort(), ['bones', 'clip', 'geometry', 'register', 'socket', 'texture-format', 'triangles'])
  assert.deepEqual(codes(checkAsset(Buffer.from('not a glb at all, just text'), { kind: 'hostile', provenanceText: null })), ['glb'])
  assert.deepEqual(codes(checkAsset(makeGlb(), { kind: 'dragon', provenanceText: null })), ['kind'])
  assert.deepEqual(codes(checkAsset(makeGlb(), { kind: 'hostile', tier: 'console', provenanceText: null })), ['tier'])
})

test('manifest mode and the command line', t => {
  const dir = mkdtempSync(join(tmpdir(), 'abyss-assets-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const vault = join(dir, 'vault')
  mkdirSync(join(dir, 'models'))
  mkdirSync(join(dir, 'docs', 'web-polish'), { recursive: true })
  mkdirSync(vault)
  writeFileSync(join(dir, 'models', 'guard.glb'), makeGlb(good()))
  writeFileSync(join(dir, 'models', 'fat.glb'), makeGlb(good({ tris: 5000 })))
  writeFileSync(join(dir, 'models', 'stray.glb'), makeGlb(good()))
  writeFileSync(join(dir, 'docs', 'web-polish', 'ASSET_PROVENANCE.md'),
    '| Artifact | Origin |\n|---|---|\n| `models/guard.glb` | class 1 |\n| `models/fat.glb` | class 1 |\n| `guard-3f9a.glb` | class 2, converted from an owned pack |\n')
  writeFileSync(join(dir, 'docs', 'web-polish', 'TRIPO_ASSET_REGISTER.md'), '| ID | Asset |\n|---|---|\n| T-09 | Guard |\n')
  const manifest = join(dir, 'assets.manifest.json')
  const write = assets => writeFileSync(manifest, JSON.stringify({ assets }))
  const run = (options = {}) => checkManifest(manifest, { env: {}, ...options })

  write([{ path: 'models/guard.glb', kind: 'hostile', archetype: 'guard', class: 1, register: 'T-09' }])
  assert.equal(run().ok, true)
  const strict = run({ strict: true })
  assert.equal(strict.ok, false)
  assert.deepEqual(strict.results[0].problems.map(p => p.message), ['GLB is not in the manifest: models/fat.glb', 'GLB is not in the manifest: models/stray.glb'])

  write([
    { path: 'models/guard.glb', kind: 'hostile', class: 1, register: 'T-77' },
    { path: 'models/fat.glb', kind: 'hostile', class: 1 },
    { path: 'models/gone.glb', kind: 'hostile', class: 1 },
    { path: 'models/guard.glb', kind: 'hostile', class: 3 },
    { path: 'pack-guard.glb', kind: 'hostile', class: 2 }
  ])
  assert.deepEqual(run().results.map(r => codes(r)), [['register'], ['triangles'], ['file'], ['manifest'], ['fallback']])

  writeFileSync(join(vault, 'pack-guard.glb'), makeGlb(good({ joints: 40 })))
  // Class 2: skipped on a clean checkout, checked when the private folder is present, always needs its row.
  const owned = { path: 'pack-guard.glb', kind: 'hostile', class: 2, fallback: 'models/guard.glb', output: 'guard-3f9a.glb' }
  write([owned])
  const clean = run()
  assert.equal(clean.ok, true)
  assert.match(clean.results[0].skipped, /ABYSS_PRIVATE_ASSETS not set/)
  assert.deepEqual(codes(run({ requirePrivate: true }).results[0]), ['file'])
  assert.deepEqual(codes(run({ env: { ABYSS_PRIVATE_ASSETS: vault } }).results[0]), ['bones'])
  write([{ ...owned, output: undefined }])
  assert.deepEqual(codes(run().results[0]), ['register'])
  write([{ path: 'vault/pack-guard.glb', kind: 'hostile', class: 1 }])
  assert.ok(codes(run({ env: { ABYSS_PRIVATE_ASSETS: vault } }).results[0]).includes('class'))

  const lines = []
  write([{ path: 'models/guard.glb', kind: 'hostile', class: 1 }, { path: 'models/fat.glb', kind: 'hostile', class: 1 }])
  assert.equal(validateMain([dir], line => lines.push(line)), 1)
  assert.match(lines.join('\n'), /^ok {3}models\/guard\.glb: 3000 triangles, 30 bones, 1 texture\(s\)\nFAIL models\/fat\.glb: triangles: model has 5000 triangles.*\n1 of 2 failed$/)
  const register = join(dir, 'docs', 'web-polish', 'ASSET_PROVENANCE.md')
  assert.equal(validateMain([join(dir, 'models', 'guard.glb'), '--kind', 'hostile', '--provenance', register], () => {}), 0)
  assert.equal(validateMain([join(dir, 'models', 'fat.glb'), '--kind', 'hostile', '--tier', 'desktop', '--provenance', register], () => {}), 0) // over the phone budget, inside the desktop one
  assert.equal(validateMain([join(dir, 'models', 'stray.glb'), '--kind', 'hostile', '--provenance', register], () => {}), 1) // no register row
  assert.equal(validateMain([join(dir, 'models', 'guard.glb')], () => {}), 2)
})

test('the committed manifest and hash list are well formed', () => {
  const manifest = JSON.parse(readFileSync(new URL('../tools/assets/assets.manifest.json', import.meta.url), 'utf8'))
  assert.ok(Array.isArray(manifest.assets))
  assert.equal(checkManifest(new URL('../tools/assets/assets.manifest.json', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), { env: {} }).ok, true)
  parseHashes(readFileSync(new URL('../tools/assets/private-hashes.txt', import.meta.url), 'utf8'))
})

test('private guard: a known hash or a private path fails, anything else passes', t => {
  const dir = mkdtempSync(join(tmpdir(), 'abyss-guard-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const repo = join(dir, 'repo')
  const vault = join(dir, 'vault')
  mkdirSync(join(repo, 'orbit', 'assets'), { recursive: true })
  mkdirSync(join(repo, 'private-assets'))
  mkdirSync(join(vault, 'pack', 'meshes'), { recursive: true })
  writeFileSync(join(repo, 'orbit', 'assets', 'own.glb'), 'first-party bytes')
  writeFileSync(join(repo, 'orbit', 'assets', 'renamed.glb'), 'licensed bytes')
  writeFileSync(join(repo, 'private-assets', 'tile.ktx2'), 'unlisted licensed bytes')
  writeFileSync(join(vault, 'pack', 'meshes', 'wall.glb'), 'licensed bytes')
  writeFileSync(join(vault, 'pack', 'readme.txt'), 'pack notes')
  const list = join(dir, 'private-hashes.txt')
  writeFileSync(list, '# header only\n')

  assert.equal(recordPrivate(vault, list, new Date('2026-12-24T00:00:00Z')), 2)
  assert.equal(recordPrivate(vault, list), 0)
  const text = readFileSync(list, 'utf8')
  assert.match(text, /^# header only\n# recorded 2026-12-24 \(2 files\)\n[0-9a-f]{64}\n[0-9a-f]{64}\n$/)
  assert.doesNotMatch(text, /wall|readme/)
  const hashes = parseHashes(text)
  assert.ok(hashes.has(sha256(Buffer.from('licensed bytes'))))
  assert.throws(() => parseHashes('abc123\n'), /not a sha256/)
  assert.equal(parseHashes('  ' + 'A'.repeat(64) + '  # upper case and a note\n\n').size, 1)

  const options = { repoDir: repo, hashes, privateDir: vault }
  assert.deepEqual(checkPaths(['orbit/assets/own.glb'], options), [])
  // The same bytes under another name, inside the repository.
  assert.deepEqual(checkPaths(['orbit/assets/own.glb', 'orbit/assets/renamed.glb'], options).map(p => [p.path, p.code]), [['orbit/assets/renamed.glb', 'private-hash']])
  // A private folder name, even when the hash is not on the list yet.
  assert.deepEqual(checkPaths(['private-assets/tile.ktx2'], options).map(p => p.code), ['private-path'])
  // A path that resolves into the private folder: both reasons.
  assert.deepEqual(checkPaths([join(vault, 'pack', 'meshes', 'wall.glb')], options).map(p => p.code), ['private-path', 'private-hash'])
  assert.deepEqual(checkPaths(['orbit/assets/deleted.glb'], options), [])
  assert.deepEqual(checkPaths(['orbit/assets/renamed.glb'], { ...options, hashes: new Set() }), [])

  // The index is read through git; here a stand-in answers for it. Staged content wins over the working file.
  const calls = []
  const fake = (cwd, args) => {
    calls.push(args.join(' '))
    if (args[0] === 'diff') return Buffer.from('orbit/assets/own.glb\0build/cache.bin\0')
    if (args[0] === 'check-ignore') return Buffer.from('build/cache.bin\0')
    if (args[0] === 'cat-file') return Buffer.from(args[2] === ':orbit/assets/own.glb' ? 'licensed bytes' : 'cache')
    throw new Error('unexpected git ' + args.join(' '))
  }
  assert.deepEqual(checkStaged(repo, { ...options, run: fake }).map(p => [p.path, p.code]), [['orbit/assets/own.glb', 'private-hash'], ['build/cache.bin', 'ignored-path']])
  assert.equal(calls[0], 'diff --cached --name-only --diff-filter=ACMR -z')

  const lines = []
  assert.equal(guardMain(['--repo', repo, '--hashes', list, 'orbit/assets/own.glb', 'orbit/assets/renamed.glb'], line => lines.push(line), {}), 1)
  assert.deepEqual(lines, ['FAIL orbit/assets/renamed.glb: private-hash: matches a known private file hash (tools/assets/private-hashes.txt)'])
  assert.equal(guardMain(['--repo', repo, '--hashes', list, 'orbit/assets/own.glb'], () => {}, {}), 0)
  assert.equal(guardMain(['--record', '--hashes', list], () => {}, {}), 2)
  assert.equal(guardMain(['--record', '--hashes', list], () => {}, { ABYSS_PRIVATE_ASSETS: vault }), 0)
})
