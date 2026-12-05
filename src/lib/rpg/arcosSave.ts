// Gravação da frente de mistérios e histórias (regra de docs/rpg-mapa-execucao.md: `rpg/<frente>/…`).
// O progresso de cada capítulo continua em `rpg/quest-<id>` (save.ts); aqui fica só o dia jogado em que
// cada capítulo terminou, para contar a espera do próximo (arcos.ts).
import * as db from '../store'
import { cleanArcLog, type ArcLog } from './arcos'
import { questPath } from './save'
import { ARCOS, storyOf } from './stories'

export const ARCOS_PATH = 'rpg/historias/arcos'

export type ChapterRun = 'ativa' | 'feita'

export async function loadArcos(): Promise<{ log: ArcLog; estado: Record<string, ChapterRun> }> {
  const ids = ARCOS.flatMap(a => a.capitulos.map(c => c.quest))
  const runsById = ids.map(id => (storyOf(id, 'A0')?.visita?.loadRun() ?? db.get(questPath(id))).catch(() => null))
  const [log, ...runs] = await Promise.all([db.get(ARCOS_PATH).catch(() => null), ...runsById])
  const estado: Record<string, ChapterRun> = {}
  ids.forEach((id, i) => {
    const r = runs[i] as { terminada?: boolean } | null
    if (r && typeof r === 'object') estado[id] = r.terminada ? 'feita' : 'ativa'
  })
  return { log: cleanArcLog(log), estado }
}

export const saveArcLog = (log: ArcLog) => db.put(ARCOS_PATH, log, 300)
