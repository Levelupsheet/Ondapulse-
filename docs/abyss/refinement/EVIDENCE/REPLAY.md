# Second V3 verification · 15 December 2026

The [source pair and archive digests](../RELEASE_GATE.md) identify this candidate. Earlier evidence remains a baseline. The new flight source is [99a04329](https://github.com/Levelupsheet/SheeT/commit/99a04329195a7f4e96eefa5ba995b1244674e52c) and the paired server and ground source is [fabe06bb](https://github.com/Levelupsheet/Ondapulse-/commit/fabe06bbf0f6add01966037f81f7367b32042dce). Public deployment remains NOT_RUN. The [register](../FEATURE_REGISTER.md) distinguishes scoped test passes from cross-system gates.

## Flight, networking and recovery

The two Playwright clients used independent cookies, accounts and input streams. One viewport was 1100 × 660 and one was touch-emulated at 390 × 780. The local service uses the flight proxy, the real authority and an ephemeral PGlite store. The fixture advances the solo queue setup to the offer, selects stage two from stages five and two, and shortens the wait for the boss. It records responses from the server. No real customer, production score or account is involved.

- The Canvas pilot tests separately accepted, canceled, requeued, auto-extracted, fired together, observed partner status and buffs and returned from spectate on each viewport. The initial paired kill occurred on tick 428 with one pickup each. A forced interruption recovered to tick 616 on both clients. Replaying the solo signed offer after a reload led to stage five with one start.
- The first WebGL attempt spent part of the automatic countdown capturing two screens and then attempted to click a button the game had already removed. The 3D runner now takes the combat captures after joining. The normal Canvas runner still checks the buttons and offer frames.
- A concurrent load test completed a shared kill on tick 486 with a pickup each, but automatic overload protection switched graphics modes. This failed the requirement to remain in 3D. In isolation both 3D pilots stayed on WebGL, killed the same boss on tick **422** and each collected one new shard. The interrupted 3D pair then survived a 2,441 ms response gap. Their last snapshots were active at 624 and 625, with p95 packet gaps of 113 and 91 ms. These gaps include local processing and retry time. They do not measure internet RTT.
- The full guest browser journey started at stage four in an equipped level-18 ship. It fought the wave, Veil Hunter and Graviton, collected the drops, landed automatically, killed the Keeper, boarded and resumed combat at stage five. Flight ticks stayed stopped during the visit. The independent approach probe measured **6,029 ms**, observed every second from six through one, canceled by touch, keyboard and controller, exercised pause and extraction, and tested the unavailable route. The separate context-loss probe restored WebGL after Canvas and confirmed steering and pause.

![Two pilots and the Foundry](captures/paired-foundry.jpg)

![Mobile wing, partner armor and one shard collected](captures/paired-mobile-drop.jpg)

## Ground behavior

- In the first routing sweep eleven positions behind the northeast wall had no route. Added waypoints along both sides of the column. All **3,636** valid combinations of metre-grid position, approach and suit then passed. Of those, 70 needed a detour. Median shard-to-deck-centre travel was 3.00 seconds at walking speed. The range was 0.94 to 3.74 seconds. A closer safe deck takes precedence in tight pockets. The three-second boarding hold is separate. An additional scratch test with 40,000 deterministic position draws found 24,048 in bounds and clear. All valid draws had a reachable pad, with a maximum walking distance of 22.6 map units. A saved preexisting pad is never moved on resume.
- A second test placed each enemy class on the far side of every column from each suit. All 448 valid starts blocked the initial direct attack, routed to an open angle and gave at least 24 ticks of warning. The slowest reached its first windup after 168 ticks. The deterministic tests isolate those attacks by suppressing unrelated vent damage. The normal mission and visit runs keep damage enabled.
- Ten signed browser visits completed after a deliberately missing hull. Visit two paused and reloaded. The server discarded the first settlement response to exercise safe replay. The first visit used the full film and had 136 tracked geometries and 15 textures before exit. Reduced-motion visits had 111–115 and 10. Each visit had one canvas before exit and no remaining child frame or canvas after exit. The ending inventory held 116 shards from 106 and ten of each of the three awarded artifacts. There was no monotonic resource growth in those samples. GPU driver memory after document disposal remains unmeasured.
- Visual review checked the retained floor detail, the camera's transition from the Keeper to the descending hull and two direction marks on the walk back. Cyan points to the next reachable boarding waypoint and amber points to the shard. The pilot remains visible through the ship during boarding.

![Boarding direction on a touch viewport](captures/boarding-guide.jpg)

## Ship management and controls

- A full three-ship roster completed four successive simulated missions each on green, orange and blue. The fixture starts each hull at 7,000 XP without modules. Each run purchased a warp, picked up each eligible boss shard, exited and settled. The first module came from stage four. Repairs, balances, damage, stage, XP and the inactive ships were verified separately.
- On a 393 × 762 emulated phone the full-hangar flow identified the ship, its XP, modules and loss of time dilation. The test simulated a failed response and confirmed a retry with the same ID, one claim and a disabled respin at 39 SP. It also confirmed the legacy wreck replacement. Document and viewport width both stayed at 393. The profile is synthetic. The separate two-store account test used the real SQL and verified exactly-once debit, recovery, full-roster conflict, archived XP, repair and warp caps. Neither proves a production identity flow.
- Input tests covered independent touch pointers, a keyboard hold with an idle controller, disconnect, denied Gamepad access, loss of focus, a neutral live-menu command and scoped gesture handling. A synthetic standard pad opened settings, changed quality, backed out, rolled a guest ship, launched, paused, resumed and disconnected. The menu requires focus before activation and suppresses a press carried from a previous sheet. No physical device claims are inferred.

![Pilot sees which hull the roll retires](captures/retire-warning.jpg)

![Insufficient balance after recovered purchase](captures/respin-recovered.jpg)

![Controller focus in settings](captures/controller-settings.jpg)

## Pinned desktop warmup and expanded scenarios

The preceding gameplay, touch, roster and ten-visit matrix was run with SheeT 53c76452 and the same server and planetary build. SheeT 99a04329 changes desktop first-use shader preparation and adds one sprite reservation check to the existing test. The final package and the following browser missions used that change.

- Stage four repeated both kills, one landing, a stopped space simulation, Keeper defeat, shard collection, boarding and a stage-five wave with 81 shards carried into the visit. Stage eight replayed from the opening wave. The first boss was Veil and the second was Rift. Both deaths and two drops were captured. The route log was exactly approach then land. The flight held 1,039 unsecured shards before the visit, collected the ground shard, boarded and resumed stage nine with enemies present. Neither run raised a browser error. The test pilot tracks targets using the regular guest controls. Its starting wave, seed and level-18 loadout are fixtures. The random starter hull and later drops can vary. The large difference in cargo calls for a controlled late-stage yield comparison before changing repair prices. The existing ordinary pickup value scales with stage up to 14.
- The emulated 844 × 390 ground run used three simultaneous action buttons plus steering. The final film reached extracted at tick 684 with 97 HP. No physical touch performance is inferred.
- A two-session WebGL match recorded a shared impact at 427 and exactly one additional unit of loot from each boss pickup. A separate interruption produced a 2,430 ms response interval on pilot one. Both pilots were active at tick 658. The [frame measurements](PERFORMANCE.md) also report the storage contention during the boss test.
- A second network scenario injected a varying 53–137 ms delay in each direction for wing messages. The scripted duration excludes game simulation, transport overhead and local processing. Both Canvas pilots fired and saw the same boss impact on tick 592, then each collected one more shard. The p95 interval between accepted snapshots was 348 and 360 ms. A separate high-delay reconnect case included a 2,835 ms response gap. Both clients were active with simultaneous fire at the last samples, ticks 1,008 and 1,004. Packet cadence still needs an independent internet check.
- An offline Web Audio test in Chromium loaded all four shipped MP4 files once per context with two preparation calls. Warning, impact plus extraction, beam plus damage, pickup plus nova, ship lift and rapid fire produced nonzero sound. Peak magnitude across those combinations was 0.519 at the default 0.8 volume. No sample reached full scale. Muting a scheduled cue resulted in silence. This covers the tested mixes and browser decoder. Check the experience on real speakers too.

![Stage eight Rift impact](captures/rift-impact.jpg)

![Stage nine after local boarding](captures/return-nine.jpg)

## Independent processes and natural queue handoff

The packaged flight service ran over loopback. Two independent Chromium processes used separate browser profiles. The QA broker replaced only the external identity provider with synthetic subjects and mapped the recognized staging callback back to loopback. Actual SheeT ID authorization, challenge and code exchange, session cookies, profile, point balance, run and match routes used local HTTP and two disposable PostgreSQL-compatible databases. The users started with 65 and 66 test SP and 9,000 synthetic banked shards each. No stage edits, simulation hooks or time acceleration were used after launch. No live Google login, public staging or EC2 traffic was involved.

The first harness attempt waited on gameplay while the saved-flight confirmation was still open. The corrected runner selects **Resume** in the existing dialog. Starting at stage four and five, the pilots cleared their waves and bosses. Pilot one reached the planet decision first and remained reserved while pilot zero fought Graviton. A shared offer arrived around 74 seconds. The players automatically accepted and extracted. The two destinations were five and six. They joined stage five at about 85 seconds.

The first replay captured 90 and 97 wing updates. Both had 87 observations of own fire and partner bullets. The two final snapshots agreed on tick 444, armor 54 and 46 and an active stage-five wave. Pilot zero received 606 flight snapshots containing 2,102,527 uncompressed JSON bytes over the full journey. Pilot one received 1,183 snapshots with 5,449,258 bytes. These measurements precede compression and exclude connection overhead. They cannot establish production egress. The mixed presentation run ended in WebGL and Canvas respectively. Reduced motion was on. Both viewports measured 420 × 768.

| Pilot zero | Pilot one |
|---|---|
| ![Pilot zero sees 46 armor on the partner](captures/broker-pilot-zero.jpg) | ![Pilot one sees 54 armor on the partner](captures/broker-pilot-one.jpg) |

The second run forced Canvas on both clients. Both selected their saved missions from the confirmation dialog. They played through the stage-four and stage-five waves with no forced clear and automatically joined after about 75 seconds. In stage five together, both saw Lancer die at **tick 2,886**. Pilot zero received 655 paired responses, pilot one 657. Each had 607 snapshots with shots fired and partner fire present. Pilot zero's boss drop changed carried cargo from 271 to 272 and pilot one's from 261 to 262. The game showed +1 Sheet Shard on both screens. Partner armor readouts mirrored 52 and 43. A fresh profile read after the pickup returned 9,093 and 9,547 banked shards, exactly the starting balance plus 93 and 547 secured on the preceding solo legs. Neither pilot received the unsecured wing cargo in the bank. Zero page exceptions. The end ticks were 3,031 and 3,032.

| Pilot zero after the kill | Pilot one after the kill |
|---|---|
| ![Personal pickup and 272 cargo](captures/wing-drop-zero.jpg) | ![Personal pickup and 262 cargo](captures/wing-drop-one.jpg) |

The long test includes a full shared wave and requires more time than the opening snapshot probe. From the web checkout pass the packaged `abyss` directory from the immutable build. The two host ports 4282 and 4283 are loopback only.

```sh
QA_BOSS=1 bash orbit/test/broker-pair.sh "$release/abyss"
```

## Reproduction

Use the [existing setup and regression commands](RUNS.md). Set CHROMIUM_BIN to the installed browser binary. The release package ran 156 server tests, 82 flight tests and 3 database tests. All passed. The nine deployment tests passed separately. The total of 250 excludes browser journeys, the SQL probe, transport benchmarks, region sweeps within a single test, and ecosystem build and routing checks. The latter passed. The browser runs used Chromium 141.0.7390.0 and a Linux CPU renderer. Run the performance cases sequentially.

From the web checkout with the matching flight repository adjacent, run the following. The first command includes the Canvas match, reconnect, spectate, mission, countdown and recovery. The two software-3D cases include automatic acceptance. Remove QA_SOFTWARE for a hardware run.

```sh
bash orbit/test/refinement.sh ../flight all
QA_3D=1 QA_SOFTWARE=1 bash orbit/test/refinement.sh ../flight boss
QA_3D=1 QA_SOFTWARE=1 bash orbit/test/refinement.sh ../flight gap
QA_LATENCY=high QA_SOFTWARE=1 bash orbit/test/refinement.sh ../flight boss
QA_LATENCY=high QA_SOFTWARE=1 bash orbit/test/refinement.sh ../flight gap
python3 orbit/test/sound-mix.py ../flight
node orbit/test/wave-audit.mjs
node --test test/entry-lanes.test.js test/boarding-routes.test.js test/refinery-cover.test.js test/roster-campaign.test.js
node orbit/test/account-flow.mjs
```

The launcher enables automatic consent for the 3D boss and gap runs. The standard suite checks manual acceptance separately. Set QA_LATENCY=high for the extra jitter cases. Run both hangar scripts from the web checkout against a built flight service on port 8049.

```sh
python3 ../flight/tests/phone-hangar.py
python3 ../flight/tests/controller-menu.py
```

Use a test-mode Orbit build and the isolated visit fixture from RUNS for the ten signed visits. The resource counters are test-only. Use [performance records](PERFORMANCE.md) for pacing, limitations and follow-up.
