import { describe, expect, it } from 'vitest'
import { confusersFor, confusersFrom } from './confusers'
import { confusables } from './item'

const today = '2026-12-03', now = Date.parse(today + 'T12:00:00Z')
const card = (lemma: string, extra: any = {}) => ({ id: lemma, word: lemma, lemma, front: `**${lemma}**`, created: 0, ...extra })

describe('distratores do contrastivo (W15, I-89)', () => {
  it('confusão ativa do W09 vem antes dos pares soltos do recast', () => {
    const gapEx = [
      { cat: 'Escolha de palavra', orig: 'Ich bin seit', fix: 'Ich bin sein', date: '2026-11-01' },   // antiga, solta
      { cat: 'Preposição/Partícula', orig: 'mit dem Bus fahren nach', fix: 'mit dem Bus fahren zu', date: '2026-12-01' },
      { cat: 'Preposição/Partícula', orig: 'gehe nach Arzt', fix: 'gehe zu Arzt', date: '2026-12-02' },
    ]
    const m = confusersFor({ gapEx, today, now })
    expect(m['zu']?.[0]).toBe('nach')
    expect(m['sein']).toContain('seit')
  })
  it('vizinhos do baralho entram mesmo sem erro no recast (aviso preventivo)', () => {
    const m = confusersFor({ cards: [card('Hals'), card('Haus'), card('bequem')], today, now })
    expect(m['Haus']).toContain('Hals')
    expect(m['bequem']).toBeUndefined()
  })
  it('vizinhos em que os dois falharam viram misconception ativa e ficam na frente', () => {
    const cards = [card('seid', { lapses: 1, state: 'relearning', last: now - 864e5 }), card('seit', { lapses: 2, state: 'relearning', last: now - 864e5 }), card('sein')]
    const m = confusersFor({ cards, today, now })
    expect(m['seit'][0]).toBe('seid')
  })
  it('o formato usa os pares do W09 mesmo quando o vizinho não está no baralho passado ao formato', () => {
    const c = card('zu', { front: 'Ich gehe **zu** meiner Ärztin.' })
    const gapEx = [{ cat: 'Preposição/Partícula', orig: 'nach Arzt', fix: 'zu Arzt', date: '2026-12-01' }, { cat: 'Preposição/Partícula', orig: 'nach Hause gehen nach', fix: 'nach Hause gehen zu', date: '2026-12-02' }]
    expect(confusables(c, [c], confusersFor({ gapEx, today, now }), 'de')[0]).toBe('nach')
  })
  it('compatível com o comportamento anterior (só gapEx)', () => {
    expect(confusersFrom([{ orig: 'は', fix: 'が' }])).toEqual({ が: ['は'], は: ['が'] })
  })
})
