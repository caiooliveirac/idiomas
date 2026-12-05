import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as db from '../../store'
import { caps, askJSON } from '../../claude'
import { app, defaultGlobal } from '../../../state'
import { flushEvents, readEvents, startEvents } from '../../events'
import { xpFor } from '../../game/economy'
import type { Card } from '../../fsrs'
import { emptyInventory } from '../items'
import { emptyWorld } from '../bonds'
import { FAMILIAS, contextoEm, compilar, vazio, sessao, transicao, jogar, reconciliar, fatosDe, ganchosPendentes, historiaDe, ultimaConsequencia,
  cleanInstancia, prepararPedagogia, escolherAlvos, cleanPedagogia, evidenciasDeTermos, entradaNarrador, narrar, validarNarrativa, aplicarNarrativa, bolso,
  type EntradaNarrador, type Narrativa, type Instancia, type EstadoDiretor, type Recursos, type EvidenciaPendente } from './index'
import { carregarDiretor, persistirDiretor, carregarRecursos, instanciaPath } from './save'
import { cachePath, chaveNarrativa, enriquecerSobDemanda, preGerarLote, MAX_CHAMADAS_DIA, ORCAMENTO_NARRADOR } from './lote'
import { falaDeFonte } from './pedagogia'

vi.mock('../../claude', async importOriginal => {
  const mod = await importOriginal<typeof import('../../claude')>()
  return { ...mod, caps: { ai: null, tts: null, dict: null }, askJSON: vi.fn() }
})

const T = Date.parse('2026-12-05T10:00:00Z'), DIA = '2026-12-05'
const recursos = (): Recursos => ({ inv: emptyInventory(), bonds: { ...emptyWorld(), dia: 1 }, skills: {}, prov: {} })
const card = (word: string, extra: Partial<Card> = {}): Card => ({
  id: word, word, lemma: word, front: word, created: T - 10000, state: 'review', due: T - 1000, reps: 3, S: 3, D: 4, ...extra,
})
function storageEmMemoria() {
  const m = new Map<string, string>()
  return { get length() { return m.size }, key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) },
    removeItem: (k: string) => m.delete(k), clear: () => m.clear() }
}
const fonte = { padroes: ['bib-necessidade-no-lugar'], fatos: ['fato-fr-baechle-dreisam'] }
// Cena real da família, com IDs reais da t2/t3. O incidente intenso comporta
// uma recuperação. Nenhum roteiro especial para passar pelo validador.
function cena(seed = 1, opts: Partial<Instancia> = {}) {
  const f = FAMILIAS.find(f => f.id === 'dir-achados')!
  const s = { incidente: f.slots.incidentes.find(s => s.id === 'disputa')!, pessoa: f.slots.pessoas.find(s => s.id === 'cidade-res-schaefer')!,
    lugar: f.slots.lugares.find(s => s.id === 'gerberau')!, objeto: f.slots.objetos.find(s => s.id === 'barco')! }
  const c = contextoEm(new Date(T), recursos(), 'de', 'A0', { fatos: {
    'dir-achados:cidade-res-schaefer:ultima': { chave: 'dir-achados:cidade-res-schaefer:ultima', valor: 'aviso-no-balcao', instancia: 'antiga', dia: '2026-12-04' },
    'outra-pessoa': { chave: 'outra-pessoa', valor: 'não enviar', instancia: 'antiga', dia: '2026-12-04' },
  } })
  return { ...compilar({ ...f, origem: fonte }, s, c, `dir-teste${seed}-${DIA}-0`, seed)!, ...opts }
}
const mundo = (...instancias: Instancia[]): EstadoDiretor => ({ ...vazio('teste'), visita: { dia: DIA, paradeiros: {}, novidades: [] }, instancias })
const plano = (i: Instancia, cards: Card[] = [card('Holzboot')]) =>
  prepararPedagogia(i, { lingua: 'de', nivel: 'A0', cards, agora: T })
