export function inViewport(canvas: HTMLCanvasElement) {
  const bounds = canvas.getBoundingClientRect()
  return bounds.bottom > 0 && bounds.top < innerHeight
}

/** Trecho entre a câmera e o jogador em que postes/árvores podem atrapalhar a leitura da cena. */
export function occludesView(ax: number, az: number, bx: number, bz: number, x: number, z: number, radius: number) {
  const vx = bx - ax, vz = bz - az, length2 = vx * vx + vz * vz || 1
  const u = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / length2))
  return u < 0.9 && Math.hypot(ax + vx * u - x, az + vz * u - z) < radius
}

export const TARGET_FRAME_SECONDS = 0.034
export const frameStep = (elapsed: number) => Math.min(0.05, elapsed)

export function observeCanvas(canvas: HTMLCanvasElement, changed: (visible: boolean) => void) {
  const observer = typeof IntersectionObserver === 'undefined' ? null :
    new IntersectionObserver(entries => changed(entries.some(entry => entry.isIntersecting)))
  observer?.observe(canvas)
  return () => observer?.disconnect()
}
