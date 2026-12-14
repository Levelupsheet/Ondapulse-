// Optional desktop edition. No boot-time requests until the user enables the pack.
// Mobile builds do not contain this module or the texture index.
const hdFiles = HD_MANIFEST
const hdTotal = hdFiles.reduce((n, f) => n + f.bytes, 0)
const hdInline = $('hd-inline')
const hdMB = (hdTotal / 1e6).toFixed(2)
const hdStore = 'nexus-hd-' + hdFiles.map((f) => f.hash.slice(0, 5)).join('')
const hdAvailable =
  !handheld &&
  renderer.capabilities.maxTextureSize >= 3072 &&
  !!window.crypto?.subtle &&
  (!!hdInline || location.protocol !== 'file:')
let hdJob = null,
  hdReady = false,
  hdNote = '',
  hdBytes = 0,
  hdSky = null
function hdOptions() {
  if (!hdAvailable || game) return ''
  return (
    '<div class="hdChooser"><b>Desktop graphics</b><span id="hdMessage" role="status"></span>' +
    button('Enable HD', hdToggle, 'hdAction') +
    '</div>'
  )
}
function hdStatus() {
  const text = $('hdMessage')
  const action = document.querySelector('.hdAction')
  if (text && action) {
    action.textContent = hdJob
      ? 'Cancel'
      : hdReady
        ? 'Remove HD'
        : hdInline
          ? 'Enable HD'
          : 'Download HD'
    text.textContent = hdJob
      ? 'Preparing ' + Math.floor((100 * hdBytes) / hdTotal) + '%'
      : hdNote ||
        (hdReady
          ? 'Active on High and Ultra'
          : (hdInline ? 'Included · ' : hdMB + ' MB · ') + 'High and Ultra materials')
  }
  const key = document.querySelector('.hdShortcut')
  if (key)
    key.textContent = hdJob
      ? 'HD ' + Math.floor((100 * hdBytes) / hdTotal) + '%'
      : hdReady
        ? 'HD ✓'
        : 'HD'
}
function hdControl() {
  if (!hdAvailable) return ''
  return button('HD', settings, 'hdShortcut')
}
async function hdToggle() {
  if (hdJob) {
    hdJob.abort()
    return
  }
  if (hdReady) {
    save('hd', false)
    hdReady = false
    hdNote = ''
    hdStatus()
    if (!hdInline && window.caches) await caches.delete(hdStore).catch(() => {})
    // Release textures, their decoded image sources and renderer program caches together.
    location.reload()
    return
  }
  installHD(false)
}
function hdBoot() {
  if (!hdAvailable) return
  hdStatus()
  if (load('hd', !!hdInline) && !navigator.connection?.saveData) installHD(true)
}
function interruptHD() {
  if (hdJob) hdJob.abort()
}
async function installHD(restore) {
  if (hdJob || hdReady || !hdAvailable || game) return
  const job = new AbortController(),
    signal = job.signal
  hdJob = job
  hdBytes = 0
  hdNote = ''
  hdStatus()
  const assets = {}
  let cacheHD
  try {
    if (!hdInline && window.caches) cacheHD = await caches.open(hdStore).catch(() => null)
    for (const file of hdFiles) {
      signal.throwIfAborted()
      const url = '/nexus-hd/' + file.hash + '/' + file.name + '.png'
      let bytes, cached
      if (hdInline) {
        const contents = $(file.name + '-source').textContent
        const data = atob(contents)
        const buf = new Uint8Array(data.length)
        for (let i = 0; i < buf.length; i++) buf[i] = data.charCodeAt(i)
        bytes = buf.buffer
      } else {
        cached = await cacheHD?.match(url)
        if (restore && !cached) throw Error('Reinstall HD to restore missing files.')
        const response = cached || (await fetch(url, { signal, cache: 'no-store' }))
        if (!response.ok || response.headers.get('Content-Type') !== 'image/png')
          throw Error('Asset unavailable')
        bytes = await response.arrayBuffer()
      }
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (v) =>
        v.toString(16).padStart(2, '0'),
      ).join('')
      if (bytes.byteLength !== file.bytes || file.hash !== digest) {
        await cacheHD?.delete(url)
        throw Error('Asset verification failed')
      }
      signal.throwIfAborted()
      if (!cached && cacheHD)
        await cacheHD
          .put(url, new Response(bytes, { headers: { 'Content-Type': 'image/png' } }))
          .catch(() => {
            cacheHD = null
          })
      const img = new Image()
      const source = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
      img.src = source
      try {
        await img.decode()
      } finally {
        URL.revokeObjectURL(source)
      }
      signal.throwIfAborted()
      const texture = new T.Texture(img)
      assets[file.name] = texture
      if (file.name.endsWith('-color') || file.name === 'sky') texture.colorSpace = T.SRGBColorSpace
      if (file.name === 'sky') texture.mapping = T.EquirectangularReflectionMapping
      else {
        texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
        texture.wrapS = texture.wrapT = T.RepeatWrapping
        if (file.name.startsWith('deck-')) texture.repeat.set(10, 6)
      }
      texture.needsUpdate = true
      hdBytes += file.bytes
      hdStatus()
      await new Promise((done) => setTimeout(done, 0))
    }
    signal.throwIfAborted()
    if (game) throw Error('Game already started')
    applyHD(assets)
    hdReady = true
    if (!restore && config.quality < 2) {
      selectTier(2)
      save('cfg', config)
    }
    if (cacheHD || hdInline) save('hd', true)
    else hdNote = 'Active for this session only'
    if (!game) showcase()
    if ($('hdMessage')) settings()
    resize()
  } catch (err) {
    for (const texture of Object.values(assets)) texture.dispose()
    save('hd', false)
    hdNote = signal.aborted
      ? 'Cancelled · Standard graphics'
      : restore
        ? 'Reinstall HD to restore files.'
        : 'HD unavailable · Retry or use standard'
    if (!restore && cacheHD) await caches.delete(hdStore).catch(() => {})
  } finally {
    hdJob = null
    hdStatus()
  }
}
function applyHD(assets) {
  function install(mat, name, tint, strength, metal) {
    mat.map = assets[name + '-color']
    mat.color.set(tint)
    mat.bumpMap = null
    mat.normalMap = assets[name + '-normal']
    mat.normalScale.setScalar(strength)
    mat.roughnessMap = mat.metalnessMap = mat.aoMap = assets[name + '-surface']
    mat.aoMapIntensity = 0.52
    mat.roughness = 1
    mat.metalness = metal
    mat.envMapIntensity = name === 'suit' ? 1.19 : name === 'dock' ? 0.92 : 0.55
    mat.needsUpdate = true
  }
  install(surfaces[1], 'deck', '#98a5bf', 1.08, 0.66)
  install(centers[1], 'reactor', '#fffaff', 0.75, 0.68)
  install(liftSurface, 'lift', '#e6ecff', 0.7, 0.62)
  install(skinPlate, 'dock', '#aaafbb', 0.78, 0.65)
  install(polished, 'suit', '#ffffff', 0.56, 0.83)
  illuminate(surfaces[1], 'deck')
  illuminate(centers[1], 'reactor')
  illuminate(liftSurface, 'lift')
  hdSky = assets.sky
  scene.environment = hdSky
  if (!game) {
    renderer.initTexture(hdSky)
    renderer.initTexture(polished.map)
  }
}
function updateHD() {
  const use = hdReady && config.quality >= 2
  scene.environment = use ? hdSky : null
  if (use && game) {
    currentHD.value = config.calm ? 0 : game.time
    hostileHD.value.set(teamColor(1))
    for (const p of pads) if (p.position.x !== 0) p.material = liftSurface
  }
}
const liftSurface = new T.MeshStandardMaterial()

