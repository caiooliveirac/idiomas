import { iso, worldNow } from '../calendar'
import { TEMPORADAS } from './direcao'
import { aberta } from './estado'
import { paradeiroCidade } from './rotinas'
import type { EstadoDiretor, Instancia } from './types'

export interface EncontroRua {
  id: string
  npc: string
  lugar: string
  titulo: string
  sinal: string
  combinado: boolean
}

/** Reprises/arquivadas não põem pessoas na rua, nem ofertas já resolvidas.
 * Para a situação combinada fora do turno, a UI distingue o local da cena do paradeiro.
 * A porta abre o snapshot, nunca cria outra missão em seu nome. */
export function encontrosNaRua(w: EstadoDiretor | null, d: Date): EncontroRua[] {
  const dia = iso(d), eventos = worldNow(d)
  return (w?.instancias || []).filter(i =>
    aberta(i) && i.lingua === 'de' && i.def.casa === 'de-altstadt' && i.momento.dia <= dia &&
    (i.estado !== 'oferecida' || dia < i.venceOferta) &&
    (!TEMPORADAS[i.familia] || eventos.includes(TEMPORADAS[i.familia]))).map(i => ({
      id: i.id, npc: i.slots.pessoa.id, lugar: i.slots.lugar.id, titulo: i.def.titulo,
      combinado: paradeiroCidade(i.slots.pessoa.id, d)?.lugar.id !== i.slots.lugar.id,
      sinal: sinalDe(i),
    }))
}
function sinalDe(i: Instancia): string {
  if (i.estado === 'aceita') return 'guardou seu lugar na conversa'
  if (i.ganchoDe) return 'parece ter uma novidade para você'
  if (i.familia === 'dir-vestigios') return 'está recolhendo uma prancheta com um rabisco curioso'
  if (i.natureza === 'misterio') return 'tem uma pista que ainda não encaixa'
  if (i.natureza === 'encontro') return 'parece querer mostrar alguma coisa'
  return 'parece precisar de uma mão'
}
