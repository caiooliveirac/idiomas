import { describe, expect, it } from 'vitest'
import { validate, scriptOk, applyReviews, pendingFirst, processInbox, buildSummary, describe as say, LIMITS, type Ctx } from './agentInbox'
import { schedule, type Card } from './fsrs'
import { consulta } from '../data/missions/consulta'

const NOW = Date.UTC(2026, 11, 3, 12)
const H = 36e5
const card = (id: string, lemma: string, extra: Partial<Card> = {}): Card => ({ id, word: lemma, lemma, front: `**${lemma}**`, created: NOW - 30 * 864e5, ...extra })
const ctx = (lang: string, over: Partial<Ctx> = {}): Ctx => ({ lang, level: 'B1', now: NOW, cards: [], ...over })
const doc = (lang: string, kind: string, payload: any, over: any = {}) => ({ id: 'x1', v: 1, kind, lang, created: NOW - 1000, from: { agent: 'teste' }, status: 'pending', payload, ...over })

describe('escrita do idioma', () => {
  it('aceita a escrita certa em de, ja e ar', () => {
    expect(scriptOk('Herzinsuffizienz', 'de')).toBe(true)
    expect(scriptOk('müde', 'de')).toBe(true)
    expect(scriptOk('病院', 'ja')).toBe(true)
    expect(scriptOk('たべる', 'ja')).toBe(true)
    expect(scriptOk('コーヒー', 'ja')).toBe(true)
    expect(scriptOk('مستشفى', 'ar')).toBe(true)
  })
  it('recusa escrita trocada', () => {
    expect(scriptOk('byouin', 'ja')).toBe(false)
    expect(scriptOk('Krankenhaus', 'ar')).toBe(false)
    expect(scriptOk('病院', 'de')).toBe(false)
    expect(scriptOk('123', 'de')).toBe(false)
  })
  it('sérvio aceita latim e cirílico', () => {
    expect(scriptOk('bolnica', 'sr')).toBe(true)
    expect(scriptOk('болница', 'sr')).toBe(true)
  })
})

describe('regras gerais', () => {
  it('recusa versão, idioma e tipo errados', () => {
    expect(validate(doc('de', 'note', { text: 'oi' }, { v: 2 }), ctx('de')).problems[0].code).toBe('bad_version')
    expect(validate(doc('ja', 'note', { text: 'oi' }), ctx('de')).problems[0].code).toBe('bad_lang')
    expect(validate(doc('de', 'mission.queue', {}), ctx('de')).problems[0].code).toBe('unknown_kind')
    expect(validate(doc('de', 'note', { text: 'oi' }, { created: NOW + H }), ctx('de')).problems[0].code).toBe('future')
    expect(validate(null, ctx('de')).problems[0].code).toBe('bad_doc')
    expect(validate(doc('de', 'note', []), ctx('de')).problems[0].code).toBe('bad_payload')
  })
  it('note: texto curto, sem HTML', () => {
    const ok = validate(doc('de', 'note', { text: '  8 cards  sobre DiGA ' }), ctx('de'))
    expect(ok.status).toBe('ok')
    expect(ok.plan).toMatchObject({ kind: 'note', text: '8 cards sobre DiGA', source: 'teste' })
    expect(validate(doc('de', 'note', { text: '<b>x</b>' }), ctx('de')).status).toBe('rejected')
    expect(validate(doc('de', 'note', { text: 'a'.repeat(LIMITS.note + 1) }), ctx('de')).status).toBe('rejected')
  })
})

