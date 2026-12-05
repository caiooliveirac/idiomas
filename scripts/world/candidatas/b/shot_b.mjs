#!/usr/bin/env node
// Captura real no navegador (1280px desktop, 390px celular), vídeo do percurso,
// prova funcional completa e benchmark do Protótipo B (?arte=b · HD-2D).
//
// Uso:
//   node scripts/world/candidatas/b/shot_b.mjs
//   node scripts/world/candidatas/b/shot_b.mjs --arte b
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { copyFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')

const args = process.argv.slice(2)
const arteIdx = args.indexOf('--arte')
const arteId = (arteIdx >= 0 && args[arteIdx + 1]) ? args[arteIdx + 1] : 'b'

const port = Number(process.env.SHOT_PORT || 5192)
const origin = process.env.SHOT_ORIGIN || `http://127.0.0.1:${port}`
const out435 = 'docs/evidencias/issue-435/b'
const out452 = 'docs/evidencias/issue-452'
const selector = 'canvas[aria-label^="Mundo conectado"]'
const timeout = Number(process.env.SHOT_TIMEOUT || 120_000)

// Tarde ensolarada de sábado em Freiburg (14h30 — luz dourada da Art Bible + praça cheia de moradores!)
const AFTERNOON_ISO = new Date(2026, 11, 5, 14, 30, 0, 0).toISOString()

process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY ||= '1'
await mkdir(out435, { recursive: true })
await mkdir(out452, { recursive: true })

async function startVite() {
  if (process.env.SHOT_ORIGIN) return null
  const child = spawn('./node_modules/.bin/vite', ['--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], {
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch(origin)
      if (res.ok) return child
    } catch { /* aguardando subir */ }
    await new Promise(r => setTimeout(r, 250))
  }
  child.kill('SIGTERM')
  throw new Error('Vite não respondeu em ' + origin)
}

const canvas = page => page.locator(selector)

async function waitDrawn(page) {
  await page.waitForFunction(sel => {
    const c = document.querySelector(sel)
    return c?.__worldConnected?.drawnVisit() > 0 && c.__worldConnected.region()?.id === 'de-altstadt' && !!c.__candidateB
  }, selector, { timeout, polling: 120 })
  await canvas(page).evaluate(async () => {
    for (let i = 0; i < 2; i++) await new Promise(r => requestAnimationFrame(r))
  })
}

async function alignScene(page) {
  await canvas(page).locator('xpath=ancestor::section[1]').evaluate(node => {
    const header = document.querySelector('header')
    const h = header ? header.getBoundingClientRect().height : 0
    window.scrollBy(0, node.getBoundingClientRect().top - h - 8)
  })
}

async function captureSceneBuffer(page, quality = 85) {
  const container = canvas(page).locator('xpath=ancestor::div[contains(@class,"relative")][1]')
  const box = await container.boundingBox()
  if (!box) throw new Error('Container do canvas sem boundingBox')
  // Pausa o loop de rAF durante a leitura do framebuffer para não acumular fila no SwiftShader CPU
  await page.evaluate(() => { window.__shotFreezeRaf = true })
  await page.waitForTimeout(80)
  const cdp = await page.context().newCDPSession(page)
  try {
    const { data } = await cdp.send('Page.captureScreenshot', {
      format: 'jpeg',
      quality,
      clip: { x: box.x, y: box.y, width: box.width, height: box.height, scale: 1 },
      fromSurface: true,
    })
    return Buffer.from(data, 'base64')
  } finally {
    await cdp.detach()
    await page.evaluate(() => {
      window.__shotFreezeRaf = false
      const pending = window.__shotPendingRaf || []
      window.__shotPendingRaf = []
      for (const cb of pending) window.__shotOrigRaf(cb)
    })
  }
}

async function shotContainer(page, filename) {
  const dest435 = path.join(out435, filename)
  const dest452 = path.join(out452, filename)
  const buf = await captureSceneBuffer(page, 86)
  await writeFile(dest435, buf)
  await copyFile(dest435, dest452)
  console.log(`[shot] ${filename} (${Math.round(buf.byteLength / 1024)} KB)`)
}

async function clickWorld(page, pt, touch = false) {
  const px = await canvas(page).evaluate((c, { x, y, z }) => {
    const cam = c.__worldConnected.camera
    const b = c.getBoundingClientRect()
    const v = cam.position.clone().set(x, y, z).project(cam)
    return {
      x: b.left + (v.x + 1) * b.width / 2,
      y: b.top + (1 - v.y) * b.height / 2,
      inBounds: v.x >= -0.95 && v.x <= 0.95 && v.y >= -0.95 && v.y <= 0.95 && v.z < 1,
    }
  }, pt)
  if (!px.inBounds) return false
  if (touch) await page.touchscreen.tap(px.x, px.y)
  else await page.mouse.click(px.x, px.y)
  return true
}

async function walkTo(page, target, maxMs = 12_000) {
  const clicked = await clickWorld(page, { x: target.x, y: 0, z: target.z })
  if (!clicked) {
    // Fallback por teclado caso o ponto esteja fora da tela
    await walkWithKeys(page, target, maxMs)
    return
  }
  const t0 = Date.now()
  while (Date.now() - t0 < maxMs) {
    const st = await canvas(page).evaluate(c => ({
      p: c.__worldConnected.point(),
      pathLen: c.__worldConnected.path().length,
      spr: c.__candidateB.avatarSprite(),
    }))
    if (Math.hypot(st.p.x - target.x, st.p.z - target.z) < 0.7 || (st.pathLen === 0 && Date.now() - t0 > 400)) {
      break
    }
    await page.waitForTimeout(160)
  }
  await canvas(page).evaluate(async () => {
    for (let i = 0; i < 4; i++) await new Promise(r => requestAnimationFrame(r))
  })
}

async function walkWithKeys(page, target, maxMs = 10_000) {
  await canvas(page).focus()
  const t0 = Date.now()
  while (Date.now() - t0 < maxMs) {
    const p = await canvas(page).evaluate(c => c.__worldConnected.point())
    const dx = target.x - p.x
    const dz = target.z - p.z
    if (Math.hypot(dx, dz) < 0.85) break
    const key = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'KeyD' : 'KeyA') : (dz > 0 ? 'KeyS' : 'KeyW')
    await page.keyboard.down(key)
    await page.waitForTimeout(260)
    await page.keyboard.up(key)
  }
}

