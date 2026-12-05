// O contador genérico de tempo da Campanha não sabe a língua da cena.
// Registrar a sessão de exploração sem trocar app.global.current. Durante
// visita/carregamento/vagão, só uma atividade deliberada do caderno permite
// contar tempo nesse caderno; a história já registra sua evidência na língua
// da fala. Não se atribui tempo de visita a nenhum caderno.
export function worldClockCounts(notebook: string, scene: string | undefined, travelling: boolean, explicitStudy: boolean) {
  return explicitStudy || !travelling && scene === notebook
}
const scopes = new Map<symbol, { notebook: string; count: boolean }>()

export function worldClockScope(notebook: string, count: boolean): () => void {
  const id = Symbol(notebook)
  scopes.set(id, { notebook, count })
  return () => { scopes.delete(id) }
}

/** Sem palco beta montado não há atividade de língua a contar (abertura
 * lazy/reload). As vistas antigas conservam o comportamento anterior. */
export function notebookClockAllowed(notebook: string, beta: boolean) {
  const active = [...scopes.values()].filter(s => s.notebook === notebook)
  return active.length ? active.every(s => s.count) : !beta
}
