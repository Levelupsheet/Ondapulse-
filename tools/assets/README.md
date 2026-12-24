# Asset pipeline tools

Directive V2.0, section 5.6 (pipeline and budgets), section 2.5 (private assets) and the two section 8 gate rows
"Asset validation" and "Private-asset guard". Plain Node, no packages to install. The turntable also needs a Python
with Playwright and Chromium.

| File | What it is |
|---|---|
| `budgets.json` | The 5.6 budget table, the sockets each kind must carry and the Appendix D clip names, as data |
| `glb.mjs` | GLB reader: triangles, nodes, skins, clips, images, extensions, LOD groups |
| `validate.mjs` | The validation gate, for one file or for every asset in a manifest |
| `assets.manifest.json` | The list of assets the gate checks. Empty until the first new model passes |
| `private-guard.mjs` | The private-asset guard |
| `private-hashes.txt` | sha256 of known private files, no names |
| `turntable.mjs`, `turntable.py`, `turntable.html` | The evidence sheet renderer |

Tests: `node --test test/asset-pipeline.test.js` (no network, no browser).

## The flow, as commands

1. **Brief.** Fill in the brief from Appendix F and claim the row in `docs/web-polish/TRIPO_ASSET_REGISTER.md`
   before anything is generated. The budget for the brief:

   ```sh
   node -e "const b=require('./tools/assets/budgets.json');console.log(b.kinds['pilot'],b.archetypes['pilot'])"
   ```

2. **Generate or model.** Tripo, another connected generator, or Blender from scratch. Reject early.

3. **Blender.** Clean, retopologise, UV, bake, rig, animate, build LODs, name sockets. Sockets are empties named
   exactly `muzzle`, `hand_r`, `hand_l`, `back`, `chest`, `head`, `engine_l`, `engine_r`, `weak_point`, `fx_root`,
   `ground`. LOD groups are objects named `name_lod0`, `name_lod1`, `name_lod2`. Clip names come from Appendix D.

4. **Export** a GLB with meshopt geometry and KTX2 textures. Look at what came out:

   ```sh
   node tools/assets/glb.mjs path/to/model.glb          # add --json for the full report
   ```

5. **Validate.**

   ```sh
   node tools/assets/validate.mjs path/to/model.glb --kind pilot --archetype wraith --tier phone
   ```

6. **Register.** Add a table row to `docs/web-polish/ASSET_PROVENANCE.md` that names the output file (class, source,
   what changed, sha256), then list the asset in `assets.manifest.json`. From then on the gate is:

   ```sh
   node tools/assets/validate.mjs tools/assets
   ```

7. **Turntable.**

   ```sh
   node tools/assets/turntable.mjs path/to/model.glb docs/web-polish/evidence/v23 --kind pilot --tier phone
   node tools/assets/turntable.mjs tools/assets docs/web-polish/evidence/v23      # every asset in the manifest
   ```

8. **Before every commit.**

   ```sh
   node tools/assets/private-guard.mjs
   ```

A model still enters the game only after a side-by-side capture against what it replaces, and the old asset stays
as the fallback until the new one has survived a device test (5.6). These tools do not check that.

## validate.mjs

```text
node tools/assets/validate.mjs <file.glb> --kind <kind> [--tier phone|desktop] [--archetype <name>]
                               [--name <output file name>] [--provenance <register.md>]
node tools/assets/validate.mjs <dir | manifest.json> [--manifest <file>] [--require-private] [--strict]
```

- `--kind`: `pilot`, `hostile`, `elite`, `ground-boss`, `ship-hub`, `ship-flight`, `flight-enemy`, `flight-boss`,
  `track-piece`.
- `--tier`: which device the file is shipped to. Default `phone`, the stricter one.
- `--archetype`: the clip set. Default is the kind's own (`pilot`, `hostile`, `elite`, `ground-boss`; ships, flight
  enemies, flight bosses and track pieces need no clips). Others: `vanguard`, `bulwark`, `wraith`, `ember`, `guard`,
  `sentry`, `shieldbearer`, `stalker`, `lobber`, `warder`, `swarmling`, `sapper`.
- `--name`: the file name to look for in the register when the build ships the file under another name.
- A directory means "read `assets.manifest.json` in it". `--strict` also fails for any `.glb` under the manifest's
  root that the manifest does not list (`node_modules`, `.git` and `dist*` folders are skipped).
  `--require-private` fails when a class 2 file is not on this machine instead of skipping it.
