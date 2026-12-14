let last = performance.now(),
  accum = 0,
  elapsed = 0,
  frameCount = 0,
  simCost = 0,
  keys = {},
  stick = [0, 0],
  padKeys = [],
  announcement = 0,
  manual = false,
  axisActive = false
const player = () => game?.units[me]
function say(text, d = 1.7) {
  $('notice').textContent = text
  announcement = performance.now() + d * 1000
}
// The same legal endpoint drives the targeting preview, offline casts and network messages.
function boundedAim(p, dx, dz) {
  const limit = (pos, delta, half) =>
    delta === 0 ? Infinity : (Math.sign(delta) * (half - 2) - pos) / delta
  const k = clamp(Math.min(limit(p.x, dx, map.width / 2), limit(p.z, dz, map.height / 2)), 0, 1)
  return point(p.x + dx * k, p.z + dz * k)
}
function castKey(i, aim = aimPoint) {
  pending.cast = i
  pending.aim = aim
}
function skills() {
  let h = heroes[player().pick]
  $('skills').innerHTML = [0, 1, 2, 3]
    .map((i) => '<button title="' + h.abilities[i].name + '"></button>')
    .join('')
  Array.from($('skills').children).forEach((b, i) => {
    let start
    b.onpointerdown = (e) => {
      aimSlot = i
      start = [e.clientX, e.clientY]
      b.setPointerCapture(e.pointerId)
    }
    b.onpointermove = (e) => {
      if (!start) return
      let dx = e.clientX - start[0],
        dz = e.clientY - start[1],
        p = player(),
        d = Math.hypot(dx, dz)
      aimPoint = d > 9 ? boundedAim(p, dx / 5, dz / 5) : null
    }
    b.onpointerup = (e) => {
      if (!start) return
      castKey(
        i,
        e.pointerType === 'mouse'
          ? aimPoint
          : Math.hypot(start[0] - e.clientX, start[1] - e.clientY) > 9
            ? aimPoint
            : null,
      )
      aimSlot = -1
      start = null
      aimPoint = null
    }
    b.onpointercancel = () => {
      aimSlot = -1
      start = null
      aimPoint = null
    }
  })
}
function acquire(cycle = false) {
  let p = player(),
    enemies = game.units
      .filter(
        (v) =>
          active(v) && v.team !== p.team && dist(p, v) < 16 && (online || visible(game, p.team, v)),
      )
      .sort((a, b) => dist(a, p) - dist(b, p))
  if (enemies.length)
    pending.target =
      enemies[cycle ? (enemies.findIndex((v) => v.id === p.focus) + 1) % enemies.length : 0].id
}
$('attack').onclick = () => acquire()
$('world').oncontextmenu = (e) => e.preventDefault()
$('world').onpointermove = (e) => {
  if (game && e.pointerType === 'mouse') aimPoint = unproject(e.clientX, e.clientY)
}
$('world').onpointerdown = (e) => {
  if (!game || game.finished || paused) return
  let b = unproject(e.clientX, e.clientY),
    v = game.units.find(
      (a) =>
        active(a) &&
        a.team !== player().team &&
        (online || visible(game, player().team, a)) &&
        Math.hypot(...project(a.x, a.z, 1.2).map((n, i) => n - [e.clientX, e.clientY][i])) < 25,
    )
  if (v) pending.target = v.id
  else pending.dest = b
}
$('world').addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  if (game && !online && !game.finished) pauseMenu()
})
$('world').addEventListener('webglcontextrestored', () => {
  if (game) battlefield()
  else showcase()
  resize()
})
$('world').onwheel = (e) => (zoom = clamp(zoom + Math.sign(e.deltaY) * 3, 17, 53))
$('mini').onclick = (e) => {
  let b = $('mini').getBoundingClientRect()
  focusPoint.set(
    ((e.clientX - b.left) / b.width) * map.width - map.width / 2,
    0,
    ((e.clientY - b.top) / b.height) * map.height - map.height / 2,
  )
  freeCam = true
}
$('mini').ondblclick = () => (freeCam = false)
$('recall').onclick = () => (pending.recall = true)
$('pause').onclick = pauseMenu
$('board').onclick = () => {
  $('score').hidden = !$('score').hidden
}
$('pingBtn').onclick = () => {
  $('ping').hidden = !$('ping').hidden
}
$('ping').innerHTML = orders.map((s) => '<button>' + s + '</button>').join('')
Array.from($('ping').children).forEach(
  (b, n) =>
    (b.onclick = () => {
      pending.order = n
      say(orders[n])
      $('ping').hidden = true
    }),
)
$('joy').onpointerdown = (e) => {
  $('joy').setPointerCapture(e.pointerId)
  $('joy').onpointermove(e)
}
$('joy').onpointermove = (e) => {
  let b = $('joy')
  if (!b.hasPointerCapture(e.pointerId)) return
  let r = b.getBoundingClientRect(),
    x = e.clientX - r.left - 59,
    y = e.clientY - r.top - 59,
    d = Math.max(40, Math.hypot(x, y))
  stick = [x / d, y / d]
  b.firstChild.style.transform = 'translate(' + stick[0] * 36 + 'px,' + stick[1] * 36 + 'px)'
}
$('joy').onlostpointercapture = () => {
  stick = [0, 0]
  $('joy').firstChild.style.transform = ''
}
window.onkeydown = (e) => {
  unlock()
  if (!game || game.finished || e.repeat) return
  if (e.code === 'Escape') {
    paused ? resume() : pauseMenu()
    return
  }
  if (paused) return
  keys[e.code] = 1
  let i = (
    config.direct ? ['KeyJ', 'KeyK', 'KeyL', 'KeyU'] : ['KeyQ', 'KeyW', 'KeyE', 'KeyR']
  ).indexOf(e.code)
  if (i >= 0) castKey(i)
  if (e.code === 'Digit1' || e.code === 'Digit2') pending.talent = +e.key - 1
  if (e.code === 'Space') {
    freeCam = overview = false
    e.preventDefault()
  }
  if (e.code === 'KeyB') pending.recall = true
  if (e.code === 'KeyT') $('pingBtn').click()
  if (e.code === 'KeyM') overview = !overview
  if (e.code === 'Tab') {
    e.preventDefault()
    $('board').click()
  }
}
window.onkeyup = (e) => delete keys[e.code]
window.onblur = () => {
  keys = {}
  stick = [0, 0]
  if (game && !game.finished && !online && !paused) pauseMenu()
}
function controls() {
  let pad = Array.from(navigator.getGamepads?.() || []).find(Boolean)
  let b = pad?.buttons.map((v) => v.pressed) || [],
    prev = padKeys
  padKeys = b
  const edge = (i) => b[i] && !prev[i]
  if (!offer.hidden && pad) {
    if (edge(0)) offer.querySelector('button')?.click()
    if (edge(1)) leave()
    if (edge(0) || edge(1)) return
  }
  if (!menu.hidden) {
    if (!pad) return
    let a = [...menu.querySelectorAll('button,a,select,input')],
      j = a.indexOf(document.activeElement),
      el = a[j],
      dir = edge(12) ? -1 : edge(13) ? 1 : 0,
      dx = edge(14) ? -1 : edge(15) ? 1 : 0
    if (dx && el?.type === 'range') dir = 0
    if (dx && el?.tagName === 'SELECT') {
      el.selectedIndex = clamp(el.selectedIndex + dx, 0, el.options.length - 1)
      el.dispatchEvent(new Event('change', { bubbles: true }))
    } else if (dir || (dx && el?.type !== 'range') || j < 0)
      a[j < 0 ? 0 : (j + dir + dx + a.length) % a.length]?.focus()
    if (edge(0)) el?.click()
    if (dx && el?.type === 'range') {
      el.value = +el.value + dx * 0.05
      el.dispatchEvent(new Event('change', { bubbles: true }))
    }
    if (edge(9) && paused) resume()
    return
  }
  let p = player(),
    axis = (i) => (Math.abs(pad?.axes[i]) > config.dead ? pad.axes[i] : 0)
  if (axis(2) || axis(3)) aimPoint = boundedAim(p, axis(2) * 12, axis(3) * 12)
  ;(config.layout ? [0, 3, 4, 5] : [4, 5, 0, 3]).forEach((k, i) => {
    if (edge(k) && $('ping').hidden) castKey(i)
  })
  if (edge(7) || edge(6)) acquire(edge(6))
  if (edge(8)) $('board').click()
  if (edge(2)) pending.recall = true
  if (edge(10)) {
    freeCam = false
    overview = !overview
  }
  if (edge(9)) pauseMenu()
  if (edge(12)) $('pingBtn').click()
  if (!$('ping').hidden) {
    if (edge(13))
      $('ping').children[
        (Array.from($('ping').children).indexOf(document.activeElement) + 1) % 6
      ].focus()
    if (edge(0) && document.activeElement.parentNode === $('ping')) document.activeElement.click()
  }
  if (edge(14) || edge(15)) pending.talent = edge(15) ? 1 : 0
  let down = (k) => keys[k] || 0
  let x = stick[0] + axis(0) + down('ArrowRight') - down('ArrowLeft'),
    z = stick[1] + axis(1) + down('ArrowDown') - down('ArrowUp')
  if (config.direct) {
    x += down('KeyD') - down('KeyA')
    z += down('KeyS') - down('KeyW')
  }
  let d = Math.max(1, Math.hypot(x, z))
  if (x || z) {
    pending.dx = x / d
    pending.dz = z / d
    axisActive = true
  } else if (axisActive) {
    pending.dx = pending.dz = 0
    pending.stop = true
    axisActive = false
  }
}
function instruments() {
  let p = player(),
    a = game.units[me ^ 1],
    r = game.reactor,
    L = level(game, p.team)
  let core = game.units.find((v) => v.kind === 'core' && v.team !== p.team)
  let status =
    r.at > game.time
      ? (r.at - game.time <= 10
          ? 'Reactor opening in '
          : r.owner < 0
            ? 'Reactor in '
            : factions[r.owner] + ' siege · Next ') +
        Math.ceil(r.at - game.time) +
        's'
      : r.contested
        ? 'Contested'
        : (r.value < 0 ? 'Pact' : r.value > 0 ? 'Throne' : 'Capture') +
          ' · ' +
          Math.round((Math.abs(r.value) * 100) / 7) +
          '%'
  const update = (id, html) => {
    const node = $(id)
    if (node.dataset.html !== html) {
      node.innerHTML = html
      node.dataset.html = html
    }
  }
  update(
    'strip',
    '<strong>LV ' +
      L +
      '</strong>　<b>' +
      clock(game.time) +
      '</b>　Core ' +
      Math.ceil((core.hp * 100) / core.max) +
      '%<div>' +
      (online && game.time >= 1020 ? 'Draw in ' + clock(Math.ceil(1080 - game.time)) + ' · ' : '') +
      status +
      '</div>',
  )
  update(
    'hp',
    '<strong>' +
      Math.ceil(p.hp) +
      ' HP</strong>　+' +
      Math.ceil(p.shield) +
      ' SH<meter max="' +
      p.max +
      '" value="' +
      p.hp +
      '"></meter> Ally ' +
      Math.ceil((a.hp * 100) / a.max) +
      '% · ' +
      game.xp[p.team] +
      ' XP',
  )
  let tier = p.choices.length,
    available = L >= 2 * tier + 2
  let label = available
    ? tier === 2
      ? heroes[p.pick].abilities.slice(3).map((s) => s.name)
      : talents[tier]
    : []
  if ($('talents').dataset.tier !== label.join()) {
    $('talents').dataset.tier = label.join()
    $('talents').innerHTML = label
      .map((s, i) => '<button>' + (i + 1) + ' ' + s + '</button>')
      .join('')
    Array.from($('talents').children).forEach((b, i) => (b.onclick = () => (pending.talent = i)))
  }
  Array.from($('skills').children).forEach((b, i) => {
    let pad = padKeys.length > 0
    let cd = Math.ceil(p.cd[i] - game.time),
      k =
        i === 3 && tier < 3
          ? 'Lv 6'
          : cd > 0
            ? cd
            : pad
              ? (config.layout ? ['A', 'Y', 'LB', 'RB'] : ['LB', 'RB', 'A', 'Y'])[i]
              : (config.direct ? 'JKLU' : 'QWER')[i]
    let s = heroes[p.pick].abilities[i === 3 ? 3 + (p.choices[2] || 0) : i]
    const state = k + '/' + s.name
    if (b.dataset.state === state) return
    b.dataset.state = state
    b.title = s.name
    b.style.backgroundPosition = badge(p.pick, i === 3 ? 3 + (p.choices[2] || 0) : i)
    b.innerHTML =
      '<span>' + k + '</span>' + '<small>' + s.name.split(' ')[0].slice(0, 7) + '</small>'
    b.style.opacity = cd > 0 ? 0.56 : 1
  })
  if (!$('score').hidden) $('score').innerHTML = stats()
  if (announcement < performance.now())
    $('notice').textContent = !active(p)
      ? 'Respawn ' + Math.ceil(p.back - game.time)
      : p.recall
        ? 'Recalling…'
        : freeCam
          ? 'Double tap map to recenter'
          : ''
  let m = $('mini').getContext('2d')
  m.clearRect(0, 0, 480, 256)
  m.fillStyle = '#24355b'
  m.fillRect(0, 110, 480, 36)
  m.strokeStyle = '#eab45e'
  for (let [x, z] of map.camps) {
    m.beginPath()
    m.arc(240 + x * 4, 128 + z * 4, 11, 0, 7)
    m.stroke()
  }
  m.strokeStyle = '#cbf7ff88'
  if (!overview)
    m.strokeRect(
      240 + 4 * (focusPoint.x + camera.left),
      128 + 4 * (focusPoint.z - camera.top * 1.24),
      camera.right * 8,
      camera.top * 9.92,
    )
  m.fillStyle = '#455477'
  for (let [x, z] of map.walls) m.fillRect(240 + x * 4 - 24, 128 + z * 4 - 10, 48, 20)
  m.strokeStyle = '#ffd354'
  m.beginPath()
  m.arc(240, 128, 20, 0, 7)
  m.stroke()
  for (let u of game.units)
    if (active(u) && (online || visible(game, p.team, u))) {
      m.fillStyle = u.id === me ? 'white' : teamColor(u.team)
      m.beginPath()
      m.arc(240 + 4 * u.x, 128 + 4 * u.z, u.kind === 'hero' ? 6 : moving(u) ? 2 : 5, 0, 7)
      m.fill()
    }
}
let uiTime = 0,
  objectiveStatus = '',
  lastPlayerHit = -1,
  lastStep = 0
