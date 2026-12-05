import { describe, expect, it } from 'vitest'
import { cleanBondWorld, emptyWorld } from '../rpg/bonds'
import { createNavigation, AVATAR_RADIUS } from './navigation'
import { distance, localPoint, regionObstacles, type Obstacle, type Point } from './region'
import { ALTSTADT } from './regions/de-altstadt'
import { SAINT_CLAIRE } from './regions/fr-saint-claire'
import { presentes, regionSpots, registerPresenceSource } from './presence'
import {
  agoraDoJogo,
  cleanWorldClock,
  esperarParaFaixa,
  faseDoDia,
  formatarHoraJogo,
  registrarConversaMorador,
  saudacaoMorador,
} from './townsfolkState'

const D = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min, 0, 0)

function insideObstacle(p: Point, o: Obstacle): boolean {
  if (o.shape === 'circle') return distance(p, o.center) < o.radius + AVATAR_RADIUS
  const l = localPoint(o.bounds, p)
  return Math.abs(l.x) < o.bounds.width / 2 + AVATAR_RADIUS && Math.abs(l.z) < o.bounds.depth / 2 + AVATAR_RADIUS
}

describe('presença determinística de moradores no mundo 3D', () => {
  it('mostra conjuntos diferentes na praça às 09:00 e às 20:30 de um dia de feira', () => {
    // Sábado 05/12/2026: dia de Münstermarkt pela manhã e ronda do guarda-noturno à noite.
    const manha = presentes('de-altstadt', D(2026, 12, 5, 9, 0), 8)
    const noite = presentes('de-altstadt', D(2026, 12, 5, 20, 30), 8)

    expect(manha.length).toBeGreaterThanOrEqual(4)
    expect(noite.length).toBeGreaterThanOrEqual(4)

    const idsManha = new Set(manha.map(p => p.id))
    const idsNoite = new Set(noite.map(p => p.id))
    expect([...idsManha]).not.toEqual([...idsNoite])

    // Na Münsterplatz propriamente dita, a turma da manhã (feirantes/fregueses) não se sobrepõe à da noite.
    const pracaManha = manha.filter(p => p.placeId === 'muensterplatz').map(p => p.id)
    const pracaNoite = noite.filter(p => p.placeId === 'muensterplatz').map(p => p.id)
    expect(pracaManha.length).toBeGreaterThanOrEqual(3)
    expect(pracaNoite.length).toBeGreaterThanOrEqual(3)
    expect(pracaNoite).toContain('cidade-res-ruf')
    for (const id of pracaNoite) expect(pracaManha).not.toContain(id)

    // Quinta-feira à noite traz frequentadores do Stammtisch (Weinstube) além da praça.
    const quintaNoite = presentes('de-altstadt', D(2026, 12, 3, 20, 30), 12)
    expect(quintaNoite.some(p => p.placeId === 'weinstube')).toBe(true)
  })

  it('mantém todos os pontos de de-altstadt dentro da região, livres de obstáculos e sem colidir com residentes fixos', () => {
    const nav = createNavigation(ALTSTADT)
    const obstacles = regionObstacles(ALTSTADT)
    const spots = regionSpots('de-altstadt')
    expect(spots.length).toBeGreaterThanOrEqual(16)

    const halfW = ALTSTADT.size.width / 2 - AVATAR_RADIUS
    const halfD = ALTSTADT.size.depth / 2 - AVATAR_RADIUS

    for (const { placeId, spot } of spots) {
      expect(Math.abs(spot.at.x), `${placeId}:${spot.id} x`).toBeLessThanOrEqual(halfW)
      expect(Math.abs(spot.at.z), `${placeId}:${spot.id} z`).toBeLessThanOrEqual(halfD)
      expect(nav.walkable(spot.at), `${placeId}:${spot.id} walkable`).toBe(true)
      expect(obstacles.some(o => insideObstacle(spot.at, o)), `${placeId}:${spot.id} obstacle`).toBe(false)
      expect(distance(spot.at, ALTSTADT.spawns.home), `${placeId}:${spot.id} home`).toBeGreaterThanOrEqual(1.6)
      for (const res of ALTSTADT.residents) {
        expect(distance(spot.at, res.at), `${placeId}:${spot.id} vs ${res.id}`).toBeGreaterThanOrEqual(1.5)
      }
    }

    // Sem sobreposição entre vagas distintas.
    for (let i = 0; i < spots.length; i++) {
      for (let j = i + 1; j < spots.length; j++) {
        expect(distance(spots[i].spot.at, spots[j].spot.at), `${spots[i].spot.id} vs ${spots[j].spot.id}`).toBeGreaterThanOrEqual(1.5)
      }
    }
  })

  it('é determinístico por id e mantém aparência e posição estáveis dentro da faixa', () => {
    const a = presentes('de-altstadt', D(2026, 12, 5, 9, 0), 8)
    const b = presentes('de-altstadt', D(2026, 12, 5, 9, 0), 8)
    expect(a).toEqual(b)

    // Às 09:30 o mesmo conjunto continua nas mesmas vagas e com as mesmas cores/variantes.
    const depois = presentes('de-altstadt', D(2026, 12, 5, 9, 30), 8)
    expect(depois.map(p => [p.id, p.slotId, p.at, p.colors, p.scale]))
      .toEqual(a.map(p => [p.id, p.slotId, p.at, p.colors, p.scale]))

    // Aparências variadas entre moradores diferentes.
    const shirts = new Set(a.map(p => p.colors.Shirt))
    expect(shirts.size).toBeGreaterThan(1)
  })

  it('respeita o limite pedido e devolve lista vazia para regiões sem tabela', () => {
    const d = D(2026, 12, 5, 9, 0)
    expect(presentes('de-altstadt', d, 0)).toEqual([])
    expect(presentes('de-altstadt', d, -3)).toEqual([])
    expect(presentes('de-altstadt', d, 3).length).toBeLessThanOrEqual(3)
    expect(presentes('de-altstadt', d, 6).length).toBeLessThanOrEqual(6)
    expect(presentes('de-altstadt', d, 12).length).toBeGreaterThan(6)

    expect(presentes(SAINT_CLAIRE.id, d, 8)).toEqual([])
    expect(presentes('de-landstrasse', d, 8)).toEqual([])
    expect(presentes('regiao-inexistente', d, 8)).toEqual([])
  })

  it('permite encaixar uma fonte externa (t1) sem alterar o algoritmo de vagas', () => {
    registerPresenceSource('de-altstadt', () => [
      { id: 't1-teste', name: 'Frau Test', rolePt: 'visitante', placeId: 'muensterplatz', activityPt: 'na praça' },
    ])
    try {
      const list = presentes('de-altstadt', D(2026, 12, 5, 9, 0), 6)
      expect(list).toHaveLength(1)
      expect(list[0].id).toBe('t1-teste')
      expect(list[0].placeId).toBe('muensterplatz')
    } finally {
      registerPresenceSource('de-altstadt', null)
    }
  })
})

