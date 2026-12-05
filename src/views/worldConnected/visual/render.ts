import * as T from 'three'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js'
import { faseDaHoraDecimal } from '../../../lib/world/townsfolkState'
import type { Point, RegionDef } from '../../../lib/world/region'

export type Quality = 'alta' | 'leve'
export type DayPhase = 'manha' | 'tarde' | 'entardecer' | 'noite'

export interface DayAtmosphere {
  phase: DayPhase
  sky: string
  fog: string
  fogNear: number
  fogFar: number
  sunColor: string
  sunIntensity: number
  sunOffset: readonly [number, number, number]
  hemiSky: string
  hemiGround: string
  hemiIntensity: number
  envIntensity: number
  lampGlow: number
  castOpacity: number
}

const blendHex = (a: string, b: string, t: number) =>
  '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString()

/** Atmosfera (sol, céu, neblina e postes) derivada da hora do jogo, sem luzes dinâmicas extras no Leve. */
export function dayAtmosphere(hour: number, palette: RegionDef['palette']): DayAtmosphere {
  const h = ((hour % 24) + 24) % 24
  if (h >= 6 && h < 12) {
    return {
      phase: 'manha',
      sky: blendHex(palette.sky, '#cde6f2', 0.30),
      fog: blendHex(palette.fog, '#d9e8e0', 0.25),
      fogNear: 32, fogFar: 98,
      sunColor: '#fff2d2', sunIntensity: 2.45, sunOffset: [18, 22, 13],
      hemiSky: '#eef6fa', hemiGround: '#987d63', hemiIntensity: 1.18,
      envIntensity: 0.44, lampGlow: 0, castOpacity: 0.42,
    }
  }
  if (h >= 12 && h < 17) {
    return {
      phase: 'tarde',
      sky: palette.sky, fog: palette.fog,
      fogNear: 30, fogFar: 95,
      sunColor: palette.sun, sunIntensity: 2.50, sunOffset: [-16, 24, 15],
      hemiSky: '#e9f0e8', hemiGround: '#92745d', hemiIntensity: 1.13,
      envIntensity: 0.42, lampGlow: 0, castOpacity: 0.42,
    }
  }
  if (h >= 17 && h < 19.5) {
    return {
      phase: 'entardecer',
      sky: '#c6978d', fog: '#c7a08c',
      fogNear: 26, fogFar: 86,
      sunColor: '#ffba78', sunIntensity: 1.95, sunOffset: [-24, 12, 14],
      hemiSky: '#f0be96', hemiGround: '#735a4e', hemiIntensity: 0.96,
      envIntensity: 0.34, lampGlow: 0.55, castOpacity: 0.28,
    }
  }
  // Noite: céu e neblina azul-noturno com luz de lua e hemisfério generoso para manter leitura no celular.
  return {
    phase: 'noite',
    sky: '#1b2944', fog: '#233350',
    fogNear: 26, fogFar: 88,
    sunColor: '#9cbaf0', sunIntensity: 1.15, sunOffset: [-14, 22, 12],
    hemiSky: '#7a9cd2', hemiGround: '#63564c', hemiIntensity: 0.98,
    envIntensity: 0.28, lampGlow: 1, castOpacity: 0.12,
  }
}

