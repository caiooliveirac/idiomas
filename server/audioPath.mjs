// Caminho público /audio/<xx>/… só com html, json e mp3 (D-76).
// O nome do arquivo é a chave de cache: não substitua um mp3 publicado.
export function resolveAudio(pathname) {
  if (typeof pathname !== 'string' || pathname.includes('\0') || pathname.includes('\\')) return null
  let p = pathname
  try { p = decodeURIComponent(pathname) }
  catch { return null }
  if (p.includes('\0') || p.includes('\\')) return null
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1)
  const m = /^\/audio\/([a-z]{2})(?:\/(.*))?$/.exec(p)
  if (!m) return null
  const rest = m[2] || 'index.html'
  const parts = rest.split('/')
  if (parts.some(s => !s || s === '.' || s === '..' || s.startsWith('.'))) return null
  const file = parts.at(-1)
  if (!/^[a-z0-9][a-z0-9-]*\.(mp3|html|json)$/.test(file)) return null
  if (parts.slice(0, -1).some(s => !/^[a-z0-9][a-z0-9-]*$/.test(s))) return null
  return `${m[1]}/${parts.join('/')}`
}
