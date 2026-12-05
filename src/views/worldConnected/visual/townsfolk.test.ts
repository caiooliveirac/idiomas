import { afterEach, describe, expect, it, vi } from 'vitest'
import * as T from 'three'
import { ALTSTADT } from '../../../lib/world/regions/de-altstadt'
import { RegionResources } from '../resources'
import { createTownsfolkLayer, type TownsfolkSceneHandle } from './townsfolk'
import { person } from '../../world3d/build'

vi.mock('../../world3d/build', () => ({ person: vi.fn(async () => {
  const root = new T.Group()
  root.add(new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial()))
  return { root, mixer: new T.AnimationMixer(root), actions: {}, cur: 'idle', fake: true }
}) }))

function canvasStub() {
  vi.stubGlobal('document', { createElement: () => ({
    width: 0, height: 0, getContext: () => ({
      clearRect() {}, measureText() { return { width: 80 } }, beginPath() {}, roundRect() {}, fill() {}, stroke() {}, fillText() {},
    }),
  }) })
}
const settle = async () => { for (let i = 0; i < 40; i++) await Promise.resolve() }

describe('pool da praça', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks() })
  it('atualiza no minuto exato, reutiliza rigs e etiquetas inclusive após cruzar dias/qualidade', async () => {
    canvasStub()
    let date = new Date(2026, 11, 5, 9), handle: TownsfolkSceneHandle | null = null
    const scene = new T.Scene(), owned = new RegionResources(), camera = new T.PerspectiveCamera()
    owned.add(scene)
    const layer = await createTownsfolkLayer(ALTSTADT, scene, owned, async () => null, new T.Texture(), {
      getDate: () => date, onTownsfolkReady: h => { handle = h },
      onTownsfolkDisposed: h => { if (handle === h) handle = null },
    })
    const frame = (high = false) => {
      layer.update(ALTSTADT.spawns.home, .016)
      layer.render(camera, ALTSTADT.spawns.home, high ? 'alta' : 'leve', false, 'noite')
    }
    frame()
    const morning = handle!.snapshot().visible.map(p => p.id)
    const created = vi.mocked(person).mock.calls.length
    const children = scene.children.length
    date = new Date(2026, 11, 5, 20, 30); frame()
    await settle(); frame()
    expect(handle!.snapshot().visible.map(p => p.id)).not.toEqual(morning)
    expect(scene.children.length).toBe(children)
    expect(person).toHaveBeenCalledTimes(created)
    date = new Date(2026, 11, 5, 21, 44); frame(); await settle(); frame()
    expect(handle!.snapshot().visible.some(p => p.id === 'lukas-baier')).toBe(true)
    date = new Date(2026, 11, 5, 21, 45); frame(); await settle(); frame()
    expect(handle!.snapshot().visible.some(p => p.id === 'lukas-baier')).toBe(false)
    date = new Date(2026, 11, 7, 9); frame(true); await settle(); frame(true)
    const high = handle!.snapshot().poolSize
    expect(high).toBeLessThanOrEqual(12)
    frame(false); await settle(); frame(false)
    expect(handle!.snapshot().visible.length).toBeLessThanOrEqual(6)
    expect(handle!.snapshot().poolSize).toBe(high)
    owned.dispose()
    expect(handle).toBeNull()
    expect(scene.children.length).toBe(0)
  })

  it('descarta um rig que termina de carregar após o dispose da região', async () => {
    canvasStub()
    const scene = new T.Scene(), owned = new RegionResources(), camera = new T.PerspectiveCamera()
    owned.add(scene)
    const layer = await createTownsfolkLayer(ALTSTADT, scene, owned, async () => null, new T.Texture(), {
      getDate: () => new Date(2026, 11, 5, 9),
    })
    let release: (rig: Awaited<ReturnType<typeof person>>) => void
    vi.mocked(person).mockImplementationOnce(() => new Promise(r => { release = r }))
    layer.render(camera, ALTSTADT.spawns.home, 'alta', false, 'manha')
    owned.dispose()
    const root = new T.Group()
    const geo = new T.BoxGeometry(), mat = new T.MeshStandardMaterial()
    const spy = vi.spyOn(geo, 'dispose'), spyMat = vi.spyOn(mat, 'dispose')
    root.add(new T.Mesh(geo, mat))
    release!({ root, mixer: new T.AnimationMixer(root), actions: {}, cur: 'idle', fake: true })
    await settle()
    expect(spy).toHaveBeenCalledOnce()
    expect(spyMat).toHaveBeenCalledOnce()
    expect(scene.children.length).toBe(0)
  })
})
