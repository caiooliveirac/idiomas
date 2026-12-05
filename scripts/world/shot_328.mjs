// Capturas e contadores da aplicação real em Vite (sem pacote HD opcional).
// NODE_PATH=.../node_modules CHROMIUM_PATH=... node scripts/world/shot_328.mjs antes|depois
// SHOT_PROFILE=desktop|celular; opcionais da t2: SHOT_CLOSES=id,id, SHOT_LIVE=1
// SHOT_ROUTE=1, SHOT_ROAD=1 ou SHOT_ORBITS=1 (SHOT_ORBIT_TARGETS=home,norte,sul,kaufhaus).
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright-core')
const phase = process.argv[2]
assert(['antes', 'depois'].includes(phase))
const origin = process.env.SHOT_ORIGIN || 'http://127.0.0.1:5328'
const output = process.env.SHOT_OUT || 'docs/evidencias/issue-317/t2'
const selector = 'canvas[aria-label^="Mundo conectado"]'
const timeout = 90_000
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY ||= '1'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
const profiles = {
  desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
  celular: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true },
}
const metricsFile = output + '/medidas.json'
const report = JSON.parse(await readFile(metricsFile, 'utf8').catch(() => '{}'))
report.ambiente = { chromium: browser.version(), renderer: 'SwiftShader (software, sem GPU física)',
  metodo: 'Campanha real, Leve, DPR 1; 4 quadros de aquecimento; rAF + gl.finish/readPixels; quadros completos do three.js. Enquadramento fixo para comparação.' }
