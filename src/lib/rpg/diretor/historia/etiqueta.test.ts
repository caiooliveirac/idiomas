import { describe, it, expect } from 'vitest'
import { etiquetaConfere } from './etiqueta'

describe('etiqueta de produção guiada', () => {
  const modelo = 'Für die Ausstellung. Gründung, 1457. Kein Original.'
  it('permite pontuação, maiúsculas e espaços diferentes', () => {
    expect(etiquetaConfere('für die Ausstellung! Gründung 1457 kein Original', modelo)).toBe(true)
    expect(etiquetaConfere('  Fu\u0308r die Ausstellung.\nGründung, 1457. Kein Original  ', modelo)).toBe(true)
  })
  it('não aceita ano errado, atribuição falsa de original ou resposta em branco', () => {
    expect(etiquetaConfere(modelo.replace('1457','1460'), modelo)).toBe(false)
    expect(etiquetaConfere(modelo.replace('Kein','Ein'), modelo)).toBe(false)
    expect(etiquetaConfere(' ', modelo)).toBe(false)
  })
})
