import { describe, expect, it } from 'vitest'
import { plan, apportion, fatigue, type DirectorInput } from './director'

const base = (o: Partial<DirectorInput> = {}): DirectorInput => ({
  minutes: 60, beginner: false, goal: 'escuta', due: 30, newLeft: 10, secPerCard: 8,
  week: { ler: 80, ouvir: 120, treinar: 25, produzir: 60 }, today: { min: 0, reviews: 0, again: 0 }, hour: 9, ...o,
})
const sum = (p: ReturnType<typeof plan>) => p.items.reduce((a, x) => a + x.min, 0)
const get = (p: ReturnType<typeof plan>, a: string) => p.items.find(x => x.a === a)

describe('diretor do dia', () => {
  it('é determinístico e os minutos somam o orçamento', () => {
    expect(plan(base())).toEqual(plan(base()))
    for (const m of [10, 25, 30, 45, 60, 90]) expect(sum(plan(base({ minutes: m })))).toBe(m)
  })
  it('toda atividade tem um porquê em português', () => {
    for (const x of plan(base({ misc: [{ id: 'm', title: 'seit × sein', n14: 4, remedy: 'cards' }], uncertain: 20 })).items) {
      expect(x.why.length).toBeGreaterThan(10)
      expect(x.why).toMatch(/[a-zçãéêíóú]/)
    }
  })
  it('revisões vêm primeiro', () => expect(plan(base()).items[0].a).toBe('cards'))
  it('atraso grande: teto de 40 % e nenhum card novo', () => {
    const p = plan(base({ due: 600 }))
    const c = get(p, 'cards')!
    expect(c.min).toBe(24); expect(c.tag).toBe('prioridade'); expect(c.why).toMatch(/sem cards novos/)
  })
  it('sem nada vencido nem novo, cards aparece como feito com 0 min', () => {
    const c = get(plan(base({ due: 0, newLeft: 0 })), 'cards')!
    expect(c.min).toBe(0); expect(c.done).toBe(true)
  })
  it('objetivo escuta dá mais tempo a ouvir do que a ler', () => {
    const p = plan(base()); expect(get(p, 'ouvir')!.min).toBeGreaterThan(get(p, 'ler')!.min)
    const q = plan(base({ goal: 'leitura' })); expect(get(q, 'ler')!.min).toBeGreaterThan(get(q, 'ouvir')!.min)
  })
  it('modalidade que ficou para trás ganha bônus e o porquê diz isso', () => {
    const p = plan(base({ week: { ler: 100, ouvir: 5, treinar: 20, produzir: 50 } }))
    const o = get(p, 'ouvir')!
    expect(o.tag).toBe('reforço'); expect(o.why).toMatch(/Ficou para trás/)
    expect(o.min).toBeGreaterThan(get(plan(base()), 'ouvir')!.min)
  })
  it('sem histórico suficiente (< 30 min na semana) não acusa atraso', () => {
    const p = plan(base({ week: {} }))
    expect(p.items.some(x => x.tag === 'reforço')).toBe(false)
  })
  it('cansaço encurta o dia, corta cards novos e troca produção por escuta', () => {
    const t = base({ today: { min: 20, reviews: 40, again: 20 } })
    expect(fatigue(t)).toMatch(/50 %/)
    const p = plan(t)
    expect(p.total).toBe(15); expect(sum(p)).toBe(15); expect(p.note).toMatch(/mais curto/)
    expect((get(p, 'produzir')?.min || 0)).toBeLessThan(get(p, 'ouvir')!.min)
  })
  it('tarde da noite também conta como cansaço', () => expect(fatigue(base({ hour: 23 }))).toBeTruthy())
  it('misconception frequente ganha bloco de contraste que leva ao remédio', () => {
    const p = plan(base({ misc: [{ id: 'i', title: 'pero do espanhol no italiano', n14: 5, remedy: 'pontes' }] }))
    const c = get(p, 'contraste')!
    expect(c.min).toBe(5); expect(c.v).toBe('pontes'); expect(c.why).toMatch(/5 vezes/)
    expect(plan(base({ misc: [{ id: 'i', title: 'x', n14: 2, remedy: 'pontes' }] })).items.some(x => x.a === 'contraste')).toBe(false)
  })
  it('muitos itens incertos geram sondagem', () => {
    expect(get(plan(base({ uncertain: 20 })), 'sondagem')?.min).toBe(3)
    expect(get(plan(base({ uncertain: 5 })), 'sondagem')).toBeUndefined()
  })
  it('prova próxima aumenta produção e treino', () => {
    const a = plan(base()), b = plan(base({ examInDays: 30 }))
    expect(get(b, 'produzir')!.min + get(b, 'treinar')!.min).toBeGreaterThan(get(a, 'produzir')!.min + get(a, 'treinar')!.min)
    expect(get(b, 'produzir')!.why).toMatch(/Prova em 30 dias/)
  })
  it('iniciante fala menos e ouve mais', () => {
    const a = plan(base()), b = plan(base({ beginner: true }))
    expect(get(b, 'produzir')!.min).toBeLessThanOrEqual(get(a, 'produzir')!.min)
  })
})

