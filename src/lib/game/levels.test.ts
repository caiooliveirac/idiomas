// W08 fatia 6: stats 1–99, Base Lv, árvore de skills, Job Lv e cidade com NPCs.
import { describe, it, expect } from 'vitest'
import { makeEvent, type LearningEvent } from '../events'
import { DAY } from '../fsrs'
import type { Track } from './economy'
import type { Attr } from './hero'
import { evidence, stats, statLevel, statNeed, baseLv, baseNeed, skillTree, jobLv, classBonus, sheet, JOB_MAX, STAT_MAX } from './levels'
import { stations, npcs, greet, GREET } from './city'
import { LANGS } from '../languages'
import type { BeastView } from './rpg'

const T0 = new Date(2026, 10, 30, 9).getTime()
let seq = 0
const rnd = () => ((seq++ * 7919) % 1000) / 1000
const ev = (x: Partial<LearningEvent>, t = T0) => makeEvent({ src: 't', modality: 'recall', result: 'done', kind: 'read_done', ...x } as any, 'de', t, rnd)
const rev = (item: string, grade: 1 | 2 | 3 | 4, t: number, elapsed: number, state: 0 | 1 | 2 | 3 = 2, hints = 0) =>
  ev({ kind: 'review', item, grade, result: grade === 1 ? 'fail' : 'ok', hints, rv: { state, last: t - elapsed * DAY, elapsed, scheduled: elapsed, ret: 0.9, before: { S: 10, state }, after: { S: 20 } } } as any, t)
const attr = (id: Track, won: number, total = 5): Attr => ({ id, name: id, won, patrol: 0, total, frac: won / total })
const noAttrs = (['vocab', 'ouvir', 'ler', 'falar', 'escrever'] as Track[]).map(t => attr(t, 0))

describe('curvas', () => {
  it('stat: 1 sem pontos, cresce cada vez mais devagar, teto 99', () => {
    expect(statLevel(0, 40)).toBe(1)
    expect(statLevel(39, 40)).toBe(1)
    expect(statLevel(40, 40)).toBe(2)
    expect(statLevel(statNeed(10, 40), 40)).toBe(10)
    expect(statLevel(statNeed(10, 40) - 1, 40)).toBe(9)
    expect(statNeed(21, 40) - statNeed(20, 40)).toBeGreaterThan(statNeed(3, 40) - statNeed(2, 40))
    expect(statLevel(1e12, 40)).toBe(STAT_MAX)
  })
  it('Base Lv: curva crescente, 1 com 0 XP', () => {
    expect(baseLv(0).level).toBe(1)
    expect(baseLv(baseNeed(2)).level).toBe(2)
    expect(baseLv(baseNeed(10) - 1).level).toBe(9)
    expect(baseNeed(51) - baseNeed(50)).toBeGreaterThan(baseNeed(3) - baseNeed(2))
    expect(baseLv(1e12).level).toBe(99)
    expect(baseLv(1e12).need).toBe(null)
  })
})

describe('evidência', () => {
  it('volume não sobe Base Lv, stat nem skill', () => {
    const evs = Array.from({ length: 800 }, (_, i) => ev({ kind: 'read_done', modality: 'read', result: 'done', n: 400 }, T0 + i * 60e3))
      .concat(Array.from({ length: 50 }, (_, i) => ev({ kind: 'shadowing', modality: 'speak', item: 's' + i, result: 'ok', meta: { self: 4, asr: false } } as any, T0 + i * 1e3)))
    const s = sheet(evs, noAttrs)
    expect(s.base.level).toBe(1)
    expect(s.stats.every(x => x.level === 1)).toBe(true)
    expect(s.job).toBe(1)
  })
  it('recast parcial paga XP mas não conta como produção sem erro', () => {
    const words = Array.from({ length: 100 }, () => 'w').join(' ')
    const evs = Array.from({ length: 6 }, (_, i) => ev({ kind: 'output_recast', modality: 'write', item: 'r' + i, result: 'partial', n: 100, meta: { errors: 1 }, text: words } as any, T0 + i * 1e3))
    const e = evidence(evs)
    expect(e.byKind.output_recast).toBe(6)
    expect(e.clean.output_recast || 0).toBe(0)
  })
  it('combo e missão do chefe semanal levam a #chefe, não à fera', () => {
    const combos = [{ id: 'chefe', title: 'Chefe', desc: '', have: 0, need: 1, done: false, go: 'campanha', next: '' }] as any
    const quests = [{ kind: 'chefe', label: 'Chefe', why: '', need: 1, go: 'campanha', have: 0, done: false }] as any
    const ns = npcs('de', { due: 0, newCards: 0, beast: null, quests, combos, leech: null })
    expect(ns.map(n => n.go)).toEqual(['#chefe', '#chefe'])
  })
  it('repetir o mesmo ditado no mesmo dia só conta uma vez', () => {
    const evs = Array.from({ length: 20 }, (_, i) => ev({ kind: 'dictation', modality: 'listen', item: 'd1', result: 'ok' }, T0 + i * 1e3))
    expect(evidence(evs).byKind.dictation).toBe(1)
  })
  it('revisão adiantada (R alta) não sobe Memória; no prazo sobe', () => {
    const early = Array.from({ length: 200 }, (_, i) => rev('c' + i, 3, T0 + i * 1e3, 0.2))
    expect(stats(evidence(early)).find(s => s.id === 'MEM')!.level).toBe(1)
    const onTime = Array.from({ length: 200 }, (_, i) => rev('c' + i, 3, T0 + i * 1e3, 10))
    expect(stats(evidence(onTime)).find(s => s.id === 'MEM')!.level).toBeGreaterThan(5)
  })
  it('Retenção sobe com erro recuperado e lembrança longa', () => {
    const evs = [rev('a', 1, T0 - 5 * DAY, 10), rev('a', 3, T0, 4, 3), ...Array.from({ length: 6 }, (_, i) => rev('b' + i, 3, T0, 30))]
    const e = evidence(evs)
    expect(e.recovered).toBe(1); expect(e.longRecalls).toBe(6)
    expect(stats(e).find(s => s.id === 'RET')!.points).toBe(9)
  })
})

