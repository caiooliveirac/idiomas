// Vínculos e histórias em várias sessões (RPG-23, com a agência de NPC do RPG-28).
// Um vínculo é uma pessoa ou um animal do mundo com quem o jogador vive capítulos de história ao longo
// de dias. Cada capítulo é uma QuestDef comum (quest.ts), validada como qualquer outra.
//
// Regras do backlog ("Vínculos, histórias pessoais…") que este módulo garante por construção:
// - o relógio é de dias JOGADOS: um mês fora conta como um dia; nada envelhece, adoece ou se perde por ausência;
// - não há medidor de afeto nem compra de afeto: o vínculo cresce só pelos capítulos vividos juntos;
// - o NPC toma a iniciativa (convida), mas recusar é respeitado: ele não volta a insistir, e o jogador pode
//   pedir o capítulo depois, quando quiser;
// - a memória do NPC é limitada (os fatos recentes), mas os marcos (capítulos feitos) ficam para sempre;
// - a saudação muda com o que ele lembra, e a volta depois de uma ausência é recebida sem culpa.
// Puro e determinístico: nada aqui grava, chama rede ou paga XP (D-84).

export type BondKind = 'animal' | 'vizinho' | 'amigo' | 'familia' | 'romance'

export interface Chapter {
  id: string
  quest: string // id da QuestDef do capítulo
  titulo: string
  convite: string // o que o NPC propõe, em português (UI); a fala na língua fica no conteúdo
  requer?: string[] // capítulos que precisam estar feitos
  depoisDe?: number // dias jogados desde o último capítulo exigido
  iniciativa: 'npc' | 'jogador'
  companheiro?: boolean // ao terminar, o vínculo passa a acompanhar o jogador no mundo (opcional)
}

export interface BondDef {
  id: string
  npc: string // id do NPC no mundo
  nome: string
  tipo: BondKind
  responsavel?: string // animal ou criança: NPC adulto que responde por ele
  lingua: string
  gosta: string[] // preferências que o conteúdo pode usar (presentes, passeios)
  limites: string[] // o que o NPC não aceita; o conteúdo não pode forçar
  capitulos: Chapter[]
  // quem fica sabendo dos capítulos (relações entre NPCs, RPG-28): ao terminar um capítulo, cada um guarda
  // "soube:<vínculo>:<capítulo>" na memória e pode comentar com o jogador
  conhecidos?: string[]
  companhia?: string // como a UI chama quem acompanha ("a Luna"), quando algum capítulo dá companhia
}

export type ChapterState = 'convidado' | 'aceito' | 'recusado' | 'feito'
export interface Memory { dia: number; fato: string; quando?: string } // data civil, se a passagem registrou um encontro real

export interface BondState {
  capitulos: Record<string, ChapterState>
  feitoEm: Record<string, number> // capítulo → dia jogado em que terminou
  memoria: Memory[] // os fatos recentes (limitados)
  visto?: string // última data real em que o jogador esteve com ele (AAAA-MM-DD)
  companheiro?: boolean // acompanha o jogador; o jogador liga e desliga quando quiser
}

export interface BondWorld {
  dia: number // dias jogados
  ultimaData: string | null
  bonds: Record<string, BondState>
}

export const MEM_MAX = 8
export const RETORNO_DIAS = 3 // ausência real a partir da qual a saudação é de reencontro

export const emptyWorld = (): BondWorld => ({ dia: 0, ultimaData: null, bonds: {} })
const emptyBond = (): BondState => ({ capitulos: {}, feitoEm: {}, memoria: [] })
const bondOf = (w: BondWorld, id: string) => w.bonds[id] || emptyBond()
const withBond = (w: BondWorld, id: string, b: BondState): BondWorld => ({ ...w, bonds: { ...w.bonds, [id]: b } })

// Abriu o jogo num dia novo: avança um dia jogado, não importa quanto tempo passou lá fora.
export function tick(w: BondWorld, hoje: string): BondWorld {
  if (w.ultimaData === hoje) return w
  return { ...w, dia: w.dia + 1, ultimaData: hoje }
}

function liberado(st: BondState, ch: Chapter, dia: number): boolean {
  for (const r of ch.requer || []) if (st.capitulos[r] !== 'feito') return false
  if (ch.depoisDe && ch.requer?.length) {
    const ultimo = Math.max(...ch.requer.map(r => st.feitoEm[r] ?? Infinity))
    if (dia - ultimo < ch.depoisDe) return false
  }
  return true
}

// Capítulos que o NPC propõe agora por iniciativa própria: no máximo um por vínculo, nunca um recusado,
// e nada enquanto outro capítulo dele está em andamento.
export function convites(defs: readonly BondDef[], w: BondWorld): { bond: BondDef; capitulo: Chapter }[] {
  const out: { bond: BondDef; capitulo: Chapter }[] = []
  for (const b of defs) {
    const st = bondOf(w, b.id)
    if (Object.values(st.capitulos).includes('aceito')) continue
    const ch = b.capitulos.find(c => st.capitulos[c.id] === 'convidado')
      || b.capitulos.find(c => c.iniciativa === 'npc' && !st.capitulos[c.id] && liberado(st, c, w.dia))
    if (ch) out.push({ bond: b, capitulo: ch })
  }
  return out
}

// O que o jogador pode começar por conta própria: inclui o que recusou antes (pedir depois é sempre possível).
export function disponiveis(b: BondDef, w: BondWorld): Chapter[] {
  const st = bondOf(w, b.id)
  return b.capitulos.filter(c => st.capitulos[c.id] !== 'feito' && st.capitulos[c.id] !== 'aceito' && liberado(st, c, w.dia))
}

