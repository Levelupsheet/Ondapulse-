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
  if (!impact || config.quality) effects.push(pulse(warn ? c : teamColor(e.t), x, 0.16, z, size))
  if (!config.quality || effects.length > 165) return
  shine(c, x, 0.23, z, Math.max(0.01, (1 - q) * Math.max(3, r * 3)), 0.65, true)
  if (warn || config.calm) return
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
