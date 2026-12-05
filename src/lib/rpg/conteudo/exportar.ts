// Exportador TS → "historia/1": leva um pacote escrito em código para o formato de dados, aplicando os
// açúcares (comAjuda, feito, língua padrão). Serve para migrar os pacotes antigos um a um; a prova de que
// nada mudou é o ida-e-volta: compilar(exportar(x)) == x (conteudo.test.ts). Ver a skill migrar-historia.
import type { Edge, QuestDef } from '../quest'
import type { ItemDef } from '../items'
import type { PilotLine } from '../pilotLines'
import type { Fala, Npc } from '../stories'
import type { ArcDef } from '../arcos'
import { FORMATO, type FalaJson, type HistoriaJson, type PacoteJson, type SaidaJson } from './formato'

export interface HistoriaTs { def: QuestDef; diario?: string; fim: string; falas: PilotLine[] }
export interface PacoteTs {
  pack: string
  lingua: 'de' | 'fr'
  notas?: PacoteJson['notas']
  npcs: Record<string, Npc>
  itens: readonly ItemDef[]
  fatos?: Record<string, string>
  memoria?: Record<string, Record<string, Fala>>
  arcos?: ArcDef[]
  historias: HistoriaTs[]
}

const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const sem = <T extends object>(o: T, ...k: string[]) => Object.fromEntries(Object.entries(o).filter(([c]) => !k.includes(c))) as T

function saidas(lista: Edge[], lingua: string): SaidaJson[] {
  const out: SaidaJson[] = []
  const consumidas = new Set<string>()
  for (const e of lista) {
    if (consumidas.has(e.id)) continue
    const s: SaidaJson = { ...e }
    const ajuda = lista.find(x => x.id === `${e.id}-ajuda` && x.assistida && !e.assistida)
    if (ajuda && igual(sem(ajuda, 'id', 'texto', 'assistida'), sem(e, 'id', 'texto', 'assistida'))) {
      s.comAjuda = ajuda.texto
      consumidas.add(ajuda.id)
    }
    if (e.marca?.length === 1 && e.sem?.length === 1 && e.marca[0] === e.sem[0]) {
      s.feito = e.marca[0]
      delete s.marca
      delete s.sem
    }
    if (e.desafio && e.desafio.lingua === lingua) s.desafio = { modalidade: e.desafio.modalidade, alvo: e.desafio.alvo }
    out.push(s)
  }
  return out
}

export function exportarPacote(p: PacoteTs): PacoteJson {
  const historias: HistoriaJson[] = p.historias.map(h => {
    const { id, nos, colecoes, ...cab } = h.def
    if (colecoes?.length) throw new Error(`${id}: coleções ainda não têm formato JSON (fatia futura)`)
    return {
      id, ...(h.diario !== undefined ? { diario: h.diario } : {}), fim: h.fim,
      quest: { ...cab, nos: nos.map(n => ({ ...n, saidas: saidas(n.saidas, p.lingua) })) },
      falas: h.falas.map(f => (f.lingua === p.lingua ? sem(f, 'lingua') : f) as FalaJson),
    }
  })
  const out = { formato: FORMATO, pack: p.pack, lingua: p.lingua } as PacoteJson
  if (p.notas) out.notas = p.notas
  Object.assign(out, { npcs: p.npcs, itens: [...p.itens] })
  if (p.fatos) out.fatos = p.fatos
  if (p.memoria) out.memoria = p.memoria
  if (p.arcos?.length) out.arcos = p.arcos.map(a => ({ ...a, capitulos: a.capitulos.map(c => ({ ...c })) }))
  out.historias = historias
  return out
}
