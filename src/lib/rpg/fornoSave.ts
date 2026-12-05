// Gravação da frente do forno, por personagem. Sem debounce: cada etapa é um checkpoint.
import * as db from '../store'
import { logEvent, validateEvent, type LearningEvent } from '../events'
import { cleanForno, confirmarEntrega, operacaoForno, type Encomenda, type Forno } from './forno'

export const FORNO_PATH = 'rpg/forno/encomendas'
export async function loadForno(): Promise<Forno> {
  await db.idle()
  return cleanForno(await db.get(FORNO_PATH).catch(() => null))
}
export const saveForno = (f: Forno) => db.put(FORNO_PATH, f)

// logEvent é best-effort: mesmo quando localStorage.setItem falha, pode devolver um
// evento mantido só em memória. O forno precisa comprovar a gravação para confirmar
// a entrega. Lê a fila local W01 (mesma chave de runtimeStore em events.ts, D-43),
// sem fallback em memória, flush ou acesso ao banco/rede. A leitura é síncrona com
// logEvent; no retry, devolve o evento já gravado com seu timestamp original.
export function registrarEvidenciaForno(f: Forno, c: Encomenda): LearningEvent | null {
  const n = f.andamento[c.id]
  const r = n?.resultado
  if (!r) return null
  const e = logEvent({
    id: operacaoForno(f, c, 'evidencia'),
    kind: 'roleplay_turn', result: 'done', modality: 'read', src: 'rpg',
    item: `forno/${c.id}`, hints: n.ajudas.reduce((total, h) => total + h.nivel, 0),
    meta: {
      rpg: 'forno', tipo: r.evidencia, nivel: n.nivel,
      desfecho: r.desfecho, tentativas: n.recuperou ? 2 : 1,
      unidades: r.desfecho === 'ruim-entregue' ? '' : c.unidades.join(','),
    },
  }, 'de')
  if (!e) return null
  try {
    const fila = JSON.parse(localStorage.getItem('id:evq:' + (db.S.uid || 'local')) || '[]')
    if (!Array.isArray(fila)) return null
    const gravado = fila.find(x => x?.id === e.id && x.lang === e.lang)
    return gravado && !validateEvent(gravado, e.lang).length ? gravado : null
  } catch { return null }
}

// Intento durável antes de aplicar efeitos. As promessas do store informam sucesso (inclusive
// após retry de unavailable); a fila ociosa, sozinha, não comprova nenhuma gravação.
// A evidência também precisa estar gravada na fila W01, que funciona offline.
// evidenciar só deve devolver true após registrarEvidenciaForno comprovar essa gravação.
export async function gravarEfeitosForno(f: Forno, c: Encomenda, efeitos: () => Promise<boolean>, evidenciar: () => boolean): Promise<Forno | null> {
  if (!await saveForno(f)) return null
  const escrita = efeitos()
  db.flushDelayed()
  if (!await escrita || !evidenciar()) return null
  const final = confirmarEntrega(f, c)
  return await saveForno(final) ? final : null
}
