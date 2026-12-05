// Pacote cego da missão #141 (parte t5, issue #199).
// Captura e mede as candidatas da Campanha alemã com letras sorteadas (X, Y, Z) que não dizem o fornecedor.
//
//   node scripts/world/cego_199.mjs [IDIOMAS_WORLD_DIR]
//
// Sem argumento usa o pacote da t4 em docs/evidencias/issue-167/pacote. O roteiro sobe o Vite (gancho de
// depuração do motor) e o server/static.mjs (modelos), abre a Campanha pelo menu e grava tudo em CEGO_OUT.
// A correspondência letra → candidata fica só em CHAVE-NAO-ABRIR.json; nada que este roteiro imprime ou grava
// fora da chave a revela. CEGO_ETAPAS=fotos,video,medidas,prancha escolhe as etapas (padrão: todas).
// CEGO_FOTOS=frente,34,rosto,distancia,praca refaz só algumas fotos. CEGO_ORIGIN e CEGO_ASSETS reaproveitam servidores já abertos.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash, randomInt } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { cpus, loadavg, tmpdir, totalmem, release } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const worldDir = resolve(process.argv[2] || process.env.IDIOMAS_WORLD_DIR || join(repo, 'docs/evidencias/issue-167/pacote'))
const out = resolve(process.env.CEGO_OUT || join(repo, 'docs/evidencias/issue-141/cego'))
const stages = new Set((process.env.CEGO_ETAPAS || 'fotos,video,medidas,prancha').split(','))
const seed = 'altstadt-141'
const lapFrames = Number(process.env.CEGO_QUADROS || 120) // quadros do percurso de referência
const letters = ['X', 'Y', 'Z']
const contract = JSON.parse(readFileSync(join(repo, 'src/lib/world/pilot-contract.json'), 'utf8'))
mkdirSync(out, { recursive: true })
const say = line => console.log(new Date().toISOString().slice(11, 19), line)

// ---------------------------------------------------------------- chave do sorteio

// Rótulos de integração da t4 (parâmetro ?piloto=). A letra cega é sorteada de novo aqui.
const routes = ['X', 'Y', 'Z']
const keyPath = join(out, 'CHAVE-NAO-ABRIR.json')
function loadKey() {
  if (existsSync(keyPath)) return JSON.parse(readFileSync(keyPath, 'utf8'))
  const pool = [...routes]
  for (let i = pool.length - 1; i > 0; i--) { const j = randomInt(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]] }
  const key = {
    aviso: 'NÃO ABRIR antes de a avaliação cega (t6) estar registrada. Só a consolidação (t7) revela esta chave.',
    sorteio: { metodo: 'Fisher–Yates com crypto.randomInt (Node)', quando: new Date().toISOString() },
    comoLer: 'letra cega → rótulo de integração da t4 (?piloto=). A rota de cada rótulo está em docs/evidencias/issue-141/integracao.md.',
    chave: Object.fromEntries(letters.map((letter, i) => [letter, { piloto: pool[i] }])),
  }
  writeFileSync(keyPath, JSON.stringify(key, null, 2) + '\n')
  return key
}
const key = loadKey()
const sha = data => createHash('sha256').update(data).digest('hex')

/** Lê o GLB servido para a letra: bytes, texturas embutidas e triângulos de todas as peças. */
function glbFacts(letter) {
  const label = key.chave[letter].piloto
  const manifestFile = join(worldDir, `hd/piloto-141/${label.toLowerCase()}/manifest.json`)
  if (!existsSync(manifestFile)) return null
  const entry = JSON.parse(readFileSync(manifestFile, 'utf8')).candidates[label]
  const data = readFileSync(join(worldDir, entry.file))
  assert.equal(sha(data), entry.sha256, 'GLB diferente do manifesto')
  const jsonLength = data.readUInt32LE(12)
  const gltf = JSON.parse(data.subarray(20, 20 + jsonLength).toString('utf8'))
  const images = (gltf.images || []).map(image => ({ mime: image.mimeType, bytes: gltf.bufferViews[image.bufferView]?.byteLength ?? 0 }))
  let triangles = 0, primitives = 0
  for (const mesh of gltf.meshes || []) for (const p of mesh.primitives) {
    primitives++
    triangles += (p.indices !== undefined ? gltf.accessors[p.indices].count : gltf.accessors[p.attributes.POSITION].count) / 3
  }
  key.chave[letter].sha256 = entry.sha256
  writeFileSync(keyPath, JSON.stringify(key, null, 2) + '\n')
  return {
    entry,
    facts: {
      glbBytes: data.length,
      texturasBytes: images.reduce((sum, image) => sum + image.bytes, 0),
      texturasNoArquivo: images.length,
      formatosDeTextura: [...new Set(images.map(image => image.mime))],
      triangulosTodasAsPecas: triangles,
      primitivasNoArquivo: primitives,
      materiais: (gltf.materials || []).length,
      ossos: Math.max(0, ...(gltf.skins || []).map(skin => skin.joints.length)),
      clipes: (gltf.animations || []).map(a => a.name).sort(),
      extensoes: gltf.extensionsUsed || [],
    },
  }
}

// ---------------------------------------------------------------- servidores

