import { describe, expect, it } from 'vitest'
import { applyOp, count, emptyInventory, type Inventory, type OpResult } from '../items'
import { emptyCasa, ondeEsta, desmontarMovel, mudar, montarMovel } from '../casa'
import { registrar, cleanProvenance } from '../provenance'
import { cleanInventory } from '../save'
import { WORLD_CATALOG as CAT, WORLD_NPCS, storyOf } from '../stories'
import { lembrar, emptyWorld } from '../bonds'
import { iso } from '../calendar'
import { BREZEL, CANECA, LUPA, RECIBO, FICHAS_FREIBURG, OFERTAS_FREIBURG } from '../packs/objetos-freiburg'
import { acoesDoItem, agir, comprarObjeto, opDaAcao, opDaCompra, viuInscricao } from './acoes'
import { cleanHistorico, HIST_MAX, historicoDoItem, reconciliarHistorico, registrarOperacao } from './historico'
import { fichaDe, objetosDoLugar, colecoesDoItem, origensDoItem, tipoOrigem, textoNoNivel } from './fichas'

const dia = new Date(2026, 11, 5, 12)
const verao = new Date(2026, 6, 22, 11)
const ok = (r: OpResult) => { if (r.ok === false) throw new Error(r.motivo); return r.inv }
const seed = (items: Record<string, number>) => ok(applyOp(emptyInventory(), { id: 'seed', kind: 'obter', add: items }, CAT))
const buy = (inv: Inventory, item: string, data = dia, reprise = false) => comprarObjeto(inv, CAT, item, opDaCompra(inv, item, iso(data)), data, reprise)

describe('fichas e catálogo do mundo', () => {
  it('reusa IDs de evento/quest; oferece as cinco categorias com no máximo 5 termos contextualizados', () => {
    expect(Object.keys(FICHAS_FREIBURG).length).toBeGreaterThanOrEqual(6)
    expect(new Set(Object.values(FICHAS_FREIBURG).map(f => f.categoria)).size).toBe(5)
    for (const [id, f] of Object.entries(FICHAS_FREIBURG)) {
      expect(CAT.get(id), id).toBeDefined()
      expect(f.A1.texto).not.toBe(f.B1.texto)
      expect(f.A1.pt && f.B1.pt && f.cultura && f.funcao).toBeTruthy()
      expect(f.termos.length).toBeGreaterThan(0)
      expect(f.termos.length).toBeLessThanOrEqual(5)
      for (const t of f.termos) {
        expect(t.lema && t.sentido && t.glosa && t.traducao).toBeTruthy()
        expect(t.frase).toContain(t.forma)
      }
      expect(textoNoNivel(f, 'A0')).toBe(f.A1)
      expect(textoNoNivel(f, 'B2.1')).toBe(f.B1)
    }
    expect(CAT.get(CANECA)!.unico).toBe(true)
    for (const o of OFERTAS_FREIBURG) {
      expect(CAT.has(o.item) && CAT.has(o.recibo) && !!WORLD_NPCS[o.npc]).toBe(true)
      expect(o.preco).toBeGreaterThan(0)
    }
  })
  it('fallback não inventa termos; coleções e interface de leitura existentes', () => {
    const item = CAT.get('carte-ouest')!
    const f = fichaDe(item)
    expect(f.lingua).toBe('fr')
    expect(f.A1).toEqual({ texto: item.nome, pt: item.glosa })
    expect(f.termos).toEqual([])
    expect(colecoesDoItem(item.id).map(c => c.id)).toContain('mapa-breisgau')
    expect(objetosDoLugar('baeckerei').map(o => o.item)).toEqual([BREZEL])
    const ofertas = objetosDoLugar('weihnachtsmarkt')
    expect(ofertas.map(o => o.item)).toEqual([CANECA])
    expect(objetosDoLugar('inexistente')).toEqual([])
    expect(ofertas[0]).not.toBe(OFERTAS_FREIBURG[1])
  })
})

