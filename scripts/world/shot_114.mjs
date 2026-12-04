// Capturas da I-174. Requer Vite em 127.0.0.1:5173 e o pacote em public/world/hd.
// Chromium com SwiftShader (sem GPU): o FPS não é medida de aparelho.
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'

const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')

const OUT = 'docs/evidencias/issue-114'
const log = line => appendFileSync('/tmp/shot-progress.txt', new Date().toISOString().slice(11, 19) + ' ' + line + '\n')
const ORIGIN = process.env.SHOT_ORIGIN || 'http://127.0.0.1:5173'
mkdirSync(OUT, { recursive: true })

async function setup(variant) {
  const [{ createEngine }, world, city] = await Promise.all([
    import('/src/views/world3d/engine.ts'),
    import('/src/lib/world/worlds.ts'),
    import('/src/lib/game/city.ts'),
  ])
  const input = { due: 0, newCards: 0, beast: null, quests: null, combos: [], leech: null }
  const canvas = document.querySelector('canvas')
  const w = world.DE_WORLD
  const engine = await createEngine({
    canvas, world: w, stations: city.stations(input),
    placed: world.placeNpcs(w, city.npcs('de', input)),
    avatar: 'man', accent: '#8e3b2a', base: '/', beastAlive: false,
    onNear: () => {}, onInteract: () => {},
  })
  const debug = canvas.__w3d
  debug.post(false)
  const rigs = [debug.me, ...debug.npcs().map(n => n.rig)].filter(r => r.mixer)
  // gltfpack tira o nome da malha; a aparência fica em userData.model (build.ts).
  const seen = new Set()
  const unique = []
  for (const r of rigs) {
    const s = r.root.userData.model || ''
    if (!s || seen.has(s)) continue
    seen.add(s)
    unique.push(r)
  }
  const order = ['man', 'shirt', 'suit', 'woman', 'alt', 'dress']
  const slot = r => {
    const i = order.indexOf(r.root.userData.model)
    return i < 0 ? 50 : i
  }
  unique.sort((a, b) => slot(a) - slot(b))
  const lineup = unique.filter(r => slot(r) < 50)
  if (lineup.length < 4) throw new Error('poucas aparências: ' + lineup.map(r => r.root.userData.model).join(','))
  unique.length = 0
  unique.push(...lineup)
  const bone = (root, name) => {
    let found = null
    root.traverse(o => { if (o.name === name) found = o })
    return found
  }
  const clips = {}
  for (const k of ['idle', 'walk', 'run', 'roll', 'wave', 'interact']) clips[k] = !!debug.me.actions[k]
  if (variant === 'depois') {
    if (!bone(debug.me.root, 'pelvis')) throw new Error('jogador sem o esqueleto MakeHuman')
    for (const [k, ok] of Object.entries(clips)) if (!ok) throw new Error('sem clipe ' + k)
  }
  window.__shot = { debug, unique, bone, engine }
  const gl = canvas.getContext('webgl2')
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  return {
    people: unique.length,
    clips,
    renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
  }
}

