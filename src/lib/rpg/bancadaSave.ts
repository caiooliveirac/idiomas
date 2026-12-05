// Gravação da bancada (frente de skills): um registro por personagem, em rpg/skills/bancada.
import * as db from '../store'
import { cleanBancada, type Bancada } from './bancada'

export const BANCADA_PATH = 'rpg/skills/bancada'
export const loadBancada = async (): Promise<Bancada> => cleanBancada(await db.get(BANCADA_PATH).catch(() => null))
export const saveBancada = (b: Bancada) => db.put(BANCADA_PATH, b, 300)
