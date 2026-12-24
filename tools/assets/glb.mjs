// Dependency-free GLB reader for the asset gate (directive V2.0, section 5.6).
// Reads the container and the JSON only: nothing is decompressed, so counts come
// from accessors, which stay truthful under meshopt and Draco.
//
//   node tools/assets/glb.mjs <file.glb> [--json]

import { readFileSync, existsSync } from 'node:fs'
import { dirname, resolve, basename } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const MAGIC = 0x46546c67 // 'glTF'
const JSON_CHUNK = 0x4e4f534a
const BIN_CHUNK = 0x004e4942
const LOD = /^(.*)_lod(\d)$/i

/** Split a GLB into its JSON document and binary chunk. Throws on a malformed file. */
export function parseGlb(bytes) {
  const buf = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes.buffer ?? bytes, bytes.byteOffset ?? 0, bytes.byteLength)
  if (buf.length < 20) throw new Error('file is shorter than a GLB header')
  if (buf.readUInt32LE(0) !== MAGIC) throw new Error('missing glTF magic (not a binary .glb)')
  const version = buf.readUInt32LE(4)
  if (version !== 2) throw new Error('GLB container version ' + version + ' (only 2 is supported)')
  const length = buf.readUInt32LE(8)
  if (length > buf.length) throw new Error('header says ' + length + ' bytes, file has ' + buf.length)
  let json = null
  let bin = null
  let at = 12
  while (at + 8 <= length) {
    const size = buf.readUInt32LE(at)
    const type = buf.readUInt32LE(at + 4)
    const start = at + 8
    if (start + size > length) throw new Error('chunk at byte ' + at + ' runs past the end of the file')
    if (type === JSON_CHUNK && !json) {
      try {
        json = JSON.parse(buf.toString('utf8', start, start + size))
      } catch (error) {
        throw new Error('JSON chunk does not parse: ' + error.message)
      }
    } else if (type === BIN_CHUNK && !bin) bin = buf.subarray(start, start + size)
    at = start + size + ((4 - (size % 4)) % 4)
  }
  if (!json) throw new Error('no JSON chunk')
  return { version, length, json, bin }
}

/** Pixel size and real format of an encoded image, from its header bytes. Null fields when unknown. */
export function imageInfo(bytes) {
  const b = bytes
  const none = { format: null, width: null, height: null }
  if (!b || b.length < 12) return none
  if (b[0] === 0x89 && b.toString('latin1', 1, 4) === 'PNG') {
    if (b.length < 24) return { ...none, format: 'image/png' }
    return { format: 'image/png', width: b.readUInt32BE(16), height: b.readUInt32BE(20) }
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let at = 2
    while (at + 9 < b.length) {
      if (b[at] !== 0xff) { at++; continue }
      const marker = b[at + 1]
      if (marker === 0xff) { at++; continue }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { at += 2; continue }
      const size = b.readUInt16BE(at + 2)
      const sof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc
      if (sof) return { format: 'image/jpeg', width: b.readUInt16BE(at + 7), height: b.readUInt16BE(at + 5) }
      at += 2 + size
    }
    return { ...none, format: 'image/jpeg' }
  }
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
    const kind = b.toString('latin1', 12, 16)
    if (kind === 'VP8 ' && b.length >= 30)
      return { format: 'image/webp', width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff }
    if (kind === 'VP8L' && b.length >= 25) {
      const bits = b.readUInt32LE(21)
      return { format: 'image/webp', width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }
    }
    if (kind === 'VP8X' && b.length >= 30)
      return { format: 'image/webp', width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) }
    return { ...none, format: 'image/webp' }
  }
  // KTX2 identifier: «KTX 20»\r\n\x1A\n, then vkFormat, typeSize, pixelWidth, pixelHeight.
  if (b[0] === 0xab && b.toString('latin1', 1, 7) === 'KTX 20' && b[7] === 0xbb) {
    if (b.length < 28) return { ...none, format: 'image/ktx2' }
    return { format: 'image/ktx2', width: b.readUInt32LE(20), height: Math.max(1, b.readUInt32LE(24)) }
  }
  return none
}

