import { describe, it, expect } from 'vitest'
import { judge, normalize, charDiff, alternatives, suggestGrade, graphemes } from './answer'
import { clozeParts, bricks, bricksCorrect, choices, typeAnswers, clozeAnswers, surface } from './item'
import { pickFormat, recordFx, available, provenLevel, type FxCard, type Ctx } from './rotation'
import { buildCrossword, solution, cwCells } from './crossword'
import { newRajada, nextItem, answer, progress, MAX_BOX } from './leitner'

describe('judge: alemão e latinas', () => {
  it('ignora maiúsculas, pontuação e espaços extras', () => {
    expect(judge('  der arzt! ', 'Der Arzt', 'de').verdict).toBe('ok')
  })
  it('acento faltando é quase, nunca acerto', () => {
    expect(judge('Arzte', 'Ärzte', 'de')).toMatchObject({ verdict: 'near', why: 'acento ou grafia' })
    expect(judge('corazon', 'corazón', 'es').verdict).toBe('near')
    expect(judge('ca', 'ça', 'fr').verdict).toBe('near')
  })
  it('grafias de teclado do alemão (ae, ss) são quase', () => {
    expect(judge('Aerzte', 'Ärzte', 'de').verdict).toBe('near')
    expect(judge('Strasse', 'Straße', 'de').verdict).toBe('near')
  })
  it('alternativas válidas: barra, lista e parênteses', () => {
    expect(judge('Ärztin', 'Arzt / Ärztin', 'de').verdict).toBe('ok')
    expect(judge('Termin', ['vereinbaren', 'Termin'], 'de').verdict).toBe('ok')
    expect(judge('hallo', 'hallo (informell)', 'de').verdict).toBe('ok')
    expect(alternatives('a; b | c')).toEqual(['a', 'b', 'c'])
  })
  it('artigo faltando ou trocado é quase', () => {
    expect(judge('Arzt', 'der Arzt', 'de')).toMatchObject({ verdict: 'near', why: 'faltou o artigo' })
    expect(judge('die Arzt', 'der Arzt', 'de')).toMatchObject({ verdict: 'near', why: 'artigo trocado' })
  })
  it('um erro de digitação em palavra longa é quase; em palavra curta é erro', () => {
    expect(judge('Krankenhuas', 'Krankenhaus', 'de').why).toBe('erro de digitação')
    expect(judge('Hand', 'Hund', 'de').verdict).toBe('wrong')
  })
  it('terminação a mais ou a menos é flexão, não digitação', () => {
    expect(judge('Termine', 'Termin', 'de')).toMatchObject({ verdict: 'wrong', why: 'confira a terminação' })
    expect(judge('Krankenhau', 'Krankenhaus', 'de').verdict).toBe('wrong')
  })
  it('vazio ou só pontuação nunca é acerto', () => {
    expect(judge('', 'Arzt', 'de').verdict).toBe('wrong')
    expect(judge('?!', 'Arzt', 'de').verdict).toBe('wrong')
    expect(judge('x', '', 'de').verdict).toBe('wrong')
  })
  it('hífen deixa o espaço por conta de quem escreve', () => {
    expect(judge('e mail', 'E-Mail', 'de').verdict).toBe('ok')
    expect(judge('email', 'E-Mail', 'de').verdict).toBe('ok')
  })
})

describe('judge: escritas não latinas', () => {
  it('japonês: espaços não contam, largura dobrada', () => {
    expect(judge('病院 に 行きます', '病院に行きます', 'ja').verdict).toBe('ok')
    expect(judge('ＡＩ', 'AI', 'ja').verdict).toBe('ok')
  })
  it('japonês: dakuten faltando é quase', () => {
    expect(judge('かき', 'かぎ', 'ja').verdict).toBe('near')
  })
  it('árabe: harakat são opcionais, variantes de alef são quase', () => {
    expect(judge('مستشفى', 'مُسْتَشْفَى', 'ar').verdict).toBe('ok')
    expect(judge('طبيب', 'طَبِيب', 'ar').verdict).toBe('ok')
    expect(judge('اب', 'أب', 'ar').verdict).toBe('near')
  })
  it('hebraico: niqqud opcional', () => {
    expect(judge('שלום', 'שָׁלוֹם', 'he').verdict).toBe('ok')
  })
  it('russo e grego: minúsculas e acento grego', () => {
    expect(judge('ВРАЧ', 'врач', 'ru').verdict).toBe('ok')
    expect(judge('γιατρος', 'γιατρός', 'el').verdict).toBe('near')
  })
  it('tailandês sem espaços', () => {
    expect(judge('โรง พยาบาล', 'โรงพยาบาล', 'th').verdict).toBe('ok')
  })
  it('coreano compara sem espaços', () => {
    expect(judge('병원에 가요', '병원에가요', 'ko').verdict).toBe('ok')
  })
})

