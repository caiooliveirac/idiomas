import * as T from 'three'
import { describe, expect, it } from 'vitest'
import { ALTSTADT } from '../../../lib/world/regions/de-altstadt'
import { addressSeed, building } from './buildings'
import { geometry, placement } from './paint'
import { propModel, propSign } from './props'
import { terrain } from './terrain'

describe('kit procedural da Münsterplatz', () => {
  it('monta todas as fachadas com volume, placa, alturas finitas e receitas estáveis por endereço', () => {
    const signatures = new Set<string>()
    for (const lot of ALTSTADT.lots) {
      const create = () => building(lot, addressSeed(lot.id))
      const a = create(), b = create()
      const part = (design: typeof a) => geometry([...design.piece.body, ...design.roof.body, ...design.piece.detail, ...design.roof.detail])
      const ga = part(a), gb = part(b)
      const positions = ga.getAttribute('position').array
      expect(positions.length, lot.id).toBeGreaterThan(100)
      expect(Array.from(positions).every(Number.isFinite), lot.id).toBe(true)
      expect(gb.getAttribute('position').array, lot.id).toEqual(positions)
      expect(gb.getAttribute('color').array, lot.id).toEqual(ga.getAttribute('color').array)
      ga.computeBoundingBox()
      const bounds = ga.boundingBox!
      expect(bounds.max.y, lot.id).toBeGreaterThan(a.signY)
      expect(a.peak, lot.id).toBeGreaterThanOrEqual(bounds.max.y - .25)
      expect(a.signY, lot.id).toBeGreaterThan(2.2)
      expect(a.signZ, lot.id).toBeGreaterThan(lot.bounds.depth / 2)
      const colors = ga.getAttribute('color').array
      // Combina família, silhueta e pigmento. Fachadas vizinhas não são clones.
      const signature = [positions.length, bounds.max.x, bounds.max.y, colors[0], colors[1], colors[2]].join(':')
      expect(signatures.has(signature), lot.id).toBe(false)
      signatures.add(signature)
      ga.dispose(); gb.dispose()
    }
  })

  it('preserva o marco dominante e uma flecha realmente vazada, não uma pirâmide opaca', () => {
    const church = ALTSTADT.lots.find(l => l.id === 'muenster')!
    const design = building(church, addressSeed(church.id))
    const otherPeaks = ALTSTADT.lots.filter(l => l.id !== church.id).map(l => building(l, addressSeed(l.id)).peak)
    expect(design.peak).toBeGreaterThan(Math.max(...otherPeaks) * 1.5)
    const roof = geometry(design.roof.body)
    const ray = new T.Raycaster(new T.Vector3(0, design.peak - 2, -15), new T.Vector3(0, 0, 1))
    const mesh = new T.Mesh(roof, new T.MeshBasicMaterial({ side: T.DoubleSide }))
    // Muitas aberturas entre barras: pelo menos um raio atravessa a seção superior.
    expect([-.43, -.31, -.17, .13, .27, .49].some(x => {
      ray.ray.origin.x = x
      return ray.intersectObject(mesh).length === 0
    })).toBe(true)
    roof.dispose(); mesh.material.dispose()
  })

  it('solda a borda da praça e o relevo mais barato sem frestas', () => {
    const { core, sides } = terrain(ALTSTADT)
    const meshPoints = (mesh: T.Mesh, axis: 'x' | 'z', line: number) => {
      const p = mesh.geometry.getAttribute('position')
      const points = new Set<string>()
      for (let i = 0; i < p.count; i++) {
        if (Math.abs((axis === 'x' ? p.getX(i) : p.getZ(i)) - line) > .001) continue
        points.add([p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v*1000)).join(':'))
      }
      return points
    }
    const w = ALTSTADT.size.width/2, d = ALTSTADT.size.depth/2
    for (const side of [-1,1]) {
      const [lateral, far] = sides.slice(side===-1?0:2, side===-1?2:4)
      expect(meshPoints(lateral,'x',side*w)).toEqual(meshPoints(core,'x',side*w))
      const seam = new Set([...meshPoints(core,'z',side*d), ...meshPoints(sides[0],'z',side*d), ...meshPoints(sides[2],'z',side*d)])
      expect(meshPoints(far,'z',side*d)).toEqual(seam)
    }
    for(const mesh of [core,...sides]) mesh.geometry.dispose()
    for(const material of new Set([core.material,...sides.map(mesh=>mesh.material)])) {
      (material as T.MeshLambertMaterial).map?.dispose(); material.dispose()
    }
  })

  it('produz barracas e parada com placa e colisão coerente com bases; Bächle é raso', () => {
    const props = ALTSTADT.props.filter(p => p.id.startsWith('markt-') || p.id === 'haltestelle' || p.id === 'baechle')
    for (const prop of props) {
      const kind = prop.appearance.light.split('/').at(-1)!
      const recipe = propModel(kind, addressSeed(prop.id))
      expect(recipe.body.length, prop.id).toBeGreaterThan(10)
      const geo = geometry(recipe.body, placement({ x: 0, z: 0 }, 0, 0, prop.scale || 1))
      geo.computeBoundingBox()
      const bounds = geo.boundingBox!
      if (prop.id === 'baechle') {
        expect(bounds.max.y).toBeLessThan(.08)
        expect(bounds.max.z - bounds.min.z).toBeGreaterThan(12)
        expect(prop.obstacle).toBeUndefined()
      } else {
        expect(propSign(prop), prop.id).toBeDefined()
        const obstacle = prop.obstacle!
        expect(obstacle.shape).toBe('box')
        if (obstacle.shape === 'box') {
          // Toldos podem sobressair em altura; bases, pilares e balcões ficam na caixa.
          const points = geo.getAttribute('position')
          for (let i=0; i<points.count; i++) if (points.getY(i) < 1.8) {
            expect(Math.abs(points.getX(i)), prop.id).toBeLessThanOrEqual(obstacle.bounds.width/2+.04)
            expect(Math.abs(points.getZ(i)), prop.id).toBeLessThanOrEqual(obstacle.bounds.depth/2+.04)
          }
        }
      }
      geo.dispose()
    }
  })
})
