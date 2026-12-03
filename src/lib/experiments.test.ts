import { describe, it, expect } from 'vitest'
import { assign, createExperiment, dueTests, recordTest, results, checkAnswer, wilson, fisher, finished, nextTestAt, reportMd, testWindow } from './experiments'

const DAY = 864e5
const words = (n: number) => Array.from({ length: n }, (_, i) => ({ w: 'wort' + 'x'.repeat(i % 5) + i, pt: 'palavra ' + i, ex: `Das ist ein ___ ${i}.` }))

describe('sorteio', () => {
  it('balanceado e reprodutível pela semente', () => {
    const a = assign(words(20), ['retrieval', 'restudy'], 7), b = assign(words(20), ['retrieval', 'restudy'], 7)
    expect(a.map(x => x.arm)).toEqual(b.map(x => x.arm))
    expect(a.filter(x => x.arm === 'retrieval').length).toBe(10)
    const c = assign(words(10), ['retrieval', 'restudy', 'output'], 3)
    const cnt = ['retrieval', 'restudy', 'output'].map(k => c.filter(x => x.arm === k).length)
    expect(Math.max(...cnt) - Math.min(...cnt)).toBeLessThanOrEqual(1)
  })
  it('outra semente muda o sorteio', () => {
    expect(assign(words(20), ['retrieval', 'restudy'], 1).map(x => x.arm)).not.toEqual(assign(words(20), ['retrieval', 'restudy'], 2).map(x => x.arm))
  })
  it('remove duplicatas e itens sem tradução', () => {
    const e = createExperiment({ lang: 'de', title: 't', arms: ['retrieval', 'restudy'], items: [{ w: 'Hund', pt: 'cão', ex: '' }, { w: 'hund', pt: 'cão', ex: '' }, { w: 'Katze', pt: '', ex: '' }], seed: 1 })
    expect(e.items.length).toBe(1)
  })
})

describe('agenda dos testes', () => {
  const t0 = Date.UTC(2026, 11, 3, 12)
  const mk = () => { const e = createExperiment({ lang: 'ja', title: 't', arms: ['retrieval', 'restudy'], items: words(6), seed: 5, now: t0 }); e.studiedAt = t0; e.items.forEach(i => { i.done = true; i.studyMs = 30000 }); return e }
  it('janelas: 1 d vai até o dia 4; 7 d até o 18; 30 d até o 45', () => {
    expect(testWindow(1, [1, 7, 30])).toEqual([1, 4]); expect(testWindow(7, [1, 7, 30])).toEqual([7, 18]); expect(testWindow(30, [1, 7, 30])).toEqual([30, 45])
  })
  it('nada antes de 1 dia; teste de 1 dia depois; some quando feito', () => {
    const e = mk()
    expect(dueTests(e, t0 + 0.5 * DAY)).toBeNull()
    const d = dueTests(e, t0 + 1.2 * DAY)!; expect(d.delay).toBe(1); expect(d.items.length).toBe(6)
    d.items.forEach(it => recordTest(e, it.id, 1, it.w, 3000, t0 + 1.2 * DAY))
    expect(dueTests(e, t0 + 1.3 * DAY)).toBeNull()
    expect(nextTestAt(e, t0 + 1.3 * DAY)).toBe(t0 + 7 * DAY)
  })
  it('teste perdido expira e o experimento termina sem ele', () => {
    const e = mk()
    expect(dueTests(e, t0 + 5 * DAY)).toBeNull()             // perdeu o de 1 dia
    expect(dueTests(e, t0 + 8 * DAY)!.delay).toBe(7)
    expect(finished(e, t0 + 46 * DAY)).toBe(true)
  })
  it('atraso registrado', () => { const e = mk(); expect(recordTest(e, 'i0', 7, 'x', 1000, t0 + 9.5 * DAY).late).toBe(2.5) })
})

describe('correção da resposta', () => {
  it.each([
    ['Hund', 'der Hund', true], ['hund', 'Hund', true], ['Krankenhaus', 'Krankenhuas', false], ['Krankenhaus', 'Krankenhau', true],
    ['médico', 'medico', true], ['café', 'cafe', true], ['gato', 'pato', false],
    ['病院', '病院', true], ['病院', '美容院', false],
    ['مستشفى', 'مستشفى', true], ['كِتَاب', 'كتاب', true], ['', 'x', false],
  ])('%s vs %s', (target, ans, ok) => expect(checkAnswer(ans as string, target as string)).toBe(ok))
})

describe('estatística', () => {
  it('Wilson', () => { const [a, b] = wilson(8, 10); expect(a).toBeCloseTo(0.49, 2); expect(b).toBeCloseTo(0.943, 2); expect(wilson(0, 0)).toEqual([0, 1]) })
  it('Fisher exato bicaudal (valores de referência)', () => {
    expect(fisher(8, 2, 1, 5)).toBeCloseTo(0.0350, 3)   // tabela clássica 8/2 × 1/5
    expect(fisher(5, 5, 5, 5)).toBeCloseTo(1, 5)
    expect(fisher(10, 0, 0, 10)).toBeCloseTo(1.0825e-5, 7)
  })
  it('resultado por braço, por intervalo e por minuto', () => {
    const t0 = 0, e = createExperiment({ lang: 'ar', title: 't', arms: ['retrieval', 'restudy'], items: words(20), seed: 9, now: t0 })
    e.studiedAt = t0
    e.items.forEach(it => { it.done = true; it.studyMs = it.arm === 'retrieval' ? 60000 : 40000; recordTest(e, it.id, 7, '', 1000, 7 * DAY, it.arm === 'retrieval') })
    const r = results(e)
    const R = r.arms.find(a => a.arm === 'retrieval')!, S = r.arms.find(a => a.arm === 'restudy')!
    expect(R.byDelay[1]).toMatchObject({ k: 10, n: 10, p: 1 }); expect(S.byDelay[1].p).toBe(0)
    expect(R.perMin).toBeCloseTo(1); expect(S.perMin).toBe(0)
    expect(r.compare[0].p).toBeLessThan(0.001); expect(r.verdict).toContain('Recuperação'); expect(r.verdict).toContain('7 dias')
    expect(reportMd(e, 'Árabe')).toContain('| Recuperação | 10 | 10.0 |')
  })
})

describe('desfecho principal pré-registrado', () => {
  const mk = () => { const e = createExperiment({ lang: 'de', title: 't', arms: ['retrieval', 'restudy'], items: words(20), seed: 9, now: 0 }); e.studiedAt = 0; e.items.forEach(it => { it.done = true; it.studyMs = 30000 }); return e }
  it('só o teste de 1 dia: aguarda o de 7', () => {
    const e = mk(); e.items.forEach(it => recordTest(e, it.id, 1, '', 1, DAY, it.arm === 'retrieval'))
    expect(results(e).verdict).toContain('Aguardando o desfecho principal (teste de 7 dias)')
  })
  it('com 30 dias diferente, o veredito continua no de 7', () => {
    const e = mk()
    e.items.forEach(it => { recordTest(e, it.id, 7, '', 1, 7 * DAY, true); recordTest(e, it.id, 30, '', 1, 30 * DAY, it.arm === 'retrieval') })
    const v = results(e).verdict
    expect(v).toContain('Sem diferença clara no desfecho principal (7 dias')
  })
})
