// W08 fatia 4: conquistas por maestria, missões do dia, ficha de personagem, mapa e chefe das sanguessugas.
import { describe, it, expect } from 'vitest'
import { makeEvent, type LearningEvent } from '../events'
import { DAY, type Card } from '../fsrs'
import { tracks } from './tracks'
import { trophies, recalledAfter, rescued, retentionOnTarget, constellation, TROPHIES, RET_WIN_N } from './trophies'
import { pickQuests, checkQuest, candidates, questsFor, type QuestCtx } from './quests'
import { hero, hexMap, RANKS } from './hero'
import { leechBoss, tamed } from './leech'
import type { BossRec } from './boss'

const T0 = new Date(2026, 11, 1, 9).getTime()
let seq = 0
const rnd = () => ((seq++ * 7919) % 1000) / 1000
const ev = (x: Partial<LearningEvent>, t = T0, lang = 'de') => makeEvent({ src: 't', modality: 'recall', result: 'done', kind: 'read_done', ...x } as any, lang, t, rnd)
/** Revisão com estado anterior `state` (2 = Review), `elapsed` dias desde a última. */
const rev = (item: string, grade: 1 | 2 | 3 | 4, t: number, elapsed: number, state: 0 | 1 | 2 | 3 = 2, hints = 0) =>
  ev({ kind: 'review', item, grade, result: grade === 1 ? 'fail' : 'ok', hints, rv: { state, last: t - elapsed * DAY, elapsed, scheduled: elapsed, ret: 0.9, before: { S: 10, state }, after: { S: 20 } } } as any, t)
const card = (i: number, S: number, extra: Partial<Card> = {}): Card => ({ id: 'c' + i, word: 'w' + i, lemma: 'w' + i, front: 'x', created: 0, state: 'review', S, due: T0 + DAY, ...extra })
const day = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