const children = []
async function waitFor(url, ms = 60000) {
  const end = Date.now() + ms
  for (;;) {
    try { if ((await fetch(url)).status < 500) return } catch { /* ainda subindo */ }
    if (Date.now() > end) throw new Error('servidor não respondeu: ' + url)
    await new Promise(ok => setTimeout(ok, 300))
  }
}
async function servers() {
  if (process.env.CEGO_ORIGIN && process.env.CEGO_ASSETS) return { origin: process.env.CEGO_ORIGIN, assets: process.env.CEGO_ASSETS }
  const vitePort = 5199, staticPort = 3199
  children.push(spawn(process.execPath, ['server/static.mjs'], { cwd: repo, stdio: 'ignore', env: { ...process.env, IDIOMAS_WORLD_DIR: worldDir, PORT: String(staticPort) } }))
  children.push(spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(vitePort), '--strictPort'], { cwd: repo, stdio: 'ignore' }))
  const origin = `http://127.0.0.1:${vitePort}`, assets = `http://127.0.0.1:${staticPort}`
  await Promise.all([waitFor(origin + '/'), waitFor(assets + '/world/CREDITS.md')])
  return { origin, assets }
}

// ---------------------------------------------------------------- código que roda na página

/** Instala o controle de câmera, pose e visibilidade sobre o gancho de depuração do motor (só no Vite dev). */
function install() {
  const canvas = document.querySelector('main[lang="de"] canvas[role="img"]')
  const debug = canvas.__w3d
  const THREE = debug.THREE
  const rigs = debug.pilot || []
  const home = rigs.map(rig => ({ x: rig.root.position.x, z: rig.root.position.z, yaw: rig.root.rotation.y }))
  const overlay = () => debug.npcs()[0]?.name.parent
  const gl = debug.renderer.getContext()
  const cego = window.__cego = {
    spec: null, frame: 0, rigs,
    /** Espera o próximo quadro do motor já desenhado; o código seguinte ainda vê o buffer do canvas. */
    next() {
      const from = cego.frame
      return new Promise(ok => {
        const tick = () => (cego.frame > from ? ok() : requestAnimationFrame(tick))
        requestAnimationFrame(tick)
      })
    },
    /**
     * Fixa o estado, espera os quadros assentarem e lê o canvas logo depois de um desenho direto da cena.
     * (No SwiftShader, ler o canvas com antialias ou depois do pós-processamento não termina: as capturas usam o perfil de toque.)
     */
    async shoot(spec, settle, type, quality) {
      cego.spec = spec
      for (let i = 0; i < settle; i++) await cego.next()
      return new Promise(ok => {
        cego.grab = camera => {
          cego.grab = null
          // O motor desce sozinho para o Leve depois de ~180 quadros lentos: sem sombra, a captura é recusada e refeita.
          if (!debug.renderer.shadowMap.enabled) return ok(null)
          debug.renderer.render(debug.scene, camera)
          ok(canvas.toDataURL(type, quality))
        }
      })
    },
    finish() {
      // Só gl.finish(): no SwiftShader, readPixels num canvas com antialias não termina e a cerca fenceSync demora minutos.
      gl.finish()
    },
  }
  const setPose = (rig, pose) => {
    for (const [name, action] of Object.entries(rig.actions)) {
      const p = pose[name]
      if (!p) { action.stop(); continue }
      action.stopFading(); action.stopWarping()
      action.enabled = true; action.paused = false
      action.play()
      action.setEffectiveTimeScale(1)
      action.setEffectiveWeight(p.w)
      const duration = action.getClip().duration
      action.time = action.loop === THREE.LoopOnce ? Math.min(p.t, duration - 1e-3) : p.t % duration
    }
    rig.mixer.update(0)
  }
  debug.view = camera => {
    cego.frame++
    const s = cego.spec
    if (!s) return
    // Só a candidata aparece: o avatar, os moradores do kit comum e as etiquetas ficam ocultos nas capturas.
    debug.me.root.visible = !!s.jogo
    for (const n of debug.npcs()) n.rig.root.visible = !!s.jogo
    const ui = overlay()
    if (ui) ui.visible = !!s.jogo
    rigs.forEach((rig, i) => {
      const place = s.lugar?.[i]
      rig.root.visible = s.visiveis ? s.visiveis.includes(i) : true
      rig.root.position.set(place ? place.x : home[i].x, 0, place ? place.z : home[i].z)
      rig.root.rotation.y = place ? place.yaw : home[i].yaw
      if (s.pose) setPose(rig, s.pose)
      rig.root.updateWorldMatrix(true, true)
    })
    if (s.foco) {
      debug.P.x = s.foco[0]; debug.P.z = s.foco[1]; debug.P.vx = debug.P.vz = 0; debug.P.target = null
      debug.C.tx = s.foco[0]; debug.C.tz = s.foco[1]
      debug.me.root.position.set(s.foco[0], 0, s.foco[1])
    }
    if (s.post !== undefined) debug.post(s.post)
    camera.fov = s.cam.fov
    camera.position.set(...s.cam.pos)
    camera.lookAt(...s.cam.look)
    camera.updateProjectionMatrix()
    cego.grab?.(camera)
  }
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  return {
    moradores: rigs.map(rig => ({ ...rig.root.userData.look })),
    duracoes: rigs[0] ? Object.fromEntries(Object.entries(rigs[0].actions).map(([k, a]) => [k, a.getClip().duration])) : {},
    renderizador: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    fornecedorGl: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
    webgl: gl.getParameter(gl.VERSION),
    dpr: window.devicePixelRatio,
  }
}

