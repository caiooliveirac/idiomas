import { BufferAttribute, Vector3, type Mesh } from 'three'

/** gltfpack pode guardar metros como inteiros mais uma transformação no nó. */
export function bakeLindenMesh(mesh: Mesh) {
  const geometry = mesh.geometry.clone()
  // Converter antes de aplicar a matriz evita truncar a parte fracionária ou dar a volta em posições negativas.
  const axis = new Vector3()
  for (const name of ['position', 'normal']) {
    const attr = geometry.getAttribute(name)
    if (!attr) continue
    const values = new Float32Array(attr.count * 3)
    for (let i = 0; i < attr.count; i++) axis.fromBufferAttribute(attr, i).toArray(values, i * 3)
    geometry.setAttribute(name, new BufferAttribute(values, 3))
  }
  geometry.applyMatrix4(mesh.matrixWorld)
  geometry.computeBoundingBox()
  const bounds = geometry.boundingBox!
  const size = bounds.getSize(axis)
  if (Math.abs(bounds.min.y) > 0.16 || !(size.y > 4 && size.y < 6) || !(size.x < 5 && size.z < 5)) {
    geometry.dispose()
    throw new Error('A lindeira regional excede a escala do lote')
  }
  if (!geometry.hasAttribute('uv')) {
    const p = geometry.getAttribute('position'), uv = new Float32Array(p.count * 2)
    for (let i = 0; i < p.count; i++) {
      uv[2 * i] = p.getX(i) * 0.33 + p.getZ(i) * 0.29
      uv[2 * i + 1] = p.getY(i) * 0.32 + p.getZ(i) * 0.17
    }
    geometry.setAttribute('uv', new BufferAttribute(uv, 2))
  }
  return geometry
}
