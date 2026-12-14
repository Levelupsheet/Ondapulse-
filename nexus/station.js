const plating = new T.TextureLoader().load('data:image/png;base64,@deck')
plating.colorSpace = T.SRGBColorSpace
plating.wrapS = plating.wrapT = T.RepeatWrapping
plating.repeat.set(10, 5)
plating.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
const deckMesh = new T.Mesh(
  new T.PlaneGeometry(map.width, map.height),
  new T.MeshStandardMaterial({
    map: plating,
    color: '#96bde8',
    metalness: 0.32,
    roughness: 0.59,
    bumpMap: config.quality > 1 ? plating : null,
    bumpScale: 0.14,
  }),
)
deckMesh.rotation.x = -Math.PI / 2
function deckScene(floor) {
  floor.add(deckMesh)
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
      for (let j = 0; j < 4; j++) {
        part(floor, plate, iron, x + j * s, -1.9 + j * 0.35, z, 1.33, 4, 2)
        lamp(floor, j === 3 ? c : iron, x + j * s, 0.15 + j * 0.35, z, 0.25, 0.12, 2.42)
      }
    }
    ring(floor, c, s * map.core, 0.08, 0, 3.5)
  }
  for (let i = 0; i < 48; i++) {
    let a = (i * Math.PI) / 24
    lamp(
      floor,
      i % 4 ? '#624588' : '#ffdc95',
      5.48 * Math.sin(a),
      0.058,
      5.48 * Math.cos(a),
      0.12,
      0.04,
      i % 4 ? 0.2 : 0.72,
    ).rotation.y = a
  }
}
