import { describe, expect, it } from 'vitest'
import { inScene, sceneWords } from './scenes'

describe('frase humana da cena do morador (D-90)', () => {
  it('a feira aceita frase de compra e recusa frase solta', () => {
    const w = sceneWords('de', 'mercado')
    expect(inScene('Wie viel kostet ein Kilo Äpfel?', [], w)).toBe(true)
    expect(inScene('Am Obststand ist es heute voll.', [], w)).toBe(true)
    expect(inScene('Die Konferenz beginnt um neun Uhr in Genf.', ['konferenz', 'beginnen'], w)).toBe(false)
  })
  it('pronto-socorro casa pelo lema do corpus', () => {
    expect(inScene('Er hat sich gestern verletzt.', ['verletzen', 'verletzt'], sceneWords('de', 'consulta'))).toBe(true)
  })
  it('cena sem palavras não toca gravação', () => {
    expect(inScene('Hallo', [], sceneWords('de', 'inexistente'))).toBe(false)
  })
})