describe('cards.add', () => {
  const cards = [
    { lemma: 'die Aufnahme', front: 'Die **Aufnahme** erfolgte nachts.', gloss: 'das Aufnehmen eines Patienten', pt: 'internação' },
    { lemma: 'die Waage', pt: 'balança' },
  ]
  it('cria cards válidos em alemão com domínio e fonte', () => {
    const v = validate(doc('de', 'cards.add', { cards, domain: 'medicina' }), ctx('de'))
    expect(v.status).toBe('ok')
    if (v.plan?.kind !== 'cards.add') throw new Error()
    expect(v.plan.domain).toBe('medicina')
    expect(v.plan.cards[0]).toMatchObject({ lemma: 'die Aufnahme', de: 'das Aufnehmen eines Patienten', pt: 'internação', front: 'Die **Aufnahme** erfolgte nachts.' })
    expect(v.plan.cards[1].front).toBe('**die Waage**')
  })
  it('domínio desconhecido vira agente', () => {
    const v = validate(doc('de', 'cards.add', { cards, domain: 'qualquer' }), ctx('de'))
    expect(v.plan?.kind === 'cards.add' && v.plan.domain).toBe('agente')
  })
  it('japonês e árabe passam com a escrita certa e falham com romanização', () => {
    const ja = validate(doc('ja', 'cards.add', { cards: [{ lemma: '病院', translit: 'byōin', pt: 'hospital' }, { lemma: 'byouin', pt: 'hospital' }] }), ctx('ja', { level: 'A1' }))
    expect(ja.status).toBe('partial')
    expect(ja.problems).toEqual([expect.objectContaining({ i: 1, code: 'wrong_script' })])
    const ar = validate(doc('ar', 'cards.add', { cards: [{ lemma: 'مستشفى', front: 'ذهبت إلى **المستشفى**', pt: 'hospital' }] }), ctx('ar', { level: 'A0' }))
    expect(ar.status).toBe('ok')
  })
  it('até o A2 exige glosa em português', () => {
    const v = validate(doc('ja', 'cards.add', { cards: [{ lemma: '薬' }] }), ctx('ja', { level: 'A2' }))
    expect(v.problems[0].code).toBe('missing_gloss')
    expect(validate(doc('ja', 'cards.add', { cards: [{ lemma: '薬' }] }), ctx('ja', { level: 'B1' })).status).toBe('ok')
  })
  it('recusa duplicados contra o baralho e dentro do pedido', () => {
    const v = validate(doc('de', 'cards.add', { cards: [{ lemma: 'Die Waage' }, { lemma: 'der Puls' }, { lemma: 'der  Puls' }] }), ctx('de', { cards: [card('c1', 'die Waage')] }))
    expect(v.status).toBe('partial')
    expect(v.problems.map(p => [p.i, p.code])).toEqual([[0, 'duplicate'], [2, 'duplicate']])
  })
  it('recusa HTML, front sem destaque e limites', () => {
    const v = validate(doc('de', 'cards.add', { cards: [{ lemma: '<script>' }, { lemma: 'der Arzt', front: 'Der Arzt kommt.' }, { lemma: 'die Ärztin', why: '<img>' }] }), ctx('de'))
    expect(v.status).toBe('rejected')
    expect(v.plan).toBeNull()
    expect(v.problems.map(p => p.code)).toEqual(['bad_field', 'bad_field', 'bad_field'])
    const many = Array.from({ length: LIMITS.cards + 1 }, (_, i) => ({ lemma: 'Wort' + 'a'.repeat(i) }))
    expect(validate(doc('de', 'cards.add', { cards: many }), ctx('de')).problems[0].code).toBe('too_many')
    expect(validate(doc('de', 'cards.add', { cards: [] }), ctx('de')).problems[0].code).toBe('bad_payload')
  })
})

