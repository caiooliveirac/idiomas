import { describe, expect, it } from 'vitest'
import { parseDeck, toInboxDocs, markFront, clean, splitRows } from './importCards'
import { cardsCsv, buildExport } from './exportData'
import { validate, LIMITS } from './agentInbox'
import type { Card } from './fsrs'

const card = (o: Partial<Card>): Card => ({ id: 'c1', lemma: 'Hund', word: 'hund', front: 'Der **Hund** bellt.', de: 'Haustier', pt: 'cachorro', created: 1, ...o } as Card)

describe('importar cards (I-91)', () => {
  it('Anki "Notas em texto puro" com cabeçalho, HTML e som', () => {
    const txt = '#separator:tab\n#html:true\n#columns:Front\tBack\nder Hund<br>[sound:hund.mp3]\to <b>cachorro</b>\ndie Katze\to gato\n'
    const p = parseDeck(txt, 'deutsch.txt')
    expect(p.format).toBe('anki-txt')
    expect(p.rows).toEqual([{ lemma: 'der Hund', pt: 'o cachorro', front: undefined, gloss: undefined, translit: undefined, lang: undefined }, expect.objectContaining({ lemma: 'die Katze', pt: 'o gato' })])
  })
  it('Anki com coluna de guid', () => {
    const p = parseDeck('#separator:tab\n#guid column:1\nabc123\tdas Herz\to coração\n')
    expect(p.rows[0]).toMatchObject({ lemma: 'das Herz', pt: 'o coração' })
  })
  it('CSV de 2 colunas sem cabeçalho e com aspas', () => {
    const p = parseDeck('Herzinsuffizienz;"insuficiência cardíaca; crônica"\nNotaufnahme;pronto-socorro\n')
    expect(p.format).toBe('csv')
    expect(p.rows.map(r => r.pt)).toEqual(['insuficiência cardíaca; crônica', 'pronto-socorro'])
  })
  it('separador ignora o que está entre aspas (achado do Codex no #76)', () => {
    const p = parseDeck('Hund,"cachorro; cão; canino"\nKatze,gato\n')
    expect(p.rows.map(r => [r.lemma, r.pt])).toEqual([['Hund', 'cachorro; cão; canino'], ['Katze', 'gato']])
  })
  it('CSV com cabeçalho reconhece frase e marca a palavra', () => {
    const p = parseDeck('palavra,frase,tradução\nbellt,Der Hund bellt laut.,late\n')
    expect(p.rows[0]).toMatchObject({ lemma: 'bellt', front: 'Der Hund bellt laut.', pt: 'late' })
    const { docs } = toInboxDocs(p.rows, 'de', 1000, 'x.csv')
    expect(docs[0].payload.cards[0].front).toBe('Der Hund **bellt** laut.')
  })
  it('volta do CSV e do JSON do próprio app (ida e volta sem lock-in)', () => {
    const csv = parseDeck(cardsCsv({ de: [card({})], en: [card({ id: 'c2', lemma: 'dog', front: 'The **dog**.' })] }))
    expect(csv.format).toBe('app-csv')
    expect(csv.rows.map(r => [r.lang, r.lemma, r.front])).toEqual([['de', 'Hund', 'Der **Hund** bellt.'], ['en', 'dog', 'The **dog**.']])
    const json = parseDeck(JSON.stringify(buildExport({}, { de: { cards: [card({})] } })), 'b.json')
    expect(json.format).toBe('app-json'); expect(json.rows[0]).toMatchObject({ lemma: 'Hund', gloss: 'Haustier', pt: 'cachorro', lang: 'de' })
  })
  it('JSON genérico: lista de objetos', () => {
    const p = parseDeck('[{"word":"Leber","translation":"fígado"},{"front":"' + 'x'.repeat(120) + '"}]')
    expect(p.rows).toHaveLength(1); expect(p.skipped[0].why).toMatch(/palavra-alvo/)
  })
  it('nunca mistura idiomas e divide em lotes do limite da caixa', () => {
    const rows = Array.from({ length: LIMITS.cards + 3 }, (_, i) => ({ lemma: 'Wort' + i, pt: 'p' }))
    const { docs, other } = toInboxDocs([...rows, { lemma: 'dog', lang: 'en' }], 'de', 5)
    expect(other).toBe(1); expect(docs).toHaveLength(2); expect(docs[1].payload.cards).toHaveLength(3)
    expect(new Set(docs.map(d => d.id)).size).toBe(2)
  })
  it('o pedido gerado passa na validação da caixa de entrada', () => {
    const { docs } = toInboxDocs(parseDeck('Leber\tfígado\nNiere\trim\n').rows, 'de', 10)
    const v = validate(docs[0], { lang: 'de', level: 'B2.1', now: 10, cards: [] })
    expect(v.status).toBe('ok'); expect(v.plan?.kind).toBe('cards.add')
    // A1 exige pt; escrita errada é recusada pela caixa
    const ja = toInboxDocs([{ lemma: 'Leber', pt: 'fígado' }], 'ja', 10).docs[0]
    expect(validate(ja, { lang: 'ja', level: 'A1', now: 10, cards: [] }).status).toBe('rejected')
  })
  it('auxiliares', () => {
    expect(clean('{{c1::Herz::órgão}} &amp; <i>Lunge</i>')).toBe('Herz & Lunge')
    expect(markFront('Hund', 'Kein Tier')).toBe('**Hund**')
    expect(markFront('hund', 'Der Hund')).toBe('Der **Hund**')
    expect(splitRows('a\tb\r\nc\td')).toEqual([['a', 'b'], ['c', 'd']])
  })
})
