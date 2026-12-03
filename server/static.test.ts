import { describe, expect, it } from 'vitest'
import { resolveAudio } from './audioPath.mjs'

describe('áudio publicado', () => {
  it('entrega a página, o manifesto e o mp3', () => {
    expect(resolveAudio('/audio/de')).toBe('de/index.html')
    expect(resolveAudio('/audio/de/')).toBe('de/index.html')
    expect(resolveAudio('/audio/de/index.html')).toBe('de/index.html')
    expect(resolveAudio('/audio/de/manifest.json')).toBe('de/manifest.json')
    expect(resolveAudio('/audio/de/eleven/01-wohnung.mp3')).toBe('de/eleven/01-wohnung.mp3')
    expect(resolveAudio('/audio/de/human.json')).toBe('de/human.json')
    expect(resolveAudio('/audio/de/human/892.mp3')).toBe('de/human/892.mp3')
  })

  it('recusa travessia, outro sufixo e idioma fora do padrão', () => {
    expect(resolveAudio('/audio/de/../package.json')).toBeNull()
    expect(resolveAudio('/audio/de/%2e%2e/package.json')).toBeNull()
    expect(resolveAudio('/audio/de/eleven/../manifest.json')).toBeNull()
    expect(resolveAudio('/audio/de/eleven/nota.txt')).toBeNull()
    expect(resolveAudio('/audio/de/eleven/.env')).toBeNull()
    expect(resolveAudio('/audio/DE/x.mp3')).toBeNull()
    expect(resolveAudio('/audio/de/%00.mp3')).toBeNull()
    expect(resolveAudio('/lang/de.json')).toBeNull()
  })
})