describe('review.log', () => {
  const base = [card('c1', 'die Waage', { state: 'review', S: 5, D: 5, last: NOW - 6 * 864e5, due: NOW - 864e5, reps: 3 }), card('c2', 'der Puls')]
  it('aplica revisões por id ou lema, em ordem de tempo, igual ao schedule do app', () => {
    const v = validate(doc('de', 'review.log', { reviews: [
      { rid: 'r2', lemma: 'der Puls', grade: 'good', at: NOW - H },
      { rid: 'r1', card: 'c1', grade: 3, at: NOW - 2 * H, answer: 'balança' },
    ] }), ctx('de', { cards: base }))
    expect(v.status).toBe('ok')
    if (v.plan?.kind !== 'review.log') throw new Error()
    expect(v.plan.reviews.map(r => r.rid)).toEqual(['r1', 'r2'])
    const out = applyReviews(base, v.plan.reviews, 0.9)
    expect(out.find(c => c.id === 'c1')).toEqual(schedule(base[0], 3, NOW - 2 * H, 0.9))
    expect(out.find(c => c.id === 'c2')).toEqual(schedule(base[1], 3, NOW - H, 0.9))
  })
  it('várias revisões do mesmo card encadeiam', () => {
    const reviews = [{ rid: 'a', card: 'c2', grade: 1 as const, at: NOW - 3 * H }, { rid: 'b', card: 'c2', grade: 3 as const, at: NOW - H }]
    const out = applyReviews(base, reviews)
    expect(out[0]).toEqual(schedule(schedule(base[1], 1, NOW - 3 * H), 3, NOW - H))
  })
  it('é idempotente: rid já visto, revisão velha, futura ou anterior à última', () => {
    const v = validate(doc('de', 'review.log', { reviews: [
      { rid: 'r1', card: 'c1', grade: 3, at: NOW - H },
      { rid: 'r2', card: 'c1', grade: 3, at: NOW - 7 * 864e5 + H },
      { rid: 'r3', card: 'c1', grade: 3, at: NOW - 8 * 864e5 },
      { rid: 'r4', card: 'c1', grade: 3, at: NOW + H },
      { rid: 'r5', card: 'zz', grade: 3, at: NOW - H },
      { rid: 'r6', card: 'c2', grade: 7, at: NOW - H },
      { card: 'c2', grade: 3, at: NOW - H },
    ] }), ctx('de', { cards: base, seenRids: new Set(['r1']) }))
    expect(v.problems.map(p => [p.i, p.code])).toEqual([[0, 'repeated'], [1, 'stale'], [2, 'too_old'], [3, 'future'], [4, 'unknown_card'], [5, 'bad_field'], [6, 'bad_field']])
    expect(v.status).toBe('rejected')
  })
  it('a mesma revisão duas vezes no pedido só entra uma vez', () => {
    const v = validate(doc('de', 'review.log', { reviews: [{ rid: 'r1', card: 'c2', grade: 3, at: NOW - H }, { rid: 'r1', card: 'c2', grade: 3, at: NOW - H }] }), ctx('de', { cards: base }))
    expect(v.status).toBe('partial')
    expect(v.problems[0].code).toBe('repeated')
  })
})

describe('fsrs.params', () => {
  const w19 = Array.from({ length: 19 }, (_, i) => i / 10)
  it('aceita 19 ou 21 pesos e filtra métricas', () => {
    const v = validate(doc('de', 'fsrs.params', { w: w19, retention: 0.9, n_reviews: 1200, metrics: { rmse: 0.03, x: 'no' } }), ctx('de'))
    expect(v.status).toBe('ok')
    expect(v.plan).toMatchObject({ kind: 'fsrs.params', params: { w: w19, retention: 0.9, n_reviews: 1200, metrics: { rmse: 0.03 }, date: NOW } })
    expect(validate(doc('de', 'fsrs.params', { w: [...w19, 1, 2] }), ctx('de')).status).toBe('ok')
  })
  it('recusa pesos inválidos e retenção fora da faixa', () => {
    expect(validate(doc('de', 'fsrs.params', { w: w19.slice(1) }), ctx('de')).status).toBe('rejected')
    expect(validate(doc('de', 'fsrs.params', { w: [...w19.slice(1), NaN] }), ctx('de')).status).toBe('rejected')
    expect(validate(doc('de', 'fsrs.params', { w: w19, retention: 0.99 }), ctx('de')).status).toBe('rejected')
  })
})

describe('fila e avisos', () => {
  it('pega só pendentes, mais antigos primeiro, com teto', () => {
    const docs = [{ id: 'b', status: 'pending', created: 2 }, { id: 'a', status: 'applied', created: 1 }, { id: 'c', status: 'pending', created: 1 }, { id: 'd', status: 'pending', created: 3 }]
    expect(pendingFirst(docs, 2).map(d => d.id)).toEqual(['c', 'b'])
  })
  it('descreve em português', () => {
    const v = validate(doc('de', 'cards.add', { cards: [{ lemma: 'die Waage' }, { lemma: '病院' }] }), ctx('de'))
    expect(say(v.plan, v.status, v.problems)).toBe('teste criou 1 card para revisar (1 recusado).')
    const r = validate(doc('de', 'x', {}), ctx('de'))
    expect(say(r.plan, r.status, r.problems)).toBe('Um agente: pedido recusado (unknown_kind).')
  })
})

