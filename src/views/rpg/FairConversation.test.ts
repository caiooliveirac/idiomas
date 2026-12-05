import { describe, expect, it, vi } from 'vitest'
import { brandtReply, confirmedBrandtReply } from './FairConversation'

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
  it('preço do vidro, marca e conversa fora do tema não gravam pistas', async () => {
    const save = vi.fn(async () => true)
    for (const question of ['Was kostet das Glas?', 'Wie teuer ist das Foto?', 'Wofür steht B 17?', 'Schöner Samt!']) {
      expect(await confirmedBrandtReply(question, '', 'B1', 'abertura', save)).toBeTruthy()
    }
    expect(save).not.toHaveBeenCalled()
    expect(brandtReply('', '', 'B1').de).not.toMatch(/rechts|links|flach|38/)
  })
  it('espera o diário antes de liberar a pista visual ou de material', async () => {
    for (const [question, expected] of [['Welches Glas passt?', 'vidro'], ['Was zeigt das alte Foto?', 'foto']]) {
      let confirm: (v: boolean) => void
      const pending = new Promise<boolean>(resolve => { confirm = resolve })
      const save = vi.fn(() => pending)
      const reveal = vi.fn()
      const answer = confirmedBrandtReply(question, '', 'A0', 'abertura', save).then(reveal)
      expect(save).toHaveBeenCalledWith(expected)
      await Promise.resolve()
      expect(reveal).not.toHaveBeenCalled()
      confirm!(true)
      await answer
      expect(reveal.mock.calls[0][0].topic).toBe(expected)
    }
  })
  it('falha ou conflito de gravação impede entregar a pista, até a repetição ser confirmada', async () => {
    const save = vi.fn().mockRejectedValueOnce(Error('offline')).mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    const ask = () => confirmedBrandtReply('Was zeigt das Foto?', '', 'B1', 'foto', save)
    expect(await ask()).toBeNull()
    expect(await ask()).toBeNull()
    expect((await ask())?.de).toMatch(/rechts/)
  })
})