const shots = {
  norte: { camera: [-10, 22, 28], target: [0, 4.5, -5] },
  sul: { camera: [-12, 22, -27], target: [0, 4.5, 7] },
}
const button = (page, name) => page.getByRole('button', { name, exact: true })
async function frame(page, view) {
  await page.locator(selector).evaluate((c, { camera, target, fov: lens }) => {
    const cam = c.__worldConnected.camera
    // Mantém o render e a geometria da aplicação; só fixa a câmera para fotos equivalentes.
    const original = cam.__originalLookAt || cam.lookAt
    cam.__originalLookAt = original
    if (!cam.__originalProjection) cam.__originalProjection = cam.updateProjectionMatrix
    const fov = lens ?? (c.clientWidth < c.clientHeight ? 38 : 34)
    cam.updateProjectionMatrix = function () { this.fov = fov; return this.__originalProjection() }
    cam.updateProjectionMatrix()
    cam.lookAt = function () { this.position.set(...camera); return original.call(this, ...target) }
  }, view)
  await page.waitForFunction(({ selector, position }) => {
    const p = document.querySelector(selector).__worldConnected.camera.position
    return Math.hypot(p.x-position[0],p.y-position[1],p.z-position[2]) < .001
  }, { selector, position: view.camera }, { timeout })
  await page.waitForTimeout(350)
}
async function photo(page, name) {
  await page.screenshot({ path: output + '/' + phase + '-' + name + '.jpg', quality: 86, scale: 'css', timeout })
}
async function measure(page) {
  return page.locator(selector).evaluate(async c => {
    const gl = c.getContext('webgl2'), d = c.__worldConnected
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    const pixel = new Uint8Array(4)
    const wait = () => new Promise(resolve => requestAnimationFrame(() => {
      gl.finish(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); resolve(performance.now())
    }))
    for (let i = 0; i < 4; i++) await wait()
    const start = await wait()
    let last = start
    const frames = []
    do {
      const now = await wait()
      frames.push({ ms: now - last, draws: d.info.render.calls, triangulos: d.info.render.triangles,
        qualidade: d.quality(), reduzido: d.reduced(), geometrias: d.info.memory.geometries, texturas: d.info.memory.textures })
      last = now
    } while (frames.length < 8 || last - start < 3500)
    const times = frames.map(f => f.ms).sort((a, b) => a - b)
    return { renderer, canvas: { largura: c.clientWidth, altura: c.clientHeight, dpr: c.width / c.clientWidth },
      fps: frames.length * 1000 / (last - start), duracaoMs: last - start, p50Ms: times[Math.ceil(times.length * .5) - 1],
      p95Ms: times[Math.ceil(times.length * .95) - 1], maxDraws: Math.max(...frames.map(f => f.draws)),
      maxTriangulos: Math.max(...frames.map(f => f.triangulos)), quadros: frames }
  })
}
// Testa input real do canvas. A câmera diagnóstica enquadra o chão/porta, mas
// não altera a posição do avatar, a planta, o obstáculo nem o roteador A*.
async function pointAt(page) {
  return page.locator(selector).evaluate(c => c.__worldConnected.point())
}
async function clickScene(page, point, mobile) {
  const pixel = await page.locator(selector).evaluate((c, p) => {
    const d = c.__worldConnected, bounds = c.getBoundingClientRect()
    const v = d.camera.position.clone().set(p.x,p.y||0,p.z).project(d.camera)
    const x = bounds.left+(v.x+1)*bounds.width/2, y = bounds.top+(1-v.y)*bounds.height/2
    return { x,y, onCanvas: document.elementFromPoint(x,y) === c }
  }, point)
  assert(pixel.onCanvas, JSON.stringify({ point, pixel }))
  if (mobile) await page.touchscreen.tap(pixel.x,pixel.y)
  else await page.mouse.click(pixel.x,pixel.y)
}
async function walk(page, point, mobile, yaw = 0, natural = false) {
  const before = await pointAt(page)
  if(!natural) await frame(page, { camera: [point.x+Math.sin(yaw)*4.1,6.6,point.z+Math.cos(yaw)*4.1],
    target: [point.x,0,point.z], fov: 42 })
  await clickScene(page, point, mobile)
  const stats = await page.locator(selector).evaluate(async (c, {point, before}) => {
    const d = c.__worldConnected
    const { createNavigation } = await import('/src/lib/world/navigation.ts')
    const nav = createNavigation(d.region())
    let maxDraws=0,maxTriangulos=0,frames=0,semColisao=true,prev=before
    const start=performance.now()
    while (performance.now()-start < 45_000) {
      await new Promise(resolve => requestAnimationFrame(resolve))
      const at=d.point()
      semColisao &&= nav.walkable(at) && nav.clear(prev,at)
      prev=at
      maxDraws=Math.max(maxDraws,d.info.render.calls)
      maxTriangulos=Math.max(maxTriangulos,d.info.render.triangles)
      frames++
      if (Math.hypot(at.x-point.x,at.z-point.z)<.55 && !d.path().length) {
        return { chegada: at, alvo: point, origem: before, frames, ms: performance.now()-start, maxDraws,maxTriangulos,semColisao, chegou:true }
      }
    }
    return { chegada:d.point(), alvo:point, origem:before, frames, ms:performance.now()-start,maxDraws,maxTriangulos,semColisao,chegou:false, caminho:d.path() }
  }, { point,before })
  assert(stats.chegou && stats.semColisao, JSON.stringify(stats))
  return stats
}

