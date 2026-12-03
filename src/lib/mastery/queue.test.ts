import { describe, expect, it } from 'vitest'
import { sessionQueue, prereqOk, cardCat } from './queue'
import { grammarGraph } from './prereq'
import { newAllowance, defaultAgenda } from '../schedule/agenda'
import { dayNo, type Card } from '../fsrs'

const NOW = Date.parse('2026-12-03T12:00:00Z'), DAY = 864e5
const rev = (i: number, domain = 'leitura'): Card => ({ id: 'r' + i, word: 'w' + i, lemma: 'w' + i, front: 'w' + i, created: i, domain, state: 'review', due: NOW - DAY, S: 5, D: 5, last: NOW - 6 * DAY, reps: 3, v: 6 })
const fresh = (i: number, extra: Partial<Card> = {}): Card => ({ id: 'n' + i, word: 'n' + i, lemma: 'n' + i, front: 'n' + i, created: 1000 + i, domain: 'vocab', state: 'new', ...extra })
const g = grammarGraph('de')
const base = { now: NOW, allowance: 20, doneReviews: 0, doneNew: 0, graph: g, node: () => undefined }

describe('fila do dia: agenda W02 + sessão W09', () => {
  it('cota de ~20 % de novos sobre as revisões do dia, dentro do teto da agenda', () => {
    const cards = [...Array.from({ length: 40 }, (_, i) => rev(i)), ...Array.from({ length: 30 }, (_, i) => fresh(i))]
    const q = sessionQueue(cards, base).queue
    expect(q.filter(c => c.state === 'new').length).toBe(10)
    expect(q.length).toBe(50)
  })
  it('o teto da agenda vence a cota (dia leve, plantão)', () => {
    const cards = [...Array.from({ length: 40 }, (_, i) => rev(i)), ...Array.from({ length: 30 }, (_, i) => fresh(i))]
    const off = { ...defaultAgenda(), blocked: [{ from: '2026-12-03', to: '2026-12-03', mode: 'off' as const }] }
    const allowance = newAllowance(20, dayNo(NOW), 0, off)
    expect(allowance).toBe(0)
    expect(sessionQueue(cards, { ...base, allowance }).queue.some(c => c.state === 'new')).toBe(false)
  })
  it('a cota vale para o dia: revisões e novos já feitos contam ao recalcular a cada nota', () => {
    const cards = [...Array.from({ length: 4 }, (_, i) => rev(i)), ...Array.from({ length: 30 }, (_, i) => fresh(i))]
    // 36 revisões e 8 novos já feitos hoje: 40 revisões no dia → cota 10 → sobram 2
    const q = sessionQueue(cards, { ...base, doneReviews: 36, doneNew: 8 }).queue
    expect(q.filter(c => c.state === 'new').length).toBe(2)
  })
  it('novo cuja construção depende de base frágil (com evidência) fica travado; sem evidência não trava', () => {
    const cards = [...Array.from({ length: 20 }, (_, i) => rev(i)), fresh(1, { domain: 'recast', cat: 'Concordância' }), fresh(2)]
    const weak = sessionQueue(cards, { ...base, node: n => (n === 'Gênero/Artigo' ? { p: 0.3, n: 4 } : undefined) })
    expect(weak.locked.map(c => c.id)).toEqual(['n1'])
    expect(weak.queue.some(c => c.id === 'n1')).toBe(false)
    const none = sessionQueue(cards, base)
    expect(none.queue.some(c => c.id === 'n1')).toBe(true)
    const strong = sessionQueue(cards, { ...base, node: n => (n === 'Gênero/Artigo' ? { p: 0.9, n: 6 } : undefined) })
    expect(strong.locked.length).toBe(0)
  })
  it('cards antigos do recast guardavam a categoria no pt', () => {
    expect(cardCat({ domain: 'recast', pt: 'Concordância' }, g)).toBe('Concordância')
    expect(cardCat({ domain: 'leitura', pt: 'casa' }, g)).toBeUndefined()
    expect(prereqOk(g, 'Ordem das palavras', () => ({ p: 0, n: 9 })).ok).toBe(true)
  })
  it('intercala por tópico: nunca mais de 5 seguidos do mesmo domínio', () => {
    const cards = [...Array.from({ length: 12 }, (_, i) => rev(i, 'leitura')), ...Array.from({ length: 4 }, (_, i) => rev(100 + i, 'erro'))]
    const q = sessionQueue(cards, { ...base, allowance: 0 }).queue
    let run = 0, best = 0
    q.forEach((c, i) => { run = i && q[i - 1].domain === c.domain ? run + 1 : 1; best = Math.max(best, run) })
    expect(best).toBeLessThanOrEqual(5)
  })
})