describe('posse e transações de Freiburg', () => {
  it('compra com euro e recibo na mesma operação; repetição e segundo exemplar único não cobram', () => {
    const initial = seed({ euro: 20 })
    const b = buy(initial, CANECA)
    const inv = ok(b.resultado)
    expect(inv.items).toEqual({ euro: 14, [CANECA]: 1, [RECIBO]: 1 })
    const id = opDaCompra(initial, CANECA, iso(dia))
    const repetir = comprarObjeto(inv, CAT, CANECA, id, dia)
    expect(repetir.resultado).toEqual({ ok: true, inv, repetida: true })
    const outra = buy(inv, CANECA)
    expect(outra.resultado.ok).toBe(false)
    expect(outra.resultado.inv).toBe(inv)
    expect(b.origem).toMatchObject({ quando: '2026-12-05', lugar: 'Weihnachtsmarkt · Rathausplatz', com: 'freiburg-frau-vogt', evento: 'weihnachtsmarkt' })
    const prov = registrar({}, initial, inv, CAT, b.origem!)
    expect(prov[CANECA]).toEqual(b.origem)
    expect(prov[RECIBO]).toEqual(b.origem)
    expect(tipoOrigem(prov[CANECA])).toBe('evento')
    const hist = registrarOperacao([], initial, inv, b.contexto, prov)
    expect(origensDoItem(CANECA, prov[CANECA], fichaDe(CAT.get(CANECA)!), hist)).toEqual(new Set(['evento', 'loja']))
    const segunda = buy(inv, BREZEL)
    const segundoInv = ok(segunda.resultado)
    const historico = registrarOperacao(hist, inv, segundoInv, segunda.contexto, prov)
    expect(origensDoItem(RECIBO, prov[RECIBO], fichaDe(CAT.get(RECIBO)!), historico)).toEqual(new Set(['evento', 'loja']))
  })
  it('saldo insuficiente não altera nada, nem cria recibo ou histórico; reprise explícita fora da janela', () => {
    const inv = seed({ euro: 1 })
    const r = buy(inv, BREZEL)
    expect(r.resultado.ok).toBe(false)
    expect(r.resultado.inv).toBe(inv)
    expect(registrarOperacao([], inv, inv, r.contexto, {})).toHaveLength(inv.ops.length)
    const rico = seed({ euro: 20 })
    expect(buy(rico, CANECA, verao).resultado.ok).toBe(false)
    const reprise = buy(rico, CANECA, verao, true)
    expect(reprise.resultado.ok).toBe(true)
    expect(reprise.origem!.titulo).toContain('reprise')
    expect(reprise.origem!.quando).toBe('2026-07-22')
  })
  it('consome ou entrega uma unidade; vínculo real e reenvio idempotente, não paga euro/XP', () => {
    const before = seed({ euro: 10, [BREZEL]: 2 })
    const casa = emptyCasa()
    const op = opDaAcao(before, BREZEL, 'entregar')
    const ef = agir(before, CAT, casa, BREZEL, { acao: 'entregar', titulo: '' }, op, dia)
    const after = ok(ef.resultado)
    expect(count(after, BREZEL)).toBe(1)
    expect(count(after, 'euro')).toBe(10)
    expect(ef.lembrar).toEqual({ npc: 'frau-keller', fato: 'freiburg-brezel-presente' })
    const world = lembrar(emptyWorld(), ef.lembrar!.npc, ef.lembrar!.fato)
    expect(world.bonds['frau-keller'].memoria.map(m => m.fato)).toContain(ef.lembrar!.fato)
    expect(agir(after, CAT, casa, BREZEL, { acao: 'entregar', titulo: '' }, op, dia).resultado).toEqual({ ok: true, inv: after, repetida: true })
    const usar = agir(after, CAT, casa, BREZEL, { acao: 'usar', titulo: '' }, opDaAcao(after, BREZEL, 'usar'), dia)
    expect(count(ok(usar.resultado), BREZEL)).toBe(0)
  })
  it('expor e recolher preservam a posse; a lupa desbloqueia inscrição sem desaparecer', () => {
    const inv = seed({ [CANECA]: 1, [LUPA]: 1, [BREZEL]: 1 })
    const casa = emptyCasa()
    const exp = agir(inv, CAT, casa, CANECA, { acao: 'expor', titulo: '', lugar: 'regal' }, opDaAcao(inv, CANECA, 'expor'), dia)
    const i2 = ok(exp.resultado)
    expect(count(i2, CANECA)).toBe(1)
    expect(ondeEsta(exp.casa!, CANECA)).toBe('regal')
    expect(acoesDoItem(i2, CAT, BREZEL, exp.casa!, 0).find(x => x.acao === 'expor')?.motivo).toBeTruthy()
    const recolher = agir(i2, CAT, exp.casa!, CANECA, { acao: 'recolher', titulo: '' }, opDaAcao(i2, CANECA, 'recolher'), dia)
    expect(ondeEsta(recolher.casa!, CANECA)).toBeNull()
    const i3 = ok(recolher.resultado)
    const lupa = agir(i3, CAT, casa, LUPA, { acao: 'usar', titulo: '' }, opDaAcao(i3, LUPA, 'usar'), dia)
    expect(viuInscricao(ok(lupa.resultado))).toBe(true)
    expect(count(ok(lupa.resultado), LUPA)).toBe(1)
    expect(viuInscricao(cleanInventory(JSON.parse(JSON.stringify(lupa.resultado.inv))))).toBe(true)
  })
  it('protegido não sai por venda, descarte ou entrega indevida; venda usa caminho original e não repete', () => {
    const inv = seed({ 'pao-form': 1, 'loot-pfennig': 2 })
    const casa = emptyCasa()
    expect(agir(inv, CAT, casa, 'pao-form', { acao: 'vender', titulo: '' }, opDaAcao(inv, 'pao-form', 'vender'), dia).resultado.ok).toBe(false)
    expect(agir(inv, CAT, casa, 'pao-form', { acao: 'entregar', titulo: '' }, opDaAcao(inv, 'pao-form', 'entregar'), dia).resultado.ok).toBe(false)
    expect(applyOp(inv, { id: 'x', kind: 'descartar', remove: { 'pao-form': 1 } }, CAT).inv).toBe(inv)
    const id = opDaAcao(inv, 'loot-pfennig', 'vender')
    const sale = agir(inv, CAT, casa, 'loot-pfennig', { acao: 'vender', titulo: '' }, id, dia, 1)
    const next = ok(sale.resultado)
    expect(next.items).toEqual({ 'pao-form': 1, 'loot-pfennig': 1, euro: 6 })
    expect(agir(next, CAT, casa, 'loot-pfennig', { acao: 'vender', titulo: '' }, id, dia, 1).resultado.inv).toBe(next)
  })
})

