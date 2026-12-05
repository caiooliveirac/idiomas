// Única ponte com o sistema de aprendizagem. Não chama schedule, rateCard,
// saveLex nem concede evidência de recuperação. Só addCards e encounter.
import { addCards, L, saveCard, bump } from '../../../state'
import { encounterEvent, logEvent } from '../../events'
import { LANGS } from '../../languages'
import { norm } from '../../text'
import type { Termo } from './types'
import { anexarContexto, cardDoTermo, fonteId, novoCard, type FonteTermo } from './termos'

const langValido = (lang: string) => LANGS.some(l => l.code === lang)

export interface ResultadoTermo { termo: Termo; estado: 'novo' | 'existente' | 'contexto' }
export function exporTermos(lang: string, termos: readonly Termo[], fonte: FonteTermo, ajuda = false) {
  if (!langValido(lang) || lang !== fonte.lingua) return
  const e = encounterEvent(termos.length ? termos.map(t => norm(t.lema)) : [norm(fonte.nome)], {
    modality: 'read', src: fonteId(fonte), item: fonte.itemId,
    meta: { rpg: 'inventario', tipo: ajuda ? 'assistida' : 'exposicao', ajuda },
  })
  if (e) logEvent({ ...e, hints: ajuda ? 1 : 0 }, lang)
}

export function adicionarTermos(lang: string, termos: readonly Termo[], fonte: FonteTermo, ajuda = false): ResultadoTermo[] {
  if (!langValido(lang) || lang !== fonte.lingua || !L(lang)?.loaded) return []
  const cards = L(lang).cards
  const now = Date.now()
  const novos = new Map<string, Termo>()
  for (const t of termos) if (norm(t.lema) && !cardDoTermo(cards, t) && !novos.has(norm(t.lema))) novos.set(norm(t.lema), t)
  // Um lote evita colisão de ids criados no mesmo milissegundo pelo addCards.
  if (novos.size) addCards([...novos.values()].map(t => novoCard(t, fonte, now)), 'rpg', fonteId(fonte), lang)
  const resultados: ResultadoTermo[] = []
  for (const t of termos) {
    const c = cardDoTermo(cards, t)
    if (!c) continue
    const eraNovo = novos.get(norm(t.lema)) === t
    novos.delete(norm(t.lema))
    const proximo = anexarContexto(c, t, fonte, now)
    if (proximo !== c) {
      // Só troca conteúdo; estados FSRS e histórico de revisão seguem idênticos.
      cards[cards.indexOf(c)] = proximo
      saveCard(proximo, lang)
    }
    resultados.push({ termo: t, estado: eraNovo ? 'novo' : proximo === c ? 'existente' : 'contexto' })
  }
  exporTermos(lang, termos, fonte, ajuda)
  if (resultados.length) bump()
  return resultados
}

export function adicionarTermo(lang: string, termo: Termo, fonte: FonteTermo, ajuda = false) {
  return adicionarTermos(lang, [termo], fonte, ajuda)[0]
}