describe('apportion', () => {
  it('soma exata e mínimo de 3 por bloco', () => {
    const r = apportion([0.4, 0.28, 0.02, 0.3], 20)
    expect(r.reduce((a, b) => a + b, 0)).toBe(20); expect(Math.min(...r)).toBeGreaterThanOrEqual(3)
  })
  it('peso zero fica zero', () => expect(apportion([1, 0, 1], 10)).toEqual([5, 0, 5]))
})

describe('adendo Meta', () => {
  it('toda sessão tem leitura graduada (ou missão), mesmo cansado ou com atraso', () => {
    for (const o of [{}, { due: 600 }, { today: { min: 100, reviews: 10, again: 0 } }, { goal: 'fala' as const }, { minutes: 15 }])
      expect(get(plan(base(o)), 'ler')?.min || 0).toBeGreaterThanOrEqual(3)
  })
  it('respeita a ordem de prioridade das misconceptions recebidas (pré-requisito antes)', () => {
    const p = plan(base({ misc: [{ id: 'gen:Caso/Declinação', title: 'base', n14: 3, remedy: 'produzir' }, { id: 'gen:Preposição/Partícula', title: 'depende', n14: 6, remedy: 'produzir' }] }))
    expect(get(p, 'contraste')!.why).toMatch(/base/)
  })
})

describe('revisão do Codex (PR #20/#36)', () => {
  it('bloco de contraste fica feito quando o remédio foi feito hoje', () => {
    const misc = [{ id: 'g', title: 'x', n14: 4, remedy: 'produzir' as const }]
    expect(get(plan(base({ misc })), 'contraste')!.done).toBe(false)
    expect(get(plan(base({ misc, done: { produzir: true } })), 'contraste')!.done).toBe(true)
    expect(get(plan(base({ misc: [{ ...misc[0], remedy: 'pontes' }], done: { contraste: true } })), 'contraste')!.done).toBe(true)
  })
})

describe('âncora da sessão (I-99): 1 leitura graduada ou 1 simulação curta', () => {
  const has = (p: ReturnType<typeof plan>) => p.items.some(x => (x.a === 'ler' || x.a === 'missao') && x.min > 0)
  it('todo plano tem leitura ou missão, e o total não muda', () => {
    for (const goal of ['escuta', 'leitura', 'fala', 'prova'] as const) for (const m of [10, 15, 30, 60]) for (const sim of [false, true]) for (const due of [0, 30, 600]) {
      const p = plan(base({ goal, minutes: m, sim, due }))
      expect(has(p)).toBe(true); expect(sum(p)).toBe(p.total)
    }
  })
  it('dia de simulação troca a produção por uma missão curta', () => {
    const p = plan(base({ sim: true }))
    expect(get(p, 'produzir')).toBeUndefined()
    const m = get(p, 'missao')!
    expect(m.v).toBe('missoes'); expect(m.why).toMatch(/simulação/)
    expect(plan(base({ sim: true, done: { missao: true } })).items.find(x => x.a === 'missao')!.done).toBe(true)
  })
  it('cansado, a âncora fica a leitura', () => {
    const p = plan(base({ sim: true, hour: 23 }))
    expect(get(p, 'missao')).toBeUndefined(); expect(has(p)).toBe(true)
  })
  it('sem simulação, a leitura existente é marcada como a leitura graduada', () => {
    expect(get(plan(base()), 'ler')!.why).toMatch(/leitura graduada/)
  })
})