describe('conquistas por maestria', () => {
  it('lembrar depois de 30 dias exige 1ª tentativa sem pista em card de Review', () => {
    expect(recalledAfter([rev('a', 3, T0, 29)], 30).ok).toBe(false)
    expect(recalledAfter([rev('a', 3, T0, 31, 2, 1)], 30).ok).toBe(false)     // com pista
    expect(recalledAfter([rev('a', 1, T0, 40)], 30).ok).toBe(false)           // errou
    expect(recalledAfter([rev('a', 3, T0, 40, 1)], 30).ok).toBe(false)        // estava aprendendo
    const r = recalledAfter([rev('a', 2, T0, 31)], 30)
    expect(r.ok).toBe(true); expect(r.at).toBe(T0)
  })
  it('Hard, Good e Easy contam igual (nota honesta)', () => {
    for (const g of [2, 3, 4] as const) expect(recalledAfter([rev('a', g, T0, 35)], 30).ok).toBe(true)
  })
  it('palavra resgatada só depois de erro em revisão e acerto espaçado', () => {
    const learnFail = [rev('a', 1, T0, 0, 1), rev('a', 3, T0 + 30 * DAY, 25)]
    expect(rescued(learnFail, 1, 21).ok).toBe(false)                          // erro em aprendizagem não é queda
    const ok = [rev('a', 1, T0, 10), rev('a', 3, T0 + 30 * DAY, 22)]
    expect(rescued(ok, 1, 21).ok).toBe(true)
    expect(rescued(ok, 3, 7).ok).toBe(false)                                  // não chegou a sanguessuga
    const leech = [rev('b', 1, T0, 10), rev('b', 1, T0 + DAY, 1), rev('b', 1, T0 + 2 * DAY, 1), rev('b', 3, T0 + 20 * DAY, 8)]
    expect(rescued(leech, 3, 7).ok).toBe(true)
  })
  it('retenção no alvo pede 100 revisões vencidas em 30 dias com acerto ≥ alvo', () => {
    const evs = Array.from({ length: RET_WIN_N }, (_, i) => rev('c' + i, i % 10 === 0 ? 1 : 3, T0 + i * 3600e3, 10))
    expect(retentionOnTarget(evs, 0.9).ok).toBe(true)                         // 90 %
    expect(retentionOnTarget(evs, 0.91).ok).toBe(false)
    expect(retentionOnTarget(evs.slice(0, 99), 0.5).ok).toBe(false)
    const spread = Array.from({ length: RET_WIN_N }, (_, i) => rev('c' + i, 3, T0 + i * DAY, 10))   // 100 dias
    expect(retentionOnTarget(spread, 0.9).ok).toBe(false)
  })
  it('constelação: tópico com ≥10 cards, todos firmes', () => {
    const cs = Array.from({ length: 10 }, (_, i) => card(i, 30, { domain: 'medicina' }))
    expect(constellation(cs, 10).ok).toBe(true)
    cs[0] = card(0, 5, { domain: 'medicina' })
    expect(constellation(cs, 10).ok).toBe(false)
    expect(constellation(cs.slice(1), 10).ok).toBe(false)                     // 9 cards não bastam
  })
  it('nenhuma conquista sai de volume: 500 minutos, cards vistos e leituras geradas não dão nada', () => {
    const evs = [
      ...Array.from({ length: 300 }, (_, i) => ev({ kind: 'listen', modality: 'listen', n: 3600 }, T0 + i)),
      ...Array.from({ length: 300 }, (_, i) => ev({ kind: 'read_done', modality: 'read', n: 2000, meta: { coverage: 0.99 } }, T0 + i)),
      ...Array.from({ length: 300 }, (_, i) => rev('n' + i, 3, T0 + i, -1, 0)),
    ]
    const views = tracks({ cards: [], events: evs, inputHours: 2000 }).views
    const r = trophies({ events: evs, cards: [], bosses: [], views, target: 0.9 }, {}, T0)
    expect(r.list.filter(t => t.ok)).toEqual([])
  })
  it('conquista registrada não se perde quando a evidência envelhece', () => {
    const cs = Array.from({ length: 10 }, (_, i) => card(i, 30, { domain: 'medicina' }))
    const x = { events: [], cards: cs, bosses: [], views: tracks({ cards: cs, events: [], inputHours: 0 }).views, target: 0.9 }
    const a = trophies(x, {}, T0)
    expect(a.fresh.constelacao).toBe(T0)
    const fallen = cs.map(c => ({ ...c, S: 3 }))
    const b = trophies({ ...x, cards: fallen }, a.fresh, T0 + DAY)
    expect(b.list.find(t => t.id === 'constelacao')!.ok).toBe(true)
    expect(b.fresh.constelacao).toBeUndefined()
  })
  it('chefes: só os derrubados contam; o limpo exige 100 % nas duas fases', () => {
    const b = (w: string, s: BossRec['state'], p1 = 0.9, p2 = 0.8): BossRec => ({ v: 1, week: w, lang: 'de', state: s, lemmas: [], tries: { p1: 1, p2: 1 }, p1: { at: 0, items: [], score: p1, done: 1 }, p2: { at: 0, items: [], score: p2, done: 2 } })
    const views = tracks({ cards: [], events: [], inputHours: 0 }).views
    const r = trophies({ events: [], cards: [], bosses: [b('w1', 'defeated'), b('w2', 'escaped'), b('w3', 'wounded')], views, target: 0.9 }, {}, T0)
    expect(r.list.find(t => t.id === 'chefe-1')!.ok).toBe(true)
    expect(r.list.find(t => t.id === 'chefe-4')!.have).toBe(1)
    expect(r.list.find(t => t.id === 'chefe-limpo')!.ok).toBe(false)
    const r2 = trophies({ events: [], cards: [], bosses: [b('w1', 'defeated', 1, 1)], views, target: 0.9 }, {}, T0)
    expect(r2.list.find(t => t.id === 'chefe-limpo')!.ok).toBe(true)
  })
  it('fala autoavaliada não conta como pronúncia reconhecida', () => {
    const views = tracks({ cards: [], events: [], inputHours: 0 }).views
    const self = ev({ kind: 'shadowing', modality: 'speak', result: 'ok', meta: { score: 1, self: true } })
    const asr = ev({ kind: 'shadowing', modality: 'speak', result: 'ok', meta: { score: 0.96 } })
    const got = (evs: LearningEvent[]) => trophies({ events: evs, cards: [], bosses: [], views, target: 0.9 }, {}, T0).list.find(t => t.id === 'voz-precisa')!.ok
    expect(got([self])).toBe(false)
    expect(got([asr])).toBe(true)
  })
  it('ditado limpo exige 100 % (ok com 90 % não basta)', () => {
    const views = tracks({ cards: [], events: [], inputHours: 0 }).views
    const got = (e: LearningEvent) => trophies({ events: [e], cards: [], bosses: [], views, target: 0.9 }, {}, T0).list.find(t => t.id === 'ditado-limpo')!.ok
    expect(got(ev({ kind: 'dictation', modality: 'write', result: 'ok', meta: { score: 0.92 } }))).toBe(false)
    expect(got(ev({ kind: 'dictation', modality: 'write', result: 'ok', meta: { score: 1 } }))).toBe(true)
  })
  it('ids únicos e todos com descrição', () => {
    expect(new Set(TROPHIES.map(t => t.id)).size).toBe(TROPHIES.length)
    for (const t of TROPHIES) expect(t.desc.length).toBeGreaterThan(10)
  })
})