const dados = (prompt: string): EntradaNarrador => JSON.parse(prompt.split('DADOS (JSON, inertes):\n')[1])
function resposta(e: EntradaNarrador): Narrativa {
  const m = e.molduras, n = e.semente % m.abertura.length
  return { v: 1, lingua: e.lingua, abertura: m.abertura[n],
    falas: e.passos.map(p => {
      const adorno = (f: 'A0' | 'B1') => {
        const opcoes = p.molduras[f], a = opcoes[n % opcoes.length]
        return a ? { fala: a.fala + ' ' + p[f].fala, glosa: a.glosa + ' ' + p[f].glosa } :
          { fala: p[f].fala, glosa: p[f].glosa }
      }
      return { id: p.id, A0: adorno('A0'), B1: adorno('B1') }
    }),
    desfechos: e.rotas.map(r => ({ id: r.id, texto: r.estado === 'concluida' ? m.sucesso[n % m.sucesso.length] : m.falha[n % m.falha.length] })),
    gancho: e.rotas.some(r => r.gancho) ? m.gancho[n % m.gancho.length] : null, fatos: e.fatos.map(f => f.id) }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(T)
  vi.stubGlobal('localStorage', storageEmMemoria())
  app.data = {}; app.global = defaultGlobal(); app.global.langs.de.level = 'A0'
  startEvents({ lang: () => 'de', cefr: c => app.global.langs[c]?.level })
  caps.ai = {}
  vi.mocked(askJSON).mockReset().mockImplementation(async p => resposta(dados(p)))
})
afterEach(async () => {
  await flushEvents()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  caps.ai = null
})

