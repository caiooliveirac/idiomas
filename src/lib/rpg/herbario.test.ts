import { describe, expect, it } from 'vitest'
import { applyOp, count, emptyInventory, type Inventory } from './items'
import { WORLD_CATALOG as CAT } from './stories'
import { PLANTAS, PAPEL, PASSAGEM, fresca, prensada } from './packs/loot-herbario'
import { colher, comprarPapel, comprarPassagem, correio, montarColecao, naPrensa, papelDoLivro, prensar, prontaEm, retirar } from './economia'

const ok = (r: ReturnType<typeof applyOp>) => { if (r.ok === false) throw new Error(r.motivo); return r.inv }
const dar = (inv: Inventory, add: Record<string, number>) => ok(applyOp(inv, { id: `seed:${inv.ops.length}`, kind: 'obter', add }, CAT))

describe('herbário de inverno (fatia 2 de coleções)', () => {
  it('toda planta tem fala com porquê para cada opção e itens no catálogo', () => {
    for (const p of PLANTAS) {
      expect(p.guia.porque.length).toBe(p.guia.opcoes.length)
      expect(CAT.get(fresca(p.id))).toBeDefined(); expect(CAT.get(prensada(p.id))).toBeDefined()
    }
  })

  it('prensar consome planta e papel e só fica pronta no dia seguinte', () => {
    let inv = dar(emptyInventory(), { euro: 2 })
    inv = ok(colher(inv, 'efeu', '2026-12-05', CAT))
    expect(prensar(inv, 'efeu', '2026-12-05', CAT).ok).toBe(false) // sem papel
    inv = ok(comprarPapel(inv, CAT))
    inv = ok(prensar(inv, 'efeu', '2026-12-05', CAT))
    expect(count(inv, fresca('efeu'))).toBe(0); expect(count(inv, PAPEL)).toBe(0)
    expect(naPrensa(inv).map(p => p.id)).toEqual(['efeu'])
    expect(retirar(inv, 'efeu', '2026-12-05', CAT).ok).toBe(false)
    expect(prontaEm(inv, 'efeu', '2026-12-06')).toBe(true)
    inv = ok(retirar(inv, 'efeu', '2026-12-06', CAT))
    expect(count(inv, prensada('efeu'))).toBe(1)
    expect(ok(retirar(inv, 'efeu', '2026-12-07', CAT))).toBe(inv)
    expect(naPrensa(inv)).toEqual([])
  })

  it('o livro de receitas velho vira 3 folhas de papel', () => {
    const inv = ok(papelDoLivro(dar(emptyInventory(), { 'loot-kochbuch': 1 }), CAT))
    expect(count(inv, PAPEL)).toBe(3)
    expect(count(inv, 'loot-kochbuch')).toBe(0)
  })

  it('planta francesa: só com a passagem do dia, ou pelo correio com um postal repetido', () => {
    const d = '2026-12-05'
    expect(colher(emptyInventory(), 'bruyere', d, CAT).ok).toBe(false)
    let inv = ok(comprarPassagem(dar(emptyInventory(), { euro: PASSAGEM }), d, CAT))
    expect(count(inv, 'euro')).toBe(0)
    inv = ok(colher(inv, 'bruyere', d, CAT))
    expect(count(inv, fresca('bruyere'))).toBe(1)
    expect(colher(inv, 'fragon', '2026-12-06', CAT).ok).toBe(false) // passagem vale só no dia
    // correio
    expect(correio(emptyInventory(), 'fragon', CAT).ok).toBe(false)
    let c = dar(emptyInventory(), { 'loot-karte-muenster': 2 })
    c = ok(correio(c, 'fragon', CAT))
    expect(count(c, prensada('fragon'))).toBe(1)
    expect(count(c, 'loot-karte-muenster')).toBe(1)
    expect(correio(c, 'efeu', CAT).ok).toBe(false)
  })

  it('com as sete prensadas, o herbário monta', () => {
    let inv = dar(emptyInventory(), Object.fromEntries(PLANTAS.map(p => [prensada(p.id), 1])))
    inv = ok(montarColecao(inv, 'loot-herbario', CAT))
    expect(count(inv, 'loot-herbarium')).toBe(1)
  })
})
