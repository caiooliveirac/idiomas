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

function createSoftBokehTexture() {
  const c = document.createElement('canvas')
  c.width = 32
  c.height = 32
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 15)
  g.addColorStop(0, 'rgba(255, 244, 206, 0.85)')
  g.addColorStop(0.45, 'rgba(255, 230, 168, 0.32)')
  g.addColorStop(1, 'rgba(255, 224, 152, 0.0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 32, 32)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

export function createPaintedHorizon(panoramaTex: T.Texture, _bokehTex?: T.Texture) {
  const root = new T.Group()

  // Cilindro panorâmico curvo atrás da fileira norte de fachadas (céu azul-damasco, Floresta Negra e Freiburger Münster)
  const arcSpan = Math.PI * 1.18
  const geo = new T.CylinderGeometry(42, 42, 22, 36, 1, true, Math.PI - arcSpan / 2 + 0.04, arcSpan)
  geo.scale(-1, 1, 1)
  const mat = new T.MeshBasicMaterial({
    map: panoramaTex,
    color: new T.Color('#fff5e6'),
    fog: false,
    depthWrite: false,
    toneMapped: false,
  })
  const backdrop = new T.Mesh(geo, mat)
  backdrop.position.set(0, 4.6, -2)
  backdrop.renderOrder = -10
  root.add(backdrop)

  // Plano de paralaxe intermediário com o Freiburger Münster alinhado no vão e acima dos telhados
  // entre a Apotheke (x=0) e a Bäckerei Hug (x=7.5), visível já na câmera inicial!
  const munsterMat = new T.MeshBasicMaterial({
    map: panoramaTex,
    color: new T.Color('#fff5e6'),
    fog: false,
    depthWrite: true,
    toneMapped: false,
  })
  const munsterPlane = new T.Mesh(
    new T.PlaneGeometry(26, 10.5),
    munsterMat,
  )
  // A torre gótica fica em u ≈ 0.695 da pintura (+5.07m a leste do centro) → x ≈ +4.55 no vão entre Apotheke e Bäckerei
  munsterPlane.position.set(-0.55, 1.75, -23.8)
  munsterPlane.renderOrder = -8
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
  backSky.position.set(0, 6.2, 4)
  backSky.renderOrder = -11
  root.add(backSky)

  // Poeira dourada suave (textura radial própria sem pontos duros)
  const softBokeh = createSoftBokehTexture()
  const moteCount = 36
  const motePositions = new Float32Array(moteCount * 3)
  const moteSeeds = new Float32Array(moteCount)
  for (let i = 0; i < moteCount; i++) {
    const a = (i * 2.39996) % (Math.PI * 2)
    const r = 4.0 + (i % 12) * 1.25
    motePositions[i * 3] = Math.cos(a) * r
    motePositions[i * 3 + 1] = 1.8 + (i % 7) * 0.52
    motePositions[i * 3 + 2] = Math.sin(a) * r - 3.5
    moteSeeds[i] = i * 0.71
  }
  const moteGeo = new T.BufferGeometry()
  moteGeo.setAttribute('position', new T.BufferAttribute(motePositions, 3))
  const moteMat = new T.PointsMaterial({
    map: softBokeh,
    color: '#ffe8ae',
    size: 0.34,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const motes = new T.Points(moteGeo, moteMat)
  root.add(motes)

  let time = 0
  return {
    root,
    dispose() {
      softBokeh.dispose()
      munsterMat.dispose()
    },
    update(dt: number, phase: DayPhase) {
      time += dt
      const tint = SKY_TINT[phase]
      mat.color.copy(tint)
      munsterMat.color.copy(tint)
      backMat.color.copy(tint).multiplyScalar(0.92)
      moteMat.opacity = phase === 'noite' ? 0.22 : 0.30
      moteMat.color.set(phase === 'noite' ? '#ffe099' : '#fff0be')

      const p = moteGeo.getAttribute('position') as T.BufferAttribute
      for (let i = 0; i < moteCount; i++) {
        const s = moteSeeds[i]
        const baseY = 1.4 + (i % 7) * 0.55
        p.setY(i, baseY + Math.sin(time * 0.75 + s) * 0.28)
      }
      p.needsUpdate = true
    },
  }
}
