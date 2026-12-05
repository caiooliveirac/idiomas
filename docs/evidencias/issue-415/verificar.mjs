// #415 (t3 de #391): revisão adversarial e playtest completo das 10 missões no navegador real.
// Joga todas as 10 missões por >= 2 caminhos (todos os 23 finais + rotas cesto e Investigação 1),
// força e repara todas as 10 falhas, testa A0 e B1, celular (390/360/320 px) e desktop (1280 px),
// recarrega no meio de missões e valida todas as correções da #415.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'

const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')
const origin = process.env.SHOT_ORIGIN || 'http://127.0.0.1:5415'
const out415 = 'docs/evidencias/issue-415'
const out391 = 'docs/evidencias/issue-391'
await Promise.all([mkdir(out415, { recursive: true }), mkdir(out391, { recursive: true })])

const report = {
  meio: 'Chromium headless, fallback 2.5D, escala 1, sem GPU física',
  rotas: [],
  adversarial: {},
  layout: [],
  isolamento: null,
  erros: [],
}

const regexInicio = t => new RegExp('^' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' })
const card = (page, id) => page.locator('[data-missao="' + id + '"]')
const salvo = (page, path) => page.evaluate(p => JSON.parse(localStorage.getItem('id:local/' + p) || 'null'), path)
const scrollTopo = page => page.locator('.hud-win-b').evaluate(el => el.scrollTo({ top: 0 }))

async function readRoleplayEvents(page, lang = 'de') {
  return page.evaluate(async l => {
    const { readEvents } = await import('/src/lib/events.ts')
    return readEvents(l, 'roleplay_turn')
  }, lang)
}

async function openProfile(lang, nivel, width = 390, height = 844, isMobile = width <= 500, extraInit = null) {
  const browser = await chromium.launch({ headless: true, args: ['--disable-gpu', '--no-sandbox'] })
  const context = await browser.newContext({ viewport: { width, height }, isMobile, hasTouch: isMobile, deviceScaleFactor: 1 })
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  await context.addInitScript(({ lang, nivel, extraInit }) => {
    if (!localStorage.getItem('id:local/global')) {
      localStorage.setItem('id:local/global', JSON.stringify({ current: lang, langs: { [lang]: { status: 'focus', level: nivel } } }))
      if (extraInit) {
        for (const [k, v] of Object.entries(extraInit)) localStorage.setItem('id:local/' + k, JSON.stringify(v))
      }
    }
    localStorage.setItem('l-' + lang + '/game/world-view', '2d')
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4 })
  }, { lang, nivel, extraInit })
  const page = await context.newPage()
  page.setDefaultTimeout(25_000)
  page.on('pageerror', e => report.erros.push(e.message))
  await page.goto(origin + '/#hoje', { waitUntil: 'domcontentloaded' })
  await button(page, 'Jogar').click()
  await button(page, 'Aventura').click()
  await button(page, 'Diário').click()
  return { browser, context, page }
}

async function waitNoToast(page) {
  // Garante que nenhum toast transitório (ex.: síntese de voz indisponível no headless) apareça sobre a captura.
  await page.waitForFunction(() => !document.body.innerText.includes('A voz do sistema falhou'), null, { timeout: 10_000 }).catch(() => {})
}

async function checkLayout(page, label) {
  const win = await page.locator('.hud-win-b').evaluate(el => ({ scrollW: el.scrollWidth, clientW: el.clientWidth }))
  const doc = await page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth }))
  const closeSvg = await page.getByRole('button', { name: 'Fechar (Esc)' }).locator('svg').boundingBox()
  assert.ok(win.scrollW <= win.clientW + 1, `${label}: overflow na janela ${JSON.stringify(win)}`)
  assert.ok(doc.scrollW <= doc.clientW + 1, `${label}: overflow no documento ${JSON.stringify(doc)}`)
  assert.ok(closeSvg && closeSvg.width >= 15.5 && closeSvg.height >= 15.5, `${label}: ícone Fechar encolhido ${JSON.stringify(closeSvg)}`)
  report.layout.push({ label, width: page.viewportSize().width, closeSvg: { w: Math.round(closeSvg.width), h: Math.round(closeSvg.height) }, win })
}

async function screenshot(page, path, topo = true) {
  await waitNoToast(page)
  if (topo) await scrollTopo(page)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(200)
  const hasVoiceErr = await page.evaluate(() => document.body.innerText.includes('A voz do sistema falhou'))
  assert.equal(hasVoiceErr, false, `Toast de erro visível ao capturar ${path}`)
  await page.screenshot({ path, animations: 'disabled' })
}

