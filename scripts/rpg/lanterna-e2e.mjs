// #357 — fluxo real de ponta a ponta. Sem mock de quests/FSRS/store; somente relógio,
// perfil inicial, a carta francesa de controle e rede/voz indisponíveis controlados.
// npm run dev -- --host 127.0.0.1 --port 41737 --strictPort
// PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/rpg/lanterna-e2e.mjs
// #368: PLAYTEST_368=1 EVIDENCIAS=docs/evidencias/issue-368/depois ... (cenas extras, ausência longa e rota sem estudo).
// Antes da lapidação, ANTES_368=1 usa os rótulos do commit 7fbde71.
// DB_LENTO_368=1 (caso quiet) simula o transporte do banco com a escrita da carta pendente.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
const require = createRequire(import.meta.url)
let pw
try { pw = require('playwright') } catch { pw = require('/usr/lib/node_modules/playwright') }
const { chromium } = pw
const url = process.env.APP_URL || 'http://127.0.0.1:41737'
const origin = new URL(url).origin
assert(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname), 'Use somente o app local.')
const shots = process.env.EVIDENCIAS || 'docs/evidencias/issue-357'
const lapidacao = process.env.PLAYTEST_368 === '1'
const antes368 = process.env.ANTES_368 === '1'
const dbLento = process.env.DB_LENTO_368 === '1'
if (dbLento) assert(lapidacao && !antes368 && process.argv[2] === 'quiet', 'Use DB_LENTO_368=1 PLAYTEST_368=1 ... quiet.')
const cenas = (tipo) => lapidacao && ['good', 'hard'].includes(tipo)
const rotulo = (antes, depois) => antes368 ? antes : depois
await mkdir(shots, { recursive: true })

const START = new Date('2026-12-05T10:30:00Z').getTime()
const DAY = 86400000
const ITEM = 'lanterna-vermelha', FOTO = 'lanterna-foto', ESTRELA = 'lanterna-estrela'
const C1 = 'lanterna-1', C2 = 'lanterna-2'
const ALVO = 'Ein Platz ist frei'
const LEMA = 'ein Platz ist frei'
const MOMENTO = 'lanterna-gravacao-reencontro'
const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' })
const scene = p => p.getByRole('region', { name: 'Cena da história' })
const encontro = p => p.getByRole('article', { name: rotulo('Pedido de revisão por NPC', 'Conversa com Frau Sommer') })
const chapter = (p, n) => button(p, new RegExp('^A lanterna da segunda cadeira · capítulo ' + n + ':'))
const saved = (p, key) => p.evaluate(k => JSON.parse(localStorage.getItem('id:local/' + k)), key)
const cards = (p, lang = 'de') => p.evaluate(lang => Object.keys(localStorage).filter(k => k.startsWith('id:local/l-' + lang + '/cards/')).map(k => JSON.parse(localStorage.getItem(k))), lang)
const events = (p, lang = 'de') => p.evaluate(lang => {
  const q = JSON.parse(localStorage.getItem('id:evq:local') || '[]')
  const chunks = Object.keys(localStorage).filter(k => k.startsWith('id:local/l-' + lang + '/events/')).flatMap(k => JSON.parse(localStorage.getItem(k)).events)
  return [...new Map([...q, ...chunks].filter(e => e.lang === lang).map(e => [e.id, e])).values()]
}, lang)
const revisoes = async p => (await events(p)).filter(e => e.kind === 'review')
const npcReviews = async p => (await revisoes(p)).filter(e => e.meta?.momento === MOMENTO)
const esperarNo = (p, q, no) => p.waitForFunction(({ q, no }) => JSON.parse(localStorage.getItem('id:local/rpg/quest-' + q) || 'null')?.no === no, { q, no })
const lerCard = async p => { const lista = await cards(p); assert.equal(lista.length, 1); return lista[0] }
const aguardarCard = (p, reps) => p.waitForFunction(reps => Object.keys(localStorage).some(k => k.startsWith('id:local/l-de/cards/') && (JSON.parse(localStorage.getItem(k)).reps || 0) === reps), reps)
const naoVazou = async p => {
  const texto = await encontro(p).innerText()
  assert.doesNotMatch(texto, /(?:Ein |Der )?Platz ist (?:noch )?frei|Ein freier Platz/i)
  assert.equal(await encontro(p).getByText('Forma de referência').count(), 0)
  assert.equal(await button(p, 'Mostrar resposta (3/3)').count(), 0)
  // No Diário, não há carta frente/verso nem lista de vocabulário para cobrar.
  if (!antes368) assert.doesNotMatch(texto, /Virar carta|Frente do card|Verso do card|Termos deste objeto|Forma de referência/)
}
const snap = async (p, file, el) => {
  if (el) await el.evaluate(e => e.scrollIntoView({ block: 'start', inline: 'nearest' }))
  await p.waitForTimeout(200)
  await p.screenshot({ path: join(shots, file + '.png'), animations: 'disabled' })
  console.log('captura', file)
}

