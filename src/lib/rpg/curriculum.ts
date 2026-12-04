// Arquiteto das falas (pedido do Caio em 2026-12-04: falas úteis, encadeadas e crescendo como num
// Duolingo/Busuu). Cada fala de NPC ensina unidades "eu consigo…" de uma língua: uma função comunicativa
// real (pedir, perguntar preço, propor troca, entender recado), com expressões-alvo e um ponto de gramática.
// As unidades formam uma espiral: cada uma tem pré-requisitos, aparece mais de uma vez, e a mesma situação
// sobe de faixa quando o jogador domina a anterior. Regras de escrita em docs/rpg-arquiteto-falas.md.
// O domínio sai do log W01 (eventos roleplay_turn do RPG com meta.unidades), por língua.
import type { LearningEvent } from '../events'

export type Band = 'A0' | 'A1' | 'A2' | 'B1'
export const BANDS: Band[] = ['A0', 'A1', 'A2', 'B1']

export interface Chunk { t: string; pt: string }

export interface Unit {
  id: string // <lingua>.<faixa>.<nome>
  lingua: 'de' | 'fr'
  faixa: Band
  consigo: string // "Eu consigo …", em português, como o Busuu mostra
  chunks: Chunk[] // expressões-alvo, na forma em que aparecem nas falas
  gramatica?: string // um ponto só, explicado em uma frase
  requer: string[] // unidades que precisam vir antes
}

// mesmo formato do Gloss do WordSheet, sem importar a view
export interface ChunkGloss { w: string; pt?: string; gloss?: string }

