// Módulo de navegador para o ensaio da #150. Importa o mesmo three.js que a Campanha.
import * as T from 'three'
import { ALTSTADT, LANDSTRASSE } from '../../src/lib/world/regions/de-altstadt'
import { heightAt, type Point } from '../../src/lib/world/region'
import { DE_WORLD } from '../../src/lib/world/worlds'
import { prototypeFactory } from '../../src/views/worldConnected/prototype'
import type { RegionVisual } from '../../src/views/worldConnected/engine'

type Mode = 'leve' | 'alta'
type Profile = { width: number; height: number; dpr: number; touch: boolean }
type View = { point: Point; target: [number, number, number]; offset: [number, number, number] }

function textureBytes(scene: T.Scene) {
  const textures = new Set<T.Texture>()
  function include(value: unknown) {
    if ((value as T.Texture | null)?.isTexture) textures.add(value as T.Texture)
  }
  include(scene.background)
  include(scene.environment)
  scene.traverse(object => {
    const mesh = object as T.SkinnedMesh
    if (mesh.isSkinnedMesh) include(mesh.skeleton.boneTexture)
    if (mesh.material) {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const material of materials) Object.values(material).forEach(include)
    }
  })
  let bytes = 0
  for (const texture of textures) {
    if (texture.isCompressedTexture) {
      for (const level of texture.mipmaps) bytes += level.data.byteLength
    } else {
      const { width, height } = texture.image || {}
      if (width && height) bytes += width * height * (texture.type === T.HalfFloatType ? 8 : 4) * (texture.generateMipmaps ? 4 / 3 : 1)
    }
  }
  return Math.ceil(bytes)
}

export async function createShot(before: boolean, profile: Profile) {
  const regions = new Map([[ALTSTADT.id, ALTSTADT], [LANDSTRASSE.id, LANDSTRASSE]])
  const canvas = document.querySelector('canvas')!
  const renderer = new T.WebGLRenderer({ canvas, antialias: before && !profile.touch, preserveDrawingBuffer: true })
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.AgXToneMapping
  renderer.info.autoReset = false
  const factory = before
    ? prototypeFactory(regions, new Map([[ALTSTADT.id, DE_WORLD]]))
    : (await import('../../src/views/worldConnected/visual/index')).worldVisualFactory(regions, renderer)
  const gl = renderer.getContext()
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  const description = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)

  let visual: RegionVisual
  return {
    renderer: description,
    async start(mode: Mode) {
      visual?.dispose()
      renderer.setPixelRatio(Math.min(profile.dpr, mode === 'alta' ? 1.5 : 1))
      renderer.setSize(profile.width, profile.height, false)
      const signal = new AbortController().signal
      const variant = before ? 'local' : mode === 'alta' ? 'high' : 'light'
      // As duas fábricas têm preparações distintas. Para o ensaio são sempre usadas em pares.
      const paired = factory as typeof factory & { mount(region: typeof ALTSTADT, data: unknown, signal: AbortSignal): Promise<RegionVisual> }
      visual = await paired.mount(ALTSTADT, await factory.prepare(ALTSTADT, variant, signal), signal)
    },
    async measure(view: View, mode: Mode, measure: boolean, reduced: boolean) {
      const eye = new T.PerspectiveCamera(profile.touch ? 38 : 34, profile.width / profile.height, 0.1, 125)
      eye.position.set(...view.target).add(new T.Vector3(...view.offset))
      eye.lookAt(...view.target)
      const pose = { ...view.point, y: heightAt(ALTSTADT, view.point), yaw: Math.PI, speed: 0 }
      const pixel = new Uint8Array(4)
      const counts: [number, number][] = []
      function render(dt: number) {
        renderer.info.reset()
        visual.update(pose, null, dt)
        if (visual.render) visual.render(eye, mode, reduced)
        else renderer.render(visual.scene, eye)
        gl.finish()
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
        counts.push([renderer.info.render.calls, renderer.info.render.triangles])
      }
      const raf = () => new Promise<number>(resolve => requestAnimationFrame(resolve))
      for (let i = 0; i < 4; i++) { await raf(); render(1 / 60) }
      visual.scene.traverse(object => {
        const light = object as T.DirectionalLight
        if (light.isDirectionalLight) light.shadow.needsUpdate = true
      })
      render(0)
      const [drawCallsComSombra, triangulosComSombra] = counts.at(-1)!
      counts.length = 0
      const times = []
      const start = await raf()
      let now = start
      do {
        const next = await raf()
        times.push(next - now)
        now = next
        render(0)
      } while (measure && (now - start < 1900 || times.length < 5))
      times.sort((a, b) => a - b)
      const quantile = (q: number) => times[Math.ceil(q * times.length) - 1]
      return {
        fps: measure ? +(times.length * 1000 / (now - start)).toFixed(2) : null,
        p50Ms: measure ? +quantile(0.5).toFixed(2) : null,
        p95Ms: measure ? +quantile(0.95).toFixed(2) : null,
        quadros: times.length,
        drawCalls: Math.max(...counts.map(c => c[0])), triangulos: Math.max(...counts.map(c => c[1])),
        drawCallsComSombra, triangulosComSombra,
        geometrias: renderer.info.memory.geometries, texturas: renderer.info.memory.textures,
        texturaBytesEstimados: textureBytes(visual.scene),
        canvas: [canvas.width, canvas.height],
      }
    },
    jpeg() {
      const surface = document.createElement('canvas')
      surface.width = profile.width
      surface.height = profile.height
      surface.getContext('2d')!.drawImage(canvas, 0, 0, profile.width, profile.height)
      return surface.toDataURL('image/jpeg', 0.87).split(',')[1]
    },
    dispose() {
      visual?.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