describe('processInbox', () => {
  const mk = () => {
    const log: string[] = [], written: any[] = []
    let cards: Card[] = [card('c1', 'die Waage', { state: 'review', S: 5, D: 5, last: NOW - 6 * 864e5, due: NOW, reps: 3 })]
    let params: any = null
    const texts: any[] = [], missions: any[] = []
    const deps = {
      ctx: (code: string): Ctx => ({ lang: code, level: 'B1', now: NOW, cards }),
      addCards: (cs: any[]) => { const ids = cs.map((c, i) => 'n' + i); cards = [...cards, ...cs.map((c, i) => ({ ...c, id: ids[i], created: NOW }))]; return ids },
      saveReviewed: (cs: Card[]) => { cs.forEach(c => { cards = cards.map(x => (x.id === c.id ? c : x)) }) },
      saveParams: (p: any) => { params = p },
      saveText: (id: string, x: any) => { texts.push([id, x]) },
      saveScenario: (id: string, m: any) => { missions.push([id, m]) },
      write: (d: any) => written.push(d),
      notify: (m: string) => log.push(m),
    }
    return { deps, log, written, texts, missions, get cards() { return cards }, get params() { return params } }
  }
  it('aplica, grava o resultado e é idempotente entre cargas', () => {
    const t = mk()
    const docs: any[] = [
      doc('de', 'cards.add', { cards: [{ lemma: 'der Puls' }, { lemma: 'die Waage' }] }, { id: 'a', created: 1 }),
      doc('de', 'review.log', { reviews: [{ rid: 'r1', card: 'c1', grade: 3, at: NOW - H }] }, { id: 'b', created: 2 }),
      doc('de', 'note', { text: 'Bom dia' }, { id: 'c', created: 3 }),
      doc('de', 'note', { text: 'velho' }, { id: 'd', status: 'applied' }),
    ]
    const out = processInbox('de', docs, t.deps)
    expect(out.map(d => [d.id, d.status])).toEqual([['a', 'partial'], ['b', 'applied'], ['c', 'applied']])
    expect(out[0].result).toMatchObject({ applied: 1, created: ['n0'], problems: [{ i: 1, code: 'duplicate' }] })
    expect(t.cards.find(c => c.id === 'c1')?.last).toBe(NOW - H)
    expect(t.log).toEqual(['teste criou 1 card para revisar (1 recusado).', 'teste registrou 1 revisão conversada.', 'teste: Bom dia'])
    // segunda carga: os documentos já processados não mudam nada; um pedido novo com o mesmo rid é recusado
    const again = processInbox('de', [...out, doc('de', 'review.log', { reviews: [{ rid: 'r1', card: 'c1', grade: 1, at: NOW }] }, { id: 'e' })], t.deps)
    expect(again.map(d => [d.id, d.status, d.result?.problems[0]?.code])).toEqual([['e', 'rejected', 'repeated']])
    expect(t.cards.find(c => c.id === 'c1')?.last).toBe(NOW - H)
  })
  it('guarda parâmetros do FSRS', () => {
    const t = mk()
    processInbox('de', [doc('de', 'fsrs.params', { w: Array(19).fill(1) })], t.deps)
    expect(t.params).toMatchObject({ w: Array(19).fill(1), date: NOW })
  })
})

