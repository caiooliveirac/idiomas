// Rotação de formato guiada por evidência: o mesmo item sobe a escada reconhecer → discriminar → recuperar →
// compreender → produzir. O agendador (FSRS) decide QUANDO o item volta; aqui só se decide COMO ele é perguntado.
import { typeOf, type Ctx, type Format, type Modality } from './engine'
import type { ItemLike } from './item'
import './types'

export type { Format, Modality, Ctx } from './engine'
export interface FxStat { n: number; ok: number; last: number; streak: number }
export type Fx = Partial<Record<Format, FxStat>>
export interface FxCard extends ItemLike { fx?: Fx; state?: string; lapses?: number }

const GAME_PT: Partial<Record<Format, string>> = { pairs: 'pares', crossword: 'cruzadas', rajada: 'rajada', voo: 'voo', dialogo: 'diálogo' }
const GAME_MOD: Partial<Record<Format, Modality>> = { pairs: 'recall', crossword: 'write', rajada: 'write', voo: 'write', dialogo: 'write' }
export const FORMAT_PT = new Proxy({} as Record<Format, string>, { get: (_t, k: string) => typeOf(k as Format)?.pt || GAME_PT[k as Format] || k })
export const MODALITY = new Proxy({} as Record<Format, Modality>, { get: (_t, k: string) => typeOf(k as Format)?.modality || GAME_MOD[k as Format] || 'recall' })

/** Degraus de evidência. Cada degrau prova algo que o anterior não prova. */
export const LADDER: { key: string; pt: string; formats: Format[]; optional?: boolean }[] = [
  { key: 'reconhece', pt: 'reconhecer', formats: ['flip', 'choose', 'pairs'] },
  { key: 'discrimina', pt: 'distinguir dos parecidos', formats: ['contrast'], optional: true },
  { key: 'recupera', pt: 'recuperar escrevendo', formats: ['cloze', 'type', 'crossword', 'rajada', 'voo'] },
  { key: 'compreende', pt: 'entender de ouvido e ordenar a frase', formats: ['audio-cloze', 'dictation', 'bricks'] },
  { key: 'produz', pt: 'produzir', formats: ['produce'] },
]
/** Formatos que aparecem dentro dos Cards (os outros são minijogos em grupo). */
export const CARD_FORMATS: Format[] = ['flip', 'choose', 'contrast', 'cloze', 'audio-cloze', 'type', 'dictation', 'bricks', 'produce']

export const available = (c: ItemLike, f: Format, x: Ctx) => !!typeOf(f)?.available(c, x)

const proven = (s?: FxStat) => !!s && s.streak >= 1
export function provenLevel(c: FxCard): number {
  let lv = -1
  LADDER.forEach((st, i) => { if (st.formats.some(f => proven(c.fx?.[f]))) lv = Math.max(lv, i) })
  return lv
}

const ago = (ms: number) => { const d = Math.round(ms / 864e5); return d <= 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d} dias` }

/** Escolhe o formato e devolve o porquê, em português, para mostrar na tela. */
export function pickFormat(c: FxCard, x: Ctx): { format: Format; reason: string } {
  const fx = c.fx || {}
  const now = x.now ?? Date.now()
  const has = Object.values(fx).some(s => s && s.n > 0)
  if (!has && (!c.state || c.state === 'new')) return { format: 'flip', reason: 'Primeiro encontro: frente e verso para conhecer o item antes de cobrar.' }
  const avail = (fs: Format[]) => fs.filter(f => CARD_FORMATS.includes(f) && available(c, f, x))
  const byFreshness = (fs: Format[]) => fs.slice().sort((a, b) => (fx[a]?.n || 0) - (fx[b]?.n || 0) || (fx[a]?.last || 0) - (fx[b]?.last || 0))
  // em (re)aprendizagem não passa de recuperar: reforça o que caiu
  const relearn = c.state === 'relearning' || c.state === 'learning'
  const top = LADDER.findIndex(s => s.key === 'recupera')
  for (let i = 0; i < LADDER.length; i++) {
    const st = LADDER[i]
    if (st.formats.some(f => proven(fx[f]))) continue
    const fs = byFreshness(avail(st.formats))
    if (!fs.length) continue
    if (relearn && i > top) break
    const f = fs[0]
    const prev = LADDER.slice(0, i).filter(s => s.formats.some(g => proven(fx[g]))).map(s => s.pt)
    const failed = fx[f] && fx[f]!.n > 0 && fx[f]!.streak === 0
    const reason = failed ? `Você errou ${FORMAT_PT[f]} da última vez: de novo, até ${st.pt} ficar provado.`
      : st.key === 'discrimina' ? `Há palavras parecidas com esta no seu baralho ou nos seus erros: falta ${st.pt}.`
        : prev.length ? `Já provou ${prev.join(' e ')}; falta ${st.pt}.` : `Ainda não há prova de que você consegue ${st.pt}.`
    return { format: f, reason }
  }
  // tudo provado (ou nada a mais disponível): manutenção variada pelo formato mais antigo
  const all = avail(CARD_FORMATS).sort((a, b) => (fx[a]?.last || 0) - (fx[b]?.last || 0) || (fx[a]?.n || 0) - (fx[b]?.n || 0))
  const f = all.find(g => g !== 'flip') || 'flip'
  const s = fx[f]
  return { format: f, reason: s?.last ? `Degraus provados; variando para manter: ${FORMAT_PT[f]} foi treinado ${ago(now - s.last)}.` : `Degraus provados; variando para manter: ${FORMAT_PT[f]} ainda não foi usado.` }
}

/** Atualiza a evidência do formato (imutável: devolve um Fx novo). */
export function recordFx(fx: Fx | undefined, f: Format, ok: boolean, now = Date.now()): Fx {
  const s = fx?.[f] || { n: 0, ok: 0, last: 0, streak: 0 }
  return { ...(fx || {}), [f]: { n: s.n + 1, ok: s.ok + (ok ? 1 : 0), last: now, streak: ok ? s.streak + 1 : 0 } }
}

/** Resumo legível da evidência de um item. Degraus opcionais só aparecem quando valem para ele. */
export function evidenceLine(c: FxCard, x?: Ctx): { pt: string; ok: boolean; seen: boolean }[] {
  return LADDER.filter(st => !st.optional || st.formats.some(f => (c.fx?.[f]?.n || 0) > 0) || (x && st.formats.some(f => available(c, f, x))))
    .map(st => ({ pt: st.key, ok: st.formats.some(f => proven(c.fx?.[f])), seen: st.formats.some(f => (c.fx?.[f]?.n || 0) > 0) }))
}