function facadeView(lot) {
  // Ângulo oblíquo para mostrar o Ausleger perpendicular da Weinstube.
  if(lot.id==='gasthaus') return {camera:[-15.6,4.7,8.0],target:[-9.8,2.65,14.0],fov:51}
  const {center,depth,yaw}=lot.bounds
  const front={ x:center.x+Math.sin(yaw)*depth/2, z:center.z+Math.cos(yaw)*depth/2 }
  const dist=lot.id==='gruender'?6.0:lot.id==='kaufhaus'?7.8:lot.id==='muenster'?7.6:7.2
  const targetY=lot.id==='muenster'||lot.id==='kaufhaus'?3.65:2.75
  return { camera:[front.x+Math.sin(yaw)*dist,5.5,front.z+Math.cos(yaw)*dist], target:[front.x,targetY,front.z],
    fov:lot.id==='kaufhaus'?55:46 }
}
async function restoreCamera(page) {
  const canvas=page.locator(selector)
  await canvas.evaluate(c => {
    const cam=c.__worldConnected.camera
    if(cam.__originalLookAt) cam.lookAt=cam.__originalLookAt
    if(cam.__originalProjection) cam.updateProjectionMatrix=cam.__originalProjection
    delete cam.__originalLookAt
    delete cam.__originalProjection
  })
  await page.waitForTimeout(900)
}
async function liveClose(page, yaw) {
  await restoreCamera(page)
  const canvas=page.locator(selector)
  const current=await canvas.evaluate(c=>{
    const d=c.__worldConnected,p=d.point(),cam=d.camera.position
    return Math.atan2(cam.x-p.x,cam.z-p.z)
  })
  const diff=Math.atan2(Math.sin(yaw-current),Math.cos(yaw-current))
  const steps=Math.round(diff/(Math.PI/4))
  const turn=page.getByRole('button',{name:steps>0?'Girar a câmera para a esquerda':'Girar a câmera para a direita'})
  for(let i=0;i<Math.abs(steps);i++) await turn.click()
  // Pinça de dois dedos via eventos de toque do Chromium (não mexe no zoom por debug).
  const rect=await canvas.boundingBox(), x=rect.x+rect.width*.52,y=rect.y+rect.height*.48
  const cdp=await page.context().newCDPSession(page)
  const touches=spread=>[{x:x-spread,y,id:1},{x:x+spread,y,id:2}]
  try {
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:touches(20)})
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:touches(60)})
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  } finally { await cdp.detach() }
  await page.waitForTimeout(1200)
}
async function closeups(page, mobile, ids) {
  const region = await page.locator(selector).evaluate(c => JSON.parse(JSON.stringify(c.__worldConnected.region())))
  report.portas ||= {}
  for(const id of ids) {
    const lot=region.lots.find(l=>l.id===id)
    const prop=region.props.find(p=>p.id===id)
    assert(lot||prop,id)
    const point=lot?.door || prop?.access || prop.at
    const goal=point
    const stats=await walk(page,goal,mobile,lot?.bounds.yaw||prop?.yaw||0)
    const view=lot?facadeView(lot):
      id==='baechle'?{camera:[-15.8,3.4,10.6],target:[-10.3,.2,11.9],fov:50}:
      id==='haltestelle'?{camera:[-26,3.8,12.9],target:[-26,1.8,6.1],fov:42}:
      id==='arena'?{camera:[11.8,4.4,19],target:[18.5,1.8,19],fov:50}:
      id==='buehne'?{camera:[-24,4.5,-.4],target:[-24,1.7,-6],fov:44}:
      {camera:[prop.at.x,3.6,prop.at.z+5.5],target:[prop.at.x,1.5,prop.at.z],fov:42}
    await frame(page,view)
    await photo(page,'close-'+id)
    if(mobile && lot && process.env.SHOT_LIVE) {
      await liveClose(page,lot.bounds.yaw)
      await photo(page,'jogo-'+id)
    }
    report.portas[id]={ ...stats, input:mobile?'toque':'clique', vista:view, viewport:mobile?profiles.celular.viewport:profiles.desktop.viewport }
    await writeFile(metricsFile,JSON.stringify(report,null,2)+'\n')
    console.log('acesso',id,stats.maxDraws,stats.maxTriangulos)
    if(id==='arquivo' && process.env.SHOT_STUDY) {
      await button(page,'Olhar').click()
      await button(page,'Entrar').waitFor()
      await photo(page,'estacao-arquivo')
      await button(page,'Entrar').click()
      await page.waitForURL('**/#cards',{timeout})
      report.estudo={estacao:'Stadtarchiv',destino:'Cards',abriu:true}
      await writeFile(metricsFile,JSON.stringify(report,null,2)+'\n')
    }
  }
}
async function keyboardAndMarket(page,mobile) {
  const region=await page.locator(selector).evaluate(c=>c.__worldConnected.region())
  report.percurso ||= {}
  let portalNatural
  if(mobile) {
    // Primeiro toque já na vista jogável, sem a câmera de diagnóstico.
    portalNatural=await walk(page,region.lots.find(l=>l.id==='muenster').door,true,0,true)
    await photo(page,'celular-portal-toque')
  }
  if(!mobile) {
    const before=await pointAt(page)
    const canvas=page.locator(selector)
    await canvas.focus()
    await page.keyboard.down('w')
    try {
      await page.waitForFunction(selector=>document.querySelector(selector).__worldConnected.point().x>-6.1,selector,{timeout:35_000})
      await page.waitForTimeout(1500)
    } finally { await page.keyboard.up('w') }
    const end=await pointAt(page)
    const front=region.lots.find(l=>l.id==='muenster').bounds.center.x-region.lots.find(l=>l.id==='muenster').bounds.depth/2
    assert(end.x<=front-.34 && Math.abs(end.z)<4.4,JSON.stringify(end))
    report.percurso.teclado={origem:before,chegada:end,paredeX:front,barrou:true}
    await photo(page,'teclado-portal')
  }
  const gap={x:-10,z:-7.9}
  const crossing=await walk(page,gap,mobile)
  await frame(page,{camera:[-10,4.8,-2.5],target:[-9,1.1,-8.0],fov:53})
  await photo(page,mobile?'celular-entre-bancas':'desktop-entre-bancas')
  const second=await walk(page,{x:-10,z:-10.5},mobile)
  report.percurso[mobile?'toque':'clique']={portalNatural,entreBancas:crossing,atravessouFileira:second}
  await writeFile(metricsFile,JSON.stringify(report,null,2)+'\n')
  console.log('percurso',mobile?'toque':'clique','OK')
}
async function sampleFrames(page, count=5) {
  return page.locator(selector).evaluate(async (c,count)=>{
    const d=c.__worldConnected, frames=[]
    for(let i=0;i<count;i++){
      await new Promise(resolve=>requestAnimationFrame(resolve))
      frames.push({draws:d.info.render.calls,triangulos:d.info.render.triangles,qualidade:d.quality(),reduzido:d.reduced()})
    }
    return {ponto:d.point(),fov:d.camera.fov,maxDraws:Math.max(...frames.map(f=>f.draws)),
      maxTriangulos:Math.max(...frames.map(f=>f.triangulos)),quadros:frames}
  },count)
}
async function orbitTour(page,mobile) {
  report.orbitas ||= {}
  const profile=mobile?'celular':'desktop'
  const tour=report.orbitas[profile] || []
  const targets={home:null,norte:{x:-6.7,z:-5.8},sul:{x:13.8,z:5.9},kaufhaus:{x:4.5,z:13.25}}
  const selected=(process.env.SHOT_ORBIT_TARGETS||Object.keys(targets).join(',')).split(',')
  for(const name of selected) {
    assert(Object.hasOwn(targets,name),name)
    const target=targets[name]
    if(target) { await walk(page,target,mobile); await restoreCamera(page) }
    const quadros=[]
    for(let i=0;i<8;i++) {
      await page.getByRole('button',{name:'Girar a câmera para a esquerda'}).click()
      quadros.push(await sampleFrames(page,3))
    }
    const index=tour.findIndex(entry=>entry.nome===name)
    const entry={nome:name,alvo:target||'home',vistas:quadros}
    if(index<0)tour.push(entry);else tour[index]=entry
    report.orbitas[profile]=tour
    await writeFile(metricsFile,JSON.stringify(report,null,2)+'\n')
    console.log('órbitas',target||'home',Math.max(...quadros.map(q=>q.maxDraws)),Math.max(...quadros.map(q=>q.maxTriangulos)))
  }
}
async function road(page) {
  const frNotebook=()=>page.evaluate(()=>Object.entries(localStorage).filter(([key])=>/(?:^|\/)l-fr(?:\/|$)/.test(key)).sort())
  const originalFrench=await frNotebook()
  const visit=()=>page.locator(selector).evaluate(c=>c.__worldConnected.drawnVisit())
  const arrived=async(id,name,previous)=>{
    await page.getByRole('heading',{name,exact:true}).waitFor()
    await page.waitForFunction(({selector,id,previous})=>{
      const d=document.querySelector(selector)?.__worldConnected
      return d?.region()?.id===id && d.drawnVisit()>previous
    },{selector,id,previous},{timeout})
  }
  const before=await visit()
  await button(page,'Estrada para a França').click()
  await arrived('fr-saint-claire','Quartier Saint-Claire',before)
  const france=await visit()
  await button(page,'Estrada para a Alemanha').click()
  // O título curto vem do catálogo de lugares (#327); o ID e o nome da região não mudam.
  await arrived('de-altstadt','Münsterplatz',france)
  const arrival=await pointAt(page)
  assert(Math.hypot(arrival.x+20.5,arrival.z-2.8)<.01,JSON.stringify(arrival))
  await photo(page,'chegada-estrada')
  const access=await walk(page,{x:-12,z:1.2},false)
  assert.deepEqual(await frNotebook(),originalFrench)
  report.estrada={idaEVolta:true,chegada:arrival,acesso:access,dadosFrancesesIguais:true}
  await writeFile(metricsFile,JSON.stringify(report,null,2)+'\n')
}

