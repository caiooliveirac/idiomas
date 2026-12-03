// Geometria pura (sem DOM): caixas das primitivas, relações espaciais e máscaras normalizadas.
import type { Box, Mask, Prim, Rel } from './types'

export function primBox(p: Prim): Box {
  switch (p[0]) {
    case 'r': return { x: p[1], y: p[2], w: p[3], h: p[4] }
    case 'c': return { x: p[1] - p[3], y: p[2] - p[3], w: 2 * p[3], h: 2 * p[3] }
    case 'e': return { x: p[1] - p[3], y: p[2] - p[4], w: 2 * p[3], h: 2 * p[4] }
    case 'l': { const sw = (p[6] ?? 3) / 2; const x = Math.min(p[1], p[3]) - sw, y = Math.min(p[2], p[4]) - sw; return { x, y, w: Math.abs(p[3] - p[1]) + 2 * sw, h: Math.abs(p[4] - p[2]) + 2 * sw } }
    case 'p': { const pts = parsePoints(p[1]); const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]); const x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y } }
  }
}
export function parsePoints(s: string): [number, number][] {
  const n = String(s).trim().split(/[\s,]+/).map(Number)
  const out: [number, number][] = []
  for (let i = 0; i + 1 < n.length; i += 2) out.push([n[i], n[i + 1]])
  return out
}
export function union(boxes: Box[]): Box {
  if (!boxes.length) return { x: 0, y: 0, w: 0, h: 0 }
  const x1 = Math.min(...boxes.map(b => b.x)), y1 = Math.min(...boxes.map(b => b.y))
  const x2 = Math.max(...boxes.map(b => b.x + b.w)), y2 = Math.max(...boxes.map(b => b.y + b.h))
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }
}
export const shapesBox = (s: Prim[]) => union(s.map(primBox))
const cx = (b: Box) => b.x + b.w / 2, cy = (b: Box) => b.y + b.h / 2
const xOverlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x))
const yOverlap = (a: Box, b: Box) => Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

/**
 * A relação declarada é verdadeira no desenho? Regras simples e explícitas, para que uma cena
 * gerada pelo Claude não diga "o gato está em cima da mesa" com o gato desenhado no chão.
 * `tol` é a folga em unidades da tela.
 */
export function relationHolds(a: Box, rel: Rel, b: Box, tol = 12): boolean {
  const insideX = cx(a) >= b.x && cx(a) <= b.x + b.w
  switch (rel) {
    case 'on': return insideX && a.y + a.h >= b.y - tol && a.y + a.h <= b.y + Math.max(tol, b.h * 0.5) && cy(a) < cy(b)
    case 'under': return insideX && a.y >= b.y + Math.min(b.h * 0.15, 20) && a.y + a.h <= b.y + b.h + tol
    case 'in': return insideX && cy(a) >= b.y && cy(a) <= b.y + b.h && a.w <= b.w + tol && a.h <= b.h + tol
    case 'above': return a.y + a.h <= b.y + tol && (xOverlap(a, b) > 0 || insideX)
    case 'left_of': return a.x + a.w <= b.x + tol + Math.min(a.w, b.w) * 0.2 && cx(a) < cx(b)
    case 'right_of': return a.x >= b.x + b.w - tol - Math.min(a.w, b.w) * 0.2 && cx(a) > cx(b)
    case 'next_to': {
      const gap = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w))
      return gap <= Math.max(60, tol) && yOverlap(a, b) > 0 && !(insideX && Math.abs(cy(a) - cy(b)) < 1 && a.w === b.w)
    }
  }
}