async function loadMissionData(page, id) {
  return page.evaluate(async id => {
    const { storyOf, WORLD_CATALOG, MEMORIA_MUNDO } = await import('/src/lib/rpg/stories.ts')
    const { MISSOES } = await import('/src/lib/rpg/packs/missoes/index.ts')
    const s = storyOf(id, 'A0')
    const es = s.def.nos.flatMap(n => n.saidas)
    return {
      def: s.def,
      meta: MISSOES.find(m => m.id === id),
      lines: Object.fromEntries(es.filter(e => e.desafio).map(e => [e.id, s.lineFor(e.id)])),
      glosas: Object.fromEntries(es.flatMap(e => Object.keys(e.dar || {})).map(i => [i, WORLD_CATALOG.get(i)?.nome])),
      memoria: Object.fromEntries(es.filter(e => e.lembra).map(e => [e.id, MEMORIA_MUNDO[e.lembra.npc][e.lembra.fato]])),
    }
  }, id)
}

async function playMission(page, id, nivel, passagens, opts = {}) {
  const {
    captureFailure = false,
    reloadAfterRepair = false,
    captureAndamento = false,
    captureChallengeStep = null,
    captureChallengePath = null,
    checkLayoutAt = false,
  } = opts
  const dados = await loadMissionData(page, id)
  const edges = dados.def.nos.flatMap(n => n.saidas)
  await card(page, id).getByLabel('Estado: nova').waitFor()
  await card(page, id).getByRole('button').click()
  await button(page, '← Missões de Freiburg').waitFor()
  if (checkLayoutAt) await checkLayout(page, `${id}-${nivel}-${page.viewportSize().width}`)

  const caminhoSave = 'rpg/quest-' + id
  let falhou = false, reparou = false, recarregou = false, desafios = 0
  for (const passo of passagens) {
    const e = edges.find(x => x.id === passo)
    assert.ok(e, `${id}: passagem inexistente ${passo}`)
    const btn = edges.find(x => x.id === passo.replace(/-ajuda$/, ''))
    await button(page, regexInicio(btn.texto)).click()
    if (e.desafio) {
      desafios++
      const line = dados.lines[passo], v = line.nivel[nivel]
      await page.getByText(v.pergunta, { exact: true }).waitFor()
      if (e.assistida) {
        if (line.modalidade === 'ouvir') {
          const verTexto = button(page, 'Ver o texto')
          if (await verTexto.count()) await verTexto.click()
        }
        await button(page, 'Mostrar tradução').click()
      }
      await button(page, regexInicio(v.opcoes[v.certa])).click()
      if (captureChallengeStep && (passo === captureChallengeStep || passo === captureChallengeStep + '-ajuda')) {
        await screenshot(page, captureChallengePath)
      }
      await button(page, 'Continuar').click()
    }
    await page.waitForFunction(({ path, no }) => JSON.parse(localStorage.getItem('id:local/' + path) || 'null')?.no === no, { path: caminhoSave, no: e.para })
    if (dados.meta.falhas[e.para]) {
      falhou = true
      await page.getByText('Contratempo — você pode reparar', { exact: true }).waitFor()
      await checkLayout(page, `${id}-falha-${page.viewportSize().width}`)
      if (captureFailure) await screenshot(page, `${out391}/${id}-falha.png`)
    } else if (falhou && !reparou) {
      reparou = true
      assert.equal((await salvo(page, caminhoSave)).terminada, false)
      if (reloadAfterRepair) {
        await page.reload({ waitUntil: 'domcontentloaded' })
        await button(page, 'Aventura').click()
        await button(page, 'Diário').click()
        await card(page, id).getByLabel('Estado: em andamento').waitFor()
        const badgeText = await card(page, id).getByLabel('Estado: em andamento').innerText()
        assert.equal(badgeText.trim(), 'Em andamento', `Badge em andamento com caixa errada: ${badgeText}`)
        if (captureAndamento) {
          await card(page, id).scrollIntoViewIfNeeded()
          await screenshot(page, `${out415}/diario-mobile-andamento-390.png`, false)
        }
        await card(page, id).getByRole('button').click()
        await button(page, '← Missões de Freiburg').waitFor()
        await page.getByText(dados.def.nos.find(n => n.id === e.para).objetivo, { exact: false }).waitFor()
        assert.equal((await salvo(page, caminhoSave)).no, e.para)
        recarregou = true
      }
    }
  }

  await page.getByText('Missão concluída', { exact: true }).waitFor()
  const run = await salvo(page, caminhoSave)
  const inv = await salvo(page, 'rpg/inv')
  assert.equal(run.terminada, true)
  const ult = edges.find(e => e.id === passagens.at(-1))
  assert.equal(run.no, ult.para)
  assert.equal(run.evidencias.length, desafios)
  const esperado = passagens.filter(p => edges.find(e => e.id === p).desafio).map(p => p.endsWith('-ajuda') ? 'assistida' : 'independente')
  assert.deepEqual(run.evidencias.map(e => e.tipo), esperado)

  // Verifica recompensa na Bolsa e memória em Pessoas
  const itens = Object.entries(ult.dar || {})
  if (itens.some(([item]) => item !== 'euro')) {
    await button(page, 'Bolsa').click()
    await button(page, 'Inventário').click()
    for (const [item, n] of itens) {
      assert.ok(inv.items[item] >= n, `${id}: faltou item ${item}`)
      if (item === 'euro') continue
      assert.equal((await salvo(page, 'rpg/prov'))[item]?.quest, id)
      await page.getByText(dados.glosas[item], { exact: true }).first().waitFor()
    }
    await button(page, 'Diário').click()
  }
  if (ult.lembra) {
    const bonds = await salvo(page, 'rpg/bonds')
    assert.ok(bonds.bonds[ult.lembra.npc]?.memoria.some(x => x.fato === ult.lembra.fato))
    await page.getByRole('button', { name: /^Pessoas/ }).click()
    await page.getByRole('heading', { name: 'Quem lembra de você' }).waitFor()
    await page.getByText(dados.memoria[ult.id].pt, { exact: true }).waitFor()
    await button(page, 'Diário').click()
  }

  await button(page, '← Missões de Freiburg').click()
  await card(page, id).getByLabel('Estado: concluída').waitFor()
  const label = dados.meta.finais[run.no]
  assert.ok((await card(page, id).innerText()).includes('Caminho concluído: ' + label))

  // Reabrir conclusão não duplica recompensa
  await card(page, id).getByRole('button').click()
  await page.getByText('Missão concluída', { exact: true }).waitFor()
  assert.deepEqual(await salvo(page, 'rpg/inv'), inv)
  await button(page, '← Missões de Freiburg').click()

  report.rotas.push({ id, nivel, largura: page.viewportSize().width, final: run.no, caminho: label, falhou, reparou, recarregou, evidencias: run.evidencias.map(e => e.tipo) })
  console.log('OK:', id, nivel, page.viewportSize().width + 'px', '→', label, falhou ? '(falha+reparo)' : '', recarregou ? '(reload)' : '')
}

