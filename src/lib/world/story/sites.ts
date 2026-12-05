// Conciliação física do roteiro #333 com o catálogo de lugares D-95.
// IDs lógicos do roteiro permanecem independentes dos endereços da planta.
import type { RegionDef, RegionResident } from '../region'
import { ondeEsta } from '../../rpg/routines'
import { RELOGIO_ESQUECIDO_PALCO as PLAN } from './relogio-esquecido'

export const FREIBURG = 'de-altstadt'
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
  return region.id === FREIBURG || region.parent === FREIBURG
}

// Duas fachadas usam o mesmo alvo lógico placa-loja. A inscrição fica com o
// próprio jogador e pode ser examinada junto à caixa de consulta.
export function physicalTarget(local: string, id: string): string {
  if (id === 'placa-loja') return local === 'sommer-porta' ? 'placa-sommer' : 'placa-brandt'
  if (local === 'brandt-rua' && id === 're-taschenuhr-47') return 'consulta-47'
  if (id === 'bancas-frutas') return 'markt-yilmaz'
  if (id === 'placa-parada') return 'haltestelle'
  if (id === 'saida-leseraum') return FAIR_EXIT
  return id
}
