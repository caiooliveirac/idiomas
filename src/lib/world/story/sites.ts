// Conciliação física do roteiro #333 com o catálogo de lugares D-106.
// IDs lógicos do roteiro permanecem independentes dos endereços da planta.
import type { RegionDef, RegionResident } from '../region'
import { ondeEsta } from '../../rpg/routines'
import { RELOGIO_ESQUECIDO_PALCO as PLAN } from './relogio-esquecido'

export const FREIBURG = 'de-altstadt'
export const SAINT_CLAIRE = 'fr-saint-claire'
export const ARCHIVES = `${SAINT_CLAIRE}/fr-archives`
export const BIBLIOTHEQUE = `${SAINT_CLAIRE}/fr-bibliotheque`
export const BOULANGERIE = `${SAINT_CLAIRE}/fr-boulangerie`
export const WORKSHOP = `${FREIBURG}/werkstatt`
export const ANTIQUE = `${FREIBURG}/antiquariat`
export const READING_ROOM = `${FREIBURG}/antiquariat-archiv`
export const INN = `${FREIBURG}/gasthaus`
export const FAIR_DOOR = 'brandt-leseraum-porta'
export const FAIR_EXIT = 'saida-leseraum'

export function physicalRegion(local: string): string | undefined {
  const place = PLAN.locais[local]
  if (!place) return
  return place.interior ? `${place.regiao}/${place.interior}` : place.regiao
}

// A campainha é uma presença acessível, não um corpo na rua durante o sono.
export function residentAt(npc: string, region: string, now: Date): boolean {
  const p = ondeEsta(npc, now)
  if (npc === 'frau-sommer') return !!p?.trabalhando &&
    (p.lugar.id === 'werkstatt' ? region === WORKSHOP : p.lugar.id === 'muensterplatz' && region === FREIBURG)
  if (npc === 'herr-brandt') return !!p?.trabalhando &&
    (p.lugar.id === 'antiquariat' ? region === ANTIQUE : p.lugar.id === 'weinstube' ? region === INN : p.lugar.id === 'muensterplatz' && region === FREIBURG)
  if (npc === 'nadia' || npc === 'ines' || npc === 'lucie') {
    const room = { nadia: ARCHIVES, ines: BIBLIOTHEQUE, lucie: BOULANGERIE }[npc]
    return !!p?.trabalhando && (p.lugar.id === 'fr-cafe' || p.lugar.id === 'fr-place' ? region === SAINT_CLAIRE : region === room)
  }
  return true
}

export const residentBell = (id: string, now: Date): string | undefined => {
  if (id === 'campainha' && !ondeEsta('frau-sommer', now)?.trabalhando) return 'frau-sommer'
  if (id === 'brandt-campainha' && !ondeEsta('herr-brandt', now)?.trabalhando) return 'herr-brandt'
}

export function residentInfo(npc: string, now: Date) {
  const p = ondeEsta(npc, now)
  return p ? `${p.lugar.de} · ${p.faz}${p.ate ? ` (até ${p.ate})` : ''}` : ''
}

export function storyResident(id: 'frau-sommer' | 'herr-brandt', x: number, z: number): RegionResident {
  return {
    id, at: { x, z }, name: id === 'frau-sommer' ? 'Frau Sommer' : 'Herr Brandt',
    greeting: 'Guten Tag!', appearance: { light: id === 'frau-sommer' ? 'resident/woman' : 'resident/worker' },
  }
}

export function storyRegion(region: RegionDef) {
  return [FREIBURG, SAINT_CLAIRE].includes(region.id) || [FREIBURG, SAINT_CLAIRE].includes(region.parent)
}

// Duas fachadas usam o mesmo alvo lógico placa-loja. A inscrição fica com o
// próprio jogador e pode ser examinada junto à caixa de consulta.
export function physicalTarget(local: string, id: string): string {
  if (id === 'placa-loja') return local === 'sommer-porta' ? 'placa-sommer' : 'placa-brandt'
  if (local === 'brandt-rua' && id === 're-taschenuhr-47') return 'consulta-47'
  if (id === 'bancas-frutas') return 'markt-yilmaz'
  if (id === 'placa-parada') return 'haltestelle'
  if (id === 'placa-gare') return 'gare-saint-claire'
  if (id === 'terrasse') return 'terrasse-cafe'
  if (id === 'entrega-relogio-lucie' || id === 'emprestimo-relogio-sommer') return 'mesa-choix'
  if (id === 'saida-leseraum') return FAIR_EXIT
  return id
}

const frenchPeople = {
  nadia: { name: 'Nadia', greeting: 'Bonjour ! Vous cherchez un document ?', role: 'Arquivista' },
  ines: { name: 'Inès', greeting: 'Bonjour ! Vous aimez les romans policiers ?', role: 'Bibliotecária' },
  lucie: { name: 'Lucie', greeting: 'Bonjour ! Les baguettes sortent du four.' },
} as const

export function frenchResident(id: keyof typeof frenchPeople, x: number, z: number): RegionResident {
  return { id, at: { x, z }, ...frenchPeople[id], appearance: { light: 'resident/woman' } }
}
