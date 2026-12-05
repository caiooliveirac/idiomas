import { describe, expect, it } from 'vitest'
import { applyOp, count, emptyInventory, type Inventory } from './items'
import { WORLD_CATALOG as CAT } from './stories'
import { KISTEN, LOOT_COLLECTIONS, MOSAICOS, MOSAICO_ESCONDIDO, POSTAIS, fallerFala } from './packs/loot'
import {
  acharChave, bancaDoDia, chaveDevolvida, comprar, deixarKiste, devolverChave, diaIndex, fotografar, kisteDoDia, kisteFeita,
  montarColecao, oferta, pegarKiste, treinar, trocar, vender, fallerDoDia,
} from './economia'

const ok = (r: ReturnType<typeof applyOp>) => { if (r.ok === false) throw new Error(r.motivo); return r.inv }
const comEuro = (n: number): Inventory => ok(applyOp(emptyInventory(), { id: 'seed', kind: 'obter', add: { euro: n } }, CAT))
const dias = (from: string, n: number) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(...(from.split('-').map(Number) as [number, number, number]).map((x, j) => j === 1 ? x - 1 : j === 2 ? x + i : x) as [number, number, number])).toISOString().slice(0, 10))

describe('ronda e economia (frente coleções, loot e economia)', () => {
  it('todo item citado no conteúdo existe no catálogo do mundo', () => {
    for (const k of KISTEN) if (k.item) expect(CAT.get(k.item), k.item).toBeDefined()
    for (const c of LOOT_COLLECTIONS) { expect(CAT.get(c.produto)).toBeDefined(); for (const p of c.pecas) expect(CAT.get(p.item)).toBeDefined() }
  })

  it('a rotação é determinística e, em 5 dias, a banca mostra os cinco postais da Greta', () => {
    expect(bancaDoDia('2026-12-05')).toEqual(bancaDoDia('2026-12-05'))
    const vistos = new Set(dias('2026-12-05', 5).flatMap(d => bancaDoDia(d).map(o => o.item)))
    expect(vistos.size).toBe(5)
    for (const d of dias('2026-12-01', 10)) { const v = fallerDoDia(d); expect(v.tem.item).not.toBe(v.quer.item) }
    expect(diaIndex('2026-12-06') - diaIndex('2026-12-05')).toBe(1)
  })

  it('a caixa da calçada: pega só se a placa deixa, uma vez por dia', () => {
    const d = dias('2026-12-01', 14).find(x => kisteDoDia(x).livre)!
    const fechado = dias('2026-12-01', 14).find(x => !kisteDoDia(x).livre)!
    const inv = ok(pegarKiste(emptyInventory(), d, CAT))
    expect(count(inv, kisteDoDia(d).item!)).toBe(1)
    const r = pegarKiste(inv, d, CAT)
    expect(r.ok && r.repetida).toBe(true)
    expect(pegarKiste(emptyInventory(), fechado, CAT).ok).toBe(false)
    const deixada = ok(deixarKiste(emptyInventory(), fechado, CAT))
    expect(kisteFeita(deixada, fechado)).toBe(true)
    expect(Object.keys(deixada.items)).toEqual([])
  })

  it('mosaicos: cinco fotos montam o caderno, que abre o mosaico escondido', () => {
    expect(fotografar(emptyInventory(), MOSAICO_ESCONDIDO.item, CAT).ok).toBe(false)
    let inv = emptyInventory()
    for (const m of MOSAICOS) inv = ok(fotografar(inv, m.item, CAT))
    inv = ok(fotografar(inv, MOSAICOS[0].item, CAT)) // repetir não duplica
    expect(count(inv, MOSAICOS[0].item)).toBe(1)
    inv = ok(montarColecao(inv, 'loot-mosaicos', CAT))
    expect(count(inv, 'loot-mosaik-heft')).toBe(1)
    inv = ok(fotografar(inv, MOSAICO_ESCONDIDO.item, CAT))
    expect(count(inv, MOSAICO_ESCONDIDO.item)).toBe(1)
  })

  it('postais: comprar, trocar repetida e montar; o álbum vale mais que os cinco soltos', () => {
    let inv = comEuro(100)
    const d0 = '2026-12-05'
    // compra tudo o que a banca mostra em 5 dias: os cinco postais
    for (const d of dias(d0, 5)) for (const o of bancaDoDia(d)) inv = ok(comprar(inv, d, o.item, CAT))
    for (const p of POSTAIS) expect(count(inv, p.item)).toBeGreaterThanOrEqual(1)
    const gasto = 100 - count(inv, 'euro')
    expect(ok(comprar(inv, d0, bancaDoDia(d0)[0].item, CAT))).toBe(inv) // mesma compra no mesmo dia não repete
    // troca: entrega o que ele quer, recebe o que ele tem
    const v = fallerDoDia(d0)
    const antes = [count(inv, v.quer.item), count(inv, v.tem.item)]
    inv = ok(trocar(inv, d0, CAT))
    expect([count(inv, v.quer.item), count(inv, v.tem.item)]).toEqual([antes[0] - 1, antes[1] + 1])
    expect(ok(trocar(inv, d0, CAT))).toBe(inv)
    // sem o postal que ele quer, não há troca
    expect(trocar(emptyInventory(), d0, CAT).ok).toBe(false)
    const temTodos = POSTAIS.every(p => count(inv, p.item) > 0)
    if (!temTodos) inv = ok(applyOp(inv, { id: 'completa', kind: 'obter', add: Object.fromEntries(POSTAIS.map(p => [p.item, 1])) }, CAT))
    inv = ok(montarColecao(inv, 'loot-greta', CAT))
    expect(count(inv, 'loot-greta-album')).toBe(1)
    expect(oferta('loot-greta-album')!).toBeGreaterThan(POSTAIS.reduce((s, p) => s + oferta(p.item)!, 0))
    expect(gasto).toBeGreaterThan(0)
  })

  it('venda: Avaliação paga mais; foto, chave e item de missão não se vendem', () => {
    const inv = ok(applyOp(emptyInventory(), { id: 's', kind: 'obter', add: { 'loot-pfennig': 2, 'loot-mosaik-brezel': 1 } }, CAT))
    expect(oferta('loot-pfennig', 0)).toBe(4)
    expect(oferta('loot-pfennig', 1)).toBe(6)
    const a = ok(vender(inv, 'loot-pfennig', 1, CAT))
    expect(count(a, 'euro')).toBe(6)
    expect(count(a, 'loot-pfennig')).toBe(1)
    expect(vender(inv, 'loot-mosaik-brezel', 0, CAT).ok).toBe(false)
    const ch = ok(acharChave(emptyInventory(), CAT))
    expect(vender(ch, 'loot-schluessel', 0, CAT).ok).toBe(false)
  })

  it('chaves achadas: devolver paga o Finderlohn uma vez', () => {
    let inv = ok(acharChave(emptyInventory(), CAT))
    inv = ok(devolverChave(inv, CAT))
    expect(count(inv, 'euro')).toBe(5)
    expect(chaveDevolvida(inv)).toBe(true)
    expect(ok(devolverChave(inv, CAT))).toBe(inv)
    expect(ok(acharChave(inv, CAT))).toBe(inv) // já achada e devolvida: não volta
  })

  it('cada fala tem a certa entre as opções e um porquê para cada opção', () => {
    const falas = [...MOSAICOS.map(m => m.fala), MOSAICO_ESCONDIDO.fala, fallerFala(POSTAIS[0], POSTAIS[1])]
    for (const f of falas) { expect(f.porque.length).toBe(f.opcoes.length); expect(f.opcoes[f.certa]).toBeDefined() }
    for (const k of KISTEN) expect(k.porque.length).toBe(3)
  })

  it('skills: a mesma ação conta uma vez', () => {
    const a = treinar({}, 'mosaico:x', ['investigacao'])
    expect(treinar(a, 'mosaico:x', ['investigacao'])).toBe(a)
    expect(treinar(a, 'mosaico:y', ['investigacao']).investigacao).toHaveLength(2)
  })
})

