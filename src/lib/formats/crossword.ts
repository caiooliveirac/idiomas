// Palavras cruzadas pequenas a partir dos cards. Porte livre da busca do LangTrainer (CrosswordModule.canPlace:
// letra igual ou célula vazia, vizinhos perpendiculares limpos, cabeças livres) com a colocação em grupos do
// h5p-crossword (palavra que não cabe vai para a rodada seguinte). Células são grafemas, então letras com
// acento combinante, hangul e kana ocupam uma célula só. RTL é só espelhar as colunas na hora de desenhar.
import { graphemes, normalize, shuffle } from './index'

export interface CwIn { id: string; answer: string; clue: string }
export interface CwWord { id: string; answer: string; cells: string[]; clue: string; row: number; col: number; across: boolean; n: number }
export interface Crossword { rows: number; cols: number; words: CwWord[]; left: CwIn[] }

const SIZE = 24

/** Grafemas comparáveis de uma resposta (sem espaços, minúsculas, sinais opcionais de ar/he fora). */
export const cwCells = (answer: string, lang: string) => graphemes(normalize(answer, lang).replace(/\s/g, ''), lang)

type Board = (string | null)[][]
const at = (b: Board, r: number, c: number) => (r < 0 || c < 0 || r >= SIZE || c >= SIZE ? null : b[r][c])

function canPlace(b: Board, cells: string[], r: number, c: number, across: boolean): number {
  const dr = across ? 0 : 1, dc = across ? 1 : 0
  if (r < 0 || c < 0 || r + dr * (cells.length - 1) >= SIZE || c + dc * (cells.length - 1) >= SIZE) return -1
  if (at(b, r - dr, c - dc) !== null || at(b, r + dr * cells.length, c + dc * cells.length) !== null) return -1
  let cross = 0
  for (let i = 0; i < cells.length; i++) {
    const rr = r + dr * i, cc = c + dc * i, cur = b[rr][cc]
    if (cur !== null) { if (cur !== cells[i]) return -1; cross++; continue }
    if (at(b, rr - dc, cc - dr) !== null || at(b, rr + dc, cc + dr) !== null) return -1
  }
  return cross === cells.length ? -1 : cross
}

function place(b: Board, cells: string[], r: number, c: number, across: boolean) {
  cells.forEach((ch, i) => { b[r + (across ? 0 : i)][c + (across ? i : 0)] = ch })
}

function attempt(items: { w: CwIn; cells: string[] }[]): { placed: Omit<CwWord, 'n'>[]; left: CwIn[] } {
  const b: Board = Array.from({ length: SIZE }, () => Array(SIZE).fill(null))
  const placed: Omit<CwWord, 'n'>[] = []
  const [first, ...rest] = items
  const r0 = Math.floor(SIZE / 2), c0 = Math.floor((SIZE - first.cells.length) / 2)
  place(b, first.cells, r0, c0, true)
  placed.push({ id: first.w.id, answer: first.w.answer, cells: first.cells, clue: first.w.clue, row: r0, col: c0, across: true })
  let group = rest, left: typeof rest = []
  while (group.length) {
    let progress = false
    left = []
    for (const it of group) {
      let best: { r: number; c: number; across: boolean; score: number } | null = null
      for (const p of placed) for (let i = 0; i < p.cells.length; i++) for (let j = 0; j < it.cells.length; j++) {
        if (p.cells[i] !== it.cells[j]) continue
        const across = !p.across
        const r = p.across ? p.row - j : p.row + i, c = p.across ? p.col + i : p.col - j
        const s = canPlace(b, it.cells, r, c, across)
        if (s > 0 && (!best || s > best.score)) best = { r, c, across, score: s }
      }
      if (best) { place(b, it.cells, best.r, best.c, best.across); placed.push({ id: it.w.id, answer: it.w.answer, cells: it.cells, clue: it.w.clue, row: best.r, col: best.c, across: best.across }); progress = true }
      else left.push(it)
    }
    if (!progress) break
    group = left
  }
  return { placed, left: left.map(x => x.w) }
}

/** Monta a melhor grade em algumas tentativas (mais palavras, depois menor área). */
export function buildCrossword(words: CwIn[], lang: string, tries = 12, seed = 7): Crossword | null {
  const items = words.map(w => ({ w, cells: cwCells(w.answer, lang) })).filter(x => x.cells.length >= 2 && x.cells.length <= 12)
  const uniq = items.filter((x, i) => items.findIndex(y => y.cells.join('') === x.cells.join('')) === i)
  if (uniq.length < 2) return null
  let best: Crossword | null = null, bestArea = Infinity
  for (let t = 0; t < tries; t++) {
    const order = t === 0 ? uniq.slice().sort((a, b) => b.cells.length - a.cells.length) : shuffle(uniq, seed + t)
    const { placed, left } = attempt(order)
    if (placed.length < 2) continue
    const r0 = Math.min(...placed.map(p => p.row)), c0 = Math.min(...placed.map(p => p.col))
    const r1 = Math.max(...placed.map(p => p.row + (p.across ? 0 : p.cells.length - 1))), c1 = Math.max(...placed.map(p => p.col + (p.across ? p.cells.length - 1 : 0)))
    const area = (r1 - r0 + 1) * (c1 - c0 + 1)
    if (!best || placed.length > best.words.length || (placed.length === best.words.length && area < bestArea)) {
      const norm = placed.map(p => ({ ...p, row: p.row - r0, col: p.col - c0 }))
        .sort((a, b) => a.row - b.row || a.col - b.col)
      // numeração clássica: por posição de início, leitura em linhas
      const starts: string[] = []
      const ws = norm.map(p => { const k = p.row + ':' + p.col; if (!starts.includes(k)) starts.push(k); return { ...p, n: starts.indexOf(k) + 1 } })
      best = { rows: r1 - r0 + 1, cols: c1 - c0 + 1, words: ws, left }
      bestArea = area
    }
    if (best.words.length === uniq.length && t >= 3) break
  }
  return best
}

/** Grade resolvida: célula → grafema esperado. */
export function solution(cw: Crossword): (string | null)[][] {
  const g: (string | null)[][] = Array.from({ length: cw.rows }, () => Array(cw.cols).fill(null))
  for (const w of cw.words) w.cells.forEach((ch, i) => { g[w.row + (w.across ? 0 : i)][w.col + (w.across ? i : 0)] = ch })
  return g
}