describe('relógio do jogo e memória de conversa com moradores', () => {
  it('avança entre manhã, tarde e noite mantendo o dia do jogo e serializa limpo', () => {
    const real = D(2026, 12, 5, 8, 15)
    let clock = cleanWorldClock(null)
    expect(formatarHoraJogo(agoraDoJogo(clock, real))).toBe('08h15')

    clock = esperarParaFaixa(clock, 'manha', real)
    expect(formatarHoraJogo(agoraDoJogo(clock, real))).toBe('09h00')
    expect(faseDoDia(agoraDoJogo(clock, real))).toBe('manha')

    clock = esperarParaFaixa(clock, 'tarde', real)
    expect(formatarHoraJogo(agoraDoJogo(clock, real))).toBe('15h00')
    expect(faseDoDia(agoraDoJogo(clock, real))).toBe('tarde')

    clock = esperarParaFaixa(clock, 'noite', real)
    expect(formatarHoraJogo(agoraDoJogo(clock, real))).toBe('20h30')
    expect(faseDoDia(agoraDoJogo(clock, real))).toBe('noite')

    const reloaded = cleanWorldClock(JSON.parse(JSON.stringify(clock)))
    expect(formatarHoraJogo(agoraDoJogo(reloaded, real))).toBe('20h30')
  })

  it('muda a saudação após registrar conversa e persiste ao recarregar os vínculos', () => {
    const d = D(2026, 12, 5, 20, 30)
    const ruf = presentes('de-altstadt', d, 8).find(p => p.id === 'cidade-res-ruf')!
    expect(ruf).toBeTruthy()

    const w0 = emptyWorld()
    const g1 = saudacaoMorador(ruf, d, w0)
    expect(g1.jaConversou).toBe(false)
    expect(g1.de.length).toBeGreaterThan(10)
    expect(g1.pt.length).toBeGreaterThan(10)

    const w1 = registrarConversaMorador(w0, ruf, d)
    const reloaded = cleanBondWorld(JSON.parse(JSON.stringify(w1)))
    const g2 = saudacaoMorador(ruf, d, reloaded)
    expect(g2.jaConversou).toBe(true)
    expect(g2.de).not.toBe(g1.de)
    expect(g2.memoriaPt).toBeTruthy()
  })
})
