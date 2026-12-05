import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { DAY, stateOf, type Card } from '../../fsrs'
import { WORLD_NPCS } from '../stories'
import { emptyWorld, lembrar } from '../bonds'
import { encontrosPara, type Contexto } from './adaptador'
import { avaliar, formasAceitas, revelaAlvo } from './avaliar'
import { criarCena } from './cenas'
import { PERFIS } from './perfis'
import { caminho, estagio, iniciar, limpar, pista, sair, vazio, MAX_DIA, MAX_NPC, reviewId } from './registro'
import { abrirEncontro, carregarRevisao, fecharEncontro, finalizarEncontro, pedirPista, escolherReconhecimento } from '../../../views/rpg/revisao/runtime'
import { app, defaultGlobal, defaultProfile, L, queueFor, saveCard, day, type LangData } from '../../../state'
import { rateCard } from '../../../views/reviewCore'
import * as db from '../../store'
import { readEvents, logEvent, reviewEvent, type LearningEvent } from '../../events'
import { FICHAS_FREIBURG } from '../packs/objetos-freiburg'
import { FICHAS_LANTERNA } from '../packs/lanterna'
import { novoCard } from '../inventario/termos'
import { exporTermos } from '../inventario/revisao'

// Relógio local do mundo, sábado de manhã com feira e mercado de Natal abertos.
const NOW = new Date(2026, 11, 5, 11).getTime()
const card = (id = 'pao', lemma = 'das Brot', pt = 'pão', patch: Partial<Card> = {}): Card => ({
  id, lemma, word: lemma, front: `Ich kenne **${lemma}**.`, pt, domain: 'cotidiano', source: 'leitura',
  created: NOW - 10 * DAY, state: 'review', last: NOW - 5 * DAY, due: NOW - DAY, S: 5, D: 4, reps: 3, v: 6, ...patch,
})
const ctx: Contexto = { nivel: 'A1', bonds: emptyWorld() }
const conv = (c: Card, x = ctx, t = NOW) => encontrosPara('de', [c], t, x)[0]
const pao = () => card()
const makeData = (lang: string, cards: Card[]): LangData => ({
  prof: defaultProfile(lang, 'A1'), cards, days: {}, texts: [], listen: [], lex: new Set(), marked: new Set(), cur: null, loaded: true,
})