function primitiveTriangles(json, primitive) {
  const accessors = json.accessors ?? []
  const index = primitive.indices ?? primitive.attributes?.POSITION
  const count = accessors[index]?.count ?? 0
  const mode = primitive.mode ?? 4
  if (mode === 4) return Math.floor(count / 3)
  if (mode === 5 || mode === 6) return Math.max(0, count - 2)
  return 0 // points and lines carry no triangles
}

function imageBytes(json, bin, image, baseDir) {
  if (image.bufferView != null) {
    const view = json.bufferViews?.[image.bufferView]
    if (!view) return null
    const buffer = json.buffers?.[view.buffer]
    if (!buffer || buffer.uri != null || view.buffer !== 0 || !bin) return null
    const start = view.byteOffset ?? 0
    if (start + view.byteLength > bin.length) return null
    return bin.subarray(start, start + view.byteLength)
  }
  if (typeof image.uri !== 'string') return null
  const data = /^data:([^;,]*)?(;base64)?,(.*)$/s.exec(image.uri)
  if (data) return data[2] ? Buffer.from(data[3], 'base64') : Buffer.from(decodeURIComponent(data[3]), 'latin1')
  if (!baseDir || /^[a-z][a-z0-9+.-]*:/i.test(image.uri)) return null
  const file = resolve(baseDir, decodeURIComponent(image.uri))
  return existsSync(file) ? readFileSync(file) : null
}

/**
 * Everything the gate needs to know about a GLB.
 * @param {Buffer|Uint8Array} bytes the file
 * @param {{baseDir?: string}} [options] baseDir resolves external image files
 */
export function inspectGlb(bytes, options = {}) {
  const { json, bin, length } = parseGlb(bytes)
  const nodes = json.nodes ?? []
  const meshes = (json.meshes ?? []).map((mesh, index) => {
    const primitives = (mesh.primitives ?? []).map(p => primitiveTriangles(json, p))
    return { index, name: mesh.name ?? null, primitives: primitives.length, triangles: primitives.reduce((a, b) => a + b, 0) }
  })

  // Walk the default scene (or every root) so an instanced mesh counts once per use
  // and each mesh is filed under the LOD its nearest named ancestor declares.
  const child = new Set()
  for (const node of nodes) for (const c of node.children ?? []) child.add(c)
  const scene = json.scenes?.[json.scene ?? 0]
  const roots = scene?.nodes ?? nodes.map((_, i) => i).filter(i => !child.has(i))
  const lods = {}
  const lodNodes = []
  let shared = 0
  let total = 0
  const seen = new Set()
  const walk = (index, level) => {
    if (seen.has(index) || !nodes[index]) return
    seen.add(index)
    const node = nodes[index]
    const match = LOD.exec(node.name ?? '')
    if (match) {
      level = Number(match[2])
      lodNodes.push({ node: index, name: node.name, base: match[1], level })
      lods[level] ??= 0
    }
    if (node.mesh != null && meshes[node.mesh]) {
      const count = meshes[node.mesh].triangles
      total += count
      if (level == null) shared += count
      else lods[level] += count
    }
    for (const c of node.children ?? []) walk(c, level)
  }
  for (const root of roots) walk(root, null)
  if (!seen.size) total = meshes.reduce((a, m) => a + m.triangles, 0)

  const skins = (json.skins ?? []).map((skin, index) => ({
    index,
    name: skin.name ?? null,
    joints: skin.joints?.length ?? 0,
    jointNames: (skin.joints ?? []).map(j => nodes[j]?.name ?? null)
  }))
  const bones = new Set((json.skins ?? []).flatMap(skin => skin.joints ?? [])).size

  const images = (json.images ?? []).map((image, index) => {
    const data = imageBytes(json, bin, image, options.baseDir)
    const info = imageInfo(data)
    return {
      index,
      name: image.name ?? null,
      mimeType: image.mimeType ?? null,
      format: info.format ?? image.mimeType ?? null,
      width: info.width,
      height: info.height,
      bytes: data ? data.length : null,
      embedded: image.bufferView != null || /^data:/.test(image.uri ?? ''),
      uri: image.bufferView == null && !/^data:/.test(image.uri ?? '') ? image.uri ?? null : null
    }
  })

  // Which bufferViews feed geometry, and do they all carry the meshopt extension?
  const views = new Set()
  let draco = false
  for (const mesh of json.meshes ?? [])
    for (const p of mesh.primitives ?? []) {
      if (p.extensions?.KHR_draco_mesh_compression) { draco = true; continue }
      for (const a of [p.indices, ...Object.values(p.attributes ?? {})]) {
        const view = json.accessors?.[a]?.bufferView
        if (view != null) views.add(view)
      }
    }
  let packed = 0
  for (const v of views) if (json.bufferViews?.[v]?.extensions?.EXT_meshopt_compression) packed++
  const used = json.extensionsUsed ?? []

  return {
    bytes: length,
    generator: json.asset?.generator ?? null,
    triangles: total,
    sharedTriangles: shared,
    meshes,
    nodeNames: nodes.map(n => n.name ?? null).filter(n => n != null),
    skins,
    bones,
    animations: (json.animations ?? []).map((a, i) => a.name ?? 'animation_' + i),
    images,
    materials: (json.materials ?? []).length,
    extensionsUsed: used,
    extensionsRequired: json.extensionsRequired ?? [],
    compression: {
      meshopt: used.includes('EXT_meshopt_compression'),
      basisu: used.includes('KHR_texture_basisu'),
      draco: draco || used.includes('KHR_draco_mesh_compression'),
      geometryViews: views.size,
      meshoptViews: packed
    },
    lods: { levels: lods, nodes: lodNodes }
  }
}

