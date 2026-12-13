const T = THREE,
  $ = (id) => document.getElementById(id),
  vec = (...p) => new T.Vector3(...p)
const renderer = new T.WebGLRenderer({
  canvas: $('world'),
  antialias: config.quality >= 2,
  alpha: true,
  powerPreference: 'high-performance',
})
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-10, 10, 10, -10, 0.1, 300)
const ray = new T.Raycaster(),
  ground = new T.Plane(vec(0, 1, 0), 0)
const blue = '#36ebff',
  red = '#ff426d',
  ivory = '#d7e7fa',
  iron = '#304262',
  black = '#0a1123'
const teamColor = (t) => (t === 2 ? '#ffbc52' : t ? (config.access ? '#ff972b' : red) : blue)
const light = new T.DirectionalLight(0xffeddc, 3.1),
  edge = new T.DirectionalLight(0x69abff, 4)
light.position.set(5, 10, 6)
edge.position.set(-3, 4, -6)
scene.add(light, edge, new T.HemisphereLight(0xd0deff, 0x584d92, 1.65))
const cube = new T.BoxGeometry(),
  ball = new T.SphereGeometry(1, config.quality < 2 ? 9 : 16, config.quality < 2 ? 6 : 10),
  gem = new T.OctahedronGeometry(),
  tube = new T.CylinderGeometry(1, 1, 1, 12),
  plate = new T.CylinderGeometry(0.76, 1, 1, 8),
  loopGeo = new T.TorusGeometry(1, 0.028, 4, config.quality < 2 ? 24 : 48)
