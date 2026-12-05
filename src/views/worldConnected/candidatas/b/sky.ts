// Horizonte pintado em paralaxe com o Freiburger Münster + Floresta Negra
// e partículas de poeira dourada ao sol (linguagem HD-2D Octopath / diorama).
import * as T from 'three'
import type { DayPhase } from '../../visual/render'

const SKY_TINT: Record<DayPhase, T.Color> = {
  manha: new T.Color('#f4f6ff'),
  tarde: new T.Color('#fff4e4'),
  entardecer: new T.Color('#f0a888'),
  noite: new T.Color('#2c3c68'),
}

export function createPaintedHorizon(panoramaTex: T.Texture, bokehTex: T.Texture) {
  const root = new T.Group()

  // Cilindro panorâmico curvo atrás da fileira norte de fachadas (céu azul-damasco, Floresta Negra e Freiburger Münster)
  const arcSpan = Math.PI * 1.18
  const geo = new T.CylinderGeometry(42, 42, 24, 36, 1, true, Math.PI - arcSpan / 2 + 0.04, arcSpan)
  geo.scale(-1, 1, 1)
  const mat = new T.MeshBasicMaterial({
    map: panoramaTex,
    color: new T.Color('#fff5e6'),
    fog: false,
    depthWrite: false,
    toneMapped: false,
  })
  const backdrop = new T.Mesh(geo, mat)
  backdrop.position.set(0, 6.4, -2)
  backdrop.renderOrder = -10
  root.add(backdrop)

  // Plano de paralaxe intermediário com o Freiburger Münster alinhado no vão entre Apotheke e Bäckerei Hug!
  const munsterPlane = new T.Mesh(
    new T.PlaneGeometry(34, 19),
    mat,
  )
  munsterPlane.position.set(-1.5, 5.2, -32)
  munsterPlane.renderOrder = -9
  root.add(munsterPlane)

  // Silhueta suave complementar nas costas (+z) caso o jogador gire a câmera 180°
  const backGeo = new T.CylinderGeometry(58, 58, 28, 28, 1, true, -arcSpan / 2, arcSpan)
  backGeo.scale(-1, 1, 1)
  const backMat = new T.MeshBasicMaterial({
    map: panoramaTex,
    color: new T.Color('#e8e4d8'),
    fog: true,
    depthWrite: false,
    toneMapped: false,
  })
  const backSky = new T.Mesh(backGeo, backMat)
  backSky.position.set(0, 7.6, 4)
  backSky.renderOrder = -11
  root.add(backSky)

  // Poeira dourada suave (textura radial bokeh, sem pontos quadrados!)
  const moteCount = 48
  const motePositions = new Float32Array(moteCount * 3)
  const moteSeeds = new Float32Array(moteCount)
  for (let i = 0; i < moteCount; i++) {
    const a = (i * 2.39996) % (Math.PI * 2)
    const r = 3.5 + (i % 14) * 1.25
    motePositions[i * 3] = Math.cos(a) * r
    motePositions[i * 3 + 1] = 1.6 + (i % 8) * 0.55
    motePositions[i * 3 + 2] = Math.sin(a) * r - 3.5
    moteSeeds[i] = i * 0.71
  }
  const moteGeo = new T.BufferGeometry()
  moteGeo.setAttribute('position', new T.BufferAttribute(motePositions, 3))
  const moteMat = new T.PointsMaterial({
    map: bokehTex,
    color: '#ffe6a8',
    size: 0.24,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const motes = new T.Points(moteGeo, moteMat)
  root.add(motes)

  let time = 0
  return {
    root,
    update(dt: number, phase: DayPhase) {
      time += dt
      const tint = SKY_TINT[phase]
      mat.color.copy(tint)
      backMat.color.copy(tint).multiplyScalar(0.92)
      moteMat.opacity = phase === 'noite' ? 0.35 : 0.58
      moteMat.color.set(phase === 'noite' ? '#ffe099' : '#fff0be')

      const p = moteGeo.getAttribute('position') as T.BufferAttribute
      for (let i = 0; i < moteCount; i++) {
        const s = moteSeeds[i]
        const baseY = 0.8 + (i % 9) * 0.58
        p.setY(i, baseY + Math.sin(time * 0.8 + s) * 0.32)
      }
      p.needsUpdate = true
    },
  }
}