describe('adaptador puro da fila e cenas', () => {
  it('associa card de qualquer fonte à Frau Hug sem furar a fila', () => {
    const a = pao(), b = card('segundo', 'Mehl', 'farinha')
    const es = encontrosPara('de', [b, a], NOW, ctx)
    expect(es.map(e => e.cardId)).toEqual(['segundo', 'pao'])
    expect(es.every(e => e.npc === 'frau-hug' && e.lugarId === 'muensterplatz')).toBe(true)
    expect(es[1].motivos).toContain('+5 lema ligado à profissão')
    expect(es).toEqual(encontrosPara('de', [b, a], NOW, ctx))
    expect(a).toEqual(pao()) // não toca no card
  })

  it('combina assunto e contexto sem exigir que o card seja nascido do RPG', () => {
    const c = card('mohn', 'Mohn', 'papoula', { domain: 'padaria', ctx: { src: 'Bäckerei Hug' }, de: 'Kleine dunkle Samen für Gebäck.' })
    expect(conv(c, { ...ctx, nivel: 'B1' })?.npc).toBe('frau-hug')
    const composto = card('composto', 'Vollkornbrot', 'pão integral')
    expect(conv(composto)?.npc).toBe('frau-hug')
    expect(conv({ ...c, source: 'rpg:placa:placa-hug' }, { ...ctx, nivel: 'B1' })?.npc).toBe('frau-hug')
  })

  it('astrônoma e bibliotecário têm horários de convite; vizinha e feirantes usam a rotina compartilhada', () => {
    const tarde = new Date(2026, 11, 5, 19).getTime()
    const astro = card('estrela', 'der Stern', 'estrela')
    expect(conv(astro)).toBeUndefined()
    expect(conv(astro, { ...ctx, nivel: 'B1' }, tarde)?.npc).toBe('astro-albrecht')
    const livro = card('livro', 'das Buch', 'livro')
    expect(conv(livro)?.npc).toBe('astro-vogt')
    expect(conv(livro, ctx, tarde)).toBeUndefined()
    expect(conv(card('guia', 'Leine', 'guia de cachorro'))?.npc).toBe('frau-keller')
    expect(conv(card('fruta', 'Apfel', 'maçã'))?.npc).toBe('frau-yilmaz')
  })

  it('não força tema ausente, card futuro, novo sem due, suspenso nem não aprovado', () => {
    for (const c of [
      card('neutro', 'Quantenverschränkung', 'emaranhamento quântico'),
      card('futuro', 'Brot', 'pão', { due: NOW + 1 }),
      card('novo', 'Brot', 'pão', { state: 'new', due: undefined }),
      card('susp', 'Brot', 'pão', { suspended: { at: NOW, why: 'teste' } }),
      card('rascunho', 'Brot', 'pão', { needsReview: true }),
    ]) expect(conv(c)).toBeUndefined()
    expect(conv(card('agora', 'Brot', 'pão', { due: NOW }))).toBeDefined()
    expect(conv(pao(), ctx, new Date(2026, 11, 5, 23).getTime())).toBeUndefined()
    expect(conv(pao(), ctx, new Date(2026, 11, 6, 11).getTime())).toBeUndefined() // domingo
  })

  it('usa apenas NPCs do idioma; estado e histórico de outro idioma não consomem convites', () => {
    expect(encontrosPara('fr', [pao()], NOW, ctx)).toEqual([])
    expect(encontrosPara('fr', [card('pain', 'pain', 'pão')], NOW, ctx)).toEqual([])
    const e = conv(pao())
    const fakeFr = { ...iniciar(vazio('de', NOW), e, NOW), lang: 'fr' }
    expect(conv(pao(), { ...ctx, estado: fakeFr })).toBeDefined()
    expect(caminho('fr')).toBe('l-fr/rpg/revisao')
    for (const p of PERFIS.de!) expect(WORLD_NPCS[p.npc].lingua).toBe('de')
  })

  it('prioriza pessoa da origem real e recorda evento sem dizer o nome do objeto', () => {
    const c = card('caneca', 'die Tasse', 'caneca', { domain: 'rpg', source: 'rpg:item:tasse' })
    const origem = { quando: '2026-12-01', lugar: 'Rathausplatz', regiao: 'de-altstadt', titulo: 'O relógio cuco', quest: 'feira-relogio', evento: 'weihnachtsmarkt', com: 'toni-wehrle' }
    const e = conv(c, { ...ctx, prov: { tasse: origem }, bonds: lembrar(emptyWorld(), 'toni-wehrle', 'feito:relogio') })
    expect(e.npc).toBe('toni-wehrle')
    expect(e.cena.item).toEqual({ id: 'tasse', origem })
    expect(e.cena.fala).toContain('Weihnachtsmarkt')
    expect(revelaAlvo(e.cena.fala, e.cena.formas, 'de')).toBe(false)
    expect(conv(c, { ...ctx, prov: { tasse: origem } }, new Date(2027, 0, 8, 11).getTime())?.npc).not.toBe('toni-wehrle')
  })

  it('modelos A0 e B1 de todas as modalidades não revelam nenhuma forma aceita antes da tentativa', () => {
    const exemplos = [
      ['frau-hug', 'das Brot', 'pão'], ['frau-yilmaz', 'der Apfel', 'maçã'], ['herr-meier', 'der Preis', 'preço'],
      ['astro-albrecht', 'der Stern', 'estrela'], ['astro-vogt', 'das Buch', 'livro'], ['frau-keller', 'die Leine', 'guia'],
      ['toni-wehrle', 'die Tasse', 'caneca'], ['frau-sommer', 'der Hammer', 'martelo'],
    ]
    const modalidades = new Set()
    for (const [npc, termo, pt] of exemplos) {
      const p = PERFIS.de!.find(x => x.npc === npc)!
      for (const nivel of ['A0', 'B1'] as const) for (const m of p.modalidades) {
        const c = card(termo, termo, pt, { de: 'Wie viel etwas kostet.' })
        const cena = criarCena('de', c, p, nivel, m)
        expect(cena, npc + ' ' + nivel + ' ' + m).not.toBeNull()
        modalidades.add(m)
        const { fala, glosa, pedido, motivo, acao, pistas, formas } = cena!
        expect(revelaAlvo([fala, glosa, pedido, motivo, acao, pistas[0], pistas[1]].join(' '), formas, 'de')).toBe(false)
        expect(pistas[2]).toBe(termo)
        if (nivel === 'B1') expect(glosa).toBeUndefined()
      }
    }
    expect(modalidades.size).toBe(6)
    expect(revelaAlvo('Die Brotform', formasAceitas(pao(), 'de'), 'de')).toBe(true)
    expect(revelaAlvo('Aepfel', formasAceitas(card('apfel', 'der Apfel'), 'de'), 'de')).toBe(true)
    const vazado = card('s', 'Schraube', 'parafuso', { de: 'Eine Schraube.' })
    expect(criarCena('de', vazado, PERFIS.de!.at(-1)!, 'B1', 'identificar')).toBeNull()
  })

  it('máx. 3 por NPC e 6/dia; visitas e recusa sobrevivem reload', () => {
    const bread = Array.from({ length: 8 }, (_, i) => card('p' + i))
    const fruits = Array.from({ length: 8 }, (_, i) => card('f' + i, 'Apfel', 'maçã'))
    const q = [...bread, ...fruits, card('buch', 'Buch', 'livro')]
    const es = encontrosPara('de', q, NOW, ctx)
    expect(es).toHaveLength(MAX_DIA)
    expect(es.filter(e => e.npc === 'frau-hug')).toHaveLength(MAX_NPC)
    let estado = vazio('de', NOW)
    for (const e of es) estado = sair(iniciar(estado, e, NOW))
    const recarregado = limpar('de', JSON.parse(JSON.stringify(estado)), NOW)
    expect(encontrosPara('de', q, NOW, { ...ctx, estado: recarregado })).toEqual([])
    expect(encontrosPara('de', q, NOW + 2 * DAY, { ...ctx, estado: recarregado }).length).toBeGreaterThan(0)
  })
})

