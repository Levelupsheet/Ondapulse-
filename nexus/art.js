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
  loopGeo = new T.TorusGeometry(1, 0.015, 4, config.quality < 2 ? 24 : 48)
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
  root.wings = []
  let w = heavy ? 0.69 : 0.46
  part(chest, mantle, black, 0, 0, 0, w, 0.95, 0.39).rotation.z = Math.PI
  part(chest, mantle, paint, 0, 0.19, 0.035, w * 1.1, 0.52, 0.44).rotation.z = Math.PI
  part(chest, gem, ivory, 0, 0.22, 0.39, w * 0.88, 0.32, 0.14)
  part(chest, gem, accent, 0, 0.24, 0.51, 0.15, 0.18, 0.08, true)
  part(chest, tube, iron, 0, -0.47, 0, 0.36, 0.24, 0.31)
  let head = group(chest, 0, 0.78, 0.08)
  part(head, helm, index === 0 ? ivory : paint, 0, 0, 0, 0.365, 0.83, 0.38)
  part(head, ball, black, 0, -0.03, 0.12, 0.334, 0.316, 0.29)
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
      root.wings.push(wing)
      wing.rotation.z = -s * (index === 3 ? 0.83 : 0.33)
      part(
        wing,
        gem,
        index === 3 ? ivory : paint,
        0,
        0.2,
        0,
        0.21,
        index === 1 ? 0.67 : 1.04,
        0.145,
      )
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
    part(guard, gem, '#efbb69', 0, 0, 0.27, 0.162, 0.28, 0.067)
    for (let i = 0; i < 8; i++) {
      let a = (Math.PI * i) / 4
      part(
        guard,
        plate,
        ivory,
        0.59 * Math.cos(a),
        0.59 * Math.sin(a),
        0.08,
        0.118,
        0.12,
        0.076,
      ).rotation.z = a
      lamp(
        guard,
        accent,
        0.44 * Math.cos(a),
        0.44 * Math.sin(a),
        0.129,
        0.09,
        0.033,
        0.024,
      ).rotation.z = a
    }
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
  suit(index, paint, accent, w, chest, head, arms, legs, orbit, root)
  root.rig = { index, chest, arms, legs, orbit, head }
  return root
}
function pose(root, t, walk, attack, cast, stun, slot = -1) {
  let { index, chest, arms, legs, orbit, head } = root.rig
  let melee = index === 0 || index === 4,
    floating = [2, 7].includes(index)
  if (stun) {
    walk = false
    attack = cast = 0
  }
  const swing = attack ? Math.sin(Math.PI * attack) : 0,
    lift = cast ? Math.sin(Math.PI * cast) : 0
  root.position.y = floating ? 0.21 + 0.13 * Math.sin(t * 2) : 0
  chest.rotation.y = (melee ? 0.82 : 0.22) * swing + lift * 0.31
  chest.rotation.z = stun ? 0.19 : walk ? 0.045 * Math.sin(t * 11) : 0
  let stride = walk && !floating ? Math.sin(t * 11) * 0.57 : 0
  chest.position.y = 1.5 + 0.036 * Math.sin(t * 3) + Math.abs(stride) * 0.11
  chest.rotation.x = stun ? 0.38 : (walk ? 0.12 : 0) + swing * (melee ? 0.32 : -0.14) - lift * 0.21
  head.rotation.y = 0.14 * Math.sin(t * 1.4)
  head.rotation.x = orbit.rotation.x = orbit.rotation.z = root.elbows[0].rotation.y = 0
  orbit.rotation.y = t * 1.6
  legs.forEach((leg, i) => {
    const step = i ? stride : -stride
    const fold = walk && !floating ? Math.max(0, (i ? 1 : -1) * Math.cos(t * 11)) : 0
    leg.rotation.x = step - fold * 0.39 - lift * (index === 5 ? 0.4 : 0.09)
    root.knees[i].rotation.x =
      fold * 0.82 + (floating ? 0.31 : 0.04) + lift * (index === 5 ? 0.81 : 0.18)
    root.elbows[i].rotation.x = -0.18 - fold * 0.31 - (i ? 0.32 : 0.19) * swing - 0.24 * lift
    let a = arms[i],
      s = i ? 1 : -1
    a.rotation.x =
      (i ? -stride : stride) * 0.73 -
      0.17 -
      lift * (floating ? 2.1 : 1.51) -
      (i ? 1.32 : melee ? 0.7 : 0.12) * swing
    a.rotation.y = melee ? s * (0.35 - attack) * swing * 2 : 0
    a.rotation.z = s * (0.19 + lift * 0.76 + (floating ? 0.32 : 0) + swing * (melee ? 0.5 : 0.12))
  })
  if (lift && slot >= 0) {
    // Slot 0 braces, 1 reaches, 2 sweeps. Ultimate release follows the server windup.
    const wave = Math.sin(2 * Math.PI * cast) * lift
    if (slot === 0) {
      arms[0].rotation.x -= 0.54 * lift
      root.elbows[0].rotation.x -= 0.43 * lift
      chest.rotation.y -= 0.48 * lift
    } else if (slot === 1) {
      chest.rotation.x += 0.55 * lift
      arms[0].rotation.x += 1.91 * lift
      arms[1].rotation.y -= wave * 0.75
    } else if (slot === 2) {
      chest.rotation.y += 1.14 * wave
      arms[1].rotation.z += 0.66 * lift
      arms[0].rotation.z -= 0.49 * lift
    } else {
      chest.position.y -= 0.18 * lift
      for (let i = 0; i < 2; i++) {
        root.knees[i].rotation.x += 0.59 * lift
        legs[i].rotation.x -= 0.31 * lift
        arms[i].rotation.x -= 0.8 * lift
      }
    }
    switch (index) {
      case 0:
        root.elbows[0].rotation.y = -lift * 0.73
        break
      case 1:
        head.rotation.x += lift * 0.24
        break
      case 2:
        root.position.y += lift * 0.39
        orbit.rotation.x = wave * 0.69
        break
      case 3:
        orbit.rotation.z = lift * 0.48
        arms[1].rotation.x -= lift * 0.57
        break
      case 4:
        chest.rotation.y += wave * 1.3
        break
      case 5:
        arms[1].rotation.z -= lift * 0.9
        break
      case 6:
        arms[0].rotation.x += wave * 0.83
        break
      case 7:
        root.position.y += 0.37 * lift
        chest.rotation.z += 0.39 * wave
    }
  }
  // Give each silhouette a distinct attack and recovery within the same hit timing.
  const follow = attack ? Math.sin(attack * Math.PI * 2) * swing : 0
  switch (index) {
    case 0:
      arms[0].rotation.x -= swing
      chest.rotation.y -= follow * 0.38
      break
    case 1:
      chest.rotation.x += swing * 0.31
      arms[0].rotation.y = -swing * 0.84
      break
    case 2:
      orbit.rotation.y += swing * 2.2
      arms[0].rotation.z -= lift * 0.42
      break
    case 3:
      arms[0].rotation.x -= swing * 1.1
      head.rotation.y += follow * 0.33
      break
    case 4:
      chest.rotation.y += follow * 1.34
      arms[0].rotation.y -= swing * 0.7
      break
    case 5:
      chest.position.y -= swing * 0.18
      chest.rotation.x -= follow * 0.35
      break
    case 6:
      arms[1].rotation.z += follow * 0.55
      head.rotation.y -= lift * 0.34
      break
    case 7:
      orbit.rotation.y -= lift * 2.9
      root.position.y += swing * 0.23
      break
  }
  settle(root, t, stride, swing, lift, stun, walk, follow)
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
    for (let j = 0; j < 6; j++) {
      let a = (j * Math.PI) / 3,
        radius = core ? 1.92 : 1.14
      let panel = group(m, Math.sin(a) * radius, 1.08, Math.cos(a) * radius)
      panel.rotation.y = a
      part(panel, pauldron, iron, 0, 0, 0, 0.45, 1.84, 0.42).rotation.x = -0.34
      part(panel, pauldron, ivory, 0, 0.66, -0.1, 0.38, 0.62, 0.39)
      lamp(panel, c, 0, 0.09, 0.41, 0.092, 1, 0.065).rotation.x = -0.34
      part(panel, plate, '#c29356', 0, 0.57, -0.1, 0.399, 0.11, 0.411)
      part(panel, cube, black, 0, 0.99, -0.12, 0.41, 0.09, 0.4)
      lamp(panel, c, 0, 1.05, -0.12, 0.24, 0.038, 0.28)
      if (core) {
        part(panel, gem, '#72859a', 0, 1.31, -0.12, 0.26, 0.74, 0.32).rotation.x = -0.22
        lamp(panel, c, 0, 1.29, 0.12, 0.05, 0.6, 0.05).rotation.x = -0.22
      }
      // These panels rotate as a unit. Flatten before baking the chassis.
      panel.updateMatrix()
      for (const part of [...panel.children]) {
        part.applyMatrix4(panel.matrix)
        m.add(part)
      }
      m.remove(panel)
    }
    if (core) {
      part(m, gem, '#f1fbff', 0, 3, 0, 0.62, 1.66, 0.62, true)
      for (let j = 0; j < 6; j++) {
        const a = (j * Math.PI) / 3
        part(
          m,
          gem,
          c,
          Math.sin(a) * 0.79,
          3,
          Math.cos(a) * 0.79,
          0.28,
          1.28,
          0.28,
          true,
        ).rotation.y = a
      }
      for (let i = 0; i < 3; i++) {
        let a = ring(m, c, 0, 3, 0, 1.61)
        a.rotation.set(0.6, i * 2, 0)
      }
    } else {
      part(m, tube, black, 0, 1.78, 0, 0.57, 1.6, 0.57)
      part(m, plate, ivory, 0, 2.53, 0, 0.96, 0.8, 0.91)
      part(m, plate, iron, 0, 3, 0, 0.82, 0.19, 0.8)
      part(m, plate, black, 0, 3.12, 0, 0.59, 0.12, 0.57)
      ring(m, c, 0, 3.2, 0, 0.38)
      for (let s of [-1, 1]) {
        part(m, plate, iron, s * 0.53, 2.56, 0.81, 0.24, 1.5, 0.23).rotation.x = 1.57
        lamp(m, c, s * 0.53, 2.6, 1.57, 0.22, 0.15, 0.05)
        lamp(m, c, s * 0.86, 2.54, 0.04, 0.07, 0.14, 0.59)
      }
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
  const joints = []
  m.traverse((o) => {
    if (o.isGroup) joints.push(o)
  })
  joints.forEach((o, i) => bakeJoint(o, 'station/' + u.kind + '/' + c + '/' + i))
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
  m.rotation.set(0, 0, 0, 'XYZ')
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
  zoom = 17,
  overview = false,
  freeCam = false
function clearStage() {
  if (stage) {
    stage.traverse((m) => {
      if (m.isInstancedMesh) m.dispose()
      m.suitSkeleton?.dispose()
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
  if (resolution < 1) {
    resolution = 1
    resize()
  }
  light.castShadow = renderer.shadowMap.enabled = false
  light.position.set(5, 10, 6)
  light.target.position.set(0, 0, 0)
  display = body(stage, pick, 0)
  display.arrival = performance.now() / 1000
  const shade = new T.Mesh(circle, shadowMat)
  shade.rotation.x = -Math.PI / 2
  shade.position.y = -0.07
  shade.scale.set(1.19, 0.65, 1)
  stage.add(shade)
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
  {
    let i = 0
    let o = ring(stage, '#487899', 0, 0.47, -3 - i, 1.89)
    o.rotation.x = 0
  }
  batch(stage)
}
function battlefield() {
  clearStage()
  const floor = group(stage)
  deckScene(floor)
  const trimId = hdTrim(floor)
  for (let [x, z] of map.walls) {
    let c = teamColor(x < 0 ? 0 : 1)
    for (let sign of [-1, 1]) {
      lamp(floor, c, x, 1.36, z + sign * 2.51, 11.9, 0.1, 0.06)
      for (let k = -1; k <= 1; k++) {
        let col = x + sign * 5.3
        part(floor, tube, black, col, 1.93, z + k * 1.41, 0.66, 1.28, 0.66)
        part(floor, tube, c, col, 2.58, z + k * 1.41, 0.44, 0.04, 0.44, true)
        part(floor, tube, iron, col, 2.62, z + k * 1.41, 0.31, 0.08, 0.31)
      }
    }
    part(floor, cube, black, x, 0.83, z, 12, 1.7, 5)
    for (let j = -2; j <= 2; j++) {
      part(floor, plate, iron, x + j * 2.38, 1.81, z, 1.35, 0.84, 2.55)
      const px = x + j * 2.38
      part(floor, plate, black, px, 2.24, z, 1.01, 0.12, 1.83)
      for (let side of [-1, 1]) {
        part(floor, cube, iron, px, 2.32, z + side * 1.06, 1.32, 0.15, 0.91)
        for (let k = -1; k <= 1; k++)
          lamp(
            floor,
            k === 0 ? c : '#597296',
            px + k * 0.34,
            2.42,
            z + side * 1.06,
            0.15,
            0.046,
            0.67,
          ).rotation.y = 0.36 * side
      }
      lamp(floor, '#78a9db', px, 2.34, z, 1.36, 0.04, 0.09)
    }
  }
  for (let s of [-1, 1]) {
    let c = teamColor(s < 0 ? 0 : 1)
    for (let j of [-1, 1]) {
      for (let i = 0; i < 8; i++)
        part(floor, cube, iron, s * 9.6, i * 0.07, 15 * j + i * 0.25, 1.28, 0.18, 0.13)
      for (let k = 0; k < 15; k++)
        lamp(floor, c, s * map.sanctuary, 0.065, j * (0.65 + 1.35 * k), 0.078, 0.05, 0.84)
      part(floor, plate, iron, s * map.spawn, 0.1, j * 9, 2, 0.3, 2)
      ring(floor, c, s * map.spawn, 0.3, j * 9, 1.8)
    }
    ring(floor, c, s * map.spawn, 0.07, 0, 3.25)
    ring(floor, '#ffb03a', 0, 0.06, s * 24, 3)
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6
      part(
        floor,
        plate,
        iron,
        Math.sin(a) * 3.42,
        0.04,
        s * 24 + Math.cos(a) * 3.42,
        0.57,
        0.17,
        0.57,
      )
      lamp(
        floor,
        '#ffbf57',
        Math.sin(a) * 3.42,
        0.14,
        s * 24 + Math.cos(a) * 3.42,
        0.44,
        0.05,
        0.19,
      ).rotation.y = a
    }
  }
  for (let sign of [-1, 1]) {
    let c = teamColor(sign < 0 ? 0 : 1)
    for (let z of [-1, 1]) {
      for (let j = 0; j < 13; j++) {
        let x = sign * (4 + j * 4.5)
        part(floor, cube, black, x, 0.19, z * 31.4, 4.2, 0.94, 0.85)
        lamp(floor, c, x, 0.7, z * 31.4, 3.75, 0.09, 0.16)
        part(floor, plate, iron, x + 2, 0.61, z * 31.4, 0.53, 1.72, 0.6)
      }
      for (let j = 0; j < 5; j++) {
        let x = sign * (21 + j * 3.7)
        part(floor, cube, black, x, 0.05, z * 12.8, 3.17, 0.25, 1.8)
        for (let k = -2; k <= 2; k++)
          lamp(floor, '#526382', x + k * 0.54, 0.21, z * 12.8, 0.36, 0.075, 1.28)
      }
      for (let j = 0; j < 3; j++) {
        let x = sign * (53 + j * 2)
        part(floor, plate, iron, x, 1.65, z * 17, 1.22, 3.6, 1.53)
        ring(floor, c, x, 3.48, z * 17, 0.95)
      }
      for (let j = 0; j < 34; j++) {
        let x = sign * (5 + j * 1.37)
        lamp(floor, j % 4 ? iron : c, x, 0.024, z * 5.85, 1.03, 0.034, 0.135)
      }
    }
  }
  // Frustum cull small, immutable sections independently. Keep the textured deck separate.
  const cells = new Map()
  for (const m of [...floor.children]) {
    if (!m.isMesh || m === deckMesh || pads.includes(m)) continue
    const key = Math.round(m.position.x / 15) + ',' + Math.round(m.position.z / 12)
    if (!cells.has(key)) cells.set(key, group(floor))
    cells.get(key).add(m)
  }
  for (const [key, cell] of cells) {
    bakeJoint(cell, 'deck/' + trimId + teamColor(1) + '/' + key)
    cell.matrixAutoUpdate = false
    for (const piece of cell.children) {
      piece.matrixAutoUpdate = false
      piece.castShadow = !piece.material.isMeshBasicMaterial
    }
  }
}
const bars = $('bars').getContext('2d')
function project(x, z, y = 0) {
  let v = vec(x, y, z).project(camera)
  return [((1 + v.x) * innerWidth) / 2, ((1 - v.y) * innerHeight) / 2]
}
function unproject(x, y) {
  ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
  let v = ray.ray.intersectPlane(ground, vec())
  return point(
    clamp(v.x, 2 - map.width / 2, map.width / 2 - 2),
    clamp(v.z, 2 - map.height / 2, map.height / 2 - 2),
  )
}
const namePlates = []
function label(u) {
  let [x, y] = project(
    u.x,
    u.z,
    u.kind === 'hero' ? 4.15 : u.kind === 'core' ? 5.5 : moving(u) ? 1.74 : 3.8,
  )
  let w = u.kind === 'hero' ? 68 : moving(u) ? 26 : 75,
    c = teamColor(u.team)
  if (u.kind === 'hero') {
    for (
      let i = 0;
      i < 4 && namePlates.some(([a, b]) => Math.abs(a - x) < 88 && Math.abs(b - y) < 24);
      i++
    )
      y -= 25
    namePlates.push([x, y])
  }
  bars.fillStyle = '#04091e'
  bars.fillRect(x - w / 2 - 2, y - 2, w + 4, 9)
  bars.fillStyle = c
  bars.fillRect(x - w / 2, y, (w * u.hp) / u.max, 4)
  if (u.shield) {
    bars.fillStyle = 'white'
    bars.fillRect(x - w / 2, y - 2, Math.min(w, (w * u.shield) / u.max), 2)
  }
  if (u.kind === 'hero') {
    bars.fillStyle = '#000a'
    for (let i = 1; i < 5; i++) bars.fillRect(x - w / 2 + (i * w) / 5, y, 1, 4)
    bars.font = 'bold 11px system-ui'
    bars.textAlign = 'center'
    bars.fillStyle = '#fff'
    bars.shadowColor = '#000'
    bars.shadowBlur = 4
    bars.fillText(u.stun > game.time ? 'STUNNED' : u.id === me ? 'YOU' : roster[u.id], x, y - 6, 98)
    bars.shadowBlur = 0
  }
}
function resize() {
  forceFrame = true
  const cap = [0.9, 1.45, 2, 2.5][config.quality]
  const pixels = [850000, 1600000, 4200000, 9000000][config.quality]
  const native = Math.max(devicePixelRatio, config.quality === 3 ? 1.5 : 1)
  const density =
    Math.min(
      native,
      cap,
      Math.sqrt(pixels / (innerWidth * innerHeight)),
      renderer.capabilities.maxTextureSize / Math.max(innerWidth, innerHeight),
    ) * resolution
  if (Math.abs(renderer.getPixelRatio() - density) > 0.001) renderer.setPixelRatio(density)
  renderer.setSize(innerWidth, innerHeight, false)
  $('bars').width = innerWidth
  $('bars').height = innerHeight
}
function render(t, delta = 1 / 60) {
  const aspect = innerWidth / innerHeight
  let h = display
    ? aspect < 0.84
      ? 9.38
      : 4.95
    : overview
      ? Math.max(map.height + 9, (map.width + 5) / aspect)
      : Math.max(zoom, (aspect < 0.84 ? 14 : 19) / aspect)
  camera.left = (-h * aspect) / 2
  camera.right = -camera.left
  camera.top = h / 2
  camera.bottom = -h / 2
  camera.updateProjectionMatrix()
  bars.clearRect(0, 0, innerWidth, innerHeight)
  if (display) {
    let x = aspect < 0.84 ? 0 : aspect * -0.18,
      y = aspect < 0.84 ? -0.19 : 1.5
    camera.position.set(x, 3 + y, 10)
    camera.lookAt(x, y, 0)
    display.rotation.y = turn - 0.38 + (config.calm ? 0 : Math.sin(t * 0.55) * 0.24)
    const reveal = config.calm
      ? 1
      : clamp((performance.now() / 1000 - display.arrival) / 1.25, 0, 1)
    pose(display, config.calm ? 0 : t, false, 0, reveal, false, pick % 3)
  } else if (game) {
    let p = game.units.find((v) => v.id === me)
    if (!freeCam)
      focusPoint.lerp(
        vec(
          clamp(
            p.x,
            -Math.max(12, 62 - aspect * zoom * 0.45),
            Math.max(12, 62 - aspect * zoom * 0.45),
          ),
          0,
          p.z,
        ),
        config.calm ? 1 : 1 - Math.exp(-12.64 * delta),
      )
    let f = overview ? vec() : focusPoint
    lightArena(f)
    camera.position.copy(f).add(vec(0, 39, 34))
    camera.lookAt(f)
    camera.updateMatrixWorld()
    const onScreen = (x, z, margin) =>
      Math.abs(x - f.x) < h * aspect * 0.5 + margin && Math.abs(z - f.z) < h * 0.67 + margin
    const live = new Set()
    namePlates.length = 0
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
      if (!onScreen(u.x, u.z, 7)) {
        if (obj) obj.visible = false
        continue
      }
      if (obj && !obj.visible) {
        obj.visible = true
        obj.position.set(u.x, 0, u.z)
      }
      if (!obj) {
        obj = u.kind === 'hero' ? body(stage, u.pick, u.team) : machine(stage, u)
        obj.position.set(u.x, 0, u.z)
        if (u.kind === 'hero') obj.scale.setScalar(1.17)
        obj.traverse((node) => {
          if (node.isMesh && !node.material.isMeshBasicMaterial) node.castShadow = true
        })
        let shade = new T.Mesh(circle, shadowMat)
        shade.rotation.x = -Math.PI / 2
        shade.scale.setScalar(u.kind === 'hero' ? 1.05 : 0.73)
        shade.position.set(0.07, 0.052, 0.09)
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
          u.kind === 'hero' ? 1.01 : 0.64,
        )
        actors.set(u.id, obj)
      }
      obj.position.lerp(
        vec(u.x, 0, u.z),
        online && Math.hypot(obj.position.x - u.x, obj.position.z - u.z) < 4
          ? 1 - Math.exp(-33.73 * delta)
          : 1,
      )
      obj.rotation.x = 0
      obj.rotation.y = u.kind === 'core' ? t * 0.45 : u.face
      obj.mark.visible = u.kind === 'hero' || u.id === p.focus
      if (obj.bubble) obj.bubble.visible = u.shield > u.armor || u.safe > game.time
      if (obj.rig) {
        pose(
          obj,
          t,
          u.walk,
          clamp((game.time - u.attack) / 0.39, 0, 1) || 0,
          game.winner === u.team ? 0.5 : clamp((game.time - u.cast) / 0.55, 0, 1) || 0,
          u.stun > game.time,
          u.castSlot,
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
        obj.suitSkeleton?.dispose()
        stage.remove(obj)
        actors.delete(id)
      }
    for (let o of effects) stage.remove(o)
    effects = []
    used = 0
    let r = game.reactor
    if (onScreen(0, 0, 6)) {
      const ready = game.time >= r.at
      if (ready) effects.push(pulse(r.contested ? '#ff7656' : '#ffcf54', 0, 0.15, 0, map.reactor))
      if (config.quality > 0) {
        for (let i = 0; i < 2; i++) {
          const arc = useEffect(fieldArc, ready ? '#ffe594' : '#c09aff', 0, 0.069, 0, 2.94, 2.94, 1)
          arc.rotation.set(-Math.PI / 2, 0, i * Math.PI + (config.calm ? 0 : t * 0.43))
          effects.push(arc)
        }
      }
    }
    if (p.dest) effects.push(pulse(blue, p.dest.x, 0.1, p.dest.z, 0.62))
    if (aimPoint && aimSlot >= 0) effects.push(pulse('#fff', aimPoint.x, 0.16, aimPoint.z, 1))
    if (aimSlot >= 0 && active(p)) {
      let skill = heroes[p.pick].abilities[aimSlot === 3 ? 3 + (p.choices[2] || 0) : aimSlot]
      let range = skill.range * (p.choices[1] === 0 ? 1.2 : 1)
      if (range) effects.push(pulse('#90cce5', p.x, 0.12, p.z, range))
      let target = aimPoint || p,
        k = Math.min(1, range / Math.max(0.01, dist(target, p)))
      let x = p.x + (target.x - p.x) * k,
        z = p.z + (target.z - p.z) * k
      effects.push(
        pulse(clear(p, { x, z }, 0.52) ? '#5cffe8' : '#ff7040', x, 0.14, z, skill.radius),
      )
    }
    for (let o of game.shots) if (onScreen(o.x, o.z, 4)) tracer(o, t)
    for (let o of game.fields) if (onScreen(o.x, o.z, o.r + 2)) fieldArt(o, t)
    if (config.quality) {
      if (game.time >= r.at) shine('#ffb33d', 0, 0.12, 0, 11, 0.4, true)
      for (let u of game.units)
        if (active(u) && onScreen(u.x, u.z, 8) && ['core', 'tower'].includes(u.kind)) {
          shine(teamColor(u.team), u.x, 0.25, u.z, u.kind === 'core' ? 13 : 7, 0.65, true)
          shine(
            teamColor(u.team),
            u.x,
            u.kind === 'core' ? 4 : 2.8,
            u.z,
            u.kind === 'core' ? 6 : 2.5,
          )
        }
    }
    for (let e of game.events) {
      let age = game.time - e.time,
        key = [e.time, e.type, e.x, e.z].join('/')
      if (e.type === 'damage') {
        if (!overview && !config.calm && (e.source === me || e.target === me)) {
          const [x, y] = project(e.X, e.Z, 5.2 + age * 2.7)
          bars.save()
          bars.font = '900 ' + (e.amount >= 180 ? 19 : 14) + 'px system-ui'
          bars.textAlign = 'center'
          bars.globalAlpha = clamp((0.55 - age) * 5, 0, 1)
          bars.lineWidth = 3
          bars.strokeStyle = '#030913'
          bars.fillStyle = e.target === me ? '#ff8197' : e.amount >= 180 ? '#ffde89' : '#fff'
          bars.strokeText(e.amount, x + 24, y)
          bars.fillText(e.amount, x + 24, y)
          bars.restore()
        }
        continue
      }
      if (!seen.has(key)) {
        seen.add(key)
        sound(e.type, e.t, e.pick)
        if (seen.size > 220) seen.delete(seen.values().next().value)
      }
      let c = e.type === 'heal' ? '#55ff9a' : e.type === 'warn' ? '#ffce41' : teamColor(e.t)
      if (onScreen(e.X, e.Z, 8 + (e.r || 0)) || onScreen(e.x, e.z, 8)) detonate(e, age, c)
    }
  }
  if (game && !display) particles(t)
  updateHD()
  renderer.render(scene, camera)
}
