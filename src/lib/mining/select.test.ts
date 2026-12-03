import { describe, it, expect } from 'vitest'
import { bandBonus, selectSentences, mediaFreq, minedToday, errorWords, difficulty } from './select'
import { preteach } from './preteach'
import { around, buildCtx, clipWindow, ctxLine } from './context'
import type { Card } from '../fsrs'

const card = (word: string, extra: Partial<Card> = {}): Card => ({ id: 'c' + word, word, lemma: word, front: '', created: 0, state: 'review', ...extra })
const lexy = (known: string[], learning: string[] = []) => ({ lex: new Set(known), cards: learning.map(w => card(w)) })

describe('selectSentences (de)', () => {
  const known = 'der die das ist ein eine und ich du wir heute morgen arzt patient hat haben nicht mit dem den zu im in sehr gut'.split(' ')
  const d = lexy(known, ['krankenhaus'])
  const sents = [
    'Der Patient hat heute Fieber.',                     // 1 nova: fieber (aparece 4×)
    'Ich habe Fieber und Husten.',                       // 2 novas: habe? (habe não é haben) -> habe, husten
    'Der Arzt ist im Krankenhaus mit Fieber.',           // 1 nova: fieber + reforço de 1 em aprendizado
    'Wir haben heute eine Visite.',                      // 1 nova: visite (1×)
    'Das ist gut.',                                      // 0 novas
    'Fieber!',                                           // curta demais
    'Morgen Pneumothorax Thoraxdrainage Bronchoskopie.', // 3 novas: sai
  ]
  it('prefere i+1, ranqueia pelo valor e mantém uma frase por palavra', () => {
    const out = selectSentences(d, sents, 'de')
    expect(out.map(c => c.i)).not.toContain(4)
    expect(out.map(c => c.i)).not.toContain(5)
    expect(out.map(c => c.i)).not.toContain(6)
    // fieber aparece em 0 e 2; só uma delas fica, e a do reforço (2) ganha
    const withFieber = out.filter(c => c.targets.map(x => x.toLowerCase()).includes('fieber'))
    expect(withFieber).toHaveLength(1)
    expect(withFieber[0].i).toBe(2)
    expect(withFieber[0].why.join(' ')).toMatch(/aparece 4×/)
    // i+1 antes de i+2
    const firstTwo = out.findIndex(c => c.targets.length === 2)
    const lastOne = out.map(c => c.targets.length).lastIndexOf(1)
    expect(firstTwo === -1 || firstTwo > lastOne).toBe(true)
  })
  it('respeita limite diário', () => {
    expect(selectSentences(d, sents, 'de', { cap: 10, minedToday: 9 })).toHaveLength(1)
    expect(selectSentences(d, sents, 'de', { cap: 10, minedToday: 12 })).toHaveLength(0)
  })
  it('pula frases já mineradas e palavras marcadas como skip', () => {
    const out = selectSentences(d, sents, 'de', { mined: [2], ratings: { visite: { skip: true } } })
    expect(out.map(c => c.i)).not.toContain(2)
    expect(out.map(c => c.i)).not.toContain(3)
    expect(out.map(c => c.i)).toContain(0)
  })
  it('relevância, frequência e erros sobem a nota', () => {
    const base = selectSentences(d, sents, 'de', { allowTwo: false })
    const boosted = selectSentences(d, sents, 'de', { allowTwo: false, ratings: { visite: { f: 5, rel: 2 } }, errs: new Set(['visite']) })
    const sb = base.find(c => c.i === 3)!.score, sv = boosted.find(c => c.i === 3)!
    expect(sv.score).toBeGreaterThan(sb)
    expect(sv.why).toEqual(expect.arrayContaining(['frequente no idioma', 'do seu tema', 'ligada a um erro seu']))
    expect(boosted[0].i).toBe(3)
  })
  it('allowTwo=false tira frases com 2 novas', () => {
    expect(selectSentences(d, sents, 'de', { allowTwo: false }).every(c => c.targets.length === 1)).toBe(true)
  })
})

describe('selectSentences em escritas sem espaço e RTL', () => {
  it('ja: Intl.Segmenter separa palavras', () => {
    const sents = ['今日は病院に行きます。', '医者は今日休みです。', '病院の医者は優しいです。']
    const freq = mediaFreq(lexy([]), sents, 'ja').n
    expect(freq.get('病院')).toBe(2)
    const d = lexy(['今日', 'は', 'に', '行き', 'ます', 'です', 'の', '休み', '優しい', '医者'])
    const out = selectSentences(d, sents, 'ja')
    expect(out.length).toBeGreaterThan(0)
    expect(out[0].targets).toContain('病院')
  })
  it('ar: palavras árabes contam e viram alvo', () => {
    const sents = ['ذهب الطبيب إلى المستشفى اليوم', 'المستشفى كبير جدا اليوم', 'الطبيب في البيت اليوم']
    const d = lexy(['ذهب', 'الطبيب', 'إلى', 'اليوم', 'كبير', 'جدا', 'في', 'البيت'])
    const out = selectSentences(d, sents, 'ar')
    expect(out).toHaveLength(1)
    expect(out[0].targets).toEqual(['المستشفى'])
    expect(out[0].why.join(' ')).toMatch(/2×/)
  })
})

