# SheeTy Abyss Web · Boss and race references

**For Claude Code and Codex · V1.8**  
Four recordings, six silent gameplay excerpts and forty timestamped frames. Use this branch for visual review only. Keep implementation and releases on the existing development branches.

## Get the files

In a checkout of [Levelupsheet/Ondapulse-](https://github.com/Levelupsheet/Ondapulse-), check that `origin` points to that project. Substitute the correct remote if needed. Fetch the dedicated branch without switching your game checkout.

```sh
git fetch --no-tags --no-write-fetch-head origin refs/heads/abyss-web-references-v1.8:refs/remotes/origin/abyss-web-references-v1.8
git rev-parse refs/remotes/origin/abyss-web-references-v1.8
```

Compare the resulting commit with the one in the V1.8 handoff. To export just this folder to a fresh temporary directory and verify all files, run the following from that checkout. Windows users can substitute `py -3` for `python`. It prints the local folder. Reuse it for subsequent reviews of the same commit.

```sh
python -c "import io, pathlib, subprocess, sys, tempfile, zipfile; d=pathlib.Path(tempfile.mkdtemp(prefix='abyss-v18-')); b=subprocess.check_output(['git','archive','--format=zip','refs/remotes/origin/abyss-web-references-v1.8','references/web-polish']); zipfile.ZipFile(io.BytesIO(b)).extractall(d); p=d/'references/web-polish'; print(p,flush=True); subprocess.check_call([sys.executable,str(p/'verify_references.py')])"
```

If you already have a complete reference folder, run `python verify_references.py` inside it. [The manifest](manifest.json) lists byte counts, SHA-256 digests, dimensions, source ranges, transforms and sheet timestamps. All paths in it are relative to this folder. No LFS client or Python packages are required.

## Watch or inspect

Open each MP4 locally. If the CLI supports images only, open its JPEG sheet at full size. The sheets read left to right, top to bottom. Times below are **seconds from the start of each excerpt**. R02a and R04a capture earlier moments separated by an interruption in their respective source recordings.

| Study | Video | Sheet | Inspect |
|---|---|---|---|
| R01 · Volcanic boss | [4.8 s](videos/boss-volcanic-reference.mp4) | [8 frames](frames/R01.jpg) | At 1.40–2.60 s, the fire sweep and cool player arc separate clearly. At 3.90–4.50 s, watch how the framing accommodates a change of height. |
| R02 · Scenic race | [12.5 s](videos/racing-scenic-reference.mp4) | [8 frames](frames/R02.jpg) | Compare the crest at 0.90 s with the vista at 2.30 s. Watch barriers at 3.70 and 5.00 s, then track the road through the drop and climb at 6.60–9.10 s. |
| R03 · Dragon arena | [13.6 s](videos/boss-dragon-reference.mp4) | [8 frames](frames/R03.jpg) | Compare the pose at 5.60 s, directional attack at 7.50 s and floor hazards at 11.10 s. Follow the route around the flank. |
| R04 · Arena duel | [34.7 s](videos/boss-arena-reference.mp4) | [8 frames](frames/R04.jpg) | Watch the separation between weapons at 0.40–1.10 s, the dash at 4.90 s, and the exchange at 24.40 s. Check whether the target and floor remain legible. |
| R02a · Race opening | [2.8 s](videos/racing-scenic-opening.mp4) | [4 frames](frames/R02a.jpg) | Watch the approach to the banked climb, the horizon, and the distance between scenery layers. |
| R04a · Arena opening | [10.5 s](videos/boss-arena-opening.mp4) | [4 frames](frames/R04a.jpg) | Compare the approach, swing at 4.30 s and player repositioning at 8.50–10.20 s. |

For a closer look, extract adjacent frames locally with FFmpeg. From this folder, the following samples the R03 windup and release four times per second. The output starts at clip time 5.5 s.

```sh
ffmpeg -n -ss 5.5 -i videos/boss-dragon-reference.mp4 -t 2.5 -vf fps=4 R03-review-%02d.png
```

The MP4s were cropped, trimmed, rotated where needed and re-encoded at 30 fps. They omit audio, surrounding feeds, device panels and unrelated footage. Capture rate says nothing about sustained game performance. The clips cannot establish damage timing or network behavior.

## Apply the references

1. **Claude** checks authoritative attack timing, damage and recovery against actual events. For racing, check steering, AI lines, legal boost behavior, obstacle clearance and the return to flight.
2. **Codex** compares the current Kestrel IX Relay Keeper, a representative space boss and an existing Quantum SheeT route with the relevant frames. Keep the original art direction. Compare the existing rig, camera, effects and course before requesting new assets.
3. **Both** identify the same gameplay moment and attach evidence from the playable build. Use one asset owner per job. Preserve the current mobile and co-op controls. Log the clip ID, seconds, review method, build, device, observed gap, change and retest result. Mark any unobserved motion as unverified.
4. Keep the recordings and sheets out of game builds, asset generation inputs, public runtime folders, precaches and deployment manifests. Use original SheeTy designs for all shipped assets. Avoid merging this branch into the game.

## Contact sheets

### R01 · Volcanic boss

![Volcanic boss and player arc at eight timestamps](frames/R01.jpg)

### R02 · Scenic racing

![Crest, track hazards and climb at eight timestamps](frames/R02.jpg)

### R03 · Dragon arena

![Attack, breath and floor effects at eight timestamps](frames/R03.jpg)

### R04 · Arena duel

![Combat, dash trails and spacing at eight timestamps](frames/R04.jpg)

### R02a and R04a · Opening sequences

![Earlier racing sequence at four timestamps](frames/R02a.jpg)

![Earlier arena approach at four timestamps](frames/R04a.jpg)