/** Triângulos, primitivas e memória de textura estimada (RGBA8 com mipmaps) do que está na cena. */
function census(index) {
  const { __w3d: debug } = document.querySelector('main[lang="de"] canvas[role="img"]')
  const slots = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap']
  const texBytes = t => {
    const image = t.image || {}
    const w = image.width || image.videoWidth || 0, h = image.height || image.videoHeight || 0
    const perPixel = t.type === 1016 /* HalfFloat */ ? 8 : 4
    return Math.round(w * h * perPixel * (t.generateMipmaps || (t.mipmaps?.length ?? 0) > 1 ? 4 / 3 : 1))
  }
  const count = (root, visibleOnly) => {
    const textures = new Map()
    let triangles = 0, primitives = 0, largest = 0
    const each = o => {
      if (!o.isMesh && !o.isSprite) return
      if (o.isMesh) {
        const g = o.geometry
        triangles += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1)
        primitives++
      }
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) for (const slot of slots) {
        const t = m?.[slot]
        if (t?.isTexture && !textures.has(t.source.uuid)) {
          textures.set(t.source.uuid, texBytes(t))
          largest = Math.max(largest, t.image?.width || 0, t.image?.height || 0)
        }
      }
    }
    if (visibleOnly) root.traverseVisible(each); else root.traverse(each)
    return { triangulos: Math.round(triangles), primitivas: primitives, texturas: textures.size, maiorTexturaPx: largest, memoriaTexturaBytes: [...textures.values()].reduce((a, b) => a + b, 0) }
  }
  const scene = count(debug.scene, true)
  for (const t of [debug.scene.background, debug.scene.environment]) if (t?.isTexture) {
    const image = t.image || {}
    scene.memoriaTexturaBytes += Math.round((image.width || 0) * (image.height || 0) * (t.type === 1016 ? 8 : 4) * 4 / 3)
    scene.texturas++
  }
  const rigs = debug.pilot || []
  const group = { traverse: fn => rigs.forEach(r => r.root.traverse(fn)), traverseVisible: fn => rigs.forEach(r => r.root.traverseVisible(fn)) }
  return {
    cena: scene,
    personagem: rigs[index] ? count(rigs[index].root, true) : null,
    seisMoradores: rigs.length ? count(group, true) : null,
    todasAsPecas: rigs[index] ? count(rigs[index].root, false) : null,
  }
}

/** Percurso de referência: volta pela praça com a câmera de jogo (pitch 0,42 rad, braço 8,5 m, 50°). */
async function lap({ frames, warm, post }) {
  const cego = window.__cego
  const { __w3d: debug } = document.querySelector('main[lang="de"] canvas[role="img"]')
  debug.info.autoReset = false
  const at = i => {
    const u = i / frames, a = u * Math.PI * 2
    const x = 6.5 * Math.sin(a), z = 7.2 + 3.4 * Math.cos(a), yaw = 0.9 * Math.sin(a)
    const h = Math.sin(0.42) * 8.5, r = Math.cos(0.42) * 8.5
    return { jogo: true, post, foco: [x, z], cam: { fov: 50, pos: [x + Math.sin(yaw) * r, 1.4 + h, z + Math.cos(yaw) * r], look: [x, 1.3, z] } }
  }
  for (let i = 0; i < warm; i++) { cego.spec = at(0); await cego.next(); cego.finish() }
  console.log('cego percurso aquecido')
  const times = [], calls = [], triangles = []
  let prev = performance.now()
  for (let i = 0; i < frames; i++) {
    cego.spec = at(i)
    await cego.next()
    cego.finish()
    const now = performance.now()
    times.push(now - prev); prev = now
    calls.push(debug.info.render.calls); triangles.push(debug.info.render.triangles)
  }
  const sorted = [...times].sort((a, b) => a - b)
  const pct = p => sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * p) - 1)]
  const total = times.reduce((a, b) => a + b, 0)
  const mean = list => list.reduce((a, b) => a + b, 0) / list.length
  const round = (v, d = 2) => Number(v.toFixed(d))
  return {
    quadros: frames,
    fpsMedio: round(frames * 1000 / total),
    fps1PorCento: round(1000 / pct(0.99)),
    msMediana: round(pct(0.5), 1), msP95: round(pct(0.95), 1), msP99: round(pct(0.99), 1),
    drawCallsMedia: Math.round(mean(calls)), drawCallsPico: Math.max(...calls),
    triangulosMedia: Math.round(mean(triangles)), triangulosPico: Math.max(...triangles),
    sombra: debug.renderer.shadowMap.enabled, pos: debug.post(),
    canvas: [debug.renderer.domElement.width, debug.renderer.domElement.height],
    memoria: { geometrias: debug.info.memory.geometries, texturas: debug.info.memory.textures },
  }
}

// ---------------------------------------------------------------- roteiro de câmera (igual para todas as letras)

