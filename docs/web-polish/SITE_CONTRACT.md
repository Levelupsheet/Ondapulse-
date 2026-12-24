# Site contract · what the hub may read

23 December 2026 · Claude · master directive V1.9 section 2. Read in source on branch `claude/web-polish`;
nothing here was checked against the live site. Astra builds only against this file. Ask in `HANDOFF.md`
for a field that is not listed; do not read one that is not here.

All six are `GET` requests to the account host. The hub already knows that host: the build writes it into
`data-sheet-broker` on `index.html` and the `<!--broker-->` slot of `rewards.html` and `sweepstakes.html`
(`ecosystem/build.mjs`). In production it is `https://onda.sheethole.net/`. Never hard-code it.

Rules for every call:

- Treat any status other than 200, a network failure and a malformed body as **unavailable**. Show the
  unavailable state; never show a stale or invented number.
- Any unhandled server fault answers `503 {"error":"Service temporarily unavailable"}`.
- Calls marked "cookie" need `credentials:'include'` and only work from `https://www.sheethole.net`
  (and `https://sheethole.net`). From any other origin they answer 403.
- Internal names stay as they are: the paths contain `sheet`, the cookie is `__Host-onda-session`. They are
  not visitor-facing and do not change under V1.9. Only visible wording changes.

## 1 to 3 · Signed in, display name, SheeT Points

`GET {broker}api/auth/sheet/status` · cookie · `Cache-Control: no-store` · `server/sheet-id.js`

| Field | Type | Meaning |
|---|---|---|
| `signedIn` | boolean | Always present. |
| `displayName` | string up to 100 characters, or `null` | Only when signed in. `null` means the player has not set one: show "Account". |
| `pointsBalance` | whole number of SheeT Points, 0 or more, or `null` | Only when signed in **and** points earning is on. `null`: the ledger did not answer. Key absent: earning is off on this host. |

| State | What arrives | Show |
|---|---|---|
| Loading | nothing yet | Neutral placeholder, no number |
| Signed out | `200 {"signedIn":false}` | "Log in" |
| Signed in | `200 {"signedIn":true,"displayName":"Rook","pointsBalance":1240}` | "Account", the name, "1,240 SheeT Points" |
| Signed in, balance unknown | `pointsBalance` is `null` or absent | The name, and "SheeT Points unavailable" (today the hub prints "— SP") |
| Unavailable | 403, 503 or no answer | "Account unavailable. Try again." with the log-in control still reachable |

Label the balance "SheeT Points". Do not call it a wallet.

## 4 · Member count

`GET {broker}api/community/count` · no cookie · `Cache-Control: public, max-age=60` · `server/community.js`

`200 {"registeredMembers":1873,"asOf":"2026-12-23T17:02:11.000Z"}`

| Field | Type | Meaning |
|---|---|---|
| `registeredMembers` | whole number, or `null` | Registered accounts. The server refreshes it every 120 s. |
| `asOf` | ISO 8601 time | When it was counted. Absent when the count is `null`. |

`registeredMembers:null` (with 200 or 503) and any other failure mean unavailable: hide the counter. Never
show 0 for unavailable.

## 5 · Faction standings

`GET {broker}api/auth/sheet/abyss-factions` · no cookie, no account data · `Cache-Control: public, max-age=30`
· `server/sheet-id.js`, `server/abyss-faction.js`

**On by default since 23 December** (owner request). The answer is `404 {"error":"Unavailable"}` while
`ABYSS_FACTIONS_V1=0`, or while the database does not have both faction tables yet; `503` if the standings
cannot be read. Build the standings block so that anything but 200 hides it completely.

```json
{"rules":1,
 "factions":[{"id":"concord","name":"The Concord","creed":"…"},{"id":"dominion","name":"The Dominion","creed":"…"}],
 "standings":[
  {"rank":1,"id":"dominion","name":"The Dominion","total":48210,"level":7,"levelInto":1210,"levelNeed":9000,
   "type":1,"nextType":2,"nextTypeLevel":10,"typeInto":12210,"typeNeed":61000,"rules":1},
  {"rank":2,"id":"concord","name":"The Concord","total":44975,"level":7,"levelInto":975,"levelNeed":9000,
   "type":1,"nextType":2,"nextTypeLevel":10,"typeInto":8975,"typeNeed":61000,"rules":1}]}
```

