import { describe, expect, it } from 'vitest'
import { applyOp, count, emptyInventory, type Inventory } from './items'
import { WORLD_CATALOG as CAT } from './stories'
import { TROEDEL } from './packs/loot-troedel'
import { acertosDoDia, falasFeitas, responderFala, comprarTroedel, comprouTroedel, diaIndex, falaDoFecho, oferta, pechinchar, precoCombinado, precoPechinchado, troedelDoDia } from './economia'

const comEuro = (n: number): Inventory => applyOp(emptyInventory(), { id: 'teste:euro', kind: 'obter', add: { euro: n } }, CAT).inv as Inventory
const ok = (r: ReturnType<typeof comprarTroedel>) => { if (r.ok === false) throw new Error(r.motivo); return r.inv }
// um dia cujo índice cai em cada posição da rotação
const diaCom = (pos: number) => { for (let d = 1; d <= 28; d++) { const s = `2026-12-${String(d).padStart(2, '0')}`; if (diaIndex(s) % TROEDEL.length === pos) return s } throw new Error('sem dia') }

describe('Trödelstand: pechinchar em alemão (fatia 4)', () => {
  it('conteúdo: itens no catálogo, três passos com a certa explicada, alvo abaixo do pedido e acima de zero', () => {
    for (const t of TROEDEL) {
      expect(CAT.get(t.item)).toBeTruthy()
      expect(t.alvo).toBeGreaterThan(1)
      expect(t.alvo).toBeLessThan(t.preco)
      for (const p of t.passos) { expect(p.opcoes.length).toBe(p.porque.length); expect(p.porque[p.certa]).toMatch(/^Isso/) }
    }
  })
  it('preço: 0 acertos = pedido, 3 = alvo, Barganha tira 1 € só com 2+ acertos', () => {
    const t = TROEDEL[0]
    expect(precoPechinchado(t, 0)).toBe(t.preco)
    expect(precoPechinchado(t, 3)).toBe(t.alvo)
    expect(precoPechinchado(t, 1)).toBeLessThan(t.preco)
    expect(precoPechinchado(t, 1)).toBeGreaterThan(t.alvo)
    expect(precoPechinchado(t, 3, 1)).toBe(t.alvo - 1)
    expect(precoPechinchado(t, 1, 1)).toBe(precoPechinchado(t, 1))
    expect(falaDoFecho(t, 3).de).toContain(`${t.alvo} Euro`)
    expect(falaDoFecho(t, 3, 1).de).toContain('weniger')
  })
  it('comprar sem pechinchar paga o pedido; uma compra por dia', () => {
    const dia = diaCom(0), t = troedelDoDia(dia)
    const a = ok(comprarTroedel(comEuro(30), dia, CAT))
    expect(count(a, t.item)).toBe(1)
    expect(count(a, 'euro')).toBe(30 - t.preco)
    expect(comprouTroedel(a, dia)).toBe(true)
    const b = comprarTroedel(a, dia, CAT)
    expect(b.ok && b.repetida).toBe(true)
  })
  it('o preço pechinchado fica gravado no dia: não se pechincha duas vezes', () => {
    const dia = diaCom(1), t = troedelDoDia(dia)
    let a = comEuro(30)
    expect(pechinchar(a, dia, 0, CAT).ok).toBe(false) // conversa não acabou
    for (const i of [0, 1, 2]) a = ok(responderFala(a, dia, i, true, CAT))
    a = ok(pechinchar(a, dia, 0, CAT))
    expect(precoCombinado(a, dia)).toBe(t.alvo)
    const b = ok(pechinchar(a, dia, 0, CAT))
    expect(precoCombinado(b, dia)).toBe(t.alvo)
    const c = ok(comprarTroedel(b, dia, CAT))
    expect(count(c, 'euro')).toBe(30 - t.alvo)
    expect(precoCombinado(c, '2099-01-01')).toBeNull()
  })
  it('um erro fica gravado no primeiro clique: responder de novo a mesma fala não apaga', () => {
    const dia = diaCom(3), t = troedelDoDia(dia)
    let a = ok(responderFala(comEuro(30), dia, 0, false, CAT))
    a = ok(responderFala(a, dia, 0, true, CAT))
    expect(falasFeitas(a, dia)).toEqual([false])
    a = ok(responderFala(a, dia, 1, true, CAT)); a = ok(responderFala(a, dia, 2, true, CAT))
    expect(acertosDoDia(a, dia)).toBe(2)
    a = ok(pechinchar(a, dia, 1, CAT))
    expect(precoCombinado(a, dia)).toBe(precoPechinchado(t, 2, 1))
  })
  it('sem dinheiro não compra; nunca trava: dá para vender algo e voltar', () => {
    const dia = diaCom(2)
    expect(comprarTroedel(comEuro(1), dia, CAT).ok).toBe(false)
  })
  it('o relógio "Für Paul" é peça única: depois de comprado, a banca mostra a seguinte da rotação', () => {
    const pos = TROEDEL.findIndex(t => t.item === 'loot-troedel-taschenuhr')
    const dia = diaCom(pos)
    const a = ok(comprarTroedel(comEuro(30), dia, CAT))
    const depois = `2026-12-${String(Number(dia.slice(8)) + TROEDEL.length).padStart(2, '0')}`
    expect(troedelDoDia(depois).item).toBe('loot-troedel-taschenuhr')
    expect(troedelDoDia(depois, a).item).not.toBe('loot-troedel-taschenuhr')
  })
  it('lucro só com habilidade: o antiquário paga perto do alvo, e mais com Avaliação', () => {
    for (const t of TROEDEL) {
      const base = oferta(t.item, 0)!, aval = oferta(t.item, 1)!
      expect(base).toBeLessThan(t.preco) // comprar pelo pedido e revender sem saber avaliar dá prejuízo
      expect(aval).toBeGreaterThan(t.alvo - 1)
    }
  })
})
