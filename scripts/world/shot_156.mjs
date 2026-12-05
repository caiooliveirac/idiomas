// Capturas da issue #156 (figurantes variados). Requer Vite em 127.0.0.1:5173 e um pacote com máscaras em
// public/world/hd (link para uma CÓPIA; nunca o /dados/world de produção). Chromium com SwiftShader (sem GPU):
// o FPS não é medida de aparelho. Uso: node scripts/world/shot_156.mjs [pasta de saída]
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'

const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')
const OUT = process.argv[2] || 'docs/evidencias/issue-156'
const ORIGIN = process.env.SHOT_ORIGIN || 'http://127.0.0.1:5173'
mkdirSync(OUT, { recursive: true })

async function setup() {
  const [{ createEngine }, world, city] = await Promise.all([
    import('/src/views/world3d/engine.ts'), import('/src/lib/world/worlds.ts'), import('/src/lib/game/city.ts'),
  ])
  const input = { due: 0, newCards: 0, beast: null, quests: null, combos: [], leech: null }
  const canvas = document.querySelector('canvas'), w = world.DE_WORLD
  await createEngine({
    canvas, world: w, stations: city.stations(input), placed: world.placeNpcs(w, city.npcs('de', input)),
    avatar: 'man', accent: '#8e3b2a', base: '/', beastAlive: false, onNear: () => {}, onInteract: () => {},
  })
  const debug = canvas.__w3d
  debug.post(false)
  const t0 = performance.now()
  while (debug.extras().length < 6 && performance.now() - t0 < 60000) await new Promise(ok => setTimeout(ok, 250))
  await new Promise(ok => setTimeout(ok, 1500)) // pacote HD da praça
  window.__shot = { debug, w }
  const yil = debug.npcs().find(n => n.id === 'mercado')
  return {
    extras: debug.extras().map(x => ({ id: x.e.id, base: x.e.variant.base, hair: x.e.variant.hair, skin: x.e.variant.skin, h: x.e.variant.height, w: x.e.variant.width, tinted: !!x.rig.root.userData.variant, source: x.rig.root.userData.source, model: x.rig.root.userData.model })),
    yilmaz: yil ? { model: yil.rig.root.userData.model, variant: yil.rig.root.userData.variant || null } : null,
  }
}

/** place: 'praca' (figurantes onde andam, vistos do alto), 'perto' (posada ao lado da banca), 'fila' (lado a lado com a Frau Yilmaz) ou 'rostos'. */
async function pose(place) {
  const { debug } = window.__shot
  const THREE = debug.THREE
  const yil = debug.npcs().find(n => n.id === 'mercado')
  const ex = debug.extras()
  const still = (rig, clip, t) => {
    for (const [k, a] of Object.entries(rig.actions)) { if (k === clip) { a.enabled = true; a.setEffectiveWeight(1); a.play() } else a.stop() }
    rig.mixer.setTime(t)
  }
  debug.view = camera => {
    window.__shot.camera = camera
    debug.me.root.position.set(-30, 0, 30) // jogador fora do quadro
    if (place === 'praca') {
      // onde cada um está andando de verdade (nada é reposicionado), praça vista do alto
      camera.fov = 52; camera.position.set(2, 19, 10.5); camera.lookAt(2, 0, -2.5)
    } else if (place === 'keller') {
      // a Frau Keller na porta e a Luna em casa (sem a Luna na lista de companheiros)
      const k = debug.npcs().find(n => n.id === 'keller')
      if (k) { camera.fov = 40; camera.position.set(k.x - 4.2, 1.7, k.z + 3.2); camera.lookAt(k.x - 0.6, 0.8, k.z + 0.4) }
    } else if (place === 'luna') {
      // a Luna seguindo o jogador (ele parado no meio da praça): ela chega a ~1,5 m
      const l = debug.luna()
      debug.me.root.position.set(window.__shot.P.x, 0, window.__shot.P.z)
      if (l) { const m = { x: (l.s.x + window.__shot.P.x) / 2, z: (l.s.z + window.__shot.P.z) / 2 }; camera.fov = 42; camera.position.set(m.x + 1.5, 3.2, m.z + 5.2); camera.lookAt(m.x, 0.5, m.z) }
    } else if (place === 'familia' || place === 'cao') {
      // acompanhante onde está andando de verdade, com o adulto dele; câmera de lado, a 4,5 m
      const f = ex.find(x => x.e.kind === (place === 'familia' ? 'crianca' : 'cao'))
      const lead = f && ex.find(x => x.e.id === f.e.follow.leader)
      if (f && lead) {
        const a = lead.rig.root.position, b = f.rig.root.position, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2
        const yaw = lead.rig.root.rotation.y, sx = Math.cos(yaw), sz = -Math.sin(yaw)
        camera.fov = 38; camera.position.set(mx + sx * 4.5 + Math.sin(yaw) * 1.5, 1.5, mz + sz * 4.5 + Math.cos(yaw) * 1.5); camera.lookAt(mx, place === 'cao' ? 0.6 : 0.85, mz)
      }
    } else if (place === 'perto') {
      // foto posada ao lado da banca: quem tem a base da Frau Yilmaz fica a 8 m ou mais dela, como no percurso
      const near = [[7.2, 7.4, 0.5], [8.6, 9.0, 0.2], [10.2, 8.2, -0.1], [12.4, 9.2, -0.4], [13.6, 7.2, -0.7], [6.4, 9.6, 0.6], [11.4, 10.4, 0]]
      const far = [[2.4, 8.6, 0.6], [1.2, 10.4, 0.5], [3.0, 11.0, 0.4]]
      let a = 0, b = 0
      ex.forEach((x, i) => { const s = x.e.variant.base === 'baker' ? far[b++ % far.length] : near[a++ % near.length]; x.rig.root.position.set(s[0], 0, s[1]); x.rig.root.rotation.y = s[2]; still(x.rig, 'walk', 0.25 + i * 0.11) })
      if (yil) still(yil.rig, 'idle', 0.4)
      camera.fov = 40; camera.position.set(8.5, 2.6, 18.5); camera.lookAt(8.6, 1.0, 7.5)
    } else {
      const row = place === 'rostos' ? ex.slice(0, 4) : ex
      const n = row.length + 1, gap = place === 'rostos' ? 0.62 : 1.0, z = 24
      row.forEach((x, i) => { x.rig.root.position.set((i + 1 - (n - 1) / 2) * gap, 0, z); x.rig.root.rotation.y = 0; still(x.rig, 'idle', 0.4) })
      if (place === 'fila') ex.slice(row.length).forEach(x => x.rig.root.position.set(-30, 0, 30))
      if (yil) { yil.rig.root.position.set(-(n - 1) / 2 * gap, 0, z); yil.rig.root.rotation.y = 0; still(yil.rig, 'idle', 0.4) }
      if (place === 'rostos') { camera.fov = 16; camera.position.set(0, 1.58, z + 5.2); camera.lookAt(0, 1.5, z) }
      else { camera.fov = 40; camera.position.set(0, 1.4, z + 7.6); camera.lookAt(0, 0.95, z) }
    }
    camera.updateProjectionMatrix()
  }
  await new Promise(ok => setTimeout(ok, 1200))
  const dist = yil ? ex.filter(x => x.e.variant.base === 'baker').map(x => Number(Math.hypot(x.rig.root.position.x - yil.x, x.rig.root.position.z - yil.z).toFixed(1))) : []
  const t0 = performance.now(); let frames = 0
  await new Promise(ok => { const step = () => { frames++; if (performance.now() - t0 > 2000) ok(); else requestAnimationFrame(step) }; requestAnimationFrame(step) })
  return { fps: Number((frames * 1000 / (performance.now() - t0)).toFixed(1)), draws: debug.info.render.calls, triangles: debug.info.render.triangles, programs: debug.info.programs?.length, mesmoRostoM: dist }
}

