import { distance, localPoint, regionObstacles, type Obstacle, type Point, type RegionDef } from './region'

export const AVATAR_RADIUS = 0.35
export const CELL_SIZE = 0.5
const STEP = 0.15
const NEIGHBORS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]

function segmentHitsCircle(a: Point, b: Point, center: Point, radius: number) {
  const dx = b.x - a.x, dz = b.z - a.z
  const len = dx * dx + dz * dz
  const t = len ? Math.max(0, Math.min(1, ((center.x - a.x) * dx + (center.z - a.z) * dz) / len)) : 0
  return Math.hypot(a.x + t * dx - center.x, a.z + t * dz - center.z) < radius
}

function segmentHitsRect(a: Point, b: Point, halfX: number, halfZ: number) {
  let near = 0, far = 1
  for (const [start, end, extent] of [[a.x, b.x, halfX], [a.z, b.z, halfZ]]) {
    const delta = end - start
    if (delta === 0) {
      if (Math.abs(start) > extent) return false
      continue
    }
    const lo = (-extent - start) / delta, hi = (extent - start) / delta
    near = Math.max(near, Math.min(lo, hi))
    far = Math.min(far, Math.max(lo, hi))
    if (near > far) return false
  }
  return true
}

/** Segmento varrido pelo disco do avatar. A dilatação da caixa preserva os cantos arredondados. */
function hits(a: Point, b: Point, obstacle: Obstacle) {
  const r = AVATAR_RADIUS
  if (obstacle.shape === 'circle') return segmentHitsCircle(a, b, obstacle.center, obstacle.radius + r)
  const box = obstacle.bounds, x = box.width / 2, z = box.depth / 2
  const p = localPoint(box, a), q = localPoint(box, b)
  if (Math.min(p.x, q.x) > x + r || Math.max(p.x, q.x) < -x - r ||
      Math.min(p.z, q.z) > z + r || Math.max(p.z, q.z) < -z - r) return false
  if (segmentHitsRect(p, q, x + r, z) || segmentHitsRect(p, q, x, z + r)) return true
  return [-x, x].some(cx => [-z, z].some(cz => segmentHitsCircle(p, q, { x: cx, z: cz }, r)))
}

type QueueEntry = { cell: number; score: number }
class MinQueue {
  private readonly items: QueueEntry[] = []

  push(entry: QueueEntry) {
    const items = this.items
    let i = items.length
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (items[parent].score <= entry.score) break
      items[i] = items[parent]
      i = parent
    }
    items[i] = entry
  }

  pop() {
    const items = this.items, first = items[0], tail = items.pop()
    if (!items.length) return first
    let i = 0
    while (i * 2 + 1 < items.length) {
      let child = i * 2 + 1
      if (items[child + 1]?.score < items[child].score) child++
      if (items[child].score >= tail.score) break
      items[i] = items[child]
      i = child
    }
    items[i] = tail
    return first
  }
}

