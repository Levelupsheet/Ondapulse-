// Private-asset guard (directive V2.0, section 2.5 and the section 8 gate row).
// Class 2 files (owner-purchased packs and anything converted from them) live outside Git in
// the folder named by ABYSS_PRIVATE_ASSETS. This fails when one of them is about to be committed.
//
//   node tools/assets/private-guard.mjs [--repo <dir>]            check what is staged
//   node tools/assets/private-guard.mjs [--repo <dir>] --all      check every tracked file
//   node tools/assets/private-guard.mjs [--repo <dir>] <path>...  check the paths given
//   node tools/assets/private-guard.mjs --record [<private dir>]  append the hashes of every private file to the list
//
// Exit 0 clean, 1 when a private file is found (one line each), 2 on bad usage.

import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync, existsSync, statSync, readdirSync, appendFileSync } from 'node:fs'
import { dirname, resolve, join, relative, isAbsolute } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
export const HASH_LIST = join(here, 'private-hashes.txt')
/** A staged path with one of these folder names anywhere in it is refused, wherever the private folder is today. */
export const PRIVATE_FOLDERS = ['private-assets', '.private-assets', 'abyss-private-assets']

export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

/** Parse the hash list: one sha256 per line, `#` starts a comment, blank lines ignored. */
export function parseHashes(text) {
  const out = new Set()
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim().toLowerCase()
    if (!line) continue
    const hash = line.split(/\s+/)[0]
    if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error('not a sha256: "' + raw.trim() + '"')
    out.add(hash)
  }
  return out
}

export function readHashes(file = HASH_LIST) {
  return existsSync(file) ? parseHashes(readFileSync(file, 'utf8')) : new Set()
}

const inside = (parent, child) => {
  const rel = relative(resolve(parent), resolve(child))
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
}

const git = (repoDir, args, input) =>
  execFileSync('git', args, { cwd: repoDir, input, maxBuffer: 1 << 30, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })

const list = bytes => bytes.toString('utf8').split('\0').filter(Boolean)

/** Paths added, copied, modified or renamed in the index, relative to the repository. */
export function stagedPaths(repoDir, run = git) {
  return list(run(repoDir, ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z']))
}

export function trackedPaths(repoDir, run = git) {
  return list(run(repoDir, ['ls-files', '-z']))
}

/** Which of these paths the repository's ignore rules cover, even if already added with --force. */
export function ignoredPaths(repoDir, paths, run = git) {
  if (!paths.length) return []
  try {
    return list(run(repoDir, ['check-ignore', '--no-index', '--stdin', '-z'], paths.join('\0') + '\0'))
  } catch (error) {
    if (error.status === 1) return [] // git's way of saying none matched
    throw error
  }
}

/**
 * @param {string[]} paths files to check, relative to repoDir (or absolute)
 * @param {object} [options]
 * @param {string} [options.repoDir] default: current directory
 * @param {Set<string>} [options.hashes] known private sha256 values; default: private-hashes.txt
 * @param {string|null} [options.privateDir] default: ABYSS_PRIVATE_ASSETS
 * @param {string[]} [options.privateFolders] folder names refused anywhere in a path
 * @param {string[]} [options.ignored] paths the repository ignores (from ignoredPaths)
 * @param {(path: string) => Buffer|null} [options.read] content of a path; default reads the working file
 * @returns {{path: string, code: 'private-path'|'private-hash'|'ignored-path', message: string}[]}
 */
export function checkPaths(paths, options = {}) {
  const repoDir = resolve(options.repoDir ?? '.')
  const hashes = options.hashes ?? readHashes()
  const env = options.env ?? process.env
  const privateDir = options.privateDir === undefined ? env.ABYSS_PRIVATE_ASSETS || null : options.privateDir
  const folders = (options.privateFolders ?? PRIVATE_FOLDERS).map(f => f.toLowerCase())
  const ignored = new Set((options.ignored ?? []).map(p => p.replace(/\\/g, '/')))
  const read = options.read ?? (path => {
    const full = resolve(repoDir, path)
    return existsSync(full) && statSync(full).isFile() ? readFileSync(full) : null
  })
  const problems = []
  for (const given of paths) {
    const path = given.replace(/\\/g, '/')
    const full = resolve(repoDir, given)
    const segment = path.toLowerCase().split('/').find(s => folders.includes(s))
    if (privateDir && inside(privateDir, full))
      problems.push({ path, code: 'private-path', message: 'is inside the private asset folder (ABYSS_PRIVATE_ASSETS)' })
    else if (segment)
      problems.push({ path, code: 'private-path', message: 'is under a private folder name ("' + segment + '")' })
    else if (ignored.has(path))
      problems.push({ path, code: 'ignored-path', message: 'is covered by .gitignore but staged anyway (added with --force?)' })
    if (hashes.size) {
      const bytes = read(given)
      if (bytes && hashes.has(sha256(bytes)))
        problems.push({ path, code: 'private-hash', message: 'matches a known private file hash (tools/assets/private-hashes.txt)' })
    }
  }
  return problems
}

/** Check the index of a repository: staged content is hashed from the index, not the working file. */
export function checkStaged(repoDir = '.', options = {}) {
  const run = options.run ?? git
  const paths = options.all ? trackedPaths(repoDir, run) : stagedPaths(repoDir, run)
  const read = options.all
    ? undefined
    : path => {
        try { return run(repoDir, ['cat-file', 'blob', ':' + path.replace(/\\/g, '/')]) } catch { return null }
      }
  return checkPaths(paths, { ...options, repoDir, read, ignored: options.all ? [] : ignoredPaths(repoDir, paths, run) })
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) walk(full, out)
    else if (entry.isFile()) out.push(full)
  }
  return out
}