async function open(p) {
  await button(p, 'Aventura').click({ timeout: 30000 })
  await button(p, 'Diário').waitFor()
  await p.getByText('Fios soltos', { exact: true }).waitFor()
}
async function action(p, name, no, q = C1) {
  await button(p, name).click()
  await esperarNo(p, q, no)
  if (no !== 'pergunta') await scene(p).waitFor()
}
async function returnDay(p, time) {
  await p.waitForTimeout(400)
  await p.clock.setFixedTime(new Date(time))
  await p.goto(url + '/#jogar')
  await p.reload()
  await open(p)
}
async function expose(p, item) {
  await button(p, 'Casa').click()
  await p.getByLabel('Expor em estante').selectOption(item)
  await p.waitForFunction(item => JSON.parse(localStorage.getItem('id:local/rpg/casa/estado') || 'null')?.expostos?.regal?.includes(item), item)
}

// Regressão #368: leituras do banco hospedado não esperam a fila de escritas.
// Simula somente o transporte do store, com dados reais desta jogada, mantendo
// a gravação da carta pendente até o roteiro liberar (sem timeout artificial).
async function cartaComBancoLento(p) {
  await p.evaluate(async () => {
    const { S, flushDelayed, idle } = await import('/src/lib/store.ts')
    flushDelayed()
    await idle()
    let liberar
    const espera = new Promise(resolve => { liberar = resolve })
    window.cartaPendente = { iniciada: false, liberar }
    const ler = path => JSON.parse(localStorage.getItem('id:' + path) || 'null')
    S.db = {
      doc: path => ({
        get: async () => {
          const v = ler(path)
          return { exists: v !== null, data: () => v }
        },
        set: async v => {
          if (path === 'local/rpg/quest-lanterna-2' && v.no === 'segredo') {
            window.cartaPendente.iniciada = true
            await espera
          }
          localStorage.setItem('id:' + path, JSON.stringify(v))
        },
        delete: async () => localStorage.removeItem('id:' + path),
      }),
      collection: path => ({
        limit: n => ({
          get: async () => {
            const prefix = 'id:' + path + '/'
            const docs = Object.keys(localStorage).filter(k => k.startsWith(prefix) && !k.slice(prefix.length).includes('/')).slice(0, n)
            return { docs: docs.map(k => ({ id: k.slice(prefix.length), data: () => ler(k.slice(3)) })) }
          },
        }),
      }),
    }
  })
  await button(p, 'Ouvir a carta com Sommer').click()
  await p.waitForFunction(() => window.cartaPendente.iniciada)
  await button(p, 'Agradecer e levar o bilhete para casa').waitFor()

  const bilhete = p.getByRole('region', { name: 'Bilhete da Frau Sommer' })
  const visita = p.getByText('Frau Sommer passou para um chá e parou diante da lembrança que lhe deu.', { exact: true })
  const conferirCasa = async () => {
    await bilhete.waitFor({ timeout: 5000 })
    await visita.waitFor({ timeout: 5000 })
    assert.match(await visita.locator('..').innerText(), /die rote Laterne/)
    assert.equal(await p.getByText('Conte de quem você ganhou ou comprou:').count(), 0)
  }
  await button(p, 'Casa').click()
  await conferirCasa()
  assert.equal((await saved(p, 'rpg/quest-' + C2)).no, 'anotacao', 'A gravação da carta ainda está pendente')
  await snap(p, 'bilhete-db-pendente', bilhete)
  console.log('OK banco lento | Casa mostra bilhete e comentário antes da gravação do novo nó')

  // Mesmo que o jogador abra outra história, o run em memória do capítulo II
  // continua sendo a fonte da consequência, não o run que está no Diário.
  await button(p, 'Diário').click()
  await p.getByText('Outras histórias e fios do Diário', { exact: true }).click()
  await button(p, 'O mapa da feirante').click()
  await button(p, 'Casa').click()
  await conferirCasa()
  assert.equal((await saved(p, 'rpg/quest-' + C2)).no, 'anotacao')
  console.log('OK banco lento | bilhete preservado ao trocar de história')

  // Fechou a Aventura: não há mais o cache de runs daquele componente.
  // A leitura de fallback aguarda a fila, sem confundir o save velho com a
  // ausência do bilhete. O app continua na Casa após a confirmação da escrita.
  await button(p, 'Fechar (Esc)').click()
  await open(p)
  await button(p, 'Casa').click()
  const abrindo = p.getByText('Abrindo a casa…', { exact: true })
  await abrindo.waitFor()
  // Dá tempo às leituras imediatas do transporte simulado enquanto a gravação
  // segue travada: o fallback não deve renderizar a visita com o estado velho.
  await p.waitForTimeout(200)
  assert(await abrindo.isVisible())
  assert.equal(await bilhete.count(), 0)
  await p.evaluate(() => window.cartaPendente.liberar())
  await esperarNo(p, C2, 'segredo')
  await conferirCasa()
  console.log('OK banco lento | reabrir a Aventura aguarda o save, sem precisar trocar de aba novamente')
  await button(p, 'Diário').click()
  await chapter(p, 2).click()
  await button(p, 'Agradecer e levar o bilhete para casa').waitFor()
}

