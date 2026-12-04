import type {
  AnimationMixer, BufferGeometry, DirectionalLight, InstancedMesh, Material, Object3D, Scene, ShaderMaterial,
  Skeleton, SkinnedMesh, Sprite, Texture,
} from 'three'
import type { Disposable } from './streaming'

/** Dono da montagem de uma região. Uma malha do kit e seus clones podem compartilhar os mesmos recursos. */
export class RegionResources {
  private readonly objects = new Set<Object3D>()
  private readonly mixers = new Set<AnimationMixer>()
  private readonly extras = new Set<Disposable>()
  private disposed = false

  add(object: Object3D) { this.objects.add(object) }
  animate(mixer: AnimationMixer | null) { if (mixer) this.mixers.add(mixer) }
  own(resource: Disposable) { this.extras.add(resource) }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    const geometries = new Set<BufferGeometry>(), materials = new Set<Material>()
    const textures = new Set<Texture>(), skeletons = new Set<Skeleton>()
    const bitmaps = new Set<ImageBitmap>()
    const shadows = new Set<Disposable>(), instances = new Set<InstancedMesh>()
    const texture = (value: unknown) => {
      if ((value as Texture | null)?.isTexture) textures.add(value as Texture)
    }
    for (const mixer of this.mixers) {
      mixer.stopAllAction()
      mixer.uncacheRoot(mixer.getRoot())
    }
    for (const object of this.objects) {
      object.traverse(node => {
        const mesh = node as SkinnedMesh
        const scene = node as Scene
        if ((node as InstancedMesh).isInstancedMesh) instances.add(node as InstancedMesh)
        if ((node as DirectionalLight).shadow) shadows.add((node as DirectionalLight).shadow)
        if (scene.isScene) { texture(scene.background); texture(scene.environment) }
        if (mesh.isSkinnedMesh) {
          skeletons.add(mesh.skeleton)
          // O skeleton é dono da própria boneTexture.
        }
        // Sprite usa uma geometria global do Three, fora do escopo da região.
        if (mesh.geometry && !(node as Sprite).isSprite) geometries.add(mesh.geometry)
        if (mesh.material) {
          for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) materials.add(mat)
        }
      })
      object.removeFromParent()
    }
    for (const mat of materials) {
      for (const value of Object.values(mat)) texture(value)
      const uniforms = (mat as ShaderMaterial).uniforms
      for (const { value } of Object.values(uniforms || {})) {
        if (Array.isArray(value)) value.forEach(texture)
        else texture(value)
      }
      mat.dispose()
    }
    for (const value of textures) {
      value.dispose()
      if (typeof ImageBitmap !== 'undefined') {
        const data = value.source?.data
        for (const image of Array.isArray(data) ? data : [data]) if (image instanceof ImageBitmap) bitmaps.add(image)
      }
    }
    for (const mesh of instances) mesh.dispose()
    for (const geometry of geometries) geometry.dispose()
    for (const skeleton of skeletons) skeleton.dispose()
    for (const bitmap of bitmaps) bitmap.close()
    for (const shadow of shadows) shadow.dispose()
    for (const resource of this.extras) resource.dispose()
    this.objects.clear()
    this.mixers.clear()
    this.extras.clear()
  }
}
