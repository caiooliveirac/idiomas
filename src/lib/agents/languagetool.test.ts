// W16 · I-116: ponte LanguageTool → caixa de entrada. A resposta abaixo tem o formato do /v2/check (regras reais do
// LanguageTool alemão: DE_AGREEMENT, DE_CASE, GERMAN_SPELLER_RULE, PRAEP_…); a rede não é usada nos testes.
import { describe, it, expect } from 'vitest'
import { categorize, ltToErrors, ltInboxRequest, sentenceAround, LT_LANG, LT_CATS, type LtMatch } from './languagetool'
import { ERROR_CATS } from '../prompts'
import { LANGS } from '../languages'
import { validate } from '../agentInbox'

const text = 'Gestern bin ich zu der Arzt gegangen. Er hat mir ein rezept gegeben. Ich habe mit den Patient gesprochen.'
const at = (w: string, from = 0) => text.indexOf(w, from)
const M = (id: string, cat: string, w: string, rep: string, msg = 'Möglicher Fehler', from = 0): LtMatch =>
  ({ message: msg, offset: at(w, from), length: w.length, replacements: [{ value: rep }], rule: { id, category: { id: cat } } })
const matches: LtMatch[] = [
  M('DE_AGREEMENT', 'GRAMMAR', 'der Arzt', 'dem Arzt', 'Kongruenz: Artikel und Nomen'),
  M('DE_CASE', 'CASING', 'rezept', 'Rezept', 'Großschreibung'),
  M('PRAEP_DAT', 'GRAMMAR', 'den Patient', 'dem Patienten', 'Präposition mit Dativ'),
  { message: 'Typografie', offset: at('.'), length: 1, replacements: [{ value: '…' }], rule: { id: 'TYPOGRAFISCHE_ANFUEHRUNGSZEICHEN', category: { id: 'TYPOGRAPHY' } } },
  { message: 'Sem sugestão', offset: at('Gestern'), length: 7, replacements: [], rule: { id: 'X', category: { id: 'GRAMMAR' } } },
]

describe('LanguageTool → erros no formato do recast', () => {
  it('categorias: todas existem no recast; grafia manda mais que o nome da regra', () => {
    expect([...LT_CATS]).toEqual(ERROR_CATS)
    expect(categorize({ rule: { id: 'DE_CASE', category: { id: 'CASING' } } })).toBe('Ortografia/Escrita')
    expect(categorize({ rule: { id: 'DE_AGREEMENT', category: { id: 'GRAMMAR' } } })).toBe('Concordância')
    expect(categorize({ rule: { id: 'PRAEP_DAT', category: { id: 'GRAMMAR' } } })).toBe('Caso/Declinação')
    expect(categorize({ rule: { id: 'EN_A_VS_AN', category: { id: 'MISC' } } })).toBe('Gênero/Artigo')
    expect(categorize({ rule: { id: 'X', category: { id: 'CONFUSED_WORDS' } } })).toBe('Escolha de palavra')
    expect(categorize({ rule: { id: 'X', category: { id: 'NOVA' } } })).toBe('Outro')
  })
  it('frase em volta do trecho', () => {
    const { s, e } = sentenceAround(text, at('rezept'), at('rezept') + 6)
    expect(text.slice(s, e).trim()).toBe('Er hat mir ein rezept gegeben.')
  })
  it('um erro por trecho, frase inteira corrigida, sem tipografia nem correção sem sugestão', () => {
    const e = ltToErrors(text, matches)
    expect(e.map(x => x.rule)).toEqual(['DE_AGREEMENT', 'DE_CASE', 'PRAEP_DAT'])
    expect(e[0]).toMatchObject({ cat: 'Concordância', orig: 'Gestern bin ich zu der Arzt gegangen.', fix: 'Gestern bin ich zu dem Arzt gegangen.', wrong: 'der Arzt', right: 'dem Arzt' })
    expect(e[2].fix).toBe('Ich habe mit dem Patienten gesprochen.')
  })
  it('trechos sobrepostos: fica o primeiro', () => {
    const over = [M('DE_AGREEMENT', 'GRAMMAR', 'der Arzt', 'dem Arzt'), M('GERMAN_SPELLER_RULE', 'TYPOS', 'Arzt', 'Artz')]
    expect(ltToErrors(text, over)).toHaveLength(1)
  })
  it('vira pedido cards.add válido para a caixa de entrada do W12 (nasce para revisão)', () => {
    const req = ltInboxRequest('de', ltToErrors(text, matches), { now: 1.8e12, source: 'lt-test' })
    expect(req.payload.cards[0]).toMatchObject({ lemma: 'dem Arzt', front: 'Gestern bin ich zu **dem Arzt** gegangen.' })
    expect(req.payload.cards[0].why).toMatch(/^LanguageTool \(Concordância\)/)
    const v: any = validate(req, { lang: 'de', level: 'B2.1' as any, now: 1.8e12, cards: [] })
    expect(v.problems).toEqual([]); expect(v.plan?.cards).toHaveLength(3)
    expect(v.plan!.cards.every((c: any) => c.lemma)).toBe(true)
  })
  it('todo idioma mapeado existe no app', () => {
    const codes = new Set(LANGS.map(l => l.code))
    expect(Object.keys(LT_LANG).filter(c => !codes.has(c))).toEqual([])
    for (const c of ['de', 'fr', 'es', 'nl', 'pl', 'ru', 'ja', 'ar']) expect(LT_LANG[c]).toBeTruthy()
  })
})
