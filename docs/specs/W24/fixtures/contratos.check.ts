// Referência; a fonte da verdade é src/lib/rpg. Proposta de 12/2026, não implementada como está; onde divergir do código, vale o código.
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
type Origem = { regiao: string; npc?: string; lugar?: string; quest?: string; receita?: string }
type Lote = { op: string; qtd: number; origem: Origem }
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
const unico = (id: string) => !!cat.get(id)?.unico

/** Lotes abertos dos empilháveis (INV-11): cada entrada é um lote; cada saída diz de que lotes tirou (INV-12). */
function lotesAbertos(ledger: any[]): Record<string, Lote[]> {
  const lotes: Record<string, Lote[]> = {}
  for (const l of ledger) {
    for (const [id, n] of Object.entries<number>(l.remove || {})) {
      if (unico(id)) continue
      const refs: { op: string; qtd: number }[] = l.lotes?.[id] || []
      if (refs.reduce((s, r) => s + r.qtd, 0) !== n) throw new Error(`${l.op}: lotes de ${id} não somam ${n}`)
      for (const r of refs) {
        const lote = (lotes[id] || []).find(x => x.op === r.op)
        if (!lote || lote.qtd < r.qtd) throw new Error(`${l.op}: lote ${r.op} de ${id} sem saldo`)
        lote.qtd -= r.qtd
      }
    }
    for (const [id, n] of Object.entries<number>(l.add || {})) if (!unico(id)) (lotes[id] ||= []).push({ op: l.op, qtd: n, origem: l.origem })
  }
  for (const id of Object.keys(lotes)) { lotes[id] = lotes[id].filter(x => x.qtd > 0); if (!lotes[id].length) delete lotes[id] }
  return lotes
}

type Res = { ok: boolean; inv: any; repetida?: boolean; motivo?: string }
/** Aplicação de referência de um comando de inventário (Inventory v1): tudo ou nada, idempotente pelo `op`.
 *  Único entra e sai por `uniques`, empilhável por `stacks`; a saída de empilhável escolhe lotes (PEPS se o comando não disser). */
function aplicar(i: any, cmd: any): Res {
  if (i.ledger.some((l: any) => l.op === cmd.op)) return { ok: true, inv: i, repetida: true }
  if (cmd.expectedRev !== i.rev) return { ok: false, inv: i, motivo: 'revisão diferente da esperada' }
  const remove: Qty = cmd.remove || {}, add: Qty = cmd.add || {}
  for (const [id, n] of [...Object.entries(remove), ...Object.entries(add)]) {
    if (!cat.has(id)) return { ok: false, inv: i, motivo: `item desconhecido: ${id}` }
    if (!Number.isInteger(n) || n < 1 || (unico(id) && n !== 1)) return { ok: false, inv: i, motivo: `quantidade inválida de ${id}` }
  }
  const stacks: Qty = { ...i.stacks }, uniques: Record<string, any> = { ...i.uniques }, lotes: Record<string, { op: string; qtd: number }[]> = {}
  const abertos = lotesAbertos(i.ledger)
  let consumiuProtegido = false
  for (const [id, n] of Object.entries(remove)) {
    const def = cat.get(id)
    if (def.protegido && (cmd.kind === 'vender' || cmd.kind === 'descartar')) return { ok: false, inv: i, motivo: `${def.glosa} é item de missão` }
    if (def.unico) {
      if (!uniques[id]) return { ok: false, inv: i, motivo: `falta ${id}` }
      consumiuProtegido ||= uniques[id].protegido
      delete uniques[id]
      continue
    }
    if ((stacks[id] || 0) < n) return { ok: false, inv: i, motivo: `falta ${id}` }
    let refs: { op: string; qtd: number }[] = cmd.lotes?.[id]
    if (!refs) { // PEPS: o lote mais antigo sai primeiro
      refs = []
      let falta = n
      for (const l of abertos[id] || []) { if (!falta) break; const q = Math.min(falta, l.qtd); refs.push({ op: l.op, qtd: q }); falta -= q }
    }
    const ok = refs.reduce((s, r) => s + r.qtd, 0) === n && refs.every(r => r.qtd > 0 && ((abertos[id] || []).find(l => l.op === r.op)?.qtd || 0) >= r.qtd) && new Set(refs.map(r => r.op)).size === refs.length
    if (!ok) return { ok: false, inv: i, motivo: `lotes inválidos de ${id}` }
    lotes[id] = refs
    stacks[id] -= n
    if (stacks[id] === 0) delete stacks[id]
  }
  if (Object.keys(add).length && !cmd.origem?.regiao) return { ok: false, inv: i, motivo: 'entrada sem procedência' }
  for (const [id, n] of Object.entries(add)) {
    const def = cat.get(id)
    if (!def.unico) { stacks[id] = (stacks[id] || 0) + n; continue }
    if (uniques[id]) return { ok: false, inv: i, motivo: `${def.glosa} já está no inventário` }
    const vezes = i.ledger.filter((l: any) => l.kind !== 'recuperar' && l.add?.[id]).length
    uniques[id] = { iid: `${id}#${vezes + 1}`, op: cmd.op, t: cmd.t, origem: cmd.origem, protegido: !!def.protegido || (cmd.kind === 'usar' && consumiuProtegido) }
  }
  const rev = i.rev + 1
  const lanc: any = { op: cmd.op, rev, kind: cmd.kind, t: cmd.t }
  if (Object.keys(remove).length) lanc.remove = remove
  if (Object.keys(lotes).length) lanc.lotes = lotes
  if (Object.keys(add).length) { lanc.add = add; lanc.origem = cmd.origem }
  return { ok: true, inv: { ...i, rev, stacks, uniques, ledger: [...i.ledger, lanc] } }
}