// ---------- máscaras (0–1) ----------
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
/** Arrasto de (x0,y0) a (x1,y1) em qualquer direção → caixa normalizada dentro da imagem. */
export function dragBox(x0: number, y0: number, x1: number, y1: number): Box {
  const ax = clamp01(Math.min(x0, x1)), ay = clamp01(Math.min(y0, y1))
  const bx = clamp01(Math.max(x0, x1)), by = clamp01(Math.max(y0, y1))
  return { x: ax, y: ay, w: bx - ax, h: by - ay }
}
/** O IOE descarta máscaras com ≤ 0,01 % da área; aqui o mínimo é 0,04 % (dedo no celular gera riscos minúsculos). */
export const MIN_AREA = 0.0004
export const bigEnough = (b: Box) => b.w * b.h >= MIN_AREA && b.w > 0.005 && b.h > 0.005
/** Move/redimensiona mantendo a máscara dentro da imagem. */
export function moveBox(b: Box, dx: number, dy: number): Box {
  return { ...b, x: clamp01(Math.min(1 - b.w, b.x + dx)), y: clamp01(Math.min(1 - b.h, b.y + dy)) }
}
export function resizeBox(b: Box, x1: number, y1: number): Box {
  const w = Math.max(0.01, clamp01(x1) - b.x), h = Math.max(0.01, clamp01(y1) - b.y)
  return { ...b, w: Math.min(w, 1 - b.x), h: Math.min(h, 1 - b.y) }
}
export function hitMask(masks: Mask[], x: number, y: number): Mask | undefined {
  for (let i = masks.length - 1; i >= 0; i--) {
    const m = masks[i]
    if (m.shape === 'ellipse') {
      const rx = m.w / 2, ry = m.h / 2, dx = (x - m.x - rx) / rx, dy = (y - m.y - ry) / ry
      if (dx * dx + dy * dy <= 1) return m
    } else if (x >= m.x && x <= m.x + m.w && y >= m.y && y <= m.y + m.h) return m
  }
}
/**
 * Grupos como os ordinais do Anki: máscaras sem grupo (g ≤ 0) recebem primeiro os números que faltam
 * na sequência e depois os seguintes; grupos existentes são mantidos (o card continua o mesmo).
 * Com `used` (maior grupo que já existiu no conjunto), números de grupos apagados NÃO são reaproveitados:
 * assim um card apagado não "ressuscita" com outra resposta e o histórico FSRS de outro objeto.
 */
export function assignGroups(masks: Mask[], used?: number): Mask[] {
  const have = new Set(masks.filter(m => m.g > 0).map(m => m.g))
  const max = Math.max(0, used || 0, ...have)
  const missing: number[] = []
  if (used === undefined) for (let i = 1; i <= max; i++) if (!have.has(i)) missing.push(i)
  let next = max + 1
  return masks.map(m => m.g > 0 ? m : { ...m, g: missing.length ? missing.shift()! : next++ })
}
export const groupsOf = (masks: Mask[]) => [...new Set(masks.map(m => m.g))].sort((a, b) => a - b)

// ---------- toque na cena ----------
const inBox = (b: Box, x: number, y: number, pad = 0) => x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad
/**
 * Qual objeto o toque quis dizer. `hit` é o objeto cujo desenho está sob o dedo (DOM), se houver.
 * - Fundo: o menor objeto num raio de `pad` (18 unidades ≈ 9 px a 390 px de largura).
 * - Em cima de um objeto grande: se um objeto pelo menos 6× menor está a até `near` unidades, ele ganha.
 *   Sem isso, a maçã sobre a mesa ou a chave ao lado do abajur quase não se acertam no celular (W07, falha 3 do Handoff).
 */
export function pickTarget(boxes: Record<string, Box>, x: number, y: number, hit?: string | null, pad = 18, near = 10): string | null {
  const area = (b: Box) => Math.max(1, b.w * b.h)
  if (hit && boxes[hit]) {
    const ha = area(boxes[hit])
    const small = Object.entries(boxes).filter(([k, b]) => k !== hit && area(b) * 6 <= ha && inBox(b, x, y, near)).sort((a, b) => area(a[1]) - area(b[1]))[0]
    return small ? small[0] : hit
  }
  const c = Object.entries(boxes).filter(([, b]) => inBox(b, x, y, pad)).sort((a, b) => area(a[1]) - area(b[1]))[0]
  return c ? c[0] : null
}
