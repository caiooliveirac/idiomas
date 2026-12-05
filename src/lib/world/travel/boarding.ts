import { actOnStage, loadStage, type StageSnapshot } from '../story/bridge'
import { railRoutes, type RailTrip } from './rail'
import { ESQUECIDO_ID } from '../../rpg/packs/relogio-esquecido'

type BoardingResult = { ok: true; snapshot: StageSnapshot } | { ok: false; snapshot: StageSnapshot; motivo: string }

/** Apenas a ponte t4 escreve a aventura. Após perder a página durante uma
 * partida, reler o Run e aplicar a aresta se necessário. A operação de item
 * tem o mesmo id nas variantes normal/assistida, portanto uma retomada entre
 * saves de inventário e Run não cobra nem dá outra passagem. */
export async function confirmRailBoarding(trip: RailTrip, clock = () => new Date()): Promise<BoardingResult> {
  const snapshot = await loadStage(clock())
  const route = railRoutes[trip.route]
  if (trip.phase !== 'boarding') return { ok: false, snapshot, motivo: 'Esta partida já foi confirmada.' }
  if (!trip.request) return { ok: true, snapshot }
  if (trip.request.quest !== ESQUECIDO_ID || !route.scene.arestas.includes(trip.request.edge))
    return { ok: false, snapshot, motivo: 'Esta passagem não corresponde à partida.' }
  if (snapshot.runs[ESQUECIDO_ID].no === route.after) return { ok: true, snapshot }
  if (snapshot.runs[ESQUECIDO_ID].no !== route.before)
    return { ok: false, snapshot, motivo: 'A pista mudou desde a última partida. Volte à plataforma para conferir o painel.' }
  const result = await actOnStage({ region: route.from.regionId, target: route.from.target, ...trip.request }, clock)
  if (result.ok && !result.saved)
    return { ok: false, snapshot: result.snapshot, motivo: 'A partida foi registrada nesta sessão, mas o save não confirmou a gravação. Confira e tente novamente.' }
  return result
}
