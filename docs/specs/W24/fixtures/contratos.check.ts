// Confere as fixtures de docs/specs/W24/contratos-exploracao-complemento.md contra os invariantes escritos
// no documento e contra o código atual de XP e trilhas. Não faz parte do app nem do `npm run check`.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { validateEvent, makeEvent, type EventInput, type LearningEvent } from '../../../../src/lib/events'
import { xpFor, xpLedger } from '../../../../src/lib/game/economy'
import { evidence as trackEvidence, missionSpeak } from '../../../../src/lib/game/tracks'
import { evidence as levelEvidence } from '../../../../src/lib/game/levels'
import { fromEvents } from '../../../../src/lib/mastery/evidence'
import { LANGS, LEVELS } from '../../../../src/lib/languages'
import { cefrNum, cefrName } from '../../../../src/lib/cefr/estimate'

const load = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'))
const cat = new Map<string, any>(load('catalogo.exemplo.json').itens.map((d: any) => [d.id, d]))
const inv = load('inventory.exemplo.json')
const recipe = load('recipe.exemplo.json')
const craft = load('craft.exemplo.json')
const BANDS = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2']

type Qty = Record<string, number>
/** Projeção do razão: o inventário é a soma dos lançamentos (INV-3). */
function fold(ledger: { add?: Qty; remove?: Qty }[]): Qty {
  const q: Qty = {}
  for (const l of ledger) {
    for (const [id, n] of Object.entries(l.remove || {})) q[id] = (q[id] || 0) - n
    for (const [id, n] of Object.entries(l.add || {})) q[id] = (q[id] || 0) + n
  }
  for (const id of Object.keys(q)) if (q[id] === 0) delete q[id]
  return q
}
const held = (i: any): Qty => ({ ...i.stacks, ...Object.fromEntries(Object.keys(i.uniques).map(id => [id, 1])) })

/** Fabricação de referência do contrato Recipe v1: tudo ou nada, idempotente pela chave (R-1, R-2). */
function fabricar(i: any, r: any, cmd: any): { ok: boolean; inv: any; repetida?: boolean; motivo?: string } {
  if (i.ledger.some((l: any) => l.op === cmd.key)) return { ok: true, inv: i, repetida: true }
  if (cmd.expectedRev !== i.rev) return { ok: false, inv: i, motivo: 'revisão diferente da esperada' }
  if (cmd.recipe !== r.id || cmd.recipeVersion !== r.version) return { ok: false, inv: i, motivo: 'receita ou versão diferente' }
  const have = held(i)
  for (const x of r.insumos) if ((have[x.item] || 0) < x.qtd) return { ok: false, inv: i, motivo: `falta ${x.item}` }
  const remove: Qty = {}, add: Qty = {}
  for (const x of r.insumos) if (x.consome) remove[x.item] = x.qtd
  for (const x of r.produto) add[x.item] = x.qtd
  const stacks: Qty = { ...i.stacks }
  for (const [id, n] of Object.entries(remove)) { stacks[id] -= n; if (stacks[id] === 0) delete stacks[id] }
  for (const [id, n] of Object.entries(add)) stacks[id] = (stacks[id] || 0) + n
  const rev = i.rev + 1
  return { ok: true, inv: { ...i, rev, stacks, ledger: [...i.ledger, { op: cmd.key, rev, kind: 'usar', t: cmd.t, remove, add }] } }
}

describe('Inventory v1', () => {
  it('quantidades inteiras positivas e ids do catálogo (INV-1)', () => {
    for (const [id, n] of Object.entries(held(inv))) { expect(cat.has(id), id).toBe(true); expect(Number.isInteger(n) && (n as number) > 0, id).toBe(true) }
  })
  it('único fica em uniques, empilhável em stacks, nunca nos dois (INV-2)', () => {
    for (const id of Object.keys(inv.stacks)) { expect(cat.get(id).unico, id).toBeFalsy(); expect(inv.uniques[id]).toBeUndefined() }
    for (const [id, u] of Object.entries<any>(inv.uniques)) { expect(cat.get(id).unico, id).toBe(true); expect(u.protegido).toBe(!!cat.get(id).protegido) }
  })
  it('o inventário é a soma do razão: nada some, nada se duplica (INV-3)', () => {
    expect(fold(inv.ledger)).toEqual(held(inv))
  })
  it('cada operação entra uma vez e a revisão só cresce (INV-4, INV-9)', () => {
    const ops = inv.ledger.map((l: any) => l.op)
    expect(new Set(ops).size).toBe(ops.length)
    expect(inv.ledger.map((l: any) => l.rev)).toEqual(inv.ledger.map((_: any, k: number) => k + 1))
    expect(inv.rev).toBe(inv.ledger.length)
  })
  it('item protegido nunca sai por venda nem descarte, e cada único aponta para o lançamento que o trouxe (INV-5, INV-6)', () => {
    for (const l of inv.ledger) if (l.kind === 'vender' || l.kind === 'descartar') for (const id of Object.keys(l.remove || {})) expect(cat.get(id).protegido, id).toBeFalsy()
    for (const [id, u] of Object.entries<any>(inv.uniques)) expect(inv.ledger.find((l: any) => l.op === u.op)?.add?.[id], id).toBe(1)
  })
})