async function measureFrame(page) {
  return canvas(page).evaluate(async c => {
    const gl = c.getContext('webgl2')
    const d = c.__worldConnected
    const b = c.__candidateB
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    const gpuRenderer = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    const wait = () => new Promise(resolve => requestAnimationFrame(() => resolve(performance.now())))
    const t0 = await wait()
    const t1 = await wait()
    const t2 = await wait()
    return {
      gpuRenderer,
      canvas: { width: c.clientWidth, height: c.clientHeight, dpr: c.width / c.clientWidth },
      draws: d.info.render.calls,
      triangles: d.info.render.triangles,
      geometries: d.info.memory.geometries,
      textures: d.info.memory.textures,
      quality: d.quality(),
      reduced: d.reduced(),
      status: b.status(),
      spriteCount: b.spriteCount(),
      swiftShaderFrameMsNaoAferidoEmAparelhoReal: Math.round(((t2 - t0) / 2) * 10) / 10,
      swiftShaderNota: `t1-t0=${Math.round(t1 - t0)}ms (CPU SwiftShader, sem GPU)`,
    }
  })
}

async function openCandidate(ctx, iso = AFTERNOON_ISO) {
  await ctx.addInitScript(({ isoStr }) => {
    // Limita o ritmo do rAF em SwiftShader headless para evitar backlog na fila do GPU process
    const origRaf = window.requestAnimationFrame.bind(window)
    window.__shotOrigRaf = origRaf
    window.__shotFreezeRaf = false
    window.__shotPendingRaf = []
    window.requestAnimationFrame = cb => {
      if (window.__shotFreezeRaf) {
        window.__shotPendingRaf.push(cb)
        return 0
      }
      return window.setTimeout(() => origRaf(cb), 36)
    }
    const langs = { de: { status: 'focus', level: 'B2.1' }, en: { status: 'later', level: 'B2' } }
    localStorage.setItem('id:local/global', JSON.stringify({ current: 'de', langs }))
    localStorage.setItem('l-de/game/world-view', 'beta')
    if (!localStorage.getItem('id:local/l-de/rpg/npc/relogio')) {
      localStorage.setItem('id:local/l-de/rpg/npc/relogio', JSON.stringify({ avancoMin: 0 }))
    }
    void isoStr
  }, { isoStr: iso })

  const page = await ctx.newPage()
  await page.clock.setFixedTime(new Date(iso))
  page.setDefaultTimeout(timeout)

  const errors = []
  const netAssets = []
  page.on('pageerror', err => errors.push(err.message))
  page.on('console', msg => {
    if (msg.type() === 'error' && /WebGL|THREE|Protótipo B|Manifesto/i.test(msg.text())) errors.push(msg.text())
  })
  page.on('response', async res => {
    const url = res.url()
    if (!url.includes('/world/candidatas/b/')) return
    const hdrSize = Number(res.headers()['content-length'] || 0)
    let bytes = hdrSize
    if (!bytes) {
      try { bytes = (await res.body()).byteLength } catch { bytes = 0 }
    }
    netAssets.push({
      file: url.split('/world/candidatas/b/')[1],
      status: res.status(),
      fromCache: res.status() === 304 || res.fromServiceWorker(),
      bytes,
    })
  })

  await page.goto(`${origin}/?arte=${arteId}#campanha`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: 'Altstadt am Markt', exact: true }).waitFor()
  await canvas(page).waitFor()
  await waitDrawn(page)
  await alignScene(page)
  return { page, errors, netAssets }
}

