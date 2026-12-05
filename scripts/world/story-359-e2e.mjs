// Jornada da issue #359, na aplicação real, com relógio local fixado pelo
// Playwright para testar as duas janelas do calendário; nenhum Run, item,
// vínculo ou checkpoint é preparado. Câmera diagnóstica só para closes.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright-core')
const [origin = 'http://127.0.0.1:5359', out = 'docs/evidencias/issue-359'] = process.argv.slice(2)
assert(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin), 'usar somente app local')
const resumed = process.env.RESUME_STATE ? JSON.parse(await readFile(process.env.RESUME_STATE,'utf8')) : null
const mobile = process.env.PROFILE === 'celular', prefix = mobile ? 'celular' : 'desktop'
const timeout = 150_000, selector = 'canvas[aria-label^="Mundo conectado"]'
const runKey = 'rpg/quest-relogio-esquecido', invKey = 'rpg/inv'
const street = 'de-altstadt', workshop = street + '/werkstatt', reading = street + '/antiquariat-archiv'
const canhoto = 're-canhoto-47', watch = 're-taschenuhr-47', record = 're-registro-47'
const openAt = new Date(2026,11,5,10,50), closedAt = new Date(2026,11,5,22,0)
const samePoint = (a,b,e=.005) => Math.hypot(a.x-b.x,a.z-b.z)<e
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY ||= '1'
await mkdir(out, {recursive:true})
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true,
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-sandbox'] })
const context = await browser.newContext({ viewport:mobile?{width:390,height:844}:{width:1280,height:800},
  deviceScaleFactor:1, hasTouch:mobile, isMobile:mobile, reducedMotion:'reduce', serviceWorkers:'block', ...(resumed ? {storageState:resumed.storage} : {}) })
