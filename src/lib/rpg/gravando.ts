// Gravação do estado das abas da casa (casa.ts, banca.ts, imoveis.ts).
import * as db from '../store'

// Estado que acabou de mudar fica em memória até a gravação terminar (a aba pode remontar antes disso);
// depois volta a valer o que está gravado, que é o que a sincronização entre aparelhos atualiza.
// Se a gravação falhar de vez, a memória fica: melhor mostrar o que o jogador fez do que o estado velho.
export function estadoGravando<T>(path: string, clean: (raw: unknown) => T, delay = 300) {
  let recente: T | null = null
  let vez = 0
  return {
    load: async (): Promise<T> => recente ?? clean(await db.get(path).catch(() => null)),
    save: (st: T): Promise<boolean> => {
      recente = st
      const minha = ++vez
      return db.put(path, st, delay).then(ok => { if (ok && vez === minha) recente = null; return ok })
    },
  }
}
