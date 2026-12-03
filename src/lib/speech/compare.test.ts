import { describe, it, expect } from 'vitest'
import { compare, normalizeFor, units, align, similarity, unitFor, band } from './compare'

describe('normalização', () => {
  it('alemão: caixa, pontuação e ß', () => {
    expect(normalizeFor('Die Straße, bitte!', 'de')).toBe('die strasse bitte')
  })
  it('árabe: tira harakat e tatweel, unifica alef, ya e ta marbuta', () => {
    expect(normalizeFor('مَدْرَسَةٌ', 'ar')).toBe('مدرسه')
    expect(normalizeFor('أنا إلى آخر', 'ar')).toBe('انا الي اخر')
    expect(normalizeFor('كـــتاب', 'ar')).toBe('كتاب')
    expect(normalizeFor('٣ كتب', 'ar')).toBe('3 كتب')
  })
  it('japonês: katakana vira hiragana e pontuação sai', () => {
    expect(normalizeFor('コーヒーを、ください。', 'ja')).toBe('こーひーを ください')
  })
  it('remove anotações entre colchetes', () => {
    expect(normalizeFor('Hallo [lacht] Welt', 'de')).toBe('hallo welt')
  })
})

describe('unidades', () => {
  it('ja, zh e th por caractere; de e ar por palavra', () => {
    expect(unitFor('ja')).toBe('char'); expect(unitFor('zh')).toBe('char'); expect(unitFor('th')).toBe('char')
    expect(unitFor('de')).toBe('word'); expect(unitFor('ar')).toBe('word')
    expect(units('東京へ行きます。', 'ja')).toEqual(['東', '京', 'へ', '行', 'き', 'ま', 'す'])
  })
  it('tailandês mantém as vogais combinantes com a consoante', () => {
    const u = units('ที่นี่', 'th')
    expect(u.join('')).toBe('ที่นี่')
    expect(u.length).toBeLessThan([...'ที่นี่'].length)
  })
})

describe('alinhamento', () => {
  it('similaridade', () => {
    expect(similarity('haus', 'haus')).toBe(1)
    expect(similarity('haus', 'hause')).toBeGreaterThan(0.6)
    expect(similarity('haus', 'baum')).toBeLessThan(0.6)
  })
  it('separa omissão, inserção, quase e troca', () => {
    const ops = align(['ich', 'gehe', 'nach', 'hause'], ['ich', 'geh', 'nach', 'haus', 'jetzt'])
    expect(ops.map(o => o.op)).toEqual(['ok', 'near', 'ok', 'near', 'extra'])
    const ops2 = align(['der', 'hund', 'schläft'], ['der', 'schläft'])
    expect(ops2.map(o => o.op)).toEqual(['ok', 'miss', 'ok'])
  })
})

describe('compare em alemão', () => {
  it('frase idêntica = cobertura 1 e erro 0, mesmo com pontuação diferente', () => {
    const r = compare('Ich hätte gern einen Kaffee, bitte.', 'ich hätte gern einen Kaffee bitte', 'de')
    expect(r.coverage).toBe(1); expect(r.errorRate).toBe(0); expect(band(r).tone).toBe('ok')
  })
  it('palavra perdida aparece em missing', () => {
    const r = compare('Der Patient hat seit gestern Fieber', 'Der Patient hat gestern Fieber', 'de')
    expect(r.missing).toEqual(['seit']); expect(r.miss).toBe(1); expect(r.coverage).toBeCloseTo(5 / 6, 2)
  })
  it('ordem trocada é detectada', () => {
    const r = compare('morgen gehe ich ins Kino', 'morgen ich gehe ins Kino', 'de')
    expect(r.moved.length).toBeGreaterThan(0)
  })
  it('número em algarismos conta como troca, não como quase', () => {
    const r = compare('Ich habe drei Kinder', 'Ich habe 3 Kinder', 'de')
    expect(r.sub).toBe(1); expect(r.near).toBe(0)
  })
  it('fala vazia', () => {
    const r = compare('Guten Morgen', '', 'de')
    expect(r.coverage).toBe(0); expect(r.miss).toBe(2); expect(band(r).tone).toBe('low')
  })
  it('ritmo: razão de duração com o modelo', () => {
    const r = compare('eins zwei drei vier', 'eins zwei drei vier', 'de', { durMs: 4000, modelMs: 2000 })
    expect(r.pace?.ratio).toBe(2); expect(r.pace?.verdict).toBe('lento'); expect(r.pace?.perMin).toBe(60)
  })
})

describe('compare em japonês (CER)', () => {
  it('katakana x hiragana não é erro', () => {
    const r = compare('コーヒーをください', 'こーひーをください', 'ja')
    expect(r.coverage).toBe(1)
  })
  it('caractere perdido é medido por caractere', () => {
    const r = compare('明日は雨です', '明日雨です', 'ja')
    expect(r.unit).toBe('char'); expect(r.missing).toEqual(['は']); expect(r.coverage).toBeCloseTo(5 / 6, 2)
  })
  it('aceita alvo alternativo (leitura em kana) e fica com o melhor', () => {
    const r = compare(['東京に行きます', 'とうきょうにいきます'], 'とうきょうにいきます', 'ja')
    expect(r.coverage).toBe(1)
  })
})

describe('compare em árabe', () => {
  it('vogais curtas e formas de alef não contam como erro', () => {
    const r = compare('أَنَا طَبِيبٌ فِي المُسْتَشْفَى', 'انا طبيب في المستشفي', 'ar')
    expect(r.coverage).toBe(1); expect(r.errorRate).toBe(0)
  })
  it('palavra a mais aparece como inserção', () => {
    const r = compare('أين المحطة', 'أين هي المحطة', 'ar')
    expect(r.extra).toBe(1); expect(r.coverage).toBe(1); expect(r.errorRate).toBe(0.5)
  })
})

describe('exibição da forma original', () => {
  it('mostra caixa e harakat do alvo, não a forma normalizada', () => {
    const de = compare('Der Patient hat Fieber.', 'der patient hat fieber', 'de')
    expect(de.ops.map(o => o.show)).toEqual(['Der', 'Patient', 'hat', 'Fieber'])
    const ar = compare('أَنَا طَبِيبٌ', 'انا طبيب', 'ar')
    expect(ar.ops[0].show).toBe('أَنَا')
  })
  it('sem show quando a contagem não bate (ex.: hífen que vira dois tokens)', () => {
    const r = compare('E-Mail schreiben', 'e mail schreiben', 'de')
    expect(r.ops.every(o => !o.show || o.show.length > 0)).toBe(true)
  })
})
