// Gravação da frente do forno, por personagem. Sem debounce: cada etapa é um checkpoint.
import * as db from '../store'
import { cleanForno, type Forno } from './forno'

export const FORNO_PATH = 'rpg/forno/encomendas'
export async function loadForno(): Promise<Forno> {
  await db.idle()
  return cleanForno(await db.get(FORNO_PATH).catch(() => null))
}
export const saveForno = (f: Forno) => db.put(FORNO_PATH, f)
// Inventário e memória usam o debounce geral do RPG. Enfileira antes de marcar a entrega confirmada.
export async function gravarEfeitosForno(): Promise<void> {
  db.flushDelayed()
  await db.idle()
}
