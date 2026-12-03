import { describe, expect, it } from 'vitest'
import { inTextPrompts, keysOf } from './intext'
import { schedule, type Card } from '../fsrs'
import { norm } from '../text'

const NOW = Date.parse('2026-12-03T12:00:00Z'), DAY = 864e5
const c = (id: string, lemma: string, x: Partial<Card> = {}): Card => ({ id, word: lemma, lemma, front: lemma, created: 0, state: 'review', due: NOW - DAY, S: 4, D: 5, last: NOW - 5 * DAY, reps: 3, v: 6, ...x })
const words = (s: string) => s.split(/\s+/).map(norm).filter(Boolean)

describe('revisão dentro do texto (W15, I-88)', () => {
  it('pergunta no fim do parágrafo onde a palavra vencida aparece, uma por parágrafo', () => {
    const paras = ['Die Ärztin untersucht den Patienten gründlich.', 'Danach schreibt sie einen Befund und eine Überweisung.', 'Am Abend ist sie müde.']
    const cards = [c('a', 'der Befund'), c('b', 'die Überweisung'), c('d', 'gründlich'), c('e', 'müde', { due: NOW + DAY }), c('f', 'Abend', { state: 'new', due: undefined })]
    const p = inTextPrompts(paras.map(words), paras, cards, NOW)
    expect(p).toEqual({ 0: 'd', 1: 'a' })   // 'b' fica para outra vez (um por parágrafo); 'e' não venceu; 'f' é novo
  })
  it('respeita o máximo por texto e não repete card', () => {
    const paras = ['Haus', 'Haus', 'Haus Baum', 'Baum']
    const p = inTextPrompts(paras.map(words), paras, [c('h', 'das Haus'), c('b', 'Baum')], NOW, { max: 2 })
    expect(Object.values(p)).toEqual(['h', 'b'])
  })
  it('escrita sem espaços procura dentro do texto', () => {
    const paras = ['きのう病院に行きました。']
    expect(inTextPrompts([[]], paras, [c('j', '病院')], NOW, { noSpaces: true })).toEqual({ 0: 'j' })
  })
  it('suspenso, para revisão de agente e em aprendizagem ficam de fora', () => {
    const paras = ['Haus']
    const cards = [c('s', 'Haus', { suspended: { at: 0, why: 'x' } }), c('n', 'Haus', { needsReview: true }), c('l', 'Haus', { state: 'learning' })]
    expect(inTextPrompts(paras.map(words), paras, cards, NOW)).toEqual({})
  })
  it('artigo não conta como chave', () => {
    expect(keysOf({ word: 'die Überweisung', lemma: 'die Überweisung' })).toContain('überweisung')
    expect(keysOf({ word: 'die Überweisung', lemma: 'die Überweisung' })).not.toContain('die')
  })
  it('a nota usa o mesmo agendador: Bom empurra o vencimento', () => {
    const card = c('a', 'Befund'), after = schedule(card, 3, NOW, { ret: 0.9 })
    expect(after.due!).toBeGreaterThan(NOW + DAY)
  })
})
