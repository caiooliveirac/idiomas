// Digitar: do significado em português para o idioma-alvo. Aceita a forma de dicionário e a forma usada na frase.
import { register } from '../../engine'
import { typeAnswers } from '../../item'
import { judge } from '../../answer'
export default register<{ cue: string }, { answers: string[] }>({
  id: 'type', pt: 'digitar', modality: 'write', input: 'text',
  available: c => !!c.pt && !!c.lemma,
  prepare: c => ({ view: { cue: c.pt! }, key: { answers: typeAnswers(c) } }),
  grade: (a, _v, k, lang) => { const j = judge(String(a ?? ''), k.answers, lang); return { verdict: j.verdict, why: j.why, expected: j.expected } },
})
