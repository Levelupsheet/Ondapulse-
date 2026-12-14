const menu = $('menu'),
  hud = $('hud'),
  modes = ['Solo AI', 'Practice', 'Cooperative AI', 'Casual online', 'Private match']
const escapeText = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
const homeLink = '<a href="https://www.sheethole.net/#universe">Universe</a>'
let actions = [],
  party = '',
  modeText = '',
  details = false
function button(name, fn, cls = '') {
  return (
    '<button class="' + cls + '" data-index="' + (actions.push(fn) - 1) + '">' + name + '</button>'
  )
}
function select(options, value, fn) {
  return (
    '<select data-index="' +
    (actions.push((e) => fn(+e.target.value)) - 1) +
    '">' +
    options
      .map(
        (s, i) =>
          '<option value="' + i + '" ' + (value === i ? 'selected' : '') + '>' + s + '</option>',
      )
      .join('') +
    '</select>'
  )
}
menu.onclick = (e) => {
  let b = e.target.closest('button')
  if (b) {
    sound('click')
    actions[b.dataset.index]?.(e)
  }
}
menu.onchange = (e) => actions[e.target.dataset.index]?.(e)
function modal(title, text) {
  menu.hidden = false
  menu.scrollTop = 0
  menu.innerHTML = '<div class=modal><em>SheeTy Nexus</em><h2>' + title + '</h2>' + text + '</div>'
}

