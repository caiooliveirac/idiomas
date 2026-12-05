// Caminho público /world/… (W21, D-85): modelos, texturas e manifests do mundo 3D.
// Um tipo novo na biblioteca (ex.: as peles .webp das peças da issue #138) entra aqui uma vez só:
// a extensão liberada e o content-type saem da mesma tabela, então não dá para liberar sem tipo nem tipar sem liberar.
export const WORLD_TYPES = {
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ktx2': 'image/ktx2',
  '.hdr': 'image/vnd.radiance',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
}

/** `/world/hd/people/parts/skins/x.webp` → `hd/people/parts/skins/x.webp`; null se o caminho ou o tipo não servem. */
export function resolveWorld(pathname) {
  if (typeof pathname !== 'string' || !pathname.startsWith('/world/')) return null
  let rel
  try { rel = decodeURIComponent(pathname.slice('/world/'.length)) }
  catch { return null }
  if (!rel || rel.includes('\0') || rel.includes('\\')) return null
  const parts = rel.split('/')
  if (parts.some(s => !s || s === '.' || s === '..' || s.startsWith('.'))) return null
  const dot = rel.lastIndexOf('.')
  if (dot < 0 || !Object.hasOwn(WORLD_TYPES, rel.slice(dot).toLowerCase())) return null
  return rel
}

export function worldType(rel) {
  return WORLD_TYPES[rel.slice(rel.lastIndexOf('.')).toLowerCase()] || 'application/octet-stream'
}
