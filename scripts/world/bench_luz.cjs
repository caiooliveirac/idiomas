// Custo relativo (SwiftShader, só proporção entre opções) de pixel ratio e sombra no celular. Requer Vite dev.
// Uso: NODE_PATH=$(npm root -g) node scripts/world/bench_luz.cjs
const { chromium, devices } = require('playwright')
;(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const ctx = await b.newContext({ ...devices['iPhone 13'] })
  const p = await ctx.newPage(); p.setDefaultTimeout(300000)
  await p.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' })
  await p.waitForFunction(() => document.querySelector('canvas')?.__w3d, null, { timeout: 90000 })
  await p.waitForTimeout(15000)
  const r = await p.evaluate(async () => {
    const d = document.querySelector('canvas').__w3d; d.lock(true)
    let sun; d.scene.traverse(x => { if (x.isDirectionalLight) sun = x })
    const out = {}
    // desenha a cena N vezes direto (sem esperar o rAF) e mede a média em ms
    const cam = (() => { let c; d.view = x => { c = x }; return () => c })()
    await new Promise(ok => setTimeout(ok, 500))
    const gl = d.renderer.getContext()
    for (const [name, pr, sh] of [['antes: 1x sem sombra', 1, false], ['antes: 1,75x sem sombra', 1.75, false], ['agora: 1,25x com sombra', 1.25, true], ['agora: 1,75x com sombra', 1.75, true], ['agora: 2x com sombra', 2, true]]) {
      d.renderer.setPixelRatio(pr); d.renderer.setSize(390, 664, false)
      // pior caso: o mapa de sombra refeito em todo quadro (no celular o motor refaz um quadro sim, outro não)
      d.renderer.shadowMap.enabled = sh; sun.castShadow = sh; sun.shadow.autoUpdate = true
      d.scene.traverse(x => { if (x.isMesh) [x.material].flat().forEach(m => { m.needsUpdate = true }) })
      for (let i = 0; i < 3; i++) d.renderer.render(d.scene, cam())
      gl.finish()
      const t0 = performance.now(); const N = 12
      for (let i = 0; i < N; i++) { d.renderer.render(d.scene, cam()); }
      const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
      out[name] = { ms: +((performance.now() - t0) / N).toFixed(1), draws: d.renderer.info.render.calls, tris: d.renderer.info.render.triangles }
    }
    return out
  })
  console.log(JSON.stringify(r, null, 1))
  await b.close()
})()
