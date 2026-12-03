import { describe, it, expect } from 'vitest'
import { wordStatus, setStatus, clearStatus, link, markRestKnown, fromDocs, toDocs, encodeEntry, decodeEntry, cardStatus, lemmaKey, counts, DOC_BUDGET, type LexData } from './index'
import { profile, statusOf, oneT, tBands, tBandsLine } from '../words'
import { tokenize, norm } from '../text'
import type { Card } from '../fsrs'

const card = (word: string, lemma: string, x: Partial<Card> = {}): Card => ({ id: 'c' + word, word, lemma, front: '', created: 1, state: 'new', ...x })

// Implementação anterior (main até a3930f2), copiada para provar que a cobertura não muda sem dados novos.
function oldStatus(d: { lex: Set<string>; cards: Card[] }, w: string) {
  const k = norm(w)
  if (!k || /^\d+$/.test(k)) return 'known'
  const set = new Set<string>()
  d.cards.forEach(x => { if (x.word) set.add(norm(x.word)); String(x.lemma || '').split(/[\s,;/()]+/).map(norm).filter(w => w.length > 2).forEach(w => set.add(w)) })
  if (set.has(k)) return 'learning'
  return d.lex.has(k) ? 'known' : 'new'
}
function oldCov(d: { lex: Set<string>; cards: Card[] }, text: string, lang: string) {
  let k = 0, l = 0, f = 0
  for (const t of tokenize(text, lang)) { if (!t.word) continue; const s = oldStatus(d, t.t); if (s === 'known') k++; else if (s === 'learning') l++; else f++ }
  const tot = k + l + f
  return { tot, k, l, f, cov: tot ? (k + l) / tot : 1 }
}

const TEXTS: Record<string, { text: string; known: string[]; cards: Card[] }> = {
  de: { text: 'Der Patient ging gestern ins Krankenhaus. Er hatte seit drei Tagen Atemnot und 4 kg mehr Gewicht.', known: ['der', 'patient', 'gestern', 'ins', 'krankenhaus', 'er', 'hatte', 'seit', 'drei', 'tagen', 'und', 'mehr'], cards: [card('atemnot', 'die Atemnot')] },
  ja: { text: '患者は昨日病院に行きました。三日前から息切れがありました。', known: [], cards: [card('息切れ', '息切れ')] },
  ar: { text: 'ذهب المريض إلى المستشفى أمس. كان يعاني من ضيق التنفس منذ ثلاثة أيام.', known: ['ذهب', 'إلى', 'أمس', 'كان', 'من', 'منذ'], cards: [card('المستشفى', 'مستشفى')] },
}
// Japonês: as formas conhecidas saem do próprio segmentador (o que o app vê de verdade).
TEXTS.ja.known = tokenize(TEXTS.ja.text, 'ja').filter(t => t.word).map(t => norm(t.t)).filter((_, i) => i % 2 === 0)

describe('migração do léxico antigo', () => {
  for (const [lang, t] of Object.entries(TEXTS)) {
    it(`${lang}: cobertura idêntica à versão anterior sem dados novos`, () => {
      const { lex, lx } = fromDocs({ known: t.known }, null)
      const d: LexData = { lex, lx, cards: t.cards }
      const a = oldCov({ lex: new Set(t.known), cards: t.cards }, t.text, lang), b = profile(d, t.text, lang)
      expect(b.total).toBe(a.tot); expect(b.known).toBe(a.k); expect(b.learning).toBe(a.l); expect(b.fresh).toBe(a.f); expect(b.cov).toBeCloseTo(a.cov, 10)
      tokenize(t.text, lang).filter(x => x.word).forEach(x => expect(statusOf(d, x.t)).toBe(oldStatus({ lex: new Set(t.known), cards: t.cards }, x.t)))
    })
  }
  it('única diferença intencional: artigo do lema de um card não vira "aprendendo"', () => {
    const d: LexData = { lex: new Set(), cards: [card('atemnot', 'die Atemnot')], lx: {} }
    expect(oldStatus(d, 'die')).toBe('learning')
    expect(wordStatus(d, 'die')).toBe(0)
    expect(wordStatus(d, 'Atemnot')).toBe(1)
  })
  it('documento antigo sem lexstate não perde nenhuma forma', () => {
    const known = Array.from({ length: 5000 }, (_, i) => 'wort' + i)
    const { lex, lx } = fromDocs({ known }, undefined)
    expect(lex.size).toBe(5000); expect(Object.keys(lx)).toHaveLength(0)
    const out = toDocs({ lex, lx, cards: [] })
    expect(out.known.known).toEqual(known)
  })
  it('lixo no documento é ignorado', () => {
    const { lex, lx } = fromDocs({ known: ['a', 3, null] as any }, { e: { x: 9, y: '7|', z: '2|gehen' } })
    expect([...lex]).toEqual(['a']); expect(lx.x).toBeUndefined(); expect(lx.y).toBeUndefined(); expect(lx.z).toEqual({ s: 2, l: 'gehen' })
  })
})

