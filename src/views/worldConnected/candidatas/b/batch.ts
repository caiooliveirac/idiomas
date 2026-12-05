// Mesclagem estática de malhas por material (Protótipo B · HD-2D).
// Reduz centenas de peças arquitetônicas e de mobiliário a ~15-20 draw calls totais,
// mantendo o Protótipo B confortavelmente abaixo do orçamento de 80 draw calls no modo Leve.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

function prepareGeometry(raw: T.BufferGeometry, worldMatrix: T.Matrix4): T.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone()
  g.applyMatrix4(worldMatrix)
  if (!g.getAttribute('normal')) g.computeVertexNormals()
  // Garante presença uniforme de UV para mesclagem limpa entre peças do mesmo material
  if (!g.getAttribute('uv')) {
    const count = g.getAttribute('position').count
    g.setAttribute('uv', new T.BufferAttribute(new Float32Array(count * 2), 2))
  }
  // Remove atributos extras esporádicos (ex.: tangent) que impediriam mergeGeometries
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      g.deleteAttribute(key)
    }
  }
  return g
}

export function mergeStaticHierarchy(source: T.Object3D, exclude?: Set<T.Object3D>): T.Group {
  source.updateMatrixWorld(true)
  const buckets = new Map<T.Material, { geos: T.BufferGeometry[]; castShadow: boolean; receiveShadow: boolean }>()

  source.traverse(node => {
    if (exclude?.has(node)) return
    const mesh = node as T.Mesh
    if (!mesh.isMesh || !mesh.visible) return
    const mat = mesh.material
    if (Array.isArray(mat) || !mat.visible) return

    let bucket = buckets.get(mat)
    if (!bucket) {
      bucket = { geos: [], castShadow: false, receiveShadow: false }
      buckets.set(mat, bucket)
    }
    bucket.geos.push(prepareGeometry(mesh.geometry, mesh.matrixWorld))
    bucket.castShadow ||= mesh.castShadow
    bucket.receiveShadow ||= mesh.receiveShadow
  })

  const out = new T.Group()
  for (const [mat, bucket] of buckets.entries()) {
    const merged = mergeGeometries(bucket.geos, false)
    for (const g of bucket.geos) g.dispose()
    if (!merged) continue
    const mesh = new T.Mesh(merged, mat)
    mesh.castShadow = bucket.castShadow
    mesh.receiveShadow = bucket.receiveShadow
    out.add(mesh)
  }
  return out
}
