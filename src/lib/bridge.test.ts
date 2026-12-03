import { describe, expect, it } from 'vitest'
import { inboxDocs, mergeSnaps, preferCard, snapFrom, upsertSql, type BridgeSnap } from './bridge'

const art = (over: Partial<BridgeSnap> = {}): BridgeSnap => ({
  v: 1, at: 100, langs: {
    de: {
      cards: [{ id: 'c1', lemma: 'Haus', front: 'das **Haus**', reps: 3, last: 50, state: 'review' }],
      events: [{ id: 'e1', t: 40, kind: 'review' }],
      audio: [],
    },
  }, ...over,
})

describe('ponte', () => {
  it('empate de estudo fica com o Artifact; estudo maior no servidor vence', () => {
    const same = preferCard({ id: 'c', lemma: 'Haus', reps: 2, last: 10, front: 'a' }, { id: 'c', lemma: 'Haus', reps: 2, last: 10, front: 'b' })
    expect(same.front).toBe('a')
    const more = preferCard({ id: 'c', lemma: 'Haus', reps: 2, last: 10 }, { id: 'c', lemma: 'Haus', reps: 4, last: 20, due: 99, front: 'b' })
    expect(more.reps).toBe(4)
    expect(more.due).toBe(99)
    expect(more.front).toBe('b')
  })

  it('funde os dois lados sem perder evento, áudio nem card, e gone não volta', () => {
    const server: BridgeSnap = {
      v: 1, at: 200, langs: {
        de: {
          cards: [
            { id: 'c1', lemma: 'Haus', reps: 1, last: 10 },
            { id: 'c2', lemma: 'Baum', pt: 'árvore', reps: 0, last: 0 },
          ],
          events: [{ id: 'e2', t: 80, kind: 'mine' }],
          audio: [{ hash: 'h1', text: 'das Haus', voice: 'de-1', at: 90, cardId: 'c1' }],
          gone: ['c9'],
        },
      },
    }
    const m = mergeSnaps(art(), server)
    const de = m.langs.de
    expect(de.cards.find(c => c.id === 'c1')?.reps).toBe(3)
    expect(de.cards.map(c => c.id).sort()).toEqual(['c1', 'c2'])
    expect(de.events.map(e => e.id).sort()).toEqual(['e1', 'e2'])
    expect(de.audio.map(a => a.hash)).toEqual(['h1'])
    expect(de.gone).toEqual(['c9'])
    const again = mergeSnaps(m, server)
    expect(again.langs.de.cards.map(c => c.id).sort()).toEqual(['c1', 'c2'])
    expect(again.langs.de.events).toHaveLength(2)
  })

  it('a volta ao Artifact só pede card que ele não tem', () => {
    const merged = mergeSnaps(art(), { v: 1, at: 200, langs: { de: { cards: [{ id: 'c2', lemma: 'Baum', pt: 'árvore' }], events: [], audio: [] } } })
    const docs = inboxDocs(art(), merged, 300)
    expect(docs).toHaveLength(1)
    expect(docs[0].lang).toBe('de')
    expect(docs[0].payload.cards.map(c => c.lemma)).toEqual(['Baum'])
    expect(inboxDocs(merged, merged, 300)).toEqual([])
  })

  it('o SQL é repetível e não apaga o que o outro lado estudou mais', () => {
    const sql = upsertSql(mergeSnaps(art(), art()))
    expect(sql.startsWith('BEGIN;')).toBe(true)
    expect(sql).toContain('ON CONFLICT (lang, id) DO UPDATE')
    expect(sql).toContain('bridge_card.reps < EXCLUDED.reps')
    expect(sql).toContain('ON CONFLICT (lang, id) DO NOTHING')
    expect(sql.trimEnd().endsWith('COMMIT;')).toBe(true)
  })

  it('lê o backup do app, inclusive evento que vem em lote', () => {
    const snap = snapFrom({
      format: 'idiomas-export', v: 1, exportedAt: '2026-12-03T12:00:00.000Z',
      langs: {
        de: {
          cards: [{ id: 'c1', lemma: 'Haus', reps: 2, last: 10 }],
          events: [{ v: 1, events: [{ id: 'e1', t: 10, kind: 'review', grade: 3 }] }],
        },
        'nao-e-idioma': { cards: [{ id: 'x', lemma: 'x' }], events: [] },
      },
    })
    expect(snap.langs.de.cards[0].lemma).toBe('Haus')
    expect(snap.langs.de.events[0]).toMatchObject({ id: 'e1', kind: 'review', grade: 3 })
    expect(snap.langs['nao-e-idioma']).toBeUndefined()
    expect(snapFrom(art()).langs.de.cards).toHaveLength(1)
  })
})
