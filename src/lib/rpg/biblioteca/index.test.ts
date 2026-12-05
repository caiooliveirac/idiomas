import { describe, expect, it } from 'vitest'
import {
  ANTIPADROES, CATALOGO, HOMENAGENS_SEGURAS, buscarPadroes, padraoPorId,
  validarCatalogo, VOCABULARIO, type Padrao,
} from './index'
import { lerCatalogo, prepararLote } from '../../../../scripts/rpg/biblioteca.mjs'

const ids = (ps: readonly Padrao[]) => ps.map(p => p.id)

describe('biblioteca criativa · catálogo e proveniência', () => {
  it('carrega e valida todas as entradas que o pipeline lê, com três naturezas e repertório amplo', () => {
    expect(CATALOGO.length).toBeGreaterThanOrEqual(40)
    expect(validarCatalogo()).toEqual([])
    expect(ids(CATALOGO)).toEqual(ids(lerCatalogo()).sort())
    expect(new Set(CATALOGO.map(p => p.natureza))).toEqual(new Set(VOCABULARIO.natureza))
    expect(new Set(CATALOGO.flatMap(p => p.modalidade))).toEqual(new Set(VOCABULARIO.modalidade))
    expect(new Set(CATALOGO.flatMap(p => p.referencias.map(r => r.obra))).size).toBeGreaterThan(15)
    expect(CATALOGO.every(p => p.rotas.alternativas.length >= 2)).toBe(true)
    expect(CATALOGO.some(p => p.confianca === 'baixa' && p.fontes.some(f => f.acesso === 'indexada'))).toBe(true)
  })
  it('resolve ids canônicos, protege dados compartilhados, expõe anti-padrões e homenagens', () => {
    const p = padraoPorId('bib-rito-de-oficio')!
    expect(p).toBeDefined()
    expect(padraoPorId('inexistente')).toBeUndefined()
    expect(Object.isFrozen(p.rotas.alternativas)).toBe(true)
    expect(ANTIPADROES.length).toBe(CATALOGO.length)
    expect(ANTIPADROES.map(x => x.antipadrao).join(' ')).toMatch(/fetch/i)
    expect(HOMENAGENS_SEGURAS.length).toBeGreaterThanOrEqual(5)
    expect(HOMENAGENS_SEGURAS).toContain(p)
  })
  it('recusa id duplicado, proveniência incompleta, vocabulário inválido e campos vazios', () => {
    const p = CATALOGO[0]
    const erros = validarCatalogo([p, {
      ...p, nome: '  ', mecanismo: null, natureza: 'desconhecida', tags: ['inexistente'],
      fontes: [{ url: 'javascript:alert(1)', acessoEm: '2026-02-30', tipo: 'blog', nota: '', acesso: 'indexada' }],
      confianca: 'alta', rotas: { ...p.rotas, alternativas: ['Só uma'] },
    }])
    for (const campo of ['id: duplicado', 'nome:', 'mecanismo:', 'natureza:', 'tags:',
      'fontes.0.url:', 'fontes.0.acessoEm:', 'fontes.0.tipo:', 'fontes.0.nota:', 'rotas.alternativas:', 'confianca:'])
      expect(erros.join('\n')).toContain(campo)
    expect(validarCatalogo(null).length).toBeGreaterThan(0)
    expect(validarCatalogo([{ id: 'bib-incompleto' }, null]).length).toBeGreaterThan(10)
  })
  it('pipeline valida lote inteiro antes de escrever, inclusive duplicatas internas e já existentes', () => {
    const p = { ...CATALOGO[0], id: 'bib-novo-teste' }
    const novo = JSON.parse(prepararLote(CATALOGO, [p]))
    expect(novo).toEqual([p])
    expect(() => prepararLote(CATALOGO, [p, p])).toThrow(/duplicado/)
    expect(() => prepararLote(CATALOGO, [CATALOGO[0]])).toThrow(/duplicado/)
    expect(() => prepararLote(CATALOGO, [{ ...p, fontes: [] }])).toThrow(/fontes/)
  })
})

