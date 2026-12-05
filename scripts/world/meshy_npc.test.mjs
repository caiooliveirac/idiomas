import { describe, it, expect } from 'vitest'
import { withRegions, mergeManifest, regionsHash, cost, hasProfile, genQuality, texturePx, imageBody, conceptMissing, propBody } from './meshy_npc.mjs'
import { readFileSync } from 'node:fs'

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

describe('meshy_npc: qualidade de herói (jogador e moradores fixos)', () => {
  it('herói pede 4K sem remalhar; ninguém tem a textura reduzida sem pedir', () => {
    expect(genQuality({ quality: 'hero' })).toEqual({ texture_resolution: '4k', should_remesh: false })
    expect(genQuality({ polycount: 15000 })).toEqual({ texture_resolution: '2k', should_remesh: true, target_polycount: 15000 })
    expect(texturePx({ quality: 'hero' })).toBeNull()   // textura cheia do Meshy
    expect(texturePx({})).toBeNull()
    expect(texturePx({ quality: 'hero', texture_px: 1536 })).toBe(1536)
  })
  it('jogador e moradores fixos saem do conceito pintado, e todo id do catálogo é único', () => {
    const all = JSON.parse(readFileSync(new URL('../../src/lib/world/meshy-npcs.json', import.meta.url), 'utf8'))
    for (const id of ['player_f', 'player_m', 'weber', 'lena']) expect(all.find(n => n.id === id)?.image).toBe(`docs/arte/personagens/${id}.png`)
    expect(new Set(all.map(n => n.id)).size).toBe(all.length)
  })
})

describe('meshy_npc: image-to-3D do conceito pintado (Art Bible §7)', () => {
  it('pede textura pintada sem PBR, remalha no orçamento e A-pose', () => {
    const b = imageBody({ texture_prompt: 'hand-painted', polycount: 30000 }, 'data:image/png;base64,AA')
    expect(b).toMatchObject({ image_url: 'data:image/png;base64,AA', enable_pbr: false, should_remesh: true, target_polycount: 30000, pose_mode: 'a-pose', texture_prompt: 'hand-painted' })
    expect(imageBody({}, 'x').target_polycount).toBe(30000)
    expect(imageBody({}, 'x')).not.toHaveProperty('texture_resolution')
    expect(imageBody({ texture_resolution: '4k' }, 'x').texture_resolution).toBe('4k')
    expect(conceptMissing({ image: 'docs/arte/personagens/nao-existe.png' })).toBe(true)
    expect(conceptMissing({ image: 'docs/arte/conceitos/A-diorama-pintado.jpg' })).toBe(false)
    expect(conceptMissing({})).toBe(false)
  })
})

describe('meshy_npc: objetos de mão (cesta, Brezel)', () => {
  it('objeto pintado e leve; a personagem com objeto custa 30 a mais', () => {
    expect(propBody({ prompt: 'basket' })).toMatchObject({ prompt: 'basket', texture_model: 'meshy-7', enable_pbr: false, should_remesh: true, target_polycount: 6000 })
    expect(cost({ actions: { Idle: [] }, hold: [{ id: 'x' }] }) - cost({ actions: { Idle: [] } })).toBe(30)
  })
  it('a Frau Yilmaz e a Frau Hug seguram algo na mão direita', () => {
    const all = JSON.parse(readFileSync(new URL('../../src/lib/world/meshy-npcs.json', import.meta.url), 'utf8'))
    expect(all.find(n => n.id === 'baker').hold[0]).toMatchObject({ id: 'baker_basket', bone: 'RightHand' })
    expect(all.find(n => n.id === 'frau_hug').hold[0]).toMatchObject({ id: 'hug_brezel', bone: 'RightHand' })
  })
})

describe('meshy_npc: trocar clipes ou posição na mão não regera a malha', async () => {
  const m = await import('./meshy_npc.mjs')
  const { createHash } = await import('node:crypto')
  const sha1 = x => createHash('sha1').update(x).digest('hex').slice(0, 12)
  it('spec ignora actions e hold; o hash antigo (com os clipes) é reconhecido', () => {
    const n = { id: 'x', prompt: 'p', actions: { Idle: ['Relaxed Idle'] }, hold: [{ id: 'h' }] }
    expect(m.specOf(n)).toBe(m.specOf({ ...n, actions: { Idle: ['Idle'] }, hold: [] }))
    const old = sha1(JSON.stringify({ ...n, hold: undefined, actions: { Idle: ['Idle'], Wave: ['Big Wave Hello', 'Wave'], Interact: ['Talking', 'Talk', 'Explain'] } }))
    expect(m.legacyActions(n, old)).toEqual({ Idle: ['Idle'], Wave: ['Big Wave Hello', 'Wave'], Interact: ['Talking', 'Talk', 'Explain'] })
    expect(m.legacyActions(n, 'outro')).toBeNull()
  })
  it('objeto de mão: offset e rot fora do hash', () => {
    expect(m.propSpec({ prompt: 'a', offset: [0, 1, 0] })).toBe(m.propSpec({ prompt: 'a', rot: [3, 0, 0] }))
  })
  it('a biblioteca respeita a ordem de preferência dos nomes', () => {
    const lib = [{ name: 'Idle' }, { name: 'Relaxed Idle' }]
    expect(m.pickByPriority(lib, ['relaxed idle', 'idle']).name).toBe('Relaxed Idle')
    expect(m.pickByPriority(lib, ['casual', 'idle']).name).toBe('Idle')
  })
})
