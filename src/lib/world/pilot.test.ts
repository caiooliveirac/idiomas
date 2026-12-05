import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { drawResidents, pilotEntry, pilotRequest } from './pilot'

const catalog = {
  bodies: ['base', 'rosto-fino'], hair: ['chanel', 'rabo'], outfits: ['saia', 'calca'], colors: ['#a87b54', '#435670', '#4f725a'],
}

describe('Piloto da Altstadt', () => {
  it('sorteia seis moradores por semente de forma estável, com opções de corpo, cabelo, roupa e cor', () => {
    const residents = drawResidents('altstadt-141', catalog)
    expect(residents).toEqual(drawResidents('altstadt-141', structuredClone(catalog)))
    expect(residents).not.toEqual(drawResidents('outra', catalog))
    expect(residents).toHaveLength(6)
    expect(new Set(residents.map(x => x.body))).toEqual(new Set(catalog.bodies))
    expect(new Set(residents.map(x => x.hair))).toEqual(new Set(catalog.hair))
    expect(new Set(residents.map(x => x.outfit))).toEqual(new Set(catalog.outfits))
    expect(new Set(residents.map(x => x.color)).size).toBeGreaterThan(1)
  })

  it('aceita um catálogo de malha fundida com uma opção por peça', () => {
    expect(drawResidents('fusão', { ...catalog, bodies: ['base'], hair: ['fixo'], outfits: ['fixo'] }))
      .toEqual(Array.from({ length: 6 }, () => expect.objectContaining({ body: 'base', hair: 'fixo', outfit: 'fixo' })))
  })

  it('só abre a comparação alemã por opção explícita, preserva semente Unicode e fica desligada no Artifact', () => {
    expect(pilotRequest('de', '')).toBeNull()
    expect(pilotRequest('fr', '?piloto=X')).toBeNull()
    expect(pilotRequest('de', '?piloto=A')).toBeNull()
    expect(pilotRequest('de', '?piloto=x&semente=')).toEqual({ candidate: 'X', seed: 'altstadt-141' })
    expect(pilotRequest('de', '?piloto=y&semente=pra%C3%A7a')).toEqual({ candidate: 'Y', seed: 'praça' })
    const g = globalThis as { __IDIOMAS_KIT?: unknown }
    const prev = g.__IDIOMAS_KIT
    try {
      g.__IDIOMAS_KIT = { man: 'b64' }
      expect(pilotRequest('de', '?piloto=X&semente=altstadt-141')).toBeNull()
    } finally {
      if (prev === undefined) delete g.__IDIOMAS_KIT
      else g.__IDIOMAS_KIT = prev
    }
  })

  it('aceita apenas o GLB do rótulo selecionado na pasta HD do piloto e exige licença, autor e origem', () => {
    const sha256 = 'a'.repeat(64)
    const file = `hd/piloto-141/x/${sha256}.glb`
    const credits = { author: 'Autor', origin: 'Tarefa #1', license: 'CC0-1.0' }
    const manifest = { version: 1, candidates: { X: { ...catalog, ...credits, sha256, file } } }
    expect(pilotEntry(manifest, 'X')).toEqual({ ...catalog, file })
    expect(pilotEntry(manifest, 'Y')).toBeNull()
    expect(pilotEntry({ version: 1, candidates: { X: { ...catalog, sha256, file } } }, 'X')).toBeNull()
    expect(pilotEntry({ version: 1, candidates: { X: { ...catalog, ...credits, license: '  ', sha256, file } } }, 'X')).toBeNull()
    expect(pilotEntry({ version: 1, candidates: { X: { ...catalog, ...credits, author: '', sha256, file } } }, 'X')).toBeNull()
    expect(pilotEntry({ version: 1, candidates: { X: { ...catalog, ...credits, origin: '', sha256, file } } }, 'X')).toBeNull()
    manifest.candidates.X.file = `hd/piloto-141/z/${sha256}.glb`
    expect(pilotEntry(manifest, 'X')).toBeNull()
  })

  it('confere o hash, os créditos e o registro em CREDITS.md do pacote redistribuível de evidência', () => {
    const root = new URL('../../../docs/evidencias/issue-167/pacote/', import.meta.url)
    const manifest = JSON.parse(readFileSync(new URL('hd/piloto-141/x/manifest.json', root), 'utf8'))
    const entry = manifest.candidates.X
    const parsed = pilotEntry(manifest, 'X')
    expect(parsed).not.toBeNull()
    expect(entry.license).toBe('CC0-1.0')
    expect(entry.author).toContain('MakeHuman')
    expect(entry.origin).toContain('#138')
    const bytes = readFileSync(new URL(parsed!.file, root))
    expect(bytes.length).toBe(entry.bytes)
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(entry.sha256)
    const credits = readFileSync(new URL('../../../public/world/CREDITS.md', import.meta.url), 'utf8')
    expect(credits).toContain(entry.sha256)
    expect(credits).toContain('CC0 1.0')
  })
})
