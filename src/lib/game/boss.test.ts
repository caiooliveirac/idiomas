import { describe, it, expect } from 'vitest'
import { newBoss, bossNext, bossView, checkItems, weekLemmas, seenSentences, phaseScore, isRight, BossError, P1_N, P2_N, GAP_MS, type BossItem, type BossAnswer } from './boss'
import { makeEvent, type LearningEvent } from '../events'
import type { Card } from '../fsrs'

const WEEK = '2026-11-30', T0 = new Date(2026, 10, 30, 9).getTime(), H = 3600e3
const LEX: Record<string, string[]> = {
  de: ['Bahnhof', 'Termin', 'Befund', 'Schicht', 'Rezept', 'Notaufnahme', 'Überweisung', 'Blutdruck'],
  ja: ['駅', '予約', '診断', '夜勤', '処方箋', '救急', '紹介状', '血圧'],
  ar: ['محطة', 'موعد', 'تشخيص', 'مناوبة', 'وصفة', 'طوارئ', 'إحالة', 'ضغط'],
}
const cards = (lang: string): Card[] => LEX[lang].map((l, i) => ({ id: 'c' + i, word: l, lemma: l, front: `**${l}** steht im Satz ${i}.`, created: 0, state: 'review', S: 10 }))
const items = (lang: string, n: number, tag = 'a'): BossItem[] => Array.from({ length: n }, (_, i) => { const l = LEX[lang][i % 8]; return { lemma: l, text: `${tag}${String.fromCharCode(97 + i)}x ___ ${tag}`, answer: l } })
const ans = (n: number, ok: number, hint = 0): BossAnswer[] => Array.from({ length: n }, (_, i) => ({ ok: i < ok, hint: i < hint }))
const boss = (lang = 'de') => newBoss(lang, WEEK, LEX[lang])
const seen = seenSentences(cards('de'))

describe('chefe: máquina de estados', () => {
  it('fase 1 aprovada fere; fase 2 só 48 h depois; fase 2 aprovada derruba', () => {
    let r = bossNext(boss(), { type: 'start1', items: items('de', P1_N), seen }, T0)
    r = bossNext(r, { type: 'finish1', answers: ans(P1_N, 10) }, T0 + H)
    expect(r.state).toBe('wounded')
    expect(() => bossNext(r, { type: 'start2', items: items('de', P2_N, 'b'), seen }, T0 + 47 * H)).toThrow(BossError)
    r = bossNext(r, { type: 'start2', items: items('de', P2_N, 'b'), seen }, T0 + H + GAP_MS)
    r = bossNext(r, { type: 'finish2', answers: ans(P2_N, 6) }, T0 + H + GAP_MS + H)
    expect(r.state).toBe('defeated')
  })
  it('item com pista conta como erro', () => {
    expect(phaseScore(ans(10, 10, 3))).toBe(0.7)
    let r = bossNext(boss(), { type: 'start1', items: items('de', P1_N), seen }, T0)
    r = bossNext(r, { type: 'finish1', answers: ans(P1_N, P1_N, 4) }, T0 + H)
    expect(r.state).toBe('ready')
  })
  it('fase 1 reprovada pode tentar de novo só com frases novas', () => {
    let r = bossNext(boss(), { type: 'start1', items: items('de', P1_N), seen }, T0)
    r = bossNext(r, { type: 'finish1', answers: ans(P1_N, 5) }, T0 + H)
    expect(() => bossNext(r, { type: 'start1', items: items('de', P1_N), seen }, T0 + 2 * H)).toThrow(/repetida/)
    expect(bossNext(r, { type: 'start1', items: items('de', P1_N, 'z'), seen }, T0 + 2 * H).tries.p1).toBe(2)
  })
  it('fase 2 com frases da fase 1 é recusada', () => {
    let r = bossNext(boss(), { type: 'start1', items: items('de', P1_N), seen }, T0)
    r = bossNext(r, { type: 'finish1', answers: ans(P1_N, P1_N) }, T0 + H)
    expect(() => bossNext(r, { type: 'start2', items: items('de', P2_N), seen }, T0 + H + GAP_MS)).toThrow(/repetida/)
  })
  it('frase de card e lema fora da semana são recusados', () => {
    const r = boss()
    const its = items('de', P1_N); its[0] = { lemma: 'Bahnhof', text: '___ steht im Satz 0.', answer: 'Bahnhof' }
    expect(checkItems(its, r, seen, P1_N)).toContain('frase já vista num card')
    const its2 = items('de', P1_N); its2[1] = { lemma: 'Haus', text: 'x ___', answer: 'Haus' }
    expect(checkItems(its2, r, seen, P1_N).some(e => e.includes('fora da semana'))).toBe(true)
    expect(checkItems(items('de', 3), r, seen, P1_N)[0]).toMatch(/12/)
  })
  it('transição inválida lança e não altera o registro', () => {
    const r = boss()
    expect(() => bossNext(r, { type: 'finish1', answers: [] }, T0)).toThrow(BossError)
    expect(() => bossNext(r, { type: 'start2', items: items('de', P2_N), seen }, T0)).toThrow(BossError)
    expect(r.state).toBe('ready')
    const d = { ...r, state: 'defeated' as const }
    expect(() => bossNext(d, { type: 'start1', items: items('de', P1_N), seen }, T0)).toThrow(BossError)
  })
  it('fase 2 reprovada volta a ferido sem penalidade', () => {
    let r = bossNext(boss(), { type: 'start1', items: items('de', P1_N), seen }, T0)
    r = bossNext(r, { type: 'finish1', answers: ans(P1_N, P1_N) }, T0 + H)
    r = bossNext(r, { type: 'start2', items: items('de', P2_N, 'b'), seen }, T0 + H + GAP_MS)
    r = bossNext(r, { type: 'finish2', answers: ans(P2_N, 2) }, T0 + H + GAP_MS + H)
    expect(r.state).toBe('wounded'); expect(r.p2).toBeUndefined(); expect(r.p1?.score).toBe(1)
  })
})

