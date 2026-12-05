// Capturas e verificação ponta a ponta da Aventura (#385 / #389): relógio do jogo,
// Münsterplatz de manhã e à noite com pessoas diferentes, ficha do morador, conversa antes
// e depois de recarregar mostrando a memória (nome, favor, presente do rpg/inv e comentário
// de conhecido), nos perfis desktop (1280×720) e celular (390×760).
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'

const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')

const origin = process.env.SHOT_ORIGIN || 'http://127.0.0.1:5185'
const output = process.env.SHOT_OUT || 'docs/evidencias/issue-385/aventura'
const timeout = Number(process.env.SHOT_TIMEOUT || 180_000)
const reviewOutput = 'docs/evidencias/issue-413'
const REAL = new Date('2026-12-05T08:15:00Z') // sábado, relógio real fixado no navegador

const profiles = {
  desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, timezoneId: 'UTC' },
  celular: { viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, timezoneId: 'UTC', isMobile: true, hasTouch: true },
}

process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY ||= '1'
await mkdir(output, { recursive: true })
await mkdir(reviewOutput, { recursive: true })

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})

const shot = (page, name) => page.screenshot({ path: `${output}/${name}.jpg`, quality: 84, scale: 'css', timeout })

async function assertNoHorizontalOverflow(page, label) {
  const info = await page.evaluate(() => {
    const win = document.querySelector('.hud-win-b') || document.body
    return {
      docScroll: document.documentElement.scrollWidth,
      docClient: document.documentElement.clientWidth,
      winScroll: win.scrollWidth,
      winClient: win.clientWidth,
    }
  })
  assert(info.docScroll <= info.docClient + 2, `Overflow na página (${label}): ${JSON.stringify(info)}`)
  assert(info.winScroll <= info.winClient + 2, `Overflow na janela Aventura (${label}): ${JSON.stringify(info)}`)
}

async function openAdventureCity(page) {
  await page.getByRole('button', { name: 'Aventura', exact: true }).click()
  const cidadeTab = page.getByRole('button', { name: 'Cidade', exact: true })
  await cidadeTab.waitFor()
  await cidadeTab.click()
  await page.locator('.hud-win-b').evaluate(el => { el.scrollTop = 0 })
}

