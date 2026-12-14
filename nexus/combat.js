// Shared additive halo texture. All transient geometry comes from the effect pool.
const flareTexture = (() => {
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const ctx = c.getContext('2d'),
    r = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  ;['#fff', '#ffffff7a', '#ffffff30', '#ffffff0a', '#ffffff00'].forEach((s, i) =>
    r.addColorStop(i / 4, s),
  )
  ctx.fillStyle = r
  ctx.fillRect(0, 0, 96, 96)
  return new T.CanvasTexture(c)
})()
const flarePlane = new T.PlaneGeometry(),
  haloMaterials = new Map(),
  slashGeo = new T.RingGeometry(0.82, 1, 32, 1, -1.24, 2.48)
function shine(c, x, y, z, r, strength = 0.65, flat = false) {
  let key = c + '/' + strength
  if (!haloMaterials.has(key))
    haloMaterials.set(
      key,
      new T.MeshBasicMaterial({
        map: flareTexture,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        color: c,
        opacity: strength,
      }),
    )
  let m = useEffect(flarePlane, c, x, y, z, r, r, 1)
  m.material = haloMaterials.get(key)
  if (flat) m.rotation.x = -Math.PI / 2
  else m.quaternion.copy(camera.quaternion)
  effects.push(m)
}
function tracer(o, t) {
  let tint = heroes[o.pick]?.color || teamColor(o.team),
    angle = Math.atan2(o.vx || 0, o.vz || 0)
  let length = [0, 2.4, 0.75, 1.4, 0, 1.8, 1, 0.91][o.pick] || 0.86
  let m = useEffect(
    o.pick === 2 || o.pick === 7 ? gem : ball,
    tint,
    o.x,
    1.22,
    o.z,
    0.19,
    0.19,
    length * 0.3,
  )
  m.rotation.y = angle
  effects.push(m)
  if (!config.quality) return
  const trail = useEffect(
    cube,
    '#eeffff',
    o.x - (o.vx || 0) * length * 0.48,
    1.22,
    o.z - (o.vz || 0) * length * 0.48,
    0.065,
    0.07,
    length,
  )
  trail.rotation.y = angle
  effects.push(trail)
  shine(tint, o.x, 1.24, o.z, 1.85)
  if ([2, 7, 6].includes(o.pick)) {
    let ring = pulse(tint, o.x, 1.2, o.z, 0.36)
    ring.rotation.set(o.pick === 7 ? t * 7 : 0, angle, o.pick === 6 ? t * 4 : 0)
    effects.push(ring)
  }
}
function detonate(e, age, c) {
  let q = clamp(age / 0.55, 0, 1),
    x = e.X,
    z = e.Z,
    r = e.r || 1
  let warn = e.type === 'warn',
    impact = e.type === 'impact',
    melee = e.type === 'strike'
  let heal = ['heal', 'repair', 'cleanse'].includes(e.type)
  if (heal) c = '#57ffba'
  else if (!warn && heroes[e.pick]) c = heroes[e.pick].color
  let size = warn ? r : Math.max(0.14, r * (1 - (1 - q) ** 3))
  if (warn) {
    if (age >= (e.delay || 0.55)) return
    effects.push(pulse(c, x, 0.16, z, r))
    const left = 1 - age / (e.delay || 0.55)
    if (!config.calm) effects.push(pulse('#fff2bc', x, 0.22, z, r * left))
    if (config.quality) shine(c, x, 0.15, z, r * 2.1, 0.4, true)
    return
  }
  if (!impact || config.quality) effects.push(pulse(teamColor(e.t), x, 0.16, z, size))
  if (!config.quality || effects.length > 165) return
  shine(c, x, 0.23, z, Math.max(0.01, (1 - q) * Math.max(3, r * 3)), 0.65, true)
  if (config.calm) return
  castArt(e, x, z, q, c, r)
  if (melee || e.type === 'combo' || e.type === 'execute') {
    let a = Math.atan2(e.X - e.x, e.Z - e.z)
    for (let i = 0; i < (e.pick === 4 ? 2 : 1); i++) {
      let arc = useEffect(slashGeo, i ? '#fff' : c, e.x, 1 + i * 0.31, e.z, 2.6 + q, 2.6 + q, 1)
      arc.rotation.order = 'YXZ'
      arc.rotation.set(-1.57 + (i ? -0.26 : 0.22), a - 1.57 + (q - 0.5) * 1.5, 0)
      effects.push(arc)
    }
  }
  if (['dash', 'blink', 'heal', 'swap', 'mark', 'shield'].includes(e.type)) {
    let d = Math.hypot(x - e.x, z - e.z)
    if (d > 0.08) {
      let beam = useEffect(
        cube,
        c,
        (x + e.x) / 2,
        1.31,
        (z + e.z) / 2,
        0.19 * (1 - q),
        0.19 * (1 - q),
        d,
      )
      beam.rotation.y = Math.atan2(x - e.x, z - e.z)
      effects.push(beam)
    }
  }
  if (heal) {
    for (let i of [0, 1])
      effects.push(useEffect(cube, c, x, 1 + q * 2, z, i ? 0.18 : 0.84, i ? 0.84 : 0.18, 0.16))
  }
  if (['slam', 'burst', 'capture', 'stun', 'respawn', 'forge'].includes(e.type)) {
    shine(c, x, 2, z, 6 * (1 - q))
    effects.push(useEffect(gem, c, x, 1, z, 0.53 * (1 - q), 6 * (1 - q), 0.53 * (1 - q)))
    effects.push(pulse('#fff2c6', x, 0.23, z, size * 0.81))
  }
  if (impact || melee) shine(c, x, 1.44, z, 2.9 * (1 - q))
  for (let j = 0; j < (impact ? 3 : config.quality * 4); j++) {
    let a = j * 2.4 + e.time,
      d = (0.45 + (j % 3) * 0.22) * size
    let m = useEffect(
      gem,
      c,
      x + Math.sin(a) * d,
      0.46 + Math.sin(q * Math.PI) * (1 + (j % 3) * 0.33),
      z + Math.cos(a) * d,
      0.07 * (1 - q),
      0.41 * (1 - q),
      0.07 * (1 - q),
    )
    m.rotation.set(q * 2, a, 0, 'YXZ')
    effects.push(m)
  }
}

