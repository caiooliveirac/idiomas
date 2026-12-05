// Capturas pós-reload dos estados que a jornada REAL story-359-e2e.mjs
// salvou em STATE_DIR (nenhum Run/flag/item é fabricado). Uma cena fria por
// contexto evita backlog do compositor SwiftShader. Enquadramentos do próprio
// percurso, mesmo renderizador do app; a captura é o canvas WebGL, sem DOM.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright-core')
const [origin='http://127.0.0.1:5359',states='/tmp/359-states',out='docs/evidencias/issue-359',...args]=process.argv.slice(2)
assert(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin))
const names=args.length?args:['fachada-oficina','interior-oficina','gaveta-antes','gaveta-depois','gaveta-depois-reload','porta-aberta','porta-fechada','sala-leitura','vitrine-rua-antes','vitrine-rua-depois','vitrine-rua-depois-reload']
const selector='canvas[aria-label^="Mundo conectado"]'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-sandbox']})
const report=[]
try{
  for(const name of names){
    let finishExit=false
    const saved=await readFile(join(states,'desktop-'+name+'.json'),'utf8').catch(async error=>{
      if(name!=='vitrine-rua-depois')throw error
      // Se o último screenshot foi interrompido, retomamos a cadeira REAL
      // após o reencontro e usamos a porta do interior (sem editar o checkpoint).
      finishExit=true
      return readFile(join(states,'desktop-cadeira-convidativa.json'),'utf8')
    })
    let {storage,view}=JSON.parse(saved)
    const context=await browser.newContext({viewport:{width:1000,height:700},deviceScaleFactor:1,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block',storageState:storage})
    const page=await context.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
    try{
      await page.clock.setFixedTime(new Date(view.date));await page.goto(origin+'/#jogar',{waitUntil:'domcontentloaded'})
      await page.waitForFunction(({selector,id})=>{
        const d=document.querySelector(selector)?.__worldConnected
        return d?.region()?.id===id&&d.drawnVisit()>0
      },{selector,id:view.region},{timeout:90000,polling:100})
      if(finishExit){
        await page.getByRole('button',{name:'Ir à saída',exact:true}).click({force:true})
        const prompt=page.locator('.connected-world-prompt[data-target="street"]')
        await page.waitForFunction(selector=>document.querySelector(selector)?.__worldConnected?.path().length===0,selector,{timeout:90000,polling:100})
        await prompt.getByRole('button',{name:'Sair',exact:true}).click({force:true})
        await page.waitForFunction(selector=>{
          const d=document.querySelector(selector)?.__worldConnected
          return d?.region()?.id==='de-altstadt'&&d.drawnVisit()>1
        },selector,{timeout:90000,polling:100})
        view={...view,region:'de-altstadt',camera:[-29.6,2.65,-9.1],target:[-30.74,1.3,-12.28],fov:39}
        storage=await context.storageState()
        await writeFile(join(states,'desktop-vitrine-rua-depois.json'),JSON.stringify({storage,view}))
        await writeFile(join(states,'desktop-vitrine-rua-depois-reload.json'),JSON.stringify({storage,view}))
        console.log('Saída real após reencontro, salva na mesma calçada.')
      }
      const expected=storage.origins.find(o=>o.origin===origin)?.localStorage.find(i=>i.name==='id:local/rpg/quest-relogio-esquecido')?.value
      assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('id:local/rpg/quest-relogio-esquecido')||'null')),JSON.parse(expected||'null'))
      const shot=await page.locator(selector).evaluate((c,v)=>{
        const d=c.__worldConnected,cam=d.camera
        const projection=cam.updateProjectionMatrix
        cam.position.set(...v.camera);cam.lookAt(...v.target);cam.fov=v.fov;projection.call(cam)
        // O renderizador outdoor ajusta a lente, fixamos a lente de captura
        // que já foi usada na jornada, como nos pares de #328.
        cam.updateProjectionMatrix=function(){this.fov=v.fov;return projection.call(this)}
        try{
          const url=d.captureScene()
          const gl=c.getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info')
          return {url,region:d.region().id,point:d.point(),draws:d.info.render.calls,triangles:d.info.render.triangles,
            quality:d.quality(),dpr:c.width/c.clientWidth,width:c.width,height:c.height,
            renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)}
        }finally{cam.updateProjectionMatrix=projection}
      },view)
      assert(shot.url?.startsWith('data:image/jpeg;base64,'))
      const bytes=Buffer.from(shot.url.split(',')[1],'base64')
      assert(bytes.length>1000&&bytes.length<500000)
      await writeFile(join(out,'desktop-'+name+'.jpg'),bytes)
      delete shot.url
      report.push({name,...shot,date:new Date(view.date).toISOString(),bytes:bytes.length,errors})
      await writeFile(join(out,'capturas-render.json'),JSON.stringify(report,null,2)+'\n')
      console.log('CAPTURA REAL PÓS-RELOAD',name,shot.region,bytes.length,shot.draws,shot.triangles)
    }finally{await context.close()}
  }
}finally{await browser.close()}
