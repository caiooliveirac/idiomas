import { estadoGravando } from '../gravando'
import { HIST_PATH, cleanHistorico } from './historico'

// Como a casa, a Bolsa pode desmontar antes da gravação terminar.
const posse = estadoGravando(HIST_PATH, cleanHistorico, 0)
export const loadHistorico = posse.load
export const saveHistorico = posse.save