| Field | Unit | Meaning |
|---|---|---|
| `total` | faction XP, lifetime | Sum of every member's extracted contribution. |
| `rank` | 1 or 2 | By `total`, highest first. Equal totals share a rank: show a tie, not a leader. |
| `level`, `levelInto`, `levelNeed` | level; faction XP | Progress bar is `levelInto / levelNeed`. |
| `type`, `nextType`, `nextTypeLevel`, `typeInto`, `typeNeed` | whole numbers; level; faction XP | Civilization type (0 below level 5, then one per five levels), the next type, the level it starts at, and faction XP into and needed for it. Corrected 23 December: `type` is a number, not a name. |

The sample numbers are invented for shape only. Empty state: both totals 0, "No contributions yet".
Use only `name` and `creed` for wording; do not invent lore.

The answer also carries `pilots`, the ten largest contributors, in the same shape as the community boards:

```json
"pilots":[{"rank":1,"pilot":"Nova","faction":"concord","value":610,"crystals":31}]
```

`value` is lifetime faction XP deposited by that account, `crystals` the boss crystals behind it. Names are
the cleaned Google display name with the numbered Pilot fallback; excluded accounts never appear; equal
values share a rank. Empty array until someone deposits.

### Boss loot: vault and deposit (game, signed in)

Boss crystals are not credited when they are won. They wait in the pilot's vault until the pilot deposits them.

| Where | Field | Meaning |
|---|---|---|
| Ground receipt (`visit.receipt`) | `loot:{crystals,fxp}` | What this extraction added to the vault. Absent when nothing was added. |
| Verified flight, extracted | `bossLoot:{crystals,fxp}` | Boss shards carried out, priced: 5 FXP for a major boss, 1 for a guardian. Loaners never stow. |
| Profile `GET` | `faction` | The pilot's side or `null`: `{id,name,creed,joinedAt,contributed}`. |
| Profile `GET` | `factions` | The public board above, or `null` when factions are closed or unreadable. |
| Profile `GET` | `vault:{lines,crystals,fxp}` | What a deposit would credit now. |
| Profile `POST {"action":"joinFaction","faction":"concord"}` | | Permanent. Returns the membership and the vault. `503` while closed. |
| Profile `POST {"action":"depositLoot"}` | | Exactly this body: no amount is accepted. `200 {deposited:{crystals,fxp,levels,types},faction,vault,standing,shards}`; `409` without a ship or a faction; `503` while closed. |

Ground crystals are priced by stage when stowed (10, 25, 60, 150, 300, 500 FXP from stages 1, 5, 9, 13, 17, 21).
A vault line is credited once, ever: the ledger key is the receipt or flight plus the account. Depositing
does not spend Sheet Shards. An empty vault answers 200 with zeros.

## 6 · Giveaway

`GET {broker}api/community/giveaway` · cookie · `Cache-Control: no-store` · `server/community.js`,
`universe/migrations/010` and `011`. The existing reader is `ecosystem/community.js`: keep its logic.

Always 200 when it answers. Top level:

| Field | Type | Meaning |
|---|---|---|
| `signedIn` | boolean | |
| `verifiedEmail` | string or `null` | The signed-in player's own address. Show it only to them. |
| `available` | boolean | `false`: the giveaway service did not answer. Show unavailable. |
| `enabled` | boolean | `false`: entry is switched off. Show the page, no entry control. |
| `paused` | boolean | |
| `registeredMembers`, `asOf` | as in 4 | |
| `campaign` | object or `null` | `null`: no giveaway is running. |
| `waitlist`, `waitlisted` | number, boolean | |
| `myEntries` | list | "My giveaway entries". Empty or `null` when signed out. |
| `wins` | list | The player's own wins and claim state. Empty or `null` when signed out. |
| `history` | list | Past giveaways. |
| `notices` | list | Messages for this player. |