// Use distinct shapes so teams and field types remain identifiable without color.
const hexLoop = new T.TorusGeometry(1, 0.026, 4, 6)
const fieldArc = new T.RingGeometry(0.972, 1, 18, 1, 0, Math.PI * 0.71)
function fieldArt(o, t) {
  const c = teamColor(o.team),
    { x, z, r, k } = o
  effects.push(pulse(c, x, 0.14, z, r))
  if (!config.quality) return
  shine(c, x, 0.13, z, r * 2.6, 0.4, true)
  const phase = config.calm ? 0 : t
  if (k === 'mine') {
    const m = useEffect(gem, c, x, 0.42, z, 0.38, 0.44, 0.38)
    m.rotation.y = phase * 2
    effects.push(m, pulse('#ffde88', x, 0.12, z, 0.66 + Math.sin(phase * 6) * 0.11))
  } else if (k === 'prison') {
    for (let i = 0; i < 2; i++) {
      const wall = useEffect(hexLoop, c, x, 0.25 + i * 1.18, z, r, r, r)
      wall.rotation.set(-Math.PI / 2, 0, phase * 0.42)
      effects.push(wall)
    }
  } else if (k === 'rift') {
    for (let sign of [-1, 1]) {
      const shard = useEffect(
        gem,
        sign < 0 ? '#ba8aff' : c,
        x + sign * 0.25,
        1.13,
        z,
        0.24,
        1.37,
        0.35,
      )
      shard.rotation.z = sign * (0.24 + 0.11 * Math.sin(phase * 4))
      effects.push(shard)
    }
    shine('#b475ff', x, 1.2, z, 3.8)
  } else {
    for (let i = 0; i < 2; i++) {
      const size = k === 'well' ? r * (0.9 - ((phase * 0.7 + i * 0.5) % 1) * 0.72) : r * 0.77
      const arc = useEffect(fieldArc, i ? c : '#ede8ff', x, 0.2, z, size, size, 1)
      arc.rotation.set(-Math.PI / 2, 0, i * Math.PI + phase * (k === 'well' ? 3 : -0.85))
      effects.push(arc)
    }
    if (k === 'well') effects.push(useEffect(ball, black, x, 0.48, z, 0.59, 0.59, 0.59))
  }
}
function castArt(e, x, z, q, c, r) {
  if (['shield', 'armor', 'guard'].includes(e.type)) {
    const size = Math.min(2.3, r) * (0.7 + 0.3 * q)
    const shell = useEffect(hexLoop, c, x, 0.23 + q * 2, z, size, size, size)
    shell.rotation.set(-1.57, 0, q * 1.3)
    effects.push(shell)
  } else if (['pull', 'push', 'root', 'mark'].includes(e.type)) {
    const size = Math.max(0.04, r * (e.type === 'push' ? q : 1 - q))
    for (let i = 0; i < 2; i++) {
      const arc = useEffect(fieldArc, c, x, 0.26 + q * 0.47, z, size, size, 1)
      arc.rotation.set(-1.57, 0, q * 4 + i * Math.PI)
      effects.push(arc)
    }
  } else if (['forge', 'turret', 'siege', 'colossus'].includes(e.type)) {
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + q * 1.5
      effects.push(
        useEffect(cube, '#ffe18a', x + Math.sin(a), 1, z + Math.cos(a), 0.08, 4 * (1 - q), 0.08),
      )
    }
  }
}

