// Lacuna: a frase do card com a forma usada em branco. A pista varia com a semente (significado, glosa no idioma,
// forma de dicionário); a correção é sempre a mesma: a forma que cabe na frase.
// Forma de dicionário no lugar da forma flexionada → "retry" (não conta tentativa), como os graders do Etude.
import { register } from '../../engine'
import { clozeParts, leaks } from '../../item'
import { judge } from '../../answer'

export type Cue = { kind: 'pt' | 'gloss' | 'lemma'; text: string }
export interface ClozeView { before: string; after: string; size: number; cue: Cue | null; audio?: boolean; rate?: number }
export interface ClozeKey { answer: string; lemma: string }

export function clozeCues(c: { lemma: string; pt?: string; de?: string }, answer: string, beginner: boolean): Cue[] {
  const cues: Cue[] = []
  if (c.pt) cues.push({ kind: 'pt', text: c.pt })
  if (c.de && !beginner) cues.push({ kind: 'gloss', text: c.de })
  // a forma de dicionário só serve de pista quando é diferente do que se escreve na lacuna
  if (c.lemma && c.lemma.trim().toLocaleLowerCase() !== answer.trim().toLocaleLowerCase()) cues.push({ kind: 'lemma', text: c.lemma })
  return cues
}

export function gradeCloze(a: unknown, k: ClozeKey, lang: string) {
  const j = judge(String(a ?? ''), k.answer, lang)
  if (j.verdict !== 'wrong') return { verdict: j.verdict, why: j.why, expected: k.answer }
  if (k.lemma && k.lemma !== k.answer && judge(String(a ?? ''), k.lemma, lang).verdict === 'ok')
    return { verdict: 'retry' as const, why: 'Essa é a forma de dicionário. Escreva a forma que cabe nesta frase.' }
  return { verdict: 'wrong' as const, expected: k.answer }
}

export default register<ClozeView, ClozeKey>({
  id: 'cloze', pt: 'lacuna', modality: 'write', input: 'text',
  available: c => { const p = clozeParts(c); return !!p && !leaks(c) && (p.before + p.after).trim().length > 0 },
  prepare(c, x, seed) {
    const p = clozeParts(c)
    if (!p) return null
    const cues = clozeCues(c, p.answer, ['A0', 'A1', 'A2'].includes(x.level || ''))
    return { view: { before: p.before, after: p.after, size: [...p.answer].length, cue: cues.length ? cues[seed % cues.length] : null }, key: { answer: p.answer, lemma: c.lemma } }
  },
  grade: (a, _v, k, lang) => gradeCloze(a, k, lang),
})
