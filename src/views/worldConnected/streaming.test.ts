import { BoxGeometry, Mesh, MeshBasicMaterial, Scene, Texture } from 'three'
import { describe, expect, it, vi } from 'vitest'
import { ALTSTADT, LANDSTRASSE } from '../../lib/world/regions/de-altstadt'
import { SAINT_CLAIRE } from '../../lib/world/regions/fr-saint-claire'
import { RegionResources } from './resources'
import { createStreaming, type RegionFactory, type RegionVariant, type StreamState } from './streaming'

const start = { id: ALTSTADT.id, spawn: 'home' }
const road = { id: LANDSTRASSE.id, spawn: 'home' }
const back = { id: ALTSTADT.id, spawn: 'estrada' }
const exitAt = ALTSTADT.exits[0].at
const approach = { x: exitAt.x + 8, z: exitAt.z }
function gate() {
  let release: () => void
  const wait = new Promise<void>(resolve => { release = resolve })
  return { wait, release }
}

function harness(regions = [ALTSTADT, LANDSTRASSE]) {
  const counts = { scene: 0, geometry: 0, material: 0, texture: 0 }
  const states: StreamState[] = []
  const cover = vi.fn(async (_signal: AbortSignal) => {})
  const variant = vi.fn((): RegionVariant => 'local')
  const prepare = vi.fn<RegionFactory<RegionVariant, RegionResources>['prepare']>(async (_region, quality) => quality)
  function build() {
    expect(counts.scene).toBe(0)
    counts.scene++
    const resources = new RegionResources(), scene = new Scene()
    const geometry = new BoxGeometry(), texture = new Texture(), material = new MeshBasicMaterial({ map: texture })
    for (const [key, resource] of Object.entries({ geometry, material, texture })) {
      counts[key]++
      resource.addEventListener('dispose', () => counts[key]--)
    }
    scene.add(new Mesh(geometry, material), new Mesh(geometry, material))
    resources.add(scene)
    resources.own({ dispose: () => counts.scene-- })
    return resources
  }
  const mount = vi.fn<RegionFactory<RegionVariant, RegionResources>['mount']>(async () => build())
  const stream = createStreaming({
    regions: new Map(regions.map(r => [r.id, r])),
    factory: { prepare, mount }, variant, cover, onState: state => states.push(state),
  })
  return { stream, counts, states, prepare, mount, variant, cover, build }
}

