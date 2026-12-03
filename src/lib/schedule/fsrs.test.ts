import { describe, expect, it } from 'vitest'
import fx from './fsrs6.fixture.json'
import { planDay, defaultAgenda } from './agenda'
import { model, FSRS6_W, FSRS5_W, schedule, preview, retrievability, dueQueue, dayNo, dayStart, dayOfDate, migrateW, clipW, checkW, effectiveW, type Card, type Grade, DAY, MIN } from '../fsrs'

describe('FSRS-6: paridade com ts-fsrs', () => {
  it('pesos padrão idênticos', () => { expect([...FSRS6_W]).toEqual(fx.default_w) })
  for (const c of fx.cases) {
    it(c.name, () => {
      const M = model(c.w === 'default' ? fx.default_w : fx.custom)
      let m: { S: number; D: number } | null = null
      for (const s of c.steps) {
        if (m && s.r != null) expect(M.R(s.t, m.S)).toBeCloseTo(s.r, 7)
        m = M.step(m, s.t, s.g as Grade)
        expect(m.S).toBeCloseTo(s.S, 6)
        expect(m.D).toBeCloseTo(s.D, 6)
        for (const [ret, iv] of Object.entries(s.ivl)) expect(M.ivl(m.S, +ret)).toBe(iv)
      }
    })
  }
})

const NOW = new Date(2026, 11, 3, 15, 0).getTime()
const card = (x: Partial<Card> = {}): Card => ({ id: 'c1', word: 'haus', lemma: 'Haus', front: '**Haus**', created: NOW - 9 * DAY, state: 'new', ...x })

describe('migração FSRS-5 → FSRS-6', () => {
  // formato real gravado no db pelo app até o PR #11 (FSRS-5, t fracionário, due exato)
  const old: Card = { id: 'cmh1x0', word: 'krankenhaus', lemma: 'Krankenhaus', front: 'Er liegt im **Krankenhaus**.', de: 'Klinik', pt: 'hospital', domain: 'medicina', source: 'Ler', created: NOW - 40 * DAY, state: 'review', S: 12.4, D: 5.3, reps: 4, lapses: 0, last: NOW - 11 * DAY, due: NOW - DAY }
  it('19 pesos do FSRS-5 viram 21 sem mudar o comportamento', () => {
    const w = migrateW(FSRS5_W.slice(0, 19))
    expect(w.slice(19)).toEqual([0, 0.5])
    const M = model(w)
    expect(M.R(10, 10)).toBeCloseTo(0.9, 6)          // decay 0.5: definição de S
    expect(M.factor).toBeCloseTo(19 / 81, 6)
  })
  it('carregar não muda nada; S define o intervalo a 90 % nos dois modelos', () => {
    const c = { ...old }
    expect(c.v).toBeUndefined()
    expect(model(FSRS6_W).ivl(c.S!, 0.9)).toBe(Math.round(c.S!))
    expect(model(FSRS5_W).ivl(c.S!, 0.9)).toBe(Math.round(c.S!))
    expect(retrievability(c, NOW)).toBeGreaterThan(0.85)
  })
  it('primeira revisão depois da migração é finita, marca v=6 e preserva contadores', () => {
    for (const g of [1, 2, 3, 4] as Grade[]) {
      const n = schedule({ ...old }, g, NOW, 0.9)
      expect(n.v).toBe(6)
      expect(Number.isFinite(n.S) && Number.isFinite(n.D)).toBe(true)
      expect(n.reps).toBe(5)
      expect(n.lapses).toBe(g === 1 ? 1 : 0)
      expect(n.word).toBe(old.word); expect(n.front).toBe(old.front); expect(n.domain).toBe(old.domain)
    }
    const good = schedule({ ...old }, 3, NOW, 0.9)
    expect(good.S!).toBeGreaterThan(old.S!)
    expect(good.state).toBe('review')
  })
  it('cards em learning antigos (sem step) continuam', () => {
    const c = card({ state: 'learning', S: 2.3, D: 5, last: NOW - 5 * MIN, due: NOW, reps: 1 })
    const n = schedule(c, 3, NOW)
    expect(n.state).toBe('learning')
    expect(schedule(n, 3, NOW + 10 * MIN).state).toBe('review')
  })
})

