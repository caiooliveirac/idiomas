import { describe, expect, it } from 'vitest'
import { detect, core, briefs, type GapEx } from './misconceptions'
import { build } from './index'
import { DAY } from './bkt'

const T = '2026-12-03'
const g = (cat: string, orig: string, fix: string, date = T): GapEx => ({ cat, orig, fix, date })

describe('core: diferença mínima', () => {
  it('alemão: palavra trocada no meio da frase', () => expect(core('Ich bin seit Berlin', 'Ich bin in Berlin')).toEqual(['seit', 'in']))
  it('japonês sem espaços: partícula', () => expect(core('私は学生です', '私が学生です')).toEqual(['は', 'が']))
  it('árabe: letra trocada volta à palavra inteira', () => expect(core('زهب', 'ذهب')).toEqual(['زهب', 'ذهب']))
})

describe('misconceptions', () => {
  it('confusão em alemão: seit/sein voltando nos dois sentidos', () => {
    const m = detect([g('Escolha de palavra', 'seit', 'sein'), g('Escolha de palavra', 'sein', 'seit', '2026-11-30')], {}, T)
    expect(m[0].kind).toBe('confusao'); expect(m[0].title).toBe('sein ↔ seit'); expect(m[0].n).toBe(2); expect(m[0].state).toBe('ativa')
  })
  it('confusão em japonês: は/が', () => {
    const m = detect([g('Preposição/Partícula', '私は行きます', '私が行きます'), g('Preposição/Partícula', '猫は好き', '猫が好き')], {}, T)
    expect(m.find(x => x.kind === 'confusao')!.title).toBe('が ↔ は')
  })
  it('confusão em árabe: ذ/ز na mesma palavra', () => {
    const m = detect([g('Ortografia/Escrita', 'زهب', 'ذهب'), g('Ortografia/Escrita', 'زهب', 'ذهب', '2026-12-01')], {}, T)
    expect(m.find(x => x.kind === 'confusao')!.n).toBe(2)
  })
  it('uma ocorrência só não é padrão', () => expect(detect([g('Escolha de palavra', 'seit', 'sein')], {}, T)).toEqual([]))
  it('supergeneralização exige 3 trechos diferentes em 14 dias', () => {
    const two = [g('Conjugação', 'er gehte', 'er ging'), g('Conjugação', 'er gehte', 'er ging', '2026-12-02')]
    expect(detect(two, {}, T).some(x => x.kind === 'supergeneralizacao')).toBe(false)
    const three = [...two, g('Conjugação', 'sie schreibte', 'sie schrieb'), g('Conjugação', 'ich denkte', 'ich dachte')]
    const s = detect(three, {}, T).find(x => x.kind === 'supergeneralizacao')!
    expect(s.cat).toBe('Conjugação'); expect(s.n14).toBe(4); expect(s.remedy).toBe('produzir')
  })
  it('erros antigos (mais de 14 dias) não contam para supergeneralização', () => {
    const old = ['a', 'b', 'c'].map(x => g('Conjugação', x + '1', x + '2', '2026-10-01'))
    expect(detect(old, {}, T).some(x => x.kind === 'supergeneralizacao')).toBe(false)
  })
  it('interferência vira misconception com remédio nas Pontes', () => {
    const m = detect([g('Interferência de outra língua', 'pero', 'ma')], { es: 3 }, T)
    const i = m.find(x => x.kind === 'interferencia')!
    expect(i.src).toBe('es'); expect(i.remedy).toBe('pontes'); expect(i.n).toBe(3)
  })
  it('estado: ativa ≤ 14 d, resolvendo ≤ 30 d, resolvida depois', () => {
    const at = (d: string) => detect([g('Escolha de palavra', 'seit', 'sein', d), g('Escolha de palavra', 'seit', 'sein', d)], {}, T)[0].state
    expect(at('2026-11-25')).toBe('ativa'); expect(at('2026-11-10')).toBe('resolvendo'); expect(at('2026-09-01')).toBe('resolvida')
  })
  it('briefs só passa as ativas ao diretor', () => {
    const m = detect([g('Escolha de palavra', 'seit', 'sein', '2026-09-01'), g('Escolha de palavra', 'seit', 'sein', '2026-09-02')], {}, T)
    expect(briefs(m)).toEqual([])
  })
  it('dependência de pista a partir do snapshot', () => {
    const evs = []
    for (const w of ['a', 'b', 'c']) for (let k = 0; k < 6; k++) {
      evs.push({ t: k * DAY, item: 'w:' + w, level: 'rec' as const, ok: true })
      evs.push({ t: k * DAY + 1, item: 'w:' + w, level: 'rcl' as const, ok: false })
    }
    const m = detect([], {}, '2026-01-07', build(evs), 6 * DAY)
    expect(m.find(x => x.kind === 'dependencia_de_pista')?.n).toBe(3)
  })
})

import { confusable, neighborPairs } from './neighbors'
describe('vizinhos confundíveis', () => {
  it('de: seit/sein/seid; bekommen/bequem não (distância 3)', () => {
    expect(confusable('seit', 'sein')).toBe(true); expect(confusable('sein', 'seid')).toBe(true)
    expect(confusable('bekommen', 'bequem')).toBe(false); expect(confusable('Haus', 'Maus')).toBe(true)
    expect(confusable('in', 'an')).toBe(false)               // curto demais: ruído
  })
  it('ja: um caractere diferente, mesmo tamanho', () => { expect(confusable('学生', '先生')).toBe(true); expect(confusable('学生', '学校生')).toBe(false) })
  it('ar: harakat não contam, letra trocada conta', () => { expect(confusable('ذَهَبَ', 'ذهب')).toBe(false); expect(confusable('ذهب', 'زهب')).toBe(true) })
  it('pares e evidência de lapso', () => {
    const p = neighborPairs([{ lemma: 'seit', lapses: 1 }, { lemma: 'sein', lapses: 2 }, { lemma: 'Tisch' }])
    expect(p).toEqual([{ a: 'seit', b: 'sein', both: true }])
  })
  it('vira misconception só com lapso nos dois', () => {
    const m = detect([], {}, T, undefined, 0, [{ lemma: 'Haus', lapses: 1, last: Date.parse(T) }, { lemma: 'Maus', lapses: 1, last: Date.parse(T) }, { lemma: 'Hund', lapses: 0 }, { lemma: 'Mund', lapses: 3 }])
    expect(m.filter(x => x.kind === 'vizinhos').map(x => x.title)).toEqual(['Vizinhos: Haus ~ Maus'])
  })
})

describe('vizinhos: recência pela falha (revisão do Codex)', () => {
  it('sem data de falha conhecida, o par não fica ativo', () => {
    const m = detect([], {}, T, undefined, 0, [{ lemma: 'Haus', lapses: 1 }, { lemma: 'Maus', lapses: 1 }])
    expect(m.find(x => x.kind === 'vizinhos')!.state).toBe('resolvendo')
  })
})
