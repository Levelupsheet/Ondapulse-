// Contoured plates use a recessed waist and a bevel along the rim.
function shellGeometry(rows) {
  let positions = [],
    uv = [],
    indices = []
  rows.forEach(([y, w, d, z], j) => {
    for (let i = 0; i <= 12; i++) {
      let a = (i * Math.PI) / 6,
        x = Math.sin(a),
        b = Math.cos(a),
        k = 13 * j + i
      positions.push(
        w * Math.sign(x) * Math.abs(x) ** 0.72,
        y,
        z + d * Math.sign(b) * Math.abs(b) ** 0.72,
      )
      uv.push(i / 12, j / (rows.length - 1))
      if (j && i) indices.push(k - 14, k - 13, k, k - 14, k, k - 1)
    }
  })
  let g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
const pauldron = shellGeometry([
  [-0.52, 0.05, 0.04, 0],
  [-0.47, 0.77, 0.81, 0],
  [-0.26, 0.99, 1, 0],
  [0.12, 1, 0.98, -0.04],
  [0.43, 0.63, 0.66, 0],
  [0.52, 0.1, 0.1, 0],
])
const helm = shellGeometry([
  [-0.5, 0.45, 0.55, 0.28],
  [-0.28, 0.78, 0.87, 0.11],
  [0.07, 1, 1, 0],
  [0.32, 0.92, 0.92, -0.09],
  [0.49, 0.48, 0.57, -0.09],
  [0.51, 0, 0, 0],
])
const mantle = shellGeometry([
  [-0.5, 0.6, 0.75, 0],
  [-0.28, 0.74, 0.9, 0],
  [0.13, 1, 1, 0.09],
  [0.34, 0.97, 0.95, 0],
  [0.5, 0.47, 0.74, 0],
])
const cache = new Map()
const brushed = new T.MeshLambertMaterial({ vertexColors: true })
const polished = new T.MeshStandardMaterial({
  vertexColors: true,
  metalness: 0.48,
  roughness: 0.39,
  flatShading: false,
})
let steel = config.quality >= 2 ? polished : brushed
const emissive = new T.MeshBasicMaterial({ vertexColors: true })
// Merge solid and emissive surfaces separately per moving joint. Cache only rig variants.
function bakeJoint(o, key) {
  const shell =
    key.startsWith('deck/') || key.startsWith('station/tower/') || key.startsWith('station/core/')
  let pieces = o.children.filter((m) => m.isMesh)
  for (const glow of [false, true]) {
    let list = pieces.filter((m) => !!m.material.isMeshBasicMaterial === glow)
    if (!list.length) continue
    let id = key + '/' + glow,
      g = cache.get(id)
    if (!g) {
      let xyz = [],
        uv = [],
        indices = [],
        rgb = [],
        normals = [],
        v = vec(),
        normalMatrix = new T.Matrix3()
      for (let m of list) {
        m.updateMatrix()
        normalMatrix.getNormalMatrix(m.matrix)
        let a = m.geometry.attributes.position,
          index = m.geometry.index,
          c = m.material.color
        const base = xyz.length / 3
        for (let j = 0; j < (index || a).count; j++)
          indices.push(base + (index ? index.getX(j) : j))
        for (let j = 0; j < a.count; j++) {
          v.fromBufferAttribute(a, j).applyMatrix4(m.matrix)
          xyz.push(v.x, v.y, v.z)
          if (shell && !glow) uv.push((v.x + v.y * 0.42) / 3.7, (v.z + v.y * 0.65) / 3.7)
          const gain = shell && !glow ? 6 : 1
          rgb.push(c.r * gain, c.g * gain, c.b * gain)
          v.fromBufferAttribute(m.geometry.attributes.normal, j).applyNormalMatrix(normalMatrix)
          normals.push(v.x, v.y, v.z)
        }
      }
      g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
      g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
      if (uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      g.setIndex(indices)
      g.computeBoundingSphere()
      cache.set(id, g)
    }
    o.remove(...list)
    o.add(
      new T.Mesh(g, glow ? emissive : shell ? (config.quality >= 2 ? skinPlate : skinLite) : steel),
    )
  }
}
function suit(index, paint, accent, w, chest, head, arms, legs, orbit, root) {
  const gold = '#e6ae62',
    dark = '#182944',
    trim = [0, 2, 6].includes(index) ? gold : ivory
  for (let s of [-1, 1]) {
    let a = arms[+(s > 0)],
      leg = legs[+(s > 0)]
    let bulky = index === 0 || index === 5
    leg.position.x *= bulky ? 1.27 : 1
    leg.rotation.z = s * 0.09
    a.rotation.z = s * (bulky ? 0.23 : 0.14)
    part(
      chest,
      pauldron,
      bulky ? ivory : paint,
      s * w * 0.44,
      0.19,
      0.31,
      w * 0.55,
      0.38,
      0.21,
    ).rotation.z = 0.32 * s
    for (let i = 0; i < 3; i++) {
      part(
        chest,
        mantle,
        i === 2 ? dark : iron,
        s * 0.148,
        -0.1 - i * 0.15,
        0.32,
        0.19,
        0.17,
        0.1,
      ).rotation.z = 0.2 * s
      lamp(
        a,
        i ? dark : accent,
        s * 0.09,
        0.028 - i * 0.059,
        0.356,
        0.24,
        0.024,
        0.024,
      ).rotation.z = s * 0.18
    }
    part(a, pauldron, trim, s * 0.09, 0.08, -0.02, bulky ? 0.45 : 0.31, 0.52, 0.38).rotation.z =
      -s * 0.43
    part(
      a,
      pauldron,
      index === 0 ? ivory : paint,
      s * 0.09,
      0.15,
      -0.025,
      bulky ? 0.46 : 0.32,
      0.49,
      0.39,
    ).rotation.z = -s * 0.43
    part(a, plate, dark, 0, -0.78, 0.24, 0.202, 0.11, 0.21).rotation.x = -0.45
    part(leg, pauldron, dark, 0, -0.86, 0.14, 0.216, 0.25, 0.31)
    part(leg, gem, trim, 0, -0.6, 0.263, 0.12, 0.29, 0.054)
    part(chest, plate, iron, s * 0.33, -0.56, 0, 0.16, 0.4, 0.29).rotation.z = 0.33 * s
    part(
      head,
      gem,
      index === 0 ? ivory : paint,
      s * 0.25,
      -0.106,
      0.314,
      0.102,
      0.21,
      0.084,
    ).rotation.z = -0.35 * s
    part(head, gem, trim, s * 0.16, 0.09, 0.363, 0.18, 0.049, 0.066).rotation.z = 0.25 * s
    if ([1, 3, 7].includes(index)) {
      for (let j = 0; j < 3; j++)
        part(
          chest,
          gem,
          j === 1 ? trim : paint,
          s * (0.55 + j * 0.14),
          0.29 - j * 0.22,
          -0.46,
          0.123,
          index === 1 ? 0.66 : 0.9,
          0.13,
        ).rotation.z = -s * (0.63 + j * 0.23)
      part(head, gem, paint, s * 0.31, 0.21, -0.11, 0.086, 0.42, 0.13).rotation.x = -0.78
    }
    if (index === 2 || index === 7) {
      part(
        chest,
        mantle,
        index === 7 ? dark : paint,
        s * 0.29,
        -0.83,
        -0.3,
        0.32,
        1.16,
        0.19,
      ).rotation.z = s * 0.32
      ring(orbit, trim, s * 1.14, 0.18, 0, 0.37).rotation.x = 0.26
    }
    if (index === 4)
      part(head, gem, gold, s * 0.34, 0.22, 0.08, 0.09, 0.43, 0.12).rotation.z = -s * 0.81
    if (index === 5) {
      part(chest, cube, iron, s * 0.64, 0.67, -0.41, 0.6, 0.47, 0.7)
      for (let j = -1; j <= 1; j++)
        lamp(chest, paint, s * 0.64 + j * 0.14, 0.7, -0.045, 0.07, 0.26, 0.05)
    }
    if (index === 6) {
      part(head, tube, dark, s * 0.138, 0, 0.405, 0.135, 0.12, 0.135).rotation.x = 1.57
      part(head, ball, accent, s * 0.138, 0, 0.467, 0.089, 0.089, 0.032, true)
    }
  }
  if (index === 0) {
    part(head, gem, paint, 0, 0.31, -0.1, 0.086, 0.35, 0.37)
    lamp(head, accent, 0, -0.1, 0.417, 0.048, 0.24, 0.04)
    part(chest, gem, gold, 0, 0.21, 0.522, 0.178, 0.248, 0.059)
    part(chest, gem, accent, 0, 0.21, 0.574, 0.09, 0.15, 0.032, true)
  }
  if (index === 7) part(head, helm, dark, 0, 0.064, -0.108, 0.46, 1.03, 0.45)
  if (index === 2) part(head, ball, '#ffd792', 0, 0, 0.43, 0.107, 0.107, 0.047, true)
  const closeup = !game || config.quality >= 2
  if (closeup) detailSuit(index, paint, accent, w, chest, head, arms, legs, trim)
  tailor(root, index, chest, arms, head, legs, w, paint, trim, accent, closeup)
  root.elbows = arms.map((a) => articulate(a, -0.42, 0.05))
  root.knees = legs.map((l) => articulate(l, -0.46, 0))
  for (const joint of [...root.elbows, ...root.knees])
    part(joint, plate, dark, 0, 0, 0, 0.155, 0.32, 0.155).rotation.z = 1.57
  root.ankles = root.knees.map((k) => articulate(k, -0.369, 0.083))
  bindSuit(root, [index, paint, accent, closeup].join('/'))
}

// Each plate belongs to a single moving joint. Keep vertices in local joint space,
// and bind with identity inverses so the shader uses the animated joint matrices.
function bindSuit(root, key) {
  const joints = []
  root.traverse((o) => {
    if (o.isGroup) joints.push(o)
  })
  const skeleton = new T.Skeleton(
    joints,
    joints.map(() => new T.Matrix4()),
  )
  root.suitSkeleton = skeleton
  for (const glow of [false, true]) {
    const id = 'skin/' + key + '/' + glow
    let g = cache.get(id)
    const xyz = [],
      normals = [],
      colors = [],
      ids = [],
      coords = [],
      weights = [],
      faces = []
    const v = vec(),
      n = new T.Matrix3()
    joints.forEach((joint, i) => {
      for (const mesh of [...joint.children]) {
        if (!mesh.isMesh || mesh.isSkinnedMesh || !!mesh.material.isMeshBasicMaterial !== glow)
          continue
        joint.remove(mesh)
        if (g) continue
        mesh.updateMatrix()
        n.getNormalMatrix(mesh.matrix)
        const { position, normal } = mesh.geometry.attributes,
          index = mesh.geometry.index,
          base = xyz.length / 3,
          c = mesh.material.color
        for (let j = 0; j < (index || position).count; j++)
          faces.push(base + (index ? index.getX(j) : j))
        for (let j = 0; j < position.count; j++) {
          v.fromBufferAttribute(position, j).applyMatrix4(mesh.matrix)
          xyz.push(v.x, v.y, v.z)
          v.fromBufferAttribute(normal, j).applyNormalMatrix(n)
          normals.push(v.x, v.y, v.z)
          colors.push(c.r, c.g, c.b)
          const uv = mesh.geometry.attributes.uv
          coords.push(uv ? uv.getX(j) : 0.5, uv ? uv.getY(j) : 0.5)
          ids.push(i, 0, 0, 0)
          weights.push(1, 0, 0, 0)
        }
      }
    })
    if (!g) {
      g = new T.BufferGeometry()
      for (const [name, values] of Object.entries({
        position: xyz,
        normal: normals,
        color: colors,
      }))
        g.setAttribute(name, new T.Float32BufferAttribute(values, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
      g.setAttribute('skinIndex', new T.Uint16BufferAttribute(ids, 4))
      g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
      g.setIndex(faces)
      cache.set(id, g)
    }
    const surface = new T.SkinnedMesh(g, glow ? emissive : steel)
    surface.bind(skeleton, new T.Matrix4())
    // Actor visibility is handled by the tactical camera before posing.
    surface.frustumCulled = false
    root.add(surface)
  }
}
function articulate(parent, y, z) {
  const joint = group(parent, 0, y, z)
  for (const piece of [...parent.children]) {
    if (piece === joint || piece.position.y > y) continue
    piece.position.sub(joint.position)
    joint.add(piece)
  }
  return joint
}
function detailSuit(index, paint, accent, w, chest, head, arms, legs, trim) {
  const graphite = '#121d32',
    brass = '#f5bd74'
  for (const s of [-1, 1]) {
    const arm = arms[+(s > 0)],
      leg = legs[+(s > 0)]
    // Layered vambraces, knuckles, vents and exposed joint bearings.
    part(arm, pauldron, graphite, s * 0.04, -0.66, 0.16, 0.227, 0.31, 0.235).rotation.x = -0.5
    part(arm, pauldron, paint, s * 0.064, -0.665, 0.185, 0.225, 0.25, 0.231).rotation.x = -0.5
    for (let j = 0; j < 4; j++) {
      part(
        arm,
        pauldron,
        j === 0 ? trim : iron,
        s * (j * 0.073 - 0.071),
        -0.9,
        0.386,
        0.044,
        0.142,
        0.056,
      )
      part(leg, plate, j % 2 ? iron : graphite, 0, -0.37 + j * 0.055, 0, 0.194, 0.04, 0.185)
    }
    part(leg, mantle, paint, 0, -0.73, 0.18, 0.192, 0.34, 0.112)
    lamp(leg, accent, 0, -0.73, 0.297, 0.038, 0.18, 0.022)
    part(leg, pauldron, iron, 0, -0.9, 0.288, 0.205, 0.19, 0.127)
    for (let j = 0; j < 3; j++) {
      part(
        chest,
        mantle,
        j === 0 ? trim : graphite,
        s * w * 0.77,
        0.205 - j * 0.078,
        0.365,
        0.118,
        0.046,
        0.058,
      ).rotation.z = s * 0.37
      part(
        head,
        cube,
        graphite,
        s * (0.192 + j * 0.033),
        0.195,
        0.315 - j * 0.034,
        0.02,
        0.128,
        0.045,
      ).rotation.z = -s * 0.13
    }
    part(head, tube, iron, s * 0.343, 0, 0.038, 0.125, 0.093, 0.125).rotation.z = 1.57
    part(head, tube, trim, s * 0.395, 0, 0.038, 0.095, 0.027, 0.095).rotation.z = 1.57
    part(head, tube, accent, s * 0.412, 0, 0.038, 0.061, 0.017, 0.061, true).rotation.z = 1.57
    // Eight different crest and backplate profiles.
    switch (index) {
      case 0:
        for (let j = 0; j < 3; j++)
          part(
            arm,
            mantle,
            j === 0 ? brass : ivory,
            s * (0.26 + j * 0.045),
            0.205 - j * 0.105,
            -0.03,
            0.25,
            0.18,
            0.37,
          ).rotation.z = -s * 0.49
        part(head, gem, brass, s * 0.262, 0.18, -0.074, 0.046, 0.32, 0.17).rotation.z = -s * 0.29
        break
      case 1:
        part(head, gem, graphite, s * 0.23, 0.025, 0.36, 0.225, 0.105, 0.066).rotation.z = s * 0.32
        part(head, gem, paint, s * 0.202, 0.034, 0.426, 0.163, 0.033, 0.019, true).rotation.z =
          s * 0.32
        break
      case 2:
        for (let k = 0; k < 4; k++)
          part(
            chest,
            gem,
            k === 3 ? brass : paint,
            s * (0.61 + k * 0.1),
            0.24 + k * 0.121,
            -0.27,
            0.09,
            0.39,
            0.15,
          ).rotation.z = -s * 0.54
        break
      case 3:
        lamp(arm, '#70ffbc', s * 0.1, 0.11, 0.371, 0.063, 0.21, 0.04)
        lamp(arm, '#70ffbc', s * 0.1, 0.11, 0.372, 0.203, 0.06, 0.04)
        part(chest, pauldron, ivory, s * 0.32, 0.1, -0.43, 0.31, 1, 0.25)
        break
      case 4:
        for (let j = 0; j < 3; j++)
          part(
            arm,
            gem,
            j === 1 ? brass : paint,
            s * 0.228,
            -0.62 - j * 0.086,
            0.037,
            0.09,
            0.085,
            0.43,
          ).rotation.x = -0.52
        break
      case 5:
        part(arm, plate, iron, s * 0.35, 0.18, 0, 0.31, 0.49, 0.31).rotation.x = 1.57
        for (let j = 0; j < 6; j++) {
          let a = (j * Math.PI) / 3
          part(
            arm,
            tube,
            graphite,
            s * 0.35 + Math.sin(a) * 0.172,
            0.18 + Math.cos(a) * 0.172,
            0.263,
            0.074,
            0.082,
            0.074,
          ).rotation.x = 1.57
        }
        break
      case 6:
        part(chest, tube, brass, s * 0.483, 0.58, -0.32, 0.106, 0.81, 0.106)
        lamp(chest, accent, s * 0.483, 1, -0.32, 0.084, 0.06, 0.084)
        break
      case 7:
        for (let j = 0; j < 3; j++)
          part(
            head,
            gem,
            j === 2 ? accent : paint,
            s * (0.26 + j * 0.07),
            0.38 - j * 0.086,
            -0.22,
            0.055,
            0.4,
            0.08,
            j === 2,
          ).rotation.z = -s * (0.24 + j * 0.19)
    }
  }
}