/**
 * Append the sha256 of every file in the private folder to the list. File names are not written:
 * the list is committed to a public repository. Returns how many hashes were new.
 */
export function recordPrivate(privateDir, hashFile = HASH_LIST, now = new Date()) {
  if (!privateDir || !existsSync(privateDir) || !statSync(privateDir).isDirectory()) throw new Error('private folder not found: ' + privateDir)
  const known = readHashes(hashFile)
  const fresh = []
  for (const file of walk(privateDir).sort()) {
    const hash = sha256(readFileSync(file))
    if (!known.has(hash)) { known.add(hash); fresh.push(hash) }
  }
  if (fresh.length) {
    const head = existsSync(hashFile) && !readFileSync(hashFile, 'utf8').endsWith('\n') ? '\n' : ''
    appendFileSync(hashFile, head + '# recorded ' + now.toISOString().slice(0, 10) + ' (' + fresh.length + ' files)\n' + fresh.join('\n') + '\n')
  }
  return fresh.length
}

const USAGE = `usage:
  node tools/assets/private-guard.mjs [--repo <dir>] [--hashes <file>]            check staged files
  node tools/assets/private-guard.mjs [--repo <dir>] [--hashes <file>] --all      check every tracked file
  node tools/assets/private-guard.mjs [--repo <dir>] [--hashes <file>] <path>...  check these paths
  node tools/assets/private-guard.mjs --record [<private dir>] [--hashes <file>]  append hashes of the private folder`

export function main(argv, log = console.log, env = process.env) {
  const flags = {}
  const rest = []
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (!arg.startsWith('--')) rest.push(arg)
    else if (['--all', '--record', '--help'].includes(arg)) flags[arg.slice(2)] = true
    else flags[arg.slice(2)] = argv[++i]
  }
  if (flags.help) { log(USAGE); return 2 }
  const hashFile = flags.hashes ? resolve(flags.hashes) : HASH_LIST
  try {
    if (flags.record) {
      const dir = rest[0] ?? env.ABYSS_PRIVATE_ASSETS
      if (!dir) { log('private-guard: give the private folder or set ABYSS_PRIVATE_ASSETS'); return 2 }
      const added = recordPrivate(resolve(dir), hashFile)
      log('private-guard: ' + added + ' new hash(es) appended to ' + hashFile)
      return 0
    }
    const repoDir = resolve(flags.repo ?? '.')
    const options = { repoDir, hashes: readHashes(hashFile), env }
    const problems = rest.length ? checkPaths(rest, options) : checkStaged(repoDir, { ...options, all: flags.all })
    for (const p of problems) log('FAIL ' + p.path + ': ' + p.code + ': ' + p.message)
    if (!problems.length) log('private-guard: clean (' + (rest.length ? rest.length + ' path(s)' : flags.all ? 'tracked files' : 'staged files') + ', ' + options.hashes.size + ' known private hash(es))')
    return problems.length ? 1 : 0
  } catch (error) {
    log('private-guard: ' + error.message)
    return 2
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exitCode = main(process.argv.slice(2))