describe('auxiliares', () => {
  it('minedToday conta só estudio de hoje', () => {
    const now = new Date(2026, 11, 3, 15).getTime(), y = now - 864e5
    const cs = [card('a', { domain: 'estudio', created: now - 1000 }), card('b', { domain: 'estudio', created: y }), card('c', { domain: 'prova', created: now })]
    expect(minedToday(cs, now)).toBe(1)
  })
  it('errorWords pega o que o recast corrigiu', () => {
    const w = errorWords([{ orig: 'Ich habe gegangen', fix: 'Ich bin gegangen' }], 'de')
    expect([...w]).toEqual(['bin'])
  })
  it('difficulty fica entre 1 e 5', () => {
    expect(difficulty(1, 8, 0)).toBe(1)
    expect(difficulty(2, 30, 3)).toBeLessThanOrEqual(5)
    expect(difficulty(2, 8, 0)).toBeGreaterThan(1)
  })
})

describe('preteach', () => {
  const sents = ['Die Visite beginnt.', 'Nach der Visite kommt der Befund.', 'Der Befund ist gut.', 'Die Visite war lang.', 'Ein Wort einmal: Zebra.']
  const d = lexy('die der ist gut nach kommt war ein wort einmal beginnt lang'.split(' '))
  it('escolhe as palavras que mais sobem a cobertura e para no alvo', () => {
    const p = preteach(d, sents, 'de', { min: 1, target: 0.95 })
    expect(p.words.map(x => x.k)).toEqual(['visite', 'befund'])
    expect(p.covAfter).toBeGreaterThan(p.covNow)
    expect(p.words.find(x => x.k === 'zebra')).toBeUndefined()
  })
  it('respeita max e aceita palavra única muito frequente', () => {
    const p = preteach(d, sents, 'de', { max: 1 })
    expect(p.words).toHaveLength(1)
    const q = preteach(d, sents, 'de', { ratings: { zebra: { f: 5 } } })
    expect(q.words.map(x => x.k)).toContain('zebra')
  })
  it('ja funciona', () => {
    const p = preteach(lexy(['は', 'です', 'に', '行き', 'ます']), ['病院に行きます。', '病院は大きいです。'], 'ja')
    expect(p.words[0].k).toBe('病院')
  })
})

describe('context', () => {
  const cues = [{ a: 0, b: 2, t: 'A.' }, { a: 3, b: 5, t: 'B.' }, { a: 30, b: 32, t: 'C.' }]
  it('vizinhas dentro de 10 s', () => {
    expect(around(cues, 1)).toEqual({ prev: 'A.', next: undefined })
    expect(around([{ a: -1, b: -1, t: 'x' }, { a: -1, b: -1, t: 'y' }], 0)).toEqual({ prev: undefined, next: 'y' })
  })
  it('buildCtx sem campos indefinidos e com tempo', () => {
    const c = buildCtx(cues, 0, { src: 'Podcast 1', diff: 2 })
    expect(c).toEqual({ src: 'Podcast 1', diff: 2, next: 'B.', a: 0, b: 2 })
    expect(JSON.stringify(c)).not.toMatch(/undefined|null/)
    expect(ctxLine({ src: 'Ep', a: 754 })).toBe('Ep · 12:34')
  })
  it('clipWindow com folga e teto', () => {
    expect(clipWindow(10, 12)).toEqual({ s: 9.85, e: 12.5 })
    expect(clipWindow(0, 40).e).toBe(15)
  })
})

describe('refino do ciclo 1', () => {
  it('nomes próprios fora do início da frase não viram alvo (exceto em alemão)', () => {
    const d = lexy(['the', 'doctor', 'talked', 'to', 'about', 'today', 'and'])
    const out = selectSentences(d, ['The doctor talked to Maria about sepsis today.'], 'en')
    expect(out[0].targets).toEqual(['sepsis'])
    const de = selectSentences(lexy(['der', 'arzt', 'hat', 'heute', 'gesprochen', 'mit']), ['Der Arzt hat heute mit Sepsis gesprochen.'], 'de')
    expect(de[0].targets).toEqual(['Sepsis'])
  })
  it('frase com 2 novas minera a de maior valor e não bloqueia a outra', () => {
    const d = lexy(['wir', 'haben', 'eine', 'heute', 'und', 'die', 'ist', 'gut', 'war', 'lang'])
    const sents = ['Wir haben heute eine Visite und Befund.', 'Die Visite ist gut.', 'Die Visite war lang.', 'Befund ist gut heute.']
    const out = selectSentences(d, sents, 'de', { allowTwo: true })
    const two = out.find(c => c.i === 0)
    expect(out.map(c => c.target.toLowerCase()).sort()).toEqual(['befund', 'visite'])
    expect(two).toBeUndefined()
  })
})

