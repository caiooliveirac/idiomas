import { describe, it, expect } from 'vitest'
import { CONSERTOS } from './oficinaCasos'
import { PENALIDADE, consertosDoDia, descartada, diagnosticar, diagnosticarFiado, emptyOficina, entregar, pagamento, passo, passosProntos, renovarOficina, type Oficina } from './oficina'
import { WORLD_CATALOG } from './stories'
import { count, type Inventory } from './items'
import { efetivos, nivel, type SkillLog } from './skills'

const cat = WORLD_CATALOG
const inv = (n: number): Inventory => ({ items: { euro: n }, ops: [] })
const c = CONSERTOS.find(x => x.id === 'wecker')!
const certa = c.causas.findIndex(x => x.certa)
const errada = c.causas.findIndex(x => !x.certa)

function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  if (!r.ok) throw new Error((r as unknown as { motivo: string }).motivo)
  return r as Extract<T, { ok: true }>
}

describe('conteúdo da oficina', () => {
  it('todo conserto tem uma causa certa entre três, quatro passos e preço de peça menor que o pagamento', () => {
    for (const x of CONSERTOS) {
      expect(x.causas, x.id).toHaveLength(3)
      expect(x.causas.filter(k => k.certa), x.id).toHaveLength(1)
      expect(x.passos, x.id).toHaveLength(4)
      expect(x.peca.preco, x.id).toBeLessThan(x.paga)
    }
    expect(cat.get('sk-werkzeugkasten')).toBeDefined()
  })
})

describe('jogar um conserto', () => {
  it('diagnóstico errado gasta a peça; certo libera a montagem; na ordem paga tudo', () => {
    let o = emptyOficina(), s: SkillLog = {}, i = inv(20)
    const w = ok(diagnosticar(o, s, i, cat, c, errada))
    expect(count(w.inv, 'euro')).toBe(20 - c.peca.preco)
    expect(diagnosticar(w.o, s, w.inv, cat, c, errada).ok).toBe(false)
    const d = ok(diagnosticar(w.o, s, w.inv, cat, c, certa))
    o = d.o; i = d.inv; s = d.skills
    expect(s.investigacao).toBeUndefined() // errou antes: não conta como leitura limpa
    for (let k = 0; k < 4; k++) { const r = ok(passo(o, s, i, c, k, {})); o = r.o; s = r.skills }
    expect(nivel(s, 'fabricacao')).toBe(0)
    expect(s.fabricacao).toHaveLength(1)
    const e = ok(entregar(o, s, i, cat, c, 'd'))
    expect(count(e.inv, 'euro')).toBe(20 - 2 * c.peca.preco + c.paga)
    expect(entregar(e.o, s, e.inv, cat, c, 'd').ok).toBe(false)
  })

  it('passo fora de ordem: a Frau Sommer corrige, o pagamento cai e a Fabricação não conta', () => {
    let o = ok(diagnosticar(emptyOficina(), {}, inv(10), cat, c, certa)).o, s: SkillLog = {}
    const r = ok(passo(o, s, inv(0), c, 2, {}))
    expect(r.o.andamento.wecker.deslizes).toBe(1)
    o = r.o
    for (let k = 0; k < 4; k++) { const q = ok(passo(o, s, inv(0), c, k, {})); o = q.o; s = q.skills }
    expect(pagamento(c, o.andamento.wecker)).toBe(c.paga - PENALIDADE)
    expect(s.fabricacao).toBeUndefined()
  })

  it('sem dinheiro ninguém fica preso: com o diagnóstico certo, a Frau Sommer adianta a peça e desconta', () => {
    expect(diagnosticar(emptyOficina(), {}, inv(0), cat, c, certa).ok).toBe(false)
    expect(diagnosticarFiado(emptyOficina(), {}, c, errada)).toBeNull()
    const f = diagnosticarFiado(emptyOficina(), {}, c, certa)!
    expect(f.skills.investigacao).toHaveLength(1) // o diagnóstico fiado vale a mesma prática
    let o: Oficina = f.o
    for (let k = 0; k < 4; k++) o = ok(passo(o, {}, inv(0), c, k, {})).o
    const e = ok(entregar(o, {}, inv(0), cat, c, 'd'))
    expect(count(e.inv, 'euro')).toBe(c.paga - c.peca.preco)
  })
})

describe('o que as skills mudam na oficina', () => {
  it('Fabricação: os primeiros passos já saem certos; a caixa de ferramentas soma +1', () => {
    expect(passosProntos(c, {})).toBe(0)
    expect(passosProntos(c, { fabricacao: 2 })).toBe(2)
    expect(passosProntos(c, { fabricacao: 9 })).toBe(3)
    expect(efetivos({}, { 'sk-werkzeugkasten': 1 }).fabricacao).toBe(1)
    const o = ok(diagnosticar(emptyOficina(), {}, inv(10), cat, c, certa)).o
    // com Fabricação 2, o próximo passo é o terceiro
    expect(ok(passo(o, {}, inv(0), c, 2, { fabricacao: 2 })).o.andamento.wecker.deslizes).toBe(0)
  })

  it('Investigação 2: uma causa errada já vem descartada', () => {
    expect(descartada(c, {})).toBe(-1)
    const i = descartada(c, { investigacao: 2 })
    expect(c.causas[i].certa).toBeFalsy()
  })
})

describe('a oficina não acaba', () => {
  it('dois consertos por dia; rodada nova quando todos foram entregues', () => {
    expect(consertosDoDia(CONSERTOS, 'd1', emptyOficina())).toHaveLength(2)
    const o: Oficina = { andamento: {}, entregues: Object.fromEntries(CONSERTOS.map(x => [x.id, { dia: 'd1', paga: 1 }])) }
    expect(renovarOficina(CONSERTOS, o, 'd1')).toBe(o)
    const n = renovarOficina(CONSERTOS, o, 'd2')
    expect(n.rodada).toBe(1)
    // a nova rodada paga de novo (operação com a rodada no id)
    let x = ok(diagnosticar(n, {}, inv(10), cat, c, certa)).o
    for (let k = 0; k < 4; k++) x = ok(passo(x, {}, inv(0), c, k, {})).o
    const used: Inventory = { items: { euro: 10 }, ops: [`oficina:${c.id}:paga`] }
    expect(count(ok(entregar(x, {}, used, cat, c, 'd2')).inv, 'euro')).toBe(10 + c.paga)
  })
})
