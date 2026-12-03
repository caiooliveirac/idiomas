import { describe, expect, it } from 'vitest'
import { SCENES } from '../../data/scenes'
import { builtinPack } from '../../data/scenes/packs'
import { checkName, instructionRounds, listenRounds, normAnswer, pairStages, pairTry, recallScore, stripArticle, uniqueByWord, whereRounds } from './activities'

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

describe('fatia 3', () => {
  it('artigo fr/it: "les" e "i" não comem a palavra; elisão cola', () => {
    expect(stripArticle('les tomates', 'fr')).toBe('tomates')
    expect(stripArticle('lampe', 'fr')).toBe('lampe')
    expect(stripArticle("l'horloge", 'fr')).toBe('horloge')
    expect(stripArticle('insalata', 'it')).toBe('insalata')
    expect(stripArticle('i pomodori', 'it')).toBe('pomodori')
    expect(stripArticle("un'impiegata", 'it')).toBe('impiegata')
    expect(stripArticle('gli occhi', 'it')).toBe('occhi')
  })
  it('Lembrar aceita plural irregular e nome curto (forms)', () => {
    const s = SCENES.find(x => x.id === 'cozinha')!
    const r = recallScore('Zwei Äpfel und drei Stühle', s, builtinPack('de', 'cozinha')!)
    expect(r.hit).toEqual(expect.arrayContaining(['apple', 'chair']))
    const a = SCENES.find(x => x.id === 'aeroporto')!
    expect(recallScore('Der Pass liegt auf dem Schalter.', a, builtinPack('de', 'aeroporto')!).hit).toEqual(expect.arrayContaining(['passport', 'counter']))
    expect(recallScore('Two men and women', SCENES.find(x => x.id === 'rua')!, builtinPack('en', 'rua')!).hit).toContain('man')
    expect(recallScore('Les tomates et le pain', SCENES.find(x => x.id === 'feira')!, builtinPack('fr', 'feira')!).hit).toEqual(expect.arrayContaining(['tomatoes', 'bread']))
  })
  it('Nomear em es/fr/it: com ou sem artigo; artigo trocado vira "artigo"', () => {
    const it = builtinPack('fr', 'restaurante')!.items.bill
    expect(checkName("l'addition", it, 'fr')).toBe('certo')
    expect(checkName('addition', it, 'fr')).toBe('certo')
    expect(checkName('la carte', builtinPack('fr', 'restaurante')!.items.menu, 'fr')).toBe('certo')
    expect(checkName('le carte', builtinPack('fr', 'restaurante')!.items.menu, 'fr')).toBe('artigo')
    expect(checkName('el mesa', builtinPack('es', 'cozinha')!.items.table, 'es')).toBe('artigo')
  })
  it('Pares: etapas de até 6, sobreposição de 1–2 e fim exato (LangTrainer)', () => {
    const xs = Array.from({ length: 20 }, (_, i) => i)
    for (const seed of [1, 2, 3, 99]) {
      const st = pairStages(xs, seed)
      expect(st.every(s => s.length === 6)).toBe(true)
      expect(new Set(st.flat()).size).toBe(20)
      for (let i = 1; i < st.length; i++) {
        const overlap = st[i].filter(x => st[i - 1].includes(x)).length
        expect(overlap).toBeGreaterThanOrEqual(1)
        if (i < st.length - 1) expect(overlap).toBeLessThanOrEqual(2)
      }
    }
    expect(pairStages([1, 2, 3], 5)).toHaveLength(1)
    expect(pairStages([], 5)).toEqual([])
    expect(pairStages(xs, 7)).toEqual(pairStages(xs, 7))
  })
  it('Pares: erro conta, 2º erro mostra a resposta; acerto trava o par', () => {
    let s = { done: {}, miss: {} } as Parameters<typeof pairTry>[0]
    let r = pairTry(s, 'a', 'b'); expect(r.v).toBe('wrong'); s = r.st
    r = pairTry(s, 'a', 'c'); expect(r.v).toBe('shown'); expect(r.st.done.a).toBe('shown'); s = r.st
    r = pairTry(s, 'b', 'b'); expect(r.v).toBe('ok'); s = r.st
    expect(pairTry(s, 'c', 'b').v).toBe('wrong') // figura já casada não aceita outra palavra
    expect(uniqueByWord([{ w: 'das Fenster' }, { w: 'das fenster' }, { w: 'der Tisch' }])).toHaveLength(2)
  })
})