// Reuse the standard material's lighting pass. Recesses and reflected energy
// are computed in deck coordinates, with no extra buffers or full-screen pass.
const currentHD = { value: 0 },
  hostileHD = { value: new T.Color(red) }
function illuminate(mat, kind) {
  mat.customProgramCacheKey = () => kind
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.hdPhase = currentHD
    shader.uniforms.hdHostile = hostileHD
    const position =
      kind === 'deck'
        ? `
      vec2 p=(vMapUv/vec2(10.,6.)-.5)*vec2(120.,64.);
      vec2 q=abs(p);
      float rim=min(length(q),length(q-vec2(54.,0.))+.52);
      float spill=abs(q.y-5.27);
      float rail=(1.-smoothstep(.24,1.75,spill))*smoothstep(4.5,6.,q.x)*(1.-smoothstep(48.,50.,q.x));
      float ao=.43+.57*smoothstep(5.42,6.12,rim);
      float shadow=length(max(abs(q-vec2(14.,9.))-vec2(6.,2.5),vec2(0.)));
      float pattern=.78+.22*cos(.58*q.x+hdPhase*2.1);
      vec3 team=mix(vec3(.015,.68,1.),hdHostile,step(0.,p.x));
      outgoingLight*=ao*(.34+.66*smoothstep(.0,1.4,shadow))*(.6+.4*smoothstep(.0,3.,q.y));
      outgoingLight+=team*(.093*rail*pattern+.013*exp(-abs(rim-5.58)*2.2));
    `
        : `
      vec2 p=vMapUv*2.-1.;
      float r=length(p);
      if(r>${kind === 'reactor' ? '.99' : '.883'})discard;
      float inner=abs(r-${kind === 'reactor' ? '.458' : '.635'});
      float outer=abs(r-${kind === 'reactor' ? '.742' : '.858'});
      float diode=(.68+.32*sin(3.*hdPhase+p.x*6.+p.y*3.));
      float halo=exp(-27.*inner)*diode+.39*exp(-29.*outer);
      outgoingLight*=.74+.24*smoothstep(.05,.78,r);
      outgoingLight+=vec3(.016,.227,.48)*halo+vec3(.028,.017,.096)*exp(-5.*r);
    `
    shader.fragmentShader =
      'uniform float hdPhase;uniform vec3 hdHostile;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        position + '\n#include <opaque_fragment>',
      )
  }
}
// Segmented perimeter housings are batched into the normal station cells.
function hdTrim(floor) {
  if (!hdReady || config.quality < 2) return ''
  for (const x of [-map.spawn, 0, map.spawn]) {
    const r = x ? 4.953 : 5.552
    for (let i = 0; i < 48; i++) {
      const a = (i * Math.PI) / 24,
        fin = i % 4 === 0,
        s = Math.sin(a),
        c = Math.cos(a)
      const section = (d, y, w, h, l, color, lit = false) => {
        part(floor, cube, color, x + s * d, y, c * d, w, h, l, lit).rotation.y = a
      }
      section(r, 0.042, r * 0.127, 0.116, 0.209, fin ? '#ae8650' : '#243654')
      if (fin) {
        section(r - 0.306, 0.087, 0.369, 0.157, 0.95, '#8c6745')
        section(r - 0.339, 0.162, 0.215, 0.046, 0.62, '#172337')
        section(r - 0.34, 0.189, 0.072, 0.014, 0.37, '#ffce78', true)
        part(
          floor,
          plate,
          '#49566a',
          x + s * (r - 0.682),
          0.188,
          c * (r - 0.682),
          0.116,
          0.058,
          0.116,
        )
      } else {
        section(r + 0.014, 0.106, 0.47, 0.021, 0.053, i % 2 ? '#6cefff' : '#5b87be', true)
      }
    }
  }
  return 'hd/'
}
