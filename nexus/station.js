const plating = new T.TextureLoader().load('data:image/webp;base64,@deck')
const induction = new T.TextureLoader().load('data:image/webp;base64,@reactor')
for (const tex of [plating, induction]) {
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = Math.min(config.quality > 1 ? 8 : 2, renderer.capabilities.getMaxAnisotropy())
}
plating.wrapS = plating.wrapT = T.MirroredRepeatWrapping
plating.repeat.set(12, 6)
function deckSurface(map, color) {
  const soft = new T.MeshLambertMaterial({ map, color })
  const hard = new T.MeshStandardMaterial({
    map,
    color,
    roughness: 0.66,
    metalness: 0.18,
    bumpMap: map,
    bumpScale: 0.17,
    roughnessMap: map,
  })
  return [soft, hard]
}
// World-aligned surface detail is shared by dock panels, barriers and structures.
const shellMap = plating.clone()
shellMap.repeat.set(1, 1)
shellMap.needsUpdate = true
const skinPlate = new T.MeshStandardMaterial({
  map: shellMap,
  vertexColors: true,
  metalness: 0.29,
  roughness: 0.53,
  bumpMap: shellMap,
  bumpScale: 0.09,
})
const skinLite = new T.MeshLambertMaterial({ map: shellMap, vertexColors: true })
const surfaces = deckSurface(plating, '#9dbbe7'),
  centers = deckSurface(induction, '#fafaff')
const deckMesh = new T.Mesh(new T.PlaneGeometry(map.width, map.height), surfaces[0])
deckMesh.rotation.x = -Math.PI / 2
const padGeo = new T.PlaneGeometry(11.2, 11.2)
const pads = [0, -map.spawn, map.spawn].map((x) => {
  const pad = new T.Mesh(padGeo, centers[0])
  pad.rotation.x = -Math.PI / 2
  pad.position.set(x, 0.028, 0)
  return pad
})
// Limit the shadow camera to the local fight. Long views retain contact shadows.
renderer.shadowMap.type = T.PCFSoftShadowMap
scene.add(light.target)
light.shadow.bias = -0.00035
light.shadow.normalBias = 0.04
const shadowCamera = light.shadow.camera
Object.assign(shadowCamera, { left: -22, right: 22, bottom: -22, top: 22, near: 1, far: 110 })
shadowCamera.updateProjectionMatrix()
function lightArena(f) {
  const real = config.quality >= 2 && !overview && resolution >= 0.9
  const level = Number(config.quality >= 2)
  deckMesh.material = surfaces[level]
  deckMesh.receiveShadow = real
  for (const pad of pads) {
    pad.material = centers[level]
    pad.receiveShadow = real
  }
  renderer.shadowMap.enabled = light.castShadow = real
  if (real) {
    const n = Math.min(renderer.capabilities.maxTextureSize, config.quality === 3 ? 2048 : 1024)
    if (light.shadow.mapSize.x !== n) {
      light.shadow.map?.dispose()
      light.shadow.map = null
      light.shadow.mapSize.set(n, n)
    }
    light.target.position.set(Math.round(f.x), 0, Math.round(f.z))
    light.position.copy(light.target.position).add(vec(27, 36, 17))
  } else {
    light.position.set(5, 10, 6)
    light.target.position.set(0, 0, 0)
  }
}
function deckScene(floor) {
  floor.add(deckMesh, ...pads)
  for (let s of [-1, 1]) {
    let c = teamColor(s < 0 ? 0 : 1)
    for (let j of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        let x = s * (7 + i * 4.4)
        lamp(floor, iron, x, 0.025, j * 5.65, 4.3, 0.04, 0.3)
        lamp(floor, c, x, 0.05, j * 5.65, 3.89, 0.021, 0.06)
        for (let k = 0; k < 3; k++)
          lamp(floor, '#7993a8', x + k * 0.26, 0.01, j * 6.2, 0.1, 0.02, 0.51).rotation.y =
            -0.45 * j * s
        part(floor, plate, black, x, -1, j * 32, 2.15, 1.9, 2)
        part(floor, cube, iron, x, -1.4, j * 34, 2.3, 1, 2.9)
        lamp(floor, '#ffc37e', x, -0.83, j * 35, 1.7, 0.21, 0.14)
      }
      for (let x of [9, 25, 44]) {
        lamp(floor, '#7ab0cf', s * x, 0.02, j * 1, 0.19, 0.02, 2.4).rotation.y = -0.66 * j * s
      }
      for (let x of map.towers) {
        ring(floor, c, x * s, 0.045, 0, 2.1)
        part(floor, plate, black, x * s, -0.19, 0, 2.25, 0.44, 2.25)
      }
      for (let x of [7, 17, 27, 37, 47]) {
        lamp(floor, '#ceb57d', s * x, 0.02, j * 25, 8, 0.02, 0.085)
        lamp(floor, '#ceb57d', s * x, 0.02, j * 23, 8, 0.02, 0.085)
      }
    }
    for (let i = 0; i < 12; i++) {
      let x = s * (60.8 + (i % 3)),
        z = (i - 5.5) * 5
      part(floor, cube, black, x, -3, z, 5, 6, 4.9)
      // Docking locks and service ribs framing the raised spawn platform.
      part(floor, plate, iron, x, -0.4, z, 2.32, 1.6, 2.54)
      part(floor, plate, black, x, 0.46, z, 1.87, 0.16, 2.04)
      for (let j = -2; j <= 2; j++) {
        part(floor, cube, '#566a86', x, 0.56, z + j * 0.63, 2.65, 0.16, 0.46)
        lamp(floor, j === 0 ? c : iron, x, 0.651, z + j * 0.63, 2.37, 0.025, 0.12)
      }
      for (let sign of [-1, 1]) {
        part(floor, cube, '#c79661', x + sign * 1.52, 0.69, z, 0.16, 0.15, 3.16)
        lamp(floor, '#ffcf82', x + sign * 1.52, 0.8, z, 0.1, 0.08, 0.74)
      }
    }
    ring(floor, c, s * map.core, 0.08, 0, 3.5)
  }
  // Recessed power feeds along each play lane.
  for (const side of [-1, 1]) {
    const c = teamColor(side < 0 ? 0 : 1)
    for (const j of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const x = side * (7.9 + 4.1 * i)
        part(floor, cube, black, x, 0.015, j * 4.92, 4, 0.05, 0.4)
        part(floor, cube, iron, x, 0.05, j * 4.92, 3.86, 0.055, 0.25)
        lamp(floor, i % 3 ? c : '#ffbf74', x, 0.087, j * 4.92, 2.97, 0.017, 0.053)
        part(floor, cube, iron, x + 1.77, 0.085, j * 4.92, 0.28, 0.11, 0.49)
      }
    }
  }
}