describe('estados', () => {
  const base = (): LexData => ({ lex: new Set(['haus']), cards: [card('ging', 'gehen', { state: 'review', S: 20, reps: 3 })], lx: {} })
  it('ordem: manual > card > conhecida > lema > nova', () => {
    const d = base()
    expect(wordStatus(d, 'Haus')).toBe(4)
    expect(wordStatus(d, 'ging')).toBe(3)
    expect(wordStatus(d, 'gehen')).toBe(3)
    expect(wordStatus(d, 'gehst')).toBe(0)
    link(d, 'gehst', 'gehen'); expect(wordStatus(d, 'gehst')).toBe(3)
    setStatus(d, 'Haus', 5); expect(wordStatus(d, 'haus')).toBe(5); expect(d.lex.has('haus')).toBe(false)
    setStatus(d, 'ging', 4); expect(wordStatus(d, 'ging')).toBe(4); expect(d.lex.has('ging')).toBe(true)
    clearStatus(d, 'ging'); expect(wordStatus(d, 'ging')).toBe(3)
    expect(wordStatus(d, '2024')).toBe(4)
  })
  it('estado do card segue a estabilidade', () => {
    expect(cardStatus(card('a', 'a'))).toBe(1)
    expect(cardStatus(card('a', 'a', { state: 'review', S: 5 }))).toBe(2)
    expect(cardStatus(card('a', 'a', { state: 'review', S: 15 }))).toBe(3)
    expect(cardStatus(card('a', 'a', { state: 'relearning', S: 40 }))).toBe(3)
    expect(cardStatus(card('a', 'a', { state: 'review', S: 40 }))).toBe(4)
  })
  it('lema tira artigo e não liga a forma a si mesma', () => {
    expect(lemmaKey('der Hund')).toBe('hund'); expect(lemmaKey('to go')).toBe('go'); expect(lemmaKey('مستشفى')).toBe('مستشفى')
    const d = base(); expect(link(d, 'Hund', 'der Hund')).toBe(false); expect(d.lx!.hund).toBeUndefined()
  })
  it('lema conhecido aumenta a cobertura (ganho de precisão)', () => {
    const d: LexData = { lex: new Set(['er', 'gehen', 'heute']), cards: [], lx: {} }
    const before = profile(d, 'Er geht heute', 'de').cov
    link(d, 'geht', 'gehen')
    expect(profile(d, 'Er geht heute', 'de').cov).toBeGreaterThan(before)
  })
  it('histograma 0T/1T/2T/≥3T conta tipos novos, ignora frase curta e palavra em aprendizado', () => {
    const known = 'der die das ist ein eine und ich du wir heute morgen arzt patient hat haben nicht mit dem den zu im in sehr gut'.split(' ')
    const d: LexData = { lex: new Set(known), cards: [card('Krankenhaus', 'Krankenhaus')], lx: {} }
    const b = tBands(d, [
      'Der Patient hat heute Fieber.',
      'Ich habe Fieber und Husten.',
      'Der Arzt ist im Krankenhaus mit Fieber.',
      'Wir haben heute eine Visite.',
      'Das ist gut.',
      'Fieber!',
      'Fieber Fieber ist gut.',
    ], 'de')
    expect(b).toEqual({ n: 6, t0: 1, t1: 4, t2: 0, t3: 1 })
    expect(tBandsLine(b, 400)).toMatch(/4 frases têm uma palavra nova/)
    expect(tBandsLine(b, 40)).toMatch(/mapa ainda é pequeno/)
    expect(tBandsLine(tBands(d, ['Das ist gut.', 'Der Arzt ist im Krankenhaus.'], 'de'), 400)).toMatch(/fluência/)
    const ja = tBands({ lex: new Set(['今日', 'は', 'です']), cards: [], lx: {} }, ['今日は今日です。', '病院は休みです。'], 'ja')
    expect(ja.n).toBe(2)
    expect(ja.t0 + ja.t1 + ja.t2 + ja.t3).toBe(2)
    expect(ja.t3 + ja.t2 + ja.t1).toBeGreaterThan(0)
    const ar = tBands({ lex: new Set(['ذهب', 'الطبيب', 'إلى', 'اليوم']), cards: [], lx: {} }, ['ذهب الطبيب إلى المستشفى اليوم'], 'ar')
    expect(ar).toEqual({ n: 1, t0: 0, t1: 1, t2: 0, t3: 0 })
  })
  it('ignorada conta como compreendida e sai das frases 1T', () => {
    const d: LexData = { lex: new Set(['ich', 'wohne', 'in']), cards: [], lx: {} }
    expect(oneT(d, ['Ich wohne in Freiburg'], 'de')).toHaveLength(1)
    setStatus(d, 'Freiburg', 5)
    expect(oneT(d, ['Ich wohne in Freiburg'], 'de')).toHaveLength(0)
    expect(profile(d, 'Ich wohne in Freiburg', 'de').cov).toBe(1)
  })
  it('concluir leitura marca o resto como conhecido, sem mexer em aprendendo nem marcadas', () => {
    const d = base()
    const n = markRestKnown(d, ['Haus', 'ging', 'Baum', 'Weg', 'x'], new Set(['weg']))
    expect(n).toBe(1); expect(d.lex.has('baum')).toBe(true); expect(d.lex.has('weg')).toBe(false); expect(d.lex.has('ging')).toBe(false)
  })
  it('contagem por estado', () => {
    const d = base(); setStatus(d, 'Berlin', 5)
    const c = counts(d)
    expect(c[4]).toBe(1); expect(c[3]).toBeGreaterThanOrEqual(1); expect(c[5]).toBe(1)
  })
})

