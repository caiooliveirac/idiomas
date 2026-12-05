import { describe, expect, it } from 'vitest'
import { brandtReply } from './FairConversation'

describe('Herr Brandt na feira', () => {
  it('responde sobre o objeto pelo assunto e pelo nível', () => {
    const first = brandtReply('Welches Glas passt?', '', 'A0')
    const advanced = brandtReply('Welches Glas passt?', '', 'B2')
    expect(first.topic).toBe('vidro')
    expect(first.de).not.toBe(advanced.de)
    expect(brandtReply('Wieso?', '', 'B2', 'vidro').de).not.toBe(advanced.de)
    expect(brandtReply('Wie bitte?', '', 'B2', 'vidro').de).toBe(advanced.de)
    expect(brandtReply('Hallo, welches Glas passt?', '', 'A0').de).toBe(first.de)
    expect(brandtReply('Was steht auf dem Foto?', '').topic).toBe('foto')
    expect(brandtReply('Was heißt B 17?', '').topic).toBe('marca')
    expect(brandtReply('Heute schneit es.', '').topic).toBe('outro')
  })
  it('retoma a escolha que o jogador salvou, inclusive ao voltar à banca', () => {
    const endings = ['vendida', 'guardada', 'exposta']
    const answers = endings.map(memory => brandtReply('', memory, 'A1').de)
    expect(new Set(answers).size).toBe(3)
    expect(answers).toEqual(endings.map(memory => brandtReply('Was kostet der Kompass?', memory, 'A1').de))
  })
})
