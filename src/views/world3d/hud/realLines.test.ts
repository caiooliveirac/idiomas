import { describe, it, expect } from 'vitest'
import { pickLine, type RealLine } from './realLines'

const L = (key: string, text: string, lemmas: string[] = []): RealLine => ({ key, text, src: '/x.mp3', credit: 'c', lemmas })
const list = [L('a', 'Ich habe Hunger.'), L('b', 'Der Arzt kommt gleich.', ['arzt', 'kommen']), L('c', 'Wo ist die Notaufnahme?')]

describe('frase real do morador', () => {
  it('sem frase, nada', () => expect(pickLine([], 'x', [])).toBeNull())
  it('prefere a frase com a palavra em revisão (lema ou texto)', () => {
    expect(pickLine(list, 'npc1', ['Arzt'])?.key).toBe('b')
    expect(pickLine(list, 'npc1', ['Notaufnahme'])?.key).toBe('c')
  })
  it('sem palavra em comum: fixa por morador e dia, e varia entre moradores', () => {
    expect(pickLine(list, 'npc1|2026-12-04', ['zzz'])?.key).toBe(pickLine(list, 'npc1|2026-12-04', ['zzz'])?.key)
    const keys = new Set(['a', 'b', 'c', 'd', 'e', 'f'].map(s => pickLine(list, s, [])?.key))
    expect(keys.size).toBeGreaterThan(1)
  })
})
