import { describe, it, expect } from 'vitest'
import { textFeatures, mattr } from './features'
import { estimateText, cefrNum, cefrName, fitFor, blend, calibFor } from './estimate'
import { kanjiLevel } from './kanji'

// Textos curtos escritos para o teste (não vêm das bases rotuladas).
const DE_EASY = 'Ich heiße Anna. Ich wohne in Berlin. Ich habe einen Hund. Der Hund ist klein. Wir gehen jeden Tag in den Park.'
const DE_HARD = 'Obwohl die Bundesregierung die Digitalisierung des Gesundheitswesens seit Jahren als vorrangiges Ziel bezeichnet, bleibt die flächendeckende Einführung der elektronischen Patientenakte, die eigentlich Doppeluntersuchungen vermeiden und die sektorenübergreifende Versorgung verbessern sollte, hinter den ursprünglichen Erwartungen zurück, weil zahlreiche Praxen technische Schwierigkeiten melden.'
const JA_EASY = '私は学生です。毎日学校に行きます。友だちと昼ご飯を食べます。'
const JA_HARD = '政府は医療制度の抜本的な改革を検討しているが、財源の確保や地域間の格差是正といった課題が山積しており、実現には相当の時間を要すると見込まれる。'
const AR_EASY = 'اسمي سارة. أنا طالبة. أسكن في القاهرة. أحب القهوة.'
const AR_HARD = 'وعلى الرغم من أن الحكومة أعلنت عن خطة شاملة لإصلاح المنظومة الصحية، فإن التحديات المتعلقة بالتمويل والتوزيع الجغرافي للكوادر الطبية، إضافة إلى ضعف البنية التحتية الرقمية، لا تزال تعيق تحقيق الأهداف المعلنة.'

describe('traços', () => {
  it('MATTR: repetição baixa a diversidade', () => {
    expect(mattr(['a', 'b', 'c', 'd'])).toBe(1)
    expect(mattr(Array(60).fill('x'))).toBeCloseTo(1 / 25)
  })
  it('alemão: frase e palavras', () => {
    const f = textFeatures(DE_EASY, 'de')
    expect(f.sents).toBe(5); expect(f.tokens).toBe(22); expect(f.msl).toBeCloseTo(4.4)
  })
  it('japonês sem espaços: segmenta palavras e mede kanji', () => {
    const f = textFeatures(JA_EASY, 'ja', { script: 'kana' })
    expect(f.sents).toBe(3); expect(f.tokens).toBeGreaterThan(10)
    expect(f.kanjiR).toBeGreaterThan(0.2); expect(f.kanjiLvl).toBeLessThan(2.5)
    const h = textFeatures(JA_HARD, 'ja', { script: 'kana' })
    expect(h.kanjiLvl!).toBeGreaterThan(f.kanjiLvl!); expect(h.kanjiHard!).toBeGreaterThan(f.kanjiHard!)
  })
  it('árabe (RTL): frases com ponto latino e vírgula árabe', () => {
    const f = textFeatures(AR_HARD, 'ar', { script: 'arabic' })
    expect(f.sents).toBe(1); expect(f.commas).toBeGreaterThanOrEqual(2); expect(f.tokens).toBeGreaterThan(25)
  })
  it('lista de frequência opcional', () => {
    const f = textFeatures('der Hund und die Katze', 'de', { rank: w => ({ der: 1, und: 2, die: 3, hund: 900, katze: 5000 } as any)[w] })
    expect(f.rare).toBeCloseTo(1 / 5)
    expect(textFeatures('der Hund xyz', 'de', { rank: w => ({ der: 1, hund: 900 } as any)[w] }).rare).toBeCloseTo(1 / 3)   // fora da lista conta como rara
  })
  it('níveis de kanji', () => { expect(kanjiLevel('日')).toBe(1); expect(kanjiLevel('氏')).toBe(5); expect(kanjiLevel('A')).toBe(6) })
})