async function runProfile(name, profile) {
  const context = await browser.newContext(profile)
  try {
    // Semeia apenas na primeira carga (não sobrescreve depois do reload!)
    await context.addInitScript(() => {
      if (localStorage.getItem('id:local/__seeded_385')) return
      localStorage.setItem('id:local/__seeded_385', '1')
      localStorage.setItem('id:local/global', JSON.stringify({
        current: 'de',
        langs: { de: { status: 'focus', level: 'A2' } },
      }))
      localStorage.setItem('l-de/game/world-view', '2d')
      localStorage.setItem('id:local/rpg/inv', JSON.stringify({
        items: { erdbeeren: 2, euro: 25, 'karte-nord': 1 },
        ops: ['seed-385'],
      }))
    })

    let page = await context.newPage()
    await page.clock.setFixedTime(REAL)
    page.setDefaultTimeout(timeout)
    const errors = []
    page.on('pageerror', err => errors.push(err.message))

    await page.goto(`${origin}/#jogar`, { waitUntil: 'domcontentloaded' })
    await openAdventureCity(page)

    const clockSection = page.locator('section[aria-label="Relógio do jogo"]')
    await clockSection.waitFor()
    const tabFit = await page.locator('.hud-win-b .seg').first().evaluate(node => [...node.querySelectorAll('button')].every(b => b.scrollWidth <= b.clientWidth + 1))
    assert.equal(tabFit, true, 'As sete abas da Aventura devem ter rótulos sem corte/sobreposição')

    // 1. Esperar até a manhã (09h00) — captura da praça de manhã
    await page.getByRole('button', { name: 'Esperar até a manhã', exact: true }).click()
    await clockSection.locator('p').getByText('09h00').waitFor()
    await clockSection.locator('p').getByText('manhã').waitFor()

    const praca = page.locator('details').filter({ hasText: 'Münsterplatz, o mercado da praça' }).first()
    await praca.getByRole('button', { name: 'Frau Yilmaz', exact: true }).waitFor()
    const manhaNomes = await praca.locator('li button.underline').allTextContents()
    assert(manhaNomes.includes('Frau Yilmaz'), `Esperava Frau Yilmaz na manhã: ${manhaNomes}`)
    assert(!manhaNomes.includes('Herr Ruf'), `Herr Ruf não deveria estar de manhã: ${manhaNomes}`)
    await assertNoHorizontalOverflow(page, `${name}-cidade-manha`)
    await shot(page, `${name}-cidade-manha`)

    // 2. Abrir ficha da Frau Yilmaz
    await praca.getByRole('button', { name: 'Frau Yilmaz', exact: true }).click()
    const ficha = page.locator('article[aria-label="Ficha de Frau Yilmaz"]')
    await ficha.waitFor()
    await ficha.getByRole('heading', { name: 'Objetivos' }).waitFor()
    await ficha.getByRole('heading', { name: 'Relações' }).waitFor()
    await ficha.getByRole('heading', { name: 'O que ele(a) lembra de você' }).waitFor()
    await page.locator('.hud-win-b').evaluate(el => { el.scrollTop = 0 })
    await assertNoHorizontalOverflow(page, `${name}-ficha`)
    await shot(page, `${name}-ficha`)

    // 3. Conversar (antes de dizer o nome / dar item)
    await ficha.getByRole('button', { name: 'Conversar' }).click()
    const conversa = page.locator('section[aria-label="Conversa com Frau Yilmaz"]')
    await conversa.waitFor()
    assert.match(await conversa.locator('.panel').first().textContent(), /Wie heißen Sie/)
    await conversa.getByRole('button', { name: /Dar morangos \(Erdbeeren\)/ }).waitFor()
    assert.equal(await conversa.getByRole('button', { name: /Dar euro/ }).count(), 0)
    await page.locator('.hud-win-b').evaluate(el => { el.scrollTop = 0 })
    await assertNoHorizontalOverflow(page, `${name}-conversa-antes`)
    await shot(page, `${name}-conversa-antes`)

    // 4. Dizer o nome + fazer favor + dar um item do rpg/inv
    await conversa.getByPlaceholder('Ex.: Ana, Lucas…').fill('Helena')
    await conversa.getByRole('button', { name: 'Dizer meu nome', exact: true }).click()
    await conversa.getByText('Helena', { exact: false }).first().waitFor()

    await conversa.getByRole('button', { name: /Ja, sehr gern! Ich helfe Ihnen sofort\./ }).click()
    await conversa.getByText('Favor concluído').waitFor()

    await conversa.getByRole('button', { name: /Dar morangos \(Erdbeeren\)/ }).click()
    await conversa.getByText('Presente entregue').waitFor()

    const invAfterGift = await page.evaluate(() => JSON.parse(localStorage.getItem('id:local/rpg/inv') || 'null'))
    assert.equal(invAfterGift?.items?.erdbeeren, 1, `Esperava erdbeeren=1 após presente, veio ${JSON.stringify(invAfterGift)}`)

    // 5. Recarregar a página inteira e confirmar persistência do relógio e da memória
    await page.reload({ waitUntil: 'domcontentloaded' })
    await openAdventureCity(page)
    await clockSection.locator('p').getByText(/09h0\d/).waitFor()
    await clockSection.locator('p').getByText('manhã').waitFor()
    await clockSection.getByText('Hora do jogo').waitFor()

    await praca.getByRole('button', { name: 'Frau Yilmaz', exact: true }).click()
    await ficha.waitFor()
    await ficha.getByText('Helena', { exact: false }).waitFor()
    await ficha.getByText('morangos (Erdbeeren)', { exact: false }).waitFor()
    await page.locator('.hud-win-b').evaluate(el => { el.scrollTop = 0 })
    await assertNoHorizontalOverflow(page, `${name}-ficha-memoria`)
    await shot(page, `${name}-ficha-memoria`)

    await ficha.getByRole('button', { name: 'Conversar' }).click()
    await conversa.waitFor()
    const greetingBlock = await conversa.locator('.panel').first().textContent()
    assert(greetingBlock?.includes('Helena'), `Saudação após reload não usou o nome: ${greetingBlock}`)
    assert(greetingBlock?.includes('Erdbeeren'), `Saudação após reload não citou o item: ${greetingBlock}`)
    await page.locator('.hud-win-b').evaluate(el => { el.scrollTop = 0 })
    await assertNoHorizontalOverflow(page, `${name}-conversa-depois-reload`)
    await shot(page, `${name}-conversa-depois-reload`)

    // 6. Verificar relação clicável e comentário de conhecido (Herr Meier)
    await conversa.getByRole('button', { name: '← Voltar para a ficha', exact: true }).click()
    await ficha.getByRole('button', { name: /Herr Meier/ }).click()
    const fichaMeier = page.locator('article[aria-label="Ficha de Herr Meier"]')
    await fichaMeier.waitFor()
    await fichaMeier.getByRole('button', { name: 'Conversar' }).click()
    const conversaMeier = page.locator('section[aria-label="Conversa com Herr Meier"]')
    await conversaMeier.waitFor()
    const meierText = await conversaMeier.locator('.panel').first().textContent()
    assert(meierText?.includes('Frau Yilmaz') && meierText?.includes('Erdbeeren'), `Conhecido não comentou o presente: ${meierText}`)

    // 7. Voltar à lista e esperar até a noite (20h30) — praça com elenco noturno diferente!
    await conversaMeier.getByRole('button', { name: '← Voltar para a ficha', exact: true }).click()
    await fichaMeier.getByRole('button', { name: '← Onde está cada um', exact: true }).click()
    await page.getByRole('button', { name: 'Esperar até a noite', exact: true }).click()
    await clockSection.locator('p').getByText('20h30').waitFor()
    await clockSection.locator('p').getByText('noite').waitFor()

    const pracaNoite = page.locator('details').filter({ hasText: 'Münsterplatz, o mercado da praça' }).first()
    await pracaNoite.getByRole('button', { name: 'Herr Ruf', exact: true }).waitFor()
    const noiteNomes = await pracaNoite.locator('li button.underline').allTextContents()
    assert(noiteNomes.includes('Herr Ruf'), `Esperava Herr Ruf à noite: ${noiteNomes}`)
    assert(noiteNomes.includes('Hannah Becker'), `Esperava Hannah Becker à noite: ${noiteNomes}`)
    assert(!noiteNomes.includes('Frau Yilmaz'), `Frau Yilmaz não deveria estar na praça à noite: ${noiteNomes}`)

    // Confirma DC-20 em morador indisponível à noite (Frau Yilmaz em casa)
    await page.getByLabel('Buscar morador, profissão ou lugar').fill('Frau Yilmaz')
    await page.getByRole('button', { name: 'Frau Yilmaz', exact: true }).click()
    await ficha.getByText('Volta a ficar acessível', { exact: false }).waitFor()
    assert.equal(await ficha.getByRole('button', { name: 'Conversar' }).count(), 0)
    await ficha.getByRole('button', { name: '← Onde está cada um', exact: true }).click()
    await page.getByLabel('Buscar morador, profissão ou lugar').fill('')

    await page.locator('.hud-win-b').evaluate(el => { el.scrollTop = 0 })
    await assertNoHorizontalOverflow(page, `${name}-cidade-noite`)
    await shot(page, `${name}-cidade-noite`)

    // 8. Fluxo pedido pela revisão: à noite, dizer nome, favor e entregar último item; reload
    // sem espera artificial após a confirmação (e sem re-semeadura).
    await pracaNoite.getByRole('button', { name: 'Herr Ruf', exact: true }).click()
    const fichaRuf = page.getByRole('article', { name: 'Ficha de Herr Ruf' })
    await fichaRuf.getByRole('button', { name: 'Conversar' }).click()
    const encontroRuf = page.locator('section[aria-label="Conversa com Herr Ruf"]')
    await encontroRuf.getByPlaceholder('Ex.: Ana, Lucas…').fill('Helena')
    await encontroRuf.getByRole('button', { name: 'Dizer meu nome', exact: true }).click()
    await encontroRuf.getByText('Memória atualizada:', { exact: false }).waitFor()
    await encontroRuf.getByRole('button', { name: /Ist der Münsterplatz abends ruhig/ }).click()
    await encontroRuf.getByText('Herr Ruf responde').waitFor()
    await encontroRuf.getByRole('button', { name: /Man sieht das Licht/ }).click()
    await encontroRuf.getByText('Favor concluído').waitFor()
    await encontroRuf.getByRole('button', { name: /Dar morangos/ }).click()
    await encontroRuf.getByText('Presente entregue').waitFor()
    await page.reload({ waitUntil: 'domcontentloaded' })
    await openAdventureCity(page)
    await clockSection.locator('p').getByText('20h30').waitFor()
    await pracaNoite.getByRole('button', { name: 'Herr Ruf', exact: true }).click()
    await fichaRuf.getByText('Helena', { exact: false }).waitFor()
    await fichaRuf.getByText('morangos (Erdbeeren)', { exact: false }).waitFor()
    await fichaRuf.getByText('Última conversa:', { exact: false }).waitFor()
    await page.locator('.hud-win-b').evaluate(el => { el.scrollTop = 0 })
    await fichaRuf.locator('section[aria-label="O que ele(a) lembra de você"]').scrollIntoViewIfNeeded()
    await page.screenshot({ path: `${reviewOutput}/${name}-noite-ficha-reload.jpg`, quality: 84, scale: 'css' })
    await fichaRuf.getByRole('button', { name: 'Conversar' }).click()
    const nightGreeting = await encontroRuf.locator('.panel').first().textContent()
    assert.match(nightGreeting, /Helena/)
    assert.match(nightGreeting, /Erdbeeren/)
    assert.equal(await encontroRuf.getByRole('button', { name: /Dar morangos/ }).count(), 0)
    const final = await page.evaluate(() => ({
      inv: JSON.parse(localStorage.getItem('id:local/rpg/inv')),
      memoria: JSON.parse(localStorage.getItem('id:local/l-de/rpg/npc/memoria')),
      relogio: JSON.parse(localStorage.getItem('id:local/l-de/rpg/npc/relogio')),
    }))
    assert.equal(final.inv.items.erdbeeren ?? 0, 0)
    assert.equal(final.inv.ops.filter(o => o.startsWith('npc-gift:')).length, 2)
    assert.equal(final.memoria.npcs['cidade-res-ruf'].presentes.length, 1)
    assert.equal(final.memoria.npcs['cidade-res-ruf'].ultimaConversa.assunto, 'Perguntar como fica a praça à noite')
    assert.equal(final.memoria.npcs['frau-yilmaz'].presentes.length, 1)
    assert.equal(final.memoria.entregaPendente, undefined)
    await page.locator('.hud-win-b').evaluate(el => { el.scrollTop = 0 })
    await page.screenshot({ path: `${reviewOutput}/${name}-noite-conversa-reload.jpg`, quality: 84, scale: 'css' })

    console.log('Cidade noturna verificada', name)
    // Mesmo save e relógio ao trocar de vista, sem reiniciar o aplicativo/dados.
    await page.close()
    page = await context.newPage()
    await page.clock.setFixedTime(REAL)
    page.setDefaultTimeout(timeout)
    page.on('pageerror', err => errors.push(err.message))
    await page.goto(`${origin}/#campanha`, { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Mundo (beta)', exact: true }).click()
    const canvas = page.locator('canvas[aria-label^="Mundo conectado"]')
    await page.waitForFunction(() => {
      const t = document.querySelector('canvas[aria-label^="Mundo conectado"]')?.__townsfolk
      return t?.snapshot()?.phase === 'noite' && t.snapshot().visible.some(v => v.id === 'cidade-res-ruf')
    })
    const hud = page.getByRole('group', { name: 'Hora do jogo' })
    await hud.getByText(/20h30/).waitFor()
    await canvas.locator('xpath=ancestor::section[1]').evaluate(node => {
      const header = document.querySelector('header')?.getBoundingClientRect().height || 0
      window.scrollBy(0, node.getBoundingClientRect().top - header - 8)
    })
    // Playwright trata opacity:0 como visível; espere o compositor desenhar a vista.
    await page.waitForFunction(() => {
      let node = document.querySelector('canvas[aria-label^="Mundo conectado"]')
      if (!node) return false
      while (node) {
        if (Number(getComputedStyle(node).opacity) < .95) return false
        node = node.parentElement
      }
      return true
    })
    const pixel = await canvas.evaluate(c => {
      const p = c.__townsfolk.snapshot().visible.find(v => v.id === 'cidade-res-ruf')
      const cam = c.__worldConnected.camera, rect = c.getBoundingClientRect()
      const q = cam.position.clone().set(p.at.x, 1.1, p.at.z).project(cam)
      return { x: rect.left + (q.x + 1) * rect.width / 2, y: rect.top + (1 - q.y) * rect.height / 2 }
    })
    if (profile.hasTouch) await page.touchscreen.tap(pixel.x, pixel.y)
    else await page.mouse.click(pixel.x, pixel.y)
    const card = page.locator('div[aria-live="polite"]').filter({ hasText: 'Herr Ruf' }).filter({ hasText: 'Helena' })
    await card.waitFor()
    const worldGreeting = await card.textContent()
    assert.match(worldGreeting, /Helena/)
    assert.match(worldGreeting, /Erdbeeren/)
    console.log('Mundo reconheceu Helena', name)
    // A prova do reconhecimento é o texto real do balão no JSON; as quatro capturas
    // do canvas são feitas no roteiro separado da praça. Não duplicar leituras do
    // framebuffer em WebGL por software (podem sair em branco ou travar o screenshot).
    assert.deepEqual(errors, [], `Erros de página em ${name}: ${errors.join('; ')}`)
    return {
      viewport: profile.viewport,
      pracaManha: manhaNomes,
      pracaNoite: noiteNomes,
      presenteRestanteInv: invAfterGift.items.erdbeeren,
      memoriaAposReload: true,
      memoriaNoturnaDepoisReload: true,
      memoriaEHoraCompartilhadasComMundo: true,
      falaReconhecidaNoMundo: worldGreeting,
      duasEntregasExatas: true,
      comentarioConhecido: true,
      dc20Indisponivel: true,
      errosPagina: errors.length,
    }
  } catch (e) {
    const page = context.pages()[0]
    await page?.screenshot({ path: `/tmp/385-${name}-falha.jpg` }).catch(() => {})
    console.error(name, await page?.locator('body').innerText().catch(() => ''), e)
    throw e
  } finally {
    await context.close()
  }
}

async function verifyLangWithoutCast(lang) {
  const context = await browser.newContext(profiles.desktop)
  try {
    await context.addInitScript(lang => {
      localStorage.setItem('id:local/global', JSON.stringify({
        current: lang,
        langs: { [lang]: { status: 'focus', level: 'A1' } },
      }))
      localStorage.setItem(`l-${lang}/game/world-view`, '2d')
      // Uma visita na semana anterior precisa gerar novidades e atualizar o save legado,
      // mesmo sem carregar o relógio e a memória de Freiburg.
      localStorage.setItem('id:local/rpg/cidade/visto', JSON.stringify({
        data: '2026-11-28', avisos: ['cidade-av-uhr'],
      }))
      localStorage.setItem('id:local/l-de/rpg/npc/relogio', JSON.stringify({ avancoMin: 7 * 24 * 60 }))
    }, lang)
    const page = await context.newPage()
    await page.clock.setFixedTime(REAL)
    page.setDefaultTimeout(timeout)
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    await page.goto(`${origin}/#jogar`, { waitUntil: 'domcontentloaded' })
    await openAdventureCity(page)
    await page.getByRole('heading', { name: 'Onde está cada um agora' }).waitFor()
    assert.equal(await page.locator('section[aria-label="Relógio do jogo"]').count(), 0)
    await page.getByText(/\b8h15.*O relógio da cidade é o do seu aparelho/).waitFor()
    await page.getByRole('heading', { name: 'Desde a sua última visita' }).waitFor({ timeout: 15_000 })
    await page.getByText('O mural da Münsterplatz tem avisos novos desta semana.', { exact: true }).waitFor()
    await page.waitForFunction(() => {
      const visto = JSON.parse(localStorage.getItem('id:local/rpg/cidade/visto') || 'null')
      return visto?.data === '2026-12-05' && visto.avisos.includes('cidade-av-minka')
    }, null, { timeout: 15_000 })
    const visto = await page.evaluate(() => JSON.parse(localStorage.getItem('id:local/rpg/cidade/visto')))
    assert(visto.avisos.includes('cidade-av-uhr'), 'Os avisos das visitas anteriores devem ser preservados')
    assert.deepEqual(errors, [])
    return { lang, ok: true, resumoUltimaVisita: true, dataVisitaSalva: visto.data, avisosPreservados: true, errosPagina: 0 }
  } finally {
    await context.close()
  }
}

async function verifySlowArtifactDbGate() {
  const context = await browser.newContext(profiles.desktop)
  try {
    await context.addInitScript(() => {
      localStorage.setItem('l-de/game/world-view', '2d')
      const offsetMin = 12 * 60 + 15 // REAL = 08:15, alvo 20:30

      const base = 'data/users/u-slow/'
      const docs = new Map([
        [base + 'global', { current: 'de', langs: { de: { status: 'focus', level: 'A2' } } }],
        [base + 'l-de/rpg/npc/relogio', { avancoMin: offsetMin }],
        [base + 'l-de/rpg/npc/memoria', {
          v: 1,
          npcs: {
            'herr-meier': {
              nomeJogador: 'Lucas',
              favores: [],
              presentes: [],
              encontros: 1,
            },
          },
        }],
      ])
      let memReads = 0
      const sleep = ms => new Promise(r => setTimeout(r, ms))
      const fakeDb = {
        doc(path) {
          return {
            async get() {
              if (path === base + 'l-de/rpg/npc/relogio') {
                await sleep(200)
              } else if (path === base + 'l-de/rpg/npc/memoria') {
                memReads += 1
                if (memReads === 2) throw new Error('transient-read-error')
                await sleep(900)
              }
              return docs.has(path)
                ? { exists: true, data: () => structuredClone(docs.get(path)) }
                : { exists: false, data: () => null }
            },
            async set(val) {
              docs.set(path, structuredClone(val))
            },
            async delete() {
              docs.delete(path)
            },
          }
        },
        collection() {
          return { limit: () => ({ get: async () => ({ docs: [] }) }) }
        },
      }
      window.__slowDbDocs = docs
      window.claude = {
        async use(cap) {
          if (cap === 'db') return fakeDb
          if (cap === 'user') return { id: async () => 'u-slow' }
          return null
        },
      }
    })

    const page = await context.newPage()
    await page.clock.setFixedTime(REAL)
    page.setDefaultTimeout(timeout)
    const errors = []
    page.on('pageerror', err => errors.push(err.message))

    await page.goto(`${origin}/#jogar`, { waitUntil: 'domcontentloaded' })
    await openAdventureCity(page)

    // 1ª tentativa falha na leitura da memória: interações ficam bloqueadas até tentar de novo
    await page.getByText('Não foi possível carregar ou salvar o relógio e a memória dos moradores.').waitFor()
    assert.equal(await page.locator('section[aria-label="Relógio do jogo"]').count(), 0)
    assert.equal(await page.locator('section[aria-label="Onde está cada um agora"]').count(), 0)

    // 2ª tentativa: relógio chega em 200ms, memória só em 900ms — UI segue travada aos 450ms
    await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click()
    await page.getByText('Abrindo a cidade…').waitFor()
    await page.waitForTimeout(450)
    assert.equal(await page.getByText('Abrindo a cidade…').count(), 1)
    assert.equal(await page.locator('section[aria-label="Relógio do jogo"]').count(), 0)
    assert.equal(await page.locator('section[aria-label="Onde está cada um agora"]').count(), 0)

    // Quando ambas as leituras terminam, a aba libera com o relógio salvo (20h30 / noite)
    const clockSection = page.locator('section[aria-label="Relógio do jogo"]')
    await clockSection.waitFor()
    await clockSection.locator('p').getByText(/20h3\d/).waitFor()
    await clockSection.locator('p').getByText('noite').waitFor()
    await clockSection.getByText('Hora do jogo').waitFor()

    // Interagir com outro morador (Herr Ruf) preserva a memória pré-existente de Herr Meier ("Lucas")
    const praca = page.locator('details').filter({ hasText: 'Münsterplatz, o mercado da praça' }).first()
    await praca.getByRole('button', { name: 'Herr Ruf', exact: true }).click()
    const fichaRuf = page.locator('article[aria-label="Ficha de Herr Ruf"]')
    await fichaRuf.getByRole('button', { name: 'Conversar' }).click()
    const conversaRuf = page.locator('section[aria-label="Conversa com Herr Ruf"]')
    await conversaRuf.getByPlaceholder('Ex.: Ana, Lucas…').fill('Marina')
    await conversaRuf.getByRole('button', { name: 'Dizer meu nome', exact: true }).click()

    await page.waitForFunction(() => {
      const m = window.__slowDbDocs?.get('data/users/u-slow/l-de/rpg/npc/memoria')
      return m?.npcs?.['cidade-res-ruf']?.nomeJogador === 'Marina'
    })
    const saved = await page.evaluate(() => window.__slowDbDocs.get('data/users/u-slow/l-de/rpg/npc/memoria'))
    assert.equal(saved.npcs['herr-meier']?.nomeJogador, 'Lucas', `Memória prévia perdida: ${JSON.stringify(saved)}`)
    assert.equal(saved.npcs['cidade-res-ruf']?.nomeJogador, 'Marina')
    assert.deepEqual(errors, [])
    return { ok: true, bloqueouAteAmbasLeituras: true, retryAposErro: true, preservouMemoriaPrevia: true, errosPagina: 0 }
  } finally {
    await context.close()
  }
}

try {
  const resultados = {
    chromium: browser.version(),
    perfis: {},
  }
  for (const [name, profile] of Object.entries(profiles)) {
    if (process.env.SHOT_ONLY && name !== process.env.SHOT_ONLY) continue
    resultados.perfis[name] = await runProfile(name, profile)
    console.log('verificado', name, resultados.perfis[name].pracaManha.length, 'manhã ->', resultados.perfis[name].pracaNoite.length, 'noite')
  }
  if (process.env.SHOT_ONLY && process.env.SHOT_ONLY !== 'gates') { console.log(resultados); process.exitCode = 0 } else {
  console.log('verificando idiomas sem elenco')
  resultados.idiomasSemElenco = []
  for (const lang of ['fr', 'ja']) {
    resultados.idiomasSemElenco.push(await verifyLangWithoutCast(lang))
  }
  console.log('verificando banco lento')
  resultados.bancoLentoGate = await verifySlowArtifactDbGate()
  await writeFile(`${output}/verificacao.json`, JSON.stringify(resultados, null, 2) + '\n')
  console.log('concluído:', `${output}/verificacao.json`)
  }
} finally {
  await browser.close()
}
