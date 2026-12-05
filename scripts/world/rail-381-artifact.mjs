// Smoke offline da linha #381 no HTML realmente construído; não há
// acesso à produção, nem diagnóstico DEV, nem fixture de quest/inventário.
import assert from 'node:assert/strict'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright-core')
const [url='http://127.0.0.1:5382/artifact.html',out='docs/evidencias/issue-381']=process.argv.slice(2)
assert(/^http:\/\/(127\.0\.0\.1|localhost):\d+\/artifact\.html$/.test(url))
const artifact=await readFile('dist/artifact.html','utf8')
const report={artifactBytes:Buffer.byteLength(artifact),blocked:[],errors:[],checkpoints:[]}
assert(report.artifactBytes<16_000_000)
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-sandbox']})
const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'})
await context.addInitScript(()=>{
  if(!localStorage.getItem('id:local/global'))localStorage.setItem('id:local/global',JSON.stringify({current:'de',langs:{de:{status:'focus',level:'A1'},fr:{status:'focus',level:'A0'}}}))
  if(!localStorage.getItem('l-de/game/world-view'))localStorage.setItem('l-de/game/world-view','beta')
  // Menos pixels no ensaio de comportamento por software. Sem capturas.
  document.addEventListener('DOMContentLoaded',()=>{
    const style=document.createElement('style')
    style.textContent='canvas[aria-label^="Mundo conectado"]{height:238px!important;width:min(100%,370px)!important}'
    document.head.append(style)
  })
})
await context.route('**/*',r=>{
  // O Artifact produzido pelo build é um fragmento. Simular apenas o
  // documento hospedeiro/viewport, como os ensaios #327 e #328; todo o
  // conteúdo de jogo continua sendo exatamente o HTML de dist.
  if(r.request().url()===url&&r.request().isNavigationRequest())return r.fulfill({
    contentType:'text/html; charset=utf-8',
    body:'<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+artifact+'</html>',
  })
  report.blocked.push(new URL(r.request().url()).pathname)
  return r.abort()
})
const page=await context.newPage()
page.on('pageerror',e=>report.errors.push(e.message))
page.setDefaultTimeout(150_000)
const locKey='l-de/game/world-location'
const location=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)||'null'),locKey)
const button=name=>page.getByRole('button',{name,exact:true})
async function tap(name){
  console.log('Artifact ação',name)
  const b=button(name);await b.waitFor({state:'visible'})
  const start=Date.now()
  while(!await b.isEnabled()){if(Date.now()-start>150000)throw Error('controle não habilitado: '+name);await page.waitForTimeout(150)}
  await b.evaluate(el=>el.scrollIntoView({block:'center',inline:'center',behavior:'instant'}))
  const hit=await b.evaluate(el=>{const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return{x,y,ok:el.contains(document.elementFromPoint(x,y))}})
  assert(hit.ok,JSON.stringify(hit));await page.touchscreen.tap(hit.x,hit.y)
}
async function arrived(id,heading,point){
  await page.getByRole('heading',{name:heading,exact:true}).waitFor()
  await button('Ir à estação').waitFor()
  const loc=await location();assert.equal(loc.regionId,id)
  assert.deepEqual(loc.point,point);assert.equal(loc.rail.seen,true);assert.equal(loc.rail.trip,undefined)
  report.checkpoints.push(loc);console.log('Artifact chegou',id,loc.point)
}
try{
  await page.clock.setFixedTime(new Date(2026,11,5,11,0))
  await page.goto(url+'#jogar',{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>document.querySelector('.connected-transition')?.getAttribute('data-phase')==='ready')
  await tap('Ir à estação')
  await tap('Embarcar para Saint-Claire')
  await page.locator('dialog.rail-dialog').getByText(/Próxima parada · anúncio/).waitFor()
  await tap('Falar com passageiro')
  const aboard=await location();assert.equal(aboard.rail.trip.phase,'aboard');assert.equal(aboard.rail.trip.detail,'passenger')
  report.checkpoints.push(aboard)
  await page.reload({waitUntil:'domcontentloaded'})
  await button('Desembarcar').waitFor()
  assert.deepEqual((await location()).rail,aboard.rail)
  await tap('Desembarcar')
  await arrived('fr-saint-claire','Quartier Saint-Claire',{x:-2,z:18.4})
  await tap('Ir à estação')
  await tap('Embarcar para Freiburg')
  await tap('Pular viagem')
  await arrived('de-altstadt','Münsterplatz',{x:-26,z:9.5})
  assert.equal(await page.evaluate(()=>localStorage.getItem('id:local/rpg/quest-relogio-esquecido')),null)
  assert.equal(await page.evaluate(()=>localStorage.getItem('l-fr/game/world-location')),null)
  assert.deepEqual(report.errors,[])
  assert(!report.blocked.some(p=>/^\/(world|src|assets)\//.test(p)),JSON.stringify(report.blocked))
  report.resultado='ok'
}catch(e){report.resultado='falhou';report.erro=String(e.stack||e);console.error(e);try{report.dom=await page.locator('body').innerText({timeout:3000})}catch{};process.exitCode=1}
finally{await mkdir(out,{recursive:true});await writeFile(join(out,'artifact-offline.json'),JSON.stringify(report,null,2)+'\n');await browser.close()}
