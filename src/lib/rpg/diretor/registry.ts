import type { StoryPack } from '../stories'
import type { Familia } from './types'

// Vite (incluindo singlefile) e Vitest resolvem este glob no build. Os autores só exportam
// default de um arquivo em familias/ — nenhum registro ou menu compartilhado para editar.
const modulos = import.meta.glob<{ default: Familia }>('./familias/*.ts', { eager: true })
export const FAMILIAS = Object.entries(modulos).sort(([a], [b]) => a.localeCompare(b)).map(([, m]) => m.default)
const ids = FAMILIAS.map(f => f.id)
if (new Set(ids).size !== ids.length) throw new Error('Famílias do Diretor com ids duplicados')

export const diretorPack: StoryPack = {
  id: 'diretor',
  items: FAMILIAS.flatMap(f => f.items || []),
  npcs: Object.assign({}, ...FAMILIAS.map(f => f.npcs || {})),
  memoria: FAMILIAS.reduce<NonNullable<StoryPack['memoria']>>((acc, f) => {
    for (const [npc, falas] of Object.entries(f.memoria || {})) acc[npc] = { ...acc[npc], ...falas }
    return acc
  }, {}),
  // Instâncias são particulares do save, não histórias estáticas de storyOf.
  story: () => null,
}
