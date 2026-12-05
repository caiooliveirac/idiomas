// Registro dos pacotes em dado: todo src/data/rpg/historias/*.json vira StoryPack sem editar código.
// - pacoteJson(id): o pacote compilado (para quem precisa fixar a posição em PACKS, como a padaria).
// - pacotesJsonNovos(fixados): os que ainda não estão em PACKS; stories.ts os soma no fim, então uma
//   história nova é só um arquivo JSON (skill criar-historia).
import type { StoryPack } from '../stories'
import { compilarPacote } from './compilar'
import type { PacoteJson } from './formato'

const arquivos = import.meta.glob<PacoteJson>('../../../data/rpg/historias/*.json', { eager: true, import: 'default' })
export const PACOTES_JSON: Record<string, PacoteJson> = Object.fromEntries(
  Object.entries(arquivos).sort(([a], [b]) => a.localeCompare(b)).map(([arq, p]) => {
    const nome = arq.split('/').pop()!.replace(/\.json$/, '')
    if (p.pack !== nome) throw new Error(`historias/${nome}.json declara pack "${p.pack}": o nome do arquivo precisa ser o id do pacote`)
    return [p.pack, p]
  }))

const compilados = new Map<string, StoryPack>()
export function pacoteJson(id: string): StoryPack {
  const p = PACOTES_JSON[id]
  if (!p) throw new Error(`pacote em dado inexistente: ${id}`)
  if (!compilados.has(id)) compilados.set(id, compilarPacote(p))
  return compilados.get(id)!
}
export const pacotesJsonNovos = (fixados: readonly StoryPack[]): StoryPack[] =>
  Object.keys(PACOTES_JSON).filter(id => !fixados.some(f => f.id === id)).map(pacoteJson)
