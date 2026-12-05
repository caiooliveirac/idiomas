import { describe, expect, it } from 'vitest'
import { applyOp, count, emptyInventory, type Inventory } from './items'
import { WORLD_CATALOG as CAT } from './stories'
import { COMUNS, ENVELOPE, SONDERSTEMPEL, STEMPEL_COL } from './packs/loot-stempel'
import { descartavelPorAvaliacao, grabbelDoDia, grabbelFeito, grabbeln, montarColecao, oferta } from './economia'

const com = (add: Record<string, number>): Inventory => applyOp(emptyInventory(), { id: 'teste', kind: 'obter', add }, CAT).inv as Inventory
const ok = (r: ReturnType<typeof grabbeln>) => { if (r.ok === false) throw new Error(r.motivo); return r.inv }

describe('caixa de envelopes: raridade por descoberta (fatia 6)', () => {
  it('em três dias seguidos passam os três carimbos especiais; nenhum comum fala de evento', () => {
    const vistos = new Set(['2026-12-05', '2026-12-06', '2026-12-07'].map(d => grabbelDoDia(d).especial.item))
    expect(vistos.size).toBe(3)
    for (const c of COMUNS) expect(c.texto).not.toMatch(/Sonder|Jahre|Tag der|Weihnacht/)
    for (const s of SONDERSTEMPEL) expect(CAT.get(s.item)).toBeTruthy()
  })
  it('ler certo dá o especial; errar dá um envelope comum (consequência, não tentativa de novo)', () => {
    const dia = '2026-12-05', { especial } = grabbelDoDia(dia)
    const a = ok(grabbeln(com({ euro: 3 }), dia, 0, CAT))
    expect(count(a, especial.item)).toBe(1)
    expect(count(a, 'euro')).toBe(2)
    expect(grabbelFeito(a, dia)).toBe(true)
    const b = grabbeln(a, dia, 1, CAT)
    expect(b.ok && b.repetida).toBe(true)
    const c = ok(grabbeln(com({ euro: 3 }), dia, 2, CAT))
    expect(count(c, ENVELOPE)).toBe(1)
    expect(count(c, especial.item)).toBe(0)
  })
  it('sem euro não tira; escolha fora da lista é recusada', () => {
    expect(grabbeln(emptyInventory(), '2026-12-05', 0, CAT).ok).toBe(false)
    expect(grabbeln(com({ euro: 3 }), '2026-12-05', 7, CAT).ok).toBe(false)
  })
  it('Avaliação risca um envelope comum, nunca o especial', () => {
    expect(descartavelPorAvaliacao(0)).toBeNull()
    const i = descartavelPorAvaliacao(1)!
    expect(i).not.toBe(grabbelDoDia('2026-12-05').fala.certa)
  })
  it('os três especiais montam a pasta de colecionador, que vale mais que os três soltos', () => {
    const inv = com(Object.fromEntries(SONDERSTEMPEL.map(s => [s.item, 1])))
    const r = montarColecao(inv, STEMPEL_COL.id, CAT)
    expect(r.ok).toBe(true)
    expect(count(r.inv, 'loot-stempel-mappe')).toBe(1)
    expect(oferta('loot-stempel-mappe')!).toBeGreaterThan(SONDERSTEMPEL.reduce((a, s) => a + oferta(s.item)!, 0))
    expect(oferta(ENVELOPE)).toBe(1)
  })
})