describe('correção lexical e evidência', () => {
  const c = card('apfel', 'der Apfel', 'maçã', { word: 'Äpfeln', front: 'Mit **Äpfeln**.' })
  const formas = formasAceitas(c, 'de')
  const nota = (resposta: string, hints = 0 as 0 | 1 | 2 | 3, modo = 'producao' as 'producao' | 'reconhecimento') =>
    avaliar('de', c.lemma, formas, resposta, hints, modo)
  it('tolera artigo, caixa, pontuação externa, flexão curada/observada, trema alternativo; não aproxima palavra', () => {
    for (const r of ['Der Apfel!', '  einem  Apfel ', 'Aepfel', 'Äpfeln', 'Apfels']) expect(nota(r).grade, r).toBe(3)
    for (const r of ['kein Apfel', 'Apfel oder Birne', 'Apfl', 'Apfelbaum', '']) expect(nota(r).grade, r).toBe(1)
    const tecnico = card('default', 'das Brot', 'pão', { word: 'dasbrot' })
    expect(avaliar('de', tecnico.lemma, formasAceitas(tecnico, 'de'), 'dasbrot', 0, 'producao').grade).toBe(1)
    expect(avaliar('de', 'schön', ['schön'], 'schon', 0, 'producao').grade).toBe(1)
  })
  it('Good/Hard/Again, jamais Easy; reconhecer não é produzir', () => {
    expect(nota('Apfel')).toMatchObject({ grade: 3, independente: true })
    expect(nota('Apfel', 1)).toMatchObject({ grade: 2, independente: false })
    expect(nota('Apfel', 2)).toMatchObject({ grade: 2, independente: false })
    expect(nota('Apfel', 3)).toMatchObject({ grade: 1, independente: false })
    expect(nota('Birne', 1).grade).toBe(1)
    expect(nota('Apfel', 0, 'reconhecimento')).toMatchObject({ grade: 2, independente: false })
  })
  it('estágio deriva do log, automatização só por recuperação independente, espaçada e repetida', () => {
    const ev = (t: number, patch: Partial<LearningEvent> = {}) => ({
      lang: 'de', item: 'pao', kind: 'review', t, grade: 3,
      meta: { encontro: 'pao:' + t, correta: true, independente: true, modo: 'producao' }, ...patch,
    }) as LearningEvent
    const a = ev(NOW), b = ev(NOW + 2 * DAY), c = ev(NOW + 7 * DAY)
    expect(estagio('de', 'pao', [])).toBe('apresentado')
    expect(estagio('de', 'pao', [ev(NOW, { grade: 2, hints: 1, meta: { encontro: 'x', correta: true, independente: false, modo: 'reconhecimento' } })])).toBe('compreendido')
    expect(estagio('de', 'pao', [a, ev(NOW + 100), c])).toBe('recuperado')
    expect(estagio('de', 'pao', [a, b, c])).toBe('automatizado')
    expect(estagio('de', 'pao', [a, b, c, ev(NOW + 8 * DAY, { grade: 1, meta: {} })])).toBe('apresentado')
    expect(estagio('fr', 'pao', [a, b, c])).toBe('apresentado')
  })
})