// A single dynamic buffer for impact sparks and glowing fragments. No per-spark meshes.
const sparkGeo = new T.BufferGeometry(),
  sparkCapacity = 440
const coordinates = new T.BufferAttribute(new Float32Array(sparkCapacity * 3), 3).setUsage(
  T.DynamicDrawUsage,
)
const spectrum = new T.BufferAttribute(new Float32Array(sparkCapacity * 3), 3).setUsage(
  T.DynamicDrawUsage,
)
sparkGeo.setAttribute('position', coordinates)
sparkGeo.setAttribute('color', spectrum)
const dust = new T.Points(
  sparkGeo,
  new T.PointsMaterial({
    map: flareTexture,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    sizeAttenuation: false,
  }),
)
dust.frustumCulled = false
const tint = new T.Color()
function particles(t) {
  dust.visible = false
  if (!config.quality || config.calm || overview) return
  let count = 0
  dust.material.size = Math.min(27, Math.max(6, (innerHeight / zoom) * 0.38))
  for (const e of game.events) {
    if (['warn', 'damage', 'mark'].includes(e.type)) continue
    const q = (game.time - e.time) / 0.55
    if (q < 0 || q >= 1) continue
    const healing = ['heal', 'repair', 'cleanse'].includes(e.type)
    const big = ['slam', 'stun', 'burst', 'forge', 'capture'].includes(e.type)
    const n = (big ? 35 : 10) * config.quality
    tint.set(healing ? '#55ffab' : heroes[e.pick]?.color || teamColor(e.t))
    for (let j = 0; j < n && count < sparkCapacity; j++) {
      const a = j * 2.39996 + e.time
      const r = (0.35 + ((j * 13) % 37) / 37) * Math.min(4, e.r || 1.2) * q * (2 - q)
      const height = healing ? 3 * q : Math.max(0.08, 0.28 + q * (3 + (j % 9) * 0.62) - q * q * 7)
      const hot = j % 5 === 0 ? 1 : 0.08
      const intensity = (1 - q) * 1.7
      coordinates.setXYZ(count, e.X + r * Math.cos(a), height, e.Z + r * Math.sin(a))
      spectrum.setXYZ(
        count,
        (tint.r + hot) * intensity,
        (tint.g + hot) * intensity,
        (tint.b + hot) * intensity,
      )
      count++
    }
  }
  if (!count) return
  if (dust.parent !== stage) stage.add(dust)
  dust.visible = true
  sparkGeo.setDrawRange(0, count)
  coordinates.needsUpdate = spectrum.needsUpdate = true
}
