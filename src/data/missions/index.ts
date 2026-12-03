// Biblioteca de missões (W06). Definições sem texto no idioma-alvo: o conteúdo nasce no idioma da sessão.
import type { MissionDef } from '../../lib/scenario/types'
import { consulta } from './consulta'
import { aluguel } from './aluguel'
import { aeroporto } from './aeroporto'
import { congresso } from './congresso'
import { pitch } from './pitch'
import { detetive } from './detetive'

export const MISSIONS: MissionDef[] = [consulta, aluguel, aeroporto, congresso, pitch, detetive]
export const missionById = (id: string) => MISSIONS.find(m => m.id === id)