- Exit 0 pass, 1 fail, 2 bad usage. Output is one line per problem: `FAIL <path>: <code>: <message>`, then `warn`
  lines, and `ok` or `skip` for assets with no problem.

From code: `import { checkAsset, checkFile, checkManifest } from './tools/assets/validate.mjs'`.
`checkAsset(bytes, { kind, tier, archetype, name, provenanceText })` returns `{ ok, problems: [{ code, message }],
warnings, report }`. Pass `provenanceText: null` to leave the register out.

### How triangles are counted

From accessor counts, so compression does not matter: indexed primitives use the index count, others the vertex
count; triangle lists divide by three, strips and fans subtract two, points and lines count zero. A mesh used by two
nodes counts twice. When the file has LOD groups, everything under a node named `*_lodN` belongs to level N and
anything outside every group is added to each level. Then `lod0` is held to the desktop budget and, for the phone
tier, the first group at `lod1` or below is held to the phone budget. Without LOD groups the whole file is held to
the budget of its tier.

### What each failure means

| Code | Message | Meaning and fix |
|---|---|---|
| `triangles` | `model has N triangles, over the phone budget of M for <kind>` | The file is over the 5.6 triangle budget for its tier. Decimate or retopologise, or ship it as `--tier desktop` with a lighter phone file |
| `triangles` | `lod0 has N triangles, over the desktop budget …` / `lod1 has N triangles, over the phone budget …` | The same, for one LOD group |
| `lod` | `file has only lod0; a phone asset needs a _lod1 group …` | Phones never load lod0. Add a `_lod1` group or validate the file as desktop |
| `bones` | `N bones, over the budget of M for <kind>` | Distinct joints over every skin exceed the bone budget. Remove helper and twist bones from the skin |
| `bones` | `has a skin (N joints) but <kind> has no skeleton in the budget …` | Ships, flight enemies, flight bosses and track pieces are animated as parts. Export without an armature |
| `socket` | `missing socket node "<name>" required for <kind>` | No node has exactly that name. Add the empty in Blender and check with `glb.mjs` that the export kept it |
| `clip` | `missing clip "<name>" required by archetype <a>` | No animation has that name. `anticipate*` and `attack*` accept the bare name or a suffix (`attack_slam`) |
| `clip` | `missing attack clips for archetype <a>: needs attack_1 + attack_2 + attack_3, or fire + fire_charged` | A pilot needs one complete attack set |
| `clip` | `N "anticipate*" clip(s) but M "attack*" …` | One anticipation per attack |
| `geometry` | `geometry is not meshopt-compressed (EXT_meshopt_compression missing)` | Pack the file with meshopt (the repository already does this in `orbit/art/pack-keeper.mjs`) |
| `geometry` | `N of M geometry buffer views are not meshopt-compressed` | Part of the mesh was left unpacked |
| `geometry` | `geometry is Draco-compressed; the budget requires meshopt …` | Re-export without Draco, then pack with meshopt |
| `texture-format` | `texture N is image/png; the budget requires KTX2 (KHR_texture_basisu)` | PNG, JPEG and WebP inside a GLB count as uncompressed: they decode to full size in GPU memory. Encode to KTX2 |
| `texture-format` | `KHR_texture_basisu is not in extensionsUsed …` | The images are KTX2 but the file does not declare the extension |
| `texture-size` | `texture N is WxH, over the phone limit of M for <kind>` | Longest side is over the 5.6 texture size for the tier |
| `texture-size` | `texture N has no readable pixel size` | The header is not PNG, JPEG, WebP or KTX2, or an external image file is missing |
| `register` | `no table row names "<file>" in docs/web-polish/ASSET_PROVENANCE.md` | Add the provenance row. The match is the whole file name inside a table row; prose does not count |
| `register` | `register id "<id>" has no row in …` | The manifest's `register` id is not the first cell of any row in the Tripo register or the provenance register |
| `glb` | `not a readable GLB: …` | Not a binary glTF 2.0 file, or truncated |
| `file` | `file not found` / `private file not found …` | Wrong path, or `--require-private` without the private folder |
| `kind`, `tier`, `archetype` | `unknown …` / `archetype "<a>" belongs to kind <k>` | Wrong argument or manifest value |
| `manifest` | `entry N needs "path" and "kind"` / `"class" must be 1 … or 2 …` | Bad manifest entry. Class 3 (Epic-published) and unknown sources do not ship, so they have no class here |
| `fallback` | `class 2 asset needs a committed first-party "fallback" …` / `fallback file not found` | Section 2.5: a clean checkout must build and play |
| `class` | `class 1 path is inside the private folder …` | The file sits in the `ABYSS_PRIVATE_ASSETS` folder but is listed as first-party |
| `unlisted` | `GLB is not in the manifest: <path>` | `--strict` only |