describe('persistência', () => {
  it('codifica e decodifica entradas, inclusive com | na glosa', () => {
    const e = { s: 2 as const, l: 'gehen', g: 'ir | andar', r: 'coloquial' }
    expect(decodeEntry(encodeEntry(e))).toEqual({ ...e, g: 'ir / andar' })
    expect(encodeEntry({ l: 'x' })).toBe('|x')
  })
  it('ida e volta preserva estados em de, ja e ar', () => {
    const d: LexData = { lex: new Set(['haus', '病院', 'أمس']), cards: [], lx: {} }
    setStatus(d, '息切れ', 2); setStatus(d, 'المريض', 1); link(d, 'ging', 'gehen', { g: 'foi' }); setStatus(d, 'Freiburg', 5)
    const x = toDocs(d), r = fromDocs(x.known, x.state), d2: LexData = { ...r, cards: [] }
    for (const w of ['haus', '病院', 'أمس', '息切れ', 'المريض', 'ging', 'freiburg']) expect(wordStatus(d2, w)).toBe(wordStatus(d, w))
    expect(d2.lx!.ging).toEqual({ l: 'gehen', g: 'foi' })
  })
  it('respeita o teto de bytes do db e corta o mais antigo', () => {
    const d: LexData = { lex: new Set(Array.from({ length: 15000 }, (_, i) => 'krankenhausaufenthalt' + i)), cards: [], lx: {} }
    const az = (i: number) => i.toString(26).replace(/./g, c => String.fromCharCode(97 + parseInt(c, 26)))
    for (let i = 0; i < 12000; i++) link(d, 'form' + az(i), 'lemmawort' + az(i), { g: 'uma glosa curta em português' })
    const x = toDocs(d)
    expect(new TextEncoder().encode(JSON.stringify(x.known)).length).toBeLessThanOrEqual(DOC_BUDGET)
    expect(new TextEncoder().encode(JSON.stringify(x.state)).length).toBeLessThanOrEqual(DOC_BUDGET)
    expect(x.known.known.at(-1)).toBe('krankenhausaufenthalt14999')
    expect(x.state.e['form' + az(11999)]).toBeDefined(); expect(x.state.e['form' + az(0)]).toBeUndefined()
  })
  it('tocar numa entrada a move para o fim (fica entre as mais recentes)', () => {
    const d: LexData = { lex: new Set(), cards: [], lx: {} }
    link(d, 'ax', 'aa'); link(d, 'bx', 'bb'); setStatus(d, 'ax', 2)
    expect(Object.keys(d.lx!)).toEqual(['bx', 'ax'])
  })
})

