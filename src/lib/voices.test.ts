import { describe, expect, it } from 'vitest'
import raw from '../data/voices.json'
import { LANGS } from './languages'
import { candidates, choose } from './voices'

describe('voices (W19, D-78)', () => {
  it('todo idioma do app tem ao menos 3 candidatas com id e prévia', () => {
    for (const l of LANGS) {
      const c = candidates(l.code)
      expect(c.length, l.code).toBeGreaterThanOrEqual(3)
      for (const v of c) {
        expect(v.id).toMatch(/^[A-Za-z0-9]{20}$/)
        expect(v.preview).toMatch(/^https:\/\//)
      }
      expect(new Set(c.map(v => v.id)).size, l.code).toBe(c.length)
    }
  })
  it('alemão já vem escolhido pela D-76', () => {
    expect((raw as any).langs.de.chosen.narr).toBe('Seca2SXp7hIZ3wdrjhWc')
  })
  it('choose não aceita voz de fora nem a mesma voz nos dois papéis', () => {
    const [a, b] = candidates('es')
    const one = choose('es', null, 'narr', a.id)!
    expect(one.narr).toBe(a.id)
    expect(choose('es', one, 'narr', 'X'.repeat(20))).toBe(one)
    expect(choose('es', one, 'second', a.id)).toBe(one)
    const two = choose('es', one, 'second', b.id)!
    expect(two.second).toBe(b.id)
    expect(choose('es', two, 'narr', b.id)!.second).toBeUndefined()
  })
})
