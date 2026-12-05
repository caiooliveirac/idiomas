import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

describe('manifest HD compartilhado entre chão, modelos e figurantes (#145)', () => {
  beforeEach(() => vi.resetModules())
  afterEach(() => vi.unstubAllGlobals())

  const ground = { id: 'ground-asphalt-c', file: 'hd/tex/ground-asphalt-c.jpg', kind: 'ground' }
  const person = { id: 'base_m', file: 'hd/people/base_m.glb', regions: 'base_m.regions.png', regionMeans: [null, [0.4, 0.2, 0.1]] }
  const house = { id: 'klinikum', file: 'hd/buildings/klinikum.glb' }
  const items = [ground, person, house, { id: 'lamp', file: 'hd/models/lamp/lamp.glb' }, { file: 'hd/tex/unrelated.jpg' }, null, { file: 123 }]

  it.each([true, false])('mantém os índices num único fetch (manifest envelopado: %s)', async wrapped => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => wrapped ? { items } : items })
    vi.stubGlobal('fetch', fetch)
    const { hdManifest, hdRegions } = await import('./build')
    const [index, regions] = await Promise.all([hdManifest('/'), hdRegions('/')])
    expect(index).toEqual(new Set([ground.file, 'base_m', 'klinikum', 'lamp']))
    expect(regions).toEqual(new Map([['base_m', { file: person.regions, means: person.regionMeans }]]))
    expect(await hdManifest('/')).toBe(index)
    expect(fetch).toHaveBeenCalledExactlyOnceWith('/world/hd/manifest.json', { cache: 'no-cache' })
  })

  it('mantém fallback quando o pacote HD está ausente', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: false })
    vi.stubGlobal('fetch', fetch)
    const { hdManifest, hdRegions } = await import('./build')
    expect(await hdManifest('/')).toBeNull()
    expect(await hdRegions('/')).toBeNull()
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('não pede o pacote HD no Artifact', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    vi.stubGlobal('__IDIOMAS_KIT', {})
    const { hdManifest, hdRegions } = await import('./build')
    expect(await hdManifest('/')).toBeNull()
    expect(await hdRegions('/')).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })
})