/** Fabricação de referência do contrato Recipe v1: tudo ou nada, idempotente pela chave (R-1, R-2, R-9). */
function fabricar(i: any, r: any, cmd: any): Res {
  if (i.ledger.some((l: any) => l.op === cmd.key)) return { ok: true, inv: i, repetida: true }
  if (cmd.recipe !== r.id || cmd.recipeVersion !== r.version) return { ok: false, inv: i, motivo: 'receita ou versão diferente' }
  const onde = r.onde || cmd.onde
  if (!onde?.regiao) return { ok: false, inv: i, motivo: 'fabricação sem lugar' }
  const have = held(i)
  for (const x of r.insumos) if ((have[x.item] || 0) < x.qtd) return { ok: false, inv: i, motivo: `falta ${x.item}` }
  const remove: Qty = {}, add: Qty = {}
  for (const x of r.insumos) if (x.consome) remove[x.item] = x.qtd
  for (const x of r.produto) add[x.item] = x.qtd
  const origem: Origem = { regiao: onde.regiao, ...(onde.lugar ? { lugar: onde.lugar } : {}), ...(onde.npc ? { npc: onde.npc } : {}), receita: r.id }
  return aplicar(i, { op: cmd.key, kind: 'usar', expectedRev: cmd.expectedRev, t: cmd.t, remove, add, origem })
}
/** O que todo inventário devolvido tem de cumprir: INV-1, INV-2, INV-3, INV-6 (apontador), INV-9, INV-11. */
function coerente(i: any) {
  for (const [id, n] of Object.entries(held(i))) { expect(cat.has(id), id).toBe(true); expect(Number.isInteger(n) && (n as number) > 0, `${id}: ${n}`).toBe(true) }
  for (const id of Object.keys(i.stacks)) { expect(unico(id), id).toBe(false); expect(i.uniques[id]).toBeUndefined() }
  for (const [id, u] of Object.entries<any>(i.uniques)) {
    expect(unico(id), id).toBe(true)
    const l = i.ledger.find((x: any) => x.op === u.op)
    expect(l?.add?.[id], id).toBe(1)
    expect(u.origem).toEqual(l.origem)
  }
  expect(fold(i.ledger)).toEqual(held(i))
  expect(i.rev).toBe(i.ledger.length)
  for (const l of i.ledger) if (l.add) expect(l.origem?.regiao, l.op).toBeTruthy()
  const abertos = lotesAbertos(i.ledger)
  expect(Object.fromEntries(Object.entries(abertos).map(([id, ls]) => [id, ls.reduce((s, l) => s + l.qtd, 0)]))).toEqual(i.stacks)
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
  it('procedência por lote: toda entrada tem origem e os lotes abertos somam o que está em mãos (INV-11)', () => {
    coerente(inv)
    const ripas = lotesAbertos(inv.ledger).holzleiste
    expect(ripas.map(l => [l.qtd, l.origem.lugar || l.origem.npc])).toEqual([[2, 'werkstatt-hof'], [1, 'herr-brandt']])
    expect(lotesAbertos(inv.ledger).erdbeeren).toEqual([{ op: 'quest:piloto-mapa@1:pedido-yilmaz', qtd: 1, origem: inv.ledger[0].origem }])
  })
  it('a saída de empilhável tira do lote mais antigo, ou do lote que o comando nomeia (INV-12)', () => {
    const base = { kind: 'descartar', expectedRev: inv.rev, t: 1796401100000, remove: { holzleiste: 1 } }
    const peps = aplicar(inv, { ...base, op: 'descartar:holzleiste:1' })
    expect(peps.inv.ledger.at(-1).lotes).toEqual({ holzleiste: [{ op: 'obter:holzleiste:werkstatt-hof:1', qtd: 1 }] })
    const nomeado = aplicar(inv, { ...base, op: 'descartar:holzleiste:2', lotes: { holzleiste: [{ op: 'obter:holzleiste:herr-brandt:1', qtd: 1 }] } })
    expect(lotesAbertos(nomeado.inv.ledger).holzleiste.map(l => l.origem.lugar || l.origem.npc)).toEqual(['werkstatt-hof'])
    for (const r of [peps, nomeado]) coerente(r.inv)
    const tres = aplicar(inv, { ...base, op: 'descartar:holzleiste:3', remove: { holzleiste: 3 } })
    expect(tres.inv.ledger.at(-1).lotes.holzleiste).toEqual([{ op: 'obter:holzleiste:werkstatt-hof:1', qtd: 2 }, { op: 'obter:holzleiste:herr-brandt:1', qtd: 1 }])
    coerente(tres.inv)
  })
  it('lote sem saldo, lote de outro item ou entrada sem procedência: recusa sem efeito (INV-5, INV-11, INV-12)', () => {
    const base = { kind: 'descartar', expectedRev: inv.rev, t: 1796401100000, remove: { holzleiste: 2 } }
    for (const lotes of [[{ op: 'obter:holzleiste:herr-brandt:1', qtd: 2 }], [{ op: 'obter:glasscheibe:herr-brandt:1', qtd: 2 }], [{ op: 'obter:holzleiste:werkstatt-hof:1', qtd: 1 }]]) {
      const r = aplicar(inv, { ...base, op: 'descartar:x', lotes: { holzleiste: lotes } })
      expect(r.ok).toBe(false)
      expect(r.inv).toBe(inv)
    }
    const semOrigem = aplicar(inv, { op: 'obter:x', kind: 'obter', expectedRev: inv.rev, t: 1, add: { erdbeeren: 1 } })
    expect(semOrigem.ok).toBe(false)
    expect(semOrigem.inv).toBe(inv)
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
    expect(lotesAbertos(r.inv.ledger)).toEqual(craft.esperado.lotesAbertos)
    coerente(r.inv)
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
  it('insumo único consumido sai de uniques, sem tocar em stacks (R-9, INV-2, INV-3)', () => {
    const gasta = { ...recipe, insumos: recipe.insumos.map((x: any) => ({ ...x, consome: true })) }
    const r = fabricar(inv, gasta, craft.comando)
    expect(r.ok).toBe(true)
    expect(r.inv.uniques.leim).toBeUndefined()
    expect('leim' in r.inv.stacks).toBe(false)
    expect(r.inv.ledger.at(-1).remove).toEqual({ holzleiste: 2, glasscheibe: 1, leim: 1 })
    expect(r.inv.ledger.at(-1).lotes.leim).toBeUndefined()
    expect(Object.keys(r.inv.uniques)).toEqual(['karte-nord', 'notiz-fr', 'karte-sued'])
    coerente(r.inv)
    const sem = fabricar(r.inv, gasta, { ...craft.comando, key: 'craft:rahmen-bauen@1:outra', expectedRev: r.inv.rev })
    expect(sem.ok).toBe(false)
    expect(sem.inv).toBe(r.inv)
  })
  describe('montagem com peças e produto únicos (R-8, R-9, INV-6)', () => {
    const mont = load('recipe.montar.exemplo.json')
    const origem = { regiao: 'fr-saint-claire', npc: 'mme-laurent', quest: 'piloto-mapa' }
    const comOeste = aplicar(inv, { op: 'quest:piloto-mapa@1:carte-ouest', kind: 'obter', expectedRev: inv.rev, t: 1796402000000, add: { 'carte-ouest': 1 }, origem }).inv
    const cmd = { v: 1, key: 'craft:mapa-breisgau', recipe: 'mapa-breisgau', recipeVersion: 1, expectedRev: comOeste.rev, t: 1796403000000, onde: { regiao: 'de-altstadt', lugar: 'casa' } }
    it('a peça obtida fora entra em uniques com a procedência dela', () => {
      expect(comOeste.uniques['carte-ouest']).toEqual({ iid: 'carte-ouest#1', op: 'quest:piloto-mapa@1:carte-ouest', t: 1796402000000, origem, protegido: true })
      coerente(comOeste)
    })
    it('as três peças saem de uniques e o produto entra em uniques, protegido e com procedência', () => {
      const r = fabricar(comOeste, mont, cmd)
      expect(r.ok).toBe(true)
      expect(Object.keys(r.inv.uniques).sort()).toEqual(['karte-breisgau', 'leim', 'notiz-fr'])
      expect(r.inv.uniques['karte-breisgau']).toEqual({ iid: 'karte-breisgau#1', op: 'craft:mapa-breisgau', t: cmd.t, origem: { regiao: 'de-altstadt', lugar: 'casa', receita: 'mapa-breisgau' }, protegido: true })
      expect(r.inv.stacks).toEqual(comOeste.stacks)
      expect(r.inv.ledger.at(-1)).toEqual({ op: 'craft:mapa-breisgau', rev: comOeste.rev + 1, kind: 'usar', t: cmd.t, remove: { 'karte-nord': 1, 'karte-sued': 1, 'carte-ouest': 1 }, add: { 'karte-breisgau': 1 }, origem: { regiao: 'de-altstadt', lugar: 'casa', receita: 'mapa-breisgau' } })
      coerente(r.inv)
    })
    it('repetir a montagem, mesmo com revisão nova, devolve repetida e não cria segundo mapa', () => {
      const a = fabricar(comOeste, mont, cmd)
      const b = fabricar(a.inv, mont, { ...cmd, expectedRev: a.inv.rev })
      expect(b.repetida).toBe(true)
      expect(b.inv).toBe(a.inv)
    })
    it('faltando uma peça, nada muda; sem `onde` na receita nem no comando, recusa', () => {
      const falta = fabricar(inv, mont, { ...cmd, expectedRev: inv.rev })
      expect(falta.ok).toBe(false)
      expect(falta.inv).toBe(inv)
      const { onde: _o, ...semOnde } = cmd
      expect(fabricar(comOeste, mont, semOnde).ok).toBe(false)
    })
    it('produto único que já está em mãos recusa a fabricação inteira, sem gastar insumo', () => {
      const dup = { ...recipe, id: 'leim-kochen', produto: [{ item: 'leim', qtd: 1 }], insumos: recipe.insumos.filter((x: any) => x.item !== 'leim') }
      const r = fabricar(inv, dup, { ...craft.comando, key: 'craft:leim-kochen@1:a', recipe: 'leim-kochen' })
      expect(r.ok).toBe(false)
      expect(r.inv).toBe(inv)
    })
    it('a receita de montagem cumpre R-3 e R-4: únicos com quantidade 1 e peça protegida só em receita que está nos usos', () => {
      for (const x of [...mont.insumos, ...mont.produto]) { expect(cat.get(x.item).unico, x.item).toBe(true); expect(x.qtd).toBe(1) }
      for (const x of mont.insumos) expect(cat.get(x.item).usos).toContain(mont.id)
      for (const p of mont.produto) expect(cat.get(p.item).protegido).toBe(true)
    })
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

/** Projeção de referência da 2.4.3 e 2.4.4. `kind` vem da passagem (tem NPC ou não), não da evidência. */
function projetar(ev: any, kind: 'drill' | 'roleplay_turn'): EventInput & { id: string; t: number } {
  const h = ev.help, ass = ev.mode === 'assisted'
  const meta: Record<string, string | number | boolean> = { rpg: ev.v, mode: ev.mode, help: h.max, tt: h.touchedTarget ? 1 : 0, ae: h.assistedEdge ? 1 : 0 }
  if (h.supports.length) meta.sup = h.supports.join('|')
  Object.assign(meta, { band: ev.band, quest: ev.quest.id, qv: ev.quest.version, node: ev.quest.node, edge: ev.quest.edge, attempt: ev.attempt, planned: ev.modalityPlanned, target: ev.target })
  if (ass) meta.outcome = ev.result
  return {
    id: ev.id, t: ev.t, lang: ev.lang, kind, item: ev.unit, modality: ev.modality, result: ass ? 'done' : ev.result,
    ...(ass ? { hints: Math.max(1, h.supports.length) } : {}), cefr: ev.band, src: 'rpg', meta,
  } as any
}
const META_STR = ['mode', 'band', 'quest', 'node', 'edge', 'attempt', 'planned', 'target'], META_NUM = ['help', 'tt', 'ae', 'qv']
/** Volta da 2.4.4. Devolve null quando falta chave obrigatória: evento assim nunca vira evidência independente (LE-10). */
function reconstruir(e: LearningEvent): any | null {
  const m = e.meta
  if (!m || m.rpg !== 1 || e.src !== 'rpg' || !e.item) return null
  if (META_STR.some(k => typeof m[k] !== 'string') || META_NUM.some(k => typeof m[k] !== 'number')) return null
  const ass = m.mode === 'assisted'
  if (ass && typeof m.outcome !== 'string') return null
  const result = ass ? m.outcome : e.result
  return {
    v: 1, id: e.id, attempt: m.attempt, t: e.t, lang: e.lang, band: m.band,
    quest: { id: m.quest, version: m.qv, node: m.node, edge: m.edge },
    unit: e.item, target: m.target, modality: e.modality, modalityPlanned: m.planned, result, mode: m.mode,
    help: { max: m.help, touchedTarget: m.tt === 1, supports: typeof m.sup === 'string' ? m.sup.split('|') : [], assistedEdge: m.ae === 1 },
    mastery: m.mode === 'independent' && result === 'ok',
  }
}

describe('LearningEvidence v1 e o log W01', () => {
  const ind = load('evidence.independente.json'), ass = load('evidence.assistida.json'), fb = load('evidence.fallback-leitura.json')
  const TODAS: [string, any][] = [['independente', ind], ['assistida', ass], ['fallback de leitura', fb]]
  it.each(TODAS)('%s: a projeção da evidência é o evento da fixture', (_n, x: any) => {
    expect(projetar(x.evidencia, x.evento.kind)).toEqual(x.evento)
  })
  it.each(TODAS)('%s: ida e volta sem perda pelo evento gravado e validado (LE-10)', (_n, x: any) => {
    const gravado: LearningEvent = JSON.parse(JSON.stringify(makeEvent(projetar(x.evidencia, x.evento.kind), x.evidencia.lang, x.evidencia.t)))
    expect(validateEvent(gravado, x.evidencia.lang)).toEqual([])
    expect(reconstruir(gravado)).toEqual(x.evidencia)
  })
  it('escuta concluída por leitura não se confunde com leitura planejada: só meta.planned as separa (LE-6)', () => {
    const e = makeEvent(fb.evento as EventInput, 'fr', fb.evento.t)
    expect(e.modality).toBe('read')
    expect(reconstruir(e).modalityPlanned).toBe('listen')
    const planejada = projetar({ ...fb.evidencia, modalityPlanned: 'read' }, 'drill')
    const { planned: _a, ...semA } = fb.evento.meta, { planned: _b, ...semB } = planejada.meta as any
    expect({ ...fb.evento, meta: semA }).toEqual({ ...planejada, meta: semB })
  })
  it('evento rpg sem alguma chave obrigatória não é reconstruído por adivinhação (LE-10)', () => {
    const e = makeEvent(ind.evento as EventInput, 'fr', ind.evento.t)
    for (const k of [...META_STR, ...META_NUM]) {
      const { [k]: _fora, ...meta } = e.meta as any
      expect(reconstruir({ ...e, meta }), k).toBeNull()
    }
    const a = makeEvent(ass.evento as EventInput, 'tr', ass.evento.t)
    const { outcome: _o, ...semOutcome } = a.meta as any
    expect(reconstruir({ ...a, meta: semOutcome })).toBeNull()
  })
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
    const depois: LearningEvent = { ...a, id: 'rpg-at-depois', t: a.t + 60_000, result: 'ok', hints: undefined, meta: { ...a.meta, mode: 'independent', help: 0, tt: 0, ae: 0, edge: 'pedir-cay', attempt: 'at-depois' } }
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
    for (const m of Object.values<any>(dq.materials)) expect(src.has(m.source), m.source).toBe(true)
    for (const s of dq.sources) if (s.kind === 'fato') { expect(s.url).toBeTruthy(); expect(s.refDate).toBeTruthy() }
    expect(dq.budget.llmCallsToPlay).toBe(0)
  })
  it('V-25: todo desafio de leitura ou escuta resolve num material com o texto dentro do documento', () => {
    for (const v of dq.variants) for (const [id, c] of Object.entries<any>(v.challenges)) {
      const ch = dq.challenges[id]
      if (ch.modality !== 'read' && ch.modality !== 'listen') continue
      const m = dq.materials[c.material]
      expect(m, `${id} em ${v.bands}`).toBeTruthy()
      expect(m.text.trim().length).toBeGreaterThan(0)
      expect(m.lang).toBe(ch.lang)
      if (m.item) expect(dq.entities.items).toContain(m.item)
      if (m.asset) expect(/^[a-z]+:\/\//i.test(m.asset)).toBe(false)
      const temAssistida = edges.some((e: any) => e.challenge === id && e.assistida)
      if (temAssistida || c.supports.includes('traducao')) expect((m.gloss || '').trim().length, 'gloss').toBeGreaterThan(0)
    }
  })
  it('V-25: toda palavra do idioma-alvo citada na ajuda do nó do desafio está no material da mesma variante', () => {
    let citadas = 0
    for (const v of dq.variants) for (const n of dq.graph.nos) {
      const ids = [...new Set<string>(n.saidas.map((e: any) => e.challenge).filter(Boolean))]
      if (!ids.length) continue
      const texto = ids.map(id => dq.materials[v.challenges[id].material].text).join('\n').toLowerCase()
      for (const dica of v.nodes[n.id].ajuda) for (const m of dica.matchAll(/"([^"]+)" =/g)) { citadas++; expect(texto, `${m[1]} (${v.bands})`).toContain(m[1].toLowerCase()) }
      const destacadas = /destacadas: (.+)\.$/.exec(v.nodes[n.id].ajuda[4])
      if (destacadas) for (const t of destacadas[1].split(', ')) { citadas++; expect(texto, t).toContain(t.toLowerCase()) }
    }
    expect(citadas).toBeGreaterThan(0)
  })
  it('as respostas pedidas em cada faixa estão no texto que a faixa lê', () => {
    const texto = (b: string) => dq.materials[dq.variants.find((v: any) => v.bands.includes(b)).challenges.bilhete.material].text
    for (const b of ['A0', 'B1']) for (const t of ['Boulangerie Laurent', 'place Saint-Claire', 'en échange', 'fraises', 'Madame Laurent']) expect(texto(b)).toContain(t)
    for (const t of ['Boulangerie Laurent', 'sans faute', 'fraises']) expect(texto('C1')).toContain(t)
    expect(texto('C1')).not.toBe(texto('B1'))
  })
})
