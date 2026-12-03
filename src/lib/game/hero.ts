// W08 · Ficha de personagem e mapa de territórios (fatia 4). Spec: docs/specs/W08-gamificacao.md (seção "Fatia 4").
//
// RPG por domínio (I-50, GM/askesis) sem pontos que medem volume: cada atributo do personagem é a fração de
// territórios conquistados na trilha (evidência, W08 fatia 2), e o posto vem do total de territórios, não de XP.
// [MELHORIA sobre Moodle Level Up XP (I-114, rejeitado): níveis por pontos premiam volume; aqui o nível só sobe
//  quando um território cai por evidência, e um território em patrulha não conta até ser retomado.]
// Mapa: [INSPIRADO EM: Retention Royale (Whitford et al. 2026), territórios conquistados num mapa] em colmeia, uma
// linha por trilha; a fronteira é o próximo território de cada trilha. Nada se compra: território só cai por evidência.
// Puro.

import type { Track } from './economy'
import type { TrackView, NodeState } from './tracks'

export const ATTR: Record<Track, { name: string; cls: string }> = {
  vocab: { name: 'Memória', cls: 'Memorista' },
  ouvir: { name: 'Ouvido', cls: 'Ouvinte' },
  ler: { name: 'Leitura', cls: 'Leitor' },
  falar: { name: 'Voz', cls: 'Orador' },
  escrever: { name: 'Pena', cls: 'Escriba' },
}

/** Postos por territórios conquistados (de 28 possíveis hoje). */
export const RANKS: { at: number; title: string }[] = [
  { at: 0, title: 'Recruta' }, { at: 1, title: 'Aprendiz' }, { at: 3, title: 'Viajante' }, { at: 6, title: 'Explorador' },
  { at: 10, title: 'Intérprete' }, { at: 15, title: 'Veterano' }, { at: 21, title: 'Mestre' }, { at: 28, title: 'Lenda' },
]

export interface Attr { id: Track; name: string; won: number; patrol: number; total: number; frac: number }
export interface Hero { attrs: Attr[]; won: number; total: number; rank: string; next: { title: string; need: number } | null; cls: string; weak: Attr | null }

export function hero(views: TrackView[]): Hero {
  const attrs: Attr[] = views.map(v => {
    const won = v.nodes.filter(n => n.state === 'won').length, patrol = v.nodes.filter(n => n.state === 'patrol').length
    return { id: v.id, name: ATTR[v.id].name, won, patrol, total: v.nodes.length, frac: v.nodes.length ? won / v.nodes.length : 0 }
  })
  const won = attrs.reduce((s, a) => s + a.won, 0), total = attrs.reduce((s, a) => s + a.total, 0)
  let ri = 0
  for (let i = 0; i < RANKS.length; i++) if (won >= RANKS[i].at) ri = i
  const nx = RANKS[ri + 1]
  const sorted = [...attrs].sort((a, b) => b.frac - a.frac || (a.id < b.id ? -1 : 1))
  const top = sorted[0], second = sorted[1]
  const cls = !top || top.won === 0 ? 'Sem classe ainda' : second && top.frac === second.frac ? 'Equilibrado' : ATTR[top.id].cls
  const weak = won === 0 ? null : [...attrs].sort((a, b) => a.frac - b.frac || (a.id < b.id ? -1 : 1))[0]
  return { attrs, won, total, rank: RANKS[ri].title, next: nx ? { title: nx.title, need: nx.at - won } : null, cls, weak }
}

export interface Hex { id: string; track: Track; label: string; state: NodeState; frontier: boolean; x: number; y: number; need: number; have: number; hint?: string }

/**
 * Colmeia com uma linha por trilha (hexágonos com o topo pontudo, linhas ímpares deslocadas meia célula).
 * `r` = raio do hexágono. Devolve as células e o tamanho do desenho.
 */
export function hexMap(views: TrackView[], r = 22): { hexes: Hex[]; w: number; h: number; rowY: Record<string, number> } {
  const dx = Math.sqrt(3) * r, dy = 1.5 * r, left = 92
  const hexes: Hex[] = [], rowY: Record<string, number> = {}
  let maxX = 0
  views.forEach((v, row) => {
    const y = r + 4 + row * dy, off = row % 2 ? dx / 2 : 0
    rowY[v.id] = y
    const fi = v.nodes.findIndex(n => n.state !== 'won')
    v.nodes.forEach((n, i) => {
      const x = left + dx / 2 + off + i * dx
      maxX = Math.max(maxX, x)
      hexes.push({ id: n.id, track: v.id, label: n.label, state: n.state, frontier: i === fi, x, y, need: n.need, have: n.have, hint: n.hint })
    })
  })
  return { hexes, w: Math.ceil(maxX + dx / 2 + 4), h: Math.ceil(r + 4 + (views.length - 1) * dy + r + 4), rowY }
}

/** Vértices de um hexágono pontudo centrado em (x, y). */
export const hexPoints = (x: number, y: number, r: number) =>
  Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 180 * (60 * i - 90); return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}` }).join(' ')
