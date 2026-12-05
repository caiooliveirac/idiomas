import { describe, expect, it } from 'vitest'
import { applyOp, count, emptyInventory, type Inventory } from './items'
import { WORLD_CATALOG as CAT } from './stories'
import { ENCOMENDAS } from './packs/loot-berthier'
import { berthierNaFeira, encomendaCompleta, encomendaEntregue, entregarEncomenda, oferta } from './economia'

const com = (add: Record<string, number>): Inventory => applyOp(emptyInventory(), { id: 'teste', kind: 'obter', add }, CAT).inv as Inventory
const ok = (r: ReturnType<typeof entregarEncomenda>) => { if (r.ok === false) throw new Error(r.motivo); return r.inv }
const NATAL = '2026-12-05'

describe('encomendas da Madame Berthier no Weihnachtsmarkt (fatia 5)', () => {
  it('só na janela do mercado de Natal, todo ano', () => {
    expect(berthierNaFeira(NATAL)).toBe(true)
    expect(berthierNaFeira('2026-12-23')).toBe(true)
    expect(berthierNaFeira('2027-01-10')).toBe(false)
    expect(berthierNaFeira('2027-07-01')).toBe(false)
    expect(berthierNaFeira('2027-12-01')).toBe(true)
    expect(entregarEncomenda(com({ 'loot-troedel-spieldose': 1 }), '2027-07-01', 'loot-troedel-spieldose', CAT).ok).toBe(false)
  })
  it('conteúdo: itens existem, leitura em francês com a certa explicada, paga mais que o antiquário com Avaliação', () => {
    for (const e of ENCOMENDAS) {
      expect(CAT.get(e.item)).toBeTruthy()
      expect(e.fala.porque[e.fala.certa]).toMatch(/^Isso/)
      expect(e.paga).toBeGreaterThan(oferta(e.item, 1)!)
    }
  })
  it('cada linha se entrega uma vez; a última traz a forma de kougelhopf, que não se vende', () => {
    let inv = com(Object.fromEntries(ENCOMENDAS.map(e => [e.item, 2])))
    const [a, b, c] = ENCOMENDAS
    inv = ok(entregarEncomenda(inv, NATAL, a.item, CAT))
    const deNovo = entregarEncomenda(inv, NATAL, a.item, CAT)
    expect(deNovo.ok && deNovo.repetida).toBe(true)
    expect(count(inv, a.item)).toBe(1)
    inv = ok(entregarEncomenda(inv, NATAL, b.item, CAT))
    expect(count(inv, 'loot-kougelhopf-form')).toBe(0)
    inv = ok(entregarEncomenda(inv, NATAL, c.item, CAT))
    expect(encomendaCompleta(inv)).toBe(true)
    expect(encomendaEntregue(inv, c.item)).toBe(true)
    expect(count(inv, 'loot-kougelhopf-form')).toBe(1)
    expect(count(inv, 'euro')).toBe(a.paga + b.paga + c.paga)
    expect(oferta('loot-kougelhopf-form', 1)).toBeNull()
  })
  it('sem o objeto, não entrega; item fora da lista é recusado', () => {
    expect(entregarEncomenda(com({ euro: 1 }), NATAL, ENCOMENDAS[0].item, CAT).ok).toBe(false)
    expect(entregarEncomenda(com({ 'loot-troedel-kaffeemuehle': 1 }), NATAL, 'loot-troedel-kaffeemuehle', CAT).ok).toBe(false)
  })
})
