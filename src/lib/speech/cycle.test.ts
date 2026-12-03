import { describe, it, expect } from 'vitest'
import { emptyMeta, record, nextMod, pick, keyOf, proven, summary, prune } from './cycle'

const d = '2026-12-03'
describe('ciclo Ouvir → Digitar → Falar', () => {
  it('item novo começa em ouvir e avança só quando passa', () => {
    const m = emptyMeta(), t = 'Ich hätte gern einen Kaffee.'
    expect(nextMod(m.items[keyOf(t)])).toBe('ouvir')
    record(m, t, { m: 'ouvir', s: 0.5, d })
    expect(nextMod(m.items[keyOf(t)])).toBe('ouvir')
    record(m, t, { m: 'ouvir', s: 1, d })
    expect(nextMod(m.items[keyOf(t)])).toBe('digitar')
    record(m, t, { m: 'digitar', s: 0.95, d })
    expect(nextMod(m.items[keyOf(t)])).toBe('falar')
    record(m, t, { m: 'falar', s: 0.92, d })
    expect(nextMod(m.items[keyOf(t)])).toBeNull()
    expect(summary(m)).toEqual({ items: 1, done: 1, byMod: { ouvir: 1, digitar: 1, falar: 1 } })
  })
  it('a prova vale só para as 3 últimas tentativas da modalidade', () => {
    const m = emptyMeta(), t = 'x'
    record(m, t, { m: 'digitar', s: 1, d })
    for (let i = 0; i < 3; i++) record(m, t, { m: 'digitar', s: 0.3, d })
    expect(proven(m.items[keyOf(t)], 'digitar')).toBe(false)
  })
  it('pick prefere terminar um item começado a abrir um novo', () => {
    const m = emptyMeta()
    const pool = [{ t: 'a' }, { t: 'b' }, { t: 'c' }]
    record(m, 'b', { m: 'ouvir', s: 1, d })
    expect(pick(pool, m)).toEqual({ t: 'b', mod: 'digitar' })
    expect(pick(pool, m, 'b')).toEqual({ t: 'a', mod: 'ouvir' })
  })
  it('com tudo concluído volta ao mais antigo', () => {
    const m = emptyMeta()
    for (const [t, day] of [['a', '2026-12-02'], ['b', '2026-11-01']] as const) for (const mod of ['ouvir', 'digitar', 'falar'] as const) record(m, t, { m: mod, s: 1, d: day })
    expect(pick([{ t: 'a' }, { t: 'b' }], m)?.t).toBe('b')
  })
  it('pool vazio', () => { expect(pick([], emptyMeta())).toBeNull() })
  it('limites de tamanho', () => {
    const m = emptyMeta()
    for (let i = 0; i < 20; i++) record(m, 'z', { m: 'ouvir', s: 0, d })
    expect(m.items[keyOf('z')].h.length).toBe(12)
    for (let i = 0; i < 10; i++) record(m, 'i' + i, { m: 'ouvir', s: 0, d: '2026-12-' + String(10 + i) })
    prune(m, 5)
    expect(Object.keys(m.items).length).toBe(5)
    expect(m.items[keyOf('i9')]).toBeTruthy()
  })
  it('chave estável', () => { expect(keyOf(' Hallo ')).toBe(keyOf('Hallo')); expect(keyOf('a')).not.toBe(keyOf('b')) })
})