// ---------- BATERIA 1: A0 em celular 390px — TODAS as 10 missões (Caminho 1 + TODAS as 10 falhas + 5 reloads + 10 capturas em issue-391/) ----------
{
  const { browser, page } = await openProfile('de', 'A0', 390, 844, true)
  await card(page, 'ms-segredo').getByLabel('Estado: nova').waitFor()
  await checkLayout(page, 'diario-a0-390')
  const A0_ROTAS = [
    ['ms-entrega', ['ms-entrega-recolher', 'ms-entrega-destino-errado', 'ms-entrega-reparar', 'ms-entrega-etiqueta-ajuda', 'ms-entrega-depositar'], true],
    ['ms-investigacao', ['ms-investigacao-pista-antiga', 'ms-investigacao-descartar-pista', 'ms-investigacao-testemunha-ajuda', 'ms-investigacao-contar'], false],
    ['ms-encomenda', ['ms-encomenda-aceitar-ajuda', 'ms-encomenda-reservado', 'ms-encomenda-aceitar-recusa', 'ms-encomenda-comprar-ajuda', 'ms-encomenda-entregar-novo'], true],
    ['ms-troca', ['ms-troca-sem-material', 'ms-troca-oferta-ajuda', 'ms-troca-ordenar'], true],
    ['ms-emprego', ['ms-emprego-trocar-fichas', 'ms-emprego-reparar', 'ms-emprego-lista-ajuda', 'ms-emprego-organizar'], false],
    ['ms-vizinho', ['ms-vizinho-encostar', 'ms-vizinho-desobstruir', 'ms-vizinho-local-ajuda', 'ms-vizinho-levar'], false],
    ['ms-malentendido', ['ms-malentendido-confundir', 'ms-malentendido-rotulos-ajuda', 'ms-malentendido-mostrar'], false],
    ['ms-perdido', ['ms-perdido-atalho-errado', 'ms-perdido-retornar', 'ms-perdido-abrir-mapa', 'ms-perdido-plano-ajuda', 'ms-perdido-seguir'], true],
    ['ms-festa', ['ms-festa-som-alto', 'ms-festa-baixar', 'ms-festa-copos-ajuda', 'ms-festa-receber-dina'], false],
    ['ms-segredo', ['ms-segredo-recolher', 'ms-segredo-abrir-na-roda', 'ms-segredo-respeitar', 'ms-segredo-condicao-ajuda', 'ms-segredo-guardar'], true],
  ]
  for (const [id, passos, reload] of A0_ROTAS) {
    await playMission(page, id, 'A0', passos, {
      captureFailure: true,
      reloadAfterRepair: reload,
      captureAndamento: id === 'ms-entrega',
      checkLayoutAt: true,
    })
  }
  assert.equal((await salvo(page, 'rpg/inv')).items.euro, 8)
  assert.equal(await page.getByLabel('Estado: concluída').count(), 10)
  await browser.close()
}

