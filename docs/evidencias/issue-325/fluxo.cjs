// Teste de navegador local, sem conexão com produção e sem dados pessoais.
let playwright
try { playwright = require('playwright') } catch { playwright = require('/usr/lib/node_modules/playwright') }
const { chromium } = playwright
const assert = require('node:assert/strict')
const path = require('node:path')
const root = __dirname
const url = process.env.APP_URL || 'http://127.0.0.1:41735'
const origin = new URL(url).origin
assert(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname), 'Use apenas um servidor local.')
const now = new Date('2026-12-05T10:30:00.000Z').getTime()
const DAY = 86400000
const card = (id, word, pt, extra = {}) => ({
  id, lemma: word, word, front: `Ich kenne **${word}**.`, pt, domain: 'cotidiano', source: 'leitura',
  created: now - 10 * DAY, state: 'review', last: now - 5 * DAY, due: now - DAY, S: 5, D: 4, reps: 3, v: 6, ...extra,
})
async function main() {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  async function context(caseName, cards = [card('pao','das Brot','pão'), card('fora','Quantenverschränkung','emaranhamento quântico')], extra = {}) {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, timezoneId: 'Europe/Berlin', locale: 'pt-BR', colorScheme: 'light', reducedMotion: 'reduce' })
    await c.route('**/*', r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort())
    await c.addInitScript(({ cards, extra }) => {
      if (localStorage.getItem('issue325:seed')) return
      const lang = extra.lang || 'de'
      localStorage.setItem('issue325:seed', '1')
      localStorage.setItem('id:local/global', JSON.stringify({ current: lang, minutes: 60, langs: { de: { status: lang === 'de' ? 'focus' : 'later', level: extra.level || 'A1' }, en: {status:'later',level:'B2'}, fr: {status: lang === 'fr' ? 'focus' : 'later',level:'A1'} } }))
      localStorage.setItem(`l-${lang}/game/world-view`, '2d')
      for (const card of cards) localStorage.setItem(`id:local/l-${lang}/cards/${card.id}`, JSON.stringify(card))
      if (extra.prov) localStorage.setItem('id:local/rpg/prov', JSON.stringify(extra.prov))
      if (extra.inv) localStorage.setItem('id:local/rpg/inv', JSON.stringify(extra.inv))
    }, { cards, extra })
    const page = await c.newPage()
    await page.clock.setFixedTime(new Date(now))
    page.on('pageerror', e => console.log(caseName, 'PAGEERROR', e.message))
    await page.goto(url + '/#jogar')
    await pessoas(page)
    return { page, c }
  }
  async function pessoas(p) {
    await p.getByRole('button', {name:'Aventura', exact:true}).click({timeout:30000})
    await p.getByRole('button', {name:/^Pessoas/}).click()
    await p.getByRole('heading',{name:'Encontros de hoje'}).or(p.getByRole('article', {name:'Pedido de revisão por NPC'})).waitFor()
    await p.getByText('Consultando os pedidos…').waitFor({state:'hidden'})
  }
  async function pedido(p, npc='Frau Hug') {
    await p.getByText(npc + ' tem um pedido para você', {exact:true}).waitFor()
    const section = p.getByText(npc + ' tem um pedido para você', {exact:true}).locator('../../..')
    await section.getByRole('button',{name:'Ouvir o pedido'}).click()
    await p.getByText('Sua resposta em alemão', {exact:true}).waitFor()
    assert(!/\bBrot\b/i.test(await p.getByRole('article', {name:'Pedido de revisão por NPC'}).innerText()))
    // The app tries host/server/system TTS; no actual voice on container.
    await p.waitForTimeout(500)
    await p.getByText(/A voz do sistema falhou/).waitFor({state:'hidden',timeout:8000})
  }
  async function snap(p, file) { await p.waitForTimeout(150); await p.screenshot({path:path.join(root,file+'.png'), animations:'disabled'}); console.log('capture',file) }
  async function stored(p, id='pao', lang='de') { return await p.evaluate(({id,lang})=>JSON.parse(localStorage.getItem(`id:local/l-${lang}/cards/${id}`)),{id,lang}) }
  async function events(p, lang='de') {
    return await p.evaluate(lang => {
      const q = JSON.parse(localStorage.getItem('id:evq:local') || '[]')
      const chunks = Object.keys(localStorage).filter(k => k.startsWith('id:local/l-'+lang+'/events/')).flatMap(k => JSON.parse(localStorage.getItem(k)).events)
      return [...new Map([...q, ...chunks].filter(e => e.lang === lang).map(e=>[e.id,e])).values()]
    },lang)
  }
  async function send(p, word, feedback) {
    await p.getByLabel('Sua resposta em alemão').fill(word)
    await p.getByRole('button',{name:'Entregar resposta'}).click()
    try { await p.getByText(feedback,{exact:true}).waitFor({timeout:12000}) } catch (error) {
      console.log('feedback não apareceu:', await p.locator('body').innerText()); throw error
    }
  }
  if (process.argv[2] !== 'item') {
    // A mesma aba real, não um mock da interface.
    const a = await context('acerto')
    await a.page.getByText('Frau Hug tem um pedido para você',{exact:true}).waitFor()
    await snap(a.page,'01-convite')
    await pedido(a.page)
    await snap(a.page,'02-cena')
    await send(a.page,'Brot','Você lembrou!')
    await snap(a.page,'03-acerto')
    const rated = await stored(a.page)
    assert(rated.due > now && rated.reps === 4)
    assert.equal((await events(a.page)).filter(e=>e.kind === 'review').length,1)
    await a.page.reload()
    await pessoas(a.page)
    await a.page.getByText('Você lembrou!',{exact:true}).waitFor()
    assert.deepEqual(await stored(a.page),rated)
    assert.equal((await events(a.page)).filter(e=>e.kind === 'review').length,1)
    await a.page.getByRole('button',{name:'Voltar às Pessoas'}).click()
    await a.page.getByText('1 na revisão direta',{exact:true}).waitFor()
    await snap(a.page,'06-revisao-direta')
    await a.page.getByRole('button',{name:/Revisar direto/}).click()
    await a.page.waitForURL('**/#cards')
    await a.page.waitForTimeout(700)
    await snap(a.page,'07-cards')
    console.log('success due',new Date(rated.due).toISOString(),'reviews',(await events(a.page)).filter(e=>e.kind === 'review').length)
    await a.c.close()
    const b = await context('erro')
    await pedido(b.page)
    await send(b.page,'Kuchen','Vamos corrigir')
    await snap(b.page,'04-erro')
    assert.equal((await events(b.page)).find(e=>e.kind==='review').grade,1)
    assert.equal((await stored(b.page)).state,'relearning')
    await b.c.close()
    const h = await context('pista')
    await pedido(h.page)
    await h.page.getByRole('button',{name:'Pista de contexto (1/3)'}).click()
    await h.page.getByText('1/3 · Pista de contexto:',{exact:true}).waitFor()
    await snap(h.page,'05-pista')
    await h.page.reload()
    await pessoas(h.page)
    await h.page.getByText('1/3 · Pista de contexto:',{exact:true}).waitFor()
    await send(h.page,'Brot','Termo correto, com apoio')
    await snap(h.page,'08-dificil')
    assert.equal((await events(h.page)).find(e=>e.kind==='review').grade,2)
    assert.equal((await events(h.page)).find(e=>e.kind==='review').hints,1)
    await h.c.close()
    const p = await context('passivo')
    const before = await stored(p.page)
    await pedido(p.page)
    await p.page.getByRole('button',{name:'Pista de contexto (1/3)'}).click()
    await p.page.getByRole('button',{name:'Primeira letra (2/3)'}).click()
    await p.page.getByRole('button',{name:'Mostrar resposta (3/3)'}).click()
    await p.page.getByText('3/3 · Mostrar resposta:',{exact:true}).waitFor()
    await snap(p.page,'09-revelada')
    await p.page.getByRole('button',{name:'Agora não'}).click()
    await p.page.getByText('2 na revisão direta',{exact:true}).waitFor()
    assert.deepEqual(await stored(p.page),before)
    assert.equal((await events(p.page)).filter(e=>e.kind==='review').length,0)
    assert.equal((await events(p.page)).filter(e=>e.kind==='encounter').length,2)
    await p.c.close()
  }
  const t = await context('procedencia',[card('tasse','die Tasse','caneca',{domain:'rpg',source:'rpg:item:tasse'})], {
    prov: { tasse: { quando:'2026-12-01', lugar:'Rathausplatz',regiao:'de-altstadt',quest:'feira-relogio',titulo:'O relógio cuco',evento:'weihnachtsmarkt',com:'toni-wehrle' } },
    inv: { items:{tasse:1},ops:['punsch'] }
  })
  await pedido(t.page,'Toni Wehrle')
  assert(!/\bTasse\b/i.test(await t.page.getByRole('article',{name:'Pedido de revisão por NPC'}).innerText()))
  await snap(t.page,'10-procedencia')
  await send(t.page,'Tasse','Você lembrou!')
  assert.equal((await events(t.page)).find(e=>e.kind==='review').meta.itemEvocado,'tasse')
  await t.c.close()
  if (process.argv[2] !== 'item') {
    const b1 = await context('B1', [card('pao','das Brot','pão')], { level: 'B1' })
    await pedido(b1.page)
    assert((await b1.page.getByRole('article', {name:'Pedido de revisão por NPC'}).innerText()).includes('B1'))
    assert(!(await b1.page.getByRole('article', {name:'Pedido de revisão por NPC'}).innerText()).includes('Uma cliente acabou'))
    await snap(b1.page,'11-cena-b1')
    await b1.c.close()
  }
  console.log('OK: fluxo acerto, erro, pista e reload, revisão direta, saída passiva, procedência')
  await browser.close()
}
main().catch(e=>{console.error(e);process.exit(1)})