describe('grafo no resumo (W15, I-105)', () => {
  it('expõe nós, arestas, domínio por nó e o que está travado', async () => {
    const { grammarGraph } = await import('./mastery/prereq')
    const g = grammarGraph('de')
    const node = (n: string) => (n === 'Gênero/Artigo' ? { label: 'nao_sabe', p: 0.2, n: 4 } : { label: 'sem_evidencia', p: 0.3, n: 0 })
    const s = buildSummary({ lang: 'de', level: 'B2.1', now: NOW, cards: [], due: 0, newLeft: 0, gaps: {}, gapEx: [], lexSize: 0, days: [], graph: g, node })
    const conc = s.graph!.nodes.find(x => x.id === 'Concordância')!
    expect(conc.pre).toContain('Gênero/Artigo')
    expect(conc.unlocked).toBe(false); expect(conc.missing).toEqual(['Gênero/Artigo'])
    expect(s.graph!.nodes.find(x => x.id === 'Ordem das palavras')!.unlocked).toBe(true)
    expect(s.graph!.edges).toContainEqual(['Gênero/Artigo', 'Concordância'])
    expect(JSON.parse(JSON.stringify(s)).graph.nodes.length).toBe(g.nodes.length)
  })
})

describe('buildSummary', () => {
  it('lista sanguessugas, difíceis e lacunas', () => {
    const cards = [card('a', 'eins', { state: 'review', lapses: 4, D: 8 }), card('b', 'zwei', { state: 'review', lapses: 0, D: 9 }), card('c', 'drei')]
    const s = buildSummary({ lang: 'de', level: 'B2.1', now: NOW, cards, due: 3, newLeft: 5, gaps: { Kasus: 4, Genus: 9 }, gapEx: [], lexSize: 100, days: [] })
    expect(s.leeches.map(c => c.id)).toEqual(['a'])
    expect(s.hard.map(c => c.id)).toEqual(['b'])
    expect(s.gaps[0]).toEqual({ k: 'Genus', n: 9 })
    expect(s.cards).toEqual({ total: 3, learned: 2, due: 3, newLeft: 5 })
  })
})

describe('avisos agrupados', () => {
  it('mais de 3 pedidos viram um aviso só', () => {
    const msgs: string[] = []
    const deps = { ctx: (c: string): Ctx => ({ lang: c, level: 'B1', now: NOW, cards: [] }), addCards: () => [], saveReviewed: () => {}, saveParams: () => {}, saveText: () => {}, saveScenario: () => {}, write: () => {}, notify: (m: string) => msgs.push(m) }
    processInbox('de', [1, 2, 3, 4].map(i => doc('de', 'note', { text: 'n' + i }, { id: 'n' + i })).concat([doc('de', 'zzz', {}, { id: 'z' })]), deps)
    expect(msgs).toEqual(['5 pedidos de agentes processados: 4 aplicados, 1 recusados.'])
  })
})

describe('text.add', () => {
  it('aceita texto em de, ja e ar e conta palavras', () => {
    const de = validate(doc('de', 'text.add', { title: 'Herzinsuffizienz', text: 'Die Patientin hat Atemnot.\n\nSie nimmt zu.', level: 'B2', url: 'http://x' }), ctx('de'))
    expect(de.status).toBe('ok')
    if (de.plan?.kind !== 'text.add') throw new Error()
    expect(de.plan.text).toMatchObject({ paragraphs: ['Die Patientin hat Atemnot.', 'Sie nimmt zu.'], words: 7, level: 'B2', url: '', license: 'uso pessoal' })
    const ja = validate(doc('ja', 'text.add', { title: '病院', paragraphs: ['今日は病院に行きました。MRIを受けました。'] }), ctx('ja'))
    expect(ja.status).toBe('ok')
    const ar = validate(doc('ar', 'text.add', { title: 'مستشفى', text: 'ذهبت إلى المستشفى اليوم.' }), ctx('ar'))
    expect(ar.status).toBe('ok')
  })
  it('recusa texto em outro idioma, vazio, grande ou com HTML', () => {
    expect(validate(doc('ja', 'text.add', { title: 't', text: 'Das ist Deutsch.' }), ctx('ja')).problems[0].code).toBe('wrong_script')
    expect(validate(doc('de', 'text.add', { title: 't', text: '   ' }), ctx('de')).problems[0].code).toBe('bad_payload')
    expect(validate(doc('de', 'text.add', { title: 't', text: 'Wort '.repeat(5000) }), ctx('de')).problems[0].code).toBe('too_many')
    expect(validate(doc('de', 'text.add', { title: 't', text: 'Ein <b>Text</b>' }), ctx('de')).problems[0].code).toBe('bad_field')
    expect(validate(doc('de', 'text.add', { text: 'Ein Text' }), ctx('de')).problems[0].code).toBe('bad_field')
  })
})