// desenha e lê no mesmo passo (o canvas não guarda o quadro)
const grab = () => {
  const { debug, camera } = window.__shot
  debug.view(camera); debug.scene.updateMatrixWorld(true)
  debug.renderer.render(debug.scene, camera)
  return document.querySelector('canvas').toDataURL('image/jpeg', 0.8)
}

const report = { swiftshader: true, shots: {} }
for (const [name, place, noMask] of [['keller', 'keller'], ['luna', 'luna'], ['familia', 'familia'], ['cao', 'cao'], ['praca', 'praca'], ['praca-perto', 'perto'], ['fila', 'fila'], ['rostos', 'rostos'], ['sem-mascara', 'praca', true], ['sem-mascara-fila', 'fila', true]]) {
  if (process.env.SHOTS && !process.env.SHOTS.split(',').includes(name)) continue
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-features=CDPScreenshotNewSurface'] })
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  // sem os arquivos de máscara, no computador, os figurantes descem para as peças do #148 ou para o kit
  if (noMask) await context.route('**/*.regions.png', r => r.fulfill({ status: 404, body: '' }))
  await context.route(ORIGIN + '/__figurantes', r => r.fulfill({ contentType: 'text/html', body: '<style>html,body{margin:0;height:100%;background:#9aa}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>' }))
  const page = await context.newPage(); page.setDefaultTimeout(240000)
  const errors = []; page.on('pageerror', e => errors.push(String(e)))
  page.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push(m.text()) })
  try {
    await page.goto(ORIGIN + '/__figurantes', { waitUntil: 'domcontentloaded' })
    const info = await page.evaluate(setup)
    if (place === 'luna') {
      // jogador no meio da praça e a Luna avisada pela Aventura; espera ela chegar
      await page.evaluate(async () => {
        const { debug } = window.__shot
        debug.P.x = 6; debug.P.z = 8; window.__shot.P = { x: 6, z: 8 }
        window.dispatchEvent(new CustomEvent('idiomas:rpg-companheiros', { detail: ['luna'] }))
        const t0 = performance.now()
        while (performance.now() - t0 < 90000) { const l = debug.luna(); if (l && Math.hypot(l.s.x - 6, l.s.z - 8) < 1.9) break; await new Promise(ok => setTimeout(ok, 500)) }
      })
    }
    const sample = await page.evaluate(pose, place)
    writeFileSync(`${OUT}/${name}.jpg`, Buffer.from((await page.evaluate(grab)).split(',')[1], 'base64'))
    report.shots[name] = { ...info, ...sample, errors }
    console.log(name, JSON.stringify({ n: info.extras.length, ...sample, errors }))
  } catch (e) { report.shots[name] = { error: String(e?.message || e), errors }; console.error('ERR', name, e?.message || e); process.exitCode = 1 }
  await Promise.race([browser.close(), new Promise(ok => setTimeout(ok, 8000))])
}
if (!process.env.SHOTS) writeFileSync(`${OUT}/medidas.json`, JSON.stringify(report, null, 1))