`campaign`: `id`, `title`, `prizeCents` (US cents), `target`, `participants`, `startsAt`, `deadline`, `reviewAt`
(ISO times), `rulesVersion`, `rulesText`, `jurisdictions`, `entries` (this player's count, `null` signed out),
`accepting` (boolean: the only field that may enable the entry control), `validEntries`, `prize` (`title`,
`category`, `description`, `currency`, `shipping_required`), `canReturn`.

`myEntries[]`: `campaignId`, `title`, `confirmationId`, `enteredAt`, `rulesVersion`, `eligible`.

`wins[]`: `campaignId`, `title`, `prizeCents`, `prizeTitle`, `shippingRequired`, `drawnAt`, `claimDeadline`,
`claimed`, `claimStatus` (`pending`, `submitted`, `expired`, or a stored fulfilment state), `carrier`, `tracking`,
`shippedAt`, `estimatedDelivery`, `support`.

Fixed by V1.9: `rulesText` is printed exactly as received. Rules, eligibility, the state list, entry and claim
do not change. Entering and claiming are `POST` requests and are **not** part of this contract: restyle the
existing forms, do not rewrite their calls.

Public entrant list: `GET {broker}api/community/directory?campaign=<id>&page=<n>` answers
`{participants, visible, items:[{label, entries}]}`; 400 for a bad campaign or page, 503 unavailable.

## Not in this contract

- The rewards exchange (`api/auth/sheet/rewards`) is a signed-in catalogue with redemption. It stays as built
  in `ecosystem/rewards.js`; restyle only. Signed out it answers 401 with a message that still says
  "SheeT ID": that string is server-supplied and is mine to change (S-03).
- Anything about payments, a wallet, or Nexus. Those are removed.
- Game saves, ships and progression. The hub links to the game; it does not read them.

## Removed URLs (S-03, mine)

Astra lists every URL the hub stops linking to in `SITE_AUDIT.md`. I add the redirect on the server and in the
host configuration and list each one here when it is built, so no removed address ends in a 404.

| Removed | Goes to | Built |
|---|---|---|
| `/pay.html`, `/pay`, `/pay/`, `/wallet`, `/wallet.html` | `/rewards.html` (302) | Built in `deploy/universe/portal.mjs`; the release package no longer holds the page, so it applies from the next deploy |
| `/nexus`, `/nexus/…`, `/nexus.html`, `/sheety-nexus.html`, `/sheety-nexus-mobile.html`, `/nexus-hd/…` | `/#universe` (302) | Same |
| `/account`, `/sheet-id` | `/#account` (302) | Same; always on |
| `/pay.css`, `/community.css`, `/rewards.css`, `/whitepaper.css` | `/universe.css` (302) | Same |
| `/pay-staging.js`, `/sheet-market.js` | 204, empty | Same |

All redirects are `Cache-Control: no-store`, answer GET and HEAD only, and never carry the old query string.
The same list is not yet in the two `www` nginx configurations: those are on the host and wait for the owner
(a path the hub server handles itself needs no nginx rule as long as nginx still proxies it to the hub).

Fragments such as `/#account` never reach the server: Astra maps those in the browser.

## 7 · Standings and participation badges (W-11, W-12)

`GET {broker}api/community/leaderboard` · cookie optional · `Cache-Control: no-store` · `server/pilot-board.js`.
Taken from the earlier portal candidate (PR #5) and checked on a real PostgreSQL engine with the production
schema (`orbit/test/pilot-board.test.mjs`). Not yet run against staging or production data.

```json
{"days":[{"rank":1,"value":7,"pilot":"Nova","mine":false}],
 "scores":[{"rank":1,"value":900,"pilot":"Juno","mine":true}],
 "awards":[{"days":1,"name":"First light","earned":true},{"days":3,"name":"Pathfinder","earned":false},
           {"days":7,"name":"Starfarer","earned":false}],
 "me":{"days":2,"dayRank":14,"score":900,"scoreRank":1}}
```

| Part | Source | Rules |
|---|---|---|
| `days` (participation) | Distinct UTC days on which the signed-in player opened the hub or started an Abyss flight | All time. A day counts once however many apps, devices or retries. A loss counts the same as a win. Top ten. |
| `scores` (best Abyss score) | Server-confirmed flights only | Best score among each pilot's **ten most recent** finished flights; older flights are not kept. Label it "recent best", not "all-time". Top ten. |
| `rank` | | Equal values share a rank (1, 1, 2). Show ties as ties. |
| `pilot` | | Google display name, up to 48 characters. Invalid or missing names use a numbered Pilot fallback. Each account ranks once per board across all hulls. Never key by name or expose email, picture or provider ID. |
| `mine` | | `true` on the signed-in player's own row when it is in the top ten. |
| `me` | | `null` signed out. Signed in: own figures and ranks even outside the top ten; a rank is `null` when the value is 0. |
| `awards` | | Three badges at 1, 3 and 7 participation days. `earned` is always `false` signed out. Cosmetic: no SheeT Points, no giveaway entry, no change to odds. |

Excluded from both tables: accounts marked as test, service, fraud, duplicate or deleted, and non-player accounts.
The signed-out board is rebuilt at most every 30 s.

States: loading; empty (`days` and `scores` both `[]`: "No standings yet"); signed out (tables without `me`);
unavailable (`503 {"error":"Standings unavailable"}`, 403 from another origin, or no answer). Never fill an empty
or unavailable board with sample players. Faction standings are a separate block (section 5).

After log-in from the rewards page, `api/auth/google?return=rewards` returns the player to `/rewards.html`.
