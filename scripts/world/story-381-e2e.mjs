// Jornada #381, app real em Chromium. Só perfil/níveis e hora local são
// preparados; todos os itens, arestas e posições vêm de interações da UI.
// Não abre Aventura nem usa atlas para teleportar. RELOAD_ARRIVAL testa a
// interrupção do streaming a partir do checkpoint efetivamente gravado.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright-core')
const [origin = 'http://127.0.0.1:5381', out = 'docs/evidencias/issue-381'] = process.argv.slice(2)
assert(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin), 'usar app local')
const mobile = process.env.PROFILE !== 'desktop'
const free = process.env.FREE === '1', notebook = process.env.NOTEBOOK || 'de'
const ending = process.env.ENDING || 'vitrine'
const prefix = free ? `livre-${notebook}-${mobile?'celular':'desktop'}` : `${mobile?'celular':'desktop'}-${ending}`
const runKey = 'rpg/quest-relogio-esquecido', invKey = 'rpg/inv', locKey = `l-${notebook}/game/world-location`
const de = 'de-altstadt', fr = 'fr-saint-claire', workshop = de + '/werkstatt'
const archive = fr + '/fr-archives', library = fr + '/fr-bibliotheque', bakery = fr + '/fr-boulangerie'
const canvas = 'canvas[aria-label^="Mundo conectado"]'
const resume = process.env.RESUME_STATE ? JSON.parse(await readFile(process.env.RESUME_STATE, 'utf8')) : null
const closed = process.env.CLOSED === '1'
const fixedTime = new Date(2026,11,5,closed?22:11,0)
const timeout = 150_000
const equalPoint = (a,b) => Math.hypot(a.x-b.x,a.z-b.z)<.004
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY ||= '1'
await mkdir(out,{recursive:true})
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-sandbox']})
const context = await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile,
  reducedMotion:'reduce',serviceWorkers:'block',...(resume?{storageState:resume.storage}: {})})
await context.addInitScript(({ notebook, compact }) => {
  if(!localStorage.getItem('id:local/global'))localStorage.setItem('id:local/global',JSON.stringify({current:notebook,langs:{de:{status:'focus',level:'A1'},fr:{status:'focus',level:'B1'}}}))
  if(!localStorage.getItem(`l-${notebook}/game/world-view`))localStorage.setItem(`l-${notebook}/game/world-view`,'beta')
  if(compact) document.addEventListener('DOMContentLoaded',()=>{
    const css=document.createElement('style')
    css.textContent='canvas[aria-label^="Mundo conectado"]{height:238px!important;width:min(100%,370px)!important}'
    document.head.append(css)
  })
},{notebook,compact:process.env.COMPACT==='1'&&process.env.SHOTS==='0'})
await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
const page=await context.newPage()
page.setDefaultTimeout(timeout)
class SegmentDone extends Error {}
const errors=[], report={perfil:prefix,chromium:browser.version(),renderer:'Chromium WebGL/SwiftShader por software; sem GPU física',
  glosas:'alemão A1 / francês B1',passos:[],capturas:[],errosCaptura:[],observacoes:[]}