describe('chefe: visão', () => {
  const o = { week: WEEK, today: '2026-12-02', backlog: 0, lemmas: 8, now: T0 }
  it('trava com atraso de cards ou poucas palavras', () => {
    expect(bossView(null, { ...o, backlog: 3 }).status).toBe('locked')
    expect(bossView(null, { ...o, lemmas: 2 }).status).toBe('locked')
    expect(bossView(null, o).canStart1).toBe(true)
  })
  it('semana encerrada vira fuga sem punição', () => {
    const v = bossView(boss(), { ...o, today: '2026-12-08' })
    expect(v.status).toBe('escaped'); expect(v.why).toMatch(/Nada se perde/)
  })
  it('ferido mostra quando abre a reavaliação', () => {
    let r = bossNext(boss(), { type: 'start1', items: items('de', P1_N), seen }, T0)
    r = bossNext(r, { type: 'finish1', answers: ans(P1_N, P1_N) }, T0 + H)
    expect(bossView(r, { ...o, now: T0 + 2 * H }).nextAt).toBe(T0 + H + GAP_MS)
    expect(bossView(r, { ...o, now: T0 + H + GAP_MS }).canStart2).toBe(true)
  })
})

describe('chefe: idiomas', () => {
  it('de, ja e ar: lemas da semana, frases e correção', () => {
    for (const lang of ['de', 'ja', 'ar']) {
      const cs = cards(lang)
      const evs: LearningEvent[] = cs.map((c, i) => makeEvent({ kind: 'review', modality: 'recall', result: 'ok', grade: 3, item: c.id, src: 'cards', rv: { state: 2, last: null, elapsed: 1, scheduled: 1, ret: 0.9, before: {}, after: {} } } as any, lang, T0 + i * H))
      evs.push(makeEvent({ kind: 'review', modality: 'recall', result: 'ok', grade: 3, item: 'c0', src: 'cards' } as any, lang, T0 - 7 * 24 * H))
      const lem = weekLemmas(evs, cs, WEEK)
      expect(lem).toEqual(LEX[lang])
      const r = newBoss(lang, WEEK, lem)
      expect(checkItems(items(lang, P1_N), r, seenSentences(cs), P1_N)).toEqual([])
      expect(isRight(` ${LEX[lang][2]}. `, LEX[lang][2])).toBe(true)
      expect(isRight(LEX[lang][3], LEX[lang][2])).toBe(false)
    }
  })
})

describe('chefe: achados da revisão do Codex (#61)', () => {
  it('frase repetida no mesmo lote é recusada', () => {
    const its = items('de', P1_N); its[1] = { ...its[0] }
    expect(checkItems(its, boss(), seen, P1_N)).toContain('frase repetida no mesmo lote')
  })
  it('frases da fase 2 reprovada não voltam na tentativa seguinte', () => {
    let r = bossNext(boss(), { type: 'start1', items: items('de', P1_N), seen }, T0)
    r = bossNext(r, { type: 'finish1', answers: ans(P1_N, P1_N) }, T0 + H)
    r = bossNext(r, { type: 'start2', items: items('de', P2_N, 'b'), seen }, T0 + H + GAP_MS)
    r = bossNext(r, { type: 'finish2', answers: ans(P2_N, 1) }, T0 + H + GAP_MS + H)
    expect(() => bossNext(r, { type: 'start2', items: items('de', P2_N, 'b'), seen }, T0 + H + GAP_MS + 2 * H)).toThrow(/repetida/)
    expect(bossNext(r, { type: 'start2', items: items('de', P2_N, 'c'), seen }, T0 + H + GAP_MS + 2 * H).tries.p2).toBe(2)
  })
})