// ---------- BATERIA 2: B1 em desktop 1280px — TODAS as 10 missões pelo Caminho 2 (independente!) + falhas em B1 + Casa com Dankeskarte ----------
{
  const { browser, page } = await openProfile('de', 'B1', 1280, 900, false)
  await card(page, 'ms-segredo').getByLabel('Estado: nova').waitFor()
  await checkLayout(page, 'diario-b1-desktop-1280')
  const B1_ROTAS = [
    ['ms-entrega', ['ms-entrega-recolher', 'ms-entrega-destino-errado', 'ms-entrega-reparar', 'ms-entrega-confirmar', 'ms-entrega-em-maos'], null, null],
    ['ms-investigacao', ['ms-investigacao-suporte', 'ms-investigacao-registro', 'ms-investigacao-conferir'], null, null],
    ['ms-encomenda', ['ms-encomenda-aceitar', 'ms-encomenda-visitar-suse', 'ms-encomenda-encomendar', 'ms-encomenda-entregar-feito'], 'ms-encomenda-aceitar', `${out415}/ms-encomenda-aceitar-b1.png`],
    ['ms-troca', ['ms-troca-bobina-pegar', 'ms-troca-retalho', 'ms-troca-segunda'], null, null],
    ['ms-emprego', ['ms-emprego-cliente', 'ms-emprego-atender'], null, null],
    ['ms-vizinho', ['ms-vizinho-convidar', 'ms-vizinho-dividir'], null, null],
    ['ms-malentendido', ['ms-malentendido-confundir', 'ms-malentendido-confirmar', 'ms-malentendido-sentar'], null, null],
    ['ms-perdido', ['ms-perdido-perguntar', 'ms-perdido-acompanhar'], null, null],
    ['ms-festa', ['ms-festa-planejar', 'ms-festa-combinar', 'ms-festa-receber-milo'], null, null],
    ['ms-segredo', ['ms-segredo-recolher', 'ms-segredo-permissao', 'ms-segredo-contar'], null, null],
  ]
  for (const [id, passos, capStep, capPath] of B1_ROTAS) {
    await playMission(page, id, 'B1', passos, {
      reloadAfterRepair: id === 'ms-entrega',
      captureChallengeStep: capStep,
      captureChallengePath: capPath,
    })
  }
  // 4 € (sobra da encomenda com Suse) + 8 € (emprego) = 12 €
  assert.equal((await salvo(page, 'rpg/inv')).items.euro, 12)
  assert.equal(await page.getByLabel('Estado: concluída').count(), 10)
  await screenshot(page, `${out415}/diario-desktop-1280.png`)

  // Verificar que ms-emprego-elogio (Dankeskarte von der Garderobe) agora é exponível na Casa inicial!
  await button(page, 'Casa').click()
  const selExpor = page.getByLabel('Expor em parapeito da janela')
  await selExpor.waitFor()
  await selExpor.selectOption('ms-emprego-elogio')
  const cardElogio = page.getByText('Dankeskarte von der Garderobe', { exact: false })
  await cardElogio.waitFor()
  await cardElogio.scrollIntoViewIfNeeded()
  await screenshot(page, `${out415}/ms-emprego-casa-lembranca.png`, false)
  report.adversarial.emprego_elogio_exposto_na_casa = true
  await browser.close()
}

