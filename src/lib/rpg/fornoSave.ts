// Gravação da frente do forno, por personagem. Sem debounce: cada etapa é um checkpoint.
import * as db from '../store'
import { cleanForno, confirmarEntrega, type Encomenda, type Forno } from './forno'

export const FORNO_PATH = 'rpg/forno/encomendas'
export async function loadForno(): Promise<Forno> {
  await db.idle()
  return cleanForno(await db.get(FORNO_PATH).catch(() => null))
}
export const saveForno = (f: Forno) => db.put(FORNO_PATH, f)
// Intento durável antes de aplicar efeitos. As promessas do store informam sucesso (inclusive
// após retry de unavailable); a fila ociosa, sozinha, não comprova nenhuma gravação.
// A evidência usa a fila W01, que funciona offline. Só confirma quando todos os efeitos foram aceitos.
export async function gravarEfeitosForno(f: Forno, c: Encomenda, efeitos: () => Promise<boolean>, evidenciar: () => boolean): Promise<Forno | null> {
  if (!await saveForno(f)) return null
  const escrita = efeitos()
  db.flushDelayed()
  if (!await escrita || !evidenciar()) return null
  const final = confirmarEntrega(f, c)
  return await saveForno(final) ? final : null
}
