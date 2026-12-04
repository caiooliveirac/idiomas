// Capturas da issue #138 (NPCs por peças). Requer Vite em 127.0.0.1:5173 e a biblioteca em public/world/hd/people/parts.
// Chromium com SwiftShader (sem GPU): o FPS não é medida de aparelho.
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'

const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')

const OUT = 'docs/evidencias/issue-138'
const ORIGIN = process.env.SHOT_ORIGIN || 'http://127.0.0.1:5173'
mkdirSync(OUT, { recursive: true })

async function setup() {
  const [{ createEngine }, world, city, build, lib] = await Promise.all([
    import('/src/views/world3d/engine.ts'),
    import('/src/lib/world/worlds.ts'),
    import('/src/lib/game/city.ts'),
    import('/src/views/world3d/build.ts'),
    import('/src/lib/world/parts.ts'),
  ])
  const input = { due: 0, newCards: 0, beast: null, quests: null, combos: [], leech: null }
  const canvas = document.querySelector('canvas')
  const w = world.DE_WORLD
  await createEngine({
    canvas, world: w, stations: city.stations(input),
    placed: world.placeNpcs(w, city.npcs('de', input)),
    avatar: 'man', accent: '#8e3b2a', base: '/', beastAlive: false,
    onNear: () => {}, onInteract: () => {},
  })
  const debug = canvas.__w3d
  const manifest = await (await fetch('/world/hd/people/parts/manifest.json')).json()
  // Personagem de teste: a semente mais próxima da referência (suéter, saia xadrez, franja, bota).
  let seed = ''
  for (let i = 0; i < 400000 && !seed; i++) {
    const o = lib.drawOutfit(manifest, 'teste:' + i, 'f')
    if (o.parts.top === 'top-sueter' && o.parts.bottom === 'bottom-saia' && o.plaid && o.parts.hair === 'hair-bob-franja' && o.parts.shoes === 'shoes-bota' && o.skin === 'skin-f-clara' && o.tint.top === '#c9a66b') seed = 'teste:' + i
  }
  const test = await build.person({ model: 'woman', seed }, '/')
  debug.scene.add(test.root)
  const npcs = debug.npcs().filter(n => n.rig.mixer)
  const outfits = npcs.map(n => { let o = null; n.rig.root.traverse(x => { if (x.userData.outfit) o = x.userData.outfit }); return { id: n.id, outfit: o } })
  // Com o progresso vazio a praça tem poucos moradores: completa a fila até 6 com sementes fixas, pelo mesmo `person()`.
  const have = outfits.filter(x => x.outfit).length
  const extras = []
  for (let i = 0; have + extras.length < 6; i++) {
    const rig = await build.person({ model: i % 2 ? 'man' : 'woman', seed: 'de:praca-' + i }, '/')
    if (!rig.mixer) break
    debug.scene.add(rig.root)
    extras.push({ id: 'praca-' + i, rig })
    outfits.push({ id: 'praca-' + i, outfit: rig.root.getObjectByProperty ? (() => { let o = null; rig.root.traverse(x => { if (x.userData.outfit) o = x.userData.outfit }); return o })() : null })
  }
  window.__shot = { debug, test, npcs: [...npcs, ...extras], manifest, lib }
  const gl = canvas.getContext('webgl2')
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  return {
    seed, testOutfit: lib.drawOutfit(manifest, seed, 'f'), testCost: lib.outfitCost(manifest, lib.drawOutfit(manifest, seed, 'f')), outfits,
    renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
  }
}