describe('Recipe v1', () => {
  it('insumos e produto existem no catálogo e a receita não cria o próprio insumo (R-3, R-5)', () => {
    for (const x of [...recipe.insumos, ...recipe.produto]) { expect(cat.has(x.item), x.item).toBe(true); expect(Number.isInteger(x.qtd) && x.qtd > 0).toBe(true) }
    const ins = new Set(recipe.insumos.map((x: any) => x.item))
    for (const p of recipe.produto) expect(ins.has(p.item)).toBe(false)
  })
  it('não consome item protegido (R-4)', () => {
    for (const x of recipe.insumos) if (x.consome) expect(cat.get(x.item).protegido, x.item).toBeFalsy()
  })
  it('fabrica de uma vez e bate com o esperado da fixture (R-1)', () => {
    const r = fabricar(inv, recipe, craft.comando)
    expect(r.ok).toBe(true)
    expect(r.inv.rev).toBe(craft.esperado.rev)
    expect(r.inv.stacks).toEqual(craft.esperado.stacks)
    expect(Object.keys(r.inv.uniques)).toEqual(craft.esperado.uniquesMantidos)
    expect(r.inv.ledger.at(-1)).toEqual(craft.esperado.lancamento)
    expect(fold(r.inv.ledger)).toEqual(held(r.inv))
  })
  it('repetir o comando não fabrica de novo (R-2)', () => {
    const a = fabricar(inv, recipe, craft.comando)
    const b = fabricar(a.inv, recipe, craft.comando)
    expect(b.repetida).toBe(true)
    expect(b.inv).toBe(a.inv)
  })
  it('sem insumo, nada muda (R-1)', () => {
    const pobre = { ...inv, stacks: { ...inv.stacks, holzleiste: 1 } }
    const r = fabricar(pobre, recipe, craft.comando)
    expect(r.ok).toBe(false)
    expect(r.inv).toBe(pobre)
  })
  it('revisão velha é recusada sem efeito (INV-9)', () => {
    const r = fabricar(inv, recipe, { ...craft.comando, key: 'craft:rahmen-bauen@1:outra', expectedRev: 4 })
    expect(r.ok).toBe(false)
    expect(r.inv).toBe(inv)
  })
})

describe('LanguageProfile v1', () => {
  const tr = load('profile.tr-iniciante.json'), fr = load('profile.fr-intermediario.json')
  it.each([['tr', tr], ['fr', fr]])('%s: idioma do catálogo, faixas válidas e nível declarado no tipo Level', (_n, p: any) => {
    expect(LANGS.some(l => l.code === p.lang)).toBe(true)
    expect(p.script).toBe(LANGS.find(l => l.code === p.lang)!.script)
    expect(p.v).toBe(1)
    expect(BANDS).toContain(p.band)
    for (const m of ['read', 'listen', 'speak', 'write']) expect(BANDS, m).toContain(p.byModality[m])
    if (p.declared.level !== null) expect(LEVELS).toContain(p.declared.level)
  })
  it('iniciante absoluto: A0 em tudo, sem dados e com todos os apoios (LP-2, LP-3)', () => {
    expect(tr.absoluteBeginner).toBe(true)
    expect(tr.band).toBe('A0')
    expect(new Set(Object.values(tr.byModality))).toEqual(new Set(['A0']))
    expect(tr.confidence).toBe('sem_dados')
    for (const s of ['instrucao_pt', 'glosa', 'traducao', 'audio_lento', 'modelo', 'opcoes']) expect(tr.supports).toContain(s)
  })
  it('nenhuma modalidade passa do nível declarado; medida objetiva mais baixa reduz a carga (LP-4)', () => {
    const top = cefrNum(fr.declared.level)
    for (const b of Object.values<string>(fr.byModality)) expect(cefrNum(b)).toBeLessThanOrEqual(top)
    expect(fr.byModality.listen).toBe(cefrName(fr.measured.escuta.x))
    expect(fr.byModality.read).toBe('B1')
    expect(fr.absoluteBeginner).toBe(false)
  })
  it('o código de hoje perde o A0 ao formatar: cefrNum("A0") = 0,5 e cefrName devolve A1', () => {
    expect(cefrNum('A0')).toBe(0.5)
    expect(cefrName(cefrNum('A0'))).toBe('A1')
  })
})