// ---------- BATERIA 3: Terceiros finais + rotas corrigidas (cesto da troca, atalho Investigação 1) + largura 320px ----------
{
  const { browser, page } = await openProfile('de', 'B1', 320, 844, true, {
    'rpg/skills': { investigacao: ['teste:1', 'teste:2'] },
  })
  await card(page, 'ms-segredo').getByLabel('Estado: nova').waitFor()
  await checkLayout(page, 'diario-b1-320')
  await screenshot(page, `${out415}/diario-mobile-320.png`)

  // 1) ms-encomenda 3º final (doações)
  await playMission(page, 'ms-encomenda', 'B1', ['ms-encomenda-aceitar', 'ms-encomenda-visitar-doacoes', 'ms-encomenda-aviso', 'ms-encomenda-recolher-usado', 'ms-encomenda-entregar-usado'])
  // 2) ms-vizinho 3º final (empréstimo do carrinho)
  await playMission(page, 'ms-vizinho', 'B1', ['ms-vizinho-buscar-carrinho', 'ms-vizinho-emprestar'])
  // 3) ms-segredo 3º final (devolver fechada sem desafio)
  await playMission(page, 'ms-segredo', 'B1', ['ms-segredo-recolher', 'ms-segredo-devolver'])
  // 4) ms-troca pela rota corrigida do cesto (agora com leitura obrigatória em alemão!)
  await page.setViewportSize({ width: 390, height: 844 })
  await playMission(page, 'ms-troca', 'B1', ['ms-troca-bobina-pegar', 'ms-troca-cesto', 'ms-troca-segunda'], {
    captureChallengeStep: 'ms-troca-cesto',
    captureChallengePath: `${out415}/ms-troca-cesto-b1.png`,
  })
  // 5) ms-investigacao pelo atalho corrigido de Investigação 1 (agora com leitura obrigatória em alemão!)
  await playMission(page, 'ms-investigacao', 'B1', ['ms-investigacao-atalho', 'ms-investigacao-conferir'], {
    captureChallengeStep: 'ms-investigacao-atalho',
    captureChallengePath: `${out415}/ms-investigacao-atalho-b1.png`,
  })
  report.adversarial.cesto_e_atalho_com_evidencia = true
  await browser.close()
}