describe('busca determinística · contrato para o Diretor', () => {
  it('recupera contextos específicos e distintos, sem completar com candidatos irrelevantes', () => {
    const a = buscarPadroes({ natureza: 'mistério', modalidade: 'investigação', duracao: 'curto', n: 5, seed: 'de:2026-12-05' })
    const b = buscarPadroes({ natureza: 'recorrente', tom: 'afeto', duracao: 'vários capítulos', n: 5, seed: 'de:2026-12-05' })
    expect(a).toHaveLength(5)
    expect(b).toHaveLength(5)
    expect(a.every(x => x.natureza === 'misterio' && x.modalidade.includes('investigacao') && x.duracao === 'curto')).toBe(true)
    expect(b.every(x => x.natureza === 'recorrente' && x.tom === 'afeto' && x.duracao === 'varios-capitulos')).toBe(true)
    expect(ids(a).some(id => ids(b).includes(id))).toBe(false)
    expect(buscarPadroes({ natureza: 'misterio', duracao: 'sazonal' })).toEqual([])
  })
  it('combina facetas, prioriza sobreposição de tags e aceita exclusão de padrões recentes', () => {
    const query = { natureza: ['cotidiano', 'misterio'], tags: ['arquivo', 'micro-historia', 'pista'], n: 20, seed: 42 }
    const resultados = buscarPadroes(query)
    const overlap = (p: Padrao) => query.tags.filter(t => p.tags.some(tag => tag === t)).length
    expect(resultados.length).toBeGreaterThan(2)
    expect(resultados.every(p => overlap(p) > 0)).toBe(true)
    expect(resultados.map(overlap)).toEqual(resultados.map(overlap).sort((a,b) => b-a))
    expect(buscarPadroes({ ...query, excluir: [resultados[0].id] })).not.toContain(resultados[0])
  })
  it('mantém ordenação por semente, mesmo após consultas diferentes; varia só no empate', () => {
    const q = { n: 20, seed: 'de/dia/paul' }
    const a = ids(buscarPadroes(q))
    expect(ids(buscarPadroes({ ...q, seed: 'de/dia/curadora' }))).not.toEqual(a)
    buscarPadroes({ texto: 'festa', n: 1, seed: 99 })
    expect(ids(buscarPadroes(q))).toEqual(a)
    for (const seed of [0, 1, 2, 'amanhã']) {
      const ps = buscarPadroes({ tags: ['arquivo', 'micro-historia', 'pista'], natureza: 'misterio', seed })
      expect(ps[0].tags).toEqual(expect.arrayContaining(['arquivo', 'micro-historia', 'pista']))
    }
  })
  it('texto encontra obra, nome e adaptação, independentemente de acentos e caixa', () => {
    expect(buscarPadroes({ texto: 'FOTOGRAFIA sem DATA Martinstor', n: 50 })[0].id).toBe('bib-fotografia-sem-data')
    expect(ids(buscarPadroes({ texto: 'WANDERGESELLE' }))).toContain('bib-rito-de-oficio')
    expect(ids(buscarPadroes({ texto: 'ragnarok online', n: 50 }))).toContain('bib-praca-de-reencontros')
    expect(ids(buscarPadroes({ texto: 'fotografia', n: 50 })))
      .toEqual(ids(buscarPadroes({ texto: 'FOToGráfia', n: 50 })))
    expect(ids(buscarPadroes({ texto: 'Chrono Trigger 1995' }))).toContain('bib-lugar-em-dois-tempos')
    expect(ids(buscarPadroes({ tags: ['micro história'], n: 50 }))).toContain('bib-fotografia-sem-data')
    expect(buscarPadroes({ texto: 'zzzz-inexistente' })).toEqual([])
    expect(buscarPadroes({ n: 0 })).toEqual([])
    expect(buscarPadroes({ n: -3 })).toEqual([])
  })
})