describe('LearningEvidence v1 e o log W01', () => {
  const ind = load('evidence.independente.json'), ass = load('evidence.assistida.json')
  const ev = (x: any): LearningEvent => makeEvent(x.evento as EventInput, x.evento.lang, x.evento.t)
  it.each([['independente', ind], ['assistida', ass]])('%s: o evento derivado é um LearningEvent válido, no idioma da interação', (_n, x: any) => {
    const e = ev(x)
    expect(validateEvent(e, x.evidencia.lang)).toEqual([])
    expect(e.id).toBe(x.evidencia.id)
    expect(e.item).toBe(x.evidencia.unit)
    expect(e.meta?.mode).toBe(x.evidencia.mode)
  })
  it('maestria só com modo independente, sem apoio que toque o alvo (LE-1, LE-2)', () => {
    for (const x of [ind, ass]) {
      const h = x.evidencia.help
      const independente = !h.assistedEdge && !h.touchedTarget && h.supports.length === 0 && h.max <= 3
      expect(x.evidencia.mode === 'independent').toBe(independente)
      expect(x.evidencia.mastery).toBe(x.evidencia.mode === 'independent' && x.evidencia.result === 'ok')
    }
  })
  it('evidência assistida não paga XP de maestria, não conta na trilha Falar e não vira domínio (LE-1 no código atual)', () => {
    const e = ev(ass)
    expect(e.result).toBe('done')
    expect(xpFor(e)).toBe(0)
    expect(xpLedger([e]).total).toBe(0)
    expect(missionSpeak(e)).toBe(false)
    expect(trackEvidence({ cards: [], events: [e], inputHours: 0 }).falar).toBe(0)
    expect(levelEvidence([e]).total).toBe(0)
    expect(fromEvents([e], { lemmaOfCard: () => undefined })).toEqual([])
  })
  it('a assistida não ocupa a 1ª tentativa do dia: a independente posterior do mesmo alvo ainda paga', () => {
    const a = ev(ass)
    const depois: LearningEvent = { ...a, id: 'rpg-at-depois', t: a.t + 60_000, result: 'ok', hints: undefined, meta: { rpg: 1, mode: 'independent', help: 0, band: 'A0', quest: 'fixture-tr-cay@1', edge: 'pedir-cay' } }
    delete (depois as any).hints
    expect(xpLedger([a, depois]).total).toBe(xpFor(depois))
    expect(xpFor(depois)).toBeGreaterThan(0)
  })
  it('a independente paga como 1ª tentativa sem pista e o reenvio com o mesmo id não paga de novo no dia', () => {
    const e = ev(ind)
    expect(xpFor(e)).toBe(10)
    expect(xpLedger([e, { ...e }]).total).toBe(10)
  })
  it('o que o contrato evita: o mesmo ato assistido gravado como acerto com pista pagaria XP hoje', () => {
    const errado: LearningEvent = { ...ev(ass), result: 'ok' }
    expect(xpFor(errado)).toBeGreaterThan(0)
  })
})

