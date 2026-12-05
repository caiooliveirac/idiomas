// Terreno híbrido pintado à mão (Protótipo B · HD-2D).
// Combina nossa textura de paralelepípedos pintados em guache (cobble-plaza.webp)
// no núcleo da praça com máscara suave para prado/estrada e anel ornamental em
// arenito vermelho ao redor da fonte central.
import * as T from 'three'
import type { RegionDef } from '../../../../lib/world/region'
import { landscapeHeight } from '../../visual/terrain'

export function createHybridTerrain(region: RegionDef, cobbleTex: T.Texture) {
  const { width, depth } = region.size
  const segX = Math.ceil(width / 2)
  const segZ = Math.ceil(depth / 2)

  // Núcleo navegável da praça com paralelepípedo pintado (alta densidade de UV para pedras nítidas de ~26 cm)
  const coreGeo = new T.PlaneGeometry(width, depth, segX, segZ).rotateX(-Math.PI / 2)
  const pos = coreGeo.getAttribute('position')
  const uv = coreGeo.getAttribute('uv')
  const colors = new Float32Array(pos.count * 3)
  const tmpCol = new T.Color()

  const plazaHalfW = 22.5
  const plazaHalfD = 18.5
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    pos.setY(i, landscapeHeight(region, x, z))
    // 1 tile de cobble = ~3.6m × 3.6m (pedras bem legíveis no diorama)
    uv.setXY(i, x / 3.6, z / 3.6)

    // Gradiente quente solar + transição suave para prado nos bordos da Altstadt
    const edge = Math.max(Math.abs(x) - plazaHalfW, Math.abs(z) - plazaHalfD)
    const grassMix = T.MathUtils.smoothstep(edge, -0.5, 4.2)
    // Anel ornamental sutil de arenito ao redor da fonte (r ≈ 5.6..6.5)
    const rFountain = Math.hypot(x, z)
    const ring = (1 - Math.abs(rFountain - 6.0) / 0.85)
    const ringAmt = Math.max(0, ring) * (1 - grassMix)

    // Iluminação pintada no vértice: centro mais quente, bordas levemente mais frias
    const warmCenter = 1.04 - Math.min(0.14, Math.hypot(x, z + 2) * 0.0045)
    tmpCol.setRGB(warmCenter, warmCenter * 0.985, warmCenter * 0.955)
    if (ringAmt > 0) {
      tmpCol.lerp(new T.Color('#c88d7c'), ringAmt * 0.42)
    }
    if (grassMix > 0) {
      // Transição suave para verde-sálvia quente nos arredores da cidade
      tmpCol.lerp(new T.Color('#788c52'), grassMix * 0.82)
    }
    colors[i * 3] = tmpCol.r
    colors[i * 3 + 1] = tmpCol.g
    colors[i * 3 + 2] = tmpCol.b
  }
  coreGeo.setAttribute('color', new T.BufferAttribute(colors, 3))
  coreGeo.computeVertexNormals()

  const cobbleMat = new T.MeshStandardMaterial({
    map: cobbleTex,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
  })
  const core = new T.Mesh(coreGeo, cobbleMat)
  core.receiveShadow = true

  // Faixa de entorno (prados suaves da Floresta Negra até o panorama do horizonte)
  const reach = 64
  const worldW = width + 2 * reach
  const worldD = depth + 2 * reach
  const meadowMat = new T.MeshStandardMaterial({
    color: '#768d54',
    roughness: 0.96,
    metalness: 0.0,
    vertexColors: true,
  })

  function outerPatch(pw: number, pd: number, ox: number, oz: number) {
    const g = new T.PlaneGeometry(pw, pd, Math.ceil(pw / 6), Math.ceil(pd / 6)).rotateX(-Math.PI / 2).translate(ox, 0, oz)
    const p = g.getAttribute('position')
    const vc = new Float32Array(p.count * 3)
    const c = new T.Color()
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i)
      const pz = p.getZ(i)
      p.setY(i, landscapeHeight(region, px, pz))
      const patch = 0.92 + 0.14 * Math.sin(px * 0.09) * Math.cos(pz * 0.11)
      c.setRGB(patch * 0.95, patch * 1.02, patch * 0.86)
      vc[i * 3] = c.r
      vc[i * 3 + 1] = c.g
      vc[i * 3 + 2] = c.b
    }
    g.setAttribute('color', new T.BufferAttribute(vc, 3))
    g.computeVertexNormals()
    const m = new T.Mesh(g, meadowMat)
    m.receiveShadow = true
    return m
  }

  const sides = [-1, 1].flatMap(side => [
    outerPatch(reach, depth, side * (width + reach) / 2, 0),
    outerPatch(worldW, reach, 0, side * (depth + reach) / 2),
  ])

  return { core, sides }
}
