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
const steel = new T.MeshStandardMaterial({
  vertexColors: true,
  metalness: 0.48,
  roughness: 0.39,
  flatShading: false,
})
const emissive = new T.MeshBasicMaterial({ vertexColors: true })
// Merge solid and emissive surfaces separately per moving joint. Cache only rig variants.
function bakeJoint(o, key) {
  let pieces = o.children.filter((m) => m.isMesh)
  for (const glow of [false, true]) {
    let list = pieces.filter((m) => !!m.material.isMeshBasicMaterial === glow)
    if (!list.length) continue
    let id = key + '/' + glow,
      g = cache.get(id)
    if (!g) {
      let xyz = [],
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
        for (let j = 0; j < (index || a).count; j++) {
          v.fromBufferAttribute(a, index ? index.getX(j) : j).applyMatrix4(m.matrix)
          xyz.push(v.x, v.y, v.z)
          rgb.push(c.r, c.g, c.b)
          v.fromBufferAttribute(
            m.geometry.attributes.normal,
            index ? index.getX(j) : j,
          ).applyNormalMatrix(normalMatrix)
          normals.push(v.x, v.y, v.z)
        }
      }
      g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
      g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
      cache.set(id, g)
    }
    o.remove(...list)
    o.add(new T.Mesh(g, glow ? emissive : steel))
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
  const joints = []
  root.traverse((o) => {
    if (o.isGroup) joints.push(o)
  })
  joints.forEach((o, i) => bakeJoint(o, [index, paint, accent, i].join('/')))
}
