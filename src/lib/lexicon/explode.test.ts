import { describe, it, expect } from 'vitest'
import { sentKey, normalizeExplosion, applyToLexicon } from './explode'
import { wordStatus, setStatus, type LexData } from './index'

describe('chave da frase', () => {
  it('ignora espaços extras e maiúsculas, distingue frases diferentes', () => {
    expect(sentKey('Er  ging nach Hause.')).toBe(sentKey(' er ging nach hause. '))
    expect(sentKey('Er ging nach Hause.')).not.toBe(sentKey('Er geht nach Hause.'))
    expect(sentKey('患者は昨日病院に行きました。')).toMatch(/^[0-9a-z]+$/)
    expect(sentKey('ذهب المريض إلى المستشفى أمس.')).not.toBe(sentKey('ذهب المريض إلى البيت أمس.'))
  })
})

describe('validação da resposta', () => {
  it('recusa resposta sem tradução e limpa campos inválidos', () => {
    expect(normalizeExplosion(null)).toBeNull()
    expect(normalizeExplosion({ chunks: [] })).toBeNull()
    const x = normalizeExplosion({ natural: 'Ele foi para casa.', chunks: [{ t: 'Er', role: 'sujeito' }, { role: 'verbo' }, 'lixo'], words: [{ w: 'ging', lemma: 'gehen', pt: 'foi' }, {}], collocations: 'x', mnemonic: { for: 'ging', hook: '' } })!
    expect(x.chunks).toEqual([{ t: 'Er', role: 'sujeito', gloss: undefined, note: undefined }])
    expect(x.words).toHaveLength(1)
    expect(x.collocations).toEqual([])
    expect(x.mnemonic).toBeUndefined()
    expect(x.grammar).toEqual([])
  })
})

describe('explosão alimenta o léxico', () => {
  const mk = (): LexData => ({ lex: new Set(['gehen', '行く', 'مستشفى']), cards: [], lx: {} })
  it('de: forma flexionada herda o estado do lema', () => {
    const d = mk(), s = 'Er ging gestern ins Krankenhaus.'
    expect(wordStatus(d, 'ging')).toBe(0)
    const n = applyToLexicon(d, normalizeExplosion({ natural: 'x', words: [{ w: 'ging', lemma: 'gehen', pt: 'foi' }, { w: 'inventado', lemma: 'erfinden' }] })!, s)
    expect(n).toBe(1)
    expect(wordStatus(d, 'ging')).toBe(4)
    expect(d.lx!.inventado).toBeUndefined()
  })
  it('ja: sem espaços, a forma é achada dentro da frase', () => {
    const d = mk(), s = '患者は昨日病院に行きました。'
    applyToLexicon(d, normalizeExplosion({ natural: 'x', words: [{ w: '行きました', lemma: '行く', pt: 'foi' }] })!, s)
    expect(wordStatus(d, '行きました')).toBe(4)
  })
  it('ar: artigo colado liga ao lema; registro neutro não é gravado', () => {
    const d = mk(), s = 'ذهب المريض إلى المستشفى أمس.'
    applyToLexicon(d, normalizeExplosion({ natural: 'x', words: [{ w: 'المستشفى', lemma: 'مستشفى', pt: 'hospital', register: 'neutro' }] })!, s)
    expect(wordStatus(d, 'المستشفى')).toBe(4)
    expect(d.lx!['المستشفى'].r).toBeUndefined()
  })
  it('não sobrescreve estado manual', () => {
    const d = mk(), s = 'Er ging.'
    setStatus(d, 'ging', 2)
    applyToLexicon(d, normalizeExplosion({ natural: 'x', words: [{ w: 'ging', lemma: 'gehen' }] })!, s)
    expect(wordStatus(d, 'ging')).toBe(2)
  })
})

describe('limpeza do cache de explosões', () => {
  it('apaga só as mais antigas acima do teto', async () => {
    const { oldest } = await import('./cache')
    const docs = Array.from({ length: 10 }, (_, i) => ({ id: 'x' + i, t: 100 - i }))
    expect(oldest(docs, 10)).toEqual([])
    expect(oldest(docs, 7).sort()).toEqual(['x7', 'x8', 'x9'])
    expect(oldest([{ id: 'a' }, { id: 'b', t: 5 }], 1)).toEqual(['a'])
  })
})