const SPOT = { x: 0, z: 6.2 } // lugar da personagem nas fotos: praça aberta, casas do norte ao fundo
const IDLE = { idle: { t: 0.4, w: 1 } }
const hero = (index, yaw = 0, x = SPOT.x, z = SPOT.z) => ({ visiveis: [index], lugar: { [index]: { x, z, yaw } }, foco: [x, z] })
const ROW = { x: 0, z: 4.5 } // os seis moradores ficam em fila em z = 4,5 (engine.ts)
const shots = index => ({
  frente: { size: [720, 960], spec: { ...hero(index), pose: IDLE, cam: { fov: 30, pos: [SPOT.x, 1.0, SPOT.z + 4.3], look: [SPOT.x, 0.88, SPOT.z] } } },
  34: { size: [720, 960], spec: { ...hero(index), pose: IDLE, cam: { fov: 30, pos: [SPOT.x + Math.sin(0.7) * 4.3, 1.0, SPOT.z + Math.cos(0.7) * 4.3], look: [SPOT.x, 0.88, SPOT.z] } } },
  rosto: { size: [720, 720], spec: { ...hero(index), pose: IDLE, cam: { fov: 20, pos: [SPOT.x + 0.22, 1.56, SPOT.z + 1.75], look: [SPOT.x, 1.52, SPOT.z] } } },
  distancia: { size: [720, 405], spec: { ...hero(index), pose: IDLE, cam: { fov: 50, pos: [SPOT.x, 1.4 + Math.sin(0.42) * 8.5, SPOT.z + Math.cos(0.42) * 8.5], look: [SPOT.x, 1.3, SPOT.z] } } },
  praca: { size: [720, 405], spec: { pose: IDLE, foco: [ROW.x, ROW.z], cam: { fov: 40, pos: [0, 2.3, ROW.z + 8.2], look: [0, 0.95, ROW.z] } } },
})

/** Vídeo: mesma trilha (faixa da praça em z = 7,5, ida para leste e volta no rolamento) e câmera lateral que acompanha. */
function timeline(durations) {
  const cap = (k, max) => Math.min(durations[k], max)
  const parts = [
    { clip: 'idle', len: 1.5, speed: 0, yaw: 0 },
    { clip: 'walk', len: 2.5, speed: 2.0, yaw: Math.PI / 2 },
    { clip: 'run', len: 1.3, speed: 5.2, yaw: Math.PI / 2 },
    { clip: 'roll', len: cap('roll', 1.6), speed: -4.0, yaw: -Math.PI / 2 },
    { clip: 'wave', len: cap('wave', 3), speed: 0, yaw: 0 },
    { clip: 'interact', len: cap('interact', 3), speed: 0, yaw: 0 },
  ]
  let t = 0
  for (const part of parts) { part.start = t; t += part.len }
  return { parts, total: t }
}
function videoFrame(index, tl, t) {
  const fade = 0.25
  const i = Math.max(0, tl.parts.findLastIndex(p => t >= p.start))
  const part = tl.parts[i], prev = tl.parts[i - 1], local = t - part.start
  const w = prev ? Math.min(1, local / fade) : 1
  const pose = { [part.clip]: { t: local, w } }
  if (prev && w < 1) pose[prev.clip] = { t: prev.len + local, w: 1 - w }
  let x = -6
  for (const p of tl.parts) x += p.speed * Math.max(0, Math.min(p.len, t - p.start))
  const z = 7.5
  const yaw = prev ? prev.yaw + (part.yaw - prev.yaw) * w : part.yaw
  return { ...hero(index, yaw, x, z), pose, cam: { fov: 44, pos: [x + 1.2, 1.25, z + 3.6], look: [x, 0.92, z] } }
}

// ---------------------------------------------------------------- navegador

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-features=CDPScreenshotNewSurface'] })
const { origin, assets } = await servers()
const viewport = { width: 1280, height: 1000 }

/** Abre a Campanha alemã pelo menu, como o jogador, e devolve a página pronta. `label` nulo é o controle sem piloto. */
async function campaign(label, size, { touch = false, dpr = 1 } = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: dpr, hasTouch: touch })
  const page = await context.newPage()
  page.setDefaultTimeout(600000)
  const errors = []
  page.on('crash', () => say('a página caiu'))
  page.on('pageerror', e => { errors.push(e.message); if (process.env.CEGO_DEBUG) say('erro na página: ' + e.message) })
  if (process.env.CEGO_DEBUG) page.on('console', m => m.text().startsWith('cego') && say(m.text()))
  let glb = null
  page.on('response', res => { if (/\/world\/hd\/piloto-141\/.*\.glb$/.test(new URL(res.url()).pathname)) glb = res })
  await page.route(url => url.origin !== new URL(origin).origin, route => route.abort())
  await page.route(url => url.pathname.startsWith('/world/'), async route => {
    const response = await route.fetch({ url: new URL(new URL(route.request().url()).pathname, assets).href })
    await route.fulfill({ response })
  })
  await page.goto(`${origin}/${label ? `?piloto=${label}&semente=${seed}` : ''}`, { waitUntil: 'domcontentloaded' })
  const resize = ([w, h]) => page.addStyleTag({ content: `canvas[role="img"] { width: ${w}px !important; height: ${h}px !important; max-width: none !important; }` })
  await resize(size)
  const t0 = Date.now()
  await page.getByRole('navigation', { name: 'Seções' }).getByRole('button', { name: 'Campanha', exact: true }).click()
  await page.getByRole('heading', { name: 'Altstadt am Markt', exact: true }).waitFor()
  const canvas = page.locator('main[lang="de"] canvas[role="img"]')
  await canvas.scrollIntoViewIfNeeded()
  await page.getByText('Montando a cidade…', { exact: true }).waitFor({ state: 'hidden' })
  const loadMs = Date.now() - t0
  if (label) assert.equal(await canvas.getAttribute('data-piloto-status'), 'carregado')
  await page.waitForFunction(() => document.querySelector('main[lang="de"] canvas[role="img"]')?.__w3d)
  // O pacote HD do cenário (applyHd) chega depois do "pronto": espera a rede assentar para todas as letras verem a mesma praça.
  await page.waitForLoadState('networkidle').catch(() => {})
  say('cena pronta em ' + loadMs + ' ms')
  const info = await page.evaluate(install)
  const light = page.getByRole('button', { name: 'Leve', exact: true })
  const quality = async q => {
    if ((await light.getAttribute('aria-pressed') === 'true') !== (q === 'leve')) await light.click()
    assert.equal(await light.getAttribute('aria-pressed'), String(q === 'leve'))
  }
  const glbMs = glb ? await page.evaluate(url => {
    const e = performance.getEntriesByName(url)[0]
    return e ? Number(e.duration.toFixed(1)) : null
  }, glb.url()) : null
  const shoot = async (spec, settle, type = 'image/png') => {
    for (let attempt = 0; attempt < 4; attempt++) {
      const url = await page.evaluate(({ spec, settle, type }) => window.__cego.shoot(spec, settle, type, 0.93), { spec, settle, type })
      if (url) return Buffer.from(url.split(',')[1], 'base64')
      // O botão ainda mostra Alto: dois cliques devolvem a sombra ao motor.
      await light.click(); await light.click()
      settle = 3
    }
    throw new Error('a qualidade Alto não se manteve para a captura')
  }
  return { page, context, canvas, info, loadMs, glbMs, quality, resize, shoot, errors }
}

