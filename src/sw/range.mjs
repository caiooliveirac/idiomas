// Um único intervalo HTTP, com extremos inclusivos.
export function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim())
  if (!match || !size) return null
  const [, first, last] = match
  if (!first) {
    const suffix = Number(last)
    return suffix > 0 ? { start: Math.max(0, size - suffix), end: size - 1 } : null
  }
  const start = Number(first)
  const end = last ? Math.min(Number(last), size - 1) : size - 1
  return start <= end ? { start, end } : null
}
