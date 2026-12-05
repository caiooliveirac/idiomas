// W22 (D-88): atalhos do manifest. /?aba=estudar|campanha|mundo abre a aba certa uma vez, na abertura.

export type Atalho = 'estudar' | 'campanha' | 'mundo'
const ATALHOS: Atalho[] = ['estudar', 'campanha', 'mundo']

/** Lê `?aba=` da query. Valor desconhecido é ignorado. */
export function lerAtalho(search: string): Atalho | null {
  const v = new URLSearchParams(search).get('aba')
  return ATALHOS.includes(v as Atalho) ? (v as Atalho) : null
}

export interface Destino { aba: 'cards' | 'hoje' | 'campanha' | 'jogar'; vista?: '3d' }

/** "Estudar agora" vai para os cards se houver revisão na fila; sem fila, para o Hoje, onde está o diretor do dia. */
export function resolverAtalho(a: Atalho, ctx: { naFila: number }): Destino {
  if (a === 'estudar') return { aba: ctx.naFila > 0 ? 'cards' : 'hoje' }
  if (a === 'mundo') return { aba: 'jogar', vista: '3d' }
  return { aba: 'campanha' }
}

/** URL sem o `aba=` e com `#<aba>`: recarregar não repete o atalho. Os outros parâmetros (ex.: `sw=0`) ficam. */
export function urlSemAtalho(href: string, aba: string): string {
  const u = new URL(href)
  u.searchParams.delete('aba')
  const q = u.searchParams.toString()
  return u.pathname + (q ? '?' + q : '') + '#' + aba
}
