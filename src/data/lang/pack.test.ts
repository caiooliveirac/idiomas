import { describe, expect, it } from 'vitest'
import { bandOf, credit, examplesOf, indexPack, infoLine, realCardFront, realOf, wordInfo, lemmaOf, loadPack, forgetPacks, normKey, rankOf, validPack, type Pack } from './pack'
import { ALPHABETIC, bandWords, packVocabTest, pseudowords, rankedLemmas, rng, testItems } from './vocabtest'

const mini: Pack = {
  v: 1, lang: 'de', built: '2026-12-03', top: 6,
  sources: [{ id: 'wordfreq', name: 'wordfreq 3.1.1 (x)', url: 'u', license: 'CC BY-SA 4.0 (dados) / Apache-2.0', use: 'frequência' }],
  forms: ['der', 'ist', 'haus', 'häuser', 'geht', 'berlin'],
  z: [70, 68, 55, 45, 50, 50],
  lemmas: ['der', 'sein', 'Haus', 'gehen', 'Berlin'],
  pos: 'FFNVP',
  fl: [-1, 1, -1, 2, 3, -1],
  ex: [[2, 'Das Haus ist alt.', 0]],
}

describe('pack: consultas', () => {
  const ix = indexPack(mini)
  it('valida o formato', () => {
    expect(validPack(mini)).toBe(true)
    expect(validPack({ ...mini, z: [1] })).toBe(false)
    expect(validPack(null)).toBe(false)
  })
  it('rank, lema, faixa e exemplos', () => {
    expect(rankOf(ix, 'Haus')).toBe(3)
    expect(rankOf(ix, 'Katze')).toBeNull()
    expect(lemmaOf(ix, 'Häuser')).toEqual({ lemma: 'Haus', rank: 3, pos: 'N' })
    expect(lemmaOf(ix, 'ist')?.lemma).toBe('sein')
    expect(lemmaOf(ix, 'gehen')?.lemma).toBe('gehen')     // lema que não está nas formas
    expect(bandOf(ix, 'geht')).toBe(1)
    expect(examplesOf(ix, 'häuser')).toEqual(['Das Haus ist alt.'])
    expect(credit(mini)).toBe('wordfreq 3.1.1 (CC BY-SA 4.0)')
  })
  it('normaliza árabe e hebraico sem vocalização e mantém trema', () => {
    expect(normKey('مِفْتَاح', 'ar')).toBe('مفتاح')
    expect(normKey('שָׁלוֹם', 'he')).toBe('שלום')
    expect(normKey('Häuser!', 'de')).toBe('häuser')
  })
  it('carrega sob demanda, guarda em cache e devolve null quando falta', async () => {
    forgetPacks()
    let calls = 0
    const get = async (u: string) => { calls++; return u === 'lang/de.json' ? mini : null }
    expect(await loadPack('de', get)).not.toBeNull()
    await loadPack('de', get)
    expect(calls).toBe(1)
    expect(await loadPack('ja', get)).toBeNull()
    expect(await loadPack('fr', async () => { throw new Error('sem rede') })).toBeNull()
    expect(await loadPack('es', async () => ({ ...mini, lang: 'de' }))).toBeNull()   // idioma trocado: recusa
  })
})

describe('vocabtest: utilidades', () => {
  it('rng é determinístico', () => {
    const a = rng(42), b = rng(42)
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })
  it('itens trazem a chave que scoreVocab espera', () => {
    const it = testItems({ bands: [{ band: 1000, words: ['a', 'b'] }], pseudo: ['x'] }, rng(1))
    expect(it.map(x => x.k).sort()).toEqual(['1000:a', '1000:b', 'p:x'])
  })
  it('nomes próprios ficam fora do ranking', () => {
    expect(rankedLemmas(indexPack(mini), 'latin').map(x => x.w)).not.toContain('Berlin')
  })
})

