// Cross sections of a swept panel. Row coordinates are height, half-span,
// centre depth, leading edge relief and sweep at the tips.
function panel(rows) {
  const divisions = handheld ? 6 : 16
  const pos = [],
    uv = [],
    faces = []
  rows.forEach(([y, w, z, d, cant], i) => {
    for (let j = 0; j <= divisions; j++) {
      const u = (2 * j) / divisions - 1,
        a = Math.abs(u),
        k = i * (divisions + 1) + j
      pos.push(w * u, y + cant * a, z - d * (a * 0.3 + u * u * 0.7))
      uv.push(j / divisions, i / (rows.length - 1))
      if (i && j) faces.push(k - divisions - 2, k - divisions - 1, k, k - divisions - 2, k, k - 1)
    }
  })
  // The reverse is visible on a moving coat tail.
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}
const glass = panel([
  [-0.215, 0.215, 0.413, 0.069, 0.115],
  [-0.1, 0.34, 0.468, 0.174, 0.106],
  [0.05, 0.352, 0.475, 0.186, 0.111],
  [0.115, 0.299, 0.423, 0.178, 0.095],
])
const optic = panel([
  [-0.047, 0.313, 0.478, 0.145, 0.118],
  [0.018, 0.325, 0.48, 0.155, 0.077],
  [0.023, 0.282, 0.476, 0.114, 0.077],
])
const crown = panel([
  [0.051, 0.361, 0.483, 0.206, 0.113],
  [0.113, 0.357, 0.466, 0.201, 0.108],
  [0.238, 0.294, 0.39, 0.152, 0.09],
  [0.39, 0.141, 0.211, 0.072, -0.009],
])
const cuirass = panel([
  [-0.092, 0.68, 0.425, 0.221, 0.163],
  [0.026, 0.92, 0.553, 0.273, 0.17],
  [0.249, 0.99, 0.538, 0.334, 0.112],
  [0.389, 0.82, 0.375, 0.163, 0.055],
  [0.42, 0.48, 0.267, 0.091, 0.041],
])
const fascia = panel([
  [-0.048, 0.77, 0.545, 0.21, 0.167],
  [-0.013, 0.86, 0.559, 0.224, 0.167],
  [0.04, 0.872, 0.578, 0.216, 0.164],
])
const lappet = panel([
  [-1, 0.098, 0.115, 0.053, 0.127],
  [-0.704, 0.163, 0.069, 0.086, 0.029],
  [-0.22, 0.16, 0.01, 0.092, 0],
  [0, 0.12, 0, 0.045, 0],
])
const greave = panel([
  [-0.244, 0.126, 0.212, 0.04, 0.04],
  [-0.164, 0.171, 0.289, 0.094, 0.041],
  [0.024, 0.19, 0.321, 0.102, 0.047],
  [0.191, 0.178, 0.281, 0.09, 0.03],
  [0.275, 0.117, 0.194, 0.043, -0.03],
])
function tailor(root, index, chest, arms, head, legs, w, paint, trim, accent, closeup) {
  const heavy = index === 0 || index === 5,
    plated = index === 0 ? ivory : paint
  const carbon = '#101e34',
    burnished = '#ae7a41',
    highlight = '#eafcff'
  const tall = heavy ? 1.29 : 1.48
  root.rise = 1.015 * (tall - 1)
  head.scale.setScalar(index === 5 ? 0.72 : heavy ? 0.78 : 0.746)
  head.position.y = 0.761
  chest.scale.set(heavy ? 0.935 : 0.908, 1.095, 0.972)
  part(head, glass, '#060f1f', 0, 0, 0, 1, 1, 1)
  part(head, optic, accent, 0, 0, 0, 1, 1, 1, true)
  part(head, crown, plated, 0, 0, 0, 1, 1, 1)
  part(head, optic, highlight, 0, -0.001, 0.005, 0.82, 0.59, 1, true)
  part(chest, cuirass, plated, 0, 0, 0, w * 1.1, 1, 1)
  part(chest, fascia, trim, 0, 0, 0, w * 1.07, 1, 1)
  part(chest, gem, carbon, 0, 0.172, 0.574, 0.18, 0.219, 0.049)
  part(chest, gem, trim, 0, 0.172, 0.61, 0.143, 0.18, 0.037)
  part(chest, gem, accent, 0, 0.172, 0.637, 0.098, 0.14, 0.028, true)
  part(chest, gem, highlight, 0, 0.172, 0.656, 0.036, 0.1, 0.019, true)
  part(chest, mantle, carbon, 0, -0.465, 0, w * 0.79, 0.265, 0.371)
  part(chest, plate, trim, 0, -0.468, 0.368, 0.116, 0.066, 0.126).rotation.x = 1.57
  root.fins = []
  for (let j = 0; j < 2; j++) {
    const s = j ? 1 : -1,
      arm = arms[j],
      leg = legs[j]
    leg.position.y = 1.03 + root.rise
    leg.scale.set(heavy ? 1.08 : 0.948, tall, heavy ? 1.05 : 0.95)
    arm.scale.set(heavy ? 0.984 : 0.898, heavy ? 1.13 : 1.223, 0.94)
    arm.position.y = 0.247
    part(leg, greave, plated, 0, -0.674, 0.013, 1, 0.869, 1)
    part(leg, gem, trim, 0, -0.52, 0.314, 0.126, 0.157, 0.06)
    part(leg, gem, carbon, 0, -0.53, 0.353, 0.083, 0.108, 0.04)
    part(leg, gem, accent, 0, -0.53, 0.381, 0.035, 0.079, 0.021, true)
    part(leg, mantle, plated, s * 0.148, -0.167, 0.048, 0.127, 0.38, 0.219).rotation.z = s * 0.128
    // Articulated split tails, different cuts on the hovering and grounded suits.
    const tail = group(chest, s * (heavy ? 0.34 : 0.28), -0.355, -0.355)
    const end = group(tail, 0, -0.539, 0)
    root.fins.push([tail, end])
    const length = [0.89, 0.83, 1.18, 0.81, 0.94, 0.49, 0.61, 1.13][index]
    tail.scale.set(heavy ? 1.7 : 1.43, length, 1)
    for (const section of [tail, end]) {
      part(section, lappet, section === end ? paint : carbon, 0, 0, 0, 1, 0.631, 1)
      part(
        section,
        lappet,
        section === end ? paint : carbon,
        0,
        0,
        -0.017,
        1,
        0.631,
        1,
      ).rotation.y = Math.PI
      part(section, gem, trim, s * 0.132, -0.297, 0.01, 0.019, 0.299, 0.031)
    }
    if (!closeup) continue
    part(head, mantle, trim, s * 0.237, -0.134, 0.346, 0.058, 0.309, 0.072).rotation.z = -s * 0.49
    part(head, gem, carbon, s * 0.105, -0.221, 0.393, 0.076, 0.117, 0.032).rotation.z = s * 0.23
    part(head, gem, trim, s * 0.323, 0.19, 0.023, 0.034, 0.251, 0.083).rotation.x = -0.64
    for (let k = 0; k < 3; k++) {
      const x = s * (0.044 + k * 0.034)
      part(
        head,
        gem,
        k === 0 ? accent : iron,
        x,
        -0.241 + k * 0.01,
        0.411,
        0.012,
        0.072,
        0.019,
        k === 0,
      ).rotation.z = -s * 0.23
      part(
        arm,
        mantle,
        k ? carbon : trim,
        s * 0.124,
        0.127 - k * 0.059,
        0.35,
        0.132,
        0.042,
        0.053,
      ).rotation.z = -s * 0.29
      part(leg, pauldron, k === 0 ? trim : carbon, 0, -0.788 + k * 0.04, 0.268, 0.116, 0.033, 0.037)
    }
    part(arm, gem, trim, s * 0.101, -0.655, 0.424, 0.135, 0.182, 0.032)
    part(arm, gem, carbon, s * 0.101, -0.655, 0.453, 0.102, 0.141, 0.029)
    part(arm, gem, accent, s * 0.101, -0.655, 0.48, 0.041, 0.09, 0.022, true)
    part(leg, mantle, carbon, 0, -0.941, 0.18, 0.214, 0.163, 0.263)
    part(leg, mantle, plated, 0, -0.909, 0.237, 0.195, 0.139, 0.203)
    part(leg, pauldron, burnished, s * 0.17, -0.163, 0.254, 0.049, 0.22, 0.036).rotation.z =
      s * 0.45
    if (index === 0 || index === 5) {
      part(arm, plate, burnished, s * 0.242, 0.119, 0.362, 0.144, 0.061, 0.144).rotation.x = 1.57
      part(arm, plate, carbon, s * 0.242, 0.119, 0.392, 0.118, 0.06, 0.118).rotation.x = 1.57
      part(arm, gem, accent, s * 0.242, 0.119, 0.432, 0.043, 0.084, 0.016, true)
    }
  }
}
// Secondary motion is evaluated from the simulation clock. No physics step or
// additional draw submissions are needed on devices using the compact rig.
function settle(root, t, stride, swing, lift, stun, walk, follow) {
  const { chest, arms, legs, index, head } = root.rig
  const air = index === 2 || index === 7
  const breathe = Math.sin(t * 2.47 + index * 0.43)
  const lean = stun ? 0 : follow
  const weight = stun ? 0.16 : index === 5 ? 0.068 : 0.032
  const crouch = weight + 0.059 * swing + 0.029 * lift
  chest.position.y += root.rise - crouch
  chest.rotation.y += stride * 0.35 - lean * 0.49 + 0.05 * breathe
  chest.rotation.z -= lean * 0.12
  head.rotation.y -= 0.51 * chest.rotation.y
  head.rotation.x -= 0.38 * chest.rotation.x + 0.042 * breathe
  chest.position.z = 0.136 * swing + 0.077 * lift
  for (let j = 0; j < 2; j++) {
    const s = j ? 1 : -1
    const knee = root.knees[j],
      leg = legs[j],
      foot = root.ankles[j]
    const pulse = Math.sin(t * 2.6 + j * 0.56)
    const [tail, end] = root.fins[j]
    tail.rotation.set(
      0.23 + 0.077 * pulse + (walk ? 0.56 : 0) + 0.38 * lift + 0.28 * swing,
      0.19 * s,
      0.24 * s - s * 0.039 * pulse,
    )
    end.rotation.x =
      0.11 + 0.125 * Math.sin(t * 2.6 + j * 0.56 - 1.2) + lift * 0.39 - s * 0.42 * stride
    const wing = root.wings[j]
    if (wing) {
      wing.rotation.z =
        -s * ((index === 3 ? 0.83 : 0.33) + pulse * 0.094 + lift * 0.64 + 0.24 * swing)
      wing.rotation.x = -0.25 + 0.23 * breathe - 0.43 * lift
    }
    leg.rotation.x -= crouch * 1.26 + s * 0.091
    leg.rotation.y = s * 0.16
    leg.position.y = 1.03 + root.rise - crouch
    knee.rotation.x += 2.36 * crouch
    foot.rotation.x = air ? 0.38 + 0.15 * pulse : -(leg.rotation.x + knee.rotation.x) * 0.82
    foot.rotation.z = -leg.rotation.z
    arms[j].rotation.z += s * (0.039 * breathe + 0.111 * lift)
    root.elbows[j].rotation.x -= 0.142 + 0.062 * pulse + 0.376 * Math.max(0, -lean)
    if (air) {
      leg.rotation.x += s * 0.23 + 0.069 * pulse
      arms[j].rotation.z += s * 0.119 * breathe
    }
    if (index === 4) arms[j].rotation.x += s * 0.26 * lean
    if (index === 3) arms[j].rotation.y += s * 0.23 * lift
  }
}
