// Frente e verso: o aluno lembra e se avalia. Único tipo sem correção automática (como o Basic do Anki).
import { register } from '../../engine'
import { plainFront } from '../../item'
export default register({
  id: 'flip', pt: 'frente e verso', modality: 'recall', input: 'self',
  available: () => true,
  prepare: c => ({ view: { front: c.front || `**${c.lemma}**` }, key: { lemma: c.lemma, pt: c.pt, text: plainFront(c) } }),
  grade: () => null,
})