describe('agendador', () => {
  it('novo: passos 1 min e 10 min, Fácil gradua', () => {
    const p = preview(card(), NOW)
    expect(p[1].due! - NOW).toBe(1 * MIN)
    expect(p[2].due! - NOW).toBe(5.5 * MIN)
    expect(p[3].due! - NOW).toBe(10 * MIN)
    expect(p[4].state).toBe('review')
    expect(p[4].sched).toBeGreaterThanOrEqual(1)
  })
  it('revisão: intervalos monotônicos e due no início do dia (4 h)', () => {
    const c = card({ state: 'review', S: 20, D: 5, last: NOW - 20 * DAY, due: NOW, reps: 5, v: 6 })
    const p = preview(c, NOW)
    expect(p[1].state).toBe('relearning')
    expect(p[2].sched!).toBeLessThan(p[3].sched!)
    expect(p[3].sched!).toBeLessThan(p[4].sched!)
    expect(new Date(p[3].due!).getHours()).toBe(4)
    expect(dayNo(p[3].due!)).toBe(dayNo(NOW) + p[3].sched!)
  })
  it('retenção maior encurta o intervalo', () => {
    const c = card({ state: 'review', S: 20, D: 5, last: NOW - 20 * DAY, due: NOW, reps: 5, v: 6 })
    expect(schedule(c, 3, NOW, 0.95).sched!).toBeLessThan(schedule(c, 3, NOW, 0.85).sched!)
  })
  it('hook de agenda decide o dia', () => {
    const c = card({ state: 'review', S: 20, D: 5, last: NOW - 20 * DAY, due: NOW, reps: 5, v: 6 })
    const n = schedule(c, 3, NOW, { ret: 0.9, plan: () => dayNo(NOW) + 3 })
    expect(n.sched).toBe(3)
  })
  it('fila: aprendizagem, depois menor R, depois novos', () => {
    const a = card({ id: 'a', state: 'review', S: 50, D: 5, last: NOW - 50 * DAY, due: NOW - DAY, v: 6 })
    const b = card({ id: 'b', state: 'review', S: 2, D: 5, last: NOW - 10 * DAY, due: NOW - DAY, v: 6 })
    const l = card({ id: 'l', state: 'learning', S: 1, D: 5, last: NOW - 2 * MIN, due: NOW - MIN })
    const n1 = card({ id: 'n1', created: 1 }), n2 = card({ id: 'n2', created: 2 })
    expect(dueQueue([a, n2, b, l, n1], 1, NOW).map(c => c.id)).toEqual(['l', 'b', 'a', 'n1'])
  })
  it('clipW respeita limites', () => {
    const w = clipW([...FSRS6_W.map(() => 999)])
    expect(w[20]).toBe(0.8); expect(w[0]).toBe(100)
  })
})

describe('dias de calendário', () => {
  it('virada às 4 h', () => {
    const d = dayNo(new Date(2026, 11, 3, 12).getTime())
    expect(dayNo(new Date(2026, 11, 4, 3, 59).getTime())).toBe(d)
    expect(dayNo(new Date(2026, 11, 4, 4, 0).getTime())).toBe(d + 1)
    expect(dayNo(dayStart(d))).toBe(d)
    expect(dayOfDate('2026-12-03')).toBe(d)
    expect(dayOfDate('')).toBeNull()
  })
})

