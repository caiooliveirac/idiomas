// Captura cenas reais a partir dos storageStates da jornada #381, com
// contexto frio por imagem para não acumular backlog do SwiftShader.
// Somente a câmera da captura é fixada, nunca posição, item ou quest.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright-core')
const [origin='http://127.0.0.1:5381',states='/tmp/381-states',out='docs/evidencias/issue-381',...names]=process.argv.slice(2)
assert(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin))
const files=(await readdir(states)).filter(f=>f.includes('-capture-')&&f.endsWith('.json')&&(!names.length||names.some(n=>f.includes(n))))
const canvas='canvas[aria-label^="Mundo conectado"]'
await mkdir(out,{recursive:true})
const result=await readFile(join(out,'capturas-render.json'),'utf8').then(JSON.parse).catch(()=>[])

for(const file of files){
  const shotName=file.replace('-capture-','-').replace('.json','.jpg')
  for(let i=result.length-1;i>=0;i--)if(result[i].file===shotName||result[i].file===file)result.splice(i,1)
  const {storage,view}=JSON.parse(await readFile(join(states,file),'utf8'))
  const expected=storage.origins.find(o=>o.origin===origin)?.localStorage.find(s=>s.name==='id:local/rpg/quest-relogio-esquecido')?.value
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-sandbox']})
  const context=await browser.newContext({viewport:file.includes('celular')?{width:390,height:844}:{width:1280,height:800},deviceScaleFactor:1,
    hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block',storageState:storage})
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  try{
    await page.clock.setFixedTime(new Date(view.date));await page.goto(origin+'/#jogar',{waitUntil:'domcontentloaded'})
    await page.waitForFunction(({canvas,region})=>{
      const d=document.querySelector(canvas)?.__worldConnected
      return d?.region()?.id===region&&d.drawnVisit()>0
    },{canvas,region:view.region},{timeout:120000,polling:150})
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('id:local/rpg/quest-relogio-esquecido')||'null')),JSON.parse(expected||'null'))
    // Quadro no mesmo estado/câmera do percurso. Informações do renderer
    // após esse render (todos os passes). Revogar override ao terminar.
    const shot=await page.locator(canvas).evaluate((c,v)=>{
      const d=c.__worldConnected,cam=d.camera,projection=cam.updateProjectionMatrix
      cam.position.set(...v.camera);cam.lookAt(...v.target);cam.fov=v.fov;projection.call(cam)
      cam.updateProjectionMatrix=function(){this.fov=v.fov;return projection.call(this)}
      try{
        const url=d.captureScene()
        const gl=c.getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info')
        return {url,region:d.region().id,point:d.point(),draws:d.info.render.calls,triangles:d.info.render.triangles,
          memory:{...d.info.memory},quality:d.quality(),dpr:c.width/c.clientWidth,width:c.width,height:c.height,
          renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)}
      }finally{cam.updateProjectionMatrix=projection}
    },view)
    assert(shot.url?.startsWith('data:image/jpeg;base64,'))
    const bytes=Buffer.from(shot.url.split(',')[1],'base64'),name=file.replace('-capture-','-').replace('.json','.jpg')
    assert(bytes.length>1000&&bytes.length<500000)
    await writeFile(join(out,name),bytes)
    delete shot.url
    const info={file:name,...shot,bytes:bytes.length,date:new Date(view.date).toISOString(),errors}
    // A amostra opcional não altera qualidade nem a posição do jogo.
    if(process.env.MEASURE==='1'){
      info.sample=await page.locator(canvas).evaluate(async c=>{
        const d=c.__worldConnected,gl=c.getContext('webgl2'),samples=[]
        const pixel=new Uint8Array(4)
        let last=performance.now(),start=last
        await new Promise(resolve=>{
          function frame(){
            gl.finish();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
            const now=performance.now();samples.push({ms:now-last,draws:d.info.render.calls,triangles:d.info.render.triangles,quality:d.quality()});last=now
            if(now-start>=3000&&samples.length>=5)resolve();else requestAnimationFrame(frame)
          }
          requestAnimationFrame(frame)
        })
        const ms=samples.slice(1).map(s=>s.ms).sort((a,b)=>a-b)
        return {samples,fps:ms.length*1000/ms.reduce((s,t)=>s+t,0),p95Ms:ms[Math.ceil(ms.length*.95)-1]}
      })
    }
    result.push(info)
    console.log('CAPTURA REAL',name,shot.region,bytes.length,shot.draws,shot.triangles)
  }catch(e){
    result.push({file,error:String(e.stack||e),errors});console.error('CAPTURA FALHOU',file,e.message)
    process.exitCode=1
  }finally{
    await writeFile(join(out,'capturas-render.json'),JSON.stringify(result,null,2)+'\n')
    await browser.close()
  }
}
