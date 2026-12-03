// Palácio da memória experimental: rota pelos objetos de uma cena (como o KMind Palace: vizinho mais próximo a partir
// da porta e 2-opt para desfazer cruzamentos) e 1 palavra difícil por locus.
import type { Card } from '../fsrs'
import type { Palace, Scene } from './types'
import { shapesBox } from './geometry'

const center = (s: Scene, k: string) => { const b = shapesBox(s.objects.find(o => o.k === k)!.shapes); return [b.x + b.w / 2, b.y + b.h / 2] as const }
const dist = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1])
const pathLen = (pts: (readonly number[])[]) => pts.slice(1).reduce((t, p, i) => t + dist(pts[i], p), 0)

/** Ordem de visita: começa no objeto mais à esquerda e embaixo (a "porta"), vai ao mais próximo, depois 2-opt. */
export function autoRoute(s: Scene): string[] {
  // loci precisam ser lugares distintos: objeto que está em cima/dentro/embaixo de outro divide o locus com ele e sai da rota
  const nested = new Set(s.relations.filter(r => r.rel === 'on' || r.rel === 'in' || r.rel === 'under').map(r => r.a))
  const keys = s.objects.map(o => o.k).filter(k => !nested.has(k))
  if (keys.length < 3) return keys
  const c = new Map(keys.map(k => [k, center(s, k)]))
  const door = (k: string) => c.get(k)![0] - 0.3 * c.get(k)![1]   // mais à esquerda e mais embaixo
  const start = [...keys].sort((a, b) => door(a) - door(b) || a.localeCompare(b))[0]
  const route = [start], left = new Set(keys.filter(k => k !== start))
  while (left.size) {
    const cur = c.get(route[route.length - 1])!
    const next = [...left].sort((a, b) => dist(cur, c.get(a)!) - dist(cur, c.get(b)!) || a.localeCompare(b))[0]
    route.push(next); left.delete(next)
  }
  let improved = true
  while (improved) {
    improved = false
    for (let i = 1; i < route.length - 1; i++) for (let j = i + 1; j < route.length; j++) {
      const cand = [...route.slice(0, i), ...route.slice(i, j + 1).reverse(), ...route.slice(j + 1)]
      if (pathLen(cand.map(k => c.get(k)!)) + 1e-9 < pathLen(route.map(k => c.get(k)!))) { route.splice(0, route.length, ...cand); improved = true }
    }
  }
  return route
}

/** As palavras mais difíceis (mais esquecidas, menor estabilidade), sem cards visuais e sem repetir lema. */
export function hardestCards(cards: Card[], n: number): Card[] {
  const seen = new Set<string>()
  return cards.filter(c => !c.vis && c.state && c.state !== 'new')
    .sort((a, b) => (b.lapses || 0) - (a.lapses || 0) || (a.S || 0) - (b.S || 0) || a.created - b.created)
    .filter(c => { const k = c.lemma.toLocaleLowerCase(); if (seen.has(k)) return false; seen.add(k); return true })
    .slice(0, n)
}

export function buildPalace(s: Scene, lang: string, cards: Card[], now: number): Palace {
  const route = autoRoute(s), words = hardestCards(cards, route.length)
  return { scene: s.id, lang, created: now, walks: 0, stops: words.map((c, i) => ({ o: route[i], card: c.id, word: c.lemma, ...(c.pt ? { pt: c.pt } : {}) })) }
}