const badges = [
  [0, 1, 2, 3, 11],
  [4, 5, 10, 12, 4],
  [12, 15, 13, 12, 13],
  [6, 7, 14, 6, 3],
  [8, 9, 10, 8, 12],
  [4, 0, 2, 11, 3],
  [14, 7, 10, 14, 11],
  [4, 12, 5, 13, 15],
]
function badge(hero, slot) {
  let n = badges[hero][slot]
  return ((n % 4) * 100) / 3 + '% ' + (Math.floor(n / 4) * 100) / 3 + '%'
}
const effectsText = {
  dash: 'Charge and stun',
  bolt: 'Directional shot',
  heal: 'Heal weakest nearby ally',
  shield: 'Grant shields',
  slam: 'Jump and stun',
  guard: 'Brief immunity',
  repel: 'Push enemies',
  push: 'Repel enemies',
  well: 'Pull and damage over time',
  root: 'Immobilize',
  stun: 'Stun enemies',
  rift: 'Damage over time',
  prison: 'Root and damage',
  mark: 'Reveal and amplify damage',
  blink: 'Teleport with immunity',
  slow: 'Slowing damage field',
  cleanse: 'Heal and purify',
  repair: 'Repair allies',
  armor: 'Gain armor and shield',
  colossus: 'Summon heavy drone',
  forge: 'Summon three drones',
  turret: 'Place sentry',
  siege: 'Boost range and attacks',
  mine: 'Place explosive trap',
  execute: 'Double against weak targets',
  combo: 'Slash nearby enemies',
  swap: 'Displace targets',
  pull: 'Pull targets together',
  volley: 'Five shot spread',
}
function home() {
  $('space').classList.remove('playing')
  game = null
  online = paused = overview = freeCam = false
  me = 0
  actions = []
  menu.hidden = false
  hud.hidden = true
  turn = 0
  showcase()
  let h = heroes[pick]
  menu.innerHTML =
    '<header><div class=brand><i></i> SHEETY <span>NEXUS</span></div><nav>' +
    button(escapeText(identityLabel() || 'Profile'), profile) +
    hdControl() +
    button('Settings', settings) +
    homeLink +
    '</nav></header><div class=intro><em>' +
    h.role +
    '　/　' +
    h.hp +
    ' HP　+' +
    h.shield +
    ' SH' +
    '</em><h1>' +
    h.name +
    '</h1><p>' +
    h.passive +
    '</p><div class=roster>' +
    heroes
      .map((v, i) =>
        button(
          '<i></i>' + v.name.split(' ')[0],
          () => {
            pick = i
            home()
          },
          i === pick ? 'selected' : '',
        ),
      )
      .join('') +
    '</div>' +
    select(modes, mode, (i) => {
      mode = i
      home()
    }) +
    '<section>' +
    (mode < 2
      ? select(['Recruit', 'Veteran', 'Ascendant'], difficulty, (i) => (difficulty = i))
      : button('Party code', partyMenu)) +
    button('Controls', guide) +
    '</section>' +
    button(
      mode < 2 ? 'Enter outpost' : 'Find match',
      () => (mode < 2 ? start() : queueMatch()),
      'primary',
    ) +
    '<small>Quantum Outpost　·　2v2</small></div><div class=kit><em>Ability loadout</em>' +
    h.abilities
      .map((s, i) =>
        button(
          '<i class=badge></i><strong>' +
            ['Q', 'W', 'E', 'R1', 'R2'][i] +
            '</strong>' +
            s.name +
            '<small>' +
            effectsText[s.effect] +
            ' · ' +
            s.cooldown +
            's</small>',
          () => abilityInfo(s),
        ),
      )
      .join('') +
    button('Rotate hero', () => (turn += 1.15)) +
    '</div><div class=info><small>NEXUS 2.0　 /　 OUTPOST 2186</small></div>'
  menu
    .querySelectorAll('.roster button')
    .forEach((b, i) => b.style.setProperty('--hero', heroes[i].color))
  menu
    .querySelectorAll('.roster i')
    .forEach(
      (o, i) =>
        (o.style.backgroundPosition = ((i % 4) * 100) / 3 + '% ' + Math.floor(i / 4) * 100 + '%'),
    )
  menu.querySelectorAll('.badge').forEach((o, i) => (o.style.backgroundPosition = badge(pick, i)))
  menu.scrollTop = 0
  hdStatus()
}
function abilityInfo(s) {
  actions = []
  modal(
    s.name,
    '<p><i class=badge></i>' +
      effectsText[s.effect] +
      '</p><p>Power ' +
      s.value +
      ' · Range ' +
      s.range +
      ' · Radius ' +
      s.radius +
      ' · Cooldown ' +
      s.cooldown +
      's' +
      (s.duration ? ' · Duration ' + s.duration + 's' : '') +
      '</p>' +
      button('Back', home),
  )
  menu.querySelector('.badge').style.backgroundPosition = badge(
    pick,
    heroes[pick].abilities.indexOf(s),
  )
}
function partyMenu() {
  actions = []
  modal(
    'Party',
    '<p>Use the same 6–12 character code to queue together. Private matches accept up to four players. A duo joins the same team.</p><input id=code maxlength=12 placeholder="Party code"><section>' +
      button('Back', home) +
      button('Set code', () => {
        party = $('code')
          .value.trim()
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '')
        home()
      }) +
      '</section>',
  )
  $('code').value = party
}
function profile() {
  actions = []
  let results = account?.history || historyList
  const wins = results.filter((r) => r.result.toLowerCase() === 'victory').length
  const played = new Set(results.map((r) => r.hero)).size
  let mastery = account?.mastery?.find((m) => m.hero === heroes[pick].id)?.xp || 0
  modal(
    'Pilot profile',
    (account
      ? '<p>' +
        escapeText(account.name) +
        ' · ' +
        account.xp +
        ' Nexus XP · Lv ' +
        (1 + Math.floor(account.xp / 500)) +
        (account.sp != null ? ' · ' + account.sp + ' SP' : '') +
        '</p>'
      : portalIdentity ? '<p>Signed in as '+escapeText(portalIdentity.displayName||'Pilot')+'. Multiplayer is unavailable. Solo matches stay on this device.</p>'+button('Retry connection',async()=>{await refresh();profile()})
      : '<p>Guest · Local match history</p><a href="https://onda.sheethole.net/api/auth/google?return=nexus">SheeTy ID sign in ↗</a>') +
      '<div class=summary><b>' +
      results.length +
      '<small>Recent games</small></b><b>' +
      wins +
      '<small>Wins</small></b><b>' +
      played +
      '<small>Heroes used</small></b></div>' +
      '<section class=pilot><div><em>' +
      heroes[pick].name +
      '</em><p>' +
      (account ? mastery + ' mastery XP' : 'Sign in for pilot mastery') +
      '</p></div><strong>' +
      (mastery >= 500 ? 'Prismatic' : 'Outpost') +
      '</strong></section>' +
      (account
        ? '<meter aria-label="Prismatic progress" max="500" value="' +
          Math.min(500, mastery) +
          '"></meter>'
        : '') +
      (results.length
        ? '<h3>Recent matches</h3>'
        : '<p>Your match history will appear here after your first game.</p>') +
      results
        .slice(0, 6)
        .map(
          (r) =>
            '<section class=recent>' +
            escapeText(heroes.find((h) => h.id === r.hero)?.name || r.hero) +
            ' <strong>' +
            escapeText(r.result) +
            '</strong> ' +
            clock(r.duration) +
            '</section>',
        )
        .join('') +
      '<section>' +
      button('Back', home) +
      button('Leaderboard', leaders) +
      '</section>',
  )
}
function guide() {
  actions = []
  modal(
    'Command guide',
    '<p>Destroy both enemy towers to open the core barrier. Escort your drones and occupy the center alone for seven seconds to call a siege drone. Clear the gold camps for reinforcements. Return behind your core to heal. Online matches end in a draw after 18 minutes if both cores survive. Draws award no XP.</p><p>Click terrain to travel, or click an opponent to pursue. Basic attacks fire automatically. Aim with the cursor and press Q W E R. Choose talents with 1 or 2. B recalls, T opens orders, Tab shows stats and Space recenters. Scroll to zoom. WASD mode uses J K L U.</p><p>Touch the stick to move and drag skills to aim. Rotate for a wider view. Auto graphics adapts to frame rate. With a controller, move and aim using both sticks, use LB, RB, A and Y for skills by default, RT to acquire and LT to cycle. D-pad up opens orders. Left and right select talents.</p>' +
      button('Back', game ? pauseMenu : home),
  )
}
function settings() {
  actions = []
  const set = (k, v) => {
    config[k] = v
    save('cfg', config)
    if (bus) bus.gain.value = config.master
    resize()
  }
  modal(
    'Settings',
    '<label>Graphics' +
      select(
        ['Auto', 'Low', 'Medium', 'High', 'Ultra'],
        config.adaptive ? 0 : config.quality + 1,
        (i) => {
          stable = slow = 0
          ceiling = handheld ? 2 : 3
          config.adaptive = i === 0
          selectTier(i === 0 ? defaults.quality : i - 1)
          set('quality', config.quality)
        },
      ) +
      '</label>' +
      hdOptions() +
      '<label>Controller skills' +
      select(['LB · RB · A · Y', 'A · Y · LB · RB'], config.layout, (i) => set('layout', i)) +
      '</label>' +
      Object.entries({
        calm: 'Reduced effects',
        access: 'Cyan and orange',
        direct: 'WASD movement',
        perf: 'Performance',
      })
        .map(
          ([k, l]) =>
            '<label>' + l + select(['Off', 'On'], +config[k], (i) => set(k, !!i)) + '</label>',
        )
        .join('') +
      ['master', 'music', 'fx', 'alerts', 'dead']
        .map(
          (k) =>
            '<label>' +
            (k === 'dead' ? 'Stick dead zone' : k) +
            '<input type=range min=0 max="' +
            (k === 'dead' ? 0.45 : 1) +
            '" step=.01 value="' +
            config[k] +
            '" data-index="' +
            (actions.push((e) => set(k, +e.target.value)) - 1) +
            '"></label>',
        )
        .join('') +
      button('Back', game ? pauseMenu : home),
  )
  hdStatus()
}
function start() {
  let options = [1, 2, 3, 4, 5, 6, 7, 0].filter((i) => i !== pick)
  for (let i = 6; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1))
    ;[options[i], options[j]] = [options[j], options[i]]
  }
  game = create([pick, ...options.slice(0, 3)], difficulty, mode === 1)
  me = 0
  roster = ['You', ...game.units.slice(1, 4).map((u) => heroes[u.pick].name + ' AI')]
  launch()
}
function launch() {
  interruptHD()
  stable = slow = 0
  objectiveStatus = ''
  lastPlayerHit = -1
  announcement = 0
  lastStep = 0

  $('space').classList.add('playing')
  paused = false
  pending = {}
  accum = 0
  lastPing = 0
  menu.hidden = true
  hud.hidden = false
  aimSlot = -1
  aimPoint = null
  overview = freeCam = false
  $('ping').hidden = $('score').hidden = true
  axisActive = false
  keys = {}
  stick = [0, 0]
  focusPoint.set(game.units[me].x, 0, 0)
  battlefield()
  skills()
  $('hp').style.setProperty(
    '--portrait',
    ((player().pick % 4) * 100) / 3 + '% ' + Math.floor(player().pick / 4) * 100 + '%',
  )
  last = performance.now()
  say('Break both towers, then destroy the core', 3)
}
function moderation() {
  actions = []
  let buttons = roster
    .map((v, i) =>
      i === me
        ? ''
        : button('Report ' + escapeText(v), () => {
            if (socket?.readyState === 1) socket.send(JSON.stringify({ report: i }))
            pauseMenu()
          }),
    )
    .join('')
  modal(
    'Player controls',
    '<section>' +
      button(muted ? 'Unmute pings' : 'Mute pings', () => {
        muted = !muted
        moderation()
      }) +
      buttons +
      button('Back', pauseMenu) +
      '</section>',
  )
}
function pauseMenu() {
  paused = true
  aimSlot = -1
  keys = {}
  stick = [0, 0]
  pending = { stop: true }
  actions = []
  modal(
    online ? 'Match continues' : 'Paused',
    '<section>' +
      button('Resume', resume, 'primary') +
      button('Controls', guide) +
      button('Settings', settings) +
      (online ? button('Players', moderation) : '') +
      button('Leave match', () => {
        if (online) leave()
        home()
      }) +
      '</section>',
  )
}
function resume() {
  paused = false
  menu.hidden = true
  last = performance.now()
}
function stats() {
  const displayValue = (v) => (Number.isFinite(v) ? Math.round(v).toLocaleString() : '—')
  const rows = game.units
    .slice(0, 4)
    .map((u) => {
      const side = u.team === player().team ? 'ally' : 'rival'
      const kda = u.hidden ? '—' : [u.kills, u.deaths, u.assists].map(displayValue).join('/')
      return (
        '<tr class="' +
        side +
        '"><th scope="row">' +
        escapeText(roster[u.id]) +
        '<small>' +
        heroes[u.pick].name +
        '</small></th><td>' +
        kda +
        '</td><td>' +
        displayValue(u.damage) +
        '</td><td>' +
        displayValue(u.healing) +
        '</td><td>' +
        displayValue(u.captures) +
        '</td></tr>'
      )
    })
    .join('')
  return (
    '<div class=record><table><thead><tr><th>Pilot</th><th>K/D/A</th><th>Damage</th><th>Healing</th><th>Caps</th></tr></thead><tbody>' +
    rows +
    '</tbody></table></div>'
  )
}
function finish() {
  if (game.finished) return
  game.finished = true
  forceFrame = true
  hud.hidden = true
  paused = false
  actions = []
  let u = game.units[me],
    win = game.winner === u.team,
    result = game.draw ? 'Draw' : win ? 'Victory' : 'Defeat'
  if (!game.draw) sound(win ? 'win' : 'loss')
  if (!online) {
    historyList.unshift({ hero: heroes[u.pick].name, result, duration: game.time })
    historyList.length = Math.min(12, historyList.length)
    save('history', historyList)
  }
  modal(
    result,
    '<em>' +
      (game.draw ? 'Time limit reached' : factions[game.winner]) +
      ' · ' +
      clock(game.time) +
      '</em><div class=summary><b>' +
      u.kills +
      ' <small>Eliminations</small></b><b>' +
      u.assists +
      ' <small>Assists</small></b><b>' +
      u.captures +
      ' <small>Captures</small></b></div>' +
      stats() +
      '<p>' +
      (game.draw
        ? 'Time limit · 0 XP'
        : online
          ? 'Account progress appears after verification.'
          : 'Local match · 0 XP') +
      ' · 0 SP</p><section>' +
      button('Hero select', home) +
      button(
        online ? 'Queue again' : 'Replay',
        () => {
          if (online) {
            home()
            queueMatch()
          } else start()
        },
        'primary',
      ) +
      homeLink +
      '</section>',
  )
}
