// Exercita addCards REAL, log W01 e persistência l-<lang>; nenhum mock de
// FSRS ou scheduler. Só o armazenamento do navegador é local em memória.
import { beforeAll, afterAll, describe, expect, it, vi } from 'vitest'
import { app, defaultProfile, type LangData } from '../../../state'
import { idle, list, get, put } from '../../store'
import { flushEvents, readEvents } from '../../events'
import { stateOf, type Card } from '../../fsrs'
import { FICHAS_FREIBURG, CANECA, RECIBO } from '../packs/objetos-freiburg'
import { adicionarTermo, exporTermos, adicionarTermos } from './revisao'
import { contextosDoCard, type FonteTermo } from './termos'
import { loadHistorico, saveHistorico } from './persistencia'
import { HIST_PATH, type Historico } from './historico'

const memoria = new Map<string, string>()
const dados = (l: string): LangData => ({
  loaded: true, prof: defaultProfile(l, 'A1'), cards: [], days: {}, texts: [], listen: [], lex: new Set(), cur: null, marked: new Set(),
})
const f: FonteTermo = { itemId: CANECA, nome: 'die Glühweintasse', lingua: 'de', lugar: 'Weihnachtsmarkt' }
const recibo: FonteTermo = { itemId: RECIBO, nome: 'der Kassenbon', lingua: 'de' }
const pfand = FICHAS_FREIBURG[CANECA].termos.find(t => t.lema === 'Pfand')!
const pfandRecibo = FICHAS_FREIBURG[RECIBO].termos.find(t => t.lema === 'Pfand')!

beforeAll(() => {
  vi.stubGlobal('localStorage', {
    get length() { return memoria.size },
    key: (i: number) => [...memoria.keys()][i] ?? null,
    getItem: (k: string) => memoria.get(k) ?? null,
    setItem: (k: string, v: string) => memoria.set(k, String(v)),
    removeItem: (k: string) => memoria.delete(k),
  })
  app.data.de = dados('de'); app.data.fr = dados('fr')
})
afterAll(async () => { await flushEvents(); await idle(); vi.unstubAllGlobals(); delete app.data.de; delete app.data.fr })