export function lembrar(w: BondWorld, bondId: string, fato: string, quando?: string): BondWorld {
  const st = bondOf(w, bondId)
  if (st.memoria.some(m => m.fato === fato && m.dia === w.dia)) return w
  return withBond(w, bondId, { ...st, memoria: [...st.memoria, { dia: w.dia, fato, ...(quando ? { quando } : {}) }].slice(-MEM_MAX) })
}

// O NPC fez o convite (aparece no balão). Idempotente.
export function convidar(w: BondWorld, bondId: string, chId: string): BondWorld {
  const st = bondOf(w, bondId)
  if (st.capitulos[chId]) return w
  return withBond(w, bondId, { ...st, capitulos: { ...st.capitulos, [chId]: 'convidado' } })
}

// Aceitar ou recusar. Recusar não tem custo nem volta como cobrança; aceitar um capítulo já recusado
// (o jogador pediu depois) vale normalmente.
export function responder(w: BondWorld, bondId: string, chId: string, r: 'aceitar' | 'recusar'): BondWorld {
  const st = bondOf(w, bondId)
  const cur = st.capitulos[chId]
  if (cur === 'feito') return w
  const novo: ChapterState = r === 'aceitar' ? 'aceito' : 'recusado'
  if (cur === novo) return w
  const w2 = withBond(w, bondId, { ...st, capitulos: { ...st.capitulos, [chId]: novo } })
  return lembrar(w2, bondId, `${r === 'aceitar' ? 'aceitou' : 'recusou'}:${chId}`)
}

export function concluir(w: BondWorld, def: BondDef, chId: string): BondWorld {
  const st = bondOf(w, def.id)
  if (st.capitulos[chId] === 'feito') return w
  const ch = def.capitulos.find(c => c.id === chId)
  const w2 = withBond(w, def.id, {
    ...st,
    capitulos: { ...st.capitulos, [chId]: 'feito' },
    feitoEm: { ...st.feitoEm, [chId]: w.dia },
    companheiro: st.companheiro || !!ch?.companheiro,
  })
  let w3 = lembrar(w2, def.id, `feito:${chId}`)
  for (const npc of def.conhecidos || []) w3 = lembrar(w3, npc, `soube:${def.id}:${chId}`)
  return w3
}

// A fala mais recente que um NPC tem a dizer pelo que lembra (memória limitada: o que saiu da memória não volta).
export function lembranca<T>(w: BondWorld, npc: string, falas: Readonly<Record<string, T>> | undefined): { fato: string; fala: T } | null {
  if (!falas) return null
  const m = [...(w.bonds[npc]?.memoria || [])].reverse().find(x => falas[x.fato])
  return m ? { fato: m.fato, fala: falas[m.fato] } : null
}

// O jogador liga ou desliga a companhia (o animal não some nem fica triste: só fica em casa).
export function acompanhar(w: BondWorld, def: BondDef, sim: boolean): BondWorld {
  const st = bondOf(w, def.id)
  const pode = def.capitulos.some(c => c.companheiro && st.capitulos[c.id] === 'feito')
  if (!pode && sim) return w
  return withBond(w, def.id, { ...st, companheiro: sim })
}

export type Greeting = 'primeira' | 'reencontro' | 'depois-recusa' | 'depois-capitulo' | 'rotina'

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)

// Como o NPC recebe o jogador, pelo que lembra. Ausência vira "que bom te ver", nunca cobrança.
export function saudacao(w: BondWorld, bondId: string, hoje: string): { tipo: Greeting; capitulo?: string } {
  const st = bondOf(w, bondId)
  if (!st.visto) return { tipo: 'primeira' }
  if (daysBetween(st.visto, hoje) >= RETORNO_DIAS) return { tipo: 'reencontro' }
  const last = st.memoria[st.memoria.length - 1]
  if (last?.fato.startsWith('recusou:')) return { tipo: 'depois-recusa', capitulo: last.fato.slice(8) }
  if (last?.fato.startsWith('feito:') && last.dia === w.dia) return { tipo: 'depois-capitulo', capitulo: last.fato.slice(6) }
  return { tipo: 'rotina' }
}

// Encontrou o NPC hoje (marca a data real, só para escolher a saudação da próxima vez).
export function encontrar(w: BondWorld, bondId: string, hoje: string): BondWorld {
  const st = bondOf(w, bondId)
  return st.visto === hoje ? w : withBond(w, bondId, { ...st, visto: hoje })
}

export function cleanBondWorld(x: unknown): BondWorld {
  const v = x as BondWorld | null
  if (!v || typeof v !== 'object' || typeof v.dia !== 'number' || typeof v.bonds !== 'object' || !v.bonds) return emptyWorld()
  const bonds: Record<string, BondState> = {}
  for (const [id, b] of Object.entries(v.bonds)) {
    if (!b || typeof b !== 'object') continue
    bonds[id] = {
      capitulos: b.capitulos && typeof b.capitulos === 'object' ? b.capitulos : {},
      feitoEm: b.feitoEm && typeof b.feitoEm === 'object' ? b.feitoEm : {},
      memoria: Array.isArray(b.memoria) ? b.memoria.filter(m => m && typeof m.fato === 'string').slice(-MEM_MAX) : [],
      visto: typeof b.visto === 'string' ? b.visto : undefined,
      companheiro: !!b.companheiro,
    }
  }
  return { dia: Math.max(0, Math.floor(v.dia)), ultimaData: typeof v.ultimaData === 'string' ? v.ultimaData : null, bonds }
}
