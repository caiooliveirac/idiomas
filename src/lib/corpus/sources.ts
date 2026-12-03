// Registro único das fontes (sources.json): o pipeline, o carregador e a tela leem o mesmo arquivo.
import reg from './sources.json'
import type { SourceRef } from './types'

export interface SourceInfo { id: string; name: string; url: string; item: string; license: string; redistribute: boolean; role: 'study' | 'eval' | 'both'; status: 'ativo' | 'planejado' | 'bloqueado'; priority: string; terms: string }
export const SOURCES: SourceInfo[] = reg.sources as SourceInfo[]
const byId = new Map(SOURCES.map(s => [s.id, s]))
export const sourceInfo = (id: string) => byId.get(id)

/** Link do item na fonte: URL própria do item, ou o padrão da fonte com {item}. */
export function itemUrl(r: SourceRef): string {
  if (r.url && /^https:\/\//.test(r.url)) return r.url
  const s = byId.get(r.source)
  if (!s) return ''
  return s.item.includes('{item}') ? s.item.replace('{item}', encodeURIComponent(r.item)) : s.item
}

/** Crédito curto: "Tatoeba #123, ana · CC BY 2.0 FR". */
export function attribution(r: SourceRef): string {
  const s = byId.get(r.source)
  const name = (s?.name || r.source).split(' (')[0]
  const item = /^\d+$/.test(r.item) ? ` #${r.item}` : ''
  return `${name}${item}${r.author ? `, ${r.author}` : ''} · ${r.license || s?.license || 'licença?'}`
}