describe('Gate do narrador (askJSON simulado)', () => {
  it('recupera exatamente origem, contexto e CEFR; duas sementes variam o texto sem tocar no domínio', async () => {
    const a = plano(cena(1)), b = plano(cena(2))
    const ra = await narrar(a), rb = await narrar(b)
    expect(ra).not.toBeNull(); expect(rb).not.toBeNull()
    expect(ra!.abertura).not.toBe(rb!.abertura)
    const p = dados(vi.mocked(askJSON).mock.calls[0][0])
    expect(p.padroes.map(x => x.id)).toEqual(a.origem.padroes)
    expect(p.fatos.map(x => x.id)).toEqual(a.origem.fatos)
    expect(p.padroes[0].mecanismo).not.toBe('')
    expect(p.padroes[0].adaptacao.length).toBeGreaterThan(0)
    expect(p.fatos[0]).toMatchObject({ classe: 'documentado', texto: expect.stringContaining('Dreisam') })
    expect(p.memoria.map(x => x.chave)).toEqual(['dir-achados:cidade-res-schaefer:ultima'])
    expect(p.nivel).toBe('A0')
    expect(p.termos).toContainEqual(expect.objectContaining({ termo: 'Holzboot', tipo: 'vencido' }))
    expect(vi.mocked(askJSON).mock.calls[0][1]).toEqual({ tier: 'quick' })
    for (const [i, r] of [[a, ra], [b, rb]] as const) {
      const n = aplicarNarrativa(i, r)
      expect(n.texto).toBe('narrador')
      expect(n.resumo).not.toBe(i.resumo)
      expect(historiaDe(n).lineFor('pista')!.nivel.A0.fala).toContain(i.falas[0].nivel.A0.fala)
      // Documento com fonte fica literal; interpretação da outra fala varia.
      expect(historiaDe(n).lineFor('pista')!.nivel.A0.fala).toBe(i.falas[0].nivel.A0.fala)
      expect(historiaDe(n).lineFor('aviso')!.nivel.A0.fala).not.toBe(i.falas[1].nivel.A0.fala)
      expect(bolso(n).def).toEqual(i.def)
      expect(n.desfechos).toEqual(i.desfechos)
      expect(n.origem).toEqual(i.origem)
      expect(n.alternativas).toEqual(i.alternativas)
      const concluir = (j: Instancia) => {
        const w = transicao(mundo(j), j.id, 'aceitar', DIA, 1).estado
        const p = jogar(w, j.id, j.def.inicio, 'aviso', DIA, T, recursos(), {}, { tentativas: 1, unidades: j.falas.find(l => l.id === 'aviso')!.nivel.A0.ensina })
        expect(p.ok).toBe(true)
        return p.estado
      }
      const w0 = concluir(i), w1 = concluir(n)
      expect(reconciliar(w1, recursos())).toEqual(reconciliar(w0, recursos()))
      expect(fatosDe(w1)).toEqual(fatosDe(w0))
      expect(ganchosPendentes(w1)).toEqual(ganchosPendentes(w0))
      expect(ultimaConsequencia(w1.instancias[0])!.texto).not.toBe(ultimaConsequencia(w0.instancias[0])!.texto)
      expect(ultimaConsequencia(w1.instancias[0])!.gancho!.texto).toContain(i.desfechos.mural.gancho!.texto)
    }
    console.log('Narrador: 2 sementes distintas; grafo, rota, prêmio, fatos canônicos e gancho iguais ao bolso.')
  })

  it.each(['achado', 'exposicao', 'lenda', 'entrelinhas'])('integra a família histórica real %s sem alterar origem, fonte ou gabarito', async familia => {
    const orig = sessao(vazio('integracao-t5-' + familia), contextoEm(new Date(T), recursos(), 'de', 'A0'), 1,
      FAMILIAS.filter(f => f.id === 'dir-historia-' + familia)).instancias[0]
    expect(orig.origem.padroes.length).toBeGreaterThan(0)
    expect(orig.origem.fatos.length).toBeGreaterThan(0)
    const i = plano(orig, [card('zusammen'), card('genau')])
    const n = aplicarNarrativa(i, await narrar(i))
    expect(n.texto).toBe('narrador')
    const p = dados(vi.mocked(askJSON).mock.calls[0][0])
    expect(p.padroes.map(x => x.id)).toEqual(orig.origem.padroes)
    expect(p.fatos.map(x => x.id)).toEqual(orig.origem.fatos)
    expect(bolso(n).def).toEqual(orig.def)
    expect(n.desfechos).toEqual(orig.desfechos)
    expect(n.origem).toEqual(orig.origem)
    const protegidas = orig.falas.filter(l => falaDeFonte(l) || l.modalidade === 'escrever')
    expect(protegidas.length).toBeGreaterThan(0)
    if (familia === 'lenda') expect(protegidas.map(l => l.id)).toEqual(expect.arrayContaining(['lenda-voz', 'lenda-lenz']))
    if (familia === 'exposicao') expect(protegidas.map(l => l.id)).toContain('expo-legenda')
    for (const l of protegidas) {
      expect(i.falas.find(x => x.id === l.id)).toEqual(l) // recuperação SRS não invade a fonte nem a escrita
      expect(historiaDe(n).lineFor(l.id)).toEqual(l)
      expect(p.passos.find(x => x.id === l.id)?.molduras).toEqual({ A0: [], B1: [] })
      // Até um adorno permitido em diálogo livre é inválido no texto de fonte/escrita.
      const adulterada = resposta(p), alvo = adulterada.falas.find(x => x.id === l.id)!
      alvo.A0 = { fala: 'Bitte! ' + alvo.A0.fala, glosa: 'Por favor! ' + alvo.A0.glosa }
      expect(validarNarrativa(i, adulterada)).toBeNull()
    }
    for (const l of orig.falas) for (const f of ['A0','B1'] as const) {
      const v = historiaDe(n).lineFor(l.id)!.nivel[f]
      expect(v).toMatchObject({ certa: l.nivel[f].certa, pergunta: l.nivel[f].pergunta, opcoes: l.nivel[f].opcoes })
    }
    const reload = cleanInstancia(JSON.parse(JSON.stringify(n)))!
    expect(reload.texto).toBe('narrador')
    expect(reload.narrativa).toEqual(n.narrativa)
  })

  it.each([
    ['dinheiro', (x: any) => { x.recompensa = { euro: 999 } }],
    ['item no passo', (x: any) => { x.falas[0].B1.dar = { 'dir-cartao-achados': 1 } }],
    ['estado no final', (x: any) => { x.desfechos[0].estado = 'concluida' }],
    ['adorno dentro de documento com fonte', (x: any) => { x.falas[0].A0.fala = 'Bitte! ' + x.falas[0].A0.fala; x.falas[0].A0.glosa = 'Por favor! ' + x.falas[0].A0.glosa }],
    ['ano inventado', (x: any) => { x.abertura += ' Desde 1899.' }],
    ['história sem ano inventada', (x: any) => { x.abertura += ' Os canais foram feitos por romanos.' }],
    ['número não autorizado', (x: any) => { x.falas[0].A0.fala += ' 99.' }],
    ['idioma (etiqueta falsamente correta)', (x: any) => { x.falas[0].A0.fala = 'Look for the wooden boat!' }],
    ['glosa estrangeira', (x: any) => { x.falas[0].A0.glosa = 'Look for the boat!' }],
    ['obra protegida', (x: any) => { x.abertura += ' GÉRALT.' }],
    ['fato fora da origem', (x: any) => { x.fatos.push('fato-fr-baechle-origem') }],
    ['passo trocado', (x: any) => { x.falas[0].id = 'inventado' }],
    ['passo duplicado', (x: any) => { x.falas[1] = x.falas[0] }],
    ['termo/pista removido', (x: any) => { x.falas[0].A0.fala = x.falas[0].A0.fala.replace('Holzboot', 'Buch') }],
    ['fala longa', (x: any) => { x.falas[0].A0.fala += ' Bitte!'.repeat(200) }],
  ] as const)('rejeita %s e preserva o bolso', async (_, adulterar) => {
    const i = plano(cena())
    vi.mocked(askJSON).mockImplementation(async prompt => {
      const x = resposta(dados(prompt))
      adulterar(x)
      return x
    })
    expect(await narrar(i)).toBeNull()
    expect(aplicarNarrativa(i, null)).toEqual(bolso(i))
  })

  it('sem IA, indisponibilidade, ids de origem ausentes e cache corrompido não quebram a aventura', async () => {
    const i = plano(cena())
    const raw = resposta(entradaNarrador(i)!)
    const n = aplicarNarrativa(i, raw)
    expect(validarNarrativa(i, raw)).not.toBeNull()
    expect(cleanInstancia(JSON.parse(JSON.stringify(n)))?.narrativa).toEqual(n.narrativa)
    const corrompido = JSON.parse(JSON.stringify(n))
    corrompido.narrativa.falas[0].A0.fala = 'Hello.'
    const limpo = cleanInstancia(corrompido)!
    expect(limpo.texto).toBe('bolso')
    expect(limpo.def).toEqual(i.def)
    expect(limpo.resumo).toBe(i.resumo)
    expect(await narrar({ ...i, origem: { padroes: ['bib-inexistente'], fatos: [] } })).toBeNull()
    expect(askJSON).not.toHaveBeenCalled()
    vi.mocked(askJSON).mockRejectedValue({ code: 'unavailable_here' })
    expect(await narrar(i)).toBeNull()
    caps.ai = null
    expect(await narrar(i)).toBeNull()
    expect(askJSON).toHaveBeenCalledTimes(1)
  })
})

