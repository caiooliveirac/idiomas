// Frase sua: o aluno escreve uma frase própria com o item. O Claude aponta uso e erros (producePrompt);
// o veredito é uma função determinística disso (D-34): sem uso → errado; 0 erro → certo; 1 erro → quase.
import { register } from '../../engine'
export const produceVerdict = (j: { uses: boolean; errors: number }) => (!j.uses ? 'wrong' : j.errors === 0 ? 'ok' : j.errors <= 1 ? 'near' : 'wrong') as 'ok' | 'near' | 'wrong'
export default register<{ lemma: string; pt?: string; model: string }, null>({
  id: 'produce', pt: 'frase sua', modality: 'write', input: 'ai',
  available: (c, x) => x.ai && !!c.lemma,
  prepare: c => ({ view: { lemma: c.lemma, pt: c.pt, model: c.front || c.lemma }, key: null }),
  grade: () => null,
})
