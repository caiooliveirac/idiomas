// Fatia vertical #357: relógio simulado, store local, pack, inventário, Cards,
// adaptador, runtime, reviewCore e W01 reais. Nenhum mock do FSRS ou do grafo.
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { app, addCards, defaultGlobal, defaultProfile, L, queueFor, day, type LangData } from '../../../state'
import { DAY, schedule, stateOf, type Card, type Grade } from '../../fsrs'
import { schedOpts } from '../../schedule/live'
import { encounterEvent, flushEvents, logEvent, readEvents } from '../../events'
import * as db from '../../store'
import { rateCard } from '../../../views/reviewCore'
import { abrirEncontro, carregarRevisao, escolherReconhecimento, fecharEncontro, finalizarEncontro, pedirPista } from '../../../views/rpg/revisao/runtime'
import { count, applyOp, emptyInventory } from '../items'
import { start, step, nodeOf, type QuestDef } from '../quest'
import { WORLD_CATALOG } from '../stories'
import { registrar, type Provenance } from '../provenance'
import { saveAdventure, loadAdventure, saveProvenance, loadProvenance, saveBonds } from '../save'
import { chapters, concluirCapitulo } from '../arcos'
import { emptyWorld, tick } from '../bonds'
import { emptyCasa, loadCasa, saveCasa } from '../casa'
import { FICHAS_LANTERNA, LANTERNA_ID, LANTERNA_CAP1, LANTERNA_CAP2, LANTERNA_ARCO, LANTERNA_TERMOS, LANTERNA_REENCONTROS, FOTO_ID, ESTRELA_ID, lanternaQuest1, lanternaQuest2 } from '../packs/lanterna'
import { fichaDoItem, textoNoNivel } from '../inventario/fichas'
import { adicionarTermo, exporTermos } from '../inventario/revisao'
import { contextosDoCard, type FonteTermo } from '../inventario/termos'
import { registrarOperacao, historicoDoItem, type Historico } from '../inventario/historico'
import { saveHistorico, loadHistorico } from '../inventario/persistencia'
import { agir, opDaAcao } from '../inventario/acoes'
import { encontrosPara } from './adaptador'
import { caminho, reviewId } from './registro'
import { revelaAlvo } from './avaliar'

const NOW = new Date(2026, 11, 5, 11, 30).getTime()
const termo = LANTERNA_TERMOS.find(t => t.id === 'lanterna-convite')!
const m = LANTERNA_REENCONTROS[0]
const snap = <T,>(v: T): T => JSON.parse(JSON.stringify(v))
const data = (lang: string, cards: Card[] = []): LangData => ({
  prof: defaultProfile(lang, 'A1'), cards, days: {}, texts: [], listen: [], lex: new Set(), marked: new Set(), cur: null, loaded: true,
})
const persistir = async () => { db.flushDelayed(); await db.idle() }
const review = async () => (await readEvents('de', 'review')).filter(e => e.meta?.momento === m.id)
const exposicoes = async () => (await readEvents('de', 'encounter')).filter(e => e.meta?.momento === m.id)
const diaLocal = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-') }