await context.addInitScript(() => {
  if (!localStorage.getItem('id:local/global')) localStorage.setItem('id:local/global', JSON.stringify({
    current:'de',langs:{de:{status:'focus',level:'A1'},fr:{status:'focus',level:'A1'}} }))
  if (!localStorage.getItem('l-de/game/world-view')) localStorage.setItem('l-de/game/world-view','beta')
})
await context.route('**/*', r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort())
const page = await context.newPage()
page.setDefaultTimeout(timeout)
const errors=[], report={perfil:prefix, chromium:browser.version(), renderer:'WebGL SwiftShader por software, sem GPU física', passos:[], medidas:[]}
page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR', e.stack)})
page.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL/.test(m.text()))errors.push(m.text())})
const btn = name => page.getByRole('button',{name,exact:typeof name==='string'})
const dialog = page.getByRole('dialog')
const action = async locator => {
  if(process.env.FAST==='1') {
    await locator.waitFor({state:'visible'})
    return mobile ? locator.tap({force:true}) : locator.click({force:true})
  }
  return mobile ? locator.tap() : locator.click()
}
const tap = async name => { console.log(prefix,'AÇÃO',String(name)); await action(btn(name)); console.log(prefix,'ação recebida') }
const doc = key => page.evaluate(k=>JSON.parse(localStorage.getItem('id:local/'+k)||'null'),key)
const prompt = id => page.locator(`.connected-world-prompt[data-target="${id}"]`)
const snapshot = () => page.locator(selector).evaluate(c=>{
  const d=c.__worldConnected
  return {region:d.region()?.id,point:d.point(),visit:d.drawnVisit(),checkpoint:d.checkpoint(),
    quality:d.quality(),draws:d.info.render.calls,triangles:d.info.render.triangles}
})
async function waitRegion(id,after=0) {
  await page.waitForFunction(({id,after,selector})=>{
    const d=document.querySelector(selector)?.__worldConnected
    return d?.region()?.id===id&&d.drawnVisit()>after
  },{id,after,selector},{polling:100})
  await page.locator('.connected-transition[aria-hidden="true"]').waitFor({state:'attached'});console.log(prefix,'REGIÃO',id)
}
const waitNo = no => page.waitForFunction(({key,no})=>JSON.parse(localStorage.getItem('id:local/'+key)||'null')?.no===no,{key:runKey,no},{polling:100})
const waitPath = () => page.waitForFunction(selector=>document.querySelector(selector)?.__worldConnected?.path().length===0,selector,{polling:100})
async function photo(name) {
  if(process.env.SHOTS==='0') return
  await page.waitForTimeout(180)
  const path=join(out,prefix+'-'+name+'.jpg')
  const hasDialog=await dialog.count()>0
  if(hasDialog && (process.env.DIALOG_SHOTS==='0' || process.env.DIALOG_SHOTS==='key' &&
    !['sommer-historia','porta-fechada-aviso','diario-mesmo-save','saudacao-depois','vida-feira'].includes(name))) return
  if(process.env.STATE_DIR && !hasDialog) {
    await mkdir(process.env.STATE_DIR,{recursive:true})
    const state=await context.storageState()
    const view=await page.locator(selector).evaluate(c=>{
      const d=c.__worldConnected,cam=d.camera,dir=cam.position.clone()
      cam.getWorldDirection(dir)
      return {date:Date.now(),region:d.region().id,camera:cam.position.toArray(),target:cam.position.clone().add(dir).toArray(),fov:cam.fov}
    })
    await writeFile(join(process.env.STATE_DIR,prefix+'-'+name+'.json'),JSON.stringify({storage:state,view}))
  }
  if(process.env.STATE_ONLY==='1') return
  console.log(prefix,'FOTO',name)
  try {
    if(hasDialog) {
      await page.screenshot({path,quality:86,scale:'css',animations:'disabled',timeout:18000})
    } else {
      // Captura do render WebGL real, sem moldura do DOM. Desenha o mesmo
      // quadro/câmera já visível; não muda estado nem posição do avatar.
      const url=await page.locator(selector).evaluate(c=>c.__worldConnected.captureScene())
      assert(url?.startsWith('data:image/jpeg;base64,'))
      await writeFile(path,Buffer.from(url.split(',')[1],'base64'))
    }
    console.log(prefix,'CAPTURA',name)
  } catch(error) {
    console.warn(prefix,'captura falhou',name,error.message)
    report.errosCaptura ||= []
    report.errosCaptura.push({name: name,erro:error.message})
  }
}
async function stepReport(name) {
  const data={name,snapshot:await snapshot(),run:await doc(runKey),items:(await doc(invKey))?.items}
  report.passos.push(data); console.log(prefix,name, data.snapshot.region,data.run?.no,data.snapshot.point)
}
async function fixed(camera,target,fov=40) {
  await page.locator(selector).evaluate((c,{camera,target,fov})=>{
    const cam=c.__worldConnected.camera
    cam.__originalLookAt ||= cam.lookAt; cam.__originalProjection ||= cam.updateProjectionMatrix
    cam.fov=fov;cam.__originalProjection()
    cam.updateProjectionMatrix=function(){this.fov=fov;return this.__originalProjection()}
    cam.lookAt=function(){this.position.set(...camera);return this.__originalLookAt(...target)}
  },{camera,target,fov})
  await page.waitForFunction(({selector,camera})=>{
    const c=document.querySelector(selector).__worldConnected.camera.position
    return Math.hypot(c.x-camera[0],c.y-camera[1],c.z-camera[2])<.005
  },{selector,camera},{polling:100})
}
async function restoreCamera() {
  await page.locator(selector).evaluate(c=>{
    const cam=c.__worldConnected.camera
    if(cam.__originalLookAt){cam.lookAt=cam.__originalLookAt;cam.updateProjectionMatrix=cam.__originalProjection;delete cam.__originalLookAt;delete cam.__originalProjection}
  })
}
async function measure(name) {
  if(process.env.MEASURE==='0') return
  const metrics=await page.locator(selector).evaluate(async c=>{
    const d=c.__worldConnected, gl=c.getContext('webgl2'), frames=[]
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    const renderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
    const pixel=new Uint8Array(4)
    let last=performance.now()
    const start=last
    await new Promise(resolve=>{
      function frame(){gl.finish();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);const now=performance.now();frames.push({ms:now-last,draws:d.info.render.calls,triangles:d.info.render.triangles,quality:d.quality()});last=now
        if(now-start>=3000&&frames.length>=5)resolve();else requestAnimationFrame(frame)}
      requestAnimationFrame(frame)
    })
    const ms=frames.slice(1).map(f=>f.ms).sort((a,b)=>a-b)
    return {renderer,frames, fps:ms.length*1000/ms.reduce((sum,t)=>sum+t,0),p95Ms:ms[Math.ceil(ms.length*.95)-1],
      drawsMax:Math.max(...frames.map(f=>f.draws)),trianglesMax:Math.max(...frames.map(f=>f.triangles)),geometry:d.info.memory.geometries,textures:d.info.memory.textures,dpr:c.width/c.clientWidth}
  })
  report.medidas.push({name,...metrics});console.log(prefix,'medidas',name,metrics.fps.toFixed(2),metrics.drawsMax,metrics.trianglesMax)
}
async function guideTo(id) {
  await tap('Pistas e Bolsa')
  await action(dialog.locator(`[data-walk="${id}"]`)); console.log(prefix,'CAMINHAR',id)
}
async function toDoor(label,id) {
  await tap(label); await waitPath(); await prompt(id).waitFor(); console.log(prefix,'SOLEIRA',id,(await snapshot()).point)
}
async function interact(id,name) {
  await prompt(id).waitFor();console.log(prefix,'INTERAGIR',id,name)
  if(mobile)await action(prompt(id).getByRole('button',{name,exact:true}));else await page.keyboard.press('f')
  console.log(prefix,'interação recebida')
}
async function closedDoor() {
  await toDoor('Ir à Leseraum','brandt-leseraum-porta')
  await interact('brandt-leseraum-porta','Ler aviso · fechada')
  await dialog.getByText(/Leseraum geschlossen/).waitFor()
  await dialog.getByText(/Leseraum nur während/).waitFor()
  assert.equal((await snapshot()).region,street)
  await photo('porta-fechada-aviso')
  await tap('Voltar ao mundo')
}
async function guided(label,next,shot) {
  await tap(label)
  await tap('Ler com tradução e seguir')
  if(shot)await photo(shot)
  await tap('Continuar com tradução')
  await waitNo(next)
  await tap('Voltar ao mundo')
}
// Clique/toque no objeto projetado pela câmera do próprio jogo. Nenhuma
// coordenada do avatar é escrita; o motor ainda executa raycast e rota A*.
async function pick(point) {
  const dismiss=btn('Dispensar aviso de desempenho')
  if(await dialog.count()===0 && await dismiss.isVisible()) await action(dismiss)
  const pix=await page.locator(selector).evaluate((c, p)=>{
    const cam=c.__worldConnected.camera,r=c.getBoundingClientRect(),v=cam.position.clone().set(...p).project(cam)
    const x=r.left+(v.x+1)*r.width/2,y=r.top+(1-v.y)*r.height/2
    return {x,y,valid:document.elementFromPoint(x,y)===c}
  },point)
  assert(pix.valid, JSON.stringify({point,pix}))
  if(mobile) await page.touchscreen.tap(pix.x,pix.y);else await page.mouse.click(pix.x,pix.y)
}
const workshopFrame = () => fixed([-28,5.4,-2.5],[-28.5,3.2,-12.3],mobile?70:46)
const caseFrame = () => fixed([1.5,3.6,1.5],[-.6,1.05,-1.55],mobile?54:40)
const readingFrame = () => fixed([-33,3.1,8.4],[-35.05,1.45,13.7],mobile?66:43)
const windowFrame = () => fixed([-29.6,2.65,-9.1],[-30.74,1.3,-12.28],mobile?58:39)
try {
  await page.clock.setFixedTime(resumed ? new Date(resumed.view.date) : mobile?closedAt:openAt)
  await page.goto(origin+'/#jogar',{waitUntil:'domcontentloaded'});console.log(prefix,'app carregado')
  await waitRegion(street);console.log(prefix,'praça pronta')
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  if(await btn('Leve').getAttribute('aria-pressed')==='false')await tap('Leve')
  const fromClue=resumed && (await doc(runKey))?.no==='trem'
  if(fromClue){
    assert.equal((await doc(invKey)).items[record],1)
    report.retomada='StorageState real da saída da sala de leitura após fechar a feira, com pista salva.'
    await stepReport('retomada da pista após sala de leitura 3D')
  }else{
  if(resumed){
    assert.equal((await doc(runKey)).no,'oficina')
    assert.equal((await doc(invKey)).items[canhoto],1)
    report.retomada = 'StorageState do percurso real: canhoto clicado na Haltestelle, antes de entrar na oficina.'
    await stepReport('retomada da rua após captura anterior')
  }else{
    await photo('inicio-praca')
    await measure('spawn')
    // Ações reais de teclado, toque e raycast. No desktop, ouvir o anúncio
    // conduz ao banco, onde o papel é clicado diretamente no 3D.
    if(!mobile){
      const initial=(await snapshot()).point
      await page.locator(selector).focus()
      await page.keyboard.down('d')
      try {await page.waitForFunction(({selector,initial})=>{
        const p=document.querySelector(selector).__worldConnected.point()
        return Math.hypot(p.x-initial.x,p.z-initial.z)>.12
      },{selector,initial},{polling:100})}finally{await page.keyboard.up('d')}
      await guideTo('alto-falante-chegada')
      await guided('Escutar o anúncio de chegada','chegada','anuncio')
      await fixed([-26.5,1.9,9],[-26.7,.62,6.04],40)
      await photo('canhoto-no-banco')
      await pick([-26.7,.63,6.04]);await restoreCamera()
      try { await dialog.getByRole('button',{name:'Pegar e ler o canhoto no banco',exact:true}).waitFor({timeout:20000}) }
      catch {
        // Não fingir uma seleção 3D: se o papel ficou sob o vidro/oclusão,
        // registrar e caminhar até o próprio ponto de interação pela pista.
        report.papel= 'rota acessível (pick do papel não confirmado)'
        if(await dialog.count()) await tap('Fechar (Esc)')
        await guideTo(canhoto)
      }
    }else await guideTo(canhoto)
    await dialog.getByRole('button',{name:'Pegar e ler o canhoto no banco',exact:true}).waitFor()
    await guided('Pegar e ler o canhoto no banco','oficina','canhoto')
    assert.equal((await doc(invKey)).items[canhoto],1)
    await stepReport('canhoto recolhido')
  }
  await toDoor('Ir à Uhrenwerkstatt Sommer','door-werkstatt')
  await workshopFrame();await photo('fachada-oficina');await restoreCamera()
  if(!mobile){await windowFrame();await photo('vitrine-rua-antes');await restoreCamera()}
  const before=await snapshot()
  await interact('door-werkstatt','Entrar')
  await waitRegion(workshop,before.visit)
  await page.waitForTimeout(2800)
  await photo('interior-oficina')
  await measure('oficina')
  await caseFrame();await photo('gaveta-antes');await restoreCamera()
  if(mobile){
    // Fora do expediente, não há corpo da relojoeira esperando na oficina.
    await tap('Pistas e Bolsa')
    assert.equal(await dialog.locator('[data-walk="frau-sommer"]').count(),0)
    await tap('Fechar (Esc)')
    await toDoor('Ir à saída','street')
    await interact('street','Sair');await waitRegion(street,before.visit)
    await guideTo('campainha')
    await dialog.getByRole('button',{name:'Tocar a campainha dos fundos',exact:true}).waitFor()
    await tap('Tocar a campainha dos fundos');await waitNo('porta')
    await dialog.getByText(/Für den Finder von Nr. 47/).waitFor()
    await photo('campainha-recado');await tap('Voltar ao mundo')
  }else{
    await guideTo('frau-sommer')
    await dialog.getByRole('button',{name:'Perguntar sobre o relógio nº 47',exact:true}).waitFor()
    await guided('Perguntar sobre o relógio nº 47','porta','sommer-historia')
    await caseFrame();await photo('gaveta-depois');await restoreCamera()
    const checkpoint=await snapshot()
    const run=await doc(runKey),inv=await doc(invKey)
    await page.reload({waitUntil:'domcontentloaded'});await waitRegion(workshop)
    assert(samePoint((await snapshot()).point,checkpoint.checkpoint.point))
    assert.deepEqual(await doc(runKey),run);assert.deepEqual(await doc(invKey),inv)
    await caseFrame();await photo('gaveta-depois-reload');await restoreCamera();await stepReport('reload na oficina')
    await tap('Pistas e Bolsa');await tap('Examinar na Bolsa')
    await guided('Ler a inscrição sob a tampa','porta','inscricao-bolsa')
    assert((await doc(runKey)).flags.includes('re-gravura-lida'))
    await toDoor('Ir à saída','street')
    const inside=await snapshot()
    await interact('street','Sair');await waitRegion(street,inside.visit)
    const outside=await snapshot()
    assert(samePoint(outside.point,inside.checkpoint.returns.at(-1).point),'retorno à soleira original')
    await stepReport('saída oficina')
  }
  assert.equal((await doc(invKey)).items[watch],1)
  assert.equal((await doc(runKey)).no,'porta')
  if(mobile){
    await toDoor('Ir à Leseraum','brandt-leseraum-porta')
    await readingFrame();await photo('porta-fechada');await restoreCamera()
    await closedDoor()
    await guideTo('consulta-47')
    await dialog.getByRole('button',{name:'Ler a inscrição sob a tampa',exact:true}).waitFor()
    await guided('Ler a inscrição sob a tampa','porta','inscricao-frances')
    await guideTo('consulta-47')
    await guided('Ler a cópia na caixa externa (nº 47)','trem','copia-externa')
  }else{
    await toDoor('Ir à Leseraum','brandt-leseraum-porta')
    await readingFrame();await photo('porta-aberta');await restoreCamera()
    const prev=await snapshot()
    await interact('brandt-leseraum-porta','Entrar')
    await waitRegion(reading,prev.visit);await waitNo('leseraum');await stepReport('porta aberta durante feira')
    await page.waitForTimeout(2800);await photo('sala-leitura')
    // O mercado fecha quando o visitante já está dentro: ler e sair continuam.
    await page.clock.setFixedTime(closedAt);await page.waitForTimeout(5500)
    await guideTo('reparaturbuch-1987')
    await guided('Ler o registro nº 47','trem','registro')
    await toDoor('Ir à saída','saida-leseraum')
    const inside=await snapshot()
    await interact('saida-leseraum','Sair');await waitRegion(street,inside.visit)
    assert(samePoint((await snapshot()).point,inside.checkpoint.returns.at(-1).point))
    await readingFrame();await photo('porta-fechada');await restoreCamera()
    await closedDoor()
  }
  }
  await tap('Pistas e Bolsa')
  await dialog.getByText(/cópia do registro de conserto nº 47/).waitFor()
  await photo('pista-bolsa')
  assert.equal((await doc(invKey)).items[record],1)
  assert.equal((await doc(invKey)).items[canhoto],undefined)
  assert((await doc(runKey)).flags.includes('re-saint-claire'))
  await stepReport('pista Saint-Claire em 3D')
  if(!mobile && process.env.DIARY!=='0'){
    // Só agora abrimos a janela Aventura: continuidade real com os mesmos
    // documentos, ato francês no Diário (t5 encenará o trem).
    await tap('Abrir Diário completo')
    await dialog.getByText(/Élise Martin, Saint-Claire, França/).waitFor()
    await photo('diario-mesmo-save')
    async function diaryChallenge(label,answer,next){
      await tap(label)
      if(await btn('Ver o texto').isVisible())await tap('Ver o texto')
      await tap('Mostrar tradução');await tap(answer);await tap('Continuar');await waitNo(next)
    }
    await diaryChallenge('Ler o painel e embarcar','Plataforma 2, para Saint-Claire','archives')
    await tap('Consultar a ficha de contato de Élise');await waitNo('boulangerie')
    await tap('Pegar o envelope separado por Lucie');await waitNo('carta')
    await diaryChallenge('Ler a carta de Élise','Que o relógio tenha vida novamente, com Lucie ou na oficina','carta')
    await tap(/^« On la prête/);await waitNo('retour')
    await diaryChallenge('Ouvir a partida e voltar a Freiburg','De volta a Freiburg','reencontro')
    await tap('Fechar (Esc)')
    await page.clock.setFixedTime(openAt);await page.waitForTimeout(5500)
    await toDoor('Ir à Uhrenwerkstatt Sommer','door-werkstatt')
    const prev=await snapshot()
    await interact('door-werkstatt','Entrar');await waitRegion(workshop,prev.visit)
    await guideTo('frau-sommer')
    await guided('Entregar carta e relógio','fim-vitrine','reencontro')
    await photo('cadeira-convidativa')
    if(process.env.MEMORY_TALK!=='0'){
      await fixed([3.5,3.5,2.0],[2,1,-1.75],43)
      await pick([2,1.1,-1.75]);await restoreCamera()
      await dialog.getByText(/Élises Uhr im Schaufenster/).waitFor()
      await photo('saudacao-depois');await tap('Voltar ao mundo')
    }
    await toDoor('Ir à saída','street')
    const i=await snapshot();await interact('street','Sair');await waitRegion(street,i.visit)
    await windowFrame();await photo('vitrine-rua-depois');await restoreCamera()
    const run=await doc(runKey),inv=await doc(invKey)
    await page.reload({waitUntil:'domcontentloaded'});await waitRegion(street)
    assert.deepEqual(await doc(runKey),run);assert.deepEqual(await doc(invKey),inv)
    await windowFrame();await photo('vitrine-rua-depois-reload');await restoreCamera()
    await stepReport('reencontro após Diário → 3D e reload')
  }else await tap('Fechar (Esc)')
  // Vida da praça, sem ganho ou alteração de quest. Um cartaz de coral
  // na rua visível ao jogador, selecionado com raycast de mouse/toque.
  if(process.env.LIFE!=='0'){
  const beforeLife=await doc(runKey),beforeInv=await doc(invKey)
  await fixed([-15.8,3.1,-7.3],[-15.8,1.0,-12.18],mobile?62:44)
  await pick([-15.8,.025,-10.65]);await waitPath()
  if(await dialog.count()===0) {
    await fixed([-15.8,3.1,-7.3],[-15.8,1.0,-12.18],mobile?62:44)
    await pick([-15.8,1.0,-12.119])
  }
  await restoreCamera()
  await dialog.getByText(/Chorprobe am Donnerstag/).waitFor()
  await photo('vida-cartaz-coro');await tap('Voltar ao mundo')
  if(!mobile){
    await fixed([1.0,3.1,14.6],[1.5,1,8.3],42)
    await pick([1.5,2.25,8.3]);await restoreCamera()
    await dialog.getByText(/Möchten Sie noch einen Apfel/).waitFor()
    await dialog.getByText(/Nachher, danke/).waitFor()
    await photo('vida-feira');await tap('Voltar ao mundo')
  }
  assert.deepEqual(await doc(runKey),beforeLife);assert.deepEqual(await doc(invKey),beforeInv)
  }
  assert.deepEqual(errors,[])
  report.errors=errors;report.ok=true
  await writeFile(join(out,prefix+'-jornada.json'),JSON.stringify(report,null,2)+'\n')
  console.log(prefix,'OK')
}catch(e){
  console.error('FALHA',e)
  report.errors=errors;report.failure=String(e);report.last=await snapshot().catch(()=>null);report.run=await doc(runKey).catch(()=>null);await writeFile(join(out,prefix+'-falha.json'),JSON.stringify(report,null,2))
  await photo('falha').catch(()=>{});process.exitCode=1
}finally{await context.close().catch(()=>{});await browser.close().catch(()=>{})}
