// Abre a Campanha alemã e confere os GLBs retornados por IDIOMAS_WORLD_DIR.
// SHOT_ORIGIN aponta para o app. Em Vite, SHOT_ASSETS aponta para server/static.mjs.
// SHOT_OUT ativa as capturas e os testes dos mixers pelo gancho dev de shot_114.mjs.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { cpus } from 'node:os'
import { join } from 'node:path'

const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')
const origin = process.env.SHOT_ORIGIN || 'http://127.0.0.1:3160'
const assetOrigin = process.env.SHOT_ASSETS
const out = process.env.SHOT_OUT
const reportPath = process.env.SHOT_REPORT || (out && join(out, 'campanha.json'))
const dir = process.argv[2] || process.env.IDIOMAS_WORLD_DIR
assert(dir, 'informe IDIOMAS_WORLD_DIR')
const labels = ['X', 'Y', 'Z']
const cases = process.env.SHOT_LABEL ? [process.env.SHOT_LABEL] : ['controle', ...labels]
assert(cases.every(c => c === 'controle' || labels.includes(c)), 'rótulo do teste inválido')
const seed = 'altstadt-141'
const viewport = { width: 1280, height: 880 }
const canvasStyle = 'canvas[role="img"] { width: 540px !important; height: 340px !important; }'
const clips = ['Idle', 'Walk', 'Run', 'Roll', 'Wave', 'Interact']
const manifestPath = label => `hd/piloto-141/${label.toLowerCase()}/manifest.json`
const sha = data => createHash('sha256').update(data).digest('hex')
const entries = Object.fromEntries(await Promise.all(labels.map(async label => {
  const manifest = await readFile(join(dir, manifestPath(label)), 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error
    return null
  })
  return [label, manifest ? JSON.parse(manifest).candidates[label] : null]
})))
assert(Object.values(entries).some(Boolean), 'instale pelo menos um GLB para testar o carregamento')

function visibleResidents() {
  const debug = document.querySelector('canvas[data-candidata]').__w3d
  const result = debug.pilot.map(({ root }) => {
    const parts = new Set(), bones = new Set()
    root.traverseVisible(node => {
      if (node.isSkinnedMesh) for (const b of node.skeleton.bones) bones.add(b.uuid)
      if (node.isSkinnedMesh) {
        let piece = node
        while (piece && !piece.name) piece = piece.parent
        if (piece?.name) parts.add(piece.name)
      }
    })
    return { look: { ...root.userData.look }, parts: [...parts].sort(), bones: [...bones].sort() }
  })
  return result
}

async function exercise(page, entry) {
  const initial = await page.evaluate(visibleResidents)
  assert.equal(initial.length, 6)
  assert.equal(new Set(initial.flatMap(person => person.bones)).size, 6 * entry.bones, 'cada morador tem uma cópia do mesmo rig')
  const select = page.getByLabel('Animação dos moradores')
  const moves = {}
  for (const clip of clips) {
    const key = clip.toLowerCase()
    await select.selectOption(key)
    moves[clip] = await page.evaluate(({ clip, key }) => {
      const rigs = document.querySelector('canvas[data-candidata]').__w3d.pilot
      const first = rigs[0]
      const selected = rigs.every(rig => rig.cur === key && rig.actions[key]?.getClip().name === clip)
      const action = first.actions[key]
      const bonePose = () => {
        const values = []
        first.root.traverse(o => { if (o.isBone) values.push(...o.quaternion.toArray(), ...o.position.toArray()) })
        return values
      }
      // Avança o mesmo mixer usado pelo quadro da Campanha em um passo controlado.
      first.mixer.update(0.21)
      const prev = bonePose()
      first.mixer.update(0.14)
      const advanced = selected && action.time > 0 && bonePose().some((v, j) => Math.abs(v - prev[j]) > 1e-4)
      return { moradores: rigs.length, duracao: action?.getClip().duration, avancou: advanced }
    }, { clip, key })
    assert(moves[clip].avancou, `${clip} não avançou no esqueleto dos moradores`)
  }
  await select.selectOption('idle')
  const swap = page.getByRole('button', { name: 'Trocar peças' })
  const exchange = entry.hair.length > 1 || entry.outfits.length > 1
  if (exchange) {
    await swap.click()
    const changed = await page.evaluate(visibleResidents)
    for (const [i, person] of initial.entries()) {
      const next = changed[i]
      assert.deepEqual(next.bones, person.bones, 'troca preservou o esqueleto')
      assert.notDeepEqual(next.parts, person.parts, 'troca mudou as malhas visíveis')
      if (entry.hair.length > 1) assert.notEqual(next.look.hair, person.look.hair)
      if (entry.outfits.length > 1) assert.notEqual(next.look.outfit, person.look.outfit)
    }
  } else {
    assert.equal(await swap.count(), 0)
  }
  return { acoes: moves, trocouNoMesmoRig: exchange, aparencias: initial.map(({ look, parts }) => ({ ...look, parts })) }
}