describe('normalize, graphemes, diff, nota', () => {
  it('normalize estrito mantém acento, tolerante tira', () => {
    expect(normalize('Ärzte!', 'de')).toBe('ärzte')
    expect(normalize('Ärzte!', 'de', true)).toBe('arzte')
  })
  it('grafema com marca combinante é um só', () => {
    expect(graphemes('éa', 'fr')).toHaveLength(2)
    expect(graphemes('한국', 'ko')).toHaveLength(2)
  })
  it('charDiff marca o que faltou e o que sobrou', () => {
    const d = charDiff('Arzte', 'Ärzte', 'de')
    expect(d.filter(x => x.op === 'miss').map(x => x.t).join('')).toBe('Ä')
    expect(d.filter(x => x.op === 'extra').map(x => x.t).join('')).toBe('A')
  })
  it('nota sugerida', () => {
    expect(suggestGrade('wrong')).toBe(1)
    expect(suggestGrade('near')).toBe(2)
    expect(suggestGrade('ok', 0, 1)).toBe(2)
    expect(suggestGrade('ok', 9000)).toBe(3)
    expect(suggestGrade('ok', 1500)).toBe(3) // nunca sugere Fácil
  })
})

const de = { id: 'a', lemma: 'der Termin', front: 'Ich habe morgen einen **Termin** beim Arzt.', pt: 'consulta marcada' }
const ja = { id: 'j', lemma: '病院', front: '明日、**病院**に行きます。', pt: 'hospital' }
const ar = { id: 'r', lemma: 'طبيب', front: 'أريد أن أرى **الطبيب** اليوم.', pt: 'médico' }

describe('item: cloze e respostas', () => {
  it('cloze pela marca', () => {
    expect(clozeParts(de)).toEqual({ before: 'Ich habe morgen einen ', answer: 'Termin', after: ' beim Arzt.' })
    expect(clozeAnswers(de)).toEqual(['Termin', 'der Termin'])
    expect(surface(ja)).toBe('病院')
  })
  it('cloze sem marca procura o lema; sem frase não há cloze', () => {
    expect(clozeParts({ id: 'x', lemma: 'Hund', front: 'Der Hund bellt.' })?.answer).toBe('Hund')
    expect(clozeParts({ id: 'x', lemma: 'Hund', front: '**Hund**' })).toEqual({ before: '', answer: 'Hund', after: '' })
    expect(clozeParts({ id: 'x', lemma: 'Hund', front: 'Hund' })).toBeNull()
  })
  it('respostas de digitar incluem lema e forma usada', () => {
    expect(typeAnswers(de)).toEqual(['der Termin', 'Termin'])
  })
})

describe('item: blocos', () => {
  it('alemão: pontuação final fixa, rótulos em minúsculas', () => {
    const b = bricks('Wo ist das Krankenhaus?', 'de')!
    expect(b.tokens).toEqual(['Wo', 'ist', 'das', 'Krankenhaus'])
    expect(b.suffix).toBe('?')
    expect(b.display[0]).toBe('wo')
  })
  it('blocos iguais são intercambiáveis', () => {
    const b = bricks('die Frau und die Katze', 'de')!
    expect(bricksCorrect([0, 1, 2, 3, 4], b)).toBe(true)
    expect(bricksCorrect([3, 1, 2, 0, 4], b)).toBe(true) // os dois "die" trocados
    expect(bricksCorrect([0, 4, 2, 3, 1], b)).toBe(false)
    expect(bricksCorrect([0, 1, 2, 3], b)).toBe(false)
  })
  it('japonês: segmenta sem espaços e cola partículas', () => {
    const b = bricks(ja.front, 'ja')!
    expect(b).not.toBeNull()
    expect(b.joiner).toBe('')
    expect(b.tokens.join('')).toBe('明日、病院に行きます')
    expect(b.tokens.every(t => t.length > 0)).toBe(true)
  })
  it('árabe: blocos por palavra e pontuação final', () => {
    const b = bricks(ar.front, 'ar')!
    expect(b.tokens).toEqual(['أريد', 'أن', 'أرى', 'الطبيب', 'اليوم'])
  })
  it('frase curta demais não vira blocos; frase longa agrupa', () => {
    expect(bricks('Hallo du', 'de')).toBeNull()
    const long = bricks(Array.from({ length: 20 }, (_, i) => 'w' + i).join(' '), 'de', 12)!
    expect(long.tokens.length).toBeLessThanOrEqual(12)
    expect(long.tokens.join(' ')).toBe(Array.from({ length: 20 }, (_, i) => 'w' + i).join(' '))
  })
})

