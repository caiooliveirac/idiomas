import { describe, it, expect } from 'vitest'
import { withRegions, mergeManifest, regionsHash, cost } from './meshy_npc.mjs'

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
    expect(cost({ actions: { Idle: [], Wave: [] } })).toBe(42) // 30 + checagem 1 + rig 5 + 2 × 3
    expect(cost({ check: false, actions: { Idle: [], Wave: [] } })).toBe(41)
  })
})
