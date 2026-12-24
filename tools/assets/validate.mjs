// Asset validation gate (directive V2.0, section 5.6 and the section 8 gate row).
//
//   node tools/assets/validate.mjs <file.glb> --kind <kind> [--tier phone|desktop] [--archetype <name>]
//   node tools/assets/validate.mjs <dir> [--manifest <file>] [--require-private] [--strict]
//
// Exit 0 when every asset passes, 1 when any fails (one line per problem), 2 on bad usage.
// What each line means: tools/assets/README.md.

import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs'
import { dirname, resolve, basename, join, relative, isAbsolute, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { inspectGlb, trianglesAtLod } from './glb.mjs'

const here = dirname(fileURLToPath(import.meta.url))
export const REPO = resolve(here, '..', '..')
export const PROVENANCE = 'docs/web-polish/ASSET_PROVENANCE.md'
export const TRIPO_REGISTER = 'docs/web-polish/TRIPO_ASSET_REGISTER.md'
export const MANIFEST = 'assets.manifest.json'
export const TIERS = ['phone', 'desktop']

let cached
export function loadBudgets(file = join(here, 'budgets.json')) {
  if (file === join(here, 'budgets.json')) return (cached ??= JSON.parse(readFileSync(file, 'utf8')))
  return JSON.parse(readFileSync(file, 'utf8'))
}

/** Flatten an archetype's `extends` chain into one clip requirement. */
export function resolveArchetype(budgets, name) {
  const out = { name, kind: null, clips: [], oneOf: [], pairs: [] }
  const chain = []
  for (let at = name; at != null; at = budgets.archetypes[at].extends) {
    if (!budgets.archetypes[at]) throw new Error('unknown archetype "' + at + '"')
    if (chain.includes(at)) throw new Error('archetype "' + at + '" extends itself')
    chain.unshift(at)
  }
  for (const step of chain) {
    const a = budgets.archetypes[step]
    out.kind = a.kind ?? out.kind
    for (const c of a.clips ?? []) if (!out.clips.includes(c)) out.clips.push(c)
    out.oneOf.push(...(a.oneOf ? [a.oneOf] : []))
    out.pairs.push(...(a.pairs ?? []))
  }
  return out
}

const matches = (pattern, clip) =>
  pattern.endsWith('*') ? clip === pattern.slice(0, -1) || clip.startsWith(pattern.slice(0, -1) + '_') : clip === pattern

const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** True when a table row of the register names this output file (whole file name, any directory). */
export function hasRegisterRow(registerText, fileName) {
  const name = new RegExp('(^|[^A-Za-z0-9_.-])' + escape(fileName) + '($|[^A-Za-z0-9_-])')
  return String(registerText ?? '').split(/\r?\n/).some(line => line.trimStart().startsWith('|') && name.test(line))
}

/** True when a table row's first cell is exactly this id (for example T-01). */
export function hasRegisterId(registerText, id) {
  return String(registerText ?? '').split(/\r?\n/).some(line => {
    const cells = line.trim().split('|')
    return cells.length > 2 && cells[0] === '' && cells[1].trim().replace(/[`*]/g, '') === id
  })
}

/**
 * Check one GLB against its budget.
 * @param {Buffer|Uint8Array} bytes the GLB
 * @param {object} options
 * @param {string} options.kind budget row (budgets.json "kinds")
 * @param {'phone'|'desktop'} [options.tier] default phone, the stricter one
 * @param {string} [options.archetype] clip set; default is the kind's own
 * @param {string} [options.name] output file name looked up in the register
 * @param {string|null} [options.provenanceText] register text; null skips the register check
 * @param {object} [options.budgets] default tools/assets/budgets.json
 * @param {string} [options.baseDir] resolves textures stored beside the GLB
 * @returns {{ok: boolean, problems: {code: string, message: string}[], warnings: string[], report: object|null}}
 */
export function checkAsset(bytes, options = {}) {
  const budgets = options.budgets ?? loadBudgets()
  const tier = options.tier ?? 'phone'
  const problems = []
  const warnings = []
  const fail = (code, message) => problems.push({ code, message })
  const done = report => ({ ok: problems.length === 0, problems, warnings, report })

  const budget = budgets.kinds[options.kind]
  if (!budget) fail('kind', 'unknown kind "' + options.kind + '" (known: ' + Object.keys(budgets.kinds).join(', ') + ')')
  if (!TIERS.includes(tier)) fail('tier', 'unknown tier "' + tier + '" (phone or desktop)')
  let clips = null
  const archetype = options.archetype ?? budget?.archetype ?? null
  if (archetype != null) {
    try {
      clips = resolveArchetype(budgets, archetype)
      if (budget && clips.kind && clips.kind !== options.kind)
        fail('archetype', 'archetype "' + archetype + '" belongs to kind ' + clips.kind + ', not ' + options.kind)
    } catch (error) {
      fail('archetype', error.message + ' (known: ' + Object.keys(budgets.archetypes).join(', ') + ')')
    }
  }
  let report = null
  try {
    report = inspectGlb(bytes, { baseDir: options.baseDir })
  } catch (error) {
    fail('glb', 'not a readable GLB: ' + error.message)
  }
  if (problems.length) return done(report)

  // Triangles. With LOD groups in the file, lod0 is the desktop mesh and lod1 the first one a phone may load.
  const levels = Object.keys(report.lods.levels).map(Number).sort((a, b) => a - b)
  const over = (count, limit, what, which) =>
    count > limit && fail('triangles', what + ' has ' + count + ' triangles, over the ' + which + ' budget of ' + limit + ' for ' + options.kind)
  if (!levels.length) over(report.triangles, budget.tris[tier], 'model', tier)
  else {
    if (levels.includes(0)) over(trianglesAtLod(report, 0), budget.tris.desktop, 'lod0', 'desktop')
    if (tier === 'phone') {
      const phone = levels.find(l => l >= 1)
      if (phone == null) fail('lod', 'file has only lod0; a phone asset needs a _lod1 group within ' + budget.tris.phone + ' triangles (phones never load lod0)')
      else over(trianglesAtLod(report, phone), budget.tris.phone, 'lod' + phone, 'phone')
    } else if (!levels.includes(0)) over(trianglesAtLod(report, levels[0]), budget.tris.desktop, 'lod' + levels[0], 'desktop')
  }

  // Bones: distinct joints over every skin. A kind with no bone budget is built from parts and may not carry a skin.
  if (budget.bones == null) {
    if (report.skins.length)
      fail('bones', 'has a skin (' + report.bones + ' joints) but ' + options.kind + ' has no skeleton in the budget: animate parts, not bones')
  } else if (report.bones > budget.bones) fail('bones', report.bones + ' bones, over the budget of ' + budget.bones + ' for ' + options.kind)

  for (const socket of budget.sockets ?? [])
    if (!report.nodeNames.includes(socket)) fail('socket', 'missing socket node "' + socket + '" required for ' + options.kind)

  if (clips) {
    const have = report.animations
    for (const want of clips.clips)
      if (!have.some(c => matches(want, c)))
        fail('clip', 'missing clip "' + want + '" required by archetype ' + archetype)
    for (const groups of clips.oneOf)
      if (!groups.some(group => group.every(want => have.some(c => matches(want, c)))))
        fail('clip', 'missing attack clips for archetype ' + archetype + ': needs ' + groups.map(g => g.join(' + ')).join(', or '))
    for (const [a, b] of clips.pairs) {
      const na = have.filter(c => matches(a, c)).length
      const nb = have.filter(c => matches(b, c)).length
      if (na && nb && na !== nb) fail('clip', na + ' "' + a + '" clip(s) but ' + nb + ' "' + b + '": archetype ' + archetype + ' needs one of each per attack')
    }
  }

  // Compression.
  const want = { ...budgets.compression, ...budget.compression }
  if (want.geometry === 'meshopt' && report.meshes.length) {
    const c = report.compression
    if (c.draco) fail('geometry', 'geometry is Draco-compressed; the budget requires meshopt (EXT_meshopt_compression)')
    else if (!c.meshopt || c.meshoptViews === 0) fail('geometry', 'geometry is not meshopt-compressed (EXT_meshopt_compression missing)')
    else if (c.meshoptViews < c.geometryViews)
      fail('geometry', (c.geometryViews - c.meshoptViews) + ' of ' + c.geometryViews + ' geometry buffer views are not meshopt-compressed')
  }
  const limit = budget.textures[tier].size
  for (const image of report.images) {
    const label = 'texture ' + image.index + (image.name ? ' "' + image.name + '"' : '')
    // 'webp': the site's CSP forbids runtime WebAssembly, so the Basis transcoder cannot run; WebP is
    // the compressed format the game can load today. KTX2 files pass under either setting.
    if (want.textures === 'webp' && !['image/webp', 'image/ktx2'].includes(image.format))
      fail('texture-format', label + ' is ' + (image.format ?? 'an unknown format') + '; the budget requires WebP (or KTX2)')
    if (want.textures === 'ktx2' && image.format !== 'image/ktx2')
      fail('texture-format', label + ' is ' + (image.format ?? 'an unknown format') + '; the budget requires KTX2 (KHR_texture_basisu)')
    if (image.width == null) fail('texture-size', label + ' has no readable pixel size' + (image.uri ? ' (external file ' + image.uri + ' not found)' : ''))
    else if (Math.max(image.width, image.height) > limit)
      fail('texture-size', label + ' is ' + image.width + 'x' + image.height + ', over the ' + tier + ' limit of ' + limit + ' for ' + options.kind)
    if (!image.embedded) warnings.push(label + ' is an external file (' + image.uri + '); embed it so the GLB ships as one request')
  }
  if (report.images.some(i => i.format === 'image/ktx2') && !report.compression.basisu)
    fail('texture-format', 'KHR_texture_basisu is not in extensionsUsed, so the KTX2 textures would not load')

  if (options.provenanceText !== null) {
    const name = options.name
    if (!name) fail('register', 'no output file name given to look up in ' + PROVENANCE)
    else if (!hasRegisterRow(options.provenanceText, name)) fail('register', 'no table row names "' + name + '" in ' + PROVENANCE)
  }
  return done(report)
}

/** Check one file on disk. `provenanceText` defaults to the repository's register. */
export function checkFile(file, options = {}) {
  const full = resolve(file)
  let provenanceText = options.provenanceText
  if (provenanceText === undefined) {
    const register = options.provenanceFile ?? join(REPO, PROVENANCE)
    provenanceText = existsSync(register) ? readFileSync(register, 'utf8') : ''
  }
  if (!existsSync(full)) return { ok: false, problems: [{ code: 'file', message: 'file not found' }], warnings: [], report: null }
  return checkAsset(readFileSync(full), { ...options, provenanceText, name: options.name ?? basename(full), baseDir: dirname(full) })
}

const inside = (parent, child) => {
  const rel = relative(resolve(parent), resolve(child))
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
}

function findGlbs(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!/^(node_modules|\.git|dist.*)$/.test(entry.name)) findGlbs(join(dir, entry.name), out)
    } else if (/\.glb$/i.test(entry.name)) out.push(join(dir, entry.name))
  }
  return out
}

/**
 * Check every asset a manifest lists.
 * Manifest: { "root": "../..", "assets": [ { "path", "kind", "archetype"?, "tier"?, "class": 1|2, "register"?, "fallback"?, "output"? } ] }
 *   path      class 1: relative to root. class 2: relative to the folder in ABYSS_PRIVATE_ASSETS.
 *   class     1 first-party (committed), 2 owner-purchased (never committed; needs "fallback").
 *   register  optional id of the row that claims the asset (for example T-01).
 *   fallback  class 2 only: the committed first-party file used when the private one is absent.
 *   output    name the build ships the file under, when it differs from the path's file name.
 * @returns {{ok: boolean, results: {path: string, ok: boolean, skipped?: string, problems: object[], warnings: string[]}[]}}
 */
export function checkManifest(manifestFile, options = {}) {
  const env = options.env ?? process.env
  const file = resolve(manifestFile)
  const results = []
  const top = { path: (relative(process.cwd(), file) || file).split(sep).join('/'), ok: true, problems: [], warnings: [] }
  let manifest
  try {
    manifest = JSON.parse(readFileSync(file, 'utf8'))
    if (!Array.isArray(manifest.assets)) throw new Error('"assets" must be an array')
  } catch (error) {
    top.problems.push({ code: 'manifest', message: error.message })
    top.ok = false
    return { ok: false, results: [top] }
  }
  const root = resolve(dirname(file), manifest.root ?? '.')
  const read = (name, fallback) => {
    const given = options[name + 'Text']
    if (given !== undefined) return given
    const path = join(root, fallback)
    return existsSync(path) ? readFileSync(path, 'utf8') : ''
  }
  const provenanceText = read('provenance', PROVENANCE)
  const registerText = read('register', TRIPO_REGISTER)
  const privateDir = env.ABYSS_PRIVATE_ASSETS ? resolve(env.ABYSS_PRIVATE_ASSETS) : null
  const listed = new Set()

  for (const [index, entry] of manifest.assets.entries()) {
    const result = { path: entry?.path ?? 'assets[' + index + ']', ok: true, problems: [], warnings: [] }
    const fail = (code, message) => result.problems.push({ code, message })
    results.push(result)
    if (!entry || typeof entry.path !== 'string' || typeof entry.kind !== 'string') {
      fail('manifest', 'entry ' + index + ' needs "path" and "kind"')
    } else if (entry.class !== 1 && entry.class !== 2) {
      fail('manifest', '"class" must be 1 (first-party) or 2 (owner-purchased); class 3 and unknown sources do not ship')
    } else {
      let target = null
      if (entry.class === 1) {
        target = resolve(root, entry.path)
        listed.add(target)
        if (privateDir && inside(privateDir, target)) fail('class', 'class 1 path is inside the private folder; mark it class 2 or move it')
      } else {
        if (isAbsolute(entry.path) || entry.path.split(/[\\/]/).includes('..')) fail('manifest', 'class 2 "path" must be relative to the ABYSS_PRIVATE_ASSETS folder')
        if (typeof entry.fallback !== 'string') fail('fallback', 'class 2 asset needs a committed first-party "fallback" so a clean checkout builds')
        else if (!existsSync(resolve(root, entry.fallback))) fail('fallback', 'fallback file not found: ' + entry.fallback)
        else listed.add(resolve(root, entry.fallback))
        if (privateDir && inside(privateDir, root)) fail('class', 'the manifest root is inside the private folder')
        const candidate = privateDir && !result.problems.length ? resolve(privateDir, entry.path) : null
        if (candidate && existsSync(candidate)) target = candidate
        else if (options.requirePrivate) fail('file', privateDir ? 'private file not found in ABYSS_PRIVATE_ASSETS' : 'ABYSS_PRIVATE_ASSETS is not set')
        else if (!result.problems.length) result.skipped = privateDir ? 'private file absent; the fallback ships' : 'ABYSS_PRIVATE_ASSETS not set; the fallback ships'
      }
      if (entry.register != null && !hasRegisterId(registerText, entry.register) && !hasRegisterId(provenanceText, entry.register))
        fail('register', 'register id "' + entry.register + '" has no row in ' + TRIPO_REGISTER + ' or ' + PROVENANCE)
      if (target && !result.problems.some(p => p.code === 'manifest')) {
        if (!existsSync(target)) fail('file', 'file not found')
        else {
          const checked = checkAsset(readFileSync(target), {
            kind: entry.kind,
            tier: entry.tier,
            archetype: entry.archetype,
            name: entry.output ?? basename(entry.path),
            provenanceText,
            budgets: options.budgets,
            baseDir: dirname(target)
          })
          result.problems.push(...checked.problems)
          result.warnings.push(...checked.warnings)
          result.report = checked.report
        }
      } else if (result.skipped && !hasRegisterRow(provenanceText, entry.output ?? basename(entry.path))) {
        // The register row is owed whether or not the private file is on this machine.
        fail('register', 'no table row names "' + (entry.output ?? basename(entry.path)) + '" in ' + PROVENANCE)
      }
    }
    result.ok = result.problems.length === 0
  }

  if (options.strict) {
    const scan = resolve(options.scanDir ?? root)
    for (const glb of findGlbs(scan))
      if (!listed.has(glb)) top.problems.push({ code: 'unlisted', message: 'GLB is not in the manifest: ' + relative(root, glb).split(sep).join('/') })
  }
  top.ok = top.problems.length === 0
  if (!top.ok || !results.length) results.unshift(top)
  return { ok: results.every(r => r.ok), results }
}

export function formatResult(path, result) {
  const lines = result.problems.map(p => 'FAIL ' + path + ': ' + p.code + ': ' + p.message)
  for (const w of result.warnings ?? []) lines.push('warn ' + path + ': ' + w)
  if (!result.problems.length) {
    if (result.skipped) lines.push('skip ' + path + ': ' + result.skipped)
    else if (result.report) lines.push('ok   ' + path + ': ' + result.report.triangles + ' triangles, ' + result.report.bones + ' bones, ' + result.report.images.length + ' texture(s)')
    else lines.push('ok   ' + path)
  }
  return lines
}

const USAGE = `usage:
  node tools/assets/validate.mjs <file.glb> --kind <kind> [--tier phone|desktop] [--archetype <name>] [--name <output file name>] [--provenance <register.md>]
  node tools/assets/validate.mjs <dir> [--manifest <file>] [--require-private] [--strict]
kinds: pilot hostile elite ground-boss ship-hub ship-flight flight-enemy flight-boss track-piece`

export function main(argv, log = console.log) {
  const flags = {}
  const rest = []
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (!arg.startsWith('--')) rest.push(arg)
    else if (['--require-private', '--strict', '--help'].includes(arg)) flags[arg.slice(2)] = true
    else flags[arg.slice(2)] = argv[++i]
  }
  if (flags.help || rest.length !== 1) { log(USAGE); return 2 }
  const target = resolve(rest[0])
  if (!existsSync(target)) { log('FAIL ' + rest[0] + ': file: not found'); return 1 }
  if (statSync(target).isDirectory() || /\.json$/i.test(target)) {
    const manifest = flags.manifest ? resolve(flags.manifest) : statSync(target).isDirectory() ? join(target, MANIFEST) : target
    if (!existsSync(manifest)) { log('FAIL ' + manifest + ': manifest: not found'); return 1 }
    const outcome = checkManifest(manifest, { requirePrivate: flags['require-private'], strict: flags.strict })
    for (const r of outcome.results) for (const line of formatResult(r.path, r)) log(line)
    const failed = outcome.results.filter(r => !r.ok).length
    log(failed ? failed + ' of ' + outcome.results.length + ' failed' : outcome.results.length + ' checked, none failed')
    return outcome.ok ? 0 : 1
  }
  if (!flags.kind) { log(USAGE); return 2 }
  const result = checkFile(target, { kind: flags.kind, tier: flags.tier, archetype: flags.archetype, name: flags.name, provenanceFile: flags.provenance && resolve(flags.provenance) })
  for (const line of formatResult(rest[0], result)) log(line)
  return result.ok ? 0 : 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exitCode = main(process.argv.slice(2))
