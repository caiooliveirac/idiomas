import { describe, it, expect } from 'vitest'
import { FREGUESES, PEDIDOS, PRODUTOS, POR_TURNO, PRECO_PONTO, STANDPLATZ, TURNOS_PARA_COMPRAR, atender, cleanBanca, clientesDoDia, comprarPonto, emptyBanca, habitual, mesmaCesta, notaPara, opcoesTroco, pedidoDoFregues, totalDe, turnosFeitos } from './banca'
import { WORLD_CATALOG as cat, WORLD_NPCS } from './stories'
import { applyOp, emptyInventory, type Inventory } from './items'

const give = (inv: Inventory, items: Record<string, number>) => { const r = applyOp(inv, { id: `t:${JSON.stringify(items)}`, kind: 'obter', add: items }, cat); if (r.ok === false) throw new Error(r.motivo); return r.inv }
const troco = (c: { cesta: Record<string, number> }) => notaPara(totalDe(c.cesta)) - totalDe(c.cesta)

describe('banca do mercado', () => {
  it('pedidos e fregueses só usam produtos que existem; textos em alemão citam os produtos', () => {
    const ids = new Set(PRODUTOS.map(p => p.id))
    for (const p of PEDIDOS) {
      for (const id of Object.keys(p.cesta)) expect(ids.has(id), p.id).toBe(true)
      for (const id of Object.keys(p.cesta)) {
        const nome = PRODUTOS.find(x => x.id === id)!.nome
        expect(p.A0.de.includes(nome) || p.A0.de.includes('Äpfel') || p.A0.de.includes('Kilo'), `${p.id} A0`).toBe(true)
        expect(p.B1.de.includes(nome), `${p.id} B1 ${nome}`).toBe(true)
      }
    }
    for (const f of FREGUESES) expect(WORLD_NPCS[f.id]).toBeDefined()
    expect(cat.get(STANDPLATZ)).toBeDefined()
  })

  it('conta, nota e troco', () => {
    expect(totalDe({ kartoffeln: 2, feldsalat: 1 })).toBe(6.5)
    expect(notaPara(6.5)).toBe(10)
    expect(notaPara(5)).toBe(5)
    const o = opcoesTroco(6.5)
    expect(o.valores[o.certa]).toBe(3.5)
    expect(new Set(o.valores).size).toBe(o.valores.length)
    expect(mesmaCesta({ aepfel: 1, karotten: 0 }, { aepfel: 1 })).toBe(true)
    expect(mesmaCesta({ aepfel: 0.5 }, { aepfel: 1 })).toBe(false)
  })

  it('turno do dia: 3 clientes estáveis, um freguês fixo; atender paga uma vez e só se certo', () => {
    const cs = clientesDoDia('2026-12-05')
    expect(cs).toHaveLength(POR_TURNO)
    expect(clientesDoDia('2026-12-05')).toEqual(cs)
    expect(cs.filter(c => c.fregues)).toHaveLength(1)
    let st = emptyBanca(), inv = emptyInventory()
    const errado = atender(st, inv, cat, cs[0], { aepfel: 9 }, troco(cs[0]))
    expect(errado.ok && errado.ganho).toBe(0)
    if (!errado.ok) return
    st = errado.st
    expect(atender(st, inv, cat, cs[0], cs[0].cesta, troco(cs[0])).ok).toBe(false) // já atendido hoje
    const r = atender(st, inv, cat, cs[1], cs[1].cesta, troco(cs[1]))
    expect(r.ok && r.ganho).toBe(2)
    if (!r.ok) return
    st = r.st; inv = r.inv
    expect(inv.items.euro).toBe(2)
    // troco errado também não vale
    const t = atender(st, inv, cat, cs[2], cs[2].cesta, troco(cs[2]) + 1)
    expect(t.ok && t.ganho).toBe(0)
  })

  it('freguês fixo vira "o de sempre" depois de dois atendimentos certos', () => {
    const f = FREGUESES[0]
    let st = emptyBanca(), inv = emptyInventory()
    expect(habitual(st, f.id)).toBe(false)
    for (const dia of ['2026-12-01', '2026-12-02']) {
      const r = atender(st, inv, cat, { chave: `${dia}:1`, fregues: f.id, cesta: f.cesta }, f.cesta, troco(f))
      if (r.ok === false) throw new Error(r.motivo)
      st = r.st; inv = r.inv
    }
    expect(habitual(st, f.id)).toBe(true)
    expect(pedidoDoFregues(f, 'A0', true).de).toMatch(/Wie immer/)
    expect(pedidoDoFregues(f, 'B1', false).de).toMatch(/Äpfel/)
  })

  it('comprar o ponto: só depois dos turnos e com dinheiro; dono ganha metade da venda', () => {
    let st = emptyBanca()
    const rico = give(emptyInventory(), { euro: 40 })
    expect(comprarPonto(st, rico, cat).ok).toBe(false)
    for (let d = 1; d <= TURNOS_PARA_COMPRAR; d++) st = { ...st, turnos: { ...st.turnos, [`2026-11-0${d}`]: [0, 1, 2].map(i => ({ chave: `2026-11-0${d}:${i}`, certo: true })) } }
    expect(turnosFeitos(st)).toBe(TURNOS_PARA_COMPRAR)
    expect(comprarPonto(st, emptyInventory(), cat).ok).toBe(false)
    const r = comprarPonto(st, rico, cat)
    expect(r.ok && r.inv.items.euro).toBe(40 - PRECO_PONTO)
    if (!r.ok) return
    const c = { chave: '2026-12-09:0', cesta: { kartoffeln: 2, feldsalat: 1 } }
    const a = atender(st, r.inv, cat, c, c.cesta, troco(c))
    expect(a.ok && a.ganho).toBe(4) // metade de 6,50, arredondada para cima
  })

  it('limpa o salvo', () => {
    expect(cleanBanca(null)).toEqual(emptyBanca())
    expect(cleanBanca({ turnos: { a: [{ chave: 'x', certo: true }, 3] }, servidos: { f: 2, g: 'x' } })).toEqual({ turnos: { a: [{ chave: 'x', certo: true }] }, servidos: { f: 2 } })
  })
})

describe('preço do ponto com Barganha', () => {
  it('Barganha efetiva 1 baixa o ponto de 30 para 24 €', async () => {
    const { precoPonto } = await import('./banca')
    expect(precoPonto(0)).toBe(30)
    expect(precoPonto(1)).toBe(24)
  })
})