describe('árvore de skills', () => {
  it('nenhuma skill começa grátis e o tier 2 exige o tier 1', () => {
    const s = sheet([], noAttrs)
    for (const t of Object.keys(s.tree) as Track[]) expect(s.tree[t].every(k => k.state === 'locked' && k.level === 0)).toBe(true)
    // Ler: tier 2 pede território, mas sem o tier 1 (Leitura ≥ 3) fica trancado
    const tree = skillTree({ ev: evidence([]), stats: stats(evidence([])), attrs: [attr('ler', 3)] })
    expect(tree.ler[1].reqs.every(r => r.ok)).toBe(true)
    expect(tree.ler[1].state).toBe('locked')
  })
  it('skill abre com a evidência, sobe de nível e soma no Job Lv e no bônus da classe', () => {
    const onTime = Array.from({ length: 400 }, (_, i) => rev('c' + i, 3, T0 + i * 1e3, 10))
    const s = sheet(onTime, noAttrs)
    const t1 = s.tree.vocab[0]
    expect(t1.state).not.toBe('locked')
    expect(t1.level).toBeGreaterThanOrEqual(1)
    expect(s.job).toBe(jobLv(s.tree))
    expect(s.job).toBeGreaterThan(1)
    expect(classBonus(s.tree, 'vocab')).toBeCloseTo(t1.level * 0.03, 5)
    expect(classBonus(s.tree, 'ouvir')).toBe(0)
    expect(classBonus(s.tree, null)).toBe(0)
    expect(JOB_MAX).toBe(66)
  })
})

describe('cidade', () => {
  const beastV = { def: { id: 'hidra', name: 'Hidra do Esquecimento', weak: 'vocab', lore: '' }, hp: 100, ghost: 0, dealt: 40, left: 60, defeated: false, log: [], pace: 0, expected: 0 } as BeastView
  it('cumprimento em todos os 25 idiomas', () => {
    for (const l of LANGS) expect(GREET[l.code]).toBeTruthy()
    expect(greet('ja')).toBe('こんにちは！')
  })
  it('prédios mostram pendência e a arena mostra o HP', () => {
    const st = stations({ due: 12, newCards: 0, beast: beastV, quests: [], combos: [], leech: null })
    expect(st.find(s => s.id === 'arquivo')!.badge).toBe('! 12')
    expect(st.find(s => s.id === 'arena')!.badge).toBe('60 HP')
    for (const a of st) for (const b of st) if (a !== b) expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.d <= b.y || b.y + b.d <= a.y).toBe(true)
  })
  it('NPCs saem do estado real e falam no idioma-alvo', () => {
    const quests = [{ kind: 'atraso', label: 'Zere o atraso', why: 'x', need: 1, go: 'cards', have: 0, done: false }, { kind: 'escuta', label: 'Uma escuta', why: 'y', need: 1, go: 'ouvir', have: 1, done: true }] as any
    const combos = [{ id: 'triade', title: 'Tríade', desc: '', have: 1, need: 3, done: false, go: 'ler', next: 'falta Ler' }] as any
    const leech = { state: 'open', total: 1, tamed: [], open: [{ id: 'c1', lemma: 'Eichhörnchen', suspended: false }] } as any
    const ns = npcs('de', { due: 0, newCards: 0, beast: beastV, quests, combos, leech })
    expect(ns.map(n => n.role)).toEqual(['Arquivista', 'Radialista', 'Mestre de Combos', 'Domadora', 'Guarda da Arena'])
    expect(ns.every(n => n.line.startsWith('Hallo!'))).toBe(true)
    expect(ns.find(n => n.role === 'Radialista')!.done).toBe(true)
    expect(ns.find(n => n.role === 'Domadora')!.line).toContain('Eichhörnchen')
    expect(new Set(ns.map(n => `${n.x},${n.y}`)).size).toBe(ns.length)
    const st = stations({ due: 0, newCards: 0, beast: beastV, quests, combos, leech })
    for (const n of ns) expect(st.some(b => n.x > b.x - 0.3 && n.x < b.x + b.w + 0.3 && n.y > b.y - 0.3 && n.y < b.y + b.d + 0.3)).toBe(false)
    expect(npcs('de', { due: 0, newCards: 0, beast: null, quests: [], combos: [], leech: null })).toEqual([])
  })
})