describe('revisão contextual de objetos', () => {
  it('inspeção não cria card; confirmação guarda uma vez, com source, domain, ctx e exposição', async () => {
    exporTermos('de', [pfand], f, false)
    expect(app.data.de.cards).toHaveLength(0)
    const r = adicionarTermo('de', pfand, f)
    expect(r.estado).toBe('novo')
    expect(adicionarTermo('de', pfand, f, true).estado).toBe('existente')
    expect(app.data.de.cards).toHaveLength(1)
    const c = app.data.de.cards[0]
    expect(c).toMatchObject({ lemma: 'Pfand', de: '', pt: pfand.glosa, source: 'rpg:item:tasse', domain: 'rpg', state: 'new', ctx: { tr: pfand.traducao, src: 'die Glühweintasse · Weihnachtsmarkt' } })
    expect(c.ctx?.why?.length).toBeGreaterThan(0)
    expect(c.due).toBeUndefined()
    expect(c.S).toBeUndefined()
    expect(c.D).toBeUndefined()
    await idle()
    expect(await list<Card>('l-de/cards')).toHaveLength(1)
    const eventos = await readEvents('de')
    expect(eventos.filter(e => e.kind === 'card_add')).toHaveLength(1)
    expect(eventos.some(e => e.kind === 'encounter' && e.src === 'rpg:item:tasse' && e.hints === 1)).toBe(true)
    expect(eventos.some(e => e.kind === 'review')).toBe(false)
  })
  it('mesmo lema/sentido em outro objeto e outro sentido ficam no card, não modificam agenda', async () => {
    const c = app.data.de.cards[0]
    Object.assign(c, { state: 'review', S: 12.5, D: 4.2, due: 1799000000000, reps: 3, last: 1797000000000 })
    const estado = stateOf(c)
    expect(adicionarTermo('de', pfandRecibo, recibo).estado).toBe('contexto')
    expect(adicionarTermo('de', pfandRecibo, recibo).estado).toBe('existente')
    const outro = { ...pfand, forma: 'Pfand', glosa: 'bem oferecido em garantia', sentido: 'garantia-penhor', frase: 'Er gibt die Uhr als Pfand.', traducao: 'Ele dá o relógio como garantia.' }
    expect(adicionarTermo('de', outro, f).estado).toBe('contexto')
    expect(adicionarTermo('de', outro, f).estado).toBe('existente')
    exporTermos('de', [pfand], f, true)
    const depois = app.data.de.cards[0]
    expect(app.data.de.cards).toHaveLength(1)
    expect(contextosDoCard(depois)).toHaveLength(3)
    expect(new Set(contextosDoCard(depois).map(x => x.sentido))).toEqual(new Set(['deposito-retornavel', 'garantia-penhor']))
    expect(depois.front).toBe(c.front)
    expect(depois.source).toBe(c.source)
    expect(stateOf(depois)).toEqual(estado)
    await idle()
    expect(stateOf((await list<Card>('l-de/cards'))[0])).toEqual(estado)
    expect(contextosDoCard((await list<Card>('l-de/cards'))[0])).toHaveLength(3)
    expect((await readEvents('de')).filter(e => e.kind === 'review')).toEqual([])
  })
  it('isola idiomas; recusa termo alemão na revisão francesa, mesma grafia pode existir separadamente', async () => {
    expect(adicionarTermo('fr', pfand, f)).toBeUndefined()
    expect(app.data.fr.cards).toHaveLength(0)
    expect(await list<Card>('l-fr/cards')).toEqual([])
    const term = { lema: 'bar', forma: 'bar', sentido: 'estabelecimento', frase: 'Le bar est ouvert.', traducao: 'O bar está aberto.', glosa: 'bar' }
    const fr: FonteTermo = { itemId: 'fixture-fr', nome: 'Un menu', lingua: 'fr' }
    expect(adicionarTermo('fr', term, fr)?.estado).toBe('novo')
    const outros = FICHAS_FREIBURG[RECIBO].termos.filter(t => t.lema !== 'Pfand')
    const resultados = adicionarTermos('de', outros, recibo)
    expect(resultados).toHaveLength(4)
    expect(new Set(app.data.de.cards.map(c => c.id)).size).toBe(app.data.de.cards.length)
    await idle()
    expect((await list<Card>('l-fr/cards')).map(c => c.lemma)).toEqual(['bar'])
    expect((await list<Card>('l-de/cards')).some(c => c.lemma === 'bar')).toBe(true)
    expect((await readEvents('fr')).every(e => e.lang === 'fr' && e.src !== 'rpg:item:tasse')).toBe(true)
  })
  it('ledger é salvo no caminho próprio e reaberto pelo clean, sem estado linguístico', async () => {
    const h: Historico = [{ id: 'op', acao: 'comprar', quando: '2026-12-05', entrou: { tasse: 1 }, saiu: { euro: 3 }, lugar: 'Weihnachtsmarkt' }]
    expect(await saveHistorico(h)).toBe(true)
    expect(await get(HIST_PATH)).toEqual(h)
    expect(await loadHistorico()).toMatchObject(h)
    // Dados corrompidos de uma versão antiga não entram na tela.
    await put(HIST_PATH, [null, ...h, h[0]])
    expect(await loadHistorico()).toHaveLength(1)
  })
  it('recusa idioma inválido ou travessia de caminho; nunca escreve fora de l-<lang>/…', async () => {
    await flushEvents(); await idle()
    const antes = new Set(memoria.keys())
    for (const bad of ['../global', 'de/../../global', 'xx', '']) {
      const fonteBad: FonteTermo = { itemId: 'tasse', nome: 'Tasse', lingua: bad }
      exporTermos(bad, [pfand], fonteBad)
      expect(adicionarTermo(bad, pfand, fonteBad)).toBeUndefined()
      expect(adicionarTermos(bad, [pfand], fonteBad)).toEqual([])
    }
    await flushEvents(); await idle()
    const novas = [...memoria.keys()].filter(k => !antes.has(k))
    expect(novas).toEqual([])
  })
  it('mesma palavra (Tasse/tasse) em de e fr não divide carta nem evidência', async () => {
    const tasseDe = { lema: 'Tasse', forma: 'Tasse', sentido: 'recipiente-de', frase: 'Die Tasse ist warm.', traducao: 'A caneca está quente.', glosa: 'caneca' }
    const tasseFr = { lema: 'tasse', forma: 'tasse', sentido: 'recipiente-fr', frase: 'La tasse est chaude.', traducao: 'A xícara está quente.', glosa: 'xícara' }
    expect(adicionarTermo('de', tasseDe, { itemId: 'tasse', nome: 'die Tasse', lingua: 'de' })?.estado).toBe('novo')
    expect(adicionarTermo('fr', tasseFr, { itemId: 'tasse', nome: 'la tasse', lingua: 'fr' })?.estado).toBe('novo')
    await flushEvents(); await idle()
    const deCard = (await list<Card>('l-de/cards')).find(c => c.lemma === 'Tasse')!
    const frCard = (await list<Card>('l-fr/cards')).find(c => c.lemma === 'tasse')!
    expect(deCard).toBeDefined()
    expect(frCard).toBeDefined()
    expect(deCard.pt).toBe('caneca')
    expect(frCard.pt).toBe('xícara')
    expect((await readEvents('de')).every(e => e.lang === 'de')).toBe(true)
    expect((await readEvents('fr')).every(e => e.lang === 'fr')).toBe(true)
  })
})
