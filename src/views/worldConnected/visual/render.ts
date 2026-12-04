import * as T from 'three'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js'
import type { Point, RegionDef } from '../../../lib/world/region'

export type Quality = 'alta' | 'leve'

export function lighting(scene: T.Scene, palette: RegionDef['palette']) {
  const hemisphere = new T.HemisphereLight('#e9f0e8', '#92745d', 1.13)
  const sun = new T.DirectionalLight(palette.sun, 2.50)
  const offset = new T.Vector3(-16, 24, 15)
  const axis = offset.clone().normalize()
  const right = new T.Vector3(0, 1, 0).cross(axis).normalize()
  const up = axis.clone().cross(right)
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
  return (at: Point, mode: Quality, reduced: boolean) => {
    sun.castShadow = !reduced
    if (reduced) {
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null }
      resolution = 0
      return
    }
    const size = mode === 'alta' ? 2048 : 1024
    const nextX = Math.round(at.x / 4) * 4, nextZ = Math.round(at.z / 4) * 4
    if (size === resolution && nextX === x && nextZ === z) return
    if (size !== resolution) {
      sun.shadow.map?.dispose()
      sun.shadow.map = null
      sun.shadow.mapSize.set(size, size)
      resolution = size
    }
    const step = 36 / size
    x = nextX; z = nextZ
    origin.set(x, 0, z)
    const project = (axis: T.Vector3) => Math.round(origin.dot(axis) / step) * step
    center.copy(origin).addScaledVector(right, project(right) - origin.dot(right))
    snapped.copy(center).addScaledVector(up, project(up) - origin.dot(up))
    sun.target.position.copy(snapped)
    sun.position.copy(snapped).add(offset)
    sun.shadow.needsUpdate = true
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
    render(camera: T.Camera, quality: Quality, reduced: boolean) {
      renderer.shadowMap.enabled = !reduced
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