describe('item: escolhas', () => {
  const deck = [de, ja, ar, { id: 'b', lemma: 'Arzt', pt: 'médico' }, { id: 'c', lemma: 'Hund', pt: 'cachorro' }, { id: 'd', lemma: 'Katze', pt: 'gato' }]
  it('uma certa, distratores sem repetir sentido', () => {
    const ch = choices(ar, deck, 4, 3)!
    expect(ch.filter(x => x.ok)).toHaveLength(1)
    expect(new Set(ch.map(x => x.label)).size).toBe(ch.length)
    expect(ch.filter(x => x.label === 'médico')).toHaveLength(1)
  })
  it('baralho pequeno demais não gera escolhas', () => {
    expect(choices(de, [de, ja], 4, 1)).toBeNull()
  })
})

const ctx = (o: Partial<Ctx> = {}): Ctx => ({ lang: 'de', tts: true, ai: true, deck: [de, ja, ar, { id: 'b', lemma: 'Arzt', pt: 'médico' }, { id: 'c', lemma: 'Hund', pt: 'cachorro' }], now: 1e12, ...o })

describe('rotação por evidência', () => {
  it('card novo começa em frente e verso', () => {
    expect(pickFormat({ ...de, state: 'new' }, ctx()).format).toBe('flip')
  })
  it('reconheceu → vai para recuperar (escrever)', () => {
    const c: FxCard = { ...de, state: 'review', fx: recordFx(undefined, 'flip', true, 1) }
    const p = pickFormat(c, ctx())
    expect(['cloze', 'type']).toContain(p.format)
    expect(p.reason).toMatch(/reconhecer/)
  })
  it('errou a recuperação → repete recuperação e diz por quê', () => {
    let fx = recordFx(undefined, 'flip', true, 1)
    fx = recordFx(fx, 'cloze', false, 2)
    fx = recordFx(fx, 'type', false, 3)
    const p = pickFormat({ ...de, state: 'review', fx }, ctx())
    expect(['cloze', 'type']).toContain(p.format)
    expect(p.reason).toMatch(/errou/)
  })
  it('sobe até produzir e depois varia para manter', () => {
    let fx = recordFx(undefined, 'flip', true, 1)
    fx = recordFx(fx, 'type', true, 2)
    expect(pickFormat({ ...de, state: 'review', fx }, ctx()).format).toMatch(/audio-cloze|dictation|bricks/)
    fx = recordFx(fx, 'bricks', true, 3)
    expect(pickFormat({ ...de, state: 'review', fx }, ctx()).format).toBe('produce')
    fx = recordFx(fx, 'produce', true, 4)
    const p = pickFormat({ ...de, state: 'review', fx }, ctx())
    expect(p.reason).toMatch(/manter/)
    expect(p.format).not.toBe('flip')
    expect(provenLevel({ ...de, fx })).toBe(4)
  })
  it('pula formatos indisponíveis (sem voz, sem Claude)', () => {
    let fx = recordFx(undefined, 'flip', true, 1)
    fx = recordFx(fx, 'type', true, 2)
    const p = pickFormat({ ...de, state: 'review', fx }, ctx({ tts: false, ai: false }))
    expect(p.format).toBe('bricks')
    expect(available({ ...de }, 'choose', ctx({ tts: false }))).toBe(false)
    expect(available({ ...de }, 'produce', ctx({ ai: false }))).toBe(false)
  })
  it('reaprendendo não sobe acima de recuperar', () => {
    let fx = recordFx(undefined, 'flip', true, 1)
    fx = recordFx(fx, 'type', true, 2)
    fx = recordFx(fx, 'type', false, 3)
    fx = recordFx(fx, 'cloze', false, 4)
    const p = pickFormat({ ...de, state: 'relearning', fx }, ctx())
    expect(['cloze', 'type']).toContain(p.format)
  })
  it('recordFx é imutável e conta sequência', () => {
    const a = recordFx(undefined, 'type', true, 5)
    const b = recordFx(a, 'type', true, 6)
    expect(a.type!.streak).toBe(1)
    expect(b.type).toEqual({ n: 2, ok: 2, last: 6, streak: 2 })
    expect(recordFx(b, 'type', false, 7).type!.streak).toBe(0)
  })
})

