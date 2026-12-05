import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { RegionResources } from '../resources'

/** O Worker tem seis primitivas sólidas da mesma pele. Preserva ossos e clipes e usa a cor no vértice. */
export function combineWorker(root: T.Object3D, resources: RegionResources) {
  const parts: T.SkinnedMesh<T.BufferGeometry, T.MeshStandardMaterial>[] = []
  root.traverse(node => {
    if ((node as T.SkinnedMesh).isSkinnedMesh) parts.push(node as typeof parts[number])
  })
  if (parts.length !== 6) return
  const [first] = parts
  if (!parts.every(part => part.parent === first.parent && part.matrix.equals(first.matrix) &&
    part.bindMatrix.equals(first.bindMatrix) && part.material.isMeshStandardMaterial &&
    part.skeleton.bones.every((bone, i) => bone === first.skeleton.bones[i]))) return

  const painted = parts.map(part => {
    const g = part.geometry.clone()
    const count = g.getAttribute('position').count
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) part.material.color.toArray(colors, i * 3)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    return g
  })
  const merged = mergeGeometries(painted)
  painted.forEach(g => g.dispose())
  if (!merged) return

  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 })
  const human = new T.SkinnedMesh(merged, material)
  human.name = first.name
  human.position.copy(first.position)
  human.quaternion.copy(first.quaternion)
  human.scale.copy(first.scale)
  human.bindMode = first.bindMode
  human.bind(first.skeleton, first.bindMatrix)
  human.frustumCulled = false
  first.parent.add(human)
  for (const part of parts) {
    part.removeFromParent()
    resources.add(part)
  }
}