page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.stack)})
const btn=name=>page.getByRole('button',{name,exact:typeof name==='string'})
const prompt=id=>page.locator(`.connected-world-prompt[data-target="${id}"]`)
const dialog=page.getByRole('dialog')
const doc=key=>page.evaluate(k=>JSON.parse(localStorage.getItem('id:local/'+k)||'null'),key)
const location=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)||'null'),locKey)
const snapshot=()=>page.locator(canvas).evaluate(c=>{
  const d=c.__worldConnected
  return {region:d.region()?.id,point:d.point(),visit:d.drawnVisit(),checkpoint:d.checkpoint(),quality:d.quality(),draws:d.info.render.calls,triangles:d.info.render.triangles}
})
const sameRun=async(before,inv)=>{assert.deepEqual(await doc(runKey),before);assert.deepEqual(await doc(invKey),inv)}
async function tapLocator(l) {
  await l.waitFor({state:'visible'})
  // No reload do vagão a UI aparece antes de o mount da plataforma
  // confirmar que os botões já podem atuar sobre o motor.
  const until=Date.now()+timeout
  while(!await l.isEnabled()){
    if(Date.now()>until)throw Error('controle não habilitado')
    await page.waitForTimeout(150)
  }
  // Scroll real até o controle e confirme o hit; não dependa da espera
  // de estabilidade do compositor WebGL software nem clique através
  // de uma janela sobreposta.
  await l.evaluate(el=>el.scrollIntoView({block:'center',inline:'center',behavior:'instant'}))
  let hit
  for(let attempt=0;attempt<12;attempt++){
    hit=await l.evaluate(el=>{
      const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
      const top=document.elementFromPoint(x,y)
      return {x,y,ok:el.contains(top),top:top?.outerHTML?.slice(0,200)}
    })
    if(hit.ok)break
    // A síntese nativa indisponível em headless pode mostrar um toast
    // temporário sobre o painel. Esperar o toast como usuário, não ocultar.
    await page.waitForTimeout(500)
    await l.evaluate(el=>el.scrollIntoView({block:'center',inline:'center',behavior:'instant'}))
  }
  assert(hit.ok,JSON.stringify(hit))
  if(mobile)await page.touchscreen.tap(hit.x,hit.y);else await page.mouse.click(hit.x,hit.y)
}
async function click(name) {console.log(prefix,'AÇÃO',String(name));await tapLocator(btn(name));console.log(prefix,'recebida',String(name))}
async function waitRegion(id,after=0) {
  await page.waitForFunction(({id,after,canvas})=>{
    const d=document.querySelector(canvas)?.__worldConnected
    return d?.region()?.id===id && d.drawnVisit()>after
  },{id,after,canvas},{polling:120})
  await page.locator('.connected-transition[aria-hidden="true"]').waitFor({state:'attached'})
  console.log(prefix,'REGIÃO',id)
}
const waitPath=()=>page.waitForFunction(sel=>document.querySelector(sel)?.__worldConnected?.path().length===0,canvas,{polling:120})
const waitNo=no=>page.waitForFunction(({key,no})=>JSON.parse(localStorage.getItem('id:local/'+key)||'null')?.no===no,{key:runKey,no},{polling:120})
const waitTrip=phase=>page.waitForFunction(({key,phase})=>JSON.parse(localStorage.getItem(key)||'null')?.rail?.trip?.phase===phase,{key:locKey,phase},{polling:100})
async function step(name) {
  const info={nome:name,local:await location(),run:await doc(runKey),items:(await doc(invKey))?.items,render:await snapshot().catch(()=>null)}
  report.passos.push(info);console.log(prefix,'PASSO',name,info.local?.regionId,info.run?.no,info.local?.rail?.trip?.phase)
  if(process.env.STATE_DIR) {
    await mkdir(process.env.STATE_DIR,{recursive:true})
    await writeFile(join(process.env.STATE_DIR,prefix+'-'+name.replace(/[^a-zA-Z0-9_-]/g,'_')+'.json'),JSON.stringify({storage:await context.storageState(),stage:name}))
  }
  if(process.env.STOP_AT===name)throw new SegmentDone(name)
}
async function photo(name,scene=false) {
  if(scene && process.env.STATE_DIR) {
    const view=await page.locator(canvas).evaluate(c=>{
      const d=c.__worldConnected,cam=d.camera,dir=cam.position.clone()
      cam.getWorldDirection(dir)
      return {region:d.region().id,camera:cam.position.toArray(),target:cam.position.clone().add(dir).toArray(),fov:cam.fov,date:Date.now()}
    })
    await mkdir(process.env.STATE_DIR,{recursive:true})
    await writeFile(join(process.env.STATE_DIR,prefix+'-capture-'+name+'.json'),JSON.stringify({storage:await context.storageState(),view}))
  }
  if(process.env.SHOTS==='0'||scene&&process.env.SCENE_SHOTS!=='1')return
  const path=join(out,prefix+'-'+name+'.jpg')
  console.log(prefix,'CAPTURA',name)
  try{
    if(scene) {
      const data=await page.locator(canvas).evaluate(c=>c.__worldConnected.captureScene())
      assert(data?.startsWith('data:image/jpeg;base64,'))
      await writeFile(path,Buffer.from(data.split(',')[1],'base64'))
    }else await page.screenshot({path,quality:86,scale:'css',animations:'disabled',timeout:25_000})
    report.capturas.push(path)
  }catch(e){report.errosCaptura.push({name,error:e.message});console.warn(prefix,'foto falhou',name,e.message)}
}
async function guideTo(id) {
  await click('Pistas e Bolsa')
  await tapLocator(dialog.locator(`[data-walk="${id}"]`))
  console.log(prefix,'CAMINHAR',id)
}
async function door(label,id,dest,leave=false) {
  const before=(await snapshot()).visit
  await click(label)
  await prompt(id).waitFor()
  await tapLocator(prompt(id).getByRole('button',{name:leave?'Sair':'Entrar',exact:true}))
  await waitRegion(dest,before)
}
async function exitRoom(dest) {await door('Ir à saída','street',dest,true)}
async function guided(label,next,close=true) {
  await click(label)
  await click('Ler com tradução e seguir')
  await click('Continuar com tradução')
  if(next)await waitNo(next)
  if(close)await click('Voltar ao mundo')
}
async function gesture(label,next) {await click(label);await waitNo(next);await click('Voltar ao mundo')}
async function close() {await click('Voltar ao mundo');await dialog.waitFor({state:'hidden'});await page.waitForTimeout(180)}
async function pick(point) {
  const dismiss=btn('Dispensar aviso de desempenho')
  if(await dismiss.isVisible())await tapLocator(dismiss)
  const pix=await page.locator(canvas).evaluate((c,p)=>{
    const cam=c.__worldConnected.camera,r=c.getBoundingClientRect(),v=cam.position.clone().set(...p).project(cam)
    const x=r.left+(v.x+1)*r.width/2,y=r.top+(1-v.y)*r.height/2
    return {x,y,valid:document.elementFromPoint(x,y)===c}
  },point)
  assert(pix.valid,JSON.stringify({point,pix}))
  if(mobile)await page.touchscreen.tap(pix.x,pix.y);else await page.mouse.click(pix.x,pix.y)
}
async function fixedCamera(camera,target,fov=40) {
  // Close diagnóstico do frame real, sem tocar no avatar, colisão ou save.
  await page.locator(canvas).evaluate((c,{camera,target,fov})=>{
    const cam=c.__worldConnected.camera
    cam.__originalLookAt ||= cam.lookAt;cam.__originalProjection ||= cam.updateProjectionMatrix
    cam.fov=fov;cam.__originalProjection()
    cam.updateProjectionMatrix=function(){this.fov=fov;return this.__originalProjection()}
    cam.lookAt=function(){this.position.set(...camera);return this.__originalLookAt(...target)}
  },{camera,target,fov})
  await page.waitForFunction(({canvas,camera})=>{
    const c=document.querySelector(canvas).__worldConnected.camera.position
    return Math.hypot(c.x-camera[0],c.y-camera[1],c.z-camera[2])<.005
  },{canvas,camera},{polling:100})
}
async function restoreCamera() {
  await page.locator(canvas).evaluate(c=>{
    const cam=c.__worldConnected.camera
    if(cam.__originalLookAt){cam.lookAt=cam.__originalLookAt;cam.updateProjectionMatrix=cam.__originalProjection;delete cam.__originalLookAt;delete cam.__originalProjection}
  })
}
const windowFrame=()=>fixedCamera([-29.6,2.65,-9.1],[-30.74,1.3,-12.28],mobile?58:39)
async function studySnapshot() {
  // A visita não incrementa nem mesmo o contador de tempo do caderno.
  // Excluir somente resumo derivado do agente (boot) e eventos, verificados
  // separadamente por língua.
  return page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).filter(k=>/^id:local\/l-(de|fr)(\/|$)/.test(k)&&!k.includes('/agent/summary')&&!k.includes('/events/'))
    .sort().map(k=>[k,localStorage.getItem(k)])))
}
async function inspectEvents() {
  await page.evaluate(async()=>{const m=await import('/src/lib/events.ts');await m.flushEvents()})
  return page.evaluate(()=>Object.entries(localStorage).filter(([k])=>/^id:local\/l-(de|fr)\/events\//.test(k))
    .flatMap(([k,v])=>(JSON.parse(v).events||[]).filter(e=>e.meta?.rpg==='relogio-esquecido').map(e=>({key:k,item:e.item,lang:e.lang,hints:e.hints,meta:e.meta}))))
}
async function railTrip(first,from,to,withQuest,shot,forceReload=false) {
  await click('Ir à estação')
  await dialog.locator('.rail-departures').waitFor()
  if(shot)await photo(shot)
  if(withQuest)await guided(from===de?'Ler o painel e embarcar':'Ouvir a partida e voltar a Freiburg',to===fr?'archives':'reencontro',false)
  else await click('Embarcar para '+(to===fr?'Saint-Claire':'Freiburg'))
  await waitTrip('aboard')
  const railDialog=page.locator('dialog.rail-dialog')
  await railDialog.waitFor({state:'visible'})
  assert.equal((await location()).rail.seen,!first)
  if(first) {
    assert.equal(await btn('Pular viagem').count(),0)
    // Durante os três segundos do anúncio o diálogo pode mudar de altura.
    // Esperar a fala final estabilizar antes dos toques de inspeção.
    await railDialog.getByText(/Próxima parada · anúncio/).waitFor()
    async function look(name,detail) {
      for(let i=0;i<3;i++){
        await click(name)
        try{
          await page.waitForFunction(({key,detail})=>JSON.parse(localStorage.getItem(key)||'null')?.rail?.trip?.detail===detail,{key:locKey,detail},{timeout:6000,polling:120})
          return
        }catch(e){if(i===2)throw e}
      }
    }
    await look('Falar com passageiro','passenger')
    await look('Olhar pela janela','window')
    await look('Falar com passageiro','passenger')
    await photo('02-vagao')
    await step('vagao-antes-reload')
    const before=await location(),r=await doc(runKey),i=await doc(invKey)
    await page.reload({waitUntil:'domcontentloaded'})
    await railDialog.waitFor({state:'visible'})
    await btn('Desembarcar').waitFor({state:'visible'})
    // O vagão restaura o passageiro, o anúncio, a rota e o checkpoint.
    assert.equal(await btn('Falar com passageiro').getAttribute('aria-pressed'),'true')
    assert.deepEqual((await location()).rail,before.rail)
    await sameRun(r,i)
    await step('vagao-depois-reload')
    await click('Desembarcar')
  }else {
    await btn('Pular viagem').waitFor()
    if(forceReload) await page.evaluate(key=>{
      const timer=setInterval(()=>{
        if(JSON.parse(localStorage.getItem(key)||'null')?.rail?.trip?.phase==='arriving'){
          clearInterval(timer);sessionStorage.setItem('381-reloaded-arrival','yes');window.location.reload()
        }
      },10)
    },locKey)
    try {await click('Pular viagem')}catch(e){
      if(!forceReload||await page.evaluate(()=>sessionStorage.getItem('381-reloaded-arrival')).catch(()=>null)!=='yes')throw e
    }
  }
  await waitRegion(to)
  const landed=await location()
  assert.equal(landed.regionId,to)
  assert.equal(landed.rail.seen,true);assert.equal(landed.rail.trip,undefined)
  assert(equalPoint(landed.point,to===fr?{x:-2,z:18.4}:{x:-26,z:9.5}),JSON.stringify(landed))
  assert(equalPoint((await snapshot()).point,landed.point))
  if(forceReload){assert.equal(await page.evaluate(()=>sessionStorage.getItem('381-reloaded-arrival')),'yes');report.reloadDesembarque=true}
  await step(to===fr?'gare-saint-claire':'haltestelle-retorno')
  if(shot) {
    if(to===fr||process.env.RETURN_SHOT==='1')await photo(to===fr?'03-chegada-saint-claire':'06-chegada-freiburg')
    await photo(to===fr?'03-gare-canvas':'06-haltestelle-canvas',true)
  }
}

async function showMemory() {
  const text=dialog.getByText(ending==='familia'?/Hannas Bild/:/Élises Uhr/)
  for(let attempt=0;attempt<3;attempt++){
    if(await text.isVisible())break
    if(await dialog.isVisible())await click('Fechar (Esc)')
    await page.waitForTimeout(250)
    // A etiqueta do NPC é um alvo 3D real (raycast), também após a quest.
    if(attempt===0&&await prompt('frau-sommer').isVisible())
      await tapLocator(prompt('frau-sommer').getByRole('button',{name:'Falar',exact:true}))
    else await pick([2,2.03,-1.75])
    try{await text.waitFor({timeout:15_000});break}catch(e){if(attempt===2)throw e}
  }
  await text.waitFor({state:'visible'})
  await photo('07-saudacao-reencontro');await close()
}
async function finalWindow() {
  if((await snapshot()).region===workshop)await exitRoom(de)
  await step('reencontro')
  await click('Ir à Uhrenwerkstatt Sommer');await waitPath();await prompt('door-werkstatt').waitFor()
  await windowFrame();await photo('07-vitrine-depois',true);await restoreCamera()
  // O motor agrupa gravações a 750 ms e descarrega o último ponto
  // SEGURO no pagehide. Comparar com o checkpoint em memória, não com
  // a gravação anterior à caminhada em direção à soleira.
  const saved=(await snapshot()).checkpoint,r=await doc(runKey),i=await doc(invKey)
  await page.reload({waitUntil:'domcontentloaded'});await waitRegion(de)
  assert(equalPoint((await snapshot()).point,saved.point));await sameRun(r,i)
  await windowFrame();await photo('07-vitrine-depois-reload',true);await restoreCamera()
}

try {
  await page.clock.setFixedTime(fixedTime)
  await page.goto(origin+'/#jogar',{waitUntil:'domcontentloaded'})
  const start=resume?(await location()).regionId:notebook==='fr'?fr:de
  await waitRegion(start)
  if(await btn('Leve').getAttribute('aria-pressed')==='false')await click('Leve')
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  if(free){
    const first=notebook==='fr'?de:fr, home=notebook==='fr'?fr:de
    const initial=await doc(runKey),inv=await doc(invKey)
    const foreignKey=`l-${notebook==='fr'?'de':'fr'}/game/world-location`
    const foreign=await page.evaluate(k=>localStorage.getItem(k),foreignKey)
    await railTrip(true,home,first,false,'01-painel-livre')
    const foreignTime=await studySnapshot()
    // Um ciclo do contador de 15 s com o mundo estrangeiro ativo.
    await page.waitForTimeout(16000)
    assert.deepEqual(await studySnapshot(),foreignTime)
    report.isolamento={tempoCadernoIgual:true,documentosEstudoIguais:true}
    await railTrip(false,first,home,false,'05-painel-volta-livre',true)
    await sameRun(initial,inv)
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),foreignKey),foreign)
    assert.equal(await doc('global').then(g=>g.current),notebook)
    if(notebook==='fr'&&process.env.CHECK_STUDY==='1'){
      await door('Ir à Archives · Saint-Claire','door-archives',archive)
      await pick([-3.40,1.25,-2.80])
      await prompt('arquivo').getByRole('button',{name:'Entrar',exact:true}).waitFor()
      await tapLocator(prompt('arquivo').getByRole('button',{name:'Entrar',exact:true}))
      await page.getByRole('dialog',{name:'Cards',exact:true}).waitFor()
      await click('Fechar (Esc)')
      report.estacaoPreservada='Archives → sala de consulta → Cards, caderno fr'
    }
  }else{
    assert.equal(notebook,'de')
    // Cada etapa pode retomar um storageState real produzido por esta
    // própria jornada, se o compositor do servidor for interrompido.
    if(!resume || (await doc(runKey))?.no==='chegada' || !(await doc(runKey))) {
      await guideTo('re-canhoto-47')
      await guided('Pegar e ler o canhoto no banco','oficina')
    }
    if((await doc(runKey)).no==='oficina'){
      if(closed){
        await guideTo('campainha');await gesture('Tocar a campainha dos fundos','porta')
      }else{
        await door('Ir à Uhrenwerkstatt Sommer','door-werkstatt',workshop)
        await guideTo('frau-sommer');await guided('Perguntar sobre o relógio nº 47','porta')
        await exitRoom(de)
      }
    }
    if((await doc(runKey)).no==='porta'){
      await guideTo('consulta-47')
      await guided('Ler a cópia na caixa externa (nº 47)','trem')
      await step('pista-em-maos')
    }
    if((await doc(runKey)).no==='trem'){
      await railTrip(true,de,fr,true,'01-painel-partidas')
      await step('atravessou-fronteira')
      await click('Mapa-múndi')
      assert.match(await page.locator('[aria-current="location"]').textContent(),/Quartier Saint-Claire/)
      await page.getByText('Trem · linha fictícia').waitFor()
      await photo('03-atlas')
      await click('Fechar')
      const platform=await location()
      await page.reload({waitUntil:'domcontentloaded'});await waitRegion(fr)
      assert(equalPoint((await snapshot()).point,platform.point))
      await step('reload-plataforma-francesa')
    }
    const profileBefore=await studySnapshot()
    const foreignLocation=await page.evaluate(()=>localStorage.getItem('l-fr/game/world-location'))
    report.retomada=resume?.stage||null
    const germanEvidenceBefore=(await inspectEvents()).filter(e=>e.key.includes('/l-de/'))
    const profileLevels=(await doc('global')).langs
    async function checkVisitIsolation() {
      assert.deepEqual(await studySnapshot(),profileBefore)
      assert.deepEqual((await doc('global')).langs,profileLevels)
      assert.equal(await page.evaluate(()=>localStorage.getItem('l-fr/game/world-location')),foreignLocation)
      const events=await inspectEvents()
      assert.deepEqual(events.filter(e=>e.key.includes('/l-de/')),germanEvidenceBefore)
      assert(events.some(e=>e.key.includes('/l-fr/')&&e.item.endsWith('/re-carta')))
      report.isolamento={documentosEstudoIguais:true,tempoCadernoIgual:true,niveisIguais:true,checkpointFrIgual:true,keys:Object.keys(profileBefore)}
      report.eventosAtoFrances=events
    }
    if((await doc(runKey)).no==='archives' && !(await doc(runKey)).flags.includes('re-minuto-nosso')) {
      // A biblioteca não está marcada como objetivo: entra-se para explorar.
      // O álbum é escolhido pelo objeto 3D realmente visível.
      if(!closed) {
        if((await snapshot()).region!==library)await door('Ir à Bibliothèque','door-bibliotheque',library)
        await photo('04a-bibliotheque',true)
        try{await pick([.95,.98,-.9])}catch(e){
          console.warn('Álbum não estava livre na projeção, aproximando pelo prompt real.',e.message)
          await prompt('album-fotos').waitFor({timeout:20_000})
          await tapLocator(prompt('album-fotos').getByRole('button',{name:'Examinar',exact:true}))
        }
        await gesture('Visitar a biblioteca e o álbum','album')
        await guideTo('photo-quai-verso')
        await guided('Virar a foto e levar uma cópia','archives')
        assert.equal((await doc(invKey)).items['re-photo-quai'],1)
        await exitRoom(fr)
        await step('segredo-descoberto')
      }
    }
    if((await doc(runKey)).no==='archives'){
      if((await snapshot()).region===library)await exitRoom(fr)
      if((await snapshot()).region!==archive)await door('Ir à Archives · Saint-Claire','door-archives',archive)
      await photo('04-interior-archives',true)
      if(resume?.stage!=='reload-interior-frances'){
      await photo('04-interior-hud')
      if(!closed) {
        await guideTo('nadia')
        await btn('Perguntar a Nadia por Élise').waitFor()
        await close()
      }
      const checkpoint=await location(),r=await doc(runKey),i=await doc(invKey)
      await page.reload({waitUntil:'domcontentloaded'});await waitRegion(archive)
      assert(equalPoint((await snapshot()).point,checkpoint.point))
      if(!closed)assert(!equalPoint(checkpoint.point,{x:0,z:1.4}),'reload deve testar posição além do spawn da sala')
      assert.deepEqual((await location()).returns,checkpoint.returns);await sameRun(r,i)
      await step('reload-interior-frances')
      }
      if(closed){await exitRoom(fr);await guideTo('ficha-contact');await gesture('Consultar a ficha de contato de Élise','boulangerie')}
      else{
        await guideTo('nadia')
        await photo('04-nadia')
        await guided('Perguntar a Nadia por Élise','boulangerie')
        await exitRoom(fr)
        await step('arquivo-resolvido')
      }
    }
    if((await doc(runKey)).no==='boulangerie'){
      if((await snapshot()).region===archive)await exitRoom(fr)
      if((await snapshot()).region!==bakery)await door('Ir à Boulangerie','door-boulangerie',bakery)
      await photo('05-padaria',true)
      if(closed){await guideTo('enveloppe-messager');await gesture('Pegar o envelope separado por Lucie','carta')}
      else{await guideTo('lucie');await guided('Pedir licença para ler a carta','carta')}
      await step('carta-autorizada')
    }
    if((await doc(runKey)).no==='carta'){
      if(!(await doc(runKey)).flags.includes('re-carta-lida')){
        await guideTo('re-lettre-elise')
        await guided('Ler a carta de Élise','carta')
      }
      await guideTo('mesa-choix')
      await btn('« Elle reste ici. » — Fica com Lucie').waitFor()
      await photo('05-escolha')
      assert.equal(await btn('« Elle reste ici. » — Fica com Lucie').count(),1)
      assert.equal(await btn('« On la prête. » — Empréstimo a Sommer').count(),1)
      await gesture(ending==='familia'?'« Elle reste ici. » — Fica com Lucie':'« On la prête. » — Empréstimo a Sommer','retour')
      await checkVisitIsolation()
      if(ending==='familia')await photo('05-relogio-familia',true)
      await step('escolha-francesa')
      await exitRoom(fr)
    }
    if((await doc(runKey)).no==='retour'){
      if((await snapshot()).region===bakery)await exitRoom(fr)
      // Visita não muda idioma ativo nem documentos de estudo. A evidência
      // de ações francesas pertence somente ao namespace francês.
      await checkVisitIsolation()
      await railTrip(false,fr,de,true,'06-painel-volta')
    }
    if((await doc(runKey)).no==='reencontro'){
      assert.equal((await doc(invKey)).items['re-fahrkarte'],undefined)
      await click('Ir à Uhrenwerkstatt Sommer');await waitPath();await prompt('door-werkstatt').waitFor()
      await windowFrame();await photo('07-vitrine-antes',true);await restoreCamera()
      if(closed){
        await guideTo(ending==='familia'?'caixa-recados':'campainha')
        await gesture(ending==='familia'?'Deixar carta na caixa de recados':'Tocar a campainha com carta e relógio','fim-'+ending)
      }else{
        const visit=(await snapshot()).visit
        await tapLocator(prompt('door-werkstatt').getByRole('button',{name:'Entrar',exact:true}))
        await waitRegion(workshop,visit)
        await guideTo('frau-sommer')
        // O texto exato vem da aresta do grafo; os dois desfechos têm
        // respostas distintas e usam a mesma interação 3D.
        const action=dialog.getByRole('button',{name:ending==='familia'?'Entregar a carta de Élise':'Entregar carta e relógio',exact:true})
        console.log(prefix,'opções reencontro',await dialog.getByRole('button').allTextContents())
        await tapLocator(action);await click('Ler com tradução e seguir');await click('Continuar com tradução')
        await waitNo('fim-'+ending);await close()
        await step('reuniao-confirmada')
        await showMemory()
        await exitRoom(de)
      }
      await finalWindow()
    }else if(resume&&(await doc(runKey)).terminada){
      // Se um ensaio foi interrompido pelo compositor *depois* da entrega,
      // continuar o reencontro real em vez de fabricar um save de vitrine.
      if((await snapshot()).region===workshop&&!closed)await showMemory()
      await finalWindow()
    }

    assert.equal((await doc(runKey)).terminada,true)
    assert.equal((await doc(invKey)).items['re-taschenuhr-47'],undefined)
    assert((await doc(runKey)).flags.includes('re-reencontro'))
    assert.equal((await doc('global')).current,'de')
    await step('fim-com-memoria')
  }
  assert.deepEqual(errors,[])
  report.eventos=await inspectEvents()
  report.errosPagina=errors
  report.resultado='ok'
} catch (e) {
  if(e instanceof SegmentDone) {
    report.resultado='segmento-ok';report.segmento=e.message;report.errosPagina=errors
    assert.deepEqual(errors,[])
  } else {
  report.resultado='falhou';report.erro=String(e.stack||e);report.errosPagina=errors
  console.error(e)
  try{console.log('DOM FINAL',await page.locator('body').innerText({timeout:3000}));await photo('falha');await step('falha')}catch{}
  process.exitCode=1
  }
} finally{
  await writeFile(join(out,prefix+(process.env.REPORT_SUFFIX?'-'+process.env.REPORT_SUFFIX:'')+'-jornada.json'),JSON.stringify(report,null,2)+'\n')
  await browser.close()
}