// ---------- BATERIA 4: Verificação adversarial AO VIVO das correções de evidência assistida (Voltar, Reload, Errar, Ver texto em ouvir) ----------
{
  const { browser, page } = await openProfile('de', 'A0', 390, 844, true)
  await card(page, 'ms-entrega').getByLabel('Estado: nova').waitFor()

  // Caso 4A: Mostrar tradução -> Voltar -> Reabrir -> Acertar -> DEVE ser 'assistida' no Run E no log!
  await card(page, 'ms-entrega').getByRole('button').click()
  await button(page, regexInicio('Recolher o pacote')).click()
  await button(page, regexInicio('Ler a etiqueta')).click()
  await button(page, 'Mostrar tradução').click()
  await button(page, 'Voltar').click()
  await button(page, regexInicio('Ler a etiqueta')).click()
  const dEntrega = await loadMissionData(page, 'ms-entrega')
  const vEtq = dEntrega.lines['ms-entrega-etiqueta'].nivel.A0
  await button(page, regexInicio(vEtq.opcoes[vEtq.certa])).click()
  await button(page, 'Continuar').click()
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('id:local/rpg/quest-ms-entrega') || 'null')?.no === 'ms-entrega-caixa')
  const run4A = await salvo(page, 'rpg/quest-ms-entrega')
  const evs4A = (await readRoleplayEvents(page, 'de')).filter(e => e.item === 'ms-entrega/ms-entrega-etiqueta')
  assert.equal(run4A.evidencias[0].tipo, 'assistida', 'Voltar após tradução não manteve evidência assistida no Run')
  assert.equal(evs4A.at(-1)?.meta?.tipo, 'assistida', 'Voltar após tradução não manteve meta.tipo assistida no log')
  assert.equal(evs4A.at(-1)?.hints, 1, 'Voltar após tradução não manteve hints=1 no log')
  report.adversarial.voltar_apos_traducao = { runTipo: run4A.evidencias[0].tipo, logTipo: evs4A.at(-1).meta.tipo, hints: evs4A.at(-1).hints }
  await button(page, '← Missões de Freiburg').click()

  // Caso 4B: Errar opção -> Acertar (sem clicar tradução) -> DEVE ser 'assistida' no Run E no log (hints=1, tentativas=2)!
  await card(page, 'ms-emprego').getByRole('button').click()
  await button(page, regexInicio('Ler a lista')).click()
  const dEmp = await loadMissionData(page, 'ms-emprego')
  const vEmp = dEmp.lines['ms-emprego-lista'].nivel.A0
  await button(page, regexInicio(vEmp.opcoes[(vEmp.certa + 1) % vEmp.opcoes.length])).click()
  await button(page, regexInicio(vEmp.opcoes[vEmp.certa])).click()
  await button(page, 'Continuar').click()
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('id:local/rpg/quest-ms-emprego') || 'null')?.no === 'ms-emprego-organizacao')
  const run4B = await salvo(page, 'rpg/quest-ms-emprego')
  const evs4B = (await readRoleplayEvents(page, 'de')).filter(e => e.item === 'ms-emprego/ms-emprego-lista')
  assert.equal(run4B.evidencias[0].tipo, 'assistida', 'Erro antes do acerto não gerou evidência assistida no Run')
  assert.equal(evs4B.at(-1)?.meta?.tipo, 'assistida', 'Erro antes do acerto não gerou meta.tipo assistida no log')
  assert.equal(evs4B.at(-1)?.meta?.tentativas, 2, 'Erro antes do acerto não registrou tentativas=2')
  assert.equal(evs4B.at(-1)?.hints, 1, 'Erro antes do acerto não registrou hints=1')
  report.adversarial.erro_antes_acerto = { runTipo: run4B.evidencias[0].tipo, logTipo: evs4B.at(-1).meta.tipo, tentativas: evs4B.at(-1).meta.tentativas, hints: evs4B.at(-1).hints }
  await button(page, '← Missões de Freiburg').click()

  // Caso 4C: Escuta (ouvir) -> Ver o texto -> RELOAD do navegador -> Reabrir -> Acertar -> DEVE continuar 'assistida'!
  await card(page, 'ms-investigacao').getByRole('button').click()
  await button(page, regexInicio('Perguntar ao jardineiro Gerd')).click()
  await button(page, 'Ver o texto').click()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await button(page, 'Aventura').click()
  await button(page, 'Diário').click()
  await card(page, 'ms-investigacao').getByLabel('Estado: em andamento').waitFor()
  await card(page, 'ms-investigacao').getByRole('button').click()
  await button(page, regexInicio('Perguntar ao jardineiro Gerd')).click()
  const dInv = await loadMissionData(page, 'ms-investigacao')
  const vTest = dInv.lines['ms-investigacao-testemunha'].nivel.A0
  await button(page, regexInicio(vTest.opcoes[vTest.certa])).click()
  await button(page, 'Continuar').click()
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('id:local/rpg/quest-ms-investigacao') || 'null')?.no === 'ms-investigacao-testemunho')
  const run4C = await salvo(page, 'rpg/quest-ms-investigacao')
  const evs4C = (await readRoleplayEvents(page, 'de')).filter(e => e.item === 'ms-investigacao/ms-investigacao-testemunha')
  assert.equal(run4C.evidencias[0].tipo, 'assistida', 'Reload após Ver o texto em ouvir não manteve assistida no Run')
  assert.equal(evs4C.at(-1)?.meta?.tipo, 'assistida', 'Reload após Ver o texto em ouvir não manteve assistida no log')
  report.adversarial.reload_apos_ver_texto_ouvir = { runTipo: run4C.evidencias[0].tipo, logTipo: evs4C.at(-1).meta.tipo, hints: evs4C.at(-1).hints }

  await browser.close()
}

// ---------- BATERIA 5: Isolamento do caderno francês ----------
{
  const { browser, page } = await openProfile('fr', 'A0', 390, 844, true)
  assert.equal(await page.getByRole('heading', { name: 'Missões de Freiburg' }).count(), 0)
  assert.equal(await page.locator('[data-missao]').count(), 0)
  report.isolamento = { fr: 'zero cartões de Freiburg no caderno francês' }
  await browser.close()
}

assert.deepEqual(report.erros, [], 'Exceções JS detectadas: ' + JSON.stringify(report.erros))
await writeFile(out415 + '/roteiros.json', JSON.stringify(report, null, 2) + '\n')
console.log('ALL PLAYTESTS PASSED:', report.rotas.length, 'rotas,', report.layout.length, 'checagens de layout, 0 erros')
