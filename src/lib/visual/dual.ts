// Regras de codificação dual (Paivio; Mayer: coerência e sinalização) aplicadas em código.
// Pergunta do adendo do Meta: "sem a imagem o card fica mais fraco?". Se a resposta for não, a imagem é decorativa (proibida, D-35).
import type { Card } from '../fsrs'
import type { Mnemo } from './types'

export type DualVerdict = { ok: boolean; why: string }

/** Este card merece imagem? Cena e oclusão: a imagem É a pista. Mnemônico: só depois de esquecer (palavra difícil). */
export function imageEarns(c: Pick<Card, 'vis' | 'lapses' | 'state' | 'reps'>): DualVerdict {
  if (c.vis?.k === 'scene') return { ok: true, why: 'o objeto na cena é a pista de recuperação' }
  if (c.vis?.k === 'occl') return { ok: true, why: 'a posição na imagem é a pista de recuperação' }
  if ((c.lapses || 0) >= 1 || c.state === 'relearning') return { ok: true, why: 'palavra já esquecida: uma palavra-chave com imagem dá um gancho novo' }
  return { ok: false, why: 'card ainda não esquecido: uma imagem aqui seria decorativa' }
}

/** Mnemônico de palavra-chave válido: tem palavra-chave, a legenda a usa e o desenho tem conteúdo. */
export function mnemoEarns(m: Pick<Mnemo, 'keyword' | 'caption' | 'shapes'>): DualVerdict {
  const k = (m.keyword || '').trim()
  if (!k) return { ok: false, why: 'sem palavra-chave' }
  if (!m.caption.toLocaleLowerCase().includes(k.toLocaleLowerCase())) return { ok: false, why: 'a legenda não liga a palavra-chave à imagem' }
  if (m.shapes.length < 4) return { ok: false, why: 'desenho pobre demais para servir de pista' }
  return { ok: true, why: 'palavra-chave, legenda e imagem ligadas' }
}

/** Checklist da spec, para revisão de cenas novas (exibida no Handoff e usada nos testes das cenas embutidas). */
export const DUAL_CHECKLIST = [
  'Sem a imagem o card fica mais fraco? (se não, a imagem sai)',
  'Cada imagem mostra só o que será perguntado ou o contexto que ajuda a achar (coerência)',
  'O alvo é destacado e o rótulo fica junto do objeto, não numa legenda distante (sinalização, contiguidade)',
  'A frente pede produção antes de virar (Carpenter & Olson 2012)',
  'A resposta só aparece após tentativa (D-35)',
] as const