describe('scenario.draft', () => {
  it('aceita missão válida do W06 e recusa missão quebrada com os erros do validador', () => {
    expect(validate(doc('de', 'scenario.draft', { mission: consulta }), ctx('de')).status).toBe('ok')
    const broken = { ...consulta, phases: [{ ...consulta.phases[0], objectives: ['nao-existe'] }] }
    const v = validate(doc('de', 'scenario.draft', { mission: broken }), ctx('de'))
    expect(v.status).toBe('rejected')
    expect(v.problems.length).toBeGreaterThan(0)
    expect(validate(doc('de', 'scenario.draft', {}), ctx('de')).problems[0].code).toBe('bad_payload')
  })
  it('processInbox grava texto e rascunho com o id do pedido', () => {
    const msgs: string[] = [], texts: any[] = [], missions: any[] = []
    const deps = { ctx: (c: string): Ctx => ({ lang: c, level: 'B1', now: NOW, cards: [] }), addCards: () => [], saveReviewed: () => {}, saveParams: () => {}, saveText: (id: string, x: any) => texts.push(id), saveScenario: (id: string) => missions.push(id), write: () => {}, notify: (m: string) => msgs.push(m) }
    const out = processInbox('de', [doc('de', 'text.add', { title: 'T', text: 'Ein Text.' }, { id: 't1' }), doc('de', 'scenario.draft', { mission: consulta }, { id: 'm1' })], deps)
    expect(out.map(d => d.status)).toEqual(['applied', 'applied'])
    expect([texts, missions]).toEqual([['t1'], ['m1']])
  })
})

describe('summary: vencidos e revisão', () => {
  it('lista vencidos sem os que esperam revisão e conta needsReview', () => {
    const cards = [card('a', 'eins', { state: 'review', due: NOW - H }), card('b', 'zwei', { state: 'review', due: NOW - 2 * H, needsReview: true }), card('c', 'drei', { needsReview: true, domain: 'agente' })]
    const s = buildSummary({ lang: 'de', level: 'B1', now: NOW, cards, due: 1, newLeft: 0, gaps: {}, gapEx: [], lexSize: 0, days: [] })
    expect(s.dueList.map(c => c.id)).toEqual(['a'])
    expect(s.needsReview).toBe(2)
    expect(s.domains).toEqual([{ k: 'outro', n: 2 }, { k: 'agente', n: 1 }])
  })
})

describe('revisão conversada no log do W01', () => {
  it('gera eventos review válidos, com id estável por rid', async () => {
    const { reviewTrail, agentEventId } = await import('./agentInbox')
    const { reviewEvent, makeEvent, validateEvent } = await import('./events')
    const base = [card('c1', 'die Waage', { state: 'review', S: 5, D: 5, last: NOW - 6 * 864e5, due: NOW - 864e5, reps: 3 })]
    const trail = reviewTrail(base, [{ rid: 'r 2', card: 'c1', grade: 3, at: NOW - H }, { rid: 'r1', card: 'c1', grade: 1, at: NOW - 2 * H }])
    expect(trail.map(x => x.r.rid)).toEqual(['r1', 'r 2'])
    expect(trail[1].before).toEqual(trail[0].after)
    const evs = trail.map(({ r, before, after }) => makeEvent(reviewEvent(before, after, r.grade, r.at, 0.9, { id: agentEventId(r.rid), src: 'agente' }), 'de', NOW))
    evs.forEach(e => expect(validateEvent(e, 'de')).toEqual([]))
    expect(evs.map(e => e.id)).toEqual(['ea:r1', 'ea:r 2'])
    expect(evs[0]).toMatchObject({ kind: 'review', src: 'agente', grade: 1, result: 'fail', t: NOW - 2 * H })
  })
})
