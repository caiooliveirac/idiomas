import { describe, it, expect } from 'vitest'
import { probeLevel, probeLevels, vocabToLevel, dueSkills, gains, studyMinutes, latest, type Assessment } from './assess'

describe('sonda de compreensão', () => {
  it('passa A2 e B1, falha B2 com 1/3: B1 + 0,3', () => expect(probeLevel([{ level: 2, ok: 3, n: 3 }, { level: 3, ok: 2, n: 3 }, { level: 4, ok: 1, n: 3 }])).toBeCloseTo(3.3))
  it('falha o mais baixo: meio nível abaixo dele', () => expect(probeLevel([{ level: 2, ok: 0, n: 3 }, { level: 3, ok: 3, n: 3 }])).toBe(1.5))
  it('não pula buracos: passar só o mais alto não conta', () => expect(probeLevel([{ level: 1, ok: 3, n: 3 }, { level: 2, ok: 0, n: 3 }, { level: 3, ok: 3, n: 3 }])).toBe(1))
  it('passa tudo', () => expect(probeLevel([{ level: 3, ok: 3, n: 3 }, { level: 4, ok: 2, n: 3 }, { level: 5, ok: 3, n: 3 }])).toBe(5))
  it('níveis em volta do atual', () => { expect(probeLevels(4)).toEqual(['B1', 'B2', 'C1']); expect(probeLevels(0.5)).toEqual(['A1', 'A2', 'B1']); expect(probeLevels(6)).toEqual(['B1', 'B2', 'C1']) })
})

describe('vocabulário → nível (Milton 2010)', () => {
  it.each([[0, 0.5], [750, 1], [2000, 2], [2500, 2.5], [3500, 4], [5000, 6]])('%i palavras', (n, x) => expect(vocabToLevel(n)).toBeCloseTo(x as number, 5))
  it('monótono', () => { let p = -1; for (let n = 0; n <= 5000; n += 100) { const x = vocabToLevel(n); expect(x).toBeGreaterThanOrEqual(p); p = x } })
})

const A = (skill: any, t: number, x: number, studyMin: number, method: any = 'sonda'): Assessment => ({ id: String(t), date: '', t, skill, method, x, studyMin })
describe('periodicidade e ganho', () => {
  const D = 864e5
  it('vencidas: nunca feitas ou > 28 dias; autoavaliação não conta', () => {
    const l = [A('leitura', 0, 3, 0), A('escuta', 20 * D, 3, 0), A('fala', 29 * D, 3, 0, 'autoavaliacao')]
    expect(dueSkills(l, 30 * D)).toEqual(['leitura', 'escrita', 'fala', 'vocabulario'])
  })
  it('ganho por 10 h', () => {
    const g = gains([A('leitura', 0, 3, 600), A('leitura', 30 * D, 3.5, 1800), A('escuta', 0, 2, 0)])
    expect(g).toHaveLength(1); expect(g[0].per10h).toBeCloseTo(0.25); expect(g[0].days).toBe(30)
  })
  it('menos de 1 h entre medidas: sem taxa', () => expect(gains([A('fala', 0, 2, 100), A('fala', D, 3, 130)])[0].per10h).toBeNull())
  it('última objetiva', () => expect(latest([A('leitura', 1, 3, 0), A('leitura', 2, 5, 0, 'autoavaliacao')], 'leitura')!.x).toBe(3))
  it('minutos de estudo', () => expect(studyMinutes({ a: { id: '2026-12-01', sec: { ler: 600, cards: 300 } } as any, b: { id: '2026-12-02', sec: { ouvir: 60 } } as any }, '2026-12-01')).toBe(15))
})
