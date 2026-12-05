// Profissão padeiro: atividade repetível na aba Ofício. Não duplica o elenco da madrugada/mistério.
import type { StoryPack, Fala } from '../stories'
import { desfechoNome, fatoForno, LEMBRANCA_FORNO, type Desfecho } from '../forno'
import { ENCOMENDAS } from '../fornoCasos'

const fatos: Record<string, string> = {}
const memoria: Record<string, Record<string, Fala>> = {}
for (const c of ENCOMENDAS) {
  for (const desfecho of Object.keys(c.respostas) as Desfecho[]) {
    const fato = fatoForno(c, desfecho)
    fatos[fato] = `${c.titulo.pt}: ${desfechoNome[desfecho]}`
    ;(memoria[c.cliente] ||= {})[fato] = c.respostas[desfecho].A0
  }
}
export const FORNO_PACK: StoryPack = {
  id: 'forno',
  items: [{ id: LEMBRANCA_FORNO, kind: 'lembranca', nome: 'Frau Hugs Backkarte', glosa: 'cartão da primeira encomenda bem entregue na padaria Hug', origem: 'frau-hug', usos: [], raridade: 'comum', unico: true }],
  npcs: {}, fatos, memoria,
  story: () => null,
}