describe('mural "Gesucht" (fatia 3)', () => {
  it('um anúncio por dia, paga mais que o antiquário, uma entrega por dia', async () => {
    const { anuncioDoDia, atender, atendeu } = await import('./economia')
    const vistos = new Set(dias('2026-12-01', 8).map(d => anuncioDoDia(d).item))
    expect(vistos.size).toBeGreaterThanOrEqual(4)
    for (const d of dias('2026-12-01', 8)) {
      const a = anuncioDoDia(d)
      expect(a.preco).toBeGreaterThan(oferta(a.item)!)
      expect(a.fala.porque.length).toBe(a.fala.opcoes.length)
      expect(atender(emptyInventory(), d, CAT).ok).toBe(false)
      let inv = ok(applyOp(emptyInventory(), { id: 's', kind: 'obter', add: { [a.item]: 2 } }, CAT))
      inv = ok(atender(inv, d, CAT))
      expect(count(inv, 'euro')).toBe(a.preco)
      expect(atendeu(inv, d)).toBe(true)
      expect(ok(atender(inv, d, CAT))).toBe(inv)
    }
  })
})

describe('mural: "aller Art"', () => {
  it('no dia do café, qualquer postal antigo serve, inclusive os da Greta', async () => {
    const { anuncioDoDia, atender, servem } = await import('./economia')
    const d = dias('2026-12-01', 8).find(x => anuncioDoDia(x).item === 'loot-postkarte')!
    let inv = ok(applyOp(emptyInventory(), { id: 's', kind: 'obter', add: { 'loot-karte-muenster': 1 } }, CAT))
    expect(servem(inv, d)).toEqual(['loot-karte-muenster'])
    inv = ok(atender(inv, d, CAT, 'loot-karte-muenster'))
    expect(count(inv, 'euro')).toBe(3)
    const outro = dias('2026-12-01', 8).find(x => anuncioDoDia(x).item === 'loot-kochbuch')!
    expect(atender(ok(applyOp(emptyInventory(), { id: 's', kind: 'obter', add: { 'loot-karte-muenster': 1 } }, CAT)), outro, CAT, 'loot-karte-muenster').ok).toBe(false)
  })
})