export function createNavigation(region: RegionDef) {
  const { width, depth } = region.size
  const obstacles = regionObstacles(region)
  const nx = Math.floor(width / CELL_SIZE), nz = Math.floor(depth / CELL_SIZE)
  const minX = -nx * CELL_SIZE / 2, minZ = -nz * CELL_SIZE / 2
  const size = nx * nz
  const inMap = ({ x, z }: Point) => Math.abs(x) <= width / 2 - AVATAR_RADIUS && Math.abs(z) <= depth / 2 - AVATAR_RADIUS
  const clear = (a: Point, b: Point) => inMap(a) && inMap(b) && !obstacles.some(o => hits(a, b, o))
  const walkable = (p: Point) => clear(p, p)
  const point = (cell: number): Point => ({
    x: minX + (cell % nx + 0.5) * CELL_SIZE,
    z: minZ + (Math.floor(cell / nx) + 0.5) * CELL_SIZE,
  })
  const free = new Uint8Array(size)
  for (let i = 0; i < size; i++) free[i] = Number(walkable(point(i)))
  const cellX = (x: number) => Math.floor((x - minX) / CELL_SIZE)
  const cellZ = (z: number) => Math.floor((z - minZ) / CELL_SIZE)
  const valid = (x: number, z: number) => x >= 0 && x < nx && z >= 0 && z < nz && free[z * nx + x] === 1

  // Supercover da grade. Ao cruzar um canto, verifica também as duas células ortogonais.
  function gridClear(a: Point, b: Point) {
    let x = cellX(a.x), z = cellZ(a.z)
    const endX = cellX(b.x), endZ = cellZ(b.z)
    const dx = b.x - a.x, dz = b.z - a.z, sx = Math.sign(dx), sz = Math.sign(dz)
    const stepX = dx ? CELL_SIZE / Math.abs(dx) : Infinity
    const stepZ = dz ? CELL_SIZE / Math.abs(dz) : Infinity
    let tx = dx ? (minX + (x + Number(sx > 0)) * CELL_SIZE - a.x) / dx : Infinity
    let tz = dz ? (minZ + (z + Number(sz > 0)) * CELL_SIZE - a.z) / dz : Infinity
    if (!valid(x, z)) return false
    while (x !== endX || z !== endZ) {
      if (x === endX) tx = Infinity
      if (z === endZ) tz = Infinity
      if (Math.abs(tx - tz) < 1e-9) {
        if (!valid(x + sx, z) || !valid(x, z + sz)) return false
        x += sx; z += sz; tx += stepX; tz += stepZ
      } else if (tx < tz) { x += sx; tx += stepX }
      else { z += sz; tz += stepZ }
      if (!valid(x, z)) return false
    }
    return true
  }

  function nearby(p: Point, radius: number) {
    const cells: { cell: number; d: number }[] = []
    for (let z = Math.max(0, cellZ(p.z - radius)); z <= Math.min(nz - 1, cellZ(p.z + radius)); z++) {
      for (let x = Math.max(0, cellX(p.x - radius)); x <= Math.min(nx - 1, cellX(p.x + radius)); x++) {
        if (!valid(x, z)) continue
        const cell = z * nx + x, d = distance(p, point(cell))
        if (d <= radius) cells.push({ cell, d })
      }
    }
    return cells.sort((a, b) => a.d - b.d)
  }

  function search(from: Point, goals: { cell: number; d: number }[]) {
    const todo = new MinQueue(), costs = new Float64Array(size).fill(Infinity)
    const parent = new Int32Array(size).fill(-2), closed = new Uint8Array(size)
    const goalRanks = new Map(goals.map(({ cell }, rank) => [cell, rank]))
    const preferred = point(goals[0].cell)
    const estimate = (cell: number) => distance(point(cell), preferred)
    for (const { cell, d } of nearby(from, CELL_SIZE * 2)) {
      if (!clear(from, point(cell))) continue
      costs[cell] = d
      parent[cell] = -1
      todo.push({ cell, score: d + estimate(cell) })
    }
    let reached = -1
    for (let entry = todo.pop(); entry; entry = todo.pop()) {
      const { cell } = entry
      if (closed[cell]) continue
      closed[cell] = 1
      const rank = goalRanks.get(cell)
      if (rank !== undefined && (reached < 0 || rank < goalRanks.get(reached))) reached = cell
      if (rank === 0) break
      const x = cell % nx, z = Math.floor(cell / nx), at = point(cell)
      for (const [dx, dz] of NEIGHBORS) {
        if (!valid(x + dx, z + dz) || (dx && dz && (!valid(x + dx, z) || !valid(x, z + dz)))) continue
        const next = (z + dz) * nx + x + dx
        const cost = costs[cell] + (dx && dz ? Math.SQRT2 : 1) * CELL_SIZE
        if (closed[next] || cost >= costs[next] || !clear(at, point(next))) continue
        costs[next] = cost
        parent[next] = cell
        todo.push({ cell: next, score: cost + estimate(next) })
      }
    }
    const route: Point[] = []
    for (let cell = reached; cell >= 0; cell = parent[cell]) route.push(point(cell))
    return route.reverse()
  }

  /** A* seguido de suavização. Alvos bloqueados ou fora do mapa podem ajustar até snap metros. */
  function path(from: Point, to: Point, snap = 1.5): Point[] | null {
    if (!walkable(from) || !Number.isFinite(to.x) || !Number.isFinite(to.z)) return null
    const exact = walkable(to)
    if (exact && clear(from, to) && gridClear(from, to)) return [to]
    const goals = nearby(to, exact ? CELL_SIZE * 2 : snap)
      .filter(({ cell }) => !exact || clear(point(cell), to))
    if (!goals.length) return null
    const route = search(from, goals)
    if (!route.length) return null
    if (exact) route.push(to)
    const result: Point[] = []
    let at = from
    for (let i = 0; i < route.length;) {
      let next = i + 1
      while (next < route.length && clear(at, route[next]) && gridClear(at, route[next])) next++
      at = route[next - 1]
      result.push(at)
      i = next
    }
    return result
  }

  /** Movimento curto e varrido, com deslizamento em um eixo quando bate em parede. */
  function move(from: Point, delta: Point): Point {
    const steps = Math.ceil(Math.hypot(delta.x, delta.z) / STEP)
    let at = from
    for (let i = 0; i < steps; i++) {
      const target = { x: at.x + delta.x / steps, z: at.z + delta.z / steps }
      if (clear(at, target)) { at = target; continue }
      const x = { x: target.x, z: at.z }, z = { x: at.x, z: target.z }
      if (clear(at, x)) at = x
      if (clear(at, z)) at = z
    }
    return at
  }

  return { path, move, walkable, clear }
}

export type Navigation = ReturnType<typeof createNavigation>
