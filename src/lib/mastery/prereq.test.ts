import { describe, expect, it } from 'vitest'
import { addEdge, validate, layers, unlocked, grammarGraph, secured, type Graph } from './prereq'
import { LANGS } from '../languages'

const g0: Graph = { nodes: ['a', 'b', 'c'], edges: [{ pre: 'a', dep: 'b' }, { pre: 'b', dep: 'c' }] }

describe('grafo de pré-requisitos', () => {
  it('aresta que fecha ciclo é recusada e o caminho é listado', () => {
    const r: any = addEdge(g0, { pre: 'c', dep: 'a' })
    expect(r.ok).toBe(false)
    if (!r.ok) { expect(r.cycle).toEqual(['a', 'b', 'c', 'a']); expect(r.reason).toMatch(/a → b → c → a/) }
  })
  it('autodependência é recusada', () => expect(addEdge(g0, { pre: 'a', dep: 'a' }).ok).toBe(false))
  it('aresta válida entra; repetida não duplica', () => {
    const r = addEdge(g0, { pre: 'a', dep: 'c' }); expect(r.ok).toBe(true)
    if (r.ok) { const r2 = addEdge(r.g, { pre: 'a', dep: 'c' }); expect(r2.ok && r2.g.edges.length).toBe(3) }
  })
  it('validate acha ciclo num grafo vindo de fora (ex.: agente)', () => {
    const bad: Graph = { nodes: ['x', 'y', 'z'], edges: [{ pre: 'x', dep: 'y' }, { pre: 'y', dep: 'z' }, { pre: 'z', dep: 'x' }] }
    const v: any = validate(bad); expect(v.ok).toBe(false)
    if (!v.ok) { expect(v.cycle[0]).toBe(v.cycle.at(-1)); expect(v.cycle.length).toBe(4) }
    expect(validate(g0).ok).toBe(true)
  })
  it('camadas seguem a profundidade', () => expect(layers(g0)).toEqual([['a'], ['b'], ['c']]))
  it('desbloqueio: maestria ≥ 0,8 ou estabilidade ≥ 7 d em revisão', () => {
    expect(secured({ mastery: 0.85 })).toBe(true)
    expect(secured({ stability: 10, review: true })).toBe(true)
    expect(secured({ stability: 10, review: false })).toBe(false)
    expect(secured({ mastery: 0.5, stability: 3, review: true })).toBe(false)
    const u = unlocked(g0, 'c', n => (n === 'b' ? { mastery: 0.4 } : undefined))
    expect(u).toEqual({ ok: false, missing: ['b'] })
    expect(unlocked(g0, 'a', () => undefined).ok).toBe(true)
  })
  it('grafo de construções é acíclico em todos os 25 idiomas', () => {
    for (const l of LANGS) expect(validate(grammarGraph(l.code)).ok).toBe(true)
  })
  it('adapta-se ao idioma: caso em de e ar, sem caso nem gênero em ja', () => {
    expect(grammarGraph('de').nodes).toContain('Caso/Declinação')
    expect(grammarGraph('ar').nodes).toContain('Caso/Declinação')
    expect(grammarGraph('ja').nodes).not.toContain('Caso/Declinação')
    expect(grammarGraph('ja').nodes).not.toContain('Gênero/Artigo')
    expect(unlocked(grammarGraph('de'), 'Preposição/Partícula', () => undefined).missing).toEqual(['Caso/Declinação'])
  })
})

import { byPrereq } from './prereq'
describe('byPrereq', () => {
  it('base do grafo primeiro, mesmo com menos ocorrências', () => {
    const xs = [{ id: 'gen:Preposição/Partícula', n14: 6 }, { id: 'gen:Caso/Declinação', n14: 3 }, { id: 'conf:a ↔ b', n14: 9 }]
    expect(byPrereq(xs, grammarGraph('de')).map(x => x.id)).toEqual(['conf:a ↔ b', 'gen:Caso/Declinação', 'gen:Preposição/Partícula'])
  })
})