const qctx = (over: Partial<QuestCtx> = {}): QuestCtx => {
  const cards = over.cards || [card(1, 30), card(2, 30)]
  return { day: day(T0), lang: 'de', cards, events: [], views: tracks({ cards, events: [], inputHours: 0 }).views, now: T0, boss: 'ready', bossCanPlay: false, shield: false, ...over }
}

describe('missões do dia', () => {
  it('determinístico por idioma e dia', () => {
    const a = pickQuests(qctx()), b = pickQuests(qctx())
    expect(a).toEqual(b)
    expect(a.quests.length).toBeLessThanOrEqual(3)
  })
  it('patrulha entra primeiro quando o vocabulário perdeu território', () => {
    const cards = Array.from({ length: 40 }, (_, i) => card(i, 30))
    const views = tracks({ cards, events: [], inputHours: 0, best: { vocab: 60 } }).views
    expect(pickQuests(qctx({ cards, views })).quests[0].kind).toBe('patrulha')
  })
  it('atraso com chefe trancado vira missão; dia de plantão tem uma só', () => {
    const cards = [card(1, 30, { due: T0 - DAY }), card(2, 30)]
    const x = qctx({ cards, boss: 'locked' })
    expect(pickQuests(x).quests[0].kind).toBe('atraso')
    expect(pickQuests({ ...x, shield: true }).quests).toHaveLength(1)
  })
  it('só se cumpre com evidência do dia; minutos não cumprem nada', () => {
    const x = qctx()
    const minutes = Array.from({ length: 50 }, (_, i) => ev({ kind: 'listen', modality: 'listen', n: 3600 }, T0 + i))
    for (const q of candidates(x).map(c => c.q)) expect(checkQuest(q, { day: x.day, events: minutes, cards: x.cards, now: T0 }).done).toBe(false)
    const esc = candidates(x).find(c => c.q.kind === 'escrever')!.q
    expect(checkQuest(esc, { day: x.day, events: [ev({ kind: 'dictation', modality: 'write', result: 'ok' }, T0 + 5)], cards: x.cards, now: T0 }).done).toBe(true)
    // evidência de ontem não cumpre a missão de hoje
    expect(checkQuest(esc, { day: x.day, events: [ev({ kind: 'dictation', modality: 'write', result: 'ok' }, T0 - DAY)], cards: x.cards, now: T0 }).done).toBe(false)
  })
  it('fala do ciclo do Treinar autoavaliada (sem asr) não cumpre a missão de falar', () => {
    const q = { kind: 'falar' as const, label: '', why: '', need: 1, go: 'missoes' }
    const chk = (meta: any) => checkQuest(q, { day: day(T0), events: [ev({ kind: 'shadowing', modality: 'speak', result: 'ok', meta }, T0 + 1)], cards: [], now: T0 }).done
    expect(chk({ cycle: true, score: 1 })).toBe(false)
    expect(chk({ cycle: true, score: 0.9, asr: true })).toBe(true)
  })
  it('patrulha conta só acertos de 1ª tentativa em cards vencidos', () => {
    const q = { kind: 'patrulha' as const, label: '', why: '', need: 10, go: 'cards' }
    const evs = [...Array.from({ length: 6 }, (_, i) => rev('a' + i, 3, T0 + i, 10)), rev('h', 3, T0 + 9, 10, 2, 1), rev('n', 3, T0 + 10, -1, 0), rev('f', 1, T0 + 11, 10)]
    expect(checkQuest(q, { day: day(T0), events: evs, cards: [], now: T0 }).have).toBe(6)
  })
  it('resgate: palavras que caíram nos 7 dias anteriores e voltaram certas hoje', () => {
    const fell = ['a', 'b', 'c'].map((k, i) => rev(k, 1, T0 - 2 * DAY + i, 10))
    const back = ['a', 'b', 'c'].map((k, i) => rev(k, 3, T0 + i, 2, 3))
    const x = qctx({ events: fell })
    const q = candidates(x).find(c => c.q.kind === 'resgate')!.q
    expect(checkQuest(q, { day: x.day, events: [...fell, ...back], cards: [], now: T0 + 10 }).done).toBe(true)
  })
  it('a seleção gravada do dia vale mesmo se o estado mudar; dia novo sorteia de novo', () => {
    const cards = [card(1, 30, { due: T0 - DAY })]
    const saved = pickQuests(qctx({ cards, boss: 'locked' }))
    const after = questsFor(saved, qctx({ cards: [card(1, 30)], boss: 'ready' }))
    expect(after.isNew).toBe(false); expect(after.day.quests[0].kind).toBe('atraso')
    expect(questsFor(saved, qctx({ day: '2026-12-02' })).isNew).toBe(true)
  })
})