async function pose({ mode, place }) {
  const { debug, unique, bone } = window.__shot
  const THREE = debug.THREE
  const z = 24
  debug.view = camera => {
    window.__shot.camera = camera
    if (place === 'fila') {
      const n = unique.length
      const gap = n > 6 ? 0.95 : 1.2
      unique.forEach((r, i) => {
        r.root.position.set((i - (n - 1) / 2) * gap, 0, z)
        r.root.rotation.y = 0
        for (const [k, action] of Object.entries(r.actions)) {
          if (k === mode) {
            action.enabled = true
            action.setEffectiveWeight(1)
            action.play()
          } else action.stop()
        }
        const action = r.actions[mode] || r.actions.idle
        if (action) {
          const dur = action.getClip().duration || 1
          const t = mode === 'wave' ? Math.min(dur * 0.45, 0.9) : mode === 'walk' ? dur * 0.35 : dur * 0.2
          r.mixer.setTime(t)
        }
        r.root.updateWorldMatrix(true, true)
      })
      const half = ((unique.length - 1) / 2) * (unique.length > 6 ? 0.95 : 1.2)
      const dist = Math.max(6.8, half / Math.tan(THREE.MathUtils.degToRad(22)) + 2.2)
      camera.fov = 42
      camera.position.set(0, 1.35, z + dist)
      camera.lookAt(0, 0.95, z)
      camera.updateProjectionMatrix()
    } else {
      debug.me.root.position.set(1.1, 0, 6.0)
      debug.me.root.rotation.y = 0.5
      debug.me.actions.idle?.play()
      debug.me.mixer.setTime(0.3)
      camera.fov = 46
      camera.position.set(4.2, 1.7, 9.2)
      camera.lookAt(1.0, 1.1, 6.0)
      camera.updateProjectionMatrix()
    }
  }
  const deadline = performance.now() + 4000
  while (!window.__shot.camera && performance.now() < deadline) {
    await new Promise(ok => requestAnimationFrame(ok))
  }
  const cam = window.__shot.camera
  if (cam) {
    debug.view(cam)
    debug.renderer.render(debug.scene, cam)
  }
  let facing = null
  if (place === 'fila' && bone(debug.me.root, 'foot_l') && bone(debug.me.root, 'ball_l')) {
    const a = new THREE.Vector3(), b = new THREE.Vector3()
    bone(debug.me.root, 'foot_l').getWorldPosition(a)
    bone(debug.me.root, 'ball_l').getWorldPosition(b)
    const toe = b.sub(a)
    toe.y = 0
    toe.normalize()
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(debug.me.root.quaternion)
    facing = Number(toe.dot(fwd).toFixed(3))
  }
  const t0 = performance.now()
  let frames = 0
  await new Promise(ok => {
    const step = () => {
      frames++
      if (performance.now() - t0 > 1200) ok()
      else requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
    setTimeout(ok, 2500)
  })
  return {
    facing,
    fps: Number((frames * 1000 / (performance.now() - t0)).toFixed(1)),
    draws: debug.info.render.calls,
    triangles: debug.info.render.triangles,
    people: unique.length,
  }
}

function grab() {
  console.log('grab-enter ' + document.querySelector('canvas').width + 'x' + document.querySelector('canvas').height)
  const url = document.querySelector('canvas').toDataURL('image/jpeg', 0.72)
  console.log('grab-end ' + url.length)
  return url
}

async function shootOne(browser, variant, name, mode, place) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  if (variant === 'antes') await context.route('**/world/hd/**', route => route.fulfill({ status: 404, body: '' }))
  await context.route(ORIGIN + '/__pessoas', route => route.fulfill({
    contentType: 'text/html',
    body: '<style>html,body{margin:0;height:100%;background:#9aa}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>',
  }))
  const page = await context.newPage()
  page.setDefaultTimeout(180000)
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', msg => log('c ' + msg.text()))
  page.on('crash', () => log(variant + ' ' + name + ' CRASH'))
  log(variant + ' ' + name + ' goto')
  await page.goto(ORIGIN + '/__pessoas', { waitUntil: 'domcontentloaded' })
  log(variant + ' ' + name + ' setup')
  const info = await page.evaluate(setup, variant)
  log(variant + ' ' + name + ' pose ' + JSON.stringify(info.clips))
  const sample = await page.evaluate(pose, { mode, place })
  log(variant + ' ' + name + ' screenshot')
  const file = `${OUT}/${variant}-${name}.jpg`
  if (process.env.DISPLAY) {
    await new Promise(ok => setTimeout(ok, 500))
    execFileSync('import', ['-window', 'root', '-display', process.env.DISPLAY, file])
  } else {
    const url = await Promise.race([
      page.evaluate(grab),
      new Promise((_, reject) => setTimeout(() => reject(new Error('grab timeout ' + variant + ' ' + name)), 80000)),
    ])
    writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'))
  }
  log(variant + ' ' + name + ' shot-file')
  await context.close()
  if (errors.length) throw new Error(errors.join('\n'))
  if (typeof sample.facing === 'number' && sample.facing < 0.7) throw new Error('frente do modelo não acompanha +Z (' + sample.facing + ')')
  log(variant + ' ' + name + ' ' + JSON.stringify({ people: info.people, facing: sample.facing, fps: sample.fps, renderer: info.renderer }))
  console.log(variant, name, JSON.stringify({ ...info, ...sample }))
  return { ...info, ...sample, file }
}

const shots = [
  ['antes', 'praca', 'idle', 'praca'],
  ['antes', 'fila', 'idle', 'fila'],
  ['depois', 'praca', 'idle', 'praca'],
  ['depois', 'fila', 'idle', 'fila'],
  ['depois', 'andar', 'walk', 'fila'],
  ['depois', 'aceno', 'wave', 'fila'],
]
const report = { swiftshader: true, shots: {} }
const only = process.env.SHOTS?.split(',').filter(Boolean)
let failed = 0
for (const [variant, name, mode, place] of shots) {
  const key = `${variant}-${name}`
  if (only && !only.includes(key)) continue
  const headed = !!process.env.DISPLAY
  const browser = await chromium.launch({
    headless: !headed,
    ignoreDefaultArgs: headed ? ['--no-startup-window'] : [],
    args: [
      '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
      ...(headed
        ? ['--window-position=0,0', '--window-size=1280,720', '--disable-gpu-sandbox']
        : ['--disable-features=CDPScreenshotNewSurface']),
    ],
  })
  if (!report.chromium) report.chromium = browser.version()
  try {
    report.shots[key] = await shootOne(browser, variant, name, mode, place)
  } catch (e) {
    failed++
    report.shots[key] = { error: String(e && e.message || e) }
    log('ERR ' + key + ' ' + (e && e.message || e))
    console.error('ERR', key, e && e.message || e)
  } finally {
    await Promise.race([browser.close(), new Promise(ok => setTimeout(ok, 8000))])
  }
}
writeFileSync(`${OUT}/medidas.json`, JSON.stringify(report, null, 1))
if (failed) {
  console.error('SHOT_FAIL', failed)
  process.exitCode = 1
} else console.log('SHOT_OK')