// Testes com os pacotes reais (gerados pelo pipeline). Garantem a qualidade em três escritas: de, ja, ar.
const RAW = import.meta.glob('./packs/*.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const raw = (c: string) => RAW[`./packs/${c}.json`]
const real = (c: string) => (raw(c) ? indexPack(JSON.parse(raw(c))) : null)
const SCRIPT: Record<string, string> = { de: 'latin', ja: 'kana', ar: 'arabic' }

describe('pack: Kaikki e Tatoeba (W10 fatia 2)', () => {
  const ix = indexPack({ ...mini, g: '--n--', pl: ['', '', 'Häuser'], ipa: ['', '', 'haʊ̯s'],
    tx: [[2, 'Das Haus ist groß.', 'A casa é grande.', 'pt', 42, 'ana']] })
  it('dá gênero, artigo, plural e IPA pelo lema de qualquer forma', () => {
    const i = wordInfo(ix, 'häuser')!
    expect(i).toMatchObject({ lemma: 'Haus', g: 'n', art: 'das', plural: 'Häuser', ipa: 'haʊ̯s' })
    expect(infoLine(i, 'de')).toBe('das Haus · Pl. die Häuser · /haʊ̯s/')
    expect(wordInfo(ix, 'geht')).toBeNull()
  })
  it('nível CEFR do KELLY quando houver', () => {
    const j = indexPack({ ...mini, lv: '1-2--' })
    expect(wordInfo(j, 'haus')).toMatchObject({ cefr: 'A2' })
    expect(infoLine(wordInfo(j, 'der')!, 'de')).toBe('A1 (KELLY)')
    expect(wordInfo(j, 'geht')).toBeNull()
  })
  it('decodifica plural relativo e igual ao singular', () => {
    const j = indexPack({ ...mini, g: '--nm-', pl: ['', '', '+e', '='] })
    expect(wordInfo(j, 'haus')!.plural).toBe('Hause')
    expect(wordInfo(j, 'gehen')!.plural).toBe('gehen')
  })
  it('frente de card com a frase real e a forma marcada', () => {
    expect(realCardFront(ix, 'Haus')).toMatchObject({ front: 'Das **Haus** ist groß.', tr: 'A casa é grande.', ctx: { src: 'Tatoeba #42, ana', author: 'ana', lic: 'CC BY 2.0 FR' } })
    expect(realCardFront(ix, 'gehen')).toBeNull()
  })
  it('frase real com tradução e link de atribuição', () => {
    expect(realOf(ix, 'Haus')[0]).toEqual({ text: 'Das Haus ist groß.', tr: 'A casa é grande.', trLang: 'pt', id: 42, author: 'ana', url: 'https://tatoeba.org/sentences/show/42',
      ref: { source: 'tatoeba', item: '42', license: 'CC BY 2.0 FR', author: 'ana' } })
    expect(realOf(indexPack(mini), 'Haus')).toEqual([])
  })
  it('W20: frase real de outra fonte (cx), com licença própria, sem acoplar ao Tatoeba', () => {
    const j = indexPack({ ...mini, cx: [[2, 'Das Haus ist alt.', 'A casa é velha.', 'pt', 'fleurs', 'de_de/train/7', '', 'CC BY 4.0'], [2, 'sem licença', 'x', 'pt', 'fleurs', '1', '', '']] })
    expect(realOf(j, 'Haus')).toHaveLength(1)
    expect(realOf(j, 'Haus')[0]).toMatchObject({ id: 0, ref: { source: 'fleurs', license: 'CC BY 4.0' }, url: 'https://huggingface.co/datasets/google/fleurs' })
    expect(realCardFront(j, 'Haus')).toMatchObject({ front: 'Das **Haus** ist alt.', ctx: { src: 'FLEURS', lic: 'CC BY 4.0' } })
  })
})

describe('W20: alvo dentro de pedaço sem espaço (ko, th)', () => {
  const ko: Pack = { v: 1, lang: 'ko', built: 'x', top: 4, sources: [], forms: ['사람', '이', '보', '물'], z: [60, 60, 50, 50],
    lemmas: ['사람', '이', '보다', '물'], pos: 'NFVN', fl: [-1, -1, 2, -1],  ex: [],
    tx: [[0, '사람이 많아요.', 'Tem muita gente.', 'pt', 1, 'a'], [2, '영화를 봤어요.', 'Vi um filme.', 'pt', 2, 'b'], [3, '그 동물은 커요.', 'x', 'pt', 3, 'c']] }
  const ix = indexPack(ko)
  it('marca o radical no começo do eojeol e não no meio de outra palavra', () => {
    expect(realCardFront(ix, '사람')?.front).toBe('**사람**이 많아요.')
    expect(realCardFront(ix, '보다')).toBeNull() // 봤 é contração: sem forma visível, sem card
    expect(realCardFront(ix, '물')).toBeNull()   // 물 dentro de 동물 não conta
  })
  it('tailandês acha a palavra dentro da sequência', () => {
    const th = indexPack({ v: 1, lang: 'th', built: 'x', top: 2, sources: [], forms: ['ชอบ', 'กิน'], z: [50, 50], lemmas: ['ชอบ', 'กิน'], pos: 'VV', fl: [-1, -1], ex: [],
      tx: [[1, 'ฉันชอบกินข้าว', 'Gosto de comer arroz.', 'pt', 9, 'd']] })
    expect(realCardFront(th, 'กิน')?.front).toBe('ฉันชอบ**กิน**ข้าว')
  })
})

describe.each(['de', 'ja', 'ar'])('pacote real %s', code => {
  const ix = real(code)
  it.skipIf(!ix)('tem formato válido e tamanho dentro do orçamento (D-11: ≤ 1 MB)', () => {
    expect(validPack(ix!.p)).toBe(true)
    const bytes = new TextEncoder().encode(raw(code)).byteLength
    expect(bytes).toBeLessThan(1024 * 1024)
    expect(ix!.p.sources.every(s => s.license && s.url)).toBe(true)
  })
  it.skipIf(!ix || code !== 'de')('de traz gênero, plural, IPA e frases reais com tradução', () => {
    expect(wordInfo(ix!, 'Frauen')).toMatchObject({ lemma: 'Frau', art: 'die', plural: 'Frauen' })
    expect(wordInfo(ix!, 'Mann')).toMatchObject({ art: 'der', plural: 'Männer' })
    expect(ix!.tx.size).toBeGreaterThan(1000)
    expect([...ix!.tx.values()].flat().filter(r => r.trLang === 'pt').length).toBeGreaterThan(500)
    expect(ix!.p.sources.map(s => s.id)).toEqual(expect.arrayContaining(['kaikki', 'tatoeba']))
  })
  it.skipIf(!ix)('monta 5 faixas de 12 lemas distintos e reais', () => {
    const t = packVocabTest(ix!, SCRIPT[code], 7)
    expect(t.bands.map(b => b.band)).toEqual([1000, 2000, 3000, 4000, 5000])
    for (const b of t.bands) {
      expect(b.words).toHaveLength(12)
      expect(new Set(b.words).size).toBe(12)
      for (const w of b.words) {
        const l = lemmaOf(ix!, w)
        expect(l, w).not.toBeNull()
        expect(l!.pos).not.toBe('P')
      }
    }
    // mesma semente = mesmo teste; outra semente = outro teste
    expect(packVocabTest(ix!, SCRIPT[code], 7).bands).toEqual(t.bands)
    expect(packVocabTest(ix!, SCRIPT[code], 8).bands).not.toEqual(t.bands)
  })
  it.skipIf(!ix)('pseudopalavras: nenhuma é forma ou lema conhecido; escrita não alfabética fica para o Claude', () => {
    const ps = pseudowords(ix!, SCRIPT[code], rng(3))
    if (!ALPHABETIC.has(SCRIPT[code])) { expect(ps).toEqual([]); return }
    expect(ps).toHaveLength(15)
    for (const w of ps) {
      expect(rankOf(ix!, w), w).toBeNull()
      expect(lemmaOf(ix!, w), w).toBeNull()
      expect([...w].length).toBeGreaterThanOrEqual(4)
    }
  })
})

describe('pacote real de: sanidade linguística', () => {
  const ix = real('de')
  it.skipIf(!ix)('formas flexionadas apontam para o lema com a grafia do dicionário', () => {
    expect(lemmaOf(ix!, 'Häuser')?.lemma).toBe('Haus')
    expect(lemmaOf(ix!, 'ging')?.lemma).toBe('gehen')
    expect(lemmaOf(ix!, 'ist')?.lemma).toBe('sein')
    expect(bandOf(ix!, 'Haus')).toBe(1)
  })
  it.skipIf(!ix)('pseudopalavras alemãs não são compostos de palavras conhecidas', () => {
    for (const w of pseudowords(ix!, 'latin', rng(11))) expect(/^(haus|arzt|zeit)/i.test(w) && /(haus|arzt|zeit)$/i.test(w)).toBe(false)
  })
})

describe('bandWords sem conteúdo suficiente usa X/D como reserva', () => {
  it('não quebra com pacote mínimo', () => {
    const b = bandWords(indexPack(mini), 'latin', rng(1))
    expect(b[0].words.length).toBeGreaterThan(0)
    expect(b[4].words).toEqual([])
  })
})