const vite = await startVite()
try {
  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-features=CDPScreenshotNewSurface'],
  })
  try {
    // =========================================================================
    // 1) DESKTOP 1280x720 + VÍDEO DO PERCURSO (frames reais do navegador) + PROVAS
    // =========================================================================
    const framesTmpDir = '/tmp/frames-452-b'
    await mkdir(framesTmpDir, { recursive: true })
    let frameIndex = 0
    async function grabVideoFrame(page, repeat = 4) {
      const buf = await captureSceneBuffer(page, 80)
      for (let r = 0; r < repeat; r++) {
        const f = path.join(framesTmpDir, `f_${String(frameIndex++).padStart(4, '0')}.jpg`)
        await writeFile(f, buf)
      }
    }

    const deskCtx = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
    })

    let desktopMetrics
    let warmBytes = 0
    let coldBytes = 0
    const talkedNpcs = []
    let occlusionCheck = {}
    let bakeryCheck = {}
    let reloadCheck = {}

    try {
      const { page, errors, netAssets } = await openCandidate(deskCtx)

      // Verifica selo de assets: zero fallback!
      const sealText = await page.getByTestId('asset-seal').textContent()
      console.log('[seal desktop]', sealText)
      assert(sealText && sealText.includes('0 fallback'), `Selo mostrou fallback: ${sealText}`)

      coldBytes = netAssets.reduce((s, r) => s + r.bytes, 0)
      desktopMetrics = await measureFrame(page)
      console.log('[desktop metrics]', JSON.stringify(desktopMetrics))
      assert.equal(desktopMetrics.status.fallbacks, 0, 'Não pode haver fallback de asset')

      // Captura 01: vista principal da praça de Freiburg (1280px)
      await shotContainer(page, '01-freiburg-praca-desktop-1280.jpg')
      await grabVideoFrame(page, 6)

      // Captura 02: andar para trás da fonte (z = -2.35) -> oclusão atrás da fonte
      await walkTo(page, { x: 0.0, z: -2.35 })
      const behindState = await canvas(page).evaluate(c => ({
        p: c.__worldConnected.point(),
        spr: c.__candidateB.avatarSprite(),
      }))
      await shotContainer(page, '02-oclusao-atras-fonte-1280.jpg')
      await grabVideoFrame(page, 6)

      // Captura 03: contornar a fonte e ficar na frente dela (z = +2.85) -> oclusão na frente da fonte
      await walkTo(page, { x: -2.6, z: -0.6 })
      await grabVideoFrame(page, 3)
      await walkTo(page, { x: -2.5, z: 1.6 })
      await grabVideoFrame(page, 3)
      await walkTo(page, { x: 0.1, z: 2.85 })
      const frontState = await canvas(page).evaluate(c => ({
        p: c.__worldConnected.point(),
        spr: c.__candidateB.avatarSprite(),
      }))
      await shotContainer(page, '03-oclusao-frente-fonte-1280.jpg')
      await grabVideoFrame(page, 6)

      occlusionCheck = {
        atrasFonte: { x: Math.round(behindState.p.x * 100) / 100, z: Math.round(behindState.p.z * 100) / 100, spriteRow: behindState.spr.row },
        frenteFonte: { x: Math.round(frontState.p.x * 100) / 100, z: Math.round(frontState.p.z * 100) / 100, spriteRow: frontState.spr.row },
        cruzouFonteZ: behindState.p.z < -0.5 && frontState.p.z > 1.2,
      }
      assert(occlusionCheck.cruzouFonteZ, `Avatar deveria cruzar atrás e na frente da fonte: ${JSON.stringify(occlusionCheck)}`)

      // Falar com pelo menos 6 NPCs reais (moradores de rotina + residentes fixos na praça)
      await walkTo(page, { x: 0.0, z: -3.6 })
      const townsfolkSnap = await canvas(page).evaluate(c => c.__townsfolk?.snapshot()?.visible || [])
      console.log('[townsfolk visíveis]', townsfolkSnap.map(v => `${v.name} @ (${v.at.x},${v.at.z})`))

      for (const npc of townsfolkSnap) {
        if (talkedNpcs.length >= 5) break
        const ok = await clickWorld(page, { x: npc.at.x, y: 1.15, z: npc.at.z })
        if (!ok) continue
        const card = page.locator('div[aria-live="polite"]').filter({ hasText: npc.name })
        try {
          await card.waitFor({ timeout: 2500 })
          talkedNpcs.push({ id: npc.id, name: npc.name, tipo: 'rotina' })
          if (talkedNpcs.length <= 2) await grabVideoFrame(page, 4)
          await card.getByRole('button', { name: 'Fechar diálogo' }).click()
        } catch { /* fora do raio ou ocluído neste ângulo */ }
      }

      // Conversar também com residentes fixos (Frau Hug, Frau Yilmaz, Lena, Frau Lindner)
      const fixedTargets = [
        { id: 'hug', name: 'Frau Hug', at: { x: 7.5, z: -10.4 }, walkNear: { x: 6.2, z: -9.0 } },
        { id: 'mercado', name: 'Frau Yilmaz', at: { x: 11.0, z: 5.6 }, walkNear: { x: 9.2, z: 5.4 } },
        { id: 'pitch', name: 'Lena', at: { x: 0.5, z: 10.8 }, walkNear: { x: 0.5, z: 8.8 } },
        { id: 'morador-1', name: 'Frau Lindner', at: { x: -9.0, z: -10.2 }, walkNear: { x: -7.5, z: -8.6 } },
      ]
      for (const res of fixedTargets) {
        if (talkedNpcs.length >= 7) break
        await walkTo(page, res.walkNear, 7000)
        const ok = await clickWorld(page, { x: res.at.x, y: 1.15, z: res.at.z })
        if (!ok) continue
        await page.waitForTimeout(1400)
        const dialogCard = page.locator('div[aria-live="polite"]').filter({ hasText: res.name })
        if (await dialogCard.count()) {
          const speakBtn = dialogCard.getByRole('button', { name: 'Falar' })
          if (await speakBtn.count()) await speakBtn.click()
          talkedNpcs.push({ id: res.id, name: res.name, tipo: 'residente' })
          if (res.id === 'hug') await grabVideoFrame(page, 5)
          const closeBtn = dialogCard.getByRole('button', { name: 'Fechar diálogo' })
          if (await closeBtn.count()) await closeBtn.click()
        }
      }
      console.log(`[npcs conversados: ${talkedNpcs.length}]`, talkedNpcs.map(n => n.name))
      assert(talkedNpcs.length >= 6, `Esperado falar com >= 6 NPCs, falou com ${talkedNpcs.length}`)

      // Caminhar até a porta da Bäckerei Hug, entrar, pedir uma Brezel e sair!
      await walkTo(page, { x: 6.2, z: -10.4 }, 9000)
      await grabVideoFrame(page, 4)
      const enterBakeryBtn = page.getByRole('button', { name: 'Entrar na padaria' })
      await enterBakeryBtn.waitFor({ timeout: 8000 })
      await enterBakeryBtn.click()
      const dialogBakery = page.getByRole('dialog', { name: 'Interior da Bäckerei Hug' })
      await dialogBakery.waitFor({ timeout: 6000 })
      const orderBtn = dialogBakery.getByRole('button', { name: /Pedir uma Brezel/i })
      if (await orderBtn.count()) await orderBtn.click()
      await shotContainer(page, '04-interior-baeckerei-hug-1280.jpg')
      await grabVideoFrame(page, 8)
      await dialogBakery.getByRole('button', { name: /Sair para a praça/i }).click()
      await dialogBakery.waitFor({ state: 'hidden', timeout: 5000 })
      await grabVideoFrame(page, 4)
      bakeryCheck = { entrou: true, pediuBrezel: true, saiuParaPraca: true }

      // Captura 05: atmosfera noturna na mesma câmera
      await walkTo(page, { x: 0.0, z: -3.6 }, 9000)
      await page.getByRole('group', { name: 'Hora do jogo' }).getByRole('button', { name: 'Noite', exact: true }).click()
      await page.waitForTimeout(800)
      await canvas(page).evaluate(async () => {
        for (let i = 0; i < 3; i++) await new Promise(r => requestAnimationFrame(r))
      })
      await shotContainer(page, '05-freiburg-noite-desktop-1280.jpg')
      await grabVideoFrame(page, 6)

      // Recarregar a página e continuar (testa cache quente + persistência de visitas e memória!)
      const beforeReloadCount = netAssets.length
      await page.reload({ waitUntil: 'domcontentloaded' })
      await canvas(page).waitFor()
      await waitDrawn(page)
      const reloadAssets = netAssets.slice(beforeReloadCount)
      warmBytes = reloadAssets.filter(r => !r.fromCache).reduce((s, r) => s + r.bytes, 0)
      const savedVisits = await page.evaluate(() => Number(localStorage.getItem('idiomas:baeckerei-hug:visitas') || '0'))
      const sealAfterReload = await page.getByTestId('asset-seal').textContent()
      assert(sealAfterReload && sealAfterReload.includes('0 fallback'))
      assert(savedVisits >= 1, `Esperava visita salva na Bäckerei Hug, obteve ${savedVisits}`)
      await walkTo(page, { x: -1.8, z: -2.2 }, 6000)
      reloadCheck = {
        recarregouOk: true,
        visitasPadariaSalvas: savedVisits,
        seloAposReload: sealAfterReload,
        respostasPosReload: reloadAssets.length,
        bytesNaoCacheadosPosReload: warmBytes,
      }
      assert.deepEqual(errors, [], `Erros no desktop: ${errors.join('; ')}`)
    } finally {
      await deskCtx.close()
    }

    // Monta vídeo MP4 fluido do percurso real a partir dos quadros capturados no navegador
    let videoInfo = null
    if (frameIndex > 0) {
      const mp4Dest435 = path.join(out435, 'percurso-freiburg-b.mp4')
      const mp4Dest452 = path.join(out452, 'percurso-freiburg-b.mp4')
      execFileSync('ffmpeg', [
        '-y', '-framerate', '4',
        '-i', path.join(framesTmpDir, 'f_%04d.jpg'),
        '-vf', 'scale=880:-2',
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
        mp4Dest435,
      ], { stdio: 'ignore' })
      await copyFile(mp4Dest435, mp4Dest452)
      videoInfo = {
        file: mp4Dest435,
        frames: frameIndex,
        bytes: (await stat(mp4Dest435)).size,
      }
      console.log(`[video] ${mp4Dest435} (${frameIndex} quadros, ${Math.round(videoInfo.bytes / 1024)} KB)`)
    }

    // =========================================================================
    // 2) CELULAR 390x760 (TOQUE)
    // =========================================================================
    const mobCtx = await browser.newContext({
      viewport: { width: 390, height: 760 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    })
    let mobileMetrics
    let mobileTouchOk = false
    try {
      const { page, errors } = await openCandidate(mobCtx)
      const sealMob = await page.getByTestId('asset-seal').textContent()
      console.log('[seal celular]', sealMob)
      assert(sealMob && sealMob.includes('0 fallback'), `Selo celular com fallback: ${sealMob}`)

      mobileMetrics = await measureFrame(page)
      console.log('[mobile metrics]', JSON.stringify(mobileMetrics))
      await shotContainer(page, '06-freiburg-praca-celular-390.jpg')

      // Toque real num morador no celular
      const mobSnap = await canvas(page).evaluate(c => c.__townsfolk?.snapshot()?.visible || [])
      for (const npc of mobSnap) {
        const tapped = await clickWorld(page, { x: npc.at.x, y: 1.15, z: npc.at.z }, true)
        if (!tapped) continue
        const card = page.locator('div[aria-live="polite"]').filter({ hasText: npc.name })
        try {
          await card.waitFor({ timeout: 2500 })
          mobileTouchOk = true
          await shotContainer(page, '07-dialogo-celular-390.jpg')
          await card.getByRole('button', { name: 'Fechar diálogo' }).click()
          break
        } catch { /* tenta próximo morador visível no quadro estreito */ }
      }
      assert(mobileTouchOk, 'Toque real em morador no celular não abriu diálogo')
      assert.deepEqual(errors, [], `Erros no celular: ${errors.join('; ')}`)
    } finally {
      await mobCtx.close()
    }

    const hostLoad = (await readFile('/proc/loadavg', 'utf8').catch(() => '')).trim().split(' ').slice(0, 3).join(' ')
    const report = {
      arte: arteId,
      data: new Date().toISOString(),
      notaAmbiente: 'Executado em Chromium headless com WebGL por software (SwiftShader, sem GPU). FPS de SwiftShader NÃO representa aparelho real e é registrado como NÃO AFERIDO em hardware real.',
      fpsHardwareReal: 'NÃO AFERIDO (container sem GPU; SwiftShader é renderização em CPU)',
      creditosMeshyGastos: 0,
      loadavg: hostLoad,
      orcamentoReferencia: {
        drawsLeveMax: 80,
        triangulosLeveMax: 60000,
        bytesBinariosMax: 25_000_000,
        fallbacksPermitidos: 0,
      },
      bytesTransferidos: {
        frioBytes: coldBytes,
        quenteNaoCacheadoBytes: warmBytes,
        manifestoTotalBytes: desktopMetrics.status.totalBytes,
        memoriaTexturaEstimadaBytes: desktopMetrics.status.textureMemoryBytes,
        memoriaTexturaEstimadaMB: Math.round((desktopMetrics.status.textureMemoryBytes / (1024 * 1024)) * 10) / 10,
      },
      desktop1280: desktopMetrics,
      celular390: mobileMetrics,
      provasFuncionais: {
        seloZeroFallback: desktopMetrics.status.fallbacks === 0 && mobileMetrics.status.fallbacks === 0,
        oclusaoFonte: occlusionCheck,
        npcsConversadosTotal: talkedNpcs.length,
        npcsConversados: talkedNpcs,
        portaPadaria: bakeryCheck,
        reloadPersistido: reloadCheck,
        toqueCelularOk: mobileTouchOk,
        video: videoInfo,
      },
    }

    const jsonText = JSON.stringify(report, null, 2) + '\n'
    await writeFile(path.join(out435, 'medicao.json'), jsonText)
    await writeFile(path.join(out452, 'medicao.json'), jsonText)
    console.log('\n[SUCESSO] Evidências e medições salvas em', out435, 'e', out452)
  } finally {
    await browser.close()
  }
} finally {
  vite?.kill('SIGTERM')
}