describe('persistência e integração real com rateCard / W01', () => {
  let ls: Map<string, string>
  beforeEach(async () => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    ls = new Map()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => ls.get(k) ?? null, setItem: (k: string, v: string) => ls.set(k, v),
      removeItem: (k: string) => ls.delete(k), key: (n: number) => [...ls.keys()][n] ?? null,
      get length() { return ls.size },
    })
    db.S.mode = 'local'; db.S.uid = null; db.S.db = null
    app.global = defaultGlobal(); app.global.langs.de.level = 'A1'
    app.data = { de: makeData('de', [pao()]), fr: makeData('fr', [card('pao', 'pain', 'pão')]) }
    for (const lang of ['de', 'fr']) for (const c of L(lang).cards) await saveCard(c, lang)
    await db.idle()
  })
  afterEach(async () => { db.flushDelayed(); await db.idle(); vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals() })
  const abrir = async () => { const e = conv(L('de').cards[0]); await abrirEncontro(e); return e }
  const reviews = () => readEvents('de', 'review')
  it('Good avança due/diário uma vez, evento com evidência e fila direta atualizada; mesma agenda de rateCard direto', async () => {
    expect(queueFor('de').map(c => c.id)).toContain('pao')
    const e = await abrir()
    const d = await finalizarEncontro('de', e.key, 'Brot')
    expect(d.estado.sessao?.resultado).toMatchObject({ grade: 3, independente: true })
    const after = { ...L('de').cards[0] }
    expect(after.due!).toBeGreaterThan(NOW)
    expect(day('de').reviews).toBe(1)
    expect(queueFor('de').map(c => c.id)).not.toContain('pao')
    const evs = await reviews()
    expect(evs).toHaveLength(1)
    expect(evs[0]).toMatchObject({ id: reviewId(e), lang: 'de', grade: 3, modality: 'write', item: 'pao', meta: {
      where: 'npc:frau-hug', encontro: e.key, alvo: 'das Brot', resposta: 'Brot', independente: true,
      modo: 'producao', pistas: 0, correcaoMostrada: 'das Brot', npc: 'frau-hug', lugar: 'muensterplatz', timestamp: NOW, estagio: 'recuperado',
    } })
    expect(evs[0].rv?.after.due).toBe(after.due)
    expect(await db.get('l-de/cards/pao')).toEqual(after)
    // Mesma entrada, relógio, opts/agenda e card inicial. Sem outro SRS.
    app.data.de = makeData('de', [pao()])
    rateCard({ code: 'de', card: L('de').cards[0], grade: 3, format: 'type', flipped: false, shownAt: NOW, res: { grade: 3, verdict: 'ok', ms: 0, hints: 0, tries: 1 } })
    expect(stateOf(L('de').cards[0])).toEqual(stateOf(after))
    expect(L('de').cards[0].fx).toEqual(after.fx)
  })
  it('erro: Again, correção, card em reaprendizagem', async () => {
    const e = await abrir(), d = await finalizarEncontro('de', e.key, 'Kuchen')
    expect(d.estado.sessao?.resultado).toMatchObject({ grade: 1, correcao: 'das Brot', independente: false })
    expect(L('de').cards[0].state).toBe('relearning')
    expect(day('de').again).toBe(1)
    expect((await reviews())[0].meta).toMatchObject({ resposta: 'Kuchen', correta: false, correcaoMostrada: 'das Brot' })
  })
  it('pista leve persistida antes do reload, Hard com hints; reconhecimento também Hard e não prova produção', async () => {
    const e = await abrir()
    await pedirPista('de', e.key)
    const rec = await carregarRevisao('de')
    expect(rec.estado.sessao).toMatchObject({ pistas: 1, encontro: { key: e.key } })
    await abrirEncontro(e) // repetir clique não zera pista
    const feito = await finalizarEncontro('de', e.key, 'Brot')
    expect(feito.estado.sessao?.resultado?.grade).toBe(2)
    expect((await reviews())[0]).toMatchObject({ grade: 2, hints: 1, meta: { independente: false, estagio: 'compreendido' } })
  })
  it.each([[1, 'Kuchen', 0], [2, 'Brot', 1]] as const)('nota %s reproduz exatamente o estado de rateCard direto', async (grade, resposta, hints) => {
    const e = await abrir()
    if (hints) await pedirPista('de', e.key)
    await finalizarEncontro('de', e.key, resposta)
    const depois = { ...L('de').cards[0] }
    app.data.de = makeData('de', [pao()])
    rateCard({ code: 'de', card: L('de').cards[0], grade, format: 'type', flipped: false, shownAt: NOW, res: { grade, verdict: grade === 1 ? 'wrong' : 'near', tries: 1, ms: 0, hints } })
    expect(stateOf(L('de').cards[0])).toEqual(stateOf(depois))
    expect(L('de').cards[0].fx).toEqual(depois.fx)
  })
  it('reconhecimento opt-in continua reconhecimento após reload', async () => {
    const e = await abrir()
    await escolherReconhecimento('de', e.key)
    const d = await carregarRevisao('de')
    expect(d.estado.sessao?.modo).toBe('reconhecimento')
    await finalizarEncontro('de', e.key, 'Brot')
    expect((await reviews())[0]).toMatchObject({ grade: 2, modality: 'read', meta: { modo: 'reconhecimento', independente: false, entrada: 'escolha' } })
    expect(L('de').cards[0].fx?.type).toBeUndefined()
  })
  it('revelar e sair é exposição, sem due/S/D; revelar e concluir dá Again', async () => {
    const e = await abrir()
    const antes = stateOf(L('de').cards[0])
    for (let i = 0; i < 3; i++) await pedirPista('de', e.key)
    expect((await carregarRevisao('de')).estado.sessao?.pistas).toBe(3)
    await fecharEncontro('de', e.key)
    expect(await reviews()).toEqual([])
    expect(stateOf(L('de').cards[0])).toEqual(antes)
    const passive = await readEvents('de', 'encounter')
    expect(passive).toHaveLength(2)
    expect(passive.find(ev => ev.meta?.tipoExposicao === 'apresentado')?.items).not.toContain('brot')
    expect(passive.find(ev => ev.meta?.respostaRevelada)).toMatchObject({ items: expect.arrayContaining(['brot']), meta: { respostaRevelada: true } })
    expect(day('de').reviews).toBe(0)
    // Volta no dia seguinte, mesmo vencimento ainda não revisado.
    vi.setSystemTime(NOW + 2 * DAY)
    const next = conv(L('de').cards[0], ctx, Date.now())
    await abrirEncontro(next)
    for (let i = 0; i < 3; i++) await pedirPista('de', next.key)
    await finalizarEncontro('de', next.key, 'Brot')
    expect((await reviews())[0]).toMatchObject({ grade: 1, hints: 3, meta: { correta: true, respostaRevelada: true, independente: false } })
  })
  it('exposição simples ao ler a cena e sair não altera agenda nem diário', async () => {
    const e = await abrir(), before = { ...L('de').cards[0] }
    await fecharEncontro('de', e.key)
    expect(L('de').cards[0]).toEqual(before)
    expect(await db.get('l-de/cards/pao')).toEqual(before)
    expect(await reviews()).toHaveLength(0)
    expect(await readEvents('de', 'encounter')).toHaveLength(1)
    expect(day('de').reviews).toBe(0)
  })
  it('double click concorrente, recarga e repetição não geram segunda nota nem mudança de memória', async () => {
    const e = await abrir()
    const initial = await db.get(caminho('de'))
    await Promise.all([finalizarEncontro('de', e.key, 'Brot'), finalizarEncontro('de', e.key, 'Kuchen')])
    const after = JSON.parse(JSON.stringify(L('de').cards[0]))
    // Simula reload: app carrega card salvo; o recibo de cena pode ainda estar no estado aberto.
    await db.setNow(caminho('de'), initial)
    app.data.de = makeData('de', [await db.get<Card>('l-de/cards/pao') as Card])
    expect((await carregarRevisao('de')).estado.sessao?.resultado?.grade).toBe(3)
    await finalizarEncontro('de', e.key, 'Brot')
    await fecharEncontro('de', e.key)
    await expect(abrirEncontro(e)).rejects.toThrow()
    expect(await reviews()).toHaveLength(1)
    expect(L('de').cards[0]).toEqual(after)
    expect(after.reps).toBe(pao().reps! + 1)
  })
  it('não revisa outro idioma, mesmo id/vencimento, nem card atendido direto enquanto a cena estava aberta', async () => {
    const e = await abrir()
    const fr = { ...L('fr').cards[0] }
    await db.setNow(caminho('fr'), vazio('fr', NOW))
    await finalizarEncontro('fr', e.key, 'Brot')
    expect(L('fr').cards[0]).toEqual(fr)
    expect(await readEvents('fr')).toEqual([])
    expect(await db.get(caminho('fr'))).toEqual(vazio('fr', NOW))
    const c = L('de').cards[0]
    rateCard({ code: 'de', card: c, grade: 3, format: 'flip', flipped: true, res: null, shownAt: NOW })
    await finalizarEncontro('de', e.key, 'Brot')
    expect(await reviews()).toHaveLength(1)
    expect((await reviews())[0].meta?.where).toBeUndefined()
    expect(c.reps).toBe(4)
  })
  it('não dá nota a conteúdo editado enquanto o pedido estava aberto', async () => {
    const e = await abrir()
    const c = L('de').cards[0]
    c.lemma = 'Mehl'
    await saveCard(c, 'de')
    await finalizarEncontro('de', e.key, 'Brot')
    expect(await reviews()).toEqual([])
    expect(c.reps).toBe(3)
  })
  it('evidência de item real e voz transcrita no evento único', async () => {
    const c = card('tasse', 'Tasse', 'caneca', { source: 'rpg:item:tasse' })
    L('de').cards = [c]; await saveCard(c, 'de')
    const e = conv(c, { ...ctx, prov: { tasse: { quando: '2026-12-01', lugar: 'Rathausplatz', titulo: 'Natal', regiao: 'de-altstadt', quest: 'feira-relogio', evento: 'weihnachtsmarkt', com: 'toni-wehrle' } } })
    await abrirEncontro(e)
    await finalizarEncontro('de', e.key, 'die Tasse', 'ditado')
    expect((await reviews())[0]).toMatchObject({ grade: 3, modality: 'speak', meta: { itemEvocado: 'tasse', origemEvento: 'weihnachtsmarkt', npc: 'toni-wehrle', entrada: 'ditado' } })
  })

  it('cards do inventário (novos e legados com glosa PT em card.de) não vazam resposta nem falam português no TTS alemão', () => {
    const todas = { ...FICHAS_FREIBURG, ...FICHAS_LANTERNA }
    const horarios = [NOW, new Date(2026, 11, 5, 19).getTime()]
    let casados = 0
    for (const [itemId, ficha] of Object.entries(todas)) {
      for (const termo of ficha.termos) {
        const fonte = { itemId, nome: ficha.nome || itemId, lingua: 'de', lugar: 'Freiburg' }
        const prov = { [itemId]: { quando: '2026-12-01', lugar: 'Weihnachtsmarkt · Rathausplatz', regiao: 'de-altstadt', quest: 'lojas-freiburg', titulo: 'Lojas', evento: 'weihnachtsmarkt', com: 'toni-wehrle' } }
        const novo = { ...card('inv-' + termo.lema, termo.lema, ''), ...novoCard(termo, fonte, NOW - 10 * DAY), id: 'inv-' + termo.lema, domain: 'rpg', source: 'rpg:item:' + itemId }
        const legado: Card = { ...novo, de: termo.glosa, pt: termo.traducao }
        for (const variante of [novo, legado]) {
          for (const nivel of ['A1', 'B1'] as const) {
            for (const hora of horarios) {
              const e = encontrosPara('de', [variante], hora, { nivel, bonds: emptyWorld(), prov })[0]
              if (!e) continue
              casados++
              const visivel = [e.cena.fala, e.cena.glosa || '', e.cena.motivo, e.cena.acao, e.cena.pedido, e.cena.pistas[0], e.cena.pistas[1], e.lugar, e.rotina, WORLD_NPCS[e.npc].nome, WORLD_NPCS[e.npc].papel].join(' ')
              expect(revelaAlvo(visivel, e.cena.formas, 'de'), `${itemId}/${termo.lema}/${nivel}`).toBe(false)
              // A fala alemã (também enviada ao TTS) jamais inclui a glosa em português do termo.
              expect(e.cena.fala.toLowerCase(), `${itemId}/${termo.lema}/${nivel}`).not.toContain(termo.glosa.toLowerCase())
              expect(e.cena.motivo).not.toContain('Ele lembra')
              expect(e.cena.motivo).toContain('01/12/2026')
            }
          }
        }
      }
    }
    expect(casados).toBeGreaterThan(10)
  })

  it('documento adulterado do servidor/sync não decide nota, não aceita Easy nem escreve fora de l-<lang>/…', async () => {
    const e = await abrir()
    const salvo = await db.get<any>(caminho('de'))
    // Adultera formas aceitas no documento persistido para tentar aprovar resposta errada como Good.
    salvo.sessao.encontro.cena.formas = ['errado', 'das Brot']
    await db.setNow(caminho('de'), salvo)
    const d = await finalizarEncontro('de', e.key, 'errado')
    expect(d.estado.sessao?.resultado).toMatchObject({ grade: 1, correta: false, independente: false })
    expect((await reviews())[0]).toMatchObject({ grade: 1, meta: { correta: false, independente: false } })
    // Resultado inválido (Easy=4), cardId com travessia ou campos ausentes são descartados por limpar().
    const comEasy = { ...salvo, sessao: { ...salvo.sessao, resultado: { grade: 4, correta: true, independente: true, correcao: 'das Brot' }, finalizadoEm: NOW } }
    expect(limpar('de', comEasy, NOW).sessao?.resultado).toBeUndefined()
    const travessia = { ...salvo, sessao: { ...salvo.sessao, encontro: { ...salvo.sessao.encontro, cardId: '../global', key: `../global:${e.due}` } } }
    expect(limpar('de', travessia, NOW).sessao).toBeUndefined()
    // Idioma inválido não grava fora de l-<lang>/…
    const chavesAntes = new Set(ls.keys())
    expect(() => caminho('../global')).toThrow()
    expect(await carregarRevisao('../global')).toMatchObject({ historico: [] })
    await expect(abrirEncontro({ ...e, lang: '../global' })).rejects.toThrow()
    await finalizarEncontro('../global', e.key, 'Brot')
    expect([...ls.keys()].filter(k => !chavesAntes.has(k))).toEqual([])
  })

  it('corrida entre abas: revisão direta já no log impede segunda nota mesmo se o card salvo ainda estiver defasado', async () => {
    const e = await abrir()
    const c = L('de').cards[0]
    // Simula outra aba que já gravou o evento W01 na fila local enquanto a escrita remota do card ainda não chegou.
    const depoisDireta = { ...c, reps: (c.reps || 0) + 1, last: NOW + 1000, due: NOW + 10 * DAY }
    logEvent(reviewEvent(c, depoisDireta, 3, NOW + 1000, 0.9, { src: 'cards' }), 'de')
    const d = await finalizarEncontro('de', e.key, 'Brot')
    expect(d.estado.sessao).toBeUndefined()
    expect(await reviews()).toHaveLength(1)
    expect((await reviews())[0].src).toBe('cards')
    expect(c.reps).toBe(3)
  })

  it('consultar a ficha do objeto em Pessoas durante um pedido impede produção independente (Again)', async () => {
    const pfand = FICHAS_FREIBURG.tasse.termos.find(t => t.lema === 'Pfand')!
    const fonte = { itemId: 'tasse', nome: 'die Glühweintasse', lingua: 'de', lugar: 'Weihnachtsmarkt' }
    const c: Card = { ...card('pfand', 'Pfand', pfand.glosa), ...novoCard(pfand, fonte, NOW - 10 * DAY), id: 'pfand', domain: 'rpg', source: 'rpg:item:tasse' }
    L('de').cards = [c]; await saveCard(c, 'de'); await db.idle()
    const e = conv(c, { ...ctx, prov: { tasse: { quando: '2026-12-01', lugar: 'Rathausplatz', regiao: 'de-altstadt', quest: 'lojas-freiburg', titulo: 'Natal', evento: 'weihnachtsmarkt', com: 'toni-wehrle' } } })
    await abrirEncontro(e)
    exporTermos('de', FICHAS_FREIBURG.tasse.termos, fonte)
    const d = await finalizarEncontro('de', e.key, 'Pfand')
    expect(d.estado.sessao?.resultado).toMatchObject({ grade: 1, correta: true, independente: false })
    expect((await reviews())[0]).toMatchObject({ grade: 1, meta: { consultouFonte: true, respostaRevelada: true, independente: false } })
  })

  it('mesma palavra (Tasse/tasse) com mesmo id em de e fr mantém cartas e evidências isoladas', async () => {
    const deTasse = card('homografo', 'Tasse', 'caneca', { source: 'rpg:item:tasse' })
    const frTasse = card('homografo', 'tasse', 'xícara', { source: 'rpg:item:tasse' })
    L('de').cards = [deTasse]; L('fr').cards = [frTasse]
    await saveCard(deTasse, 'de'); await saveCard(frTasse, 'fr'); await db.idle()
    const frAntes = JSON.parse(JSON.stringify(frTasse))
    const e = conv(deTasse, { ...ctx, prov: { tasse: { quando: '2026-12-01', lugar: 'Rathausplatz', regiao: 'de-altstadt', quest: 'lojas-freiburg', titulo: 'Natal', evento: 'weihnachtsmarkt', com: 'toni-wehrle' } } })
    await abrirEncontro(e)
    await finalizarEncontro('de', e.key, 'Tasse')
    expect((await reviews())).toHaveLength(1)
    expect(await readEvents('fr')).toEqual([])
    expect(L('fr').cards[0]).toEqual(frAntes)
    expect(await db.get('l-fr/cards/homografo')).toEqual(frAntes)
  })
})
