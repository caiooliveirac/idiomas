// Protótipo descartável da pesquisa #123 (missão #122, t1).
// Mede no Chromium headless (SwiftShader) o motor atual da Altstadt (src/views/world3d/engine.ts)
// nos modos leve/alto e compara técnicas candidatas sem alterar src/ nem package.json.
//
// Uso:
//   npm run dev -- --host 127.0.0.1 --port 5173
//   PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/world/proto-122/bench.mjs
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')

const ORIGIN = process.env.PROTO_ORIGIN || 'http://127.0.0.1:5173'
const KTX2_DIR = process.env.KTX2_DIR || '/tmp/pkg-audit-123'
const SHOTS_DIR = 'docs/evidencias/issue-123'
const REPORT_PATH = 'docs/pesquisa/issue-122-medidas.json'

mkdirSync(SHOTS_DIR, { recursive: true })
mkdirSync('docs/pesquisa', { recursive: true })

const PROFILES = {
  desktop: { viewport: { width: 960, height: 600 }, deviceScaleFactor: 1 },
  mobile: { viewport: { width: 390, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
}

// Cenários comparados sobre a mesma câmera panorâmica da praça da Altstadt.
const SCENARIOS = [
  { id: 'baseline-leve', profiles: ['desktop', 'mobile'], shot: ['desktop', 'mobile'] },
  { id: 'baseline-alta', profiles: ['desktop', 'mobile'], shot: ['desktop'] },
  { id: 'cand-agx-shadow1024', profiles: ['desktop', 'mobile'], shot: ['desktop', 'mobile'] },
  { id: 'cand-csm', profiles: ['desktop', 'mobile'], shot: ['desktop'] },
  { id: 'cand-agx-smaa', profiles: ['desktop', 'mobile'], shot: ['desktop'] },
  { id: 'cand-ktx2', profiles: ['desktop', 'mobile'], shot: [] },
  { id: 'cand-instancing', profiles: ['desktop', 'mobile'], shot: [] },
]

function median(arr) {
  const s = [...arr].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

function p95(arr) {
  const s = [...arr].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(s.length * 0.95))]
}

async function runInPage({ scenario, profile }) {
  const [{ createEngine }, world, city] = await Promise.all([
    import('/src/views/world3d/engine.ts'),
    import('/src/lib/world/worlds.ts'),
    import('/src/lib/game/city.ts'),
  ])

  const input = { due: 0, newCards: 0, beast: null, quests: null, combos: [], leech: null }
  const canvas = document.querySelector('canvas')
  const w = world.DE_WORLD
  const t0 = performance.now()
  const engine = await createEngine({
    canvas,
    world: w,
    stations: city.stations(input),
    placed: world.placeNpcs(w, city.npcs('de', input)),
    avatar: 'man',
    accent: '#8e3b2a',
    base: '/',
    beastAlive: true,
    onNear: () => {},
    onInteract: () => {},
    onReady: info => { window.__ready = info },
  })

  const debug = canvas.__w3d
  const { scene, renderer, THREE, info, P, C } = debug
  P.x = 0; P.z = 7.5; P.yaw = Math.PI
  C.tx = 0; C.tz = 2

  const findSun = () => {
    let found = null
    scene.traverse(o => { if (o.isDirectionalLight) found = o })
    return found
  }

  let extra = {}
  let csm = null
  let cleanupExtra = () => {}

  // Enquadramento fixo dentro da praça aberta (sem telhado obstruindo):
  // mostra jogador, chafariz, paralelepípedo, árvores, NPCs e fila norte (Stadtarchiv..Bäckerei).
  const applyCam = (camera) => {
    camera.fov = 50
    camera.position.set(7.8, 4.4, 10.6)
    camera.lookAt(-3.2, 2.0, -5.0)
    camera.updateProjectionMatrix()
    if (csm) csm.update()
  }
  debug.view = applyCam

  if (scenario === 'baseline-leve') {
    engine.setQuality('leve')
    debug.post(false)
  } else if (scenario === 'baseline-alta') {
    engine.setQuality('alta')
    // No desktop o motor liga EffectComposer (MSAA 4x + GTAO + Bloom); no mobile fica sem pós (como no motor real).
    debug.post(profile === 'desktop')
  } else if (scenario === 'cand-agx-shadow1024') {
    engine.setQuality('leve')
    debug.post(false)
    renderer.toneMapping = THREE.AgXToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    const sun = findSun()
    if (sun) {
      sun.castShadow = true
      sun.shadow.map?.dispose()
      sun.shadow.map = null
      sun.shadow.mapSize.set(1024, 1024)
      Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 90 })
      sun.shadow.camera.updateProjectionMatrix()
      sun.shadow.radius = 2
    }
    scene.traverse(o => {
      if (o.isMesh && o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material]
        mats.forEach(m => { m.needsUpdate = true })
      }
    })
  } else if (scenario === 'cand-csm') {
    const { CSM } = await import('/node_modules/three/examples/jsm/csm/CSM.js')
    engine.setQuality('leve')
    debug.post(false)
    renderer.toneMapping = THREE.AgXToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    const sun = findSun()
    const lightDir = new THREE.Vector3(-0.4, -0.8, -0.45).normalize()
    if (sun) {
      lightDir.copy(sun.position).negate().normalize()
      sun.castShadow = false
      sun.intensity = 0
    }
    const cam = new THREE.PerspectiveCamera(50, canvas.clientWidth / (canvas.clientHeight || 1), 0.1, 400)
    applyCam(cam)
    // Aguarda um frame para capturar a câmera real usada no render
    let realCam = null
    debug.view = (c) => { realCam = c; applyCam(c) }
    await new Promise(ok => requestAnimationFrame(ok))
    csm = new CSM({
      maxFar: 65,
      cascades: 3,
      mode: 'practical',
      parent: scene,
      shadowMapSize: 1024,
      lightDirection: lightDir,
      camera: realCam || cam,
      lightIntensity: 3.1,
    })
    csm.lights.forEach(l => { l.color.set('#ffe9c9'); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.035 })
    const matsSeen = new Set()
    scene.traverse(o => {
      if (!o.isMesh || !o.material) return
      const mats = Array.isArray(o.material) ? o.material : [o.material]
      for (const m of mats) {
        if (m.isMeshStandardMaterial && !matsSeen.has(m)) {
          matsSeen.add(m)
          csm.setupMaterial(m)
          m.needsUpdate = true
        }
      }
    })
    debug.view = applyCam
    extra.csm_cascades = 3
    extra.csm_shadow_map_size = 1024
    extra.csm_materials_patched = matsSeen.size
    cleanupExtra = () => { csm?.dispose() }
  } else if (scenario === 'cand-agx-smaa') {
    const [{ EffectComposer }, { RenderPass }, { SMAAPass }, { OutputPass }] = await Promise.all([
      import('/node_modules/three/examples/jsm/postprocessing/EffectComposer.js'),
      import('/node_modules/three/examples/jsm/postprocessing/RenderPass.js'),
      import('/node_modules/three/examples/jsm/postprocessing/SMAAPass.js'),
      import('/node_modules/three/examples/jsm/postprocessing/OutputPass.js'),
    ])
    engine.setQuality('leve')
    debug.post(false)
    renderer.toneMapping = THREE.AgXToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    const sun = findSun()
    if (sun) {
      sun.castShadow = true
      sun.shadow.map?.dispose()
      sun.shadow.map = null
      sun.shadow.mapSize.set(1024, 1024)
      sun.shadow.radius = 2
    }
    scene.traverse(o => {
      if (o.isMesh && o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material]
        mats.forEach(m => { m.needsUpdate = true })
      }
    })
    let comp = null
    const origRender = renderer.render.bind(renderer)
    renderer.render = (sc, cam) => {
      if (sc === scene) {
        if (!comp) {
          const v = new THREE.Vector2()
          renderer.getSize(v)
          const rt = new THREE.WebGLRenderTarget(v.x, v.y, { type: THREE.HalfFloatType })
          comp = new EffectComposer(renderer, rt)
          comp.setPixelRatio(renderer.getPixelRatio())
          comp.setSize(v.x, v.y)
          comp.addPass(new RenderPass(scene, cam))
          comp.addPass(new SMAAPass())
          comp.addPass(new OutputPass())
        }
        renderer.render = origRender
        comp.render()
        renderer.render = wrappedRender
      } else {
        origRender(sc, cam)
      }
    }
    const wrappedRender = renderer.render
    cleanupExtra = () => { renderer.render = origRender; comp?.dispose() }
  } else if (scenario === 'cand-ktx2') {
    const { KTX2Loader } = await import('/node_modules/three/examples/jsm/loaders/KTX2Loader.js')
    engine.setQuality('leve')
    debug.post(false)
    const ktx2 = new KTX2Loader()
    ktx2.setTranscoderPath('/__basis/')
    ktx2.detectSupport(renderer)
    const tKtx = performance.now()
    const [tc, tn, tr] = await Promise.all([
      ktx2.loadAsync('/__ktx2/cobble-c-etc1s.ktx2'),
      ktx2.loadAsync('/__ktx2/cobble-n-uastc.ktx2'),
      ktx2.loadAsync('/__ktx2/cobble-r-etc1s.ktx2'),
    ])
    const transcodeMs = performance.now() - tKtx
    for (const [t, isColor] of [[tc, true], [tn, false], [tr, false]]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.repeat.set((w.W - 2) / 1.4, (w.D - 6) / 1.4)
      t.anisotropy = 8
      t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace
      t.needsUpdate = true
    }
    // Aplica no mesh da praça (PlaneGeometry em y === 0.01)
    let patched = false
    scene.traverse(o => {
      if (o.isMesh && Math.abs(o.position.y - 0.01) < 1e-4 && o.material?.isMeshStandardMaterial) {
        o.material.map?.dispose()
        o.material.normalMap?.dispose()
        o.material.roughnessMap?.dispose()
        o.material.map = tc
        o.material.normalMap = tn
        o.material.roughnessMap = tr
        o.material.aoMap = tr
        o.material.needsUpdate = true
        patched = true
      }
    })
    extra.ktx2_patched = patched
    extra.ktx2_load_and_transcode_ms = Number(transcodeMs.toFixed(1))
    extra.ktx2_gpu_formats = {
      astc: !!ktx2.workerConfig?.astcSupported,
      bc7: !!ktx2.workerConfig?.bc7Supported,
      dxt: !!ktx2.workerConfig?.dxtSupported,
      etc1: !!ktx2.workerConfig?.etc1Supported,
      etc2: !!ktx2.workerConfig?.etc2Supported,
      pvrtc: !!ktx2.workerConfig?.pvrtcSupported,
    }
    extra.ktx2_color_format = tc.format
    extra.ktx2_normal_format = tn.format
    cleanupExtra = () => { ktx2.dispose() }
  } else if (scenario === 'cand-instancing') {
    const { mergeGeometries } = await import('/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js')
    engine.setQuality('leve')
    debug.post(false)
    // Agrupa meshes estáticos sem textura por assinatura de material (cor + flatShading + emissive)
    // usando mergeGeometries, reproduzindo o batching estático de postes, bancos, árvores, arena e props.
    scene.updateMatrixWorld(true)
    const buckets = new Map()
    const toHide = []
    const isBatchable = (o) => {
      if (!o.isMesh || o.isSkinnedMesh || Array.isArray(o.material)) return false
      const g = o.geometry
      const mat = o.material
      if (!g || !mat || !mat.isMeshStandardMaterial || mat.map || mat.normalMap || mat.roughnessMap) return false
      const vcount = g.attributes?.position?.count || 0
      if (vcount > 4000) return false // pula Stadtarchiv único
      return true
    }
    scene.traverse(o => {
      if (!isBatchable(o)) return
      const key = `${o.material.color?.getHexString()}|${o.material.flatShading ? 1 : 0}|${o.material.roughness?.toFixed(2)}|${o.material.metalness?.toFixed(2)}|${o.material.emissive?.getHexString() || '0'}|${o.material.side}|${o.material.transparent ? 1 : 0}`
      if (!buckets.has(key)) buckets.set(key, [])
      buckets.get(key).push(o)
    })
    let mergedMeshes = 0
    let mergedGroups = 0
    const created = []
    for (const list of buckets.values()) {
      if (list.length < 2) continue
      const geos = []
      for (const m of list) {
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
        g.applyMatrix4(m.matrixWorld)
        // Normaliza atributos para permitir merge limpo
        for (const attr of Object.keys(g.attributes)) {
          if (attr !== 'position' && attr !== 'normal') g.deleteAttribute(attr)
        }
        if (!g.getAttribute('normal')) g.computeVertexNormals()
        geos.push(g)
      }
      const merged = mergeGeometries(geos, false)
      geos.forEach(g => g.dispose())
      if (!merged) continue
      const sample = list[0]
      const mesh = new THREE.Mesh(merged, sample.material)
      mesh.castShadow = sample.castShadow
      mesh.receiveShadow = sample.receiveShadow
      scene.add(mesh)
      created.push(mesh)
      list.forEach(m => { m.visible = false; toHide.push(m) })
      mergedMeshes += list.length
      mergedGroups++
    }
    extra.merged_groups = mergedGroups
    extra.meshes_collapsed = mergedMeshes
    extra.draw_calls_saved_theoretical = mergedMeshes - mergedGroups
    cleanupExtra = () => {
      created.forEach(m => { scene.remove(m); m.geometry.dispose() })
      toHide.forEach(m => { m.visible = true })
    }
  }

  info.autoReset = false
  const gl = canvas.getContext('webgl2')
  // Força sincronização GPU (SwiftShader) após cada quadro para medir custo real em ms/quadro,
  // evitando o enfileiramento assíncrono que reporta falsos 16,7 ms (60 fps) em headless.
  const syncFrame = async () => {
    await new Promise(ok => requestAnimationFrame(ok))
    if (gl) {
      gl.finish()
      // readPixels de 1×1 garante drenagem completa do pipeline ANGLE/SwiftShader
      const px = new Uint8Array(4)
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
    }
  }
  // Aquecimento: 2 quadros sincronizados para compilar shaders e criar render targets
  await syncFrame()
  await syncFrame()
  const readyAndWarmMs = performance.now() - t0

  // Medição sincronizada: 8 quadros (ou teto de 12s para cenários pesados em software)
  const times = []
  let prev = performance.now()
  const start = prev
  while (times.length < 8) {
    await syncFrame()
    const now = performance.now()
    times.push(now - prev)
    prev = now
    if (times.length >= 4 && now - start > 12000) break
  }

  const draws = info.render.calls
  const triangles = info.render.triangles
  const textures = info.memory.textures
  const geometries = info.memory.geometries
  const ext = gl?.getExtension('WEBGL_debug_renderer_info')
  const gpuRenderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : (gl ? gl.getParameter(gl.RENDERER) : 'unknown')

  // Captura opcional via toDataURL antes do dispose
  const wantShot = window.__wantShot === true
  let shotDataUrl = null
  if (wantShot) {
    await new Promise(ok => requestAnimationFrame(ok))
    shotDataUrl = canvas.toDataURL('image/jpeg', 0.84)
  }

  // Micro-benchmark A* em grade 0,5 m sobre colliders(DE_WORLD) (apenas 1 vez, em baseline-leve desktop)
  let astarBench = null
  if (scenario === 'baseline-leve' && profile === 'desktop') {
    const col = world.colliders(w)
    const cell = 0.5
    const nx = Math.ceil(w.W / cell)
    const nz = Math.ceil(w.D / cell)
    const tBuild0 = performance.now()
    const grid = new Uint8Array(nx * nz)
    for (let gz = 0; gz < nz; gz++) {
      const wz = -w.D / 2 + (gz + 0.5) * cell
      for (let gx = 0; gx < nx; gx++) {
        const wx = -w.W / 2 + (gx + 0.5) * cell
        const [rx, rz] = world.resolve(w, col, wx, wz, 0.45)
        if (Math.hypot(rx - wx, rz - wz) > 0.05) grid[gz * nx + gx] = 1
      }
    }
    const buildMs = performance.now() - tBuild0

    const runAstar = (sx, sz, tx, tz) => {
      const toG = (x, z) => [Math.max(0, Math.min(nx - 1, Math.floor((x + w.W / 2) / cell))), Math.max(0, Math.min(nz - 1, Math.floor((z + w.D / 2) / cell)))]
      const [x0, z0] = toG(sx, sz)
      const [x1, z1] = toG(tx, tz)
      const startI = z0 * nx + x0
      const goalI = z1 * nx + x1
      const gScore = new Float32Array(nx * nz).fill(1e9)
      const fScore = new Float32Array(nx * nz).fill(1e9)
      const came = new Int32Array(nx * nz).fill(-1)
      const closed = new Uint8Array(nx * nz)
      const heap = [startI]
      gScore[startI] = 0
      fScore[startI] = Math.hypot(x1 - x0, z1 - z0)
      const dirs = [[-1, 0, 1], [1, 0, 1], [0, -1, 1], [0, 1, 1], [-1, -1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [1, 1, 1.414]]
      let expanded = 0
      while (heap.length) {
        let bi = 0
        for (let i = 1; i < heap.length; i++) if (fScore[heap[i]] < fScore[heap[bi]]) bi = i
        const cur = heap[bi]
        heap[bi] = heap[heap.length - 1]
        heap.pop()
        if (cur === goalI) {
          let steps = 0
          for (let c = cur; c !== -1; c = came[c]) steps++
          return { found: true, steps, expanded }
        }
        if (closed[cur]) continue
        closed[cur] = 1
        expanded++
        const cx = cur % nx
        const cz = (cur - cx) / nx
        for (const [dx, dz, cost] of dirs) {
          const xx = cx + dx
          const zz = cz + dz
          if (xx < 0 || xx >= nx || zz < 0 || zz >= nz) continue
          const ni = zz * nx + xx
          if (closed[ni] || grid[ni]) continue
          const ng = gScore[cur] + cost
          if (ng < gScore[ni]) {
            came[ni] = cur
            gScore[ni] = ng
            fScore[ni] = ng + Math.hypot(x1 - xx, z1 - zz)
            heap.push(ni)
          }
        }
      }
      return { found: false, steps: 0, expanded }
    }

    const queries = [
      [0, 7.5, -19, -10], // spawn → Stadtarchiv
      [-19, -10, 17, -10], // Stadtarchiv → Funkhaus
      [-14, 10.4, 21, 7], // Klinikum → Arena
      [0, 7.5, 0, -10], // spawn → Apotheke (contorna o chafariz)
    ]
    const qTimes = []
    let lastRes = null
    for (let rep = 0; rep < 25; rep++) {
      for (const q of queries) {
        const tq = performance.now()
        lastRes = runAstar(...q)
        qTimes.push(performance.now() - tq)
      }
    }
    astarBench = {
      grid_cells: nx * nz,
      cell_m: cell,
      grid_bytes: grid.byteLength,
      build_ms: Number(buildMs.toFixed(2)),
      query_median_ms: Number(qTimes.sort((a, b) => a - b)[Math.floor(qTimes.length / 2)].toFixed(3)),
      query_p95_ms: Number(qTimes[Math.floor(qTimes.length * 0.95)].toFixed(3)),
      sample_result: lastRes,
    }
  }

  cleanupExtra()
  engine.dispose()

  return {
    renderer: gpuRenderer,
    quality: engine.quality() + '/' + debug.post(),
    ready_ms: window.__ready?.ms ?? null,
    warm_ms: Math.round(readyAndWarmMs),
    frames: times.length,
    times_ms: times.map(t => Number(t.toFixed(2))),
    draws,
    triangles,
    textures,
    geometries,
    canvas: [canvas.width, canvas.height],
    js_heap_mb: performance.memory ? Number((performance.memory.usedJSHeapSize / 1024 / 1024).toFixed(2)) : null,
    extra,
    astar: astarBench,
    shotDataUrl,
  }
}

