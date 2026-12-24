// Turntable evidence sheet (directive V2.0, section 5.6): one JPEG with the model at eight angles
// on a neutral grey table and its numbers printed on top, so art review does not need a playthrough.
//
//   node tools/assets/turntable.mjs <file.glb | dir | assets.manifest.json> <output dir> [--kind <kind>] [--tier phone|desktop] [--cell 480]
//
// A directory or manifest renders every listed asset that is on this machine.
// Needs a Python with Playwright and Chromium: set ABYSS_PW_PYTHON, default F:\SheeTyWeb\pw\Scripts\python.exe.
// three.js is read from orbit/node_modules/three. Nothing is fetched and no server is started.

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve, basename, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { inspectGlb, trianglesAtLod } from './glb.mjs'
import { loadBudgets, MANIFEST, REPO } from './validate.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const DEFAULT_PYTHON = 'F:\\SheeTyWeb\\pw\\Scripts\\python.exe'

/** The text printed on the sheet. Pure, so it can be checked without a browser. */
export function sheetText(name, bytes, report, { kind, tier = 'phone', budgets = loadBudgets(), now = new Date() } = {}) {
  const budget = kind ? budgets.kinds[kind] : null
  const levels = Object.keys(report.lods.levels).sort()
  const lines = []
  let tris = 'triangles ' + report.triangles
  if (levels.length) tris = 'triangles ' + levels.map(l => 'lod' + l + ' ' + trianglesAtLod(report, l)).join(' / ') + ' (lod' + levels[0] + ' shown)'
  if (budget) tris += '   budget ' + budget.tris.phone + ' phone / ' + budget.tris.desktop + ' desktop'
  lines.push(tris)
  lines.push('bones ' + report.bones + (report.skins.length > 1 ? ' in ' + report.skins.length + ' skins' : '') +
    (budget ? '   budget ' + (budget.bones ?? 'none (parts, not bones)') : '') +
    '   clips ' + report.animations.length + '   meshes ' + report.meshes.length + '   materials ' + report.materials)
  const textures = report.images.map(i => (i.format ?? 'unknown').replace('image/', '') + ' ' + (i.width ? i.width + 'x' + i.height : '?'))
  const counted = [...new Set(textures)].map(t => { const n = textures.filter(x => x === t).length; return n > 1 ? n + '× ' + t : t })
  lines.push('textures ' + (counted.join(', ') || 'none') + (budget ? '   budget ' + budget.textures.phone.size + ' phone / ' + budget.textures.desktop.size + ' desktop' : ''))
  lines.push('geometry ' + (report.compression.draco ? 'draco' : report.compression.meshopt ? 'meshopt' : 'uncompressed') +
    '   ' + (bytes.length / 1024).toFixed(1) + ' KiB   sha256 ' + createHash('sha256').update(bytes).digest('hex').slice(0, 16) +
    '   ' + now.toISOString().slice(0, 10))
  return { title: name + (kind ? '  ·  ' + (budget?.label ?? kind) + ' (' + tier + ')' : ''), lines }
}

export function renderSheet(file, outDir, options = {}) {
  const model = resolve(file)
  const bytes = readFileSync(model)
  const report = inspectGlb(bytes, { baseDir: dirname(model) })
  const cell = Number(options.cell ?? 480)
  const sheet = { ...sheetText(options.name ?? basename(model), bytes, report, options), cell, ktx2: report.compression.basisu, draco: report.compression.draco }
  const three = options.three ?? join(REPO, 'orbit', 'node_modules', 'three')
  if (!existsSync(join(three, 'build', 'three.module.js'))) throw new Error('three.js not found at ' + three + ' (run npm ci in orbit/)')
  const python = options.python ?? process.env.ABYSS_PW_PYTHON ?? (existsSync(DEFAULT_PYTHON) ? DEFAULT_PYTHON : 'python')
  mkdirSync(outDir, { recursive: true })
  const out = join(resolve(outDir), (options.name ?? basename(model)).replace(/\.glb$/i, '') + '.turntable.jpg')
  const scratch = mkdtempSync(join(tmpdir(), 'abyss-turntable-'))
  try {
    const info = join(scratch, 'sheet.json')
    writeFileSync(info, JSON.stringify(sheet))
    const run = spawnSync(python, [join(here, 'turntable.py'), model, out, info, three], { encoding: 'utf8', windowsHide: true })
    if (run.error) throw new Error('could not start ' + python + ': ' + run.error.message)
    if (run.status !== 0) throw new Error((run.stderr || run.stdout || 'turntable.py failed').trim())
    return { out, report, page: JSON.parse(run.stdout.trim().split(/\r?\n/).pop()) }
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const flags = {}
  const rest = []
  const argv = process.argv.slice(2)
  for (let i = 0; i < argv.length; i++) argv[i].startsWith('--') ? (flags[argv[i].slice(2)] = argv[++i]) : rest.push(argv[i])
  if (rest.length !== 2) {
    console.error('usage: node tools/assets/turntable.mjs <file.glb | dir | assets.manifest.json> <output dir> [--kind <kind>] [--tier phone|desktop] [--cell 480]')
    process.exit(2)
  }
  const [source, outDir] = rest
  let jobs = [{ file: source, kind: flags.kind, tier: flags.tier }]
  if (!/\.glb$/i.test(source)) {
    const manifestFile = statSync(source).isDirectory() ? join(source, MANIFEST) : source
    const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'))
    const root = resolve(dirname(manifestFile), manifest.root ?? '.')
    const vault = process.env.ABYSS_PRIVATE_ASSETS
    jobs = manifest.assets.map(a => ({
      file: a.class === 2 ? (vault ? resolve(vault, a.path) : null) : resolve(root, a.path),
      name: a.output ?? basename(a.path), kind: a.kind, tier: a.tier
    }))
  }
  let failed = 0
  for (const job of jobs) {
    if (!job.file || !existsSync(job.file)) { console.log('skip ' + (job.name ?? job.file) + ': not on this machine'); continue }
    try {
      const { out, page } = renderSheet(job.file, outDir, { ...job, cell: flags.cell })
      console.log('ok   ' + out + ' (' + page.width + 'x' + page.height + ', ' + page.triangles + ' triangles drawn in the last view)')
    } catch (error) {
      failed++
      console.log('FAIL ' + job.file + ': ' + error.message)
    }
  }
  process.exit(failed ? 1 : 0)
}