try {
  report[phase] ||= {}
  for (const [name, profile] of Object.entries(profiles)) {
    if (process.env.SHOT_PROFILE && name !== process.env.SHOT_PROFILE) continue
    const context = await browser.newContext(profile)
    try {
      await context.addInitScript(() => {
        Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2 })
        localStorage.setItem('id:local/global', JSON.stringify({ current: 'de', langs: { de: { status: 'focus', level: 'A1' } } }))
        localStorage.setItem('l-de/game/world-view', '2d')
      })
      const page = await context.newPage()
      page.setDefaultTimeout(timeout)
      const errors = []
      page.on('pageerror', e => { errors.push(e.message); console.error(e.message) })
      page.on('console', msg => { if (msg.type() === 'error' && /WebGL|THREE/.test(msg.text())) { errors.push(msg.text()); console.error(msg.text()) } })
      await page.goto(origin + '/?aba=estudar#campanha', { waitUntil: 'domcontentloaded' })
      await button(page, 'Campanha').click()
      await button(page, 'Mundo (beta)').click()
      console.log(name, 'Mundo (beta) selecionado')
      const canvas = page.locator(selector)
      await canvas.waitFor()
      await page.waitForFunction(selector => document.querySelector(selector)?.__worldConnected?.drawnVisit() > 0, selector, { timeout })
      console.log(name, 'primeiro quadro montado')
      await canvas.evaluate(c => {
        const header = document.querySelector('header').getBoundingClientRect().height
        window.scrollBy(0, c.closest('section').getBoundingClientRect().top - header - 5)
      })
      if (await button(page, 'Leve').getAttribute('aria-pressed') === 'false') await button(page, 'Leve').click()
      const overviewRun=!['SHOT_CLOSES','SHOT_ROUTE','SHOT_ROAD','SHOT_ORBITS'].some(key=>process.env[key])
      const initial=phase==='depois'&&overviewRun?await sampleFrames(page,4):undefined
      await page.waitForTimeout(800)
      if (process.env.SHOT_CLOSES) await closeups(page,name==='celular',process.env.SHOT_CLOSES.split(','))
      else if (process.env.SHOT_ROUTE) await keyboardAndMarket(page,name==='celular')
      else if (process.env.SHOT_ROAD) await road(page)
      else if (process.env.SHOT_ORBITS) await orbitTour(page,name==='celular')
      else {
        const home = await measure(page)
        await photo(page, name + '-home')
        const overview = {}
        for (const [key, view] of Object.entries(shots)) {
          await frame(page, view)
          overview[key] = { view, ...await measure(page) }
          await photo(page, name + '-' + key)
        }
        if (phase==='depois' && name==='desktop') {
          await frame(page,{camera:[-32,22,8],target:[0,5,0],fov:45})
          await photo(page,'desktop-panorama')
          await frame(page,{camera:[3,11,5.7],target:[4.5,4.6,14.5],fov:62})
          await photo(page,'desktop-kaufhaus')
        }
        report[phase][name] = { viewport: profile.viewport, inicial: initial, home, ...overview }
        console.log(phase, name, 'home', home.fps, home.maxDraws, home.maxTriangulos, 'norte', overview.norte.maxDraws, overview.norte.maxTriangulos)
        await writeFile(metricsFile, JSON.stringify(report, null, 2) + '\n')
      }
      assert.deepEqual(errors, [])
    } finally { await context.close() }
  }
} finally { await browser.close() }
