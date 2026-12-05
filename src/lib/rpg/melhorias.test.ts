import { describe, it, expect } from 'vitest'
import { applyOp, count, emptyInventory, type Inventory } from './items'
import { WORLD_CATALOG } from './stories'
import { emptyCasa } from './casa'
import { SOLAR, ensolarado, instalarSolar, metas, receberStrom, repararLaube, stromDoDia } from './melhorias'
import { LAUBENDACH, beetesDe, emptyGarten, plantar } from './imoveis'

const cat = WORLD_CATALOG
const com = (add: Record<string, number>): Inventory => {
  const r = applyOp(emptyInventory(), { id: 't', kind: 'obter', add }, cat)
  if (r.ok === false) throw new Error(r.motivo)
  return r.inv
}

describe('melhorias da casa', () => {
  it('o módulo solar só vai onde a casa deixa, e só com o registro certo', () => {
    const inv = com({ 'sol-balkonmodul': 1 })
    expect(instalarSolar(emptyInventory(), cat, 'neubau', 0).ok).toBe(false)
    expect(instalarSolar(inv, cat, 'altbau', 0).ok).toBe(false) // tombado
    expect(instalarSolar(inv, cat, 'wg', 0).ok).toBe(false)
    expect(instalarSolar(inv, cat, 'neubau', 1).ok).toBe(false) // formulário mal lido
    const r = instalarSolar(inv, cat, 'neubau', 0)
    if (r.ok === false) throw new Error(r.motivo)
    expect(count(r.inv, SOLAR)).toBe(1)
    expect(count(r.inv, 'sol-balkonmodul')).toBe(0)
  })

  it('em dia de sol economiza 1 €, uma vez por dia; nublado não', () => {
    const inv = com({ [SOLAR]: 1 })
    const dias = ['2026-12-01', '2026-12-02', '2026-12-03']
    expect(dias.filter(ensolarado).length).toBe(2)
    const nublado = dias.find(d => !ensolarado(d))!, sol = dias.find(ensolarado)!
    expect(stromDoDia(inv, nublado).estado).toBe('nublado')
    const r = receberStrom(inv, cat, sol)
    if (r.ok === false) throw new Error(r.motivo)
    expect(count(r.inv, 'euro')).toBe(1)
    const de_novo = receberStrom(r.inv, cat, sol)
    expect(de_novo.ok && count(de_novo.inv, 'euro')).toBe(1)
  })

  it('telhado da Laube: 4 € ou Fabricação 1; abre o quarto canteiro', () => {
    const jardim = com({ 'casa-garten-schluessel': 1, euro: 5 })
    expect(beetesDe(jardim)).toBe(3)
    expect(plantar(emptyGarten(), jardim, cat, 3, 'knoblauch', '2026-12-05').ok).toBe(false)
    const pago = repararLaube(jardim, cat, 0)
    if (pago.ok === false) throw new Error(pago.motivo)
    expect(count(pago.inv, 'euro')).toBe(1)
    expect(beetesDe(pago.inv)).toBe(4)
    expect(plantar(emptyGarten(), pago.inv, cat, 3, 'knoblauch', '2026-12-05').ok).toBe(true)
    const habil = repararLaube(com({ 'casa-garten-schluessel': 1 }), cat, 1)
    expect(habil.ok && count(habil.inv, LAUBENDACH)).toBe(1)
    expect(repararLaube(com({ 'casa-garten-schluessel': 1 }), cat, 0).ok).toBe(false)
  })

  it('metas: começa sem nada; cada conquista marca a sua', () => {
    expect(metas(emptyInventory(), emptyCasa()).filter(m => m.feito)).toEqual([])
    const m = metas(com({ 'casa-garten-schluessel': 1, [SOLAR]: 1 }), { ...emptyCasa(), moradia: 'neubau' })
    expect(m.filter(x => x.feito).map(x => x.id).sort()).toEqual(['apartamento', 'jardim', 'solar'])
  })
})