describe('estimador', () => {
  it.each([['de', 'latin', DE_EASY, DE_HARD], ['ja', 'kana', JA_EASY, JA_HARD], ['ar', 'arabic', AR_EASY, AR_HARD]])('%s: texto simples abaixo do complexo', (lang, script, easy, hard) => {
    const a = estimateText(easy, lang, { script }), b = estimateText(hard, lang, { script })
    expect(a.kind).toBe('proprio'); expect(b.x).toBeGreaterThan(a.x + 1)
    expect(b.reasons.length).toBeGreaterThan(0); expect(b.reasons[0].dir).toBe(1)
    expect(a.band![0] <= a.cefr! && a.cefr! <= a.band![1]).toBe(true)
  })
  it('idioma alfabético sem dados usa a calibração emprestada; sem escrita compatível, nenhuma', () => {
    expect(calibFor('sv', 'latin')!.kind).toBe('emprestado')
    expect(estimateText('Jag heter Anna och jag bor i Stockholm.', 'sv', { script: 'latin' }).kind).toBe('emprestado')
    const th = estimateText('ฉันชื่อแอนนา ฉันอยู่ที่กรุงเทพ', 'th', { script: 'thai' })
    expect(th.kind).toBe('nenhum'); expect(Number.isNaN(th.x)).toBe(true)
  })
  it('texto curto demais não recebe nível', () => { expect(estimateText('Hallo!', 'de').cefr).toBeNull() })
  it('conversões', () => {
    expect(cefrNum('B2.1')).toBe(4); expect(cefrNum('A0')).toBe(0.5); expect(cefrNum('B1+')).toBe(3.5); expect(cefrName(3.6)).toBe('B2'); expect(cefrName(9)).toBe('C2')
  })
  it('mistura com o Claude pesa mais onde o modelo local é fraco', () => {
    const de = estimateText(DE_HARD, 'de'), ja = estimateText(JA_HARD, 'ja', { script: 'kana' })
    expect(blend(de, 2)).toBeCloseTo(0.7 * 2 + 0.3 * de.x)   // alemão: MAE de teste alto
    expect(blend(ja, 2)).toBeCloseTo(0.5 * 2 + 0.5 * ja.x)   // japonês: MAE 0,5
    expect(blend(de, null)).toBe(de.x)
  })
})

describe('adequação ao aluno (nível e vocabulário separados)', () => {
  it('nível alto demais', () => expect(fitFor(5, 'A2', 0.99, 1000).t).toBe('Acima do seu nível'))
  it('forma ok, vocabulário não', () => expect(fitFor(3, 'B1', 0.9, 1000).t).toBe('Vocabulário ainda não dá'))
  it('i+1', () => expect(fitFor(3.4, 'B1', 0.985, 1000).tone).toBe('ok'))
  it('mapa pequeno não decide pela cobertura', () => expect(fitFor(3, 'B1', 0.5, 50).tone).toBe('ok'))
  it('fácil demais', () => expect(fitFor(1, 'B2.1', 1, 1000).t).toBe('Fácil demais'))
})

describe('motivos', () => {
  it('não se contradizem (um motivo por grupo de traços)', () => {
    for (const [t, l, s] of [[DE_HARD, 'de', 'latin'], [JA_HARD, 'ja', 'kana'], [AR_HARD, 'ar', 'arabic'], [DE_EASY, 'de', 'latin']]) {
      const r = estimateText(t, l, { script: s }).reasons.map(x => x.t.split(' ')[0] + x.t.split(' ')[1])
      expect(new Set(r).size).toBe(r.length)
      expect(r.filter(x => x.startsWith('palavras')).length).toBeLessThanOrEqual(1)
    }
  })
})

describe('alemão com o traço de frequência (P3)', () => {
  it('usa `rare` quando há lista e fica neutro sem ela', () => {
    expect(calibFor('de', 'latin')!.c.feats).toContain('rare')
    const easyRank = (w: string) => (['ich', 'heiße', 'wohne', 'in', 'habe', 'einen', 'hund', 'der', 'ist', 'klein', 'wir', 'gehen', 'jeden', 'tag', 'den', 'park', 'anna', 'berlin'].includes(w.toLowerCase()) ? 100 : null)
    const a = estimateText(DE_EASY, 'de', { rank: easyRank }), b = estimateText(DE_EASY, 'de')
    expect(Number.isFinite(b.x)).toBe(true)
    expect([a.cefr, b.cefr]).toEqual(['A1', 'A1'])
    expect(estimateText(DE_HARD, 'de', { rank: () => null }).x).toBeGreaterThan(a.x)
  })
  it('o Claude continua pesando 0,7 no alemão (textos da web ainda erram)', () => {
    const t = estimateText(DE_EASY, 'de')
    expect(blend(t, 6)).toBeCloseTo(0.7 * 6 + 0.3 * t.x, 5)
  })
})