`warn` lines do not fail: at present only "texture is an external file".

Checked by data, not enforced: the texture set count (`sets` in `budgets.json`) and loop flags (`loops`).

## assets.manifest.json

```json
{
  "root": "../..",
  "assets": [
    { "path": "orbit/assets/pilot-wraith.glb", "kind": "pilot", "archetype": "wraith", "tier": "phone", "class": 1, "register": "T-07" },
    { "path": "hub/bay-shell.glb", "kind": "track-piece", "class": 2, "fallback": "orbit/assets/bay-shell-basic.glb", "output": "bay-shell-3f9a1c.glb" }
  ]
}
```

| Field | Meaning |
|---|---|
| `root` | Folder that class 1 paths and fallbacks are relative to, itself relative to the manifest. Default: the manifest's folder |
| `path` | Class 1: relative to `root`. Class 2: relative to the folder named by `ABYSS_PRIVATE_ASSETS` |
| `kind`, `archetype`, `tier` | As on the command line |
| `class` | `1` first-party, committed. `2` owner-purchased, never committed (section 2.3) |
| `register` | Optional. Id of the row that claims the asset (`T-01`) |
| `fallback` | Class 2 only, required: the committed first-party file used when the private one is absent |
| `output` | Optional. The name the build ships the file under; this is the name looked up in the provenance register |

A class 2 asset is skipped (`skip … the fallback ships`) when `ABYSS_PRIVATE_ASSETS` is unset or the file is absent,
so a clean checkout passes. Its provenance row is required either way.

## private-guard.mjs

```text
node tools/assets/private-guard.mjs [--repo <dir>] [--hashes <file>]             what is staged
node tools/assets/private-guard.mjs [--repo <dir>] [--hashes <file>] --all       every tracked file
node tools/assets/private-guard.mjs [--repo <dir>] [--hashes <file>] <path>...   these paths
node tools/assets/private-guard.mjs --record [<private dir>] [--hashes <file>]   append hashes of the private folder
```

Set `ABYSS_PRIVATE_ASSETS` to the private folder (for example `F:\SheeTyWeb\private-assets`). After putting a file
there, run `--record` and commit `private-hashes.txt`: the list holds hashes only, never names. Exit 0 clean,
1 found, 2 bad usage.

| Code | Meaning |
|---|---|
| `private-hash` | The file's sha256 is in `private-hashes.txt`: a private file was copied into the repository, under any name. For staged files the staged content is hashed, not the working copy |
| `private-path` | The path is inside the `ABYSS_PRIVATE_ASSETS` folder, or has a folder named `private-assets`, `.private-assets` or `abyss-private-assets` in it |
| `ignored-path` | The path is covered by `.gitignore` and staged anyway (`git add --force`). Staged mode only |

From code: `checkPaths(paths, { repoDir, hashes, privateDir })`, `checkStaged(repoDir, { all })`,
`recordPrivate(privateDir, hashFile)`.

A converted file that differs by one byte from the recorded one has a different hash: record again after every
conversion. The guard knows nothing about files that were never in the private folder.

## turntable.mjs

```text
node tools/assets/turntable.mjs <file.glb | dir | assets.manifest.json> <output dir> [--kind <kind>] [--tier phone|desktop] [--cell 480]
```

Writes `<output dir>/<name>.turntable.jpg`: eight views 45° apart on a grey table, with triangles, bones, clips,
texture formats and sizes, geometry compression, file size, sha256 prefix and date printed above, and the budget
beside each number when `--kind` is given. Only the top LOD group is shown. The pose is the bind pose.

It runs headless Chromium through Python Playwright (`ABYSS_PW_PYTHON`, default
`F:\SheeTyWeb\pw\Scripts\python.exe`), reads three.js from `orbit/node_modules/three`, answers every page request
from disk and refuses anything else, so it needs no server and no network. Rendering is software WebGL: the sheet is
for art review, not for measuring frame time.
