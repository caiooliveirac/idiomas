import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { deCatalog, sha256, verifyFiles } from './build_region.mjs'
import { CC0, selectEntries, validateManifest } from '../../src/lib/world/regions/manifest.mjs'

const example = JSON.parse(await readFile(new URL('../../docs/evidencias/issue-150/manifest.json', import.meta.url), 'utf8'))

describe('manifesto regional do W22', () => {
  it('confere o pacote publicado pelo pipeline com as fontes fixadas e os tetos de cada modo', () => {
    expect(validateManifest(example, deCatalog)).toEqual(example)
    expect(example.revision).toBe(sha256(JSON.stringify(example.entries)))
    for (const { local: _local, ...source } of deCatalog.entries)
      expect(example.entries.find(entry => entry.id === source.id)).toMatchObject(source)
    const recipe = new URL('./region_linden.py', import.meta.url)
    return expect(readFile(recipe).then(sha256)).resolves.toBe(example.entries.find(entry => entry.id === 'linden').sourceSha256)
  })

  it('separa o normal UASTC e a malha Meshopt do conjunto Leve', () => {
    expect(selectEntries(example, 'light').map(entry => entry.id)).toEqual(['plaster-grain', 'basis-js', 'basis-wasm', 'basis-license'])
    expect(selectEntries(example, 'high')).toHaveLength(6)
    expect(example.entries.filter(entry => ['texture', 'model'].includes(entry.type)).every(entry => entry.licenseUrl === CC0)).toBe(true)
  })

  it.each([
    ['idioma cruzado', answer => { answer.lang = 'fr' }, 'cabeçalho'],
    ['traversal', answer => { answer.entries[0].file = '../piso.ktx2' }, 'arquivo'],
    ['licença sem atribuição', answer => { answer.entries[0].author = '' }, 'crédito'],
    ['licença NC', answer => { answer.entries[0].license = 'CC-BY-NC-4.0' }, 'crédito'],
    ['dependência só no alto', answer => { answer.entries[0].dependencies = ['linden'] }, 'dependência'],
    ['dependência ausente', answer => { answer.entries[0].dependencies = ['inexistente'] }, 'dependência'],
    ['ciclo de dependências', answer => { answer.entries[0].dependencies = ['plaster-grain'] }, 'ciclo'],
    ['bytes acima do teto', answer => { answer.entries[0].bytes = 9_000_000 }, 'teto'],
    ['asset duplicado', answer => { answer.entries.push({ ...answer.entries[0] }) }, 'entrada'],
  ])('rejeita %s', (_case, alter, message) => {
    const answer = structuredClone(example)
    alter(answer)
    expect(() => validateManifest(answer, deCatalog)).toThrow(message)
  })

  it('recusa bytes diferentes mesmo quando o tamanho coincide', async () => {
    const source = example.entries.find(entry => entry.id === 'linden')
    const body = Buffer.from('malha')
    const digest = sha256(body)
    const entry = { ...source, file: `linden.${digest}.glb`, bytes: body.length, sha256: digest }
    const manifest = { ...example, revision: sha256(JSON.stringify([entry])), entries: [entry] }
    await expect(verifyFiles(manifest, deCatalog, () => body)).resolves.toBeUndefined()
    await expect(verifyFiles(manifest, deCatalog, () => Buffer.from('outra'))).rejects.toThrow('Arquivo divergente')
    await expect(verifyFiles({ ...manifest, revision: example.revision }, deCatalog, () => body)).rejects.toThrow('Revisão')
  })
})