describe('DirectorQuest v1 (RPG-21)', () => {
  const dq = load('director-quest.exemplo.json')
  const nodes = new Map<string, any>(dq.graph.nos.map((n: any) => [n.id, n]))
  const edges = dq.graph.nos.flatMap((n: any) => n.saidas.map((e: any) => ({ ...e, de: n.id })))
  it('V-01/V-02: versão, ids únicos e mundo fechado', () => {
    expect(dq.v).toBe(1)
    expect(new Set(edges.map((e: any) => e.id)).size).toBe(edges.length)
    expect(nodes.size).toBe(dq.graph.nos.length)
    for (const e of edges) {
      expect(nodes.has(e.para), e.id).toBe(true)
      if (e.npc) expect(dq.entities.npcs).toContain(e.npc)
      for (const id of Object.keys({ ...e.requer, ...e.tomar, ...e.dar })) { expect(dq.entities.items).toContain(id); expect(cat.has(id), id).toBe(true) }
      if (e.challenge) expect(dq.challenges[e.challenge], e.id).toBeTruthy()
    }
    for (const n of dq.graph.nos) { expect(dq.locale.regions).toContain(n.regiao); expect(dq.entities.places).toContain(n.lugar) }
  })
  it('V-03: idiomas do catálogo de 25 e cada desafio num idioma declarado', () => {
    for (const l of dq.locale.langs) expect(LANGS.some(x => x.code === l), l).toBe(true)
    for (const c of Object.values<any>(dq.challenges)) expect(dq.locale.langs).toContain(c.lang)
  })
  it('V-04/V-05: todo final é alcançável e de todo nó se chega a um final, mesmo sem nenhum NPC', () => {
    const reach = (from: string, semNpc: boolean) => {
      const seen = new Set([from]), q = [from]
      while (q.length) for (const e of nodes.get(q.shift()!).saidas) if (!(semNpc && e.npc) && !seen.has(e.para)) { seen.add(e.para); q.push(e.para) }
      return seen
    }
    for (const f of dq.graph.fins) expect(reach(dq.graph.inicio, false).has(f), f).toBe(true)
    for (const n of reach(dq.graph.inicio, false)) expect(dq.graph.fins.some((f: string) => reach(n, true).has(f)), n).toBe(true)
  })
  it('V-07: todo fato pedido é revelado por alguma passagem', () => {
    const marca = new Set(edges.flatMap((e: any) => e.marca || []))
    for (const e of edges) for (const f of e.flags || []) expect(marca.has(f), f).toBe(true)
  })
  it('V-08: todo desafio tem passagem assistida para o mesmo destino', () => {
    for (const e of edges) if (e.challenge && !e.assistida) expect(edges.some((x: any) => x.assistida && x.de === e.de && x.para === e.para && x.challenge === e.challenge), e.id).toBe(true)
  })
  it('V-10: finais na região de casa', () => {
    for (const f of dq.graph.fins) expect(nodes.get(f).regiao).toBe(dq.locale.home)
  })
  it('V-13/V-14: as variantes cobrem as sete faixas sem sobra nem buraco e não mudam o grafo', () => {
    const all = dq.variants.flatMap((v: any) => v.bands)
    expect([...all].sort()).toEqual([...BANDS].sort())
    const naoFinais = dq.graph.nos.filter((n: any) => !dq.graph.fins.includes(n.id)).map((n: any) => n.id).sort()
    for (const v of dq.variants) {
      expect(Object.keys(v.nodes).sort()).toEqual(naoFinais)
      expect(Object.keys(v.edges).sort()).toEqual(edges.map((e: any) => e.id).sort())
      expect(Object.keys(v.challenges).sort()).toEqual(Object.keys(dq.challenges).sort())
      for (const n of Object.values<any>(v.nodes)) { expect(n.ajuda.length).toBe(6); expect(n.ajuda.every((t: string) => t.trim())).toBe(true) }
    }
  })
  it('V-15: a variante de iniciante absoluto traz instrução em português e glosa', () => {
    const a0 = dq.variants.find((v: any) => v.bands.includes('A0'))
    for (const c of Object.values<any>(a0.challenges)) { expect(c.supports).toContain('instrucao_pt'); expect(c.supports).toContain('glosa') }
  })
  it('V-16/V-17/V-19: dificuldade sem eixo linguístico, material com fonte e jogo sem chamada de LLM', () => {
    expect(Object.keys(dq.difficulty).sort()).toEqual(['mechanics', 'narrative'])
    const src = new Set(dq.sources.map((s: any) => s.id))
    for (const v of dq.variants) for (const c of Object.values<any>(v.challenges)) if (c.material) expect(src.has(c.material)).toBe(true)
    for (const s of dq.sources) if (s.kind === 'fato') { expect(s.url).toBeTruthy(); expect(s.refDate).toBeTruthy() }
    expect(dq.budget.llmCallsToPlay).toBe(0)
  })
})
