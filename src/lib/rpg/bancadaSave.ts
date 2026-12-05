// Chaves das versões anteriores. Novas ações são gravadas juntas no save da Aventura.
import * as db from '../store'
import { cleanBancada, type Bancada } from './bancada'
import { cleanClasse, type Classe } from './classes'
import type { Inventory } from './items'
import type { Provenance } from './provenance'
import type { SkillLog } from './skills'

export interface BancadaChange {
  inv: Inventory
  skills: SkillLog
  provenance: Provenance
  bancada: Bancada
  classe: Classe
}

export const BANCADA_PATH = 'rpg/skills/bancada'
export const CLASSE_PATH = 'rpg/skills/classe'
export const loadBancada = async (): Promise<Bancada> => cleanBancada(await db.get(BANCADA_PATH, { strict: true }))
export const loadClasse = async (): Promise<Classe> => cleanClasse(await db.get(CLASSE_PATH, { strict: true }))