async function pose({ place, post }) {
  const { debug, test, npcs } = window.__shot
  const THREE = debug.THREE
  debug.post(!!post)
  const z = 24
  const still = (r, t = 0.3) => { for (const a of Object.values(r.actions)) a.stop(); r.actions.idle?.play(); r.mixer.setTime(t); r.root.updateWorldMatrix(true, true) }
  const mine = npcs.filter(n => { let o = false; n.rig.root.traverse(x => { if (x.userData.outfit) o = true }); return o }).slice(0, 6)
  debug.me.root.position.set(60, 0, 60)
  debug.view = camera => {
    window.__shot.camera = camera
    if (place === 'praca') {
      test.root.position.set(80, 0, 80)
      mine.forEach((n, i) => { n.rig.root.position.set((i - 2.5) * 1.05, 0, z); n.rig.root.rotation.y = (i - 2.5) * -0.12; still(n.rig, 0.2 + i * 0.3) })
      camera.fov = 40; camera.position.set(0.6, 1.45, z + 6.6); camera.lookAt(0, 0.95, z)
    } else {
      mine.forEach((n, i) => n.rig.root.position.set(70 + i, 0, 70))
      window.__shot.npcs.forEach((n, i) => { if (!mine.includes(n) && String(n.id).startsWith('praca-')) n.rig.root.position.set(90 + i, 0, 90) })
      test.root.position.set(0, 0, z); test.root.rotation.y = place === 'tres-quartos' ? -0.7 : place === 'costas' ? Math.PI * 0.85 : 0
      still(test, 0.3)
      if (place === 'rosto') { camera.fov = 22; camera.position.set(0.25, 1.6, z + 1.9); camera.lookAt(0, 1.5, z) }
      else { camera.fov = 30; camera.position.set(0, 1.05, z + 3.9); camera.lookAt(0, 0.86, z) }
    }
    camera.updateProjectionMatrix()
  }
  const deadline = performance.now() + 4000
  while (!window.__shot.camera && performance.now() < deadline) await new Promise(ok => requestAnimationFrame(ok))
  const t0 = performance.now()
  let frames = 0
  await new Promise(ok => {
    const step = () => { frames++; if (performance.now() - t0 > 1500) ok(); else requestAnimationFrame(step) }
    requestAnimationFrame(step)
    setTimeout(ok, 4000)
  })
  let tris = 0
  if (place !== 'praca') test.root.traverse(x => { if (x.isMesh && x.geometry.index) tris += x.geometry.index.count / 3 })
  const shot = await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => ok(document.querySelector('canvas').toDataURL('image/jpeg', 0.84)))))
  return { shot, fps: Number((frames * 1000 / (performance.now() - t0)).toFixed(1)), draws: debug.info.render.calls, triangles: debug.info.render.triangles, testTris: tris, lineup: mine.length }
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const report = {}
const ONLY = (process.env.SHOT_ONLY || '').split(',').filter(Boolean)
for (const [name, place, post] of [['teste-frente', 'frente', false], ['teste-tres-quartos', 'tres-quartos', false], ['praca-6-npcs', 'praca', false]].filter(x => !ONLY.length || ONLY.includes(x[0]))) {
  const context = await browser.newContext({ viewport: { width: place === 'praca' ? 1280 : 720, height: place === 'praca' ? 720 : 900 }, deviceScaleFactor: 1 })
  await context.route(ORIGIN + '/__pessoas', route => route.fulfill({
    contentType: 'text/html',
    body: '<style>html,body{margin:0;height:100%;background:#9aa}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>',
  }))
  const page = await context.newPage()
  page.setDefaultTimeout(240000)
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', msg => { if (msg.type() === 'error') console.log('console', msg.text()) })
  await page.goto(ORIGIN + '/__pessoas', { waitUntil: 'domcontentloaded' })
  const info = await page.evaluate(setup)
  const sample = await page.evaluate(pose, { place, post })
  writeFileSync(`${OUT}/${name}.jpg`, Buffer.from(sample.shot.split(',')[1], 'base64'))
  delete sample.shot
  await context.close()
  if (errors.length) throw new Error(errors.join('\n'))
  report[name] = { ...sample, renderer: info.renderer }
  report.seed = info.seed; report.testOutfit = info.testOutfit; report.testCost = info.testCost
  // a mesma semente tem de dar a mesma pessoa em cada recarga
  const key = JSON.stringify(info.outfits)
  if (report.outfitsKey && report.outfitsKey !== key) throw new Error('sorteio mudou entre recargas')
  report.outfitsKey = key
  report.outfits = info.outfits
  console.log(name, JSON.stringify(sample))
}
delete report.outfitsKey
report.stable = 'os mesmos moradores receberam as mesmas peças nas 3 recargas'
writeFileSync(`${OUT}/medidas${ONLY.length ? '-' + ONLY.join('-') : ''}.json`, JSON.stringify(report, null, 1))
await browser.close()