/** Triangles drawn when one LOD level is shown: that level plus everything outside any LOD group. */
export function trianglesAtLod(report, level) {
  return report.sharedTriangles + (report.lods.levels[level] ?? 0)
}

export function readGlb(file) {
  return inspectGlb(readFileSync(file), { baseDir: dirname(resolve(file)) })
}

export function describe(report, name = '') {
  const lines = []
  lines.push((name ? name + ': ' : '') + report.triangles + ' triangles, ' + report.bones + ' bones, ' + report.bytes + ' bytes')
  for (const m of report.meshes) lines.push('  mesh ' + m.index + ' ' + (m.name ?? '(unnamed)') + ': ' + m.triangles + ' tris in ' + m.primitives + ' primitive(s)')
  const levels = Object.keys(report.lods.levels).sort()
  if (levels.length) lines.push('  LODs: ' + levels.map(l => 'lod' + l + ' ' + trianglesAtLod(report, l)).join(', ') + ' (' + report.lods.nodes.map(n => n.name).join(', ') + ')')
  for (const s of report.skins) lines.push('  skin ' + s.index + ' ' + (s.name ?? '(unnamed)') + ': ' + s.joints + ' joints')
  lines.push('  animations: ' + (report.animations.join(', ') || 'none'))
  for (const i of report.images) lines.push('  image ' + i.index + ' ' + (i.name ?? '(unnamed)') + ': ' + (i.format ?? 'unknown') + ' ' + (i.width ? i.width + 'x' + i.height : 'size unknown'))
  lines.push('  extensions: ' + (report.extensionsUsed.join(', ') || 'none'))
  lines.push('  nodes: ' + report.nodeNames.join(', '))
  return lines.join('\n')
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2)
  const file = args.find(a => !a.startsWith('--'))
  if (!file) {
    console.error('usage: node ' + basename(fileURLToPath(import.meta.url)) + ' <file.glb> [--json]')
    process.exit(2)
  }
  try {
    const report = readGlb(file)
    console.log(args.includes('--json') ? JSON.stringify(report, null, 2) : describe(report, basename(file)))
  } catch (error) {
    console.error(file + ': ' + error.message)
    process.exit(1)
  }
}
