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
const timeout = 60_000

const profiles = {
  desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
  celular: { viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
}

process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY ||= '1'
await mkdir(output, { recursive: true })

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

    const page = await context.newPage()
    page.setDefaultTimeout(timeout)
    const errors = []
    page.on('pageerror', err => errors.push(err.message))

    await page.goto(`${origin}/#jogar`, { waitUntil: 'domcontentloaded' })
    await openAdventureCity(page)

    const clockSection = page.locator('section[aria-label="Relógio do jogo"]')
    await clockSection.waitFor()

    // 1. Esperar até a manhã (09h00) — captura da praça de manhã
    await page.getByRole('button', { name: 'Esperar até a manhã', exact: true }).click()
    await clockSection.locator('p').getByText('09h00').waitFor()
    await clockSection.locator('p').getByText('manhã').waitFor()

    const praca = page.locator('details').filter({ hasText: 'Münsterplatz (Praça da Catedral)' }).first()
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
    await conversa.getByText('Wie heißen Sie?').waitFor()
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

    // 7. Voltar à lista e esperar até a noite (20h00) — praça com elenco noturno diferente!
    await conversaMeier.getByRole('button', { name: '← Voltar para a ficha', exact: true }).click()
    await fichaMeier.getByRole('button', { name: '← Onde está cada um', exact: true }).click()
    await page.getByRole('button', { name: 'Esperar até a noite', exact: true }).click()
    await clockSection.locator('p').getByText('20h00').waitFor()
    await clockSection.locator('p').getByText('noite').waitFor()

    const pracaNoite = page.locator('details').filter({ hasText: 'Münsterplatz (Praça da Catedral)' }).first()
    await pracaNoite.getByRole('button', { name: 'Herr Ruf', exact: true }).waitFor()
    const noiteNomes = await pracaNoite.locator('li button.underline').allTextContents()
    assert(noiteNomes.includes('Herr Ruf'), `Esperava Herr Ruf à noite: ${noiteNomes}`)
    assert(noiteNomes.includes('Dr. Henrik Fischer'), `Esperava Dr. Henrik Fischer à noite: ${noiteNomes}`)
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

    assert.deepEqual(errors, [], `Erros de página em ${name}: ${errors.join('; ')}`)
    return {
      viewport: profile.viewport,
      pracaManha: manhaNomes,
      pracaNoite: noiteNomes,
      presenteRestanteInv: invAfterGift.items.erdbeeren,
      memoriaAposReload: true,
      comentarioConhecido: true,
      dc20Indisponivel: true,
      errosPagina: errors.length,
    }
  } finally {
    await context.close()
  }
}

async function verifyLangWithoutCast() {
  const context = await browser.newContext(profiles.desktop)
  try {
    await context.addInitScript(() => {
      localStorage.setItem('id:local/global', JSON.stringify({
        current: 'ja',
        langs: { ja: { status: 'focus', level: 'A1' } },
      }))
      localStorage.setItem('l-ja/game/world-view', '2d')
    })
    const page = await context.newPage()
    page.setDefaultTimeout(timeout)
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    await page.goto(`${origin}/#jogar`, { waitUntil: 'domcontentloaded' })
    await openAdventureCity(page)
    await page.getByRole('heading', { name: 'Onde está cada um agora' }).waitFor()
    assert.equal(await page.locator('section[aria-label="Relógio do jogo"]').count(), 0)
    assert.deepEqual(errors, [])
    return { lang: 'ja', ok: true, errosPagina: 0 }
  } finally {
    await context.close()
  }
}