async function complete(p, correta, tipo) {
  await esperarNo(p, C2, correta ? 'lembrou' : 'anotacao')
  assert.match(await scene(p).innerText(), /Ein Platz ist frei/)
  await action(p, rotulo('Ouvir o que a filha de Emil escreveu', 'Ouvir a carta com Sommer'), 'segredo', C2)
  assert.match(await scene(p).innerText(), /Emil hat auf mich gewartet|hat er auf mich gewartet/)
  if (cenas(tipo)) await snap(p, tipo + '-segredo', scene(p))
  if (!antes368) {
    const run = await saved(p, 'rpg/quest-' + C2)
    assert(run.flags.includes('lanterna-carta-aberta'))
    assert((await saved(p, 'rpg/bonds')).bonds['frau-sommer'].memoria.some(m => m.fato === 'lanterna-segunda-cadeira'))
    // A lembrança exposta está em Casa desde o cap. I. Antes de acrescentar a estrela,
    // Sommer é a visita que a vê; seu comentário não exige escolher de quem veio.
    if (cenas(tipo)) {
      const evAntes = await events(p)
      await button(p, 'Casa').click()
      const bilhete = p.getByRole('region', { name: 'Bilhete da Frau Sommer' })
      await bilhete.waitFor()
      assert.match(await bilhete.innerText(), /klingeln/i)
      const visita = p.getByText('Frau Sommer passou para um chá e parou diante da lembrança que lhe deu.', { exact: true })
      await visita.waitFor()
      assert.match(await visita.locator('..').innerText(), tipo === 'hard' ? /Foto wirklich aufgestellt/ : /die rote Laterne/)
      assert.equal(await p.getByText('Conte de quem você ganhou ou comprou:').count(), 0)
      await snap(p, tipo + '-bilhete', bilhete)
      await snap(p, tipo + '-visita', visita.locator('..'))
      assert.equal((await events(p)).filter(e => e.kind === 'review' || e.kind === 'roleplay_turn').length, evAntes.filter(e => e.kind === 'review' || e.kind === 'roleplay_turn').length)
      await button(p, 'Diário').click()
      await scene(p).waitFor()
      await esperarNo(p, C2, 'segredo')
    }
  }
  await action(p, 'Ficar mais um pouco para tomar chá', 'cha', C2)
  if (!await button(p, /^Passar no Weihnachtsmarkt/).isEnabled()) await button(p, 'Visitar o Mercado de Natal em reprise').click()
  await action(p, /^Passar no Weihnachtsmarkt/, 'mercado', C2)
  await action(p, /^Aceitar a estrela comemorativa do Toni/, rotulo('fim', 'fim_mercado'), C2)
  await p.getByText('Capítulo concluído', { exact: true }).waitFor()
}
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] })
async function sessao(tipo, level, foto) {
  const contexto = await browser.newContext({
    viewport: level === 'B1' ? { width: 1000, height: 850 } : { width: 390, height: 844 },
    deviceScaleFactor: 1, isMobile: level !== 'B1', hasTouch: level !== 'B1',
    timezoneId: 'Europe/Berlin', locale: 'pt-BR', colorScheme: 'light', reducedMotion: 'reduce',
  })
  let api = 0
  // Nenhum acesso externo, nem TTS/LLM pago; mesmo host local sem esses serviços.
  await contexto.route('**/*', r => {
    const u = new URL(r.request().url())
    if (u.origin !== origin) return r.abort()
    if (u.pathname.startsWith('/api/')) { api++; return r.fulfill({ status: 503, contentType: 'application/json', body: '{}' }) }
    return r.continue()
  })
  await contexto.addInitScript(({ level, start, lema, alvo }) => {
    if (localStorage.getItem('issue357:perfil')) return
    localStorage.setItem('issue357:perfil', '1')
    localStorage.setItem('id:local/global', JSON.stringify({ current: 'de', minutes: 60, langs: {
      de: { status: 'focus', level }, en: { status: 'later', level: 'B2' }, fr: { status: 'later', level: 'A1' },
    } }))
    localStorage.setItem('l-de/game/world-view', '2d')
    // Controle deliberadamente homógrafo, com mesmo id da primeira carta criada.
    // Só FR pré-semeado, jamais a carta DE, quest, item, vencimento ou estado da casa.
    const id = 'c' + start.toString(36) + '0'
    localStorage.setItem('id:local/l-fr/cards/' + id, JSON.stringify({
      id, lemma: lema, word: alvo, front: '**' + alvo + '**', pt: 'controle de isolamento',
      domain: 'teste', source: 'teste', created: start, state: 'new',
    }))
  }, { level, start: START, lema: LEMA, alvo: ALVO })
  const p = await contexto.newPage()
  const pageErrors = []
  p.on('pageerror', e => { pageErrors.push(e.message); console.error(tipo, 'PAGEERROR', e.message) })
  await p.clock.setFixedTime(new Date(START))
  await p.goto(url + '/#jogar')
  await open(p)
  assert.equal(await saved(p, 'rpg/inv'), null)
  assert.equal((await cards(p)).length, 0)
  const fr = (await cards(p, 'fr'))[0]
  await chapter(p, 1).click()
  if (cenas(tipo)) await snap(p, tipo + '-porta', scene(p))
  await action(p, 'Entrar na oficina', 'bancada')
  // Enfileira dois cliques no DOM antes de aguardar render/save.
  await button(p, /^Aceitar a lanterna, virá-la/).evaluate(el => { el.click(); el.click() })
  await esperarNo(p, C1, 'gravacao')
  assert.match(await scene(p).innerText(), /Ein Platz ist frei/)
  assert.equal((await saved(p, 'rpg/inv')).items[ITEM], 1)
  assert.equal((await saved(p, 'rpg/inv')).ops.filter(x => x.includes('receber-lanterna')).length, 1)
  assert.equal((await saved(p, 'rpg/prov'))[ITEM].com, 'frau-sommer')
  await p.waitForFunction(item => JSON.parse(localStorage.getItem('id:local/rpg/inv-hist') || '[]').some(x => x.entrou[item] === 1 && !x.recuperado), ITEM)
  assert.equal((await revisoes(p)).length, 0)

  // Ficha, ajuda sob demanda e opt-in. Na rota da foto inspecionamos a peça depois
  // da escolha, para provar que o contexto da gravação também acompanha a reprodução.
  async function ficha(item, captura) {
    await button(p, 'Inspecionar a lembrança na Bolsa').click()
    await p.getByRole('heading', { name: item === ITEM ? 'die rote Laterne' : 'das Foto im Holzrahmen' }).waitFor()
    assert.match(await p.getByText('O que é', { exact: true }).locator('../..').innerText(), level === 'A1' ? /Das Glas ist rot/ : /gerahmte Kopie/)
    assert.equal((await cards(p)).length, 0)
    if (item === ITEM) {
      assert.equal(await button(p, 'Vender').isEnabled(), false)
      await p.getByText('Item protegido: não se vende nem se descarta.').waitFor()
    }
    if (captura) await snap(p, captura, p.getByRole('heading', { name: item === ITEM ? 'die rote Laterne' : 'das Foto im Holzrahmen' }).locator('../..'))
    await button(p, 'Ouvir nome').click()
    await p.getByText(/Áudio indisponível agora/).waitFor({ timeout: 5000 })
    await button(p, 'Mostrar tradução').click()
    await p.getByText(/Ajuda consultada/).waitFor()
    await button(p, 'Mostrar glossário').click()
    const term = p.getByRole('checkbox', { name: /Ein Platz ist frei/ })
    await term.check()
    await button(p, /^Guardar na revisão/).evaluate(el => { el.click(); el.click() })
    await aguardarCard(p, 0)
    const card = await lerCard(p)
    assert.equal(card.id, fr.id)
    assert.equal(card.state, 'new')
    assert.equal(card.due, undefined)
    assert.equal(card.S, undefined)
    assert.equal(card.source, 'rpg:item:' + item)
    assert.deepEqual(card.ctx.itemContexts[0].fonteCena, { tipo: 'gravacao', quest: C1, no: 'gravacao' })
    assert.equal(card.ctx.itemContexts[0].frase, ALVO + '.')
    await term.check()
    await button(p, /^Guardar na revisão/).click()
    await p.getByText('Já está na sua revisão. Nenhum card duplicado.').waitFor()
    assert.equal((await cards(p)).length, 1)
    assert.equal((await events(p)).filter(e => e.kind === 'card_add').length, 1)
    assert.equal((await revisoes(p)).length, 0)
    if (tipo === 'good') await snap(p, '02-termo-adicionado', p.getByRole('heading', { name: 'Termos deste objeto' }))
    if (tipo !== 'new') {
      // A carta nasce nova, sem agenda. O jogador faz a primeira revisão explícita
      // na própria aba Cards para o FSRS estabelecer due, S, D e reps.
      await button(p, 'Abrir Cards').click()
      await p.waitForURL('**/#cards')
      await p.getByRole('checkbox', { name: 'formatos variados' }).uncheck()
      await button(p, 'Virar').click()
      await button(p, /^Fácil/).click()
      await aguardarCard(p, 1)
      const rated = await lerCard(p)
      assert(rated.due > START && rated.S > 0 && rated.reps === 1)
      assert.equal((await revisoes(p)).length, 1)
      await button(p, 'Jogar').click()
      await open(p)
      if (!foto) {
        await chapter(p, 1).click()
        await esperarNo(p, C1, 'gravacao')
      }
    } else await button(p, 'Diário').click()
  }
  if (!foto && tipo !== 'quiet') await ficha(ITEM, tipo === 'good' ? '01-ficha-lanterna-a1' : null)
  await action(p, rotulo('Desdobrar o recibo com cuidado', 'Desdobrar o recibo'), 'recibo')
  await action(p, 'Levar o recibo ao Antiquariat Brandt', 'brandt')
  await action(p, rotulo(/^Combinar uma consulta com a Dr. Lenz/, 'Procurar a Dr. Lenz no Stadtarchiv'), 'arquivo')
  if (tipo !== 'quiet') await action(p, rotulo('Perguntar se Emil esperava uma visita', 'Talvez Emil esperasse uma visita?'), 'visita')
  await action(p, rotulo('Levar a fotografia à oficina', 'Voltar à oficina com a foto'), 'escolha')
  if (cenas(tipo)) await snap(p, tipo + '-escolha', scene(p))
  await action(p, foto ? rotulo(/^Deixar a lanterna na janela da oficina/, 'Deixar a luz na oficina e levar a foto') : 'Levar a lanterna para casa', foto ? 'fim_oficina' : 'fim_casa')
  await p.getByText('Capítulo concluído', { exact: true }).waitFor()
  if (foto) await ficha(FOTO, tipo === 'hard' ? '08-ficha-foto-b1' : null)
  // Capítulo concluído não aparece mais entre os fios após voltar de Cards.
  // O gancho, porém, permanece.
  await p.getByText(/Abre daqui a 2 dias jogados/).waitFor()
  const item = foto ? FOTO : ITEM
  await expose(p, item)
  if (!antes368) {
    assert.equal(await p.getByRole('region', { name: 'Bilhete da Frau Sommer' }).count(), 0)
    const mem = (await saved(p, 'rpg/bonds')).bonds['frau-sommer'].memoria.find(m => m.fato === (foto ? 'lanterna-na-oficina' : 'lanterna-em-casa'))
    assert.equal(mem.quando, '2026-12-05')
  }
  const before = tipo === 'quiet' ? null : await lerCard(p)
  const segundoDia = lapidacao && !antes368 && tipo === 'hard' ? START + 31 * DAY : START + DAY
  await returnDay(p, segundoDia)
  await p.getByText(/Abre no próximo dia em que você jogar/).waitFor()
  assert.equal(await chapter(p, 2).count(), 0)
  const reencontraEm = ['future', 'new', 'quiet'].includes(tipo) ? START + 2 * DAY : Math.max(segundoDia + DAY, before.due + 8 * 3600000)
  await returnDay(p, reencontraEm)
  await chapter(p, 2).click()
  if (cenas(tipo)) await snap(p, tipo + '-chegada', scene(p))
  if (antes368) {
    await action(p, foto ? /^Olhar a lanterna na janela e contar/ : 'Contar como ficou a lanterna em casa', foto ? 'na_oficina' : 'em_casa', C2)
    await action(p, 'Aproximar a cadeira', 'pergunta', C2)
  } else {
    const fala = await scene(p).innerText()
    assert.match(fala, foto ? /haben Sie mir die Laterne hiergelassen/ : /haben Sie die Laterne mit nach Hause genommen/)
    const dias = (Date.parse(new Date(reencontraEm).toISOString().slice(0, 10)) - Date.parse('2026-12-05')) / DAY
    assert(fala.includes(`Vor ${dias} Tagen`), 'Sommer cita a data real do gesto: ' + fala)
    assert.doesNotMatch(fala, /Ein Platz ist frei/)
    await action(p, 'Puxar a cadeira', 'pergunta', C2)
  }
  if (tipo === 'quiet') {
    // Uma pessoa que já fale alemão (ou só queira a história) não precisa
    // inspecionar termos, realizar Cards, propor hipóteses, ou ir ao mercado.
    await scene(p).waitFor()
    assert.equal(await encontro(p).count(), 0)
    await action(p, 'Vamos ver a anotação juntos', 'anotacao', C2)
    if (dbLento) await cartaComBancoLento(p)
    else await action(p, 'Ouvir a carta com Sommer', 'segredo', C2)
    await action(p, 'Agradecer e levar o bilhete para casa', 'fim', C2)
    await p.getByText('Capítulo concluído', { exact: true }).waitFor()
    await p.reload()
    await open(p)
    assert.equal(await chapter(p, 2).count(), 0)
    await button(p, 'Casa').click()
    const bilhete = p.getByRole('region', { name: 'Bilhete da Frau Sommer' })
    await bilhete.waitFor()
    assert.equal((await cards(p)).length, 0)
    assert.equal((await revisoes(p)).length, 0)
    assert.equal((await saved(p, 'rpg/inv')).items[ESTRELA], undefined)
    assert.equal((await saved(p, 'rpg/inv')).items[ITEM], 1)
    assert.equal(pageErrors.length, 0)
    await snap(p, 'quiet-sem-estudo', bilhete)
    console.log('OK quiet | aventura sem cards, hipótese, chá prolongado nem mercado | bilhete após reload')
    await contexto.close()
    return
  }
  let correta = false
  if (tipo === 'future' || tipo === 'new') {
    // Sem vencimento elegível: as falas escritas do pack, sem formulário de nota.
    await scene(p).waitFor()
    assert.equal(await encontro(p).count(), 0)
    assert.doesNotMatch(await scene(p).innerText(), /Ein Platz ist frei/i)
    if (tipo === 'future') await snap(p, '13-fallback-sem-vencimento')
    await action(p, rotulo('Não lembro agora. Podemos consultar a anotação?', 'Vamos ver a anotação juntos'), 'anotacao', C2)
    assert.deepEqual(await lerCard(p), before)
    assert.equal((await npcReviews(p)).length, 0)
  } else {
    await encontro(p).waitFor()
    assert(before.due <= reencontraEm)
    await naoVazou(p)
    assert.equal((await npcReviews(p)).length, 0)
    assert.deepEqual(await lerCard(p), before)
    if (tipo === 'good') await snap(p, '03-reencontro-antes', encontro(p))
    // A leitura e tentativa de TTS em ambiente sem serviço não dão nota.
    await button(p, 'Ouvir a Frau Sommer').click()
    await p.waitForTimeout(350)
    assert.deepEqual(await lerCard(p), before)
    assert.equal((await npcReviews(p)).length, 0)
    if (tipo === 'direct') {
      // A revisão direta permanece válida sobre a mesma carta, mesmo enquanto a
      // história aguarda a resposta. Ao voltar, não se reabre a tentativa antiga.
      if (!antes368) await p.getByText('Opções de estudo', { exact: true }).click()
      await button(p, 'Revisar direto →').click()
      await p.waitForURL('**/#cards')
      await p.getByRole('checkbox', { name: 'formatos variados' }).uncheck()
      await button(p, 'Virar').click()
      await button(p, /^Bom/).click()
      await aguardarCard(p, before.reps + 1)
      const depois = await lerCard(p)
      assert.equal(depois.id, before.id)
      assert.equal((await revisoes(p)).length, 2)
      assert.equal((await npcReviews(p)).length, 0)
      await button(p, 'Jogar').click()
      await open(p)
      await chapter(p, 2).click()
      await scene(p).waitFor()
      assert.equal(await encontro(p).count(), 0)
      await action(p, rotulo('Não lembro agora. Podemos consultar a anotação?', 'Vamos ver a anotação juntos'), 'anotacao', C2)
      assert.deepEqual(await lerCard(p), depois)
    } else if (tipo === 'passive') {
      assert((await events(p)).some(e => e.kind === 'encounter' && e.meta?.momento === MOMENTO))
      await snap(p, '12-exposicao-passiva', encontro(p))
      await button(p, rotulo('Só acompanhar (sem nota)', 'Ver a anotação juntos (sem nota)')).click()
      await esperarNo(p,C2,'anotacao')
      assert.deepEqual(await lerCard(p), before)
    } else {
      const reloadPergunta = async () => {
        await p.reload()
        await open(p)
        await chapter(p, 2).click()
        await encontro(p).waitFor()
      }
      if (tipo === 'hard') {
        await button(p, rotulo('Pedir uma pista', 'Olhar a foto')).click()
        await p.getByText(rotulo('Pista da fotografia:', 'Sommer aproxima a fotografia.'), { exact: true }).waitFor()
        await naoVazou(p)
        await snap(p, '09-pista', encontro(p))
        await reloadPergunta()
        await p.getByText(rotulo('Pista da fotografia:', 'Sommer aproxima a fotografia.'), { exact: true }).waitFor()
      }
      if (tipo === 'recognition') {
        await button(p, 'Lembro do sentido, não das palavras').click()
        await p.getByText(rotulo('Reconhecimento (não conta como produção)', 'O que a frase queria dizer? (reconhecimento, sem produção em alemão)')).waitFor()
        await naoVazou(p)
        await p.getByRole('radio', { name: /Um convite/ }).check()
      } else await p.getByLabel(rotulo('Sua resposta em alemão', 'O que você diria a Sommer? (em alemão)')).fill(tipo === 'again' ? 'Wir schließen um sechs.' : 'Ein Platz ist noch frei!')
      await button(p, 'Responder à Frau Sommer').evaluate(el => { el.click(); el.click() })
      const grade = tipo === 'good' ? 3 : tipo === 'again' ? 1 : 2
      correta = grade !== 1
      const notaVisivel = async () => {
        const nota = p.getByText(grade === 3 ? 'Bom · Good' : grade === 2 ? 'Difícil · Hard' : 'De novo · Again', { exact: true })
        if (!antes368) {
          const registro = p.getByText('Registro da revisão', { exact: true })
          await registro.waitFor()
          assert.equal(await nota.isVisible(), false)
          // A reação está no idioma da conversa; dados pedagógicos ficam acessíveis
          // num registro discreto, não no centro da cena.
          assert.match(await encontro(p).innerText(), /Ein Platz ist frei/)
          if (tipo === 'again') assert.match(await encontro(p).innerText(), /Ich musste auch nachsehen/)
          await registro.click()
          await nota.waitFor()
          await registro.click()
        } else await nota.waitFor()
      }
      await notaVisivel()
      await aguardarCard(p, before.reps + 1)
      const after = await lerCard(p)
      assert(after.due !== before.due && after.S !== before.S && after.reps === before.reps + 1)
      const evs = await npcReviews(p)
      assert.equal(evs.length, 1)
      const [ev] = evs
      assert.equal(ev.grade, grade)
      assert.equal(ev.item, before.id)
      assert.equal(ev.meta.independente, grade === 3)
      assert.equal(ev.meta.correta, grade !== 1)
      assert.equal(ev.meta.origemQuest, C1)
      assert.equal(ev.meta.itemEvocado, item)
      assert.equal(ev.meta.fonteCena, 'gravacao:lanterna-1/gravacao')
      assert.equal(ev.rv.before.due, before.due); assert.equal(ev.rv.after.due, after.due)
      assert.equal(ev.rv.before.S, before.S); assert.equal(ev.rv.after.S, after.S)
      assert.equal(ev.modality, tipo === 'recognition' ? 'read' : 'write')
      assert.equal(ev.meta.modo, tipo === 'recognition' ? 'reconhecimento' : 'producao')
      assert.equal(ev.meta.pistas, tipo === 'hard' || tipo === 'recognition' ? 1 : 0)
      await reloadPergunta()
      await notaVisivel()
      assert.deepEqual(await lerCard(p), after)
      assert.equal((await npcReviews(p)).length, 1)
      const file = { good: '04-reencontro-acerto', again: '10-reencontro-erro', hard: '11-reencontro-hard', recognition: '14-reconhecimento' }[tipo]
      await snap(p, file, encontro(p))
      await button(p, 'Continuar a conversa').click()
      console.log(tipo, 'FSRS', JSON.stringify({ before: { due: new Date(before.due).toISOString(), S: before.S, reps: before.reps }, after: { due: new Date(after.due).toISOString(), S: after.S, reps: after.reps }, grade, id: ev.id }))
    }
  }
  await complete(p, correta, tipo)
  if (!antes368) {
    const fim = await scene(p).innerText()
    assert.match(fim, /Toni Wehrle/)
    assert.match(fim, /Grüßen Sie Frau Sommer/)
  }
  assert.equal((await saved(p, 'rpg/inv')).items[item], 1)
  assert.equal((await saved(p, 'rpg/inv')).items[ESTRELA], 1)
  assert.equal((await saved(p, 'rpg/prov'))[ESTRELA].evento, 'weihnachtsmarkt')
  await expose(p, ESTRELA)
  const depois = await lerCard(p)
  await p.waitForTimeout(450)
  await p.reload()
  await open(p)
  assert.equal(await chapter(p, 1).count(), 0)
  assert.equal(await chapter(p, 2).count(), 0)
  await button(p, 'Casa').click()
  const shelf = p.getByText('das Regal', { exact: true }).locator('../..')
  await p.getByText('Guardar de volta', { exact: true }).first().waitFor()
  assert.deepEqual((await saved(p, 'rpg/casa/estado')).expostos.regal, [item, ESTRELA])
  assert.equal((await saved(p, 'rpg/inv')).items[item], 1)
  const hist = await saved(p, 'rpg/inv-hist')
  assert.equal(hist.filter(x => x.entrou[ITEM] === 1).length, 1)
  assert(hist.some(x => x.entrou[item] === 1 && !x.recuperado && x.com === 'frau-sommer'))
  assert(hist.some(x => x.entrou[ESTRELA] === 1 && x.evento === 'weihnachtsmarkt'))
  assert.deepEqual(await lerCard(p), depois)
  assert.deepEqual((await cards(p, 'fr'))[0], fr)
  assert.equal((await events(p, 'fr')).filter(e => e.kind === 'review').length, 0)
  const notas = await npcReviews(p)
  assert.equal(notas.length, ['passive', 'future', 'new', 'direct'].includes(tipo) ? 0 : 1)
  if (tipo === 'good') await snap(p, '05-estante', shelf)
  if (!antes368) {
    const bilhete = p.getByRole('region', { name: 'Bilhete da Frau Sommer' })
    await bilhete.waitFor()
    assert.equal(await bilhete.count(), 1)
  }
  if (cenas(tipo)) {
    await snap(p, tipo + '-casa', p.getByRole('heading', { name: 'Visitas de hoje' }))
    await button(p, /^Pessoas(?: ·)?$/).click()
    await p.getByRole('heading', { name: 'Quem lembra de você' }).waitFor()
    if (!antes368) {
      const sommer = p.getByText('Frau Sommer, relojoeira, oficina na Konviktstraße', { exact: true }).locator('..')
      assert.match(await sommer.innerText(), /Der zweite Stuhl bleibt da/)
      assert.match(await sommer.innerText(), foto ? /hiergelassen/ : /mitgenommen/)
      await snap(p, tipo + '-pessoas', sommer)
    } else await snap(p, tipo + '-pessoas', p.getByRole('heading', { name: 'Quem lembra de você' }))
  }
  await p.goto(url + '/#cards')
  await p.getByRole('heading', { name: 'Baralho', exact: true }).waitFor()
  await p.getByText(LEMA, { exact: true }).last().waitFor()
  assert.deepEqual(await lerCard(p), depois)
  if (tipo === 'good') {
    await p.getByText('Pronto.', { exact: true }).waitFor()
    await snap(p, '06-cards-agenda', p.getByText('Baralho', { exact: true }))
    // Sem dar nova nota: na próxima data real da carta, Cards exibe a estabilidade
    // resultante do mesmo documento. Captura adicional da fonte e do S.
    await p.clock.setFixedTime(new Date(depois.due + 1000))
    await p.reload()
    await p.getByRole('checkbox', { name: 'formatos variados' }).uncheck()
    await p.getByText(/estabilidade .* d/).waitFor()
    await snap(p, '07-cards-estabilidade')
    assert.deepEqual(await lerCard(p), depois)
    assert.equal((await npcReviews(p)).length, 1)
  }
  assert.equal(pageErrors.length, 0, 'erros JS não esperados: ' + pageErrors.join('; '))
  console.log('OK', tipo, '| card', depois.state, 'reps', depois.reps || 0, '| nota NPC', notas.length, '| APIs locais indisponíveis', api)
  await contexto.close()
}
try {
  const casos = [['good', 'A1', false], ['again', 'A1', false], ['hard', 'B1', true], ['recognition', 'A1', false], ['passive', 'A1', false], ['future', 'A1', false], ['new', 'A1', false], ['direct', 'A1', false]]
  if (lapidacao && !antes368) casos.push(['quiet', 'A1', false])
  for (const [tipo, nivel, foto] of casos) if (!process.argv[2] || tipo === process.argv[2]) await sessao(tipo, nivel, foto)
  console.log('OK — aquisição, ficha/termo, primeira revisão, dias jogados/due real, reencontro, história, casa, isolamento e reload.')
} finally {
  await browser.close()
}