describe('Seleção pedagógica contextual', () => {
  it('limita revisões, novidades e cenas leves; respeita dueInText, idioma, CEFR e palavra inteira', () => {
    const i = cena(), cards = [card('das Holzboot'), card('Holzboot', { id: 'duplicado' }), card('Boot'),
      card('Merkmal', { due: T + 100 }), card('blauer', { needsReview: true }), card('Stern', { suspended: { at: T, why: 'pausa' } }), card('Gesucht', { state: 'new' }), card('Unpassend')]
    const p = escolherAlvos(i, { lingua: 'de', nivel: 'A0', cards, agora: T })
    expect(p.alvos.filter(a => a.tipo === 'vencido').map(a => a.card)).toEqual(['das Holzboot'])
    expect(p.fora.vencidos).toBe(3)
    expect(escolherAlvos({ ...i, intensidade: 1 }, { lingua: 'de', nivel: 'A0', cards, agora: T })).toMatchObject({ alvos: [], fora: { motivo: 'leve' } })
    expect(escolherAlvos(i, { lingua: 'fr', nivel: 'A0', cards, agora: T }).alvos).toEqual([])
    const novo = escolherAlvos(i, { lingua: 'de', nivel: 'A0', cards: [], agora: T })
    expect(novo.alvos).toContainEqual(expect.objectContaining({ termo: 'Holzboot', tipo: 'novo', glosa: 'barquinho de madeira' }))
    // O modelo pode tecer o objeto resolvido numa deixa antes genérica, mas não
    // introduzir uma revisão em passo no qual não há evidência compatível.
    const moldes = (j: Instancia) => entradaNarrador(j)!.passos.find(p => p.id === 'aviso')!.molduras.A0
    expect(moldes({ ...i, pedagogia: novo })).toContainEqual({ fala: 'Ah, das Holzboot!', glosa: 'Ah, barquinho de madeira!' })
    expect(moldes(plano(i))).not.toContainEqual(expect.objectContaining({ fala: 'Ah, das Holzboot!' }))
    expect(escolherAlvos(i, { lingua: 'de', nivel: 'A0', cards: [], conhecidos: new Set(['holzboot']), agora: T }).alvos.some(a => a.chave === 'holzboot')).toBe(false)
    // Cap de 3 revisões/2 novidades numa cena longa; nada é sorteado fora da cena.
    const ampla = escolherAlvos({ ...i, duracao: 'capitulos' }, { lingua: 'de', nivel: 'B2.1',
      cards: ['Holzboot', 'Fundstück', 'Merkmal', 'Stern', 'suche'].map(w => card(w)), agora: T })
    expect(ampla.alvos.filter(a => a.tipo === 'vencido')).toHaveLength(3)
    expect(ampla.alvos.filter(a => a.tipo === 'novo').length).toBeLessThanOrEqual(2)
    const semDuplicar = escolherAlvos({ ...i, duracao: 'capitulos' }, { lingua: 'de', nivel: 'B1',
      cards: [card('das Holzboot'), card('Holzboot'), card('auf Wiedersehen')], agora: T })
    expect(semDuplicar.alvos.filter(a => a.tipo === 'vencido')).toHaveLength(1)
  })

  it('deduplica novidade do objeto e chunk com artigo antes de persistir o plano', () => {
    const i0 = cena(), l = i0.falas[0]
    const objeto = { ...i0.slots.objeto, de: 'die Kisten', nome: 'caixas' }
    const i = { ...i0, duracao: 'capitulos' as const, slots: { ...i0.slots, objeto },
      falas: [{ ...l, nivel: { ...l.nivel, A0: { ...l.nivel.A0, fala: 'Die Kisten.', ensina: ['de.A1.instrucoes'] } } }] }
    const p = escolherAlvos(i, { lingua: 'de', nivel: 'A0', cards: [], agora: T })
    expect(p.alvos).toHaveLength(1)
    expect(p.alvos[0]).toMatchObject({ termo: 'Kisten', glosa: 'caixas' })
    expect(cleanPedagogia(i, JSON.parse(JSON.stringify(p)))).toEqual(p)
  })

  it('tece um termo vencido faltante em uma fala pertinente, sem depender de IA e sem trocar as opções', () => {
    const i = cena(), n = plano(i, [card('zusammen')])
    expect(i.falas.every(l => !l.nivel.A0.fala.includes('zusammen'))).toBe(true)
    expect(n.pedagogia?.alvos).toContainEqual(expect.objectContaining({ termo: 'zusammen', tipo: 'vencido' }))
    const l = n.falas.find(l => l.id === 'aviso')!, ant = i.falas.find(l => l.id === 'aviso')!
    expect(l.nivel.A0.fala).toContain('Machen wir das zusammen?')
    expect(l.nivel.A0.fala).toContain(ant.nivel.A0.fala)
    expect(l.nivel.A0.opcoes).toEqual(ant.nivel.A0.opcoes)
    expect(n.def).toEqual(i.def)
    expect(cleanInstancia(JSON.parse(JSON.stringify(n)))?.pedagogia).toEqual(n.pedagogia)
  })

  it('não credita palavra encontrada só numa variante se a faixa jogada é ambígua', () => {
    const i = prepararPedagogia({ ...cena(), duracao: 'capitulos' }, { lingua: 'de', nivel: 'B1', cards: [card('Fundstück')], agora: T })
    const ev: EvidenciaPendente = { id: 'turno', t: T, evidencia: { edge: 'pista', lingua: 'de', modalidade: 'ler', alvo: 'identificar', tipo: 'independente' }, tentativas: 1, unidades: [] }
    expect(evidenciasDeTermos(i, ev)).toHaveLength(0)
    expect(evidenciasDeTermos(i, { ...ev, unidades: i.falas.find(l => l.id === 'pista')!.nivel.B1.ensina })).toHaveLength(1)
  })
})