async function verifySlowArtifactDbGate() {
  const context = await browser.newContext(profiles.desktop)
  try {
    await context.addInitScript(() => {
      localStorage.setItem('l-de/game/world-view', '2d')
      const now = new Date()
      const curMin = now.getHours() * 60 + now.getMinutes()
      let offsetMin = 20 * 60 - curMin
      if (offsetMin <= 0) offsetMin += 24 * 60

      const base = 'data/users/u-slow/'
      const docs = new Map([
        [base + 'global', { current: 'de', langs: { de: { status: 'focus', level: 'A2' } } }],
        [base + 'l-de/rpg/npc-clock', { offsetMin }],
        [base + 'l-de/rpg/npc-memory', {
          v: 1,
          porNpc: {
            'herr-meier': {
              nomeJogador: 'Lucas',
              favoresFeitos: [],
              itensRecebidos: [],
              ouviuDeOutros: [],
              notas: [],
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
              if (path === base + 'l-de/rpg/npc-clock') {
                await sleep(200)
              } else if (path === base + 'l-de/rpg/npc-memory') {
                memReads += 1
                if (memReads === 1) throw new Error('transient-read-error')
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
    page.setDefaultTimeout(timeout)
    const errors = []
    page.on('pageerror', err => errors.push(err.message))

    await page.goto(`${origin}/#jogar`, { waitUntil: 'domcontentloaded' })
    await openAdventureCity(page)

    // 1ª tentativa falha na leitura da memória: interações ficam bloqueadas até tentar de novo
    await page.getByText('Não foi possível carregar o relógio e a memória dos moradores.').waitFor()
    assert.equal(await page.locator('section[aria-label="Relógio do jogo"]').count(), 0)
    assert.equal(await page.locator('section[aria-label="Onde está cada um agora"]').count(), 0)

    // 2ª tentativa: relógio chega em 200ms, memória só em 900ms — UI segue travada aos 450ms
    await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click()
    await page.getByText('Abrindo a cidade…').waitFor()
    await page.waitForTimeout(450)
    assert.equal(await page.getByText('Abrindo a cidade…').count(), 1)
    assert.equal(await page.locator('section[aria-label="Relógio do jogo"]').count(), 0)
    assert.equal(await page.locator('section[aria-label="Onde está cada um agora"]').count(), 0)

    // Quando ambas as leituras terminam, a aba libera com o relógio salvo (20h00 / noite)
    const clockSection = page.locator('section[aria-label="Relógio do jogo"]')
    await clockSection.waitFor()
    await clockSection.locator('p').getByText(/20h0\d/).waitFor()
    await clockSection.locator('p').getByText('noite').waitFor()
    await clockSection.getByText('Hora do jogo').waitFor()

    // Interagir com outro morador (Herr Ruf) preserva a memória pré-existente de Herr Meier ("Lucas")
    const praca = page.locator('details').filter({ hasText: 'Münsterplatz (Praça da Catedral)' }).first()
    await praca.getByRole('button', { name: 'Herr Ruf', exact: true }).click()
    const fichaRuf = page.locator('article[aria-label="Ficha de Herr Ruf"]')
    await fichaRuf.getByRole('button', { name: 'Conversar' }).click()
    const conversaRuf = page.locator('section[aria-label="Conversa com Herr Ruf"]')
    await conversaRuf.getByPlaceholder('Ex.: Ana, Lucas…').fill('Marina')
    await conversaRuf.getByRole('button', { name: 'Dizer meu nome', exact: true }).click()

    await page.waitForFunction(() => {
      const m = window.__slowDbDocs?.get('data/users/u-slow/l-de/rpg/npc-memory')
      return m?.porNpc?.['cidade-res-ruf']?.nomeJogador === 'Marina'
    })
    const saved = await page.evaluate(() => window.__slowDbDocs.get('data/users/u-slow/l-de/rpg/npc-memory'))
    assert.equal(saved.porNpc['herr-meier']?.nomeJogador, 'Lucas', `Memória prévia perdida: ${JSON.stringify(saved)}`)
    assert.equal(saved.porNpc['cidade-res-ruf']?.nomeJogador, 'Marina')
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
    resultados.perfis[name] = await runProfile(name, profile)
    console.log('verificado', name, resultados.perfis[name].pracaManha.length, 'manhã ->', resultados.perfis[name].pracaNoite.length, 'noite')
  }
  resultados.idiomaSemElenco = await verifyLangWithoutCast()
  resultados.bancoLentoGate = await verifySlowArtifactDbGate()
  await writeFile(`${output}/verificacao.json`, JSON.stringify(resultados, null, 2) + '\n')
  console.log('concluído:', `${output}/verificacao.json`)
} finally {
  await browser.close()
}
