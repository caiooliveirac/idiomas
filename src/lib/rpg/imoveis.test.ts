import { describe, it, expect } from 'vitest'
import { applyOp, count, emptyInventory, type Inventory } from './items'
import { WORLD_CATALOG } from './stories'
import { GARTEN_SCHLUESSEL, SAATEN, cleanGarten, colher, emptyGarten, estadoBeet, naEpoca, plantar, saatById, valorColheita, venderColheita } from './imoveis'
import { validate } from './validate'
import { gartenQuest } from './packs/casa-kleingarten'

const cat = WORLD_CATALOG
const comJardim = (euro: number): Inventory => {
  const r = applyOp(emptyInventory(), { id: 't', kind: 'obter', add: { [GARTEN_SCHLUESSEL]: 1, ...(euro ? { euro } : {}) } }, cat)
  if (r.ok === false) throw new Error(r.motivo)
  return r.inv
}

describe('Kleingarten (imoveis.ts)', () => {
  it('a história passa no validador: sem dinheiro e sem skill, o trabalho entrega a chave', () => {
    expect(validate(gartenQuest(), cat).erros).toEqual([])
  })

  it('em dezembro só o alho pega; o saquinho diz a época', () => {
    expect(SAATEN.filter(s => naEpoca(s, '2026-12-05')).map(s => s.id)).toEqual(['knoblauch'])
    expect(SAATEN.filter(s => naEpoca(s, '2026-04-10')).map(s => s.id)).toEqual(['radieschen', 'karotten'])
  })

  it('plantar custa o saquinho; sem jardim ou sem euro, não planta', () => {
    expect(plantar(emptyGarten(), emptyInventory(), cat, 0, 'knoblauch', '2026-12-05').ok).toBe(false)
    expect(plantar(emptyGarten(), comJardim(0), cat, 0, 'knoblauch', '2026-12-05').ok).toBe(false)
    const r = plantar(emptyGarten(), comJardim(2), cat, 0, 'knoblauch', '2026-12-05')
    if (r.ok === false) throw new Error(r.motivo)
    expect(count(r.inv, 'euro')).toBe(1)
    expect(plantar(r.st, r.inv, cat, 0, 'knoblauch', '2026-12-05').ok).toBe(false) // canteiro ocupado
  })

  it('na época, cresce e colhe depois dos dias; fora de época, a semente não brota', () => {
    let r = plantar(emptyGarten(), comJardim(5), cat, 0, 'knoblauch', '2026-12-05')
    if (r.ok === false) throw new Error(r.motivo)
    r = plantar(r.st, r.inv, cat, 1, 'radieschen', '2026-12-05')
    if (r.ok === false) throw new Error(r.motivo)
    expect(estadoBeet(r.st.beete[0], '2026-12-06').estado).toBe('crescendo')
    expect(colher(r.st, r.inv, cat, 0, '2026-12-06').ok).toBe(false)
    expect(estadoBeet(r.st.beete[1], '2026-12-06').estado).toBe('perdido')
    const k = saatById('knoblauch')!
    const c = colher(r.st, r.inv, cat, 0, '2026-12-08')
    if (c.ok === false) throw new Error(c.motivo)
    expect(count(c.inv, k.ernte)).toBe(k.colhe)
    expect(c.st.beete[0]).toBeNull()
    const limpo = colher(c.st, c.inv, cat, 1, '2026-12-08')
    if (limpo.ok === false) throw new Error(limpo.motivo)
    expect(limpo.st.beete[1]).toBeNull()
    expect(count(limpo.inv, 'casa-ernte-radieschen')).toBe(0)
  })

  it('vender a colheita: dono do ponto ganha o preço cheio; cobrindo o turno, metade', () => {
    const r = applyOp(comJardim(0), { id: 'e', kind: 'obter', add: { 'casa-ernte-knoblauch': 3, 'casa-ernte-feldsalat': 2 } }, cat)
    if (r.ok === false) throw new Error(r.motivo)
    expect(valorColheita(r.inv, true)).toBe(6)
    expect(valorColheita(r.inv, false)).toBe(3)
    const v = venderColheita(emptyGarten(), r.inv, cat, true)
    if (v.ok === false) throw new Error(v.motivo)
    expect(count(v.inv, 'euro')).toBe(6)
    expect(count(v.inv, 'casa-ernte-knoblauch')).toBe(0)
    expect(venderColheita(v.st, v.inv, cat, true).ok).toBe(false)
  })

  it('estado salvo sujo vira estado válido', () => {
    expect(cleanGarten({ beete: [{ saat: 'x', dia: '2026-12-01' }, { saat: 'knoblauch', dia: 'ontem' }, { saat: 'knoblauch', dia: '2026-12-01' }], plantios: -3 }))
      .toEqual({ beete: [null, null, { saat: 'knoblauch', dia: '2026-12-01' }], plantios: 0, vendas: 0 })
  })
})