const im = (tool, args) => execFileSync(tool, args, { stdio: ['ignore', 'ignore', 'inherit'] })
/** Reduz o PNG para a paleta de 256 cores quando passa de 500 KB (regra das evidências). */
function slim(file) {
  if (readFileSync(file).length > 500_000) im('convert', [file, '-alpha', 'off', '-dither', 'FloydSteinberg', '-colors', '256', '-define', 'png:compression-level=9', 'PNG8:' + file])
}

/** A moradora mais próxima do figurino de referência: primeiro cabelo, primeira roupa e primeira cor do catálogo. */
function pickHero(looks, entry) {
  const score = look => (look.hair === entry.hair[0] ? 4 : 0) + (look.outfit === entry.outfits[0] ? 4 : 0) + (look.color === entry.colors[0] ? 2 : 0) + (look.body === entry.bodies[0] ? 1 : 0)
  return looks.reduce((best, look, i) => (score(look) > score(looks[best]) ? i : best), 0)
}

const reportPath = join(out, 'medidas.json')
const report = existsSync(reportPath) ? JSON.parse(readFileSync(reportPath, 'utf8')) : {}
report.letras ??= {}
const available = []
for (const letter of letters) {
  const found = glbFacts(letter)
  if (found) available.push({ letter, ...found })
  else report.letras[letter] = { disponivel: false, nota: 'A rota desta letra terminou sem GLB; não há capturas nem medidas.' }
}
say(`letras com modelo: ${available.map(a => a.letter).join(', ') || 'nenhuma'}`)