describe('adendo do Meta: texto de 2000 palavras', () => {
  // 120 palavras conhecidas; 20 frases com exatamente 1 nova, 20 com 2 e 20 com 3+; o resto só conhecidas
  const known = Array.from({ length: 120 }, (_, k) => 'w' + 'abcdefghijklmnopqrstuvwxyz'[k % 26] + 'k'.repeat(1 + Math.floor(k / 26)))
  const kw = (k: number) => known[k % known.length]
  const sent = (k: number, extra: string[]) => {
    const ws = Array.from({ length: 8 - extra.length }, (_, j) => kw(k * 7 + j))
    ws.splice(3, 0, ...extra)
    return ws.join(' ') + '.'
  }
  const sents: string[] = []
  let k = 0
  for (let n = 0; n < 20; n++) sents.push(sent(k++, ['einsneu' + 'xyzq'[n % 4] + 'z'.repeat(n)]))
  for (let n = 0; n < 20; n++) sents.push(sent(k++, ['zweia' + 'z'.repeat(n), 'zweib' + 'z'.repeat(n)]))
  for (let n = 0; n < 20; n++) sents.push(sent(k++, ['dreia' + 'z'.repeat(n), 'dreib' + 'z'.repeat(n), 'dreic' + 'z'.repeat(n)]))
  while (sents.join(' ').split(/\s+/).length < 2000) sents.push(sent(k++, []))
  const d = lexy(known)
  it('o corpus tem pelo menos 2000 palavras', () => expect(sents.join(' ').split(/\s+/).length).toBeGreaterThanOrEqual(2000))
  it('limite de 20 → 20 frases i+1 com 1 palavra nova cada e 0 com 3+', () => {
    const out = selectSentences(d, sents, 'de', { cap: 20 })
    expect(out).toHaveLength(20)
    expect(out.every(c => c.targets.length === 1)).toBe(true)
    const all = selectSentences(d, sents, 'de')
    expect(all.some(c => c.targets.length >= 3)).toBe(false)
  })
})

describe('refino do ciclo 2 (subs2srs)', () => {
  const d = lexy(['wir', 'sind', 'hier', 'und', 'heute', 'alle'])
  it('linha repetida conta uma vez só', () => {
    const out = selectSentences(d, ['Wir sind heute alle hier, Freunde.', 'Wir sind heute alle hier, Freunde.'], 'de')
    expect(out).toHaveLength(1)
    expect(out[0].i).toBe(0)
  })
  it('fala curta ou longa demais sai', () => {
    const s = ['Wir sind heute alle hier, Freunde.', 'Heute sind wir alle hier, Leute.', 'Hier sind wir heute alle, Kollegen.']
    const out = selectSentences(d, s, 'de', { times: [{ a: 0, b: 0.3 }, { a: 1, b: 30 }, { a: 40, b: 43 }] })
    expect(out.map(c => c.i)).toEqual([2])
  })
})

describe('revisão do Codex no #25', () => {
  it('i+1 vem antes de i+2 mesmo quando o i+2 se repete muito', () => {
    const d = lexy(['we', 'see', 'the', 'today', 'and'])
    const sents = ['we see the zebra today', ...Array.from({ length: 20 }, (_, k) => 'we see the cat and dog today' + ' '.repeat(k))]
    const out = selectSentences(d, sents, 'en', { cap: 1 })
    expect(out).toHaveLength(1)
    expect(out[0].targets).toEqual(['zebra'])
  })
})

describe('W04 + W10: frequência do pacote escolhe o alvo', () => {
  it('bandBonus favorece o top 1.000 e pune o raro', () => {
    expect(bandBonus(1)).toBeGreaterThan(bandBonus(5))
    expect(bandBonus(20)).toBeLessThan(0)
    expect(bandBonus(null)).toBe(0)
  })
  it('sem nota do LLM, a frase cuja nova está no top 1.000 vem antes e ganha o porquê', () => {
    const d = lexy(['ich', 'habe', 'heute', 'den', 'gesehen', 'eine', 'gekauft'])
    const sents = ['ich habe heute den Rhinozeros gesehen', 'ich habe heute eine Zeitung gekauft']
    const band = (w: string) => (w.toLowerCase() === 'zeitung' ? 1 : w.toLowerCase() === 'rhinozeros' ? 30 : null)
    const out = selectSentences(d, sents, 'de', { band })
    expect(out[0].target).toBe('Zeitung')
    expect(out[0].why).toContain('top 1.000 do idioma')
    const sem = selectSentences(d, sents, 'de')
    expect(sem[0].target).toBe('Rhinozeros') // empate: ordem do texto
  })
  it('a nota do LLM continua mandando quando existe', () => {
    const d = lexy(['ich', 'habe', 'heute', 'den', 'gesehen', 'eine', 'gekauft'])
    const sents = ['ich habe heute den Rhinozeros gesehen', 'ich habe heute eine Zeitung gekauft']
    const band = (w: string) => (w.toLowerCase() === 'zeitung' ? 1 : 30)
    const out = selectSentences(d, sents, 'de', { band, ratings: { rhinozeros: { f: 5, rel: 2 }, zeitung: { f: 2 } } })
    expect(out[0].target).toBe('Rhinozeros')
  })
})
