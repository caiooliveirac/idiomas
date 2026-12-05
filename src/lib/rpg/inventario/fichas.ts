import { FICHAS_FREIBURG, OFERTAS_FREIBURG } from '../packs/objetos-freiburg'
import { FICHAS_LANTERNA } from '../packs/lanterna'
import { LOOT_COLLECTIONS } from '../packs/loot'
import { MAP_COLLECTION } from '../pilot'
import { WORLD_CATALOG, WORLD_NPCS } from '../stories'
import { eventById } from '../calendar'
import type { ItemDef } from '../items'
import type { Historico } from './historico'
import type { Origin } from '../provenance'
import type { Categoria, FichaItem, OfertaLocal } from './types'

export const COLECOES = [MAP_COLLECTION, ...LOOT_COLLECTIONS]
export const colecoesDoItem = (id: string) => COLECOES.filter(c => c.produto === id || c.pecas.some(p => p.item === id))

const FICHAS = { ...FICHAS_FREIBURG, ...FICHAS_LANTERNA }

export function fichaDe(d: ItemDef, origem?: Origin): FichaItem {
  if (FICHAS[d.id]) return FICHAS[d.id]
  const lingua = ['carte-ouest', 'notiz-fr'].includes(d.id) ? 'fr' : WORLD_NPCS[d.origem]?.lingua || origem?.regiao?.split('-')[0] || 'de'
  const categoria: Categoria = d.protegido || d.kind === 'fragmento' ? 'missao' : d.kind === 'lembranca' || colecoesDoItem(d.id).length ? 'colecionavel' : d.kind === 'documento' || d.kind === 'receita' ? 'aprendizado' : 'colecionavel'
  const texto = { texto: d.nome, pt: d.glosa }
  return {
    categoria, figura: d.kind === 'documento' || d.kind === 'receita' ? 'livro' : 'objeto', lingua,
    A1: texto, B1: texto, cultura: '', funcao: d.usos.length ? 'Relacionado às histórias, coleções ou atividades em que foi encontrado.' : 'Recordação da exploração.',
    termos: [],
  }
}

export const fichaDoItem = (id: string, origem?: Origin) => { const d = WORLD_CATALOG.get(id); return d && fichaDe(d, origem) }
export const nomeItem = (id: string) => FICHAS[id]?.nome || WORLD_CATALOG.get(id)?.nome || id
export const textoNoNivel = (ficha: FichaItem, nivel: string | undefined) => /^([BC])/.test(nivel || '') ? ficha.B1 : ficha.A1

/** Contrato de leitura para interiores/fachadas (#317). IDs das rotinas, alias para a padaria e o evento.
 * Sem saldo, inventário ou efeitos; a disponibilidade temporal é consultada no ato da compra. */
export function objetosDoLugar(lugarId: string): readonly OfertaLocal[] {
  const id = ({ 'weihnachtsmarkt': 'rathausplatz', 'baeckerei-pfaff': 'baeckerei', 'loot-frau-pfaff': 'baeckerei', 'herr-brandt': 'antiquariat', 'padaria': 'baeckerei', 'muensterplatz': 'baeckerei' } as Record<string, string>)[lugarId] || lugarId
  return OFERTAS_FREIBURG.filter(o => o.lugarId === id).map(o => ({ ...o }))
}

export type TipoOrigem = 'evento' | 'quest' | 'loja' | 'outra'
export function tipoOrigem(o?: Origin, ficha?: FichaItem): TipoOrigem {
  // A ficha é tema editorial; uma origem existente tem prioridade (a caneca pode vir de uma quest).
  if (o?.evento || (o?.quest === 'festival-fasnet') || (o?.quest === 'festival-wichteln')) return 'evento'
  if (o?.quest === 'lojas-freiburg' || o?.quest === 'loot' && /banca|Antiquariat/i.test(o.lugar)) return 'loja'
  if (o && o.quest !== 'loot') return 'quest'
  if (!o && ficha?.evento) return 'evento'
  return 'outra'
}
// Pilhas podem ter procedências distintas (ex.: três recibos de duas lojas e um evento).
// Para fragmentos antigos, o ledger pode recuperar o id da quest sem inventar uma data.
export function origensDoItem(id: string, o: Origin | undefined, ficha: FichaItem, hist: Historico): ReadonlySet<TipoOrigem> {
  const tipos = new Set<TipoOrigem>()
  if (o) {
    tipos.add(tipoOrigem(o, ficha))
    if (o.quest === 'lojas-freiburg') tipos.add('loja')
  }
  for (const l of hist) {
    if (!l.entrou[id]) continue
    if (l.evento || l.quest === 'festival-fasnet' || l.quest === 'festival-wichteln') tipos.add('evento')
    if (l.acao === 'comprar') tipos.add('loja')
    if (l.quest && l.quest !== 'loot' && l.quest !== 'lojas-freiburg') tipos.add('quest')
  }
  if (!tipos.size) tipos.add(tipoOrigem(undefined, ficha))
  return tipos
}

export const dataPt = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split('-').reverse().join('/') : d
export const npcNome = (id: string) => WORLD_NPCS[id]?.nome || id
export function descreverOrigem(o?: Origin): string {
  if (!o) return 'Procedência ainda não registrada.'
  const evento = o.evento && (eventById(o.evento)?.de || o.evento)
  return [dataPt(o.quando), o.lugar, o.titulo, evento && !(o.lugar || '').includes(evento) ? evento : '', o.com && 'com ' + npcNome(o.com)].filter(Boolean).join(' · ')
}
