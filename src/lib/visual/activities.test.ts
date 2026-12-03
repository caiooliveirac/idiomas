import { describe, expect, it } from 'vitest'
import { SCENES } from '../../data/scenes'
import { builtinPack } from '../../data/scenes/packs'
import { checkName, instructionRounds, listenRounds, normAnswer, recallScore, whereRounds } from './activities'

const kitchen = SCENES[0]
const de = builtinPack('de', 'cozinha')!, ja = builtinPack('ja', 'cozinha')!, ar = builtinPack('ar', 'cozinha')!

describe('Nomear', () => {
  it('alemão: com ou sem artigo; artigo errado é sinalizado; uma letra é "quase"', () => {
    expect(checkName('die Tasse', de.items.cup, 'de')).toBe('certo')
    expect(checkName('Tasse', de.items.cup, 'de')).toBe('certo')
    expect(checkName('der Tasse', de.items.cup, 'de')).toBe('artigo')
    expect(checkName('Kühlschrnk', de.items.fridge, 'de')).toBe('quase')
    expect(checkName('Kuehlschrank', de.items.fridge, 'de')).toBe('errado')
    expect(checkName('Hund', de.items.cat, 'de')).toBe('errado')
  })
  it('japonês: kanji, leitura em kana ou romaji', () => {
    expect(checkName('猫', ja.items.cat, 'ja')).toBe('certo')
    expect(checkName('ねこ', ja.items.cat, 'ja')).toBe('certo')
    expect(checkName('neko', ja.items.cat, 'ja')).toBe('certo')
    expect(checkName('reizoko', ja.items.fridge, 'ja')).toBe('certo')
    expect(checkName('いぬ', ja.items.cat, 'ja')).toBe('errado')
  })
  it('árabe: aceita com ال e com sinais vocálicos', () => {
    expect(checkName('قطة', ar.items.cat, 'ar')).toBe('certo')
    expect(checkName('القطة', ar.items.cat, 'ar')).toBe('certo')
    expect(checkName('قِطَّة', ar.items.cat, 'ar')).toBe('certo')
    expect(checkName('كلب', ar.items.cat, 'ar')).toBe('errado')
    expect(normAnswer('الكُرْسِيّ', 'ar')).toBe('كرسي')
  })
})

describe('Lembrar (descrever de memória)', () => {
  it('conta objetos lembrados em de, ja e ar', () => {
    expect(recallScore('Auf dem Tisch steht eine Tasse, darunter schläft eine Katze. Es gibt auch einen Kühlschrank.', kitchen, de).hit.sort()).toEqual(['cat', 'cup', 'fridge', 'table'])
    expect(recallScore('テーブルの下に猫がいます。窓もあります。', kitchen, ja).hit.sort()).toEqual(['cat', 'table', 'window'])
    expect(recallScore('توجد قطة تحت الطاولة وكرسي.', kitchen, ar).hit.sort()).toEqual(['cat', 'chair', 'table'])
  })
  it('não conta palavra dentro de outra (alemão)', () => {
    const living = SCENES[1], p = builtinPack('de', 'sala')!
    expect(recallScore('Die Fuhre kam.', living, p).hit).not.toContain('clock')
  })
})

describe('rodadas', () => {
  it('determinísticas pela semente e cobrem todos os objetos', () => {
    const a = listenRounds(kitchen, de, 7), b = listenRounds(kitchen, de, 7)
    expect(a).toEqual(b)
    expect(new Set(a.map(r => (r as any).a)).size).toBe(kitchen.objects.length)
  })
  it('instruções juntam ins, ações e relações; respostas existem na cena', () => {
    const keys = new Set(kitchen.objects.map(o => o.k))
    const rs = instructionRounds(kitchen, ar, 1)
    expect(rs.length).toBe(ar.ins.length + ar.act.length + ar.rel.length)
    for (const r of rs) expect(keys.has((r as any).a)).toBe(true)
  })
  it('"onde está" tem a frase certa entre as opções', () => {
    for (const s of SCENES) {
      const p = builtinPack('ja', s.id)!
      for (const r of whereRounds(s, p, 3)) {
        if (r.kind !== 'where') continue
        const i = s.relations.findIndex(x => x.a === r.a && x.b === r.b)
        expect(r.options[r.correct]).toBe(p.rel[i])
        expect(new Set(r.options).size).toBe(r.options.length)
      }
    }
  })
})
