// Compilador "historia/1" → StoryPack. Puro e determinístico: o mesmo JSON dá sempre o mesmo pacote.
// Não valida (isso é validar.ts); só expande os açúcares de formato.ts.
import type { Edge, QNode, QuestDef } from '../quest'
import type { PilotLine } from '../pilotLines'
import type { Story, StoryPack } from '../stories'
import type { ArcDef } from '../arcos'
import type { FalaJson, HistoriaJson, PacoteJson, SaidaJson } from './formato'

function expandirSaida(s: SaidaJson, lingua: string): Edge[] {
  const { feito, comAjuda, desafio, ...resto } = s
  const e: Edge = { ...resto }
  if (desafio) e.desafio = { lingua: desafio.lingua || lingua, modalidade: desafio.modalidade, alvo: desafio.alvo }
  if (feito) {
    e.marca = [...(e.marca || []), feito]
    e.sem = [...(e.sem || []), feito]
  }
  if (!comAjuda) return [e]
  return [e, { ...e, id: `${e.id}-ajuda`, texto: comAjuda, assistida: true }]
}

export function compilarQuest(h: HistoriaJson, lingua: string): QuestDef {
  const { nos, ...cab } = h.quest
  return {
    id: h.id, ...cab,
    nos: nos.map(n => ({ ...n, saidas: n.saidas.flatMap(s => expandirSaida(s, lingua)) }) as QNode),
  }
}

export const compilarFala = (f: FalaJson, lingua: 'de' | 'fr'): PilotLine => ({ ...f, lingua: f.lingua || lingua })

export function compilarPacote(p: PacoteJson): StoryPack {
  const arcos: ArcDef[] = (p.arcos || []).map(a => ({ ...a, capitulos: a.capitulos.map(c => ({ ...c })) }))
  const arcoDe = (id: string) => arcos.find(a => a.capitulos.some(c => c.quest === id))
  const historias = new Map(p.historias.map(h => {
    const def = compilarQuest(h, p.lingua)
    const falas = h.falas.map(f => compilarFala(f, p.lingua))
    const lineFor = (edgeId: string) => falas.find(l => l.id === edgeId.replace(/-ajuda$/, ''))
    const story: Story = { id: h.id, def, lineFor, fim: h.fim }
    const arc = arcoDe(h.id)
    if (arc) story.arco = { arc, capitulo: h.id }
    return [h.id, story] as const
  }))
  const pack: StoryPack = {
    id: p.pack,
    items: p.itens,
    npcs: p.npcs,
    diario: p.historias.filter(h => h.diario).map(h => ({ id: h.id, nome: h.diario! })),
    story: id => historias.get(id) || null,
  }
  if (!pack.diario!.length) delete pack.diario
  if (arcos.length) pack.arcos = arcos
  if (p.fatos) pack.fatos = p.fatos
  if (p.memoria) pack.memoria = p.memoria
  return pack
}
