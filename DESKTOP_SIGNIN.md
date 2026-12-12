# Desktop sign-in for SheeTy Abyss (Unreal) with SheeT ID

Owner decision 2026-12-12: the Unreal game signs in to the player's sheethole.net account (Google) to show the
real SheeT Points and ships. Method chosen by the owner: the system browser plus a broker patch (not sign-in inside the
game's built-in browser, which Google blocks and its policy forbids).

## How it works

1. The game (`ARPG/AbyssAccount`) makes a fresh `state` and PKCE `verifier` (32 random bytes each, base64url), listens
   on a random loopback port in 49152-65535, and opens the system browser at
   `https://onda.sheethole.net/api/auth/sheet/authorize?app=abyss&state=..&challenge=S256(verifier)&port=<port>&select_account=1`.
2. The broker runs its existing Google sign-in. With the patch it sends the one-time code to
   `http://127.0.0.1:<port>/callback?code=..&state=..` instead of abyss.sheethole.net (only when `port` is given).
3. The game checks `state`, answers the browser with a "signed in, return to the game" page, and posts
   `{app:'abyss', code, verifier}` to `/api/auth/sheet/exchange`: an 8-hour Abyss session, the same kind the website gets.
4. With `Authorization: Bearer <session>` it reads `/api/auth/sheet/abyss-profile` (name, SP balance, ship, owned ships)
   and can select an owned ship or roll and confirm the first one. Sign-out sends `DELETE` to end the session.

The session is kept in memory only (sign in once per launch; the broker's browser cookie makes later sign-ins one click).
The broker origin is fixed to onda.sheethole.net or onda-staging.sheethole.net (`[Abyss] SheetBroker` or `-SheetBroker=`).

## The broker patch (`onda-desktop-signin.patch`, against Ondapulse- `ed6a1ac`)

- `server/sheet-id.js`: `sheetFlow` accepts an optional `port` for `app=abyss` only, 5 digits, 49152-65535; any other
  value refuses the request (400). `sheetDesktopCallback(flow)` builds the loopback address; authorize uses it when set.
  The port survives the Google round trip because google.js seals the whole flow in its cookie. No schema change: codes
  and sessions are stored as `app=abyss`, exactly as for the web.
- `test/sheet-id.test.js`: one new test (loopback redirect, exchange and profile, bad ports, other apps, the Google round
  trip, the web flow unchanged).
- Checked: `node --test test/sheet-id.test.js test/google-oauth.test.js` 6/6 pass. The full suite is 113/115 with the patch
  and 112/114 without it; the same two portal tests fail both ways ("production portal server is syntactically valid",
  "production portal generates visible login modal..."), so they are not caused by the patch.

## For the owner: applying it (I do not push or deploy)

1. In Ondapulse-: `git apply <path>/onda-desktop-signin.patch` (add `--ignore-whitespace` if line endings differ), review, `node --test test/sheet-id.test.js`, commit.
2. Deploy to staging; run the game with `-SheetBroker=https://onda-staging.sheethole.net`, sign in, check the title panel.
3. Deploy to production. Until then, signing in from the game ends on the website with "Sign-in did not finish"
   (the current broker ignores `port`), and the game times out after five minutes or on Cancel.

Security notes: PKCE means only the game that holds the verifier can redeem a code; codes live 90 seconds and are
single use; the port range excludes system ports; the callback page has a strict content policy and no referrer.