describe('streaming de regiões', () => {
  it('pré-carrega somente bytes e mantém os recursos estáveis em cinco idas e voltas', async () => {
    const { stream, counts, prepare, mount, states } = harness()
    const one = { scene: 1, geometry: 1, material: 1, texture: 1 }
    expect(await stream.travel(start)).toBe(true)
    for (let i = 0; i < 5; i++) {
      prepare.mockClear(); mount.mockClear()
      stream.prefetch(approach)
      stream.prefetch({ ...approach, x: approach.x - 2 })
      expect(prepare).toHaveBeenCalledTimes(1)
      expect(mount).not.toHaveBeenCalled()
      expect(counts).toEqual(one)
      expect(await stream.travel(road)).toBe(true)
      expect(prepare).toHaveBeenCalledTimes(1)
      expect(stream.current().location.at).toEqual(LANDSTRASSE.spawns.home)
      expect(counts).toEqual(one)
      expect(await stream.travel(back)).toBe(true)
      expect(stream.current().location.at).toEqual(ALTSTADT.spawns.estrada)
      expect(counts).toEqual(one)
    }
    expect(states.slice(-3).map(s => s.phase)).toEqual(['covering', 'loading', 'ready'])
    stream.dispose()
    stream.dispose()
    expect(counts).toEqual({ scene: 0, geometry: 0, material: 0, texture: 0 })
  })

  it('antecipa a estação de desembarque sem gatilho a pé nem segunda cena GPU', async () => {
    const { stream, prepare, mount, counts, states } = harness([ALTSTADT, LANDSTRASSE, SAINT_CLAIRE])
    await stream.travel(start)
    prepare.mockClear(); mount.mockClear()
    expect(stream.prefetchTo('removida')).toBe(false)
    expect(stream.prefetchTo(SAINT_CLAIRE.id)).toBe(true)
    expect(stream.prefetchTo(SAINT_CLAIRE.id)).toBe(true)
    expect(prepare).toHaveBeenCalledTimes(1)
    expect(prepare.mock.calls[0][0]).toBe(SAINT_CLAIRE)
    expect(mount).not.toHaveBeenCalled()
    expect(counts.scene).toBe(1)
    expect(await stream.travel({ id: SAINT_CLAIRE.id, spawn: 'gare-saint-claire' })).toBe(true)
    expect(prepare).toHaveBeenCalledTimes(1)
    expect(counts.scene).toBe(1)
    expect(states.slice(-3).map(s => s.phase)).toEqual(['covering', 'loading', 'ready'])
    expect(stream.current().location.at).toEqual(SAINT_CLAIRE.spawns['gare-saint-claire'])
    stream.prefetchTo(ALTSTADT.id)
    const signal = prepare.mock.calls.at(-1)[2]
    stream.dispose()
    expect(signal.aborted).toBe(true)
    expect(counts.scene).toBe(0)
  })

  it('cancela a pré-carga descartada e não deixa terminar montagem após desmontar', async () => {
    const { stream, prepare, mount, build, counts, states } = harness()
    await stream.travel(start)
    stream.prefetch(approach)
    const signal = prepare.mock.calls.at(-1)[2]
    stream.prefetch({ x: 0, z: 0 })
    expect(signal.aborted).toBe(true)
    const decoding = gate(), started = gate()
    mount.mockImplementationOnce(async () => { started.release(); await decoding.wait; return build() })
    const traveling = stream.travel(road)
    await started.wait
    expect(await stream.travel(back)).toBe(false)
    stream.dispose()
    expect(mount.mock.calls.at(-1)[2].aborted).toBe(true)
    decoding.release()
    expect(await traveling).toBe(false)
    expect(states.at(-1).phase).toBe('loading')
    expect(counts.scene).toBe(0)
  })

  it('retoma as coordenadas seguras do caderno na volta, inclusive após falha no destino', async () => {
    const { stream, mount, states } = harness()
    await stream.travel(start)
    const position = { x: -19.6, z: 2.8 }
    await stream.travel(road, position)
    mount.mockRejectedValueOnce(new Error('montagem'))
    const resume = { ...start, position }
    expect(await stream.travel(resume)).toBe(false)
    expect(states.at(-1)).toMatchObject({ phase: 'ready', retry: resume })
    expect(await stream.travel(resume)).toBe(true)
    expect(stream.current().location.at).toEqual(position)
    stream.dispose()
  })

  it('mantém apenas a vizinha mais próxima e ignora a pré-carga substituída', async () => {
    const secondRoad = { ...LANDSTRASSE, id: 'de-outra-estrada' }
    const twoExits = { ...ALTSTADT, exits: [ALTSTADT.exits[0],
      { ...ALTSTADT.exits[0], id: 'outra', at: { x: -13, z: 3 }, toRegion: secondRoad.id },
    ] }
    const { stream, prepare, mount } = harness([twoExits, LANDSTRASSE, secondRoad])
    await stream.travel(start)
    const obsolete = gate()
    prepare.mockImplementationOnce(async () => { await obsolete.wait; return 'local' })
    stream.prefetch({ x: -24, z: 3 })
    const old = prepare.mock.calls.at(-1)[2]
    stream.prefetch({ x: -14, z: 3 })
    expect(old.aborted).toBe(true)
    expect(prepare.mock.calls.at(-1)[0]).toBe(secondRoad)
    expect(await stream.travel({ id: secondRoad.id, spawn: 'home' })).toBe(true)
    obsolete.release()
    await obsolete.wait
    expect(mount.mock.calls.map(call => call[0].id)).toEqual([ALTSTADT.id, secondRoad.id])
    stream.dispose()
  })

  it('só libera a origem depois do fade e cancela a travessia que ainda espera', async () => {
    const { stream, counts, prepare, cover } = harness()
    await stream.travel(start)
    const fade = gate()
    cover.mockImplementationOnce(() => fade.wait)
    const traveling = stream.travel(road)
    expect(counts.scene).toBe(1)
    expect(prepare).toHaveBeenCalledTimes(1)
    stream.dispose()
    fade.release()
    expect(await traveling).toBe(false)
    expect(prepare).toHaveBeenCalledTimes(1)
    expect(counts.scene).toBe(0)
  })

  it('tenta a variante Leve após falhar a preferida e reconstrói a origem local se o destino falhar', async () => {
    const { stream, states, prepare, mount, variant } = harness()
    await stream.travel(start)
    variant.mockReturnValue('high')
    mount.mockRejectedValueOnce(Error('Pacote Alto ausente'))
    expect(await stream.travel(road)).toBe(true)
    expect(prepare.mock.calls.slice(-2).map(call => call[1])).toEqual(['high', 'light'])
    variant.mockReturnValue('local')
    mount.mockRejectedValueOnce(Error('Destino leve falhou'))
    const safe = { x: 9, z: 0 }
    expect(await stream.travel(back, safe)).toBe(false)
    expect(states.at(-1)).toMatchObject({ phase: 'ready', location: { region: LANDSTRASSE, at: safe }, retry: back })
    expect(await stream.travel(back)).toBe(true)
    stream.dispose()
  })

  it('informa falha fatal se nem a origem abre e libera o estado', async () => {
    const { stream, states, prepare, counts } = harness()
    await stream.travel(start)
    prepare.mockRejectedValue(Error('Falha de leitura'))
    expect(await stream.travel(road)).toBe(false)
    expect(states.at(-1).phase).toBe('fatal')
    expect(stream.current()).toBeNull()
    expect(counts.scene).toBe(0)
  })
})