try {
  for (const { letter, entry, facts } of available) {
    const label = key.chave[letter].piloto
    const data = report.letras[letter] = { ...(report.letras[letter]?.disponivel ? report.letras[letter] : {}), disponivel: true, arquivo: facts }

    for (const stage of ['fotos', 'video']) {
      if (!stages.has(stage)) continue
      // Perfil de toque: Alto com sombra, sem pós. As fotos saem a 1,5× e são reduzidas; o vídeo sai a 1×.
      const session = await campaign(label, stage === 'fotos' ? [720, 960] : [480, 360], { touch: true, dpr: stage === 'fotos' ? 1.5 : 1 })
      const { page, info } = session
      const index = pickHero(info.moradores, entry)
      data.elenco = { semente: seed, moradores: info.moradores, retratada: index + 1 }
      await session.quality('alta')
      const plan = shots(index)

      if (stage === 'fotos') {
        for (const [name, shot] of Object.entries(plan)) {
          if (process.env.CEGO_FOTOS && !process.env.CEGO_FOTOS.split(',').includes(name)) continue
          await session.resize(shot.size)
          const file = join(out, `${letter}-${name}.png`)
          writeFileSync(file, await session.shoot(shot.spec, 3))
          im('convert', [file, '-filter', 'Lanczos', '-resize', shot.size.join('x') + '!', '-strip', file])
          slim(join(out, `${letter}-${name}.png`))
          say(`${letter} ${name}`)
        }
        // Troca de peças pelo botão da Campanha, com os mesmos ossos antes e depois.
        const bones = () => page.evaluate(() => window.__cego.rigs.map(rig => {
          const ids = new Set(), parts = new Set()
          rig.root.traverseVisible(o => {
            if (!o.isSkinnedMesh) return
            for (const b of o.skeleton.bones) ids.add(b.uuid)
            let piece = o
            while (piece && !piece.name) piece = piece.parent
            if (piece?.name) parts.add(piece.name)
          })
          return { ossos: [...ids].sort(), pecas: [...parts].sort(), look: { ...rig.root.userData.look } }
        }))
        const swap = page.getByRole('button', { name: 'Trocar peças' })
        const tmp = mkdtempSync(join(tmpdir(), 'cego-troca-'))
        if (await swap.count()) {
          // A última foto pode ter deixado só a retratada à vista (CEGO_FOTOS parcial): a conferência dos seis
          // esqueletos parte sempre da vista da praça, já assentada, e o «antes» da prancha sai deste mesmo quadro.
          await session.resize(plan.praca.size)
          writeFileSync(join(tmp, 'praca.png'), await session.shoot(plan.praca.spec, 3))
          im('convert', [join(tmp, 'praca.png'), '-filter', 'Lanczos', '-resize', plan.praca.size.join('x') + '!', join(tmp, 'praca.png')])
          const before = await bones()
          assert(before.length === 6 && before.every(b => b.ossos.length && b.pecas.length), 'a praça não mostra os seis moradores antes da troca')
          await swap.click()
          const after = await bones()
          assert(after.every(a => a.ossos.length && a.pecas.length), 'a praça não mostra os seis moradores depois da troca')
          const sameRig = before.every((b, i) => JSON.stringify(b.ossos) === JSON.stringify(after[i].ossos))
          const changed = before.every((b, i) => JSON.stringify(b.pecas) !== JSON.stringify(after[i].pecas))
          assert(sameRig, 'a troca substituiu ossos')
          writeFileSync(join(tmp, 'depois.png'), await session.shoot(plan.praca.spec, 3))
          im('convert', [join(tmp, 'depois.png'), '-filter', 'Lanczos', '-resize', plan.praca.size.join('x') + '!', join(tmp, 'depois.png')])
          for (const [file, text] of [[join(tmp, 'praca.png'), 'antes da troca'], [join(tmp, 'depois.png'), 'depois de «Trocar peças»']]) {
            im('convert', [file, '-gravity', 'NorthWest', '-fill', '#ffffff', '-undercolor', '#000000b0', '-pointsize', '22', '-annotate', '+12+10', ` ${letter} · ${text} `, join(tmp, text.split(' ')[0] + '.png')])
          }
          im('convert', [join(tmp, 'antes.png'), join(tmp, 'depois.png'), '-append', join(out, `${letter}-troca.png`)])
          slim(join(out, `${letter}-troca.png`))
          data.troca = { troca: true, mesmoEsqueleto: sameRig, pecasMudaramNosSeis: changed, ossosPorMorador: before[0].ossos.length, antes: before.map(b => b.look), depois: after.map(a => a.look) }
          await swap.click()
          if (entry.hair.length === 2 && entry.outfits.length === 2) assert.deepEqual((await bones()).map(b => b.look), before.map(b => b.look))
        } else {
          data.troca = { troca: false, nota: 'A candidata não oferece troca de cabelo e roupa.' }
          im('convert', ['-size', '720x200', 'xc:#20242c', '-gravity', 'center', '-fill', '#ffffff', '-pointsize', '26', '-annotate', '0', `${letter} · esta candidata não troca cabelo nem roupa`, join(out, `${letter}-troca.png`)])
        }
        rmSync(tmp, { recursive: true, force: true })
        say(`${letter} troca`)
        data.censo = await page.evaluate(census, index)
      }

      if (stage === 'video') {
        const fps = 12, size = [480, 360]
        const tl = timeline(info.duracoes)
        assert(tl.total >= 10 && tl.total <= 20, 'vídeo fora de 10 a 20 s')
        const frames = Math.round(tl.total * fps)
        const tmp = mkdtempSync(join(tmpdir(), 'cego-video-'))
        await session.shoot(videoFrame(index, tl, 0), 3, 'image/jpeg')
        for (let i = 0; i < frames; i++) {
          const spec = videoFrame(index, tl, i / fps)
          writeFileSync(join(tmp, String(i).padStart(4, '0') + '.jpg'), await session.shoot(spec, 0, 'image/jpeg'))
          if (i % 60 === 0) say(`${letter} vídeo ${i}/${frames}`)
        }
        execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', join(tmp, '%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-preset', 'slow', '-movflags', '+faststart', '-metadata', `title=${letter}`, join(out, `${letter}-movimento.mp4`)])
        // Tira de conferência: um quadro do meio de cada clipe.
        const mids = tl.parts.map(p => join(tmp, String(Math.round((p.start + p.len * 0.55) * fps)).padStart(4, '0') + '.jpg'))
        im('montage', [...mids, '-tile', '6x1', '-geometry', '240x180+2+2', '-background', '#20242c', join(out, `${letter}-movimento-quadros.jpg`)])
        rmSync(tmp, { recursive: true, force: true })
        data.video = { fps, segundos: Number(tl.total.toFixed(2)), quadros: frames, resolucao: size, sequencia: tl.parts.map(p => ({ clipe: p.clip, inicio: Number(p.start.toFixed(2)), segundos: Number(p.len.toFixed(2)), velocidade: p.speed })) }
        say(`${letter} vídeo pronto`)
      }
      assert.deepEqual(session.errors, [])
      await session.context.close()
      writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n')
    }
  }

  if (stages.has('medidas')) {
    const size = [720, 405]
    const run = async (label, q) => {
      const session = await campaign(label, size)
      await session.quality(q)
      const index = label ? 0 : -1
      const lapResult = await session.page.evaluate(lap, { frames: lapFrames, warm: 4, post: q === 'alta' })
      assert.equal(lapResult.sombra, q === 'alta', 'a qualidade mudou durante o percurso')
      const result = { cargaMs: session.loadMs, glbMs: session.glbMs, percurso: lapResult, censo: await session.page.evaluate(census, index) }
      report.ambiente = {
        cpu: cpus()[0].model, nucleos: cpus().length, memoriaGb: Number((totalmem() / 2 ** 30).toFixed(1)), kernel: release(),
        gpu: 'nenhuma (render por software)', renderizador: session.info.renderizador, fornecedorGl: session.info.fornecedorGl, webgl: session.info.webgl,
        cargaDaMaquina: loadavg().map(v => Number(v.toFixed(1))),
        navegador: 'Chromium ' + browser.version() + ' (headless, Playwright)', janela: viewport, canvas: size, dpr: session.info.dpr,
        aviso: 'Render por software (SwiftShader), em máquina dividida com outros processos: FPS e tempo de carga só servem para comparar as letras entre si e com o controle. Não são medida de aparelho.',
      }
      assert.deepEqual(session.errors, [])
      await session.context.close()
      return result
    }
    report.controle = {}
    for (const q of ['leve', 'alta']) {
      report.controle[q] = await run(null, q)
      say(`controle ${q}: ${report.controle[q].percurso.fpsMedio} fps`)
      for (const { letter } of available) {
        (report.letras[letter].jogo ??= {})[q] = await run(key.chave[letter].piloto, q)
        say(`${letter} ${q}: ${report.letras[letter].jogo[q].percurso.fpsMedio} fps`)
      }
      writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n')
    }
  }
} finally {
  await browser.close()
  for (const child of children) child.kill()
}

