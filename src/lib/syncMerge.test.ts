// Fusão da fonte única (W19, D-75): card por revisões, dia por maior contador, eventos por união, resto pelo mais recente.
import { describe, it, expect } from 'vitest'
// @ts-ignore módulo .mjs do servidor, sem tipos
import { resolve, kindOf, pathOk } from '../../server/syncMerge.mjs'
// @ts-ignore módulo .mjs do servidor, sem tipos
import { runSync, memStore, checkBody } from '../../server/sync.mjs'

describe('caminhos', () => {
  it('aceita os do app e recusa o resto', () => {
    for (const p of ['global', 'l-de', 'l-de/cards/abc_1', 'l-de/events/2026-12~web-x~0', 'visual/scenes/k1']) expect(pathOk(p)).toBe(true)
    for (const p of ['', '/global', 'l-de/../x', 'sync/state', 'a//b', 'l-de/cards/a b', 'x'.repeat(301)]) expect(pathOk(p)).toBe(false)
  })
  it('classifica', () => {
    expect(kindOf('l-de/cards/a')).toBe('card')
    expect(kindOf('l-de/days/2026-12-03')).toBe('day')
    expect(kindOf('l-de/events/2026-12~a~0')).toBe('events')
    expect(kindOf('l-de/meta/lexicon')).toBe('doc')
  })
})

describe('resolve', () => {
  it('card: quem revisou mais leva o agendamento, mesmo gravado antes', () => {
    const cur = { data: { id: 'a', reps: 5, last: 10, due: 99, pt: '' }, deleted: false, at: 100 }
    const inc = { data: { id: 'a', reps: 3, last: 50, due: 20, pt: 'casa' }, deleted: false, t: 200 }
    const r = resolve('l-de/cards/a', cur, inc)
    expect(r.data).toMatchObject({ reps: 5, due: 99, pt: 'casa' })
    expect(resolve('l-de/cards/a', { ...cur, data: { ...cur.data, pt: 'casa' } }, inc)).toBeNull()
  })
  it('card: conteúdo mais recente vence, inclusive campo removido, sem mexer no agendamento (achado do Codex)', () => {
    const cur = { data: { id: 'a', reps: 5, last: 10, due: 99, front: 'velha', suspended: { at: 1, why: 'leech' } }, deleted: false, at: 100 }
    const reativado = { data: { id: 'a', reps: 5, last: 10, due: 99, front: 'nova' }, t: 200 }
    expect(resolve('l-de/cards/a', cur, reativado).data).toEqual({ id: 'a', front: 'nova', reps: 5, last: 10, due: 99 })
    const antigo = { data: { id: 'a', reps: 9, last: 50, due: 300, front: 'antiga' }, t: 50 }
    expect(resolve('l-de/cards/a', cur, antigo).data).toEqual({ id: 'a', front: 'velha', suspended: { at: 1, why: 'leech' }, reps: 9, last: 50, due: 300 })
  })
  it('card: apagar vence e não volta', () => {
    const cur = { data: { id: 'a', reps: 5 }, deleted: false, at: 100 }
    expect(resolve('l-de/cards/a', cur, { deleted: true, t: 1 })).toMatchObject({ deleted: true, data: null })
    expect(resolve('l-de/cards/a', { data: null, deleted: true, at: 1 }, { data: { reps: 9 }, t: 999 })).toBeNull()
  })
  it('dia: soma o melhor de cada aparelho', () => {
    const cur = { data: { id: 'd', reviews: 10, readings: 0, sec: { cards: 300 } }, deleted: false, at: 5 }
    const inc = { data: { id: 'd', reviews: 4, readings: 2, sec: { cards: 100, ler: 60 } }, t: 1 }
    expect(resolve('l-de/days/d', cur, inc).data).toEqual({ id: 'd', reviews: 10, readings: 2, sec: { cards: 300, ler: 60 } })
  })
  it('eventos: união por id', () => {
    const cur = { data: { dev: 'x', events: [{ id: 'e1', t: 1 }, { id: 'e2', t: 3 }] }, deleted: false, at: 5 }
    const inc = { data: { dev: 'x', events: [{ id: 'e2', t: 3 }, { id: 'e3', t: 2 }] }, t: 1 }
    expect(resolve('l-de/events/m~x~0', cur, inc).data.events.map((e: { id: string }) => e.id)).toEqual(['e1', 'e3', 'e2'])
  })
  it('resto: o mais recente vence; igual não regrava', () => {
    const cur = { data: { a: 1 }, deleted: false, at: 100 }
    expect(resolve('global', cur, { data: { a: 2 }, t: 50 })).toBeNull()
    expect(resolve('global', cur, { data: { a: 2 }, t: 150 })).toMatchObject({ data: { a: 2 }, at: 150 })
    expect(resolve('global', cur, { data: { a: 1 }, t: 150 })).toBeNull()
    expect(resolve('global', null, { data: { a: 3 }, t: 0 })).toMatchObject({ data: { a: 3 } })
  })
})

describe('runSync', () => {
  it('dois aparelhos convergem e o cursor anda', async () => {
    const st = memStore()
    const a = await runSync(st, { device: 'artifact', since: 0, push: [{ path: 'l-de/cards/a', data: { reps: 2, last: 1 }, t: 10 }, { path: 'global', data: { current: 'de' }, t: 10 }] })
    expect(a.written).toBe(2)
    const b = await runSync(st, { device: 'web-1', since: 0, push: [{ path: 'l-de/cards/a', data: { reps: 3, last: 2 }, t: 5 }] })
    expect(b.changes.find((c: { path: string }) => c.path === 'l-de/cards/a').data.reps).toBe(3)
    const a2 = await runSync(st, { device: 'artifact', since: a.rev })
    expect(a2.changes.map((c: { path: string }) => c.path)).toEqual(['l-de/cards/a'])
    expect(a2.more).toBe(false)
    const again = await runSync(st, { device: 'artifact', since: a2.rev })
    expect(again.changes).toEqual([])
  })
  it('quem perde a fusão recebe a versão do servidor, mesmo com o cursor adiante (achado do Codex)', async () => {
    const st = memStore()
    const a = await runSync(st, { device: 'a', since: 0, push: [{ path: 'global', data: { v: 'novo' }, t: 100 }] })
    const r = await runSync(st, { device: 'b', since: a.rev, push: [{ path: 'global', data: { v: 'velho' }, t: 1 }] })
    expect(r.written).toBe(0)
    expect(r.changes).toEqual([{ path: 'global', data: { v: 'novo' }, deleted: false, rev: 1 }])
  })
  it('pagina pelo tamanho', async () => {
    const st = memStore()
    const push = Array.from({ length: 30 }, (_, i) => ({ path: `l-de/texts/t${i}`, data: { body: 'x'.repeat(2000) }, t: 1 }))
    const r = await runSync(st, { device: 'a', since: 0, push, maxBytes: 16 * 1024 })
    expect(r.more).toBe(true)
    expect(r.changes.length).toBeLessThan(30)
    const r2 = await runSync(st, { device: 'a', since: r.rev, maxBytes: 1024 * 1024 })
    expect(r.changes.length + r2.changes.length).toBe(30)
  })
  it('recusa corpo ruim', () => {
    expect(() => checkBody(null)).toThrow()
    expect(() => checkBody({ push: [{ path: 'global' }] })).toThrow(/objeto/)
    expect(() => checkBody({ push: Array(201).fill({ path: 'global', deleted: true }) })).toThrow(/200/)
    expect(checkBody({ since: -3 }).since).toBe(0)
  })
})
