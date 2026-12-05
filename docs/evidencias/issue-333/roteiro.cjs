// Playtest local da Aventura real (sem fixtures de quest, sem produção e sem alterar a UI).
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || '/usr/lib/node_modules/playwright')
const assert = require('node:assert/strict')
const path = require('node:path')
const url = process.env.RELOGIO_URL || 'http://127.0.0.1:4333/'
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+\/$/.test(url)) throw new Error('Use apenas o Vite local.')
const titulo = 'O relógio que ninguém buscou'
const branchId = 'relogio-esquecido'
const questKey = 'rpg/quest-' + branchId
const read = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem('id:local/' + k) || 'null'), key)

async function abrir(browser, hora, nivel, viewport = { width: 1380, height: 1050 }) {
  const contexto = await browser.newContext({ viewport, deviceScaleFactor: 1, serviceWorkers: 'block',
    isMobile: viewport.width < 500, hasTouch: viewport.width < 500, reducedMotion: 'reduce' })
  // Nenhum dado pessoal: só configurações de idioma e vista. Inventário e runs nascem do jogo.
  await contexto.route('**/*', r => r.request().url().startsWith(url) ? r.continue() : r.abort())
  await contexto.addInitScript(nivel => {
    localStorage.setItem('l-de/game/world-view', '2d')
    const g = JSON.parse(localStorage.getItem('id:local/global') || '{}')
    g.langs ||= {}; g.current = 'de'
    for (const lang of ['de', 'fr']) g.langs[lang] = { ...g.langs[lang], status: 'focus', level: nivel }
    localStorage.setItem('id:local/global', JSON.stringify(g))
  }, nivel)
  const page = await contexto.newPage()
  page.setDefaultTimeout(18000)
  page.on('pageerror', e => { console.error('ERRO DA PÁGINA', e.stack); process.exitCode = 1 })
  await page.clock.setFixedTime(new Date(2026, 11, 5, hora))
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 })
  return { contexto, page }
}
function controles(page, faixa) {
  const b = nome => page.getByRole('button', { name: nome, exact: typeof nome === 'string' })
  const btn = nome => b(nome).click()
  const janela = page.locator('.hud-win-b')
  const snap = async (nome, locator) => {
    if (locator) await locator.evaluate(e => e.scrollIntoView({ block: 'center' }))
    else await janela.evaluate(e => e.scrollTo(0, 0))
    await page.waitForTimeout(300)
    const toast = page.getByText(/^A voz do sistema falhou/)
    if (await toast.count()) await toast.last().waitFor({ state: 'hidden', timeout: 7000 }).catch(() => {})
    await page.screenshot({ path: path.join(__dirname, nome + '.png') })
    console.log('CAPTURA', nome)
  }
  const doc = key => read(page, key)
  const esperarNo = async no => {
    await page.waitForFunction(({ key, no }) => JSON.parse(localStorage.getItem('id:local/' + key) || 'null')?.no === no, { key: questKey, no })
  }
  const abrirDiario = async () => {
    await btn('Aventura')
    await b(titulo).waitFor()
    await btn(titulo)
    await page.getByText(/Objetivo:|Capítulo concluído/, { exact: false }).first().waitFor()
  }
  const desafio = async (rotulo, resposta, { ajuda = faixa === 'A0', foto } = {}) => {
    await btn(rotulo)
    await janela.getByText(new RegExp('· ' + faixa + '$')).waitFor()
    if (ajuda) await btn('Mostrar tradução')
    else if (await b('Ver o texto').isVisible()) await btn('Ver o texto')
    if (foto) await snap(foto)
    await btn(resposta)
    await btn('Continuar')
  }
  const checarFinal = async (destino, foto) => {
    await esperarNo('fim-' + destino)
    const run = await doc(questKey)
    assert.equal(run.terminada, true)
    assert.ok(run.flags.includes(destino === 'familia' ? 're-devolucao-familia' : 're-emprestimo-vitrine'))
    assert.ok(run.flags.includes('re-reencontro'))
    assert.ok(!run.flags.includes(destino === 'familia' ? 're-emprestimo-vitrine' : 're-devolucao-familia'))
    const inv = await doc('rpg/inv')
    assert.equal(inv.items['re-taschenuhr-47'], undefined)
    assert.equal(inv.items['re-lettre-elise'], undefined)
    assert.equal(inv.items['re-canhoto-47'], undefined)
    assert.equal(inv.items['re-fahrkarte'], undefined)
    assert.equal(inv.items['re-registro-47'], 1)
    assert.equal(inv.items['re-photo-quai'], foto ? 1 : undefined)
    assert.equal(new Set(inv.ops).size, inv.ops.length)
    const w = await doc('rpg/bonds')
    assert.equal(w.bonds['frau-sommer'].capitulos['re-encontro'], 'feito')
    for (const npc of ['lucie', 'frau-sommer']) assert.ok(w.bonds[npc].memoria.some(m => m.fato === (destino === 'familia' ? 're-devolucao-familia' : 're-emprestimo-vitrine')))
    const p = await doc('rpg/prov')
    assert.equal(p['re-lettre-elise'].regiao, 'fr-saint-claire')
    assert.equal(p['re-taschenuhr-47'].regiao, 'de-altstadt')
    const evs = run.evidencias
    assert.ok(evs.some(e => e.lingua === 'fr') && evs.some(e => e.lingua === 'de'))
    console.log('FINAL', faixa, destino, JSON.stringify({ no: run.no, flags: run.flags, items: inv.items, evidencias: evs.map(e => [e.edge, e.lingua, e.tipo]) }))
    return { run, inv, w, p }
  }
  return { b, btn, janela, snap, doc, esperarNo, abrirDiario, desafio, checarFinal }
}
;(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-gpu'] })
  try {
    console.log('A1 (falas A0) — 5/12/2026, 22h; porta fechada; empréstimo à vitrine')
    const a = await abrir(browser, 22, 'A1')
    const c = controles(a.page, 'A0')
    await c.abrirDiario()
    assert.equal((await c.doc('rpg/inv'))?.items?.['re-taschenuhr-47'], undefined)
    await c.snap('01-chegada-a0')
    await c.desafio('Escutar o anúncio de chegada', 'Descer e não esquecer a bagagem', { foto: '02-anuncio-a0' })
    await c.desafio('Pegar e ler o canhoto no banco', 'Na oficina Sommer')
    await c.esperarNo('oficina')
    await c.desafio(/^Perguntar sobre o relógio nº 47/, 'O relógio, para reencontrar Élise; Brandt tem o livro', { foto: '03-sommer-a0' })
    await c.esperarNo('porta')
    assert.equal(await c.b(/^Entrar na sala · Münstermarkt/).isDisabled(), true)
    assert.equal(await c.b(/^Entrar na sala · Weihnachtsmarkt/).isDisabled(), true)
    assert.equal(await c.b('Ler a cópia na caixa externa (nº 47)').isEnabled(), true)
    await c.snap('04-porta-fechada')
    await c.desafio('Ler a inscrição sob a tampa', 'Mais um minuto')
    await c.desafio('Ler a cópia na caixa externa (nº 47)', 'Saint-Claire, na França')
    await c.esperarNo('trem')
    await c.desafio('Ler o painel e embarcar', 'Plataforma 2, para Saint-Claire', { foto: '05-ida-a0' })
    await c.esperarNo('archives')
    await c.desafio(/^Perguntar a Nadia por Élise/, 'Lucie, neta de Élise, na padaria')
    await c.desafio(/^Pedir licença para ler a carta/, /^Merci\. Je peux lire la lettre/, { foto: '06-pedir-licenca-fr-a0' })
    await c.desafio('Ler a carta de Élise', 'Que o relógio tenha vida novamente, com Lucie ou na oficina', { foto: '07-carta-a0' })
    await c.b(/^« Elle reste ici/).waitFor()
    assert.equal(await c.b(/^« Elle reste ici/).isEnabled(), true)
    assert.equal(await c.b(/^« On la prête/).isEnabled(), true)
    await c.snap('08-escolha-final-a0')
    await c.btn(/^« On la prête/)
    await c.desafio('Ouvir a partida e voltar a Freiburg', 'De volta a Freiburg')
    await c.desafio(/^Entregar carta e relógio/, 'O relógio fica à vista na vitrine, funcionando')
    const first = await c.checarFinal('vitrine', false)
    await c.snap('09-final-vitrine')
    await c.btn(/^Pessoas/)
    await c.janela.getByText('Quem lembra de você').waitFor()
    await c.snap('10-memoria-vitrine', c.janela.getByText(/Élises Uhr im Schaufenster/).first())
    // Recarrega o documento, não a fixture da quest, para ver a mesma consequência.
    await a.page.reload({ waitUntil: 'domcontentloaded' })
    await c.abrirDiario()
    assert.deepEqual(await c.doc(questKey), first.run)
    assert.deepEqual(await c.doc('rpg/inv'), first.inv)
    await c.btn(/^Pessoas/)
    await c.janela.getByText('Quem lembra de você').waitFor()
    await c.janela.getByText(/Élises Uhr im Schaufenster/).first().waitFor()
    console.log('RELOAD A0: fim, posse e saudação preservados.')
    await a.contexto.close()

    console.log('B1 — 5/12/2026, 11h; porta aberta; exploração e volta à família')
    const z = await abrir(browser, 11, 'B1')
    const t = controles(z.page, 'B1')
    await t.abrirDiario()
    await t.desafio('Pegar e ler o canhoto no banco', 'Na oficina Sommer')
    await t.desafio(/^Perguntar sobre o relógio nº 47/, 'O relógio, para reencontrar Élise; Brandt tem o livro')
    await t.esperarNo('porta')
    assert.equal(await t.b(/^Entrar na sala · Münstermarkt/).isEnabled(), true)
    assert.equal(await t.b(/^Entrar na sala · Weihnachtsmarkt/).isEnabled(), true)
    await t.snap('11-porta-aberta-b1')
    await t.btn(/^Entrar na sala · Weihnachtsmarkt/)
    await t.esperarNo('leseraum')
    await t.snap('11b-sala-de-leitura-b1')
    await t.desafio('Ler o registro nº 47', 'Saint-Claire, na França')
    await t.desafio('Ler o painel e embarcar', 'Plataforma 2, para Saint-Claire')
    await t.btn('Visitar a biblioteca e o álbum')
    await t.desafio(/^Virar a foto/, 'Escolheram ficar mais um pouco juntas', { foto: '12-segredo-b1' })
    await t.desafio(/^Perguntar a Nadia por Élise/, 'Lucie, neta de Élise, na padaria')
    await t.desafio(/^Pedir licença para ler a carta/, /^Merci\. Puis-je la lire ici/)
    await t.desafio('Ler a carta de Élise', 'Que o relógio tenha vida novamente, com Lucie ou na oficina', { foto: '13-carta-b1' })
    await t.snap('14-escolha-final-b1')
    await t.btn(/^« Elle reste ici/)
    await t.desafio('Ouvir a partida e voltar a Freiburg', 'De volta a Freiburg')
    await t.desafio(/^Entregar a carta de Élise/, 'Colocar uma foto de Hanna na vitrine', { foto: '15-reencontro-familia' })
    const second = await t.checarFinal('familia', true)
    await t.snap('16-final-familia')
    await t.btn(/^Pessoas/)
    await t.janela.getByText('Quem lembra de você').waitFor()
    await t.snap('17-memoria-familia', t.janela.getByText(/Hannas Bild/).first())
    // Dois dias de jogo; não espera relógio real nem abrevia a coda por fixture.
    for (const dia of [6, 7]) {
      await z.page.clock.setFixedTime(new Date(2026, 11, dia, 11))
      await z.page.reload({ waitUntil: 'domcontentloaded' })
      await t.abrirDiario()
      assert.deepEqual(await t.doc(questKey), second.run)
      await t.btn(/^Pessoas/)
      await t.janela.getByText('Quem lembra de você').waitFor()
      await z.page.waitForTimeout(450)
      const convite = t.janela.getByText('Uma xícara do outro lado.', { exact: true })
      console.log('DIA', dia, 'BOND', JSON.stringify((await t.doc('rpg/bonds'))?.bonds?.['frau-sommer']), 'DIA JOGADO', (await t.doc('rpg/bonds'))?.dia)
      if (dia === 6) assert.equal(await convite.count(), 0)
      else {
        await convite.waitFor()
        await t.snap('18-postal-convite', convite)
        await t.janela.locator('.card').filter({ hasText: 'Uma xícara do outro lado.' }).getByRole('button', { name: 'Aceitar', exact: true }).click()
        await t.desafio('Ler e guardar o postal de Lucie', 'Voltar para pão e café', { foto: '19-postal-b1' })
        await z.page.waitForFunction(() => JSON.parse(localStorage.getItem('id:local/rpg/quest-relogio-esquecido-postal') || 'null')?.terminada)
        const inv = await t.doc('rpg/inv')
        assert.equal(inv.items['re-carte-postale'], 1)
        const p = await t.doc('rpg/prov')
        assert.equal(p['re-carte-postale'].quest, 'relogio-esquecido-postal')
        console.log('CODA: postal recebido após dois dias jogados, procedência correta.')
        await t.snap('20-postal-final')
      }
    }
    await z.contexto.close()
    console.log('OK: duas rotas completas, dois desfechos, persistência e coda no Diário real.')
  } finally { await browser.close() }
})().catch(e => { console.error(e); process.exitCode = 1 })
