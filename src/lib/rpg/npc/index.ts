/**
 * Núcleo determinístico de vida dos moradores (RPG-03 / RPG-28 / RPG-29).
 *
 * Contrato para consumidores das partes t2 (telas da Aventura) e t3 (praça 3D):
 * - Elenco por idioma/região: `elenco(lang, regiao?)`, `moradorPorId(id, lang?)`, `relacoesDe(id, lang?)`.
 *   Idiomas sem elenco devolvem `[]` sem quebrar; alemão/Freiburg ('de' / 'de-altstadt') é o piloto com 24 NPCs.
 * - Relógio do jogo: `agoraDoJogo(estado, agoraReal)` devolve uma `Date` compatível direto com
 *   `ondeEsta`/`paradeiro`/`quemEstaEm` (`routines.ts`) e `calendar.ts`. Avance com `avancar(estado, min)`,
 *   `esperarAte(estado, agoraReal, 'manha' | 'tarde' | 'noite' | 'HH:MM')` ou `voltarAHoraReal()`.
 * - Presença: `ondeEstao(lang, d, regiao?)`, `quemEstaNo(lugarId, d, lang?, regiao?)`,
 *   `agruparPorLugar(lang, d, regiao?)`, `proximaAparicao(moradorOuId, lugarId, d, lang?)`.
 * - Memória do jogador por NPC (não substitui `bonds.ts`): `apresentar`, `registrarConversa`,
 *   `registrarFavor`, `registrarPresente`, `saudacao(npc, memoria, d)` e `comentaSobre(npc, memoriaGeral)`.
 * - Persistência isolada por idioma: `loadRelogio`/`saveRelogio` em `l-<lang>/rpg/npc/relogio` e
 *   `loadMemoria`/`saveMemoria` em `l-<lang>/rpg/npc/memoria` (ou `loadEstadoNpc(lang)`).
 *
 * Puro, determinístico, sem rede/IA e sem XP (D-84).
 */
export type {
  AlvoHorario,
  CategoriaNpc,
  ComentarioRelacao,
  ComplementoAncora,
  ComplementoResidente,
  FalaNpc,
  MemoriaMundo,
  MemoriaNpc,
  Morador,
  MotivoSaudacao,
  PresencaNpc,
  RegistroFavor,
  RegistroPresente,
  RelacaoNpc,
  RelacaoResolvida,
  RelacaoTipo,
  RelogioEstado,
  SaudacaoNpc,
  TratamentoNpc,
  UltimaConversa,
  UltimoEventoMemoria,
} from './types'

export { elenco, idiomasComElenco, moradorPorId, relacoesDe } from './elenco'

export {
  HORARIOS_PERIODO,
  MAX_AVANCO_MIN,
  agoraDoJogo,
  avancar,
  cleanRelogio,
  descreverAvanco,
  esperarAte,
  formatarHora,
  parseHorario,
  periodoDoDia,
  relogioInicial,
  voltarAHoraReal,
} from './relogio'

export {
  agruparPorLugar,
  ondeEstaMorador,
  ondeEstao,
  proximaAparicao,
  quemEstaNo,
} from './presenca'

export {
  MAX_FAVORES,
  MAX_NOME_LEN,
  MAX_PRESENTES,
  MAX_TEXTO_LEN,
  apresentar,
  cleanMemoriaMundo,
  cleanMemoriaNpc,
  comentaSobre,
  memoriaDe,
  memoriaNpcVazia,
  memoriaVazia,
  registrarConversa,
  registrarFavor,
  registrarPresente,
  saudacao,
} from './memoria'

export {
  loadEstadoNpc,
  CLOCK_EVENT,
  salvarPresente,
  loadMemoria,
  loadRelogio,
  memoriaPath,
  relogioPath,
  saveMemoria,
  saveRelogio,
} from './save'