export const UNITS: Unit[] = [
  // alemão
  { id: 'de.A0.saudar', lingua: 'de', faixa: 'A0', consigo: 'cumprimentar, agradecer e pedir ajuda', chunks: [{ t: 'Hallo', pt: 'olá' }, { t: 'Guten Tag', pt: 'bom dia / boa tarde' }, { t: 'bitte', pt: 'por favor' }, { t: 'danke', pt: 'obrigado(a)' }, { t: 'Helfen Sie mir', pt: 'o(a) senhor(a) me ajuda' }], requer: [] },
  { id: 'de.A0.preco', lingua: 'de', faixa: 'A0', consigo: 'entender um preço e pagar', chunks: [{ t: 'Euro', pt: 'euro' }, { t: 'hier', pt: 'aqui' }, { t: 'sechs', pt: 'seis' }, { t: 'acht', pt: 'oito' }], gramatica: 'Preço sem verbo também vale: "Sechs Euro." = custa seis euros.', requer: ['de.A0.saudar'] },
  { id: 'de.A1.falta', lingua: 'de', faixa: 'A1', consigo: 'dizer o que falta e o que procuro', chunks: [{ t: 'fehlt', pt: 'falta' }, { t: 'Ich suche', pt: 'eu procuro' }, { t: 'Stück', pt: 'pedaço' }, { t: 'Karte', pt: 'mapa' }], gramatica: '"Mir fehlt X": quem sente a falta vai no dativo (mir = a mim).', requer: ['de.A0.saudar'] },
  { id: 'de.A1.onde', lingua: 'de', faixa: 'A1', consigo: 'entender onde uma coisa está', chunks: [{ t: 'in der Kiste', pt: 'na caixa' }, { t: 'an der Tür', pt: 'junto à porta' }, { t: 'neben der Tür', pt: 'ao lado da porta' }, { t: 'liegt', pt: 'está (deitado/largado)' }], gramatica: 'Lugar parado pede dativo: in der Kiste, neben der Tür.', requer: ['de.A1.falta'] },
  { id: 'de.A1.instrucoes', lingua: 'de', faixa: 'A1', consigo: 'seguir instruções de trabalho', chunks: [{ t: 'Die Kisten', pt: 'as caixas' }, { t: 'hinten', pt: 'lá atrás' }, { t: 'vorsichtig', pt: 'com cuidado' }, { t: 'in die rote Tasche', pt: 'para dentro da bolsa vermelha' }], gramatica: 'Movimento para dentro pede acusativo: in die Tasche (para a bolsa) × in der Tasche (na bolsa).', requer: ['de.A1.onde'] },
  { id: 'de.A2.propor', lingua: 'de', faixa: 'A2', consigo: 'propor uma troca com cortesia', chunks: [{ t: 'Würden Sie', pt: 'o(a) senhor(a) poderia / aceitaria' }, { t: 'tauschen', pt: 'trocar' }, { t: 'gegen', pt: 'em troca de' }], gramatica: '"Würden Sie …?" é o pedido educado; o verbo principal vai para o fim: … gegen Erdbeeren tauschen?', requer: ['de.A1.falta'] },
  { id: 'de.A2.recado', lingua: 'de', faixa: 'A2', consigo: 'entender um recado ou aviso curto', chunks: [{ t: 'Bin gleich zurück', pt: 'volto já' }, { t: 'Geschlossen', pt: 'fechado' }, { t: 'für Frau Yilmaz', pt: 'para a Frau Yilmaz' }], gramatica: 'Bilhete corta o sujeito: "Bin gleich zurück" = (Ich) bin gleich zurück.', requer: ['de.A1.onde'] },
  { id: 'de.A1.datas', lingua: 'de', faixa: 'A1', consigo: 'ler datas e dedicatórias', chunks: [{ t: 'Für', pt: 'para' }, { t: 'Von', pt: 'de (quem manda)' }, { t: 'im Mai', pt: 'em maio' }, { t: 'Dein', pt: 'seu (de quem assina)' }, { t: 'zum Abschied', pt: 'na despedida' }], gramatica: 'Mês com "im": im Mai, im Juni.', requer: ['de.A0.saudar'] },
  { id: 'de.B1.relato', lingua: 'de', faixa: 'B1', consigo: 'entender o que aconteceu (passado)', chunks: [{ t: 'hat sie gezeichnet', pt: 'desenhou (o mapa)' }, { t: 'ist … gefahren', pt: 'foi (de carro/transporte)' }, { t: 'hat … dagelassen', pt: 'deixou (aqui)' }], gramatica: 'Perfekt: haben/sein + particípio no fim. Verbos de deslocamento usam sein: ist gefahren.', requer: ['de.A1.falta'] },
  { id: 'de.B1.negociar', lingua: 'de', faixa: 'B1', consigo: 'negociar e fechar um acordo', chunks: [{ t: 'sagen wir', pt: 'digamos' }, { t: 'einverstanden', pt: 'combinado, de acordo' }, { t: 'selten', pt: 'raro' }], requer: ['de.A0.preco', 'de.A2.propor'] },
  // francês
  { id: 'fr.A0.saudar', lingua: 'fr', faixa: 'A0', consigo: 'cumprimentar e agradecer', chunks: [{ t: 'Bonjour', pt: 'bom dia' }, { t: 'merci', pt: 'obrigado(a)' }, { t: 'madame', pt: 'senhora' }], requer: [] },
  { id: 'fr.A0.origem', lingua: 'fr', faixa: 'A0', consigo: 'dizer de onde venho e por quê', chunks: [{ t: 'Je viens de', pt: 'eu venho de' }, { t: 'pour la carte', pt: 'por causa do mapa' }, { t: 'de la part de', pt: 'da parte de' }], requer: ['fr.A0.saudar'] },
  { id: 'fr.A0.lugares', lingua: 'fr', faixa: 'A0', consigo: 'reconhecer lugares da cidade', chunks: [{ t: 'boulangerie', pt: 'padaria' }, { t: 'place', pt: 'praça' }, { t: 'marché', pt: 'feira, mercado' }], requer: [] },
  { id: 'fr.A1.onde', lingua: 'fr', faixa: 'A1', consigo: 'entender onde alguém está', chunks: [{ t: 'est au marché', pt: 'está na feira' }, { t: 'Voilà', pt: 'aqui está' }], gramatica: 'à + le vira au: au marché (na feira).', requer: ['fr.A0.lugares'] },
  { id: 'fr.A1.receita', lingua: 'fr', faixa: 'A1', consigo: 'ler quantidades numa receita', chunks: [{ t: 'farine', pt: 'farinha' }, { t: 'œufs', pt: 'ovos' }, { t: 'lait', pt: 'leite' }, { t: '500 g', pt: '500 gramas' }], requer: [] },
  { id: 'fr.A2.servir', lingua: 'fr', faixa: 'A2', consigo: 'responder ao "o que vai ser?" de uma loja', chunks: [{ t: 'Qu’est-ce que je vous sers', pt: 'o que vai ser? (o que lhe sirvo?)' }, { t: 'Je voudrais', pt: 'eu queria' }], requer: ['fr.A0.saudar'] },
  { id: 'fr.A2.bilhete', lingua: 'fr', faixa: 'A2', consigo: 'entender um bilhete pessoal', chunks: [{ t: 't’attend', pt: 'te espera' }, { t: 'Envoie-moi', pt: 'me manda' }, { t: 'si possible', pt: 'se possível' }, { t: 'Bises', pt: 'beijos' }], gramatica: 'Imperativo com pronome: envoie-moi (manda-me), o pronome vem depois com hífen.', requer: ['fr.A0.lugares'] },
  { id: 'fr.B1.tempo', lingua: 'fr', faixa: 'B1', consigo: 'entender horários e o que alguém deixou combinado', chunks: [{ t: 'jusqu’à midi', pt: 'até o meio-dia' }, { t: 'elle m’a laissé', pt: 'ela me deixou' }, { t: 'pour vous', pt: 'para você' }], gramatica: 'Passé composé: avoir + particípio (a laissé); o pronome vem antes: m’a laissé.', requer: ['fr.A1.onde'] },
  { id: 'fr.B1.processo', lingua: 'fr', faixa: 'B1', consigo: 'seguir os passos de um processo', chunks: [{ t: 'Laisser lever', pt: 'deixar crescer' }, { t: 'deux heures', pt: 'duas horas' }, { t: 'près du four', pt: 'perto do forno' }, { t: 'tiède', pt: 'morno' }], gramatica: 'Receita usa infinitivo como ordem: "Laisser lever" = deixe crescer.', requer: ['fr.A1.receita'] },
]