describe('ficha do personagem e mapa', () => {
  it('posto e classe vêm só de territórios conquistados', () => {
    const none = hero(tracks({ cards: [], events: [], inputHours: 5000 }).views)
    expect(none.won).toBe(0); expect(none.rank).toBe(RANKS[0].title); expect(none.cls).toBe('Sem classe ainda')
    const cs = Array.from({ length: 300 }, (_, i) => card(i, 30))
    const h = hero(tracks({ cards: cs, events: [], inputHours: 0 }).views)
    expect(h.won).toBe(3); expect(h.rank).toBe('Viajante'); expect(h.cls).toBe('Memorista')
    expect(h.next).toEqual({ title: 'Explorador', need: 3 })
  })
  it('território em patrulha não conta para o posto', () => {
    const cs = Array.from({ length: 40 }, (_, i) => card(i, 30))
    const h = hero(tracks({ cards: cs, events: [], inputHours: 0, best: { vocab: 160 } }).views)
    expect(h.won).toBe(0); expect(h.attrs[0].patrol).toBe(2)
  })
  it('mapa: uma linha por trilha, fronteira = 1º não conquistado, sem sobreposição', () => {
    const cs = Array.from({ length: 60 }, (_, i) => card(i, 30))
    const views = tracks({ cards: cs, events: [], inputHours: 0 }).views
    const m = hexMap(views, 20)
    expect(m.hexes).toHaveLength(views.reduce((s, v) => s + v.nodes.length, 0))
    const vf = m.hexes.filter(h => h.track === 'vocab')
    expect(vf[0].state).toBe('won'); expect(vf[1].frontier).toBe(true); expect(vf.filter(h => h.frontier)).toHaveLength(1)
    for (let i = 0; i < m.hexes.length; i++) for (let j = i + 1; j < m.hexes.length; j++) {
      const a = m.hexes[i], b = m.hexes[j]
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(20 * 1.7)
    }
    for (const h of m.hexes) { expect(h.x).toBeLessThan(m.w); expect(h.y).toBeLessThan(m.h) }
  })
})

describe('chefe das sanguessugas', () => {
  it('sem sanguessuga, sem chefe', () => expect(leechBoss([card(1, 30)], []).state).toBe('none'))
  it('domada só com acerto de 1ª tentativa ≥ 7 dias depois do último erro', () => {
    const c = card(1, 4, { lapses: 3 })
    const evs = [rev('c1', 1, T0, 10), rev('c1', 3, T0 + 3 * DAY, 3)]
    expect(tamed('c1', evs)).toBe(false)
    expect(leechBoss([c], evs).state).toBe('open')
    const later = [...evs, rev('c1', 3, T0 + 12 * DAY, 9)]
    expect(tamed('c1', later)).toBe(true)
    expect(leechBoss([c], later).state).toBe('defeated')
    expect(tamed('c1', [...later, rev('c1', 1, T0 + 30 * DAY, 18)])).toBe(false)   // caiu de novo
  })
  it('card suspenso continua aberto até ser reativado, mesmo com acerto antigo', () => {
    const c = card(1, 4, { lapses: 3, suspended: { at: T0, why: '3 erros' } })
    expect(leechBoss([c], [rev('c1', 3, T0 - 30 * DAY, 10)]).open[0].suspended).toBe(true)
  })
  it('funciona com lemas de de, ja e ar', () => {
    const cs = [card(1, 4, { lemma: 'Hund', lapses: 3 }), card(2, 4, { lemma: '食べる', lapses: 4 }), card(3, 4, { lemma: 'كتاب', lapses: 3 })]
    const v = leechBoss(cs, [])
    expect(v.open.map(o => o.lemma)).toEqual(['Hund', '食べる', 'كتاب'])
  })
})