async function screenshot(canvas, path) {
  const jpg = await canvas.evaluate(canvas => new Promise((resolve, reject) => {
    const debug = canvas.__w3d
    const timeout = setTimeout(() => reject(new Error('a praça não renderizou o quadro de captura')), 20000)
    debug.view = camera => {
      debug.view = undefined
      camera.position.set(0, 3.35, 14.6)
      camera.lookAt(0, 1.25, 3.9)
      debug.renderer.render(debug.scene, camera)
      clearTimeout(timeout)
      resolve(canvas.toDataURL('image/jpeg', 0.84).split(',')[1])
    }
  }))
  await writeFile(path, Buffer.from(jpg, 'base64'))
}

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-features=CDPScreenshotNewSurface'] })
const report = { chromium: browser.version(), cpu: cpus()[0].model, viewport, toqueEmulado: true, seed, casos: {} }
try {
  if (out) await mkdir(out, { recursive: true })
  for (const label of cases) {
    const entry = entries[label]
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: true })
    try {
      console.log('Campanha:', label)
      const page = await context.newPage()
      page.setDefaultTimeout(60000)
      // O navegador de CI usa SwiftShader. O modo Leve evita a composição de desktop em software.
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'hardwareConcurrency', { value: 4 })
      })
      const responses = new Map(), errors = []
      page.on('pageerror', e => errors.push(e.message))
      page.on('response', res => {
        const url = new URL(res.url())
        if (url.pathname.startsWith('/world/')) responses.set(url.pathname, res)
      })
      // Fontes remotas não participam do ensaio do carregador.
      await page.route(url => url.origin !== new URL(origin).origin, route => route.abort())
      if (assetOrigin) await page.route(url => url.pathname.startsWith('/world/'), async route => {
        const url = new URL(route.request().url())
        const response = await route.fetch({ url: new URL(url.pathname, assetOrigin).href })
        await route.fulfill({ response })
      })
      await page.goto(`${origin}/${label === 'controle' ? '' : `?piloto=${label}&semente=${seed}`}`, { waitUntil: 'domcontentloaded' })
      await page.addStyleTag({ content: canvasStyle })
      const campaign = page.getByRole('navigation', { name: 'Seções' }).getByRole('button', { name: 'Campanha', exact: true })
      await campaign.click()
      await page.getByRole('heading', { name: 'Altstadt am Markt', exact: true }).waitFor()
      const section = page.locator('main[lang="de"]')
      const canvas = section.locator('canvas[role="img"]')
      await canvas.scrollIntoViewIfNeeded()
      await page.getByText('Montando a cidade…', { exact: true }).waitFor({ state: 'hidden' })
      const status = await canvas.getAttribute('data-piloto-status')
      const url = await canvas.getAttribute('data-glb')
      const modelRequests = [...responses.keys()].filter(path => path.startsWith('/world/hd/piloto-141/') && path.endsWith('.glb'))
      if (entry) {
        assert.equal(await canvas.getAttribute('data-candidata'), label)
        assert.equal(status, 'carregado')
        assert.equal(url, new URL('/world/' + entry.file, origin).href)
        assert.deepEqual(modelRequests, ['/world/' + entry.file])
        const response = responses.get('/world/' + entry.file)
        assert.equal(response.status(), 200)
        const bytes = await response.body()
        assert.equal(bytes.length, entry.bytes)
        assert.equal(sha(bytes), entry.sha256)
        assert.equal(await page.getByLabel('Animação dos moradores').locator('option').count(), 6)
      } else {
        assert.equal(url, null)
        assert.deepEqual(modelRequests, [])
        assert.equal(status, label === 'controle' ? null : 'indisponível')
        if (label === 'controle') {
          assert(![...responses.keys()].some(path => path.includes('/piloto-141/')))
          assert([...responses.keys()].some(path => /\/world\/(kit|hd\/people)\/man\.glb$/.test(path)))
        } else {
          assert.equal(responses.get('/world/' + manifestPath(label))?.status(), 404)
        }
      }
      const result = report.casos[label] = { status, url, ...(entry ? { sha256: entry.sha256, bytes: entry.bytes } : {}) }
      if (out && (entry || label === 'controle')) {
        await page.waitForFunction(() => document.querySelector('canvas[role="img"]')?.__w3d)
        const light = page.getByRole('button', { name: 'Leve', exact: true })
        const enableLight = async () => {
          if (await light.getAttribute('aria-pressed') !== 'true') await light.click()
          await canvas.scrollIntoViewIfNeeded()
        }
        await enableLight()
        if (entry) {
          console.log(label, 'verificando clipes e troca')
          result.elenco = await exercise(page, entry)
          console.log(label, 'verificando a mesma semente após recarregar')
          await canvas.evaluate(c => { c.style.display = 'none' })
          await page.reload({ waitUntil: 'domcontentloaded' })
          await page.addStyleTag({ content: canvasStyle })
          await campaign.click()
          await page.getByLabel('Animação dos moradores').waitFor()
          await canvas.scrollIntoViewIfNeeded()
          await enableLight()
          const repeated = await page.evaluate(visibleResidents)
          assert.deepEqual(repeated.map(x => x.look), result.elenco.aparencias.map(({ body, hair, outfit, color }) => ({ body, hair, outfit, color })))
        }
        console.log(label, 'capturando a praça')
        await screenshot(canvas, join(out, `${label.toLowerCase()}-praca.jpg`))
      }
      const assets = [...responses.entries()].filter(([, response]) => response.ok()).sort(([a], [b]) => a.localeCompare(b))
      result.ativos = Object.fromEntries(assets.map(([path, response]) => [path, Number(response.headers()['content-length']) || 0]))
      result.ativosBytes = Object.values(result.ativos).reduce((total, bytes) => total + bytes, 0)
      assert.deepEqual(errors, [])
      console.log(label, status || 'Campanha padrão', url || '', result.ativosBytes, 'bytes de ativos')
      if (reportPath) await writeFile(reportPath, JSON.stringify(report, null, 2) + '\n')
      await canvas.evaluate(c => { c.style.display = 'none' })
    } catch (error) {
      console.error(label, error)
      throw error
    } finally {
      await context.close()
    }
  }
} finally {
  await browser.close()
}