// A descrição do percurso segue os quadros gravados com as amostras: rodar só fotos ou prancha depois, com outro
// CEGO_QUADROS (ou sem ele), não pode reescrever o método de uma medida que não foi refeita.
const storedFrames = new Set([report.controle, ...Object.values(report.letras ?? {}).map(l => l?.jogo)]
  .flatMap(g => Object.values(g ?? {})).map(r => r?.percurso?.quadros).filter(Number.isFinite))
assert.ok(storedFrames.size <= 1, 'medidas.json mistura percursos com números de quadros diferentes: refaça a etapa medidas')
const measuredFrames = storedFrames.size ? [...storedFrames][0] : null
if (stages.has('medidas')) assert.equal(measuredFrames, lapFrames, 'o percurso gravado não tem o número de quadros pedido')
report.metodo = {
  roteiro: 'node scripts/world/cego_199.mjs',
  semente: seed,
  orcamentos: { personagem138: contract.character, regiaoW22Leve: contract.light, regiaoW22Alto: contract.high },
  fotos: 'Qualidade Alto no perfil de toque do motor (sombra ligada, sem pós-processamento), desenhadas a 1,5× e reduzidas ao tamanho final; luz fixa do motor (sol e céu da Altstadt); Idle parado em t = 0,4 s. Avatar, moradores do kit comum e etiquetas ocultos.',
  video: 'Quadro a quadro em tempo de animação (12 qps, 480 × 360, Alto com sombra e sem pós), mesma trilha leste–oeste e mesma câmera lateral; não mede fluidez do aparelho.',
  percurso: (measuredFrames ? 'Volta elíptica de ' + measuredFrames + ' quadros' : 'Ainda não medido: volta elíptica') + ' pela praça com a câmera de jogo (50°, braço 8,5 m, inclinação 0,42 rad), avatar, moradores do kit e os seis moradores da letra visíveis. Cada quadro termina com gl.finish(). Contadores do renderer.info somam todos os passes (sombra, pós e sobreposição).',
  memoriaDeTextura: 'Estimativa: largura × altura × 4 bytes (8 em meio-float) × 4/3 quando há mipmaps, por imagem única; não inclui alvos de renderização.',
}
writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n')

// ---------------------------------------------------------------- medidas.md e prancha

