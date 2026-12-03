import { describe, expect, it } from 'vitest'
import { SCENES } from '../../data/scenes'
import { autoRoute, buildPalace, hardestCards } from './palace'
import { imageEarns, mnemoEarns } from './dual'
import type { Card } from '../fsrs'

const card = (id: string, lemma: string, x: Partial<Card> = {}): Card => ({ id, word: lemma, lemma, front: '', created: 0, state: 'review', S: 10, lapses: 0, ...x })

describe('palácio da memória', () => {
  it('rota visita todos os objetos uma vez, de forma determinística e sem cruzamento evitável', () => {
    for (const s of SCENES) {
      const r = autoRoute(s)
      const nested = new Set(s.relations.filter(x => ['on', 'in', 'under'].includes(x.rel)).map(x => x.a))
      expect(new Set(r).size).toBe(r.length)
      expect(r.length).toBe(s.objects.length - nested.size)
      for (const k of nested) expect(r).not.toContain(k)
      expect(autoRoute(s)).toEqual(r)
      if (s.id === 'sala') expect(r[0]).toBe('sofa')
    }
  })
  it('escolhe as palavras mais esquecidas, sem cards visuais nem novos', () => {
    const cs = [card('a', 'leicht'), card('b', 'schwer', { lapses: 3 }), card('c', 'Tisch', { vis: { k: 'scene', s: 'cozinha', o: 'table' }, lapses: 9 }), card('d', 'neu', { state: 'new' }), card('e', 'fragil', { lapses: 1, S: 2 }), card('f', 'SCHWER', { lapses: 2 })]
    expect(hardestCards(cs, 3).map(c => c.id)).toEqual(['b', 'e', 'a'])
  })
  it('monta 1 palavra por locus na ordem da rota', () => {
    const s = SCENES[0], cs = Array.from({ length: 20 }, (_, i) => card('c' + i, 'w' + i, { lapses: 20 - i }))
    const p = buildPalace(s, 'de', cs, 1)
    expect(p.stops.map(x => x.o)).toEqual(autoRoute(s))
    expect(p.stops[0].word).toBe('w0')
  })
})

describe('codificação dual', () => {
  it('imagem só onde ela é a pista', () => {
    expect(imageEarns({ vis: { k: 'scene', s: 'x', o: 'y' } }).ok).toBe(true)
    expect(imageEarns({ vis: { k: 'occl', s: 'x', g: 1 } }).ok).toBe(true)
    expect(imageEarns({ lapses: 0, state: 'review' }).ok).toBe(false)
    expect(imageEarns({ lapses: 2, state: 'review' }).ok).toBe(true)
  })
  it('mnemônico precisa de palavra-chave ligada na legenda', () => {
    const shapes = Array.from({ length: 5 }, () => ['c', 10, 10, 5, 'red'] as any)
    expect(mnemoEarns({ keyword: 'TÁXI', caption: 'Um TÁXI carrega a xícara', shapes }).ok).toBe(true)
    expect(mnemoEarns({ keyword: 'TÁXI', caption: 'Uma xícara bonita', shapes }).ok).toBe(false)
    expect(mnemoEarns({ caption: 'x', shapes }).ok).toBe(false)
  })
})
