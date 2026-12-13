const menu = $('menu'),
  hud = $('hud'),
  modes = ['Solo AI', 'Practice', 'Cooperative AI', 'Casual online', 'Private match']
const escapeText = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
const homeLink = '<a href="https://www.sheethole.net/#universe">Universe ↗</a>'
let actions = [],
  portraits = [],
  party = '',
  modeText = '',
  details = false
function button(name, fn, cls = '') {
  return '<button class="' + cls + '" data-index="' + (actions.push(fn) - 1) + '">' + name + '</button>'
}
function select(options, value, fn) {
  return (
    '<select data-index="' +
    (actions.push((e) => fn(+e.target.value)) - 1) +
    '">' +
    options
      .map(
        (s, i) => '<option value="' + i + '" ' + (value === i ? 'selected' : '') + '>' + s + '</option>',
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
function portraitsForRoster() {
  renderer.setPixelRatio(1)
  renderer.setSize(100, 100, false)
  camera.position.set(1, 2.6, 5)
  camera.lookAt(0, 1.97, 0)
  camera.left = -1.22
  camera.right = 1.22
  camera.top = 1.22
  camera.bottom = -1.22
  camera.updateProjectionMatrix()
  for (let i = 0; i < 8; i++) {
    let m = body(scene, i, 0)
    renderer.render(scene, camera)
    portraits.push(renderer.domElement.toDataURL())
    scene.remove(m)
  }
  resize()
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
    button(account ? escapeText(account.name) : 'Profile', profile) +
    button('Settings', settings) +
    homeLink +
    '</nav></header><div class=intro><em>' +
    h.role +
    '　/　' +
    h.hp +
    ' HP　+' +
    h.shield +
    '</em><h1>' +
    h.name +
    '</h1><p>' +
    h.passive +
    '</p><div class=roster>' +
    heroes
      .map((v, i) =>
        button(
          '<img alt="" src="' + portraits[i] + '">' + v.name.split(' ')[0],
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
      mode < 2 ? 'Enter outpost　↗' : 'Find match　↗',
      () => (mode < 2 ? start() : queueMatch()),
      'primary',
    ) +
    '<small>Quantum Outpost　·　2v2</small></div><div class=kit><em>Hero abilities</em>' +
    h.abilities
      .map((s, i) =>
        button(
          '<strong>' +
            ['Q', 'W', 'E', 'R¹', 'R²'][i] +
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
    button('Rotate hero　↻', () => (turn += 1.15)) +
    '</div><div class=info><small>2186　/　Orbital research station</small></div>'
  menu
    .querySelectorAll('.roster button')
    .forEach((b, i) => b.style.setProperty('--hero', heroes[i].color))
  menu.scrollTop = 0
}
function abilityInfo(s) {
  actions = []
  modal(
    s.name,
    '<p>' +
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
      : '<p>Guest · Local match history</p><a href="https://onda.sheethole.net/api/auth/google?return=universe">SheeTy ID sign in ↗</a>') +
      '<p>' +
      heroes[pick].name +
      ' mastery · ' +
      mastery +
      ' XP · ' +
      (mastery >= 500 ? 'Prismatic' : 'Outpost') +
      '</p><p>Recent matches</p>' +
      results
        .slice(0, 6)
        .map(
          (r) =>
            '<section>' +
            escapeText(r.hero) +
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
    '<p>Destroy both enemy towers to open the core barrier. Escort your drones and occupy the center alone for seven seconds to call a siege drone. Clear the gold camps for reinforcements. Return behind your core to heal.</p><p>Click terrain to travel, or click an opponent to pursue. Basic attacks fire automatically. Aim with the cursor and press Q W E R. Choose talents with 1 or 2. B recalls, T opens orders, Tab shows stats and Space recenters. Scroll to zoom. WASD mode uses J K L U.</p><p>Touch the stick to move and drag skills to aim. Use landscape for combat. With a controller, move and aim using both sticks, use LB, RB, A and Y for skills, RT to acquire and LT to cycle. D-pad up opens orders. Left and right select talents.</p>' +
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
      select(['Low', 'Medium', 'High', 'Ultra'], config.quality, (i) => set('quality', i)) +
      '</label>' +
      Object.entries({
        calm: 'Reduced effects',
        access: 'Cyan and orange',
        direct: 'WASD movement',
        perf: 'Performance',
      })
        .map(
          ([k, l]) => '<label>' + l + select(['Off', 'On'], +config[k], (i) => set(k, !!i)) + '</label>',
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
  aimPoint = null
  overview = freeCam = false
  $('ping').hidden = $('score').hidden = true
  focusPoint.set(game.units[me].x, 0, 0)
  battlefield()
  skills()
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
  return (
    '<small>Eliminations / deaths / assists　·　Damage　·　Healing　·　Captures</small>' +
    game.units
      .filter((u) => u.kind === 'hero')
      .map(
        (u) =>
          '<section><strong>' +
          escapeText(roster[u.id]) +
          '</strong> ' +
          [u.kills, u.deaths, u.assists].join('/') +
          '　' +
          Math.round(u.damage) +
          '　' +
          Math.round(u.healing) +
          '　' +
          u.captures +
          '</section>',
      )
      .join('')
  )
}
function finish() {
  if (game.finished) return
  game.finished = true
  hud.hidden = true
  paused = false
  actions = []
  let u = game.units[me],
    win = game.winner === u.team,
    result = win ? 'Victory' : 'Defeat'
  sound(win ? 'win' : 'loss')
  if (!online) {
    historyList.unshift({ hero: heroes[u.pick].name, result, duration: game.time })
    historyList.length = Math.min(12, historyList.length)
    save('history', historyList)
  }
  modal(
    result,
    '<em>' +
      factions[game.winner] +
      ' · ' +
      clock(game.time) +
      '</em><p>' +
      stats() +
      '</p><p>' +
      (online ? 'Account progress appears after verification.' : 'Local match · 0 XP') +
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
