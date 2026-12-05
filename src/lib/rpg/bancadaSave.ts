// Gravação da bancada (frente de skills): um registro por personagem, em rpg/skills/bancada.
import * as db from '../store'
import { cleanBancada, type Bancada } from './bancada'
import { cleanClasse, type Classe } from './classes'
import { cleanOficina, type Oficina } from './oficina'

export const BANCADA_PATH = 'rpg/skills/bancada'
export const loadBancada = async (): Promise<Bancada> => cleanBancada(await db.get(BANCADA_PATH).catch(() => null))
export const saveBancada = (b: Bancada) => db.put(BANCADA_PATH, b, 300)

// Ofício do personagem (classes.ts), também da frente de skills.
export const CLASSE_PATH = 'rpg/skills/classe'
export const loadClasse = async (): Promise<Classe> => cleanClasse(await db.get(CLASSE_PATH).catch(() => null))
export const saveClasse = (c: Classe) => db.put(CLASSE_PATH, c, 300)

// Consertos da oficina da Frau Sommer (oficina.ts).
export const OFICINA_PATH = 'rpg/skills/oficina'
export const loadOficina = async (): Promise<Oficina> => cleanOficina(await db.get(OFICINA_PATH).catch(() => null))
export const saveOficina = (o: Oficina) => db.put(OFICINA_PATH, o, 300)