describe('encontros (W01 encounter)', () => {
  it('itens incluem a forma e o lema conhecido, sem números nem repetição', async () => {
    const { encounterItems, link } = await import('./index')
    const d: LexData = { lex: new Set(), cards: [], lx: {} }
    link(d, 'ging', 'gehen'); link(d, 'المستشفى', 'مستشفى')
    expect(encounterItems(d, ['Ging', 'ging', 'nach', '2024', 'المستشفى'])).toEqual(['ging', 'gehen', 'nach', 'المستشفى', 'مستشفى'])
  })
})

describe('lista do léxico', () => {
  it('filtra por faixa, busca por forma/lema/glosa e explica a origem', async () => {
    const { listRows, link, setStatus } = await import('./index')
    const d: LexData = { lex: new Set(['haus', 'gehen']), cards: [card('baum', 'der Baum')], lx: {} }
    link(d, 'ging', 'gehen', { g: 'foi' }); setStatus(d, 'Berlin', 5)
    const all = listRows(d)
    expect(all.total).toBe(5)
    expect(all.rows[0].k).toBe('berlin')
    expect(Object.fromEntries(all.rows.map(r => [r.k, r.origin]))).toEqual({ berlin: 'manual', ging: 'lema', baum: 'card', haus: 'lido', gehen: 'lido' })
    expect(listRows(d, { band: 'ignored' }).rows.map(r => r.k)).toEqual(['berlin'])
    expect(listRows(d, { band: 'learning' }).rows.map(r => r.k)).toEqual(['baum'])
    expect(listRows(d, { q: 'geh' }).rows.map(r => r.k).sort()).toEqual(['gehen', 'ging'])
    expect(listRows(d, { q: 'foi' }).rows.map(r => r.k)).toEqual(['ging'])
    expect(listRows(d, { band: 'manual' }).total).toBe(1)
    expect(listRows(d, { limit: 2 }).rows).toHaveLength(2)
  })
})

describe('card de frase inteira (revisão do Codex no #28)', () => {
  it('não marca as palavras da frase como aprendendo nem conhecidas', () => {
    const d: LexData = { lex: new Set(), cards: [card('ich liebe dich', 'Ich liebe dich.', { front: 'Ich liebe dich.', state: 'review', S: 40 })], lx: {} }
    expect(wordStatus(d, 'liebe')).toBe(0)
    const d2: LexData = { lex: new Set(), cards: [card('x', 'Ich liebe dich', { front: 'Ich liebe dich' })], lx: {} }
    expect(wordStatus(d2, 'liebe')).toBe(0)
  })
  it('lema curto de card de palavra continua ensinando', () => {
    const d: LexData = { lex: new Set(), cards: [card('freue', 'sich freuen auf', { front: 'Ich **freue** mich auf dich.' })], lx: {} }
    expect(wordStatus(d, 'freuen')).toBe(1)
  })
})