describe('scheduler puro e leech (adendo Meta)', () => {
  it('nextState ignora o conteúdo do card', async () => {
    const { nextState, stateOf } = await import('../fsrs')
    const st = { state: 'review' as const, S: 20, D: 5, last: NOW - 20 * DAY, due: NOW, reps: 5, v: 6 as const }
    const a = nextState(st, 3, NOW, 0.9, 'x'), b = schedule(card({ ...st, id: 'x', lemma: 'outra', front: 'nada' }), 3, NOW, 0.9)
    expect(stateOf(b)).toEqual(a)
    expect(Object.keys(a)).not.toContain('lemma')
  })
  it('3 erros seguidos em revisão suspendem o card e ele sai da fila; acerto zera a sequência', () => {
    let c = card({ state: 'review', S: 5, D: 8, last: NOW - 5 * DAY, due: NOW, reps: 6, v: 6 })
    let t = NOW
    for (let i = 0; i < 2; i++) { c = schedule(c, 1, t); c = schedule(c, 3, t + 10 * MIN); t = c.due! + DAY }
    expect(c.lapseRun).toBe(2); expect(c.suspended).toBeUndefined()
    c = schedule(c, 1, t)
    expect(c.suspended?.why).toMatch(/3 erros/)
    expect(dueQueue([c], 5, t + DAY)).toHaveLength(0)
    const ok = schedule({ ...card({ state: 'review', S: 5, D: 8, last: NOW - 5 * DAY, due: NOW, reps: 6, v: 6 }), lapseRun: 2 }, 3, NOW)
    expect(ok.lapseRun).toBe(0)
  })
  it('leech desligável', () => {
    let c = card({ state: 'review', S: 5, D: 8, last: NOW - 5 * DAY, due: NOW, reps: 6, v: 6, lapseRun: 5 })
    c = schedule(c, 1, NOW, { leech: 0 })
    expect(c.suspended).toBeUndefined()
  })
})

describe('pesos vindos de agente (crítica 2)', () => {
  it('checkW aceita o padrão e o FSRS-5 e recusa lixo', () => {
    expect(checkW(FSRS6_W)).toBeNull(); expect(checkW(FSRS5_W.slice(0, 19))).toBeNull()
    expect(checkW([1, 2, 3])).toMatch(/19 ou 21/)
    expect(checkW([...FSRS6_W.slice(0, 20), NaN])).toMatch(/não são números/)
    const bad = [...FSRS6_W]; bad[0] = 50; expect(checkW(bad)).toMatch(/ordem/)
    const wild = FSRS6_W.map((x, i) => (i >= 4 && i < 8 ? 99 : x)); expect(checkW(wild)).toMatch(/fora dos limites/)
  })
  it('effectiveW ignora pesos de agente inválidos e cai no padrão', () => {
    expect(effectiveW({ fsrsParams: { w: [1, 2], date: Date.now() } })).toEqual([...FSRS6_W])
    const ok = FSRS6_W.map((x, i) => (i === 3 ? x * 1.1 : x))
    expect(effectiveW({ fsrsParams: { w: ok, date: Date.now() } })[3]).toBeCloseTo(FSRS6_W[3] * 1.1, 6)
  })
})

describe('ordem das notas com o planejador (revisão do Codex no #27)', () => {
  it('Difícil ≤ Bom ≤ Fácil nas datas finais, mesmo com fuzz sorteado por nota', () => {
    const now = Date.UTC(2026, 11, 3, 15), cfg = defaultAgenda()
    const plan = (c: any, ivl: number, t: number, g: Grade) => planDay({ ivl, today: dayNo(t), seed: `${c.id}:${(c.reps || 0) + 1}:${g}`, load: () => 0, cfg, exam: null }).day
    let checked = 0
    for (let i = 0; i < 300; i++) {
      const c: Card = { id: 'c' + i, word: 'x', lemma: 'x', front: 'x', created: 0, state: 'review', reps: 5, lapses: 0, S: 0.5 + (i % 40) * 0.6, D: 5, last: now - DAY * (1 + (i % 5)), due: now, v: 6 }
      const p = preview(c, now, { ret: 0.9, plan })
      expect(p[2].due!).toBeLessThanOrEqual(p[3].due!); expect(p[3].due!).toBeLessThanOrEqual(p[4].due!); checked++
    }
    expect(checked).toBe(300)
  })
})
