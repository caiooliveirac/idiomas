// W23 (fatia "Aventura no mundo"): lugares da praça que abrem uma parte da Aventura (src/views/rpg) pela porta certa,
// em vez de menu. Puro e testado. O conteúdo de cada aba é da thread do RPG; aqui só o endereço no mundo.
import { doorOf, placeDoor, type World } from '../../../lib/world/worlds'
import type { Mark } from './marks'

export interface Place {
  id: string
  /** prédio (porta) ou objeto da praça onde fica a entrada */
  building?: string; prop?: string
  /** casa de fundo com `place` (placeDoor); só existe com o pacote HD do site */
  door?: string
  /** aba da Aventura que abre (detail.aba de 'idiomas:rpg-abrir') */
  aba: string
  /** o que é, em português */
  label: string
  icon: string
}

/** Por idioma: só lugares que existem na cena. Novos prédios do RPG (antiquário, oficina) entram quando ganharem corpo. */
export const PLACES: Record<string, Place[]> = {
  de: [
    { id: 'baeckerei', building: 'baeckerei', aba: 'diario', label: 'Mistério: o pão que encolheu', icon: 'scroll' },
    { id: 'litfass', prop: 'litfass', aba: 'cidade', label: 'Mural da cidade: avisos e eventos de hoje', icon: 'map' },
    { id: 'apotheke', building: 'apotheke', aba: 'bolsa', label: 'Bolsa, álbuns e o que você achou na rua', icon: 'bag' },
    { id: 'antiquariat', door: 'antiquariat', aba: 'oficio', label: 'Bancada do Herr Brandt: avaliar objetos antigos', icon: 'scroll' },
    { id: 'werkstatt', door: 'werkstatt', aba: 'oficio', label: 'Oficina da Frau Sommer: consertos por encomenda', icon: 'scroll' },
    { id: 'weinstube', door: 'weinstube', aba: 'pessoas', label: 'Weinstube: vizinhos, amigos e convites', icon: 'map' },
  ],
}

export const placeId = (id: string) => `place:${id}`

/** Marcas de porta (tipo station, go = '#rpg:<aba>') para o mapa, o balão e a aproximação.
 *  `hd`: ids do pacote HD carregado; sem ele (Artifact), as casas de fundo não existem e ficam de fora. */
export function placeMarks(w: World, hd?: Set<string> | null): Mark[] {
  const out: Mark[] = []
  for (const pl of PLACES[w.code] || []) {
    if (pl.door) {
      const dd = placeDoor(w, pl.door)
      const decor = (w.decor || []).find(x => x.place === pl.door)
      if (!dd || (dd.hdOnly && !(decor && hd?.has(decor.id)))) continue
      out.push({ kind: 'station', id: placeId(pl.id), x: dd.x, z: dd.z, name: dd.name, label: pl.label, state: 'idle', h: 3.2, go: `#rpg:${pl.aba}`, icon: pl.icon })
      continue
    }
    const b = pl.building ? w.buildings.find(x => x.id === pl.building) : undefined
    const p = !b && pl.prop ? w.props.find(x => x.kind === pl.prop) : undefined
    if (!b && !p) continue
    const at = b ? doorOf(b) : { x: p!.x + 1.4, z: p!.z + 1.4 }
    const name = b?.sign?.text || (pl.prop === 'litfass' ? 'Litfaßsäule' : pl.id)
    out.push({ kind: 'station', id: placeId(pl.id), x: at.x, z: at.z, name, label: pl.label, state: 'idle', h: b ? 3.2 : 2.6, go: `#rpg:${pl.aba}`, icon: pl.icon })
  }
  return out
}

/** Porta de lugar mais próxima ao alcance (o motor só conhece as portas da Campanha). */
export function nearPlace(marks: Mark[], x: number, z: number, reach = 2.6): { kind: 'station'; id: string; d: number } | null {
  let best: { kind: 'station'; id: string; d: number } | null = null
  for (const m of marks) {
    if (!m.id.startsWith('place:')) continue
    const d = Math.hypot(m.x - x, m.z - z)
    if (d <= reach && (!best || d < best.d)) best = { kind: 'station', id: m.id, d }
  }
  return best
}