const n = v => (v === null || v === undefined ? '—' : Number(v).toLocaleString('pt-BR'))
const verdict = (value, max) => `${n(value)} / ${n(max)} ${value <= max ? '✓' : '**excede**'}`
if (report.ambiente) {
  const a = report.ambiente
  const md = ['# Medidas às cegas · missão #141', '',
    'Gerado por `scripts/world/cego_199.mjs` a partir de [`medidas.json`](medidas.json). As letras foram sorteadas; a chave não faz parte deste arquivo.', '',
    '## Ambiente', '',
    `- CPU: ${a.cpu}, ${a.nucleos} núcleos, ${n(a.memoriaGb)} GB. GPU: ${a.gpu}.`,
    `- Renderizador WebGL: ${a.renderizador} (${a.webgl}).`,
    `- Navegador: ${a.navegador}. Janela ${a.janela.width} × ${a.janela.height}, canvas ${a.canvas.join(' × ')}, DPR ${a.dpr}.`,
    `- Carga média da máquina durante a medida (1, 5 e 15 min): ${a.cargaDaMaquina.map(n).join(' / ')} em ${a.nucleos} núcleos.`,
    `- **${a.aviso}**`, '',
    '## Personagem (orçamento da #138)', '',
    '| Letra | GLB (bytes) | Texturas no GLB (bytes) | Triângulos, todas as peças | Triângulos, retratada | Primitivas (draw calls) da retratada | Memória de textura estimada | Maior textura |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |']
  for (const letter of letters) {
    const l = report.letras[letter]
    if (!l?.disponivel) { md.push(`| ${letter} | sem modelo | — | — | — | — | — | — |`); continue }
    const c = l.censo || l.jogo?.leve?.censo
    md.push(`| ${letter} | ${verdict(l.arquivo.glbBytes, contract.character.bytes)} | ${n(l.arquivo.texturasBytes)} (${l.arquivo.texturasNoArquivo} imagens) | ${verdict(l.arquivo.triangulosTodasAsPecas, contract.character.triangles)} | ${n(c?.personagem?.triangulos)} | ${n(c?.personagem?.primitivas)} | ${n(c?.todasAsPecas?.memoriaTexturaBytes)} bytes | ${n(c?.todasAsPecas?.maiorTexturaPx)} px |`)
  }
  md.push('', 'O teto da #138 é de 3.000.000 bytes e 25.000 triângulos por personagem. As texturas ficam dentro do GLB, então os bytes delas já estão contados no arquivo.', '')
  for (const [q, name, budget] of [['leve', 'Leve', contract.light], ['alta', 'Alto', contract.high]]) {
    md.push(`## Praça com seis moradores · modo ${name} (orçamento da W22 para a região)`, '',
      '| Caso | Triângulos no pico | Draw calls no pico | Memória de textura estimada da cena | Carga da Campanha | FPS médio | FPS no 1% pior | Quadro mediano / p95 |',
      '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |')
    const row = (title, r) => md.push(`| ${title} | ${verdict(r.percurso.triangulosPico, budget.triangles)} | ${verdict(r.percurso.drawCallsPico, budget.draws)} | ${verdict(r.censo.cena.memoriaTexturaBytes, budget.textureBytes)} | ${n(r.cargaMs)} ms | ${n(r.percurso.fpsMedio)} | ${n(r.percurso.fps1PorCento)} | ${n(r.percurso.msMediana)} / ${n(r.percurso.msP95)} ms |`)
    if (report.controle?.[q]) row('Controle (Campanha sem piloto)', report.controle[q])
    for (const letter of letters) {
      const r = report.letras[letter]?.jogo?.[q]
      if (!r) { md.push(`| ${letter} | sem modelo | — | — | — | — | — | — |`); continue }
      row(letter, r)
      const c = report.controle?.[q]
      if (c) md.push(`| ${letter} − controle | ${n(r.percurso.triangulosPico - c.percurso.triangulosPico)} | ${n(r.percurso.drawCallsPico - c.percurso.drawCallsPico)} | ${n(r.censo.cena.memoriaTexturaBytes - c.censo.cena.memoriaTexturaBytes)} | ${n(r.cargaMs - c.cargaMs)} ms | ${n(Number((r.percurso.fpsMedio - c.percurso.fpsMedio).toFixed(2)))} | ${n(Number((r.percurso.fps1PorCento - c.percurso.fps1PorCento).toFixed(2)))} | |`)
    }
    md.push('')
  }
  md.push('## Como ler', '',
    `- ${report.metodo.percurso}`,
    `- ${report.metodo.memoriaDeTextura}`,
    '- A cena medida é a Altstadt da Campanha desta branch (W21) com o piloto ligado, não a fábrica regional da W22. Os tetos da W22 entram como régua: a linha «letra − controle» mostra quanto os seis moradores acrescentam à praça.',
    '- A carga é o tempo do clique em «Campanha» até a cena pronta, no Vite de desenvolvimento, uma amostra por modo. Varia com o cache do Vite e com a carga da máquina.',
    `- O percentil 1% com ${measuredFrames} quadros é praticamente o pior quadro do percurso.`,
    '- Com a máquina sob carga, o FPS oscila dezenas de por cento entre rodadas iguais. Diferença pequena entre a letra e o controle, para mais ou para menos, é ruído; triângulos, draw calls e bytes não dependem da máquina.',
    '- Os triângulos «todas as peças» somam os acessores do GLB, com todas as opções de cabelo, roupa e rosto. A personagem retratada usa uma combinação só.', '')
  writeFileSync(join(out, 'medidas.md'), md.join('\n'))
}

if (stages.has('prancha')) {
  const tmp = mkdtempSync(join(tmpdir(), 'cego-prancha-'))
  const cell = [300, 400]
  const columns = ['frente', '34', 'rosto', 'distancia']
  const tiles = []
  for (const letter of letters) {
    for (const column of columns) {
      const file = join(out, `${letter}-${column}.png`), tile = join(tmp, `${letter}-${column}.png`)
      if (existsSync(file)) im('convert', [file, '-resize', `${cell[0]}x${cell[1]}^`, '-gravity', 'center', '-extent', cell.join('x'), '-gravity', 'NorthWest', '-fill', '#ffffff', '-undercolor', '#000000b0', '-pointsize', '20', '-annotate', '+8+6', ` ${letter} · ${column === '34' ? '¾' : column} `, tile])
      else im('convert', ['-size', cell.join('x'), 'xc:#20242c', '-gravity', 'center', '-fill', '#9aa3b2', '-pointsize', '20', '-annotate', '0', `${letter}\nsem modelo`, tile])
      tiles.push(tile)
    }
  }
  im('montage', [...tiles, '-tile', `${columns.length}x${letters.length}`, '-geometry', '+4+4', '-background', '#11141a', join(out, 'comparacao.png')])
  slim(join(out, 'comparacao.png'))
  rmSync(tmp, { recursive: true, force: true })
  say('prancha pronta')
}
say('fim')
