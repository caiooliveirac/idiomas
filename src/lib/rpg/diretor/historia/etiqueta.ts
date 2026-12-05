// Exercício de escrita guiada: compara com a formulação escolhida pelo autor da
// peça didática, sem fingir avaliar produção livre ou domínio de alemão.
const normalizar = (s: string) => s.normalize('NFC').toLocaleLowerCase('de')
  .replace(/[\p{P}\s]+/gu, ' ').trim()

export const etiquetaConfere = (resposta: string, modelo: string) =>
  !!normalizar(resposta) && normalizar(resposta) === normalizar(modelo)