export function lighting(scene: T.Scene, palette: RegionDef['palette']) {
  const hemisphere = new T.HemisphereLight('#e9f0e8', '#92745d', 1.13)
  const sun = new T.DirectionalLight(palette.sun, 2.50)
  const offset = new T.Vector3(-16, 24, 15)
  const axis = new T.Vector3(), right = new T.Vector3(), up = new T.Vector3()
  const syncAxes = () => {
    axis.copy(offset).normalize()
    right.set(0, 1, 0).cross(axis).normalize()
    up.copy(axis).cross(right)
  }
  syncAxes()
  sun.position.copy(offset)
  sun.castShadow = true
  sun.shadow.intensity = 0.79
  sun.shadow.bias = -0.00024
  sun.shadow.normalBias = 0.058
  sun.shadow.radius = 1.75
  sun.shadow.autoUpdate = false
  const shadowCamera = sun.shadow.camera
  Object.assign(shadowCamera, { left: -18, right: 18, bottom: -18, top: 18, near: 0.5, far: 71 })
  shadowCamera.updateProjectionMatrix()
  scene.add(hemisphere, sun, sun.target)

  const center = new T.Vector3(), snapped = new T.Vector3(), origin = new T.Vector3()
  let x = Infinity, z = Infinity, resolution = 0
  let applied: DayAtmosphere = dayAtmosphere(14, palette)
  let currentPhase: DayPhase | null = null

  return (at: Point, enabled: boolean, hour = 14) => {
    const phase = faseDaHoraDecimal(hour)
    if (phase !== currentPhase) {
      const nextAtmo = dayAtmosphere(hour, palette)
      currentPhase = nextAtmo.phase
      applied = nextAtmo
      hemisphere.color.set(nextAtmo.hemiSky)
      hemisphere.groundColor.set(nextAtmo.hemiGround)
      hemisphere.intensity = nextAtmo.hemiIntensity
      sun.color.set(nextAtmo.sunColor)
      sun.intensity = nextAtmo.sunIntensity
      offset.set(...nextAtmo.sunOffset)
      syncAxes()
      sun.position.copy(sun.target.position).add(offset)
      if (scene.fog instanceof T.Fog) {
        scene.fog.color.set(nextAtmo.fog)
        scene.fog.near = nextAtmo.fogNear
        scene.fog.far = nextAtmo.fogFar
      }
      scene.environmentIntensity = nextAtmo.envIntensity
      x = Infinity // força atualização da sombra quando o sol muda de posição
    }
    sun.castShadow = enabled
    if (!enabled) {
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null }
      resolution = 0
      return applied
    }
    const size = 2048
    const nextX = Math.round(at.x / 4) * 4, nextZ = Math.round(at.z / 4) * 4
    if (size === resolution && nextX === x && nextZ === z) return applied
    if (size !== resolution) {
      sun.shadow.map?.dispose()
      sun.shadow.map = null
      sun.shadow.mapSize.set(size, size)
      resolution = size
    }
    const step = 36 / size
    x = nextX; z = nextZ
    origin.set(x, 0, z)
    const project = (a: T.Vector3) => Math.round(origin.dot(a) / step) * step
    center.copy(origin).addScaledVector(right, project(right) - origin.dot(right))
    snapped.copy(center).addScaledVector(up, project(up) - origin.dot(up))
    sun.target.position.copy(snapped)
    sun.position.copy(snapped).add(offset)
    sun.shadow.needsUpdate = true
    return applied
  }
}

function smaaPipeline(renderer: T.WebGLRenderer) {
  const options = { type: T.HalfFloatType, samples: 0 }
  const sceneTarget = new T.WebGLRenderTarget(1, 1, options)
  const aaTarget = new T.WebGLRenderTarget(1, 1, { ...options, depthBuffer: false })
  const smaa = new SMAAPass(), output = new OutputPass()
  const bufferSize = new T.Vector2()
  output.renderToScreen = true
  return {
    render(scene: T.Scene, camera: T.Camera) {
      renderer.getDrawingBufferSize(bufferSize)
      const { x: w, y: h } = bufferSize
      if (sceneTarget.width !== w || sceneTarget.height !== h) {
        sceneTarget.setSize(w, h)
        aaTarget.setSize(w, h)
        smaa.setSize(w, h)
      }
      renderer.setRenderTarget(sceneTarget)
      renderer.render(scene, camera)
      smaa.render(renderer, aaTarget, sceneTarget, 0, false)
      output.render(renderer, sceneTarget, aaTarget, 0, false)
    },
    dispose() {
      smaa.dispose()
      output.dispose()
      sceneTarget.dispose()
      aaTarget.dispose()
    },
  }
}

export function regionalRender(renderer: T.WebGLRenderer, scene: T.Scene) {
  const canFilter = renderer.extensions.has('EXT_color_buffer_float')
  let post: ReturnType<typeof smaaPipeline> | undefined
  return {
    render(camera: T.Camera, quality: Quality, directional: boolean) {
      renderer.shadowMap.enabled = directional
      renderer.shadowMap.type = T.PCFShadowMap
      if (quality === 'alta' && canFilter) {
        post ||= smaaPipeline(renderer)
        post.render(scene, camera)
      } else {
        if (post) { post.dispose(); post = undefined }
        renderer.render(scene, camera)
      }
    },
    dispose() {
      post?.dispose()
      renderer.shadowMap.enabled = false
    },
  }
}