describe('palavras cruzadas', () => {
  const words = [
    { id: '1', answer: 'Krankenhaus', clue: 'hospital' }, { id: '2', answer: 'Arzt', clue: 'médico' },
    { id: '3', answer: 'Termin', clue: 'consulta' }, { id: '4', answer: 'Rezept', clue: 'receita' }, { id: '5', answer: 'Fieber', clue: 'febre' },
  ]
  function valid(cw: NonNullable<ReturnType<typeof buildCrossword>>) {
    const g = solution(cw)
    // toda palavra lida da grade bate com a resposta
    for (const w of cw.words) w.cells.forEach((ch, i) => expect(g[w.row + (w.across ? 0 : i)][w.col + (w.across ? i : 0)]).toBe(ch))
    // nenhuma sequência horizontal ou vertical de 2+ letras que não seja uma palavra
    const runs = new Set(cw.words.map(w => `${w.across ? 'a' : 'd'}${w.row}:${w.col}:${w.cells.length}`))
    for (let r = 0; r < cw.rows; r++) for (let c = 0; c < cw.cols; c++) {
      if (!g[r][c]) continue
      if ((c === 0 || !g[r][c - 1]) && g[r][c + 1]) { let k = c; while (g[r][k]) k++; expect(runs.has(`a${r}:${c}:${k - c}`)).toBe(true) }
      if ((r === 0 || !g[r - 1][c]) && g[r + 1]?.[c]) { let k = r; while (g[k]?.[c]) k++; expect(runs.has(`d${r}:${c}:${k - r}`)).toBe(true) }
    }
  }
  it('alemão: coloca palavras que se cruzam e a grade é consistente', () => {
    const cw = buildCrossword(words, 'de')!
    expect(cw.words.length).toBeGreaterThanOrEqual(4)
    valid(cw)
  })
  it('japonês (kana) e árabe', () => {
    const jw = [{ id: '1', answer: 'びょういん', clue: 'hospital' }, { id: '2', answer: 'いしゃ', clue: 'médico' }, { id: '3', answer: 'くすり', clue: 'remédio' }, { id: '4', answer: 'りんご', clue: 'maçã' }]
    const cj = buildCrossword(jw, 'ja')!
    expect(cj.words.length).toBeGreaterThanOrEqual(2); valid(cj)
    const aw = [{ id: '1', answer: 'طَبِيب', clue: 'médico' }, { id: '2', answer: 'مستشفى', clue: 'hospital' }, { id: '3', answer: 'دواء', clue: 'remédio' }, { id: '4', answer: 'بيت', clue: 'casa' }]
    const ca = buildCrossword(aw, 'ar')!
    expect(ca.words.length).toBeGreaterThanOrEqual(2); valid(ca)
    expect(cwCells('طَبِيب', 'ar')).toEqual(['ط', 'ب', 'ي', 'ب'])
  })
  it('poucas palavras ou sem letras em comum', () => {
    expect(buildCrossword([{ id: '1', answer: 'ab', clue: '' }], 'de')).toBeNull()
    const cw = buildCrossword([{ id: '1', answer: 'abc', clue: '' }, { id: '2', answer: 'xyz', clue: '' }], 'de')
    expect(cw).toBeNull()
  })
})

describe('rajada (Leitner)', () => {
  it('termina só quando todos passam da caixa 2; erro volta à 0', () => {
    let s = newRajada(9, 42)
    expect(s.buckets.map(b => b.length)).toEqual([7, 2])
    let guard = 0, failed = false
    while (!s.done && guard++ < 500) {
      const i = nextItem(s)
      const ok = failed || Math.random() > 0.3
      if (!ok) { const before = s.active.find(c => c.i === i)!; expect(before).toBeTruthy(); s = answer(s, i, false); expect(s.active.find(c => c.i === i)!.box).toBe(0); failed = true }
      else s = answer(s, i, true)
    }
    expect(s.done).toBe(true)
    expect(s.tries).toBeGreaterThanOrEqual(9 * (MAX_BOX + 1))
    expect(progress(s).graduated).toBe(9)
  })
  it('sessão vazia já começa pronta', () => {
    expect(newRajada(0).done).toBe(true)
    expect(nextItem(newRajada(0))).toBe(-1)
  })
})
