// Playtest real em Chromium, sem mock do motor, sem estado RPG pré-semeado, sem rede externa.
// APP_URL opcional aponta apenas para o Vite local. O relógio simula dias de jogo; não muda saves.
let playwright
try { playwright = require('playwright') } catch { playwright = require('/usr/lib/node_modules/playwright') }
const { chromium } = playwright
const assert = require('node:assert/strict')
const path = require('node:path')
const url = process.env.APP_URL || 'http://127.0.0.1:41736'
const origin = new URL(url).origin
assert(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname))

async function main() {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' })
  const scene = p => p.getByRole('region', { name: 'Cena da história' })
  const chapter = (p, n) => button(p, new RegExp('^A lanterna da segunda cadeira · capítulo ' + n + ':'))
  const saved = (p, key) => p.evaluate(k => JSON.parse(localStorage.getItem('id:local/' + k)), key)
  const waitSaved = (p, q, node) => p.waitForFunction(({q,node}) => JSON.parse(localStorage.getItem('id:local/rpg/quest-' + q) || 'null')?.no === node, {q,node})
  const c1 = 'lanterna-1', c2 = 'lanterna-2'

  async function open(p) {
    await button(p, 'Aventura').click({ timeout: 30000 })
    await button(p, 'Diário').waitFor()
    await p.getByText('Fios soltos', { exact: true }).waitFor()
  }
  async function action(p, name, node, q = c1) {
    await button(p, name).click()
    await scene(p).waitFor()
    if (node) await waitSaved(p, q, node)
    console.log(q, '→', node || name)
  }
  async function snap(p, file, el = scene(p)) {
    await el.scrollIntoViewIfNeeded()
    await p.waitForTimeout(200)
    await p.screenshot({ path: path.join(__dirname, file + '.png'), animations: 'disabled' })
    console.log('captura', file)
  }
  async function session(level, date, viewport) {
    const c = await browser.newContext({
      viewport, deviceScaleFactor: 1, isMobile: viewport.width < 500, hasTouch: viewport.width < 500,
      timezoneId: 'Europe/Berlin', locale: 'pt-BR', colorScheme: 'light', reducedMotion: 'reduce',
    })
    await c.route('**/*', r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort())
    await c.addInitScript(level => {
      if (localStorage.getItem('issue332:seed')) return
      localStorage.setItem('issue332:seed', '1')
      localStorage.setItem('id:local/global', JSON.stringify({ current: 'de', minutes: 60, langs: { de: { status: 'focus', level }, en: {status:'later',level:'B2'}, fr: {status:'later',level:'A1'} } }))
      localStorage.setItem('l-de/game/world-view', '2d')
    }, level)
    const p = await c.newPage()
    p.on('pageerror', e => { console.log(level, 'PAGEERROR', e.message) })
    await p.clock.setFixedTime(new Date(date + 'T10:30:00Z'))
    await p.goto(url + '/#jogar')
    await open(p)
    assert.equal(await saved(p, 'rpg/inv'), null, 'inventário começa vazio')
    await chapter(p, 1).click()
    await scene(p).waitFor()
    return { p, c }
  }
  async function returnDay(p, date) {
    await p.waitForTimeout(450) // debounce do store local
    await p.clock.setFixedTime(new Date(date + 'T10:30:00Z'))
    await p.reload()
    await open(p)
    console.log('dia jogado simulado:', date)
  }
  async function expose(p, item) {
    await button(p, 'Casa').click()
    await p.getByLabel('Expor em estante').selectOption(item)
    await p.waitForFunction(item => JSON.parse(localStorage.getItem('id:local/rpg/casa/estado') || 'null')?.expostos?.regal?.includes(item), item)
    await p.getByText('Guardar de volta', { exact: true }).first().waitFor()
    console.log('exposto:', item)
  }
  async function remember(p, expected) {
    await button(p, /^Pessoas/).click()
    await p.getByText('Quem lembra de você', { exact: true }).waitFor()
    await p.getByText(expected, { exact: false }).first().waitFor()
    await button(p, 'Diário').click()
  }

  async function cap1(p, keep, capture) {
    await action(p, 'Entrar na oficina', 'bancada')
    await action(p, /^Aceitar a lanterna, virá-la/, 'gravacao')
    assert.match(await scene(p).innerText(), /Ein Platz ist frei/)
    if (capture) await snap(p, '01-gravacao-a1')
    await action(p, 'Desdobrar o recibo com cuidado', 'recibo')
    assert.match(await scene(p).innerText(), /nach Ladenschluss/)
    await action(p, 'Levar o recibo ao Antiquariat Brandt', 'brandt')
    await action(p, /^Combinar uma consulta com a Dr. Lenz/, 'arquivo')
    await action(p, keep ? /^Perguntar se Emil esperava um cliente/ : 'Perguntar se Emil esperava uma visita', keep ? 'cliente' : 'visita')
    await action(p, 'Levar a fotografia à oficina', 'escolha')
    await action(p, keep ? 'Levar a lanterna para casa' : /^Deixar a lanterna na janela da oficina/, keep ? 'fim_casa' : 'fim_oficina')
    await p.getByText('Capítulo concluído', { exact: true }).waitFor()
    await p.getByText(/Abre daqui a 2 dias jogados/).waitFor()
    assert.equal(await chapter(p, 2).count(), 0)
    const item = keep ? 'lanterna-vermelha' : 'lanterna-foto'
    const other = keep ? 'lanterna-foto' : 'lanterna-vermelha'
    assert.equal((await saved(p, 'rpg/inv')).items[item], 1)
    assert.equal((await saved(p, 'rpg/inv')).items[other], undefined)
    assert.equal((await saved(p, 'rpg/prov'))[item].quest, c1)
    if (capture) await snap(p, '02-gancho-espera', p.getByText(/Abre daqui a 2 dias jogados/))
    await expose(p, item)
    await remember(p, keep ? 'Agora há um pedacinho da minha velha oficina' : 'A lanterna vermelha voltou à janela')
  }

  async function cap2(p, keep, capture) {
    await chapter(p, 2).click()
    await scene(p).waitFor()
    await action(p, keep ? 'Contar como ficou a lanterna em casa' : /^Olhar a lanterna na janela e contar/, keep ? 'em_casa' : 'na_oficina', c2)
    assert.match(await scene(p).innerText(), keep ? /mit nach Hause genommen/ : /Nachbarin/)
    await action(p, 'Aproximar a cadeira', 'pergunta', c2)
    const s = await scene(p).innerText()
    assert.match(s, /auf der Laterne stand|unten auf der Laterne/)
    assert.doesNotMatch(s, /Ein Platz ist frei|lugar livre/i)
    assert.equal(await button(p, 'Dizer que havia um lugar livre para alguém').count(), 0)
    if (!keep) {
      // B1: a conversa começa sem glosa visível. O jogador pede uma pista antes de recordar.
      assert.doesNotMatch(s, /Gostaria de escrever essa frase/)
      if (capture) await snap(p, '03-reencontro-b1')
      await action(p, 'Pedir uma pista', 'pista', c2)
      assert.doesNotMatch(await scene(p).innerText(), /Ein Platz ist frei/i)
      await action(p, 'Tentar lembrar com a pista', 'resposta', c2)
      await action(p, 'Dizer que havia um lugar livre para alguém', 'lembrou', c2)
      assert.match(await scene(p).innerText(), /Ein Platz ist frei/)
      await action(p, 'Ouvir o que a filha de Emil escreveu', 'segredo', c2)
    } else {
      // A1: não lembrar não exige nova tentativa, não tira objeto e revela a mesma história.
      await action(p, 'Não lembro agora. Podemos consultar a anotação?', 'anotacao', c2)
      assert.match(await scene(p).innerText(), /Kein Problem/)
      await action(p, 'Ouvir o que a filha de Emil escreveu', 'segredo', c2)
      if (capture) await snap(p, '04-segredo-a1')
    }
    assert.match(await scene(p).innerText(), /Emil hat auf mich gewartet|hat er auf mich gewartet/)
    await action(p, 'Ficar mais um pouco para tomar chá', 'cha', c2)
    // Natal real na sessão A1. B1 fora de época: o botão de reprise já existente libera a visita.
    if (!keep) {
      assert.equal(await button(p, /^Passar no Weihnachtsmarkt/).isEnabled(), false)
      await button(p, 'Visitar o Mercado de Natal em reprise').click()
    }
    await action(p, /^Passar no Weihnachtsmarkt/, 'mercado', c2)
    await action(p, /^Aceitar a estrela comemorativa do Toni/, 'fim', c2)
    await p.getByText('Capítulo concluído', { exact: true }).waitFor()
    assert.equal((await saved(p, 'rpg/inv')).items['lanterna-estrela'], 1)
    assert.equal((await saved(p, 'rpg/prov'))['lanterna-estrela'].evento, 'weihnachtsmarkt')
    assert.equal((await saved(p, 'rpg/quest-lanterna-2')).evidencias.length, 0)
    assert.equal(await chapter(p, 2).count(), 0)
    await expose(p, 'lanterna-estrela')
    if (capture && !keep) {
      const shelf = p.getByText('das Regal', { exact: true }).locator('../..')
      assert.match(await shelf.innerText(), /Foto im Holzrahmen/)
      assert.match(await shelf.innerText(), /kleine Holzstern/)
      await shelf.evaluate(el => el.scrollIntoView({block:'start'}))
      await snap(p, '05-estante-b1', shelf)
    }
    await p.waitForTimeout(450)
    await p.reload()
    await open(p)
    assert.equal(await chapter(p, 1).count(), 0)
    assert.equal(await chapter(p, 2).count(), 0)
    await button(p, 'Casa').click()
    const item = keep ? 'lanterna-vermelha' : 'lanterna-foto'
    assert.deepEqual((await saved(p, 'rpg/casa/estado')).expostos.regal, [item, 'lanterna-estrela'])
    assert.equal((await saved(p, 'rpg/inv')).items[item], 1)
    console.log('concluído e recarregado:', keep ? 'A1 / original' : 'B1 / foto')
  }

  try {
    const a = await session('A1', '2026-12-05', { width: 390, height: 844 })
    await cap1(a.p, true, true)
    await returnDay(a.p, '2026-12-05')
    await a.p.getByText(/Abre daqui a 2 dias jogados/).waitFor()
    await returnDay(a.p, '2026-12-06')
    await a.p.getByText(/Abre no próximo dia em que você jogar/).waitFor()
    assert.equal(await chapter(a.p, 2).count(), 0)
    await returnDay(a.p, '2026-12-07')
    await cap2(a.p, true, true)
    await a.c.close()

    const b = await session('B1', '2027-03-05', { width: 1000, height: 850 })
    await cap1(b.p, false, false)
    await returnDay(b.p, '2027-04-05') // ausência de um mês não desbloqueia sozinho
    await b.p.getByText(/Abre no próximo dia em que você jogar/).waitFor()
    assert.equal(await chapter(b.p, 2).count(), 0)
    await returnDay(b.p, '2027-04-06')
    await cap2(b.p, false, true)
    await b.c.close()
    console.log('OK — dois capítulos nos dois níveis, duas escolhas, espera, pista, esquecimento, reprise, casa e reload.')
  } finally {
    await browser.close()
  }
}
main().catch(e => { console.error(e); process.exitCode = 1 })