const materials = new Map()
function material(c, glow) {
  let key = c + ':' + glow
  if (!materials.has(key))
    materials.set(
      key,
      glow
        ? new T.MeshBasicMaterial({ color: c })
        : config.quality < 2
          ? new T.MeshLambertMaterial({ color: c, flatShading: true })
          : new T.MeshStandardMaterial({
              color: c,
              metalness: 0.42,
              roughness: 0.36,
              flatShading: true,
            }),
    )
  return materials.get(key)
}
function group(parent, x = 0, y = 0, z = 0) {
  let o = new T.Group()
  o.position.set(x, y, z)
  parent.add(o)
  return o
}
function part(parent, shape, c, x, y, z, w, h, d, glow = false) {
  let m = new T.Mesh(shape, material(c, glow))
  m.scale.set(w, h, d)
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
function ring(parent, c, x, y, z, r) {
  let o = part(parent, loopGeo, c, x, y, z, r, r, r, true)
  o.rotation.x = Math.PI / 2
  return o
}
function lamp(parent, c, x, y, z, w, h, d) {
  return part(parent, cube, c, x, y, z, w, h, d, true)
}
function body(parent, index, team) {
  const hero = heroes[index],
    paint =
      display === null && !game && account?.mastery?.some((m) => m.hero === hero.id && m.xp >= 500)
        ? '#efd4ff'
        : hero.color,
    accent = teamColor(team),
    heavy = [0, 5].includes(index),
    mage = [2, 7].includes(index)
  let root = group(parent),
    chest = group(root, 0, 1.5),
    arms = [],
    legs = [],
    orbit = group(chest, 0, 0.3)
  let w = heavy ? 0.69 : 0.46
  part(chest, plate, black, 0, 0, 0, w, 0.95, 0.39).rotation.z = Math.PI
  part(chest, plate, paint, 0, 0.19, 0.035, w * 1.1, 0.52, 0.44).rotation.z = Math.PI
  part(chest, gem, ivory, 0, 0.22, 0.39, w * 0.88, 0.32, 0.14)
  part(chest, gem, accent, 0, 0.24, 0.51, 0.15, 0.18, 0.08, true)
  part(chest, tube, iron, 0, -0.47, 0, 0.36, 0.24, 0.31)
  let head = group(chest, 0, 0.78, 0.08)
  part(head, ball, heavy ? ivory : paint, 0, 0, 0, 0.355, 0.409, 0.36)
  part(head, ball, black, 0, -0.03, 0.12, 0.334, 0.316, 0.29)
  lamp(head, accent, 0, 0.005, 0.41, 0.47, 0.063, 0.048)
  part(head, plate, iron, 0, -0.222, 0.287, 0.21, 0.147, 0.12)
  for (let s of [-1, 1]) {
    part(head, cube, ivory, s * 0.31, -0.04, 0.1, 0.105, 0.35, 0.21).rotation.z = s * 0.14
    let arm = group(chest, s * (w + 0.116), 0.25, 0)
    arms.push(arm)
    part(arm, tube, black, 0, -0.39, 0, 0.155, 0.68, 0.17)
    part(
      arm,
      plate,
      index === 5 ? paint : ivory,
      0,
      -0.06,
      0,
      heavy ? 0.41 : 0.252,
      heavy ? 0.48 : 0.31,
      0.32,
    ).rotation.z = -s * 0.37
    part(arm, plate, paint, s * 0.035, -0.61, 0.118, 0.206, 0.46, 0.214).rotation.x = -0.49
    part(arm, ball, black, s * 0.04, -0.86, 0.25, 0.158, 0.194, 0.18)
    lamp(arm, accent, s * 0.04, -0.57, 0.328, 0.17, 0.046, 0.055)
    let leg = group(root, s * 0.236, 1.03, 0)
    legs.push(leg)
    part(leg, tube, black, 0, -0.38, 0, 0.162, 0.75, 0.168)
    part(leg, plate, iron, 0, -0.234, 0, 0.208, 0.41, 0.214)
    part(leg, plate, heavy ? ivory : paint, 0, -0.699, 0.04, 0.203, 0.47, 0.235)
    part(leg, gem, ivory, 0, -0.5, 0.209, 0.175, 0.196, 0.091)
    part(leg, cube, black, 0, -0.92, 0.082, 0.39, 0.22, 0.545)
    lamp(leg, accent, 0, -0.89, 0.358, 0.235, 0.04, 0.016)
    if (index === 0 || index === 5) {
      part(chest, plate, iron, s * 0.55, 0.53, -0.22, 0.255, 0.39, 0.256)
      lamp(chest, paint, s * 0.56, 0.74, -0.21, 0.23, 0.045, 0.22)
    }
    if (index === 3 || index === 7 || index === 1) {
      let wing = group(chest, s * 0.37, 0.32, -0.33)
      wing.rotation.z = -s * (index === 3 ? 0.83 : 0.33)
      part(wing, gem, index === 3 ? ivory : paint, 0, 0.2, 0, 0.21, index === 1 ? 0.67 : 1.04, 0.145)
      lamp(wing, accent, 0, 0.58, 0.084, 0.043, 0.6, 0.055)
    }
    if (index === 4) {
      part(arm, gem, paint, 0, -0.97, 0.89, 0.103, 0.14, 0.94, true)
      part(head, gem, paint, s * 0.23, 0.34, 0, 0.074, 0.36, 0.09).rotation.z = -s * 0.42
    }
    if (mage) {
      part(chest, gem, paint, s * 0.35, -0.75, -0.22, 0.312, 0.895, 0.265)
      part(orbit, gem, index === 2 ? blue : paint, s * 1.14, 0.18, 0, 0.142, 0.32, 0.16, true)
    }
  }
  if (mage || index === 3) {
    let halo = ring(chest, index === 2 ? paint : accent, 0, 0.77, -0.42, index === 3 ? 0.57 : 0.93)
    halo.rotation.x = 0
  }
  if (index === 0) {
    let guard = group(arms[0], -0.13, -0.52, 0.49)
    part(guard, plate, iron, 0, 0, 0, 0.68, 0.16, 0.78).rotation.x = 1.57
    ring(guard, accent, 0, 0, 0.12, 0.55).rotation.x = 0
    part(guard, gem, paint, 0, 0, 0.18, 0.33, 0.42, 0.104)
  }
  if ([1, 5, 6].includes(index)) {
    let tool = group(arms[1], 0, -0.64, 0.67)
    part(tool, cube, iron, 0, 0, 0.12, 0.41, 0.38, index === 1 ? 1.55 : 0.82)
    part(tool, tube, paint, 0, 0, 0.57, 0.185, 0.81, 0.185).rotation.x = 1.57
    lamp(tool, accent, 0, 0, 1, 0.234, 0.2, 0.06)
    if (index === 6)
      for (let s of [-1, 1])
        part(chest, cube, paint, s * 0.394, 0.79, -0.4, 0.16, 0.84, 0.14).rotation.z = s * 0.2
  }
  root.rig = { chest, arms, legs, orbit, head }
  return root
}
function pose(root, t, walk, attack, cast, stun) {
  let { chest, arms, legs, orbit, head } = root.rig
  let stride = walk ? Math.sin(t * 11) * 0.57 : 0
  chest.position.y = 1.5 + 0.036 * Math.sin(t * 3) + Math.abs(stride) * 0.11
  chest.rotation.x = stun ? 0.38 : walk ? 0.12 : 0
  head.rotation.y = 0.14 * Math.sin(t * 1.4)
  orbit.rotation.y = t * 1.6
  legs.forEach((leg, i) => {
    leg.rotation.x = i ? stride : -stride
    arms[i].rotation.x = cast ? -1.76 : attack && i ? -1.27 : (i ? -stride : stride) - 0.18
  })
}
function machine(parent, u) {
  let m = group(parent),
    c = teamColor(u.team),
    tower = u.kind === 'tower',
    core = u.kind === 'core'
  if (core || tower) {
    let r = core ? 2.35 : 1.38
    for (let i = 0; i < 4; i++)
      part(
        m,
        plate,
        i === 2 ? c : iron,
        0,
        0.18 + i * 0.32,
        0,
        r - i * 0.14,
        0.38,
        r - i * 0.14,
        i === 2,
      )
    if (core) {
      part(m, gem, c, 0, 3, 0, 1.04, 1.93, 1.04, true)
      for (let i = 0; i < 3; i++) {
        let a = ring(m, c, 0, 3, 0, 1.61)
        a.rotation.set(0.6, i * 2, 0)
      }
    } else {
      part(m, tube, black, 0, 1.78, 0, 0.57, 1.6, 0.57)
      part(m, plate, ivory, 0, 2.53, 0, 0.96, 0.8, 0.91)
      for (let s of [-1, 1]) lamp(m, c, s * 0.38, 2.58, 0.76, 0.25, 0.26, 1.22)
    }
  } else {
    part(m, plate, iron, 0, 0.72, 0, 0.59, 0.49, 0.62)
    part(m, ball, c, 0, 0.89, 0.21, 0.33, 0.29, 0.42, true)
    for (let s of [-1, 1]) {
      part(m, plate, ivory, s * 0.58, 0.68, 0.01, 0.22, 0.38, 0.42)
      lamp(m, c, s * 0.58, 0.48, 0.01, 0.22, 0.14, 0.26)
    }
    if (u.kind !== 'drone') {
      ring(m, c, 0, 1, 0, 0.87)
      m.scale.setScalar(u.kind === 'siege' ? 2.15 : 1.45)
    }
  }
  return m
}
// Static panels sharing a material and shape use a single draw call.
function batch(parent) {
  parent.updateMatrixWorld()
  let groups = new Map()
  for (let child of parent.children) {
    if (!child.isMesh) continue
    let key = child.geometry.uuid + child.material.uuid
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(child)
  }
  for (let list of groups.values()) {
    if (list.length < 2) continue
    let o = new T.InstancedMesh(list[0].geometry, list[0].material, list.length)
    list.forEach((m, i) => {
      o.setMatrixAt(i, m.matrix)
      parent.remove(m)
    })
    parent.add(o)
  }
}
let fxPool = [],
  used = 0
function useEffect(geometry, c, x, y, z, w, h, d) {
  let m = fxPool[used]
  if (!m) {
    m = new T.Mesh(geometry, material(c, true))
    fxPool.push(m)
  }
  m.geometry = geometry
  m.material = material(c, true)
  m.position.set(x, y, z)
  m.rotation.set(0, 0, 0)
  m.scale.set(w, h, d)
  stage.add(m)
  used++
  return m
}
function pulse(c, x, y, z, r) {
  let m = useEffect(loopGeo, c, x, y, z, r, r, r)
  m.rotation.x = Math.PI / 2
  return m
}
const shadowMat = new T.MeshBasicMaterial({
  color: 0x020611,
  transparent: true,
  opacity: 0.44,
  depthWrite: false,
})
const shieldMat = new T.MeshBasicMaterial({
  color: 0x64e8ff,
  transparent: true,
  opacity: 0.12,
  depthWrite: false,
  wireframe: true,
})
const circle = new T.CircleGeometry(1, 18)
let stage,
  display,
  actors = new Map(),
  effects = [],
  seen = new Set(),
  focusPoint = vec(),
  zoom = 28,
  overview = false,
  freeCam = false
function clearStage() {
  if (stage) {
    stage.traverse((m) => {
      if (m.isInstancedMesh) m.dispose()
    })
    scene.remove(stage)
  }
  stage = group(scene)
  actors.clear()
  effects = []
  seen.clear()
  display = null
}
function showcase() {
  clearStage()
  display = body(stage, pick, 0)
  for (let j = 0; j < 3; j++) {
    part(stage, plate, iron, 0, -0.38 - j * 0.3, 0, 2.76 + j * 0.4, 0.56, 2.76 + j * 0.4)
    ring(stage, j === 1 ? '#6259ff' : blue, 0, -0.01 - j * 0.3, 0, 2.4 + j * 0.46)
  }
  for (let i = 0; i < 60; i++) {
    let a = (i * Math.PI) / 30
    let o = lamp(
      stage,
      i % 5 ? iron : blue,
      2.06 * Math.sin(a),
      -0.03,
      2.06 * Math.cos(a),
      0.04,
      0.05,
      0.19,
    )
    o.rotation.y = a
  }
  for (let i = 0; i < 4; i++) {
    let o = ring(stage, i === 1 ? blue : iron, 0, 1.7, -3 - i, 3.4 + i * 0.41)
    o.rotation.x = 0
  }
  batch(stage)
}
function battlefield() {
  clearStage()
  const floor = group(stage)
  for (let i = -10; i <= 10; i++)
    for (let j = -5; j <= 5; j++) {
      let x = 4 * i,
        z = 4 * j
      part(
        floor,
        cube,
        Math.abs(j) <= 1 ? '#354461' : (i + j) % 2 ? '#253552' : '#22314c',
        x,
        -0.49,
        z,
        3.95,
        0.94,
        3.95,
      )
      if (Math.abs(j) === 1) {
        for (let s of [-1, 1]) lamp(floor, '#5a778f', x + s * 1.48, 0.015, z, 0.06, 0.035, 2.4)
        for (let k = 0; k < 4; k++)
          lamp(floor, '#112338', x - 0.7 + k * 0.45, 0.012, z, 0.27, 0.02, 1.63)
      }
      if (!j || Math.abs(j) === 4)
        lamp(floor, i < 0 ? '#2894b9' : '#ba4468', x, 0.002, z + 1.7, 2.8, 0.02, 0.062)
      if (Math.abs(j) === 5) part(floor, plate, iron, x, -1, z + Math.sign(j) * 2.6, 2, 2.3, 1.25)
    }
  for (let [x, z] of map.walls) {
    part(floor, cube, black, x, 0.83, z, 12, 1.7, 5)
    for (let j = -2; j <= 2; j++) {
      part(floor, plate, iron, x + j * 2.38, 1.81, z, 1.35, 0.84, 2.55)
      lamp(floor, '#78a9db', x + j * 2.38, 2.26, z, 1.85, 0.04, 0.15)
    }
  }
  for (let s of [-1, 1]) {
    let c = teamColor(s < 0 ? 0 : 1)
    for (let j of [-1, 1]) {
      for (let i = 0; i < 8; i++)
        part(floor, cube, iron, s * 9.6, i * 0.07, 15 * j + i * 0.25, 1.28, 0.18, 0.13)
      lamp(floor, c, s * 37, 0.06, j * 10, 0.16, 0.1, 20)
      part(floor, plate, iron, s * 39, 0.1, j * 9, 2, 0.3, 2)
      ring(floor, c, s * 39, 0.3, j * 9, 1.8)
    }
    ring(floor, c, s * 39, 0.07, 0, 3.25)
    ring(floor, '#ffb03a', 0, 0.06, s * 16, 3)
  }
  for (let i = 0; i < 3; i++) ring(floor, i === 1 ? '#a386ff' : iron, 0, 0.06, 0, 4.6 + i * 0.3)
  for (let i = 0; i < 12; i++) {
    let a = (i * Math.PI) / 6
    lamp(floor, '#c2acff', Math.cos(a) * 4.28, 0.08, Math.sin(a) * 4.28, 0.3, 0.05, 0.3)
  }
  for (let sign of [-1, 1]) {
    let c = teamColor(sign < 0 ? 0 : 1)
    for (let z of [-1, 1]) {
      for (let j = 0; j < 9; j++) {
        let x = sign * (4 + j * 4.5)
        part(floor, cube, black, x, 0.19, z * 21.2, 4.2, 0.94, 0.85)
        lamp(floor, c, x, 0.7, z * 21.2, 3.75, 0.09, 0.16)
        part(floor, plate, iron, x + 2, 0.61, z * 21.2, 0.53, 1.72, 0.6)
      }
      for (let j = 0; j < 5; j++) {
        let x = sign * (21 + j * 3.7)
        part(floor, cube, black, x, 0.05, z * 12.8, 3.17, 0.25, 1.8)
        for (let k = -2; k <= 2; k++)
          lamp(floor, '#526382', x + k * 0.54, 0.21, z * 12.8, 0.36, 0.075, 1.28)
      }
      for (let j = 0; j < 3; j++) {
        let x = sign * (37 + j * 2)
        part(floor, plate, iron, x, 1.65, z * 17, 1.22, 3.6, 1.53)
        ring(floor, c, x, 3.48, z * 17, 0.95)
      }
      for (let j = 0; j < 23; j++) {
        let x = sign * (5 + j * 1.37)
        lamp(floor, j % 4 ? iron : c, x, 0.024, z * 5.85, 1.03, 0.034, 0.135)
      }
    }
  }
  batch(floor)
}
const bars = $('bars').getContext('2d')
function project(x, z, y = 0) {
  let v = vec(x, y, z).project(camera)
  return [((1 + v.x) * innerWidth) / 2, ((1 - v.y) * innerHeight) / 2]
}
function unproject(x, y) {
  ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
  let v = ray.ray.intersectPlane(ground, vec())
  return point(clamp(v.x, -42, 42), clamp(v.z, -20, 20))
}
function label(u) {
  let [x, y] = project(
    u.x,
    u.z,
    u.kind === 'hero' ? 3.63 : u.kind === 'core' ? 5.5 : moving(u) ? 1.74 : 3.8,
  )
  let w = u.kind === 'hero' ? 68 : moving(u) ? 26 : 75,
    c = teamColor(u.team)
  bars.fillStyle = '#04091e'
  bars.fillRect(x - w / 2 - 2, y - 2, w + 4, 9)
  bars.fillStyle = c
  bars.fillRect(x - w / 2, y, (w * u.hp) / u.max, 4)
  if (u.shield) {
    bars.fillStyle = 'white'
    bars.fillRect(x - w / 2, y - 2, Math.min(w, (w * u.shield) / u.max), 2)
  }
  if (u.kind === 'hero') {
    bars.font = 'bold 11px system-ui'
    bars.textAlign = 'center'
    bars.fillStyle = '#fff'
    bars.shadowColor = '#000'
    bars.shadowBlur = 4
    bars.fillText(u.id === me ? 'YOU' : roster[u.id], x, y - 6)
    bars.shadowBlur = 0
  }
}
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, [0.7, 1, 1.4, 2][config.quality]) * resolution)
  renderer.setSize(innerWidth, innerHeight, false)
  $('bars').width = innerWidth
  $('bars').height = innerHeight
}
function render(t) {
  const aspect = innerWidth / innerHeight
  let h = display
    ? aspect < 0.84
      ? 8.4
      : 4.45
    : overview
      ? Math.max(48, 94 / aspect)
      : Math.max(zoom, 21 / aspect)
  camera.left = (-h * aspect) / 2
  camera.right = -camera.left
  camera.top = h / 2
  camera.bottom = -h / 2
  camera.updateProjectionMatrix()
  bars.clearRect(0, 0, innerWidth, innerHeight)
  if (display) {
    let x = aspect < 0.84 ? 0 : aspect * -0.28,
      y = aspect < 0.84 ? -0.18 : 1.31
    camera.position.set(x, 3 + y, 10)
    camera.lookAt(x, y, 0)
    display.rotation.y = turn - 0.38 + Math.sin(t * 0.55) * 0.24
    pose(display, t, false, false, false, false)
  } else if (game) {
    let p = game.units.find((v) => v.id === me)
    if (!freeCam)
      focusPoint.lerp(
        vec(
          clamp(p.x, -Math.max(12, 45 - aspect * zoom * 0.45), Math.max(12, 45 - aspect * zoom * 0.45)),
          0,
          p.z,
        ),
        config.calm ? 1 : 0.19,
      )
    let f = overview ? vec() : focusPoint
    camera.position.copy(f).add(vec(0, 42, 31))
    camera.lookAt(f)
    camera.updateMatrixWorld()
    let live = new Set()
    for (let u of game.units) {
      if (!active(u)) {
        let corpse = actors.get(u.id)
        if (corpse && u.kind === 'hero' && !u.hidden && game.time - u.hit < 0.48) {
          corpse.rotation.x = -Math.min(1.5, (game.time - u.hit) * 3.3)
          live.add(u.id)
        }
        continue
      }
      if (!online && !visible(game, p.team, u)) continue
      live.add(u.id)
      let obj = actors.get(u.id)
      if (!obj) {
        obj = u.kind === 'hero' ? body(stage, u.pick, u.team) : machine(stage, u)
        obj.position.set(u.x, 0, u.z)
        let shade = new T.Mesh(circle, shadowMat)
        shade.rotation.x = -Math.PI / 2
        shade.scale.setScalar(u.kind === 'hero' ? 1.05 : 0.73)
        shade.position.set(0.14, 0.045, 0.12)
        obj.add(shade)
        if (u.kind === 'hero') {
          obj.bubble = new T.Mesh(ball, shieldMat)
          obj.bubble.position.y = 1.4
          obj.bubble.scale.set(1.15, 1.55, 1.15)
          obj.add(obj.bubble)
        }
        obj.mark = ring(
          obj,
          u.id === me ? '#fff' : teamColor(u.team),
          0,
          0.11,
          0,
          u.kind === 'hero' ? 1.15 : 0.64,
        )
        actors.set(u.id, obj)
      }
      obj.position.lerp(vec(u.x, 0, u.z), online ? 0.43 : 1)
      obj.rotation.x = 0
      obj.rotation.y = u.kind === 'core' ? t * 0.45 : u.face
      obj.mark.visible = u.kind === 'hero' || u.id === p.focus
      if (obj.bubble) obj.bubble.visible = u.shield > u.armor || u.safe > game.time
      if (obj.rig) {
        pose(
          obj,
          t,
          u.walk,
          game.time - u.attack < 0.25,
          game.time - u.cast < 0.42 || game.winner === u.team,
          u.stun > game.time,
        )
        if (!config.calm && game.time - u.hit < 0.15) obj.rig.chest.rotation.x = -0.19
      }
      if (
        u.kind === 'core' &&
        game.units.some((v) => v.kind === 'tower' && v.hp > 0 && v.team === u.team)
      ) {
        if (!obj.barrier) {
          obj.barrier = new T.Mesh(ball, shieldMat)
          obj.barrier.scale.set(3, 4.6, 3)
          obj.add(obj.barrier)
        }
      } else if (obj.barrier) obj.barrier.visible = false
      if (u.kind === 'hero' || u.kind === 'core' || u.hp < u.max) label(u)
    }
    for (let [id, obj] of actors)
      if (!live.has(id)) {
        stage.remove(obj)
        actors.delete(id)
      }
    for (let o of effects) stage.remove(o)
    effects = []
    used = 0
    let r = game.reactor
    effects.push(
      pulse(game.time >= r.at ? '#ffcf54' : '#896cfc', 0, 0.17, 0, 4.8 + 0.13 * Math.sin(t * 3)),
    )
    if (p.dest) effects.push(pulse(blue, p.dest.x, 0.1, p.dest.z, 0.62))
    if (aimPoint) effects.push(pulse('#fff', aimPoint.x, 0.16, aimPoint.z, 1))
    for (let o of game.shots)
      effects.push(useEffect(ball, teamColor(o.team), o.x, 1.1, o.z, 0.23, 0.23, 0.23, true))
    for (let o of game.fields) effects.push(pulse(teamColor(o.team), o.x, 0.13, o.z, o.r))
    for (let e of game.events) {
      let age = game.time - e.time,
        key = [e.time, e.type, e.x, e.z].join('/')
      if (!seen.has(key)) {
        seen.add(key)
        sound(e.type, e.t)
        if (seen.size > 220) seen.delete(seen.values().next().value)
      }
      let c = e.type === 'heal' ? '#55ff9a' : e.type === 'warn' ? '#ffce41' : teamColor(e.t)
      effects.push(pulse(c, e.X, 0.2, e.Z, Math.max(0.15, e.r * (e.type === 'warn' ? 1 : age * 1.8))))
      if (['heal', 'shield', 'strike', 'mark', 'dash', 'blink'].includes(e.type)) {
        const beam = useEffect(
          cube,
          c,
          (e.x + e.X) * 0.5,
          1.25,
          (e.z + e.Z) * 0.5,
          0.08,
          0.08,
          Math.hypot(e.X - e.x, e.Z - e.z),
        )
        beam.rotation.y = Math.atan2(e.X - e.x, e.Z - e.z)
        effects.push(beam)
      }
      if (!config.calm && config.quality > 0 && effects.length < 90)
        for (let i = 0; i < config.quality * 2; i++) {
          let a = i * 2.4
          effects.push(
            useEffect(
              gem,
              c,
              e.X + Math.sin(a) * age * 3,
              0.6 + Math.sin(age * 5) * 1.2,
              e.Z + Math.cos(a) * age * 3,
              0.095,
              0.23,
              0.095,
              true,
            ),
          )
        }
    }
  }
  renderer.render(scene, camera)
}
