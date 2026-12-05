// O Almanaque é uma projeção dos recibos do Diretor, não um segundo save.
// Uma oferta, recusa, erro ou leitura avulsa da origem não é uma descoberta.
import { fatoPorId, type FatoCultural } from '../../cultura'
import type { EstadoDiretor, Instancia } from '../types'

export interface Descoberta {
  fato: FatoCultural
  aventura: Instancia
  dia: string
}
/** Guardar a primeira descoberta cultural por id/língua. Reencontrar a mesma referência
 * em outra família preserva o primeiro contexto, e não cria a segunda ficha. */
export function descobertasDe(w: EstadoDiretor, lingua: string): Descoberta[] {
  const vistas = new Map<string, Descoberta>()
  const conclusoes = w.instancias.filter(i => i.lingua === lingua && i.estado === 'concluida')
    .flatMap(i => i.recibos.filter(r => r.chave === 'final' && r.final && i.desfechos[r.final]?.estado === 'concluida').map(r => ({ i, r })))
    .sort((a, b) => a.r.dia.localeCompare(b.r.dia) || a.r.ordem - b.r.ordem || a.i.id.localeCompare(b.i.id))
  for (const { i, r } of conclusoes) {
    for (const id of i.desfechos[r.final!].recompensa?.conhecimentos || []) {
      if (!i.origem.fatos.includes(id) || vistas.has(id)) continue
      const fato = fatoPorId(id, lingua, i.def.casa)
      if (fato) vistas.set(id, { fato, aventura: i, dia: r.dia })
    }
  }
  return [...vistas.values()].reverse()
}
