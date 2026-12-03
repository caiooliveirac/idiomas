// Construções-alvo descritas por função comunicativa, válidas em qualquer idioma. O Claude mapeia para a forma
// do idioma da sessão (ex.: em alemão "Konjunktiv II / könnten Sie", em japonês "〜ていただけますか").
import type { TargetDef } from '../../lib/scenario/types'

export const T: Record<string, TargetDef> = {
  polite: { id: 'polite', pt: 'Pedido educado (condicional, modal de cortesia)', en: 'polite requests with the conditional or courtesy modals', cats: ['Registro', 'Conjugação'] },
  questions: { id: 'questions', pt: 'Perguntas abertas bem formadas', en: 'well-formed open questions (wh-questions, word order in questions)', cats: ['Ordem das palavras'] },
  past: { id: 'past', pt: 'Narrar no passado', en: 'narrating past events in the right past tense', cats: ['Tempo/Aspecto', 'Conjugação'] },
  time: { id: 'time', pt: 'Expressões de tempo e duração', en: 'time and duration expressions (since, for, ago, until) with the right prepositions', cats: ['Preposição/Partícula', 'Tempo/Aspecto'] },
  cause: { id: 'cause', pt: 'Explicar causa e consequência', en: 'explaining cause and consequence with subordinate clauses (because, so that, therefore)', cats: ['Conectivo', 'Ordem das palavras'], minLevel: 'A2' },
  compare: { id: 'compare', pt: 'Comparar opções', en: 'comparing options (comparatives, superlatives, rather than)', cats: ['Concordância', 'Escolha de palavra'] },
  hedge: { id: 'hedge', pt: 'Suavizar e negociar', en: 'hedging and negotiating (I would suggest, maybe we could, it might be)', cats: ['Registro', 'Colocação'], minLevel: 'B1' },
  instruct: { id: 'instruct', pt: 'Dar instruções claras', en: 'giving clear instructions (imperative or polite equivalent, sequencing words)', cats: ['Conjugação', 'Registro'] },
  objects: { id: 'objects', pt: 'Objetos e casos (quem faz o quê a quem)', en: 'direct and indirect objects, case or particle marking', cats: ['Caso/Declinação', 'Preposição/Partícula', 'Gênero/Artigo'] },
  numbers: { id: 'numbers', pt: 'Números, preços e datas', en: 'numbers, prices, dates and quantities said naturally', cats: ['Escolha de palavra', 'Concordância'] },
  reported: { id: 'reported', pt: 'Discurso indireto', en: 'reported speech (he said that…, she asked whether…)', cats: ['Ordem das palavras', 'Tempo/Aspecto', 'Conjugação'], minLevel: 'B1' },
  opinion: { id: 'opinion', pt: 'Opinião com argumento', en: 'giving an opinion with a supporting argument and a concession', cats: ['Conectivo', 'Colocação'], minLevel: 'A2' },
}