describe('Persistência, lote e fluxo real W01 (localStorage em memória)', () => {
  it('lote prepara oferta, aceite adota cache, recarga sem sample congela narrativa', async () => {
    await db.put('l-de/cards/holzboot', card('Holzboot', { id: 'holzboot' }))
    await db.put('l-fr/cards/outro', card('Stern', { id: 'outro' }))
    const { estado } = await persistirDiretor(null, mundo(cena()), recursos())
    const i = estado.instancias[0]
    expect(i.texto).toBe('bolso')
    expect(i.pedagogia?.alvos.filter(a => a.tipo === 'vencido').map(a => a.card)).toEqual(['holzboot'])
    await preGerarLote(estado)
    expect(askJSON).toHaveBeenCalledTimes(1)
    expect(await db.get(cachePath(i))).toMatchObject({ estado: 'aprovado', chave: await chaveNarrativa(i) })
    const w = await carregarDiretor()
    const aceito = transicao(w, i.id, 'aceitar', DIA, 1).estado
    const salvo = await persistirDiretor(w, aceito, recursos())
    const n = salvo.estado.instancias[0]
    expect(n.texto).toBe('narrador')
    expect(await db.get(instanciaPath(i))).toMatchObject({ texto: 'narrador', narrativa: n.narrativa })
    caps.ai = null
    const reload = await carregarDiretor()
    expect(reload.instancias[0].narrativa).toEqual(n.narrativa)
    expect(reload.instancias[0].resumo).toBe(n.resumo)
    expect(historiaDe(reload.instancias[0]).lineFor('pista')).toEqual(historiaDe(n).lineFor('pista'))
    await preGerarLote(reload)
    expect(askJSON).toHaveBeenCalledTimes(1)
  })

  it.each([false, true])('evidência única e zero XP, inclusive sem IA (assistida=%s)', async assistida => {
    caps.ai = null
    const c = card('zusammen', { id: 'd-zusammen' })
    await db.put('l-de/cards/' + c.id, c)
    const s = await persistirDiretor(null, mundo(cena()), recursos())
    const i = s.estado.instancias[0]
    expect(i.pedagogia?.alvos.some(a => a.card === c.id)).toBe(true)
    expect(historiaDe(i).lineFor('aviso')?.nivel.A0.fala).toContain('zusammen')
    const w = transicao(s.estado, i.id, 'aceitar', DIA, 1).estado
    const r = jogar(w, i.id, i.def.inicio, assistida ? 'aviso-ajuda' : 'aviso', DIA, T, recursos(), {}, {
      tentativas: assistida ? 2 : 1, unidades: i.falas.find(l => l.id === 'aviso')!.nivel.A0.ensina })
    expect(r.ok).toBe(true)
    const salvo = await persistirDiretor(s.estado, r.estado, recursos())
    await flushEvents()
    const ev = await readEvents('de', 'roleplay_turn')
    expect(ev).toHaveLength(2)
    const termo = ev.find(e => e.meta?.termo === 'zusammen')!
    expect(termo).toMatchObject({ id: `dir:${i.id}:termo:zusammen`, item: c.id, meta: { tipo: assistida ? 'assistida' : 'independente', unidades: '', contexto: 'encontro-vencido' } })
    expect(ev.every(e => xpFor(e) === 0)).toBe(true)
    expect(await readEvents('fr', 'roleplay_turn')).toHaveLength(0)
    expect(await db.get('l-de/cards/' + c.id)).toEqual(c)
    expect(salvo.recursos.inv.items).toEqual({ euro: 1, 'dir-cartao-achados': 1 })
    // Replay do recibo e dos eventos pendentes de uma réplica (mesmo id e t).
    await db.put(instanciaPath(i), r.estado.instancias[0])
    const replica = await carregarDiretor()
    expect(replica.instancias[0].evidencias).toHaveLength(2)
    expect(replica.instancias[0].run.evidencias).toHaveLength(1)
    const replay = await persistirDiretor(replica, replica, await carregarRecursos(recursos()))
    await flushEvents()
    expect(await readEvents('de', 'roleplay_turn')).toEqual(ev)
    expect(replay.recursos.inv).toEqual(salvo.recursos.inv)
    expect(askJSON).not.toHaveBeenCalled()
  })

  it('o mesmo termo em dois passos concluídos gera só uma evidência de termo', async () => {
    caps.ai = null
    const i0 = cena(), linha = i0.falas.find(l => l.id === 'pista')!
    // Dois desafios reais, em nós consecutivos, com o mesmo termo. O segundo
    // foi composto no fixture; recompensas/receipts continuam os do autor.
    const def = { ...i0.def, nos: i0.def.nos.map(n => n.id !== 'confirmar' ? n : { ...n,
      saidas: n.saidas.flatMap(e => e.id !== 'devolver' ? [e] : [
        { ...e, desafio: { lingua: 'de', modalidade: 'ler' as const, alvo: 'confirmar' } },
        { ...e, id: 'devolver-ajuda', assistida: true, desafio: { lingua: 'de', modalidade: 'ler' as const, alvo: 'confirmar' } },
      ]) }) }
    const i = plano({ ...i0, def, falas: [...i0.falas, { ...linha, id: 'devolver' }] })
    expect(cleanInstancia(i)).not.toBeNull()
    let w = transicao(mundo(i), i.id, 'aceitar', DIA, 1).estado
    const extra = { tentativas: 1, unidades: linha.nivel.A0.ensina }
    let r = jogar(w, i.id, i.def.inicio, 'pista-ajuda', DIA, T, recursos(), {}, extra)
    expect(r.ok).toBe(true)
    w = r.estado
    r = jogar(w, i.id, 'confirmar', 'devolver', DIA, T + 1000, recursos(), {}, extra)
    expect(r.ok).toBe(true)
    const s = await persistirDiretor(null, r.estado, recursos())
    const termos = s.estado.instancias[0].evidencias.filter(e => !!e.termo)
    expect(termos).toHaveLength(1)
    expect(termos[0]).toMatchObject({ t: T, evidencia: { tipo: 'assistida', edge: 'pista-ajuda' } })
    const recarregada = await carregarDiretor()
    expect(recarregada.instancias[0].evidencias).toHaveLength(3)
    expect((await readEvents('de', 'roleplay_turn')).filter(e => !!e.meta?.termo)).toHaveLength(1)
  })

  it('reservas persistidas, concorrência, falhas e recarga respeitam o teto e não repetem tentativa', async () => {
    vi.mocked(askJSON).mockResolvedValue({ recompensa: 99 })
    const s = await persistirDiretor(null, mundo(...Array.from({ length: MAX_CHAMADAS_DIA + 1 }, (_, n) => cena(n + 1))), recursos())
    await Promise.all([preGerarLote(s.estado), preGerarLote(s.estado), enriquecerSobDemanda(s.estado.instancias[0])])
    expect(askJSON).toHaveBeenCalledTimes(MAX_CHAMADAS_DIA)
    expect(await db.get(ORCAMENTO_NARRADOR)).toMatchObject({ dia: DIA, chamadas: MAX_CHAMADAS_DIA })
    const reload = await carregarDiretor()
    await preGerarLote(reload)
    expect(askJSON).toHaveBeenCalledTimes(MAX_CHAMADAS_DIA)
    const antes = reload, i = reload.instancias[0]
    const s2 = await persistirDiretor(antes, transicao(antes, i.id, 'aceitar', DIA, 1).estado, recursos())
    expect(s2.estado.instancias[0].texto).toBe('bolso')
    expect(await db.get(cachePath(i))).toMatchObject({ estado: 'bolso' })
    // No dia seguinte só a aceita ainda não tentada pode usar a nova cota.
    const ultima = s2.estado.instancias.at(-1)!
    const aceito = await persistirDiretor(s2.estado, transicao(s2.estado, ultima.id, 'aceitar', DIA, 1).estado, recursos())
    vi.setSystemTime(T + 86_400_000)
    await preGerarLote(aceito.estado)
    expect(askJSON).toHaveBeenCalledTimes(MAX_CHAMADAS_DIA + 1)
    expect(await db.get(ORCAMENTO_NARRADOR)).toMatchObject({ dia: '2026-12-06', chamadas: 1 })
    vi.setSystemTime(T)
    await preGerarLote(aceito.estado)
    expect(askJSON).toHaveBeenCalledTimes(MAX_CHAMADAS_DIA + 1)
  })

  it('resposta atrasada não bloqueia aceite/jogo nem reescreve uma cena já percorrida', async () => {
    const s = await persistirDiretor(null, mundo(cena()), recursos()), i = s.estado.instancias[0]
    let resolver: (x: Narrativa) => void = () => { throw new Error('sem chamada') }
    vi.mocked(askJSON).mockImplementation(() => new Promise(resolve => { resolver = resolve }))
    const lote = enriquecerSobDemanda(i)
    await vi.waitFor(() => expect(askJSON).toHaveBeenCalledTimes(1))
    const aceito = await persistirDiretor(s.estado, transicao(s.estado, i.id, 'aceitar', DIA, 1).estado, recursos())
    expect(aceito.estado.instancias[0].texto).toBe('bolso')
    const r = jogar(aceito.estado, i.id, i.def.inicio, 'aviso', DIA, T, recursos(), {})
    expect(r.ok).toBe(true)
    const final = await persistirDiretor(aceito.estado, r.estado, recursos())
    expect(final.recursos.inv.items.euro).toBe(1)
    resolver(resposta(dados(vi.mocked(askJSON).mock.calls[0][0])))
    await lote
    const reload = await carregarDiretor()
    expect(reload.instancias[0].texto).toBe('bolso')
    expect(reload.instancias[0].estado).toBe('concluida')
    expect(reload.instancias[0].run.terminada).toBe(true)
  })

  it('gatilho real de persistência agenda lote ocioso, aceite dispara pedido sem aguardar callback idle', async () => {
    const callbacks: (() => void)[] = []
    vi.stubGlobal('document', { visibilityState: 'visible', addEventListener: vi.fn() })
    vi.stubGlobal('window', { requestIdleCallback: (f: () => void) => callbacks.push(f) })
    const s = await persistirDiretor(null, mundo(cena()), recursos()), i = s.estado.instancias[0]
    expect(callbacks).toHaveLength(1)
    expect(askJSON).not.toHaveBeenCalled()
    const a = await persistirDiretor(s.estado, transicao(s.estado, i.id, 'aceitar', DIA, 1).estado, recursos())
    expect(a.estado.instancias[0].texto).toBe('bolso')
    await vi.waitFor(async () => expect(await db.get(cachePath(i))).toMatchObject({ estado: 'aprovado' }))
    expect(askJSON).toHaveBeenCalledTimes(1)
    // O idle posterior usa o mesmo selo/cota; não repete o pedido.
    callbacks.shift()!()
    await vi.waitFor(async () => expect(await db.get(ORCAMENTO_NARRADOR)).toMatchObject({ chamadas: 1 }))
    const reload = await carregarDiretor()
    const salvo = await persistirDiretor(reload, reload, recursos())
    expect(salvo.estado.instancias[0].texto).toBe('narrador')
    expect(askJSON).toHaveBeenCalledTimes(1)
  })
})