describe('a lanterna: posse → fonte → revisão → reencontro → casa e reload (#357)', () => {
  let inv = emptyInventory(), prov: Provenance = {}, hist: Historico = []
  let def: QuestDef, run = start(lanternaQuest1())
  let w = tick(emptyWorld(), '2026-12-05')
  beforeEach(() => {
    vi.useFakeTimers(); vi.setSystemTime(NOW)
    const ls = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => ls.get(k) ?? null, setItem: (k: string, v: string) => ls.set(k, String(v)),
      removeItem: (k: string) => ls.delete(k), key: (i: number) => [...ls.keys()][i] ?? null, get length() { return ls.size },
    })
    db.S.mode = 'local'; db.S.uid = null; db.S.db = null
    app.global = defaultGlobal(); app.global.current = 'de'; app.global.langs.de.level = 'A1'
    app.data = { de: data('de'), fr: data('fr') }
    inv = emptyInventory(); prov = {}; hist = []; def = lanternaQuest1(); run = start(def); w = tick(emptyWorld(), diaLocal())
  })
  afterEach(async () => { await flushEvents(); await persistir(); vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals() })

  const passar = async (edge: string) => {
    const no = nodeOf(def, run.no), e = no.saidas.find(e => e.id === edge)!
    expect(e).toBeTruthy()
    const r = step(def, WORLD_CATALOG, run, inv, edge, { eventos: ['weihnachtsmarkt'] })
    if (r.ok === false) throw Error(r.motivo)
    const origem = { quando: diaLocal(), lugar: no.lugar, regiao: no.regiao, quest: def.id, titulo: def.titulo, evento: e.evento, com: e.npc }
    prov = registrar(prov, inv, r.inv, WORLD_CATALOG, origem)
    hist = registrarOperacao(hist, inv, r.inv, { ...origem, acao: e.tomar ? 'entregar' : 'obter' }, prov)
    inv = r.inv; run = r.run
    expect(r.evidencia).toBeNull()
    saveAdventure(def, inv, run); saveProvenance(prov); void saveHistorico(hist)
    await persistir()
  }
  const adquirir = async () => {
    await passar('lanterna-entrar')
    const antes = run
    await passar('lanterna-virar')
    // Reenvio da mesma operação, inclusive depois de ler o documento salvo.
    const salvo = await loadAdventure(def)
    const repetida = step(def, WORLD_CATALOG, antes, salvo.inv, 'lanterna-virar')
    expect(repetida.ok && repetida.inv).toEqual(inv)
    expect(count(inv, LANTERNA_ID)).toBe(1)
    expect(inv.ops.filter(id => id.includes('receber-lanterna'))).toHaveLength(1)
    expect(prov[LANTERNA_ID]).toMatchObject({ quest: LANTERNA_CAP1, quando: diaLocal(), com: 'frau-sommer', lugar: m.lugar })
    expect(historicoDoItem(await loadHistorico(), LANTERNA_ID)).toMatchObject([{ entrou: { [LANTERNA_ID]: 1 }, recuperado: undefined, com: 'frau-sommer' }])
    const f = fichaDoItem(LANTERNA_ID, prov[LANTERNA_ID])!
    expect(f).toBe(FICHAS_LANTERNA[LANTERNA_ID])
    expect(textoNoNivel(f, 'A1').texto).toContain('Das Glas ist rot')
    expect(textoNoNivel(f, 'B1').texto).toContain('Messing')
    expect(f.termos).toContain(termo)
    expect(L('de').cards).toHaveLength(0)
    expect(await readEvents('de', 'review')).toEqual([])
  }
  const fonte = (item = LANTERNA_ID): FonteTermo => ({ itemId: item, lingua: 'de', nome: WORLD_CATALOG.get(item)!.nome, lugar: prov[item]?.lugar })
  const guardar = async (item = LANTERNA_ID, existe = false) => {
    exporTermos('de', FICHAS_LANTERNA[item].termos, fonte(item), true)
    expect(adicionarTermo('fr', termo, fonte(item))).toBeUndefined()
    const antes = L('de').cards.length
    expect(adicionarTermo('de', termo, fonte(item))?.estado).toBe(existe ? 'contexto' : 'novo')
    expect(adicionarTermo('de', termo, fonte(item))?.estado).toBe('existente')
    expect(L('de').cards).toHaveLength(antes + (existe ? 0 : 1))
    const card = L('de').cards[0]
    expect(contextosDoCard(card)).toMatchObject([{ source: 'rpg:item:' + item, frase: termo.frase, sentido: termo.sentido, fonteCena: termo.fonte }])
    expect(card).toMatchObject({ state: 'new' })
    expect(card.due).toBeUndefined(); expect(card.S).toBeUndefined(); expect(card.reps).toBeUndefined()
    await persistir()
    expect(await db.get('l-de/cards/' + card.id)).toEqual(snap(card))
    expect(await readEvents('de', 'review')).toEqual([])
    return card
  }
  const cap1 = async (guardarEmCasa = true) => {
    for (const e of ['lanterna-recibo', 'lanterna-brandt', 'lanterna-ir-arquivo', 'lanterna-voltar', guardarEmCasa ? 'lanterna-guardar' : 'lanterna-deixar']) await passar(e)
    expect(run.terminada).toBe(true)
  }
  const primeiraRevisao = async (card: Card, grade: Grade = 4) => {
    expect(queueFor('de')).toContain(card)
    rateCard({ code: 'de', card, grade, format: 'flip', res: null, flipped: true, shownAt: Date.now() })
    await persistir()
    expect(card.due).toBeGreaterThan(Date.now())
  }
  const reencontro = async (quando: number, foto = false) => {
    const log = concluirCapitulo({}, LANTERNA_CAP1, w.dia)
    expect(chapters(LANTERNA_ARCO, log, w.dia, new Set([LANTERNA_CAP1]))[1].estado).toBe('espera')
    vi.setSystemTime(NOW + DAY); w = tick(w, diaLocal())
    expect(chapters(LANTERNA_ARCO, log, w.dia, new Set([LANTERNA_CAP1]))[1].estado).toBe('espera')
    vi.setSystemTime(Math.max(quando, NOW + 2 * DAY)); w = tick(w, diaLocal())
    saveBonds(w); await persistir()
    expect(chapters(LANTERNA_ARCO, log, w.dia, new Set([LANTERNA_CAP1]))[1].estado).toBe('livre')
    def = lanternaQuest2(); run = start(def)
    await passar(foto ? 'lanterna-reencontro-foto' : 'lanterna-reencontro-original')
    await passar(foto ? 'lanterna-foto-sentar' : 'lanterna-original-sentar')
    expect(run.no).toBe(m.no)
  }
  const escolher = async (lang = 'de') => {
    const d = await carregarRevisao(lang)
    return encontrosPara(lang, queueFor(lang), Date.now(), { nivel: L(lang).prof.level, inv, prov, estado: d.estado, historico: d.historico, momento: m })[0]
  }
  const concluirHistoria = async (correta: boolean) => {
    await passar(correta ? m.rotas.recuperacao : m.rotas.esquecimento)
    expect(run.no).toBe(correta ? m.nos.lembrou : m.nos.anotacao)
    await passar(correta ? 'lanterna-abrir-carta' : 'lanterna-abrir-carta-juntos')
    expect(run.no).toBe(m.nos.segue)
    for (const e of ['lanterna-ficar-cha', 'lanterna-mercado', 'lanterna-aceitar-estrela']) await passar(e)
    expect(run.terminada).toBe(true)
    expect(prov[ESTRELA_ID]).toMatchObject({ quest: LANTERNA_CAP2, evento: 'weihnachtsmarkt', com: 'toni-wehrle' })
    expect((await carregarRevisao('de')).estado.sessao).toBeUndefined()
  }

  it.each([
    ['Ein Platz ist noch frei!', 3, false, 'texto'],
    ['Wir schließen um sechs.', 1, false, 'texto'],
    ['Platz ist frei', 2, true, 'ditado'],
  ] as const)('produção %s: nota %s uma única vez, FSRS real, efeito narrativo e reload', async (resposta, grade, comPista, entrada) => {
    await adquirir()
    const c = await guardar()
    // Mesma grafia e até mesmo id local, guardados em outro idioma. A carta francesa não é candidata.
    addCards([{ lemma: termo.lema, word: termo.forma, front: '**Ein Platz ist frei**', pt: 'fixture de isolamento' }], 'teste', 'teste', 'fr')
    expect(L('fr').cards[0].id).toBe(c.id)
    const fr = snap(L('fr').cards[0]), evFr = await readEvents('fr')
    await cap1()
    await primeiraRevisao(c)
    expect(await escolher()).toBeUndefined() // antes do due
    await reencontro(c.due! + 60_000)
    expect(await escolher('fr')).toBeUndefined()
    const e = (await escolher())!
    expect(e).toMatchObject({ lang: 'de', cardId: c.id, npc: m.npc, lugarId: m.lugarId, momento: { quest: m.quest, no: m.no, termo: termo.id }, cena: { item: { id: LANTERNA_ID, origem: prov[LANTERNA_ID] } } })
    expect(revelaAlvo([e.cena.fala, e.cena.glosa, e.cena.motivo, e.cena.pedido, e.cena.acao, e.cena.pistas[0], ...e.cena.opcoes!].join(' '), e.cena.formas, 'de')).toBe(false)
    const antes = snap(c)
    await abrirEncontro(e)
    expect(await exposicoes()).toHaveLength(1)
    expect(await review()).toEqual([])
    expect(c).toEqual(antes)
    if (comPista) {
      await pedirPista('de', e.key); await pedirPista('de', e.key) // uma só pista, nunca revela o alvo
      expect((await carregarRevisao('de')).estado.sessao?.pistas).toBe(1)
    }
    const inicial = await db.get(caminho('de'))
    const expected = schedule(antes, grade, Date.now(), schedOpts('de'))
    await Promise.all([finalizarEncontro('de', e.key, resposta, entrada), finalizarEncontro('de', e.key, 'duplicado')])
    const depois = snap(c)
    expect(stateOf(depois)).toEqual(stateOf(expected))
    expect(depois.due).not.toBe(antes.due)
    expect(depois.S).not.toBe(antes.S)
    expect(depois.reps).toBe(antes.reps! + 1)
    expect(day('de').reviews).toBe(1)
    const [ev] = await review()
    expect(ev).toMatchObject({ grade, id: reviewId(e), item: c.id, modality: entrada === 'ditado' ? 'speak' : 'write', meta: {
      alvo: termo.forma, resposta, pistas: comPista ? 1 : 0, entrada, correta: grade !== 1, independente: grade === 3,
      npc: m.npc, lugar: m.lugarId, momento: m.id, quest: m.quest, no: m.no, termo: termo.id,
      fonteCena: 'gravacao:lanterna-1/gravacao', itemEvocado: LANTERNA_ID, origemQuest: LANTERNA_CAP1, timestamp: Date.now(),
    }, rv: { before: { due: antes.due, S: antes.S }, after: { due: depois.due, S: depois.S } } })
    // Simula reload inclusive se o card/log gravaram, mas o recibo não.
    await db.setNow(caminho('de'), inicial)
    app.data.de = data('de', [await db.get<Card>('l-de/cards/' + c.id) as Card])
    expect((await carregarRevisao('de')).estado.sessao?.resultado?.grade).toBe(grade)
    await finalizarEncontro('de', e.key, resposta, entrada)
    expect(await review()).toHaveLength(1)
    expect(L('de').cards[0]).toEqual(depois)
    expect(L('fr').cards[0]).toEqual(fr)
    expect(await db.get('l-fr/cards/' + c.id)).toEqual(fr)
    expect(await readEvents('fr')).toEqual(evFr)
    expect(queueFor('de')).toHaveLength(0)
    await concluirHistoria(grade !== 1)
    await fecharEncontro('de', e.key)
    const casa = emptyCasa()
    const ef = agir(inv, WORLD_CATALOG, casa, LANTERNA_ID, { acao: 'expor', titulo: '', lugar: 'regal' }, opDaAcao(inv, LANTERNA_ID, 'expor'), new Date())
    expect(ef.resultado.ok && ef.casa).toBeTruthy()
    if (!ef.resultado.ok || !ef.casa) throw Error('estante')
    hist = registrarOperacao(hist, inv, ef.resultado.inv, ef.contexto, prov)
    inv = ef.resultado.inv
    saveCasa(ef.casa); saveAdventure(def, inv, run); void saveHistorico(hist); await persistir()
    const retomada = await loadAdventure(def)
    expect(retomada.inv).toEqual(inv)
    expect(retomada.run.terminada).toBe(true)
    expect(count(retomada.inv, LANTERNA_ID)).toBe(1)
    expect(count(retomada.inv, ESTRELA_ID)).toBe(1)
    expect((await loadCasa()).expostos.regal).toEqual([LANTERNA_ID])
    expect(await loadProvenance()).toEqual(prov)
    expect(historicoDoItem(await loadHistorico(), LANTERNA_ID).map(x => x.acao)).toEqual(['obter', 'expor'])
    for (const kind of ['vender', 'descartar'] as const) expect(applyOp(retomada.inv, { id: kind, kind, remove: { [LANTERNA_ID]: 1 } }, WORLD_CATALOG).ok).toBe(false)
    expect(await review()).toHaveLength(1)
  })

  it('foto conserva sentido e procedência; anexar a card anterior não duplica; reconhecimento não revela a forma nem comprova produção', async () => {
    await adquirir(); await cap1(false)
    addCards([{ lemma: termo.lema, word: termo.forma, front: '**Ein Platz ist frei**', pt: termo.glosa }], 'viagem', 'leitura', 'de')
    const c = await guardar(FOTO_ID, true)
    expect(c.source).toBe('leitura')
    await primeiraRevisao(c)
    await reencontro(c.due! + 60_000, true)
    const e = (await escolher())!
    expect(e.cena.item?.id).toBe(FOTO_ID)
    await abrirEncontro(e); await escolherReconhecimento('de', e.key)
    const s = (await carregarRevisao('de')).estado.sessao!
    expect(s.modo).toBe('reconhecimento')
    expect(s.encontro.cena.opcoes?.every(o => !revelaAlvo(o, e.cena.formas, 'de'))).toBe(true)
    await finalizarEncontro('de', e.key, m.reconhecimento.aceita[0], 'escolha')
    expect((await review())[0]).toMatchObject({ grade: 2, modality: 'read', meta: { modo: 'reconhecimento', entrada: 'escolha', independente: false, correta: true, itemEvocado: FOTO_ID } })
    expect(L('de').cards[0].fx?.type).toBeUndefined()
    await concluirHistoria(true)
  })

  it('só ler/ouvir, conversa livre e seguir pela anotação não movem due/S/reps; card vencido fica em Cards', async () => {
    await adquirir(); const c = await guardar(); await cap1(); await primeiraRevisao(c); await reencontro(c.due! + 60_000)
    const e = (await escolher())!, antes = snap(c)
    await abrirEncontro(e)
    logEvent({ kind: 'roleplay_turn', modality: 'speak', result: 'done', src: 'conversa', item: m.npc }, 'de')
    const ex = encounterEvent(['brief', 'laterne'], { modality: 'listen', src: 'rpg:diario', item: m.quest })!
    logEvent(ex, 'de')
    await fecharEncontro('de', e.key)
    expect(await exposicoes()).toHaveLength(1)
    expect(c).toEqual(antes)
    await concluirHistoria(false)
    expect(await review()).toEqual([])
    expect(await db.get('l-de/cards/' + c.id)).toEqual(antes)
    expect(queueFor('de')).toContain(c)
  })

  it('se a ficha for consultada durante a tentativa, nem resposta correta ganha Good', async () => {
    await adquirir(); const c = await guardar(); await cap1(); await primeiraRevisao(c); await reencontro(c.due! + 60_000)
    const e = (await escolher())!, antes = snap(c)
    await abrirEncontro(e)
    exporTermos('de', FICHAS_LANTERNA[LANTERNA_ID].termos, fonte())
    expect((await carregarRevisao('de')).estado.sessao?.consultouFonte).toBe(true)
    expect(c).toEqual(antes)
    await finalizarEncontro('de', e.key, termo.forma)
    expect((await review())[0]).toMatchObject({ grade: 1, meta: { correta: true, independente: false, consultouFonte: true, respostaRevelada: true } })
  })

  it('não seleciona só por lema, nem mantém tentativa cuja fonte contextual foi retirada', async () => {
    await adquirir()
    addCards([{ lemma: termo.lema, word: termo.forma, front: '**Ein Platz ist frei**', pt: termo.glosa }], 'viagem', 'leitura', 'de')
    const c = L('de').cards[0]
    await cap1(); await primeiraRevisao(c); await reencontro(c.due! + 60_000)
    expect(await escolher()).toBeUndefined()
    const antes = stateOf(c)
    expect(adicionarTermo('de', termo, fonte())?.estado).toBe('contexto')
    expect(stateOf(L('de').cards[0])).toEqual(antes)
    await persistir()
    const e = (await escolher())!
    await abrirEncontro(e)
    // Edição/conteúdo retirado preserva o vencimento, mas deixa de ser a mesma fonte.
    delete L('de').cards[0].ctx
    await db.setNow('l-de/cards/' + c.id, L('de').cards[0])
    await finalizarEncontro('de', e.key, termo.forma)
    expect(await review()).toEqual([])
    expect(stateOf(L('de').cards[0])).toEqual(antes)
    await concluirHistoria(false)
  })

  it.each(['sem card', 'novo sem due', 'futuro', 'direta durante a cena'] as const)('fallback escrito: %s não cria nota NPC nem trava o segredo', async tipo => {
    await adquirir()
    const c = tipo === 'sem card' ? undefined : await guardar()
    await cap1()
    if (c && (tipo === 'futuro' || tipo === 'direta durante a cena')) await primeiraRevisao(c)
    await reencontro(tipo === 'direta durante a cena' ? c!.due! + 60_000 : NOW + 2 * DAY)
    if (tipo === 'direta durante a cena') {
      const e = (await escolher())!
      await abrirEncontro(e)
      rateCard({ code: 'de', card: c!, grade: 3, format: 'flip', res: null, flipped: true, shownAt: Date.now() })
      await persistir()
      await finalizarEncontro('de', e.key, termo.forma)
    } else expect(await escolher()).toBeUndefined()
    const antes = c && snap(c)
    await concluirHistoria(false)
    expect(await review()).toEqual([])
    if (c) expect(await db.get('l-de/cards/' + c.id)).toEqual(antes)
  })
})
