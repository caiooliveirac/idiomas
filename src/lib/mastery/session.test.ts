import { describe, expect, it } from 'vitest'
import { interleave, buildSession, firstTry, type SessionItem } from './session'

const run = (xs: { topic: string }[]) => { let best = 0, cur = 0; xs.forEach((x, i) => { cur = i && xs[i - 1].topic === x.topic ? cur + 1 : 1; best = Math.max(best, cur) }); return best }
const it_ = (n: number, topic: string, isNew = false, prereqOk?: boolean): SessionItem[] => Array.from({ length: n }, (_, i) => ({ id: topic + i + (isNew ? 'n' : ''), topic, isNew, prereqOk }))

describe('intercalação', () => {
  it('nunca mais de 5 seguidos do mesmo tópico quando há alternativa', () => {
    const xs = [...it_(12, 'leitura'), ...it_(4, 'erro'), ...it_(3, 'estudio')]
    const o = interleave(xs); expect(run(o)).toBeLessThanOrEqual(5); expect(o.length).toBe(xs.length)
  })
  it('sem alternativa, mantém (não perde itens)', () => expect(interleave(it_(8, 'x')).length).toBe(8))
  it('estável: se já está bom, não mexe', () => { const xs = [...it_(3, 'a'), ...it_(3, 'b')]; expect(interleave(xs)).toEqual(xs) })
})

describe('construtor de sessão', () => {
  it('~20 % de novos e só com pré-requisito liberado', () => {
    const s = buildSession([...it_(40, 'leitura'), ...it_(20, 'erro', true), ...it_(5, 'gram', true, false)])
    const nNew = s.order.filter(x => x.isNew).length
    expect(nNew).toBe(10)                                   // 40 revisões → 10 novos = 20 % de 50
    expect(s.order.some(x => x.topic === 'gram')).toBe(false)
    expect(s.locked.length).toBe(5); expect(s.deferred.length).toBe(10)
  })
  it('quem começa sem revisões ainda recebe o piso de novos', () => {
    expect(buildSession(it_(12, 'a', true)).order.length).toBe(5)
  })
  it('novos ficam espalhados, não amontoados no fim', () => {
    const s = buildSession([...it_(20, 'r'), ...it_(5, 'n', true)])
    const pos = s.order.map((x, i) => (x.isNew ? i : -1)).filter(i => i >= 0)
    expect(pos[0]).toBeLessThan(10)
  })
})

describe('acerto na 1ª tentativa', () => {
  it('conta só a primeira resposta do item no dia, e com dica não conta como acerto', () => {
    const D = 864e5
    const r = firstTry([
      { t: 1, item: 'a', topic: 'Caso', ok: false }, { t: 2, item: 'a', topic: 'Caso', ok: true },
      { t: 3, item: 'b', topic: 'Caso', ok: true, hints: 1 }, { t: D + 1, item: 'a', topic: 'Caso', ok: true },
      { t: 4, item: 'は', topic: 'Partícula', ok: true },
    ])
    expect(r['Caso']).toEqual({ n: 3, ok: 1, rate: 1 / 3 })
    expect(r['Partícula'].rate).toBe(1)
  })
})

describe('intercalação entre notas (revisão do Codex)', () => {
  it('considera os tópicos já mostrados antes do recálculo da fila', () => {
    const o = interleave([...it_(3, 'a'), ...it_(2, 'b')], 5, ['a', 'a', 'a', 'a', 'a'])
    expect(o[0].topic).toBe('b')
  })
})