export const unitById = (id: string) => UNITS.find(u => u.id === id)
const CEFR_IX: Record<string, number> = { A0: 0, A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 }
export const bandIx = (b: string | undefined) => CEFR_IX[(b || 'A0').slice(0, 2).toUpperCase()] ?? 0

const norm = (s: string) => s.toLowerCase().normalize('NFC').replace(/[’']/g, '’')

// O chunk está no texto? (sem diferenciar maiúsculas; "…" no chunk aceita qualquer trecho no meio)
export function hasChunk(text: string, chunk: string): boolean {
  const t = norm(text)
  const parts = norm(chunk).split('…').map(p => p.trim()).filter(Boolean)
  let at = 0
  for (const p of parts) {
    const i = t.indexOf(p, at)
    if (i < 0) return false
    at = i + p.length
  }
  return true
}

// Glosas prontas para o TapText: palavra que faz parte de uma expressão-alvo mostra a expressão inteira.
export function glossForLine(lingua: string, text: string, units: string[] = UNITS.filter(u => u.lingua === lingua).map(u => u.id)): (w: string) => ChunkGloss | undefined {
  const chunks = units.map(unitById).filter((u): u is Unit => !!u && u.lingua === lingua).flatMap(u => u.chunks.map(c => ({ c, u }))).filter(x => hasChunk(text, x.c.t))
  return (w: string) => {
    const k = norm(w)
    const hit = chunks.find(x => norm(x.c.t).split(/[\s…]+/).some(p => p.replace(/[.,!?;:]/g, '') === k))
    return hit ? { w, pt: hit.c.pt, gloss: `${hit.c.t} = ${hit.c.pt}${hit.u.gramatica ? `. ${hit.u.gramatica}` : ''}` } : undefined
  }
}

// ---------- domínio por unidade, a partir do log ----------

export type UnitState = 'nova' | 'apresentada' | 'praticada' | 'dominada'
export const STATE_NAME: Record<UnitState, string> = { nova: 'nova', apresentada: 'vista com ajuda', praticada: 'usada sem ajuda', dominada: 'dominada' }

// apresentada: só com ajuda; praticada: resolvida sem ajuda; dominada: sem ajuda em dois dias diferentes
// (recuperação espaçada, não repetição no mesmo minuto).
export function unitStates(events: readonly LearningEvent[]): Map<string, UnitState> {
  const seen = new Map<string, { help: boolean; days: Set<string> }>()
  for (const e of events) {
    if (e.kind !== 'roleplay_turn' || e.src !== 'rpg' || typeof e.meta?.unidades !== 'string') continue
    for (const id of e.meta.unidades.split(',').filter(Boolean)) {
      const s = seen.get(id) || { help: false, days: new Set<string>() }
      if (e.meta.tipo === 'independente') s.days.add(new Date(e.t).toISOString().slice(0, 10))
      else s.help = true
      seen.set(id, s)
    }
  }
  const out = new Map<string, UnitState>()
  for (const [id, s] of seen) out.set(id, s.days.size >= 2 ? 'dominada' : s.days.size === 1 ? 'praticada' : 'apresentada')
  return out
}

// Unidades prontas para entrar (i+1): pré-requisitos ao menos praticados, ela mesma ainda não dominada.
export function nextUnits(lingua: string, states: Map<string, UnitState>): Unit[] {
  const ok = (id: string) => ['praticada', 'dominada'].includes(states.get(id) || 'nova')
  return UNITS.filter(u => u.lingua === lingua && states.get(u.id) !== 'dominada' && u.requer.every(ok))
}
