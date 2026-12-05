import * as db from '../store'
import { cleanArcLog, fiosSoltos, type ArcLog } from './arcos'
import { ARCOS } from './stories'
import type { Run } from './quest'

const capituloIds = ARCOS.flatMap(a => a.capitulos.map(c => c.quest))

// O primeiro formato gravava a espera à parte. Uma migração só precisa dessa leitura se havia capítulos.
export async function legacyArcLog(runs: Record<string, Run>): Promise<ArcLog> {
  return capituloIds.some(id => runs[id])
    ? cleanArcLog(await db.get('rpg/historias/arcos', { strict: true }))
    : {}
}

export const isArcChapter = (id: string) => capituloIds.includes(id)

export function arcThreads(runs: Record<string, Run>, log: ArcLog, dia: number) {
  const feitas = new Set(capituloIds.filter(id => runs[id]?.terminada))
  const ativas = new Set(capituloIds.filter(id => runs[id] && !feitas.has(id)))
  return fiosSoltos(ARCOS, log, dia, feitas, ativas)
}
