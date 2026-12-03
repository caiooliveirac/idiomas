// Biblioteca de missões (W06). Definições sem texto no idioma-alvo: o conteúdo nasce no idioma da sessão.
import type { MissionDef } from '../../lib/scenario/types'
import { consulta } from './consulta'
import { aluguel } from './aluguel'
import { aeroporto } from './aeroporto'
import { congresso } from './congresso'
import { pitch } from './pitch'
import { detetive } from './detetive'
import { escape } from './escape'
import { mercado } from './mercado'
import { negociacao } from './negociacao'
import { entrevista } from './entrevista'

export const MISSIONS: MissionDef[] = [consulta, aluguel, aeroporto, congresso, pitch, detetive, escape, mercado, negociacao, entrevista]
export const missionById = (id: string) => MISSIONS.find(m => m.id === id)
