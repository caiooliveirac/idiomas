import { describe, it, expect } from 'vitest'
import { withRegions, mergeManifest, regionsHash, cost, hasProfile } from './meshy_npc.mjs'

describe('meshy_npc: máscara de regiões no manifest (issue #156)', () => {
  const item = { id: 'baker', kind: 'person-ai', file: 'hd/people/baker.glb', sha256: 'x', spec: 's' }
  const means = [null, [0.5, 0.3, 0.2], [0.1, 0.05, 0.03], null, null, null, null]

  it('o item ganha regions e regionMeans sem perder campos', () => {
    const r = withRegions(item, means)
    expect(r).toMatchObject({ ...item, regions: 'baker.regions.png', regionMeans: means })
  })

  it('troca só o person-ai de mesmo id e mantém o resto do manifest', () => {
    const cur = { version: 2, items: [{ id: 'baker', kind: 'person-ai', old: true }, { id: 'baker', kind: 'prop' }, { id: 'base_m', kind: 'person-ai' }] }
    const m = mergeManifest(cur, [withRegions(item, means)])
    expect(m.version).toBe(2)
    expect(m.items.map(x => `${x.kind}:${x.id}`)).toEqual(['prop:baker', 'person-ai:base_m', 'person-ai:baker'])
    expect(m.items[2].old).toBeUndefined()
    expect(mergeManifest([{ id: 'a', kind: 'prop' }], []).items).toHaveLength(1)
  })

  it('o hash da máscara depende do perfil, e a máscara não custa crédito', () => {
    expect(regionsHash('baker')).not.toBe(regionsHash('base_m'))
    expect(regionsHash('baker')).toBe(regionsHash('baker'))
    expect(cost({ actions: { Idle: [], Wave: [] } })).toBe(42)          // com a checagem do rig (1)
    expect(cost({ check: false, actions: { Idle: [], Wave: [] } })).toBe(41)
  })

  it('animal-ai também é trocado por id, sem mexer em pessoa de mesmo id', () => {
    const dog = { id: 'dog', kind: 'animal-ai', file: 'hd/animals/dog.glb' }
    const m = mergeManifest({ items: [{ id: 'dog', kind: 'animal-ai', old: true }, { id: 'baker', kind: 'person-ai' }] }, [dog])
    expect(m.items).toEqual([{ id: 'baker', kind: 'person-ai' }, dog])
  })

  it('só ganha máscara quem tem perfil no npc_variants.py (animal também, se tiver perfil)', () => {
    const src = "PERFIS = {\n    'baker': [((0.9, 0.9, 0.9), [])],\n}"
    expect(hasProfile({ id: 'baker' }, src)).toBe(true)
    expect(hasProfile({ id: 'kid_girl' }, src)).toBe(false)
    expect(hasProfile({ id: 'dog', kind: 'animal' }, src)).toBe(false)
    expect(hasProfile({ id: 'dog', kind: 'animal' }, src + "\n    'dog': [((0.8, 0.55, 0.33), [])],")).toBe(true)
    // o gerador de verdade tem os 7 perfis
    for (const id of ['baker', 'base_m', 'base_old', 'base_young', 'kid_girl', 'kid_boy']) expect(hasProfile({ id })).toBe(true)
    expect(hasProfile({ id: 'dog', kind: 'animal' })).toBe(true)
  })
})