function feedback() {
  let p = player(),
    r = game.reactor
  if (p.walk && game.time > lastStep) {
    lastStep = game.time + 0.33
    beep(106, 45, 0.075, config.fx * 0.07)
  }
  let now = game.time >= r.at ? 'active' : r.at - game.time < 10 ? 'soon' : 'sleep'
  if (objectiveStatus !== now && now !== 'sleep') {
    say(now === 'active' ? 'Reactor online' : 'Reactor opens in 10 seconds')
    sound('ready')
  }
  objectiveStatus = now
  if (p.hit && p.hit !== lastPlayerHit) {
    lastPlayerHit = p.hit
    if (!config.calm)
      $('bars').animate([{ boxShadow: 'inset 0 0 48px #ff355978' }, { boxShadow: 'none' }], 240)
  }
}
let forceFrame = true
function animate(now) {
  requestAnimationFrame(animate)
  let actual = (now - last) / 1000,
    delta = Math.min(0.5, actual)
  last = now
  controls()
  if (game && !game.finished && (!paused || online)) {
    let begin = performance.now()
    accum += delta
    while (accum >= dt) {
      if (online) sendInput(pending)
      else tick(game, [pending])
      pending = { dx: pending.dx || 0, dz: pending.dz || 0 }
      accum -= dt
    }
    simCost = performance.now() - begin
    if (game.winner >= 0) finish()
    else if (now > uiTime) {
      feedback()
      instruments()
      uiTime = now + 90
    }
  }
  // Continue to poll controls while a static offline pause or result overlay is open.
  if (game && ((paused && !online) || game.finished) && !forceFrame) return
  forceFrame = false
  render(now * 0.001, delta)
  frameCount++
  elapsed += actual
  if (elapsed >= 1) {
    let fps = frameCount / elapsed
    if (game && fps < 30 && resolution > 0.59) {
      resolution = Math.max(0.55, resolution - 0.1)
      resize()
    }
    if (fps > 56 && resolution < 0.98) {
      resolution = Math.min(1, resolution + 0.05)
      resize()
    }
    let r = renderer.info.render
    $('perf').textContent = config.perf
      ? Math.round(fps) +
        ' fps · ' +
        (1000 / fps).toFixed(1) +
        ' ms · ' +
        (game?.units.length || 1) +
        ' units · ' +
        r.calls +
        ' calls · ' +
        r.triangles +
        ' tris · ' +
        latency +
        ' ms net · ' +
        simCost.toFixed(2) +
        ' ms sim'
      : ''
    elapsed = frameCount = 0
  }
}
window.onresize = resize
resize()
home()
refresh()
requestAnimationFrame(animate)