describe('streaming de interiores', () => {
  it('monta só uma cena por vez, chega pela porta e retorna à mesma soleira, com orientação', async () => {
    const { regionPlants } = await import('../../lib/world/regionCatalog')
    const { destinationForExit } = await import('../../lib/world/location')
    const parent = regionPlants.find(r => r.id === 'de-altstadt')
    const room = regionPlants.find(r => r.id === 'de-altstadt/apotheke')
    const door = parent.exits.find(e => e.toRegion === room.id)
    const exit = room.exits[0]
    const { stream, counts, states, prepare, mount } = harness([...regionPlants])
    await stream.travel({ id: parent.id, spawn: 'home' })
    const one = { scene: 1, geometry: 1, material: 1, texture: 1 }
    for (let i = 0; i < 5; i++) {
      prepare.mockClear(); mount.mockClear()
      stream.prefetch(door.at)
      expect(prepare).toHaveBeenCalledTimes(1)
      expect(mount).not.toHaveBeenCalled()
      expect(await stream.travel(destinationForExit(door))).toBe(true)
      expect(stream.current().location).toMatchObject({ region: room, at: room.spawns.home, yaw: Math.PI })
      expect(counts).toEqual(one)
      expect(await stream.travel({ id: 'fr-saint-claire', spawn: 'home' })).toBe(false)
      expect(await stream.travel({ id: exit.toRegion, spawn: exit.toSpawn, yaw: exit.arrivalYaw + Math.PI })).toBe(true)
      expect(stream.current().location).toMatchObject({ region: parent, at: parent.spawns[exit.toSpawn], yaw: exit.arrivalYaw })
      expect(counts).toEqual(one)
    }
    expect(states.slice(-3).map(s => s.phase)).toEqual(['covering', 'loading', 'ready'])
    stream.dispose()
    expect(counts).toEqual({ scene: 0, geometry: 0, material: 0, texture: 0 })
  })

  it('restaura interior como montagem inicial; falha ao sair conserva o ponto interno e permite tentar novamente', async () => {
    const { regionPlants } = await import('../../lib/world/regionCatalog')
    const { destinationForExit } = await import('../../lib/world/location')
    const room = regionPlants.find(r => r.id === 'de-altstadt/apotheke')
    const parent = regionPlants.find(r => r.id === room.parent)
    const point = { x: 1.65, z: 0.55 }, to = destinationForExit(room.exits[0])
    const { stream, mount, states } = harness([...regionPlants])
    expect(await stream.travel({ id: room.id, spawn: 'home', position: point, yaw: 0.4 })).toBe(true)
    mount.mockRejectedValueOnce(Error('rua indisponível'))
    expect(await stream.travel(to, point, 0.4)).toBe(false)
    expect(states.at(-1)).toMatchObject({ phase: 'ready', location: { region: room, at: point, yaw: 0.4 }, retry: to })
    expect(await stream.travel(to)).toBe(true)
    expect(stream.current().location.at).toEqual(parent.spawns[to.spawn])
    expect(await stream.travel({ id: 'fr-saint-claire', spawn: 'home' })).toBe(true)
    expect(await stream.travel({ id: room.id, spawn: 'home' })).toBe(false)
    stream.dispose()
  })
})