describe('ledger', () => {
  it('grava deltas reais, idempotente e preservado no round-trip de save/reload', () => {
    const before = seed({ euro: 12 })
    const ef = buy(before, CANECA)
    const after = ok(ef.resultado)
    const prov = registrar({}, before, after, CAT, ef.origem!)
    const hist = registrarOperacao([], before, after, ef.contexto, prov)
    const l = historicoDoItem(hist, CANECA)[0]
    expect(l).toMatchObject({ id: after.ops.at(-1), acao: 'comprar', quando: '2026-12-05', saiu: { euro: 6 }, entrou: { [CANECA]: 1, [RECIBO]: 1 }, evento: 'weihnachtsmarkt', com: 'freiburg-frau-vogt' })
    expect(registrarOperacao(hist, after, after, ef.contexto, prov)).toBe(hist)
    const reload = cleanHistorico(JSON.parse(JSON.stringify(hist)))
    const i = cleanInventory(JSON.parse(JSON.stringify(after)))
    const p = cleanProvenance(JSON.parse(JSON.stringify(prov)))
    expect(reconciliarHistorico(reload, i, p)).toBe(reload)
    expect(historicoDoItem(reload, CANECA)[0]).toMatchObject(l)
    expect(p[CANECA]).toMatchObject(ef.origem!)
  })
  it('não reinventa data de quest; recupera IDs e procedência registrada', () => {
    const astro = storyOf('astro-noite', 'A0')!.def
    const astroNode = astro.nos.find(n => n.saidas.some(e => e.dar?.['astro-mondfoto']))!
    const fasnet = storyOf('festival-fasnet', 'A0')!.def
    const fasnetNode = fasnet.nos.find(n => n.saidas.some(e => e.dar?.['festival-plakette']))!
    const prov = {
      'astro-mondfoto': { quando: '2026-11-25', quest: astro.id, titulo: astro.titulo, lugar: astroNode.lugar, regiao: astroNode.regiao },
      'festival-plakette': { quando: '2026-02-10', quest: fasnet.id, titulo: fasnet.titulo, lugar: fasnetNode.lugar, regiao: fasnetNode.regiao },
    }
    const inv = { items: { 'astro-mondfoto': 1, 'festival-plakette': 1 }, ops: ['quest:astro-noite@1:astro-mondfoto', 'quest:festival-fasnet@1:festival-fim'] }
    const hist = reconciliarHistorico([], inv, prov)
    expect(hist.map(l => l.quest)).toEqual(['astro-noite', 'festival-fasnet'])
    expect(tipoOrigem(prov['astro-mondfoto'])).toBe('quest')
    expect(tipoOrigem(prov['festival-plakette'])).toBe('evento')
    expect(hist.every(l => l.recuperado)).toBe(true)
    expect(hist[0]).toMatchObject({ entrou: { 'astro-mondfoto': 1 }, quando: '2026-11-25', lugar: astroNode.lugar })
    expect(hist[1]).toMatchObject({ entrou: { 'festival-plakette': 1 }, quando: '2026-02-10', lugar: fasnetNode.lugar })
    expect(reconciliarHistorico([], inv, {})[0].quando).toBeUndefined()
  })
  it('clean descarta dados inválidos/duplicados; limite não traz operações antigas de volta', () => {
    const inv = { items: {}, ops: Array.from({ length: HIST_MAX + 30 }, (_, i) => 'op:' + i) }
    const hist = reconciliarHistorico([], inv, {})
    expect(hist).toHaveLength(HIST_MAX)
    expect(hist[0].id).toBe('op:30')
    const clean = cleanHistorico([null, {}, { id: 'bad', acao: 'inventada' }, ...hist, hist[0]])
    expect(clean).toHaveLength(HIST_MAX)
    expect(reconciliarHistorico(clean, inv, {})).toBe(clean)
    const dirty = cleanHistorico([{ id: 'x', acao: 'obter', quando: 'ontem', entrou: { bom: 2, ruim: -1, decimal: 1.5 }, saiu: null }])
    expect(dirty[0].quando).toBeUndefined()
    expect(dirty[0].entrou).toEqual({ bom: 2 })
    expect(dirty[0].saiu).toEqual({})
  })
  it('cleanInventory tolera dados corrompidos; item único ou protegido não duplica nem some em casa/ações', () => {
    expect(cleanInventory({ items: null, ops: [] })).toEqual(emptyInventory())
    expect(cleanInventory({ items: ['x'], ops: [] })).toEqual(emptyInventory())
    expect(cleanInventory({ items: { euro: Infinity, [CANECA]: -3, [BREZEL]: 2.9 }, ops: ['a', 1] })).toEqual({ items: { [BREZEL]: 2 }, ops: ['a'] })
    const inv0 = seed({ 'lanterna-vermelha': 1, [CANECA]: 1, [LUPA]: 1, 'casa-movel-regalbrett': 1 })
    // Tentar obter novamente item único nunca duplica acima de 1.
    const dup = ok(applyOp(inv0, { id: 'obter-de-novo', kind: 'obter', add: { 'lanterna-vermelha': 2, [CANECA]: 3, [LUPA]: 2 } }, CAT))
    expect(count(dup, 'lanterna-vermelha')).toBe(1)
    expect(count(dup, CANECA)).toBe(1)
    expect(count(dup, LUPA)).toBe(1)
    // Protegido não sai em vender nem descartar.
    for (const kind of ['vender', 'descartar'] as const) {
      expect(applyOp(dup, { id: 'tentativa-' + kind, kind, remove: { 'lanterna-vermelha': 1 } }, CAT).ok).toBe(false)
    }
    // Expor num móvel e desmontar/mudar preserva a posse intacta no inventário.
    const c1 = montarMovel(emptyCasa(), dup, 'casa-movel-regalbrett')
    expect(c1.ok).toBe(true)
    if (!c1.ok) return
    const exp = agir(dup, CAT, c1.st, 'lanterna-vermelha', { acao: 'expor', titulo: '', lugar: 'regalbrett' }, opDaAcao(dup, 'lanterna-vermelha', 'expor'), dia)
    expect(exp.resultado.ok && exp.casa).toBeTruthy()
    if (!exp.resultado.ok || !exp.casa) return
    const desmontada = desmontarMovel(exp.casa, 'casa-movel-regalbrett')
    expect(ondeEsta(desmontada, 'lanterna-vermelha')).toBeNull()
    expect(count(exp.resultado.inv, 'lanterna-vermelha')).toBe(1)
    const mudada = mudar(exp.casa, exp.resultado.inv, 'wg')
    expect(mudada.ok).toBe(true)
    expect(count(exp.resultado.inv, 'lanterna-vermelha')).toBe(1)
  })
})