async function runCase(browser, profileName, scenarioObj) {
  const ctx = await browser.newContext(PROFILES[profileName])
  // Bloqueia /world/hd para garantir paridade com o kit do repo (sem depender de /dados/world)
  await ctx.route('**/world/hd/**', r => r.fulfill({ status: 404, body: '' }))
  await ctx.route(ORIGIN + '/__proto122', r => r.fulfill({
    contentType: 'text/html',
    body: '<meta name="viewport" content="width=device-width,initial-scale=1">'
      + '<style>html,body{margin:0;height:100%;overflow:hidden}canvas{display:block;width:100vw;height:100vh}</style>'
      + '<canvas></canvas>',
  }))
  // Serve transcoder Basis do node_modules/three e KTX2 de teste (sem alterar public/)
  await ctx.route(ORIGIN + '/__basis/*', r => {
    const f = r.request().url().split('/__basis/')[1].split('?')[0]
    const p = join('/work/repo/node_modules/three/examples/jsm/libs/basis', f)
    if (!existsSync(p)) return r.fulfill({ status: 404 })
    return r.fulfill({
      contentType: f.endsWith('.wasm') ? 'application/wasm' : 'text/javascript',
      body: readFileSync(p),
    })
  })
  await ctx.route(ORIGIN + '/__ktx2/*', r => {
    const f = r.request().url().split('/__ktx2/')[1].split('?')[0]
    const p = join(KTX2_DIR, f)
    if (!existsSync(p)) return r.fulfill({ status: 404 })
    return r.fulfill({ contentType: 'application/octet-stream', body: readFileSync(p) })
  })

  const page = await ctx.newPage()
  page.setDefaultTimeout(120000)
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  await page.goto(ORIGIN + '/__proto122', { waitUntil: 'domcontentloaded' })
  const wantShot = scenarioObj.shot.includes(profileName)
  await page.evaluate(w => { window.__wantShot = w }, wantShot)
  const res = await page.evaluate(runInPage, { scenario: scenarioObj.id, profile: profileName })
  await ctx.close()
  if (errors.length) throw new Error(errors.join('\n'))

  let shotFile = null
  if (res.shotDataUrl) {
    shotFile = `${SHOTS_DIR}/altstadt-${scenarioObj.id}-${profileName}.jpg`
    writeFileSync(shotFile, Buffer.from(res.shotDataUrl.split(',')[1], 'base64'))
  }
  const { shotDataUrl: _drop, times_ms: times, ...rest } = res
  const frameMed = Number(median(times).toFixed(1))
  const frameP95 = Number(p95(times).toFixed(1))
  const fpsMed = Number((1000 / frameMed).toFixed(2))
  const row = {
    ...rest,
    fps_median: fpsMed,
    frame_ms_median: frameMed,
    frame_ms_p95: frameP95,
    shot: shotFile,
  }
  console.log(`[${profileName}] ${scenarioObj.id}:`, JSON.stringify({
    fps_median: row.fps_median,
    frame_ms_median: row.frame_ms_median,
    draws: row.draws,
    triangles: row.triangles,
    textures: row.textures,
    geometries: row.geometries,
    extra: row.extra,
  }))
  return row
}

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'],
  })
  const report = {
    meta: {
      issue: 123,
      mission: 122,
      date: new Date().toISOString(),
      chromium: browser.version(),
      webgl_software_swiftshader: true,
      nota: 'Medições no Chromium headless com WebGL por software (ANGLE/SwiftShader, sem GPU). FPS absoluto não equivale a aparelho físico; usar ratios relativos, draw calls, triângulos e deltas de ms/quadro.',
    },
    profiles: { desktop: {}, mobile: {} },
    astar_2d_grid: null,
  }

  try {
    for (const sc of SCENARIOS) {
      for (const prof of sc.profiles) {
        const row = await runCase(browser, prof, sc)
        if (row.astar) report.astar_2d_grid = row.astar
        delete row.astar
        report.profiles[prof][sc.id] = row
      }
    }
  } finally {
    await browser.close()
  }

  // Anexa auditoria de pacotes e KTX2 se geradas
  if (existsSync('/tmp/pkg-sizes.json')) {
    report.packages_kb = JSON.parse(readFileSync('/tmp/pkg-sizes.json', 'utf8'))
  }
  if (existsSync('/tmp/ktx2-audit.json')) {
    report.ktx2_kit_textures = JSON.parse(readFileSync('/tmp/ktx2-audit.json', 'utf8'))
  }

  writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2) + '\n', 'utf8')
  console.log('SALVO:', REPORT_PATH)
}

main().catch(e => { console.error(e); process.exit(1) })
