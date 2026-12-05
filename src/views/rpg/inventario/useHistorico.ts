import { useEffect, useRef, useState } from 'react'
import type { Inventory } from '../../../lib/rpg/items'
import type { Provenance } from '../../../lib/rpg/provenance'
import type { ContextoPosse } from '../../../lib/rpg/inventario/acoes'
import { reconciliarHistorico, registrarOperacao, type Historico } from '../../../lib/rpg/inventario/historico'
import { loadHistorico, saveHistorico } from '../../../lib/rpg/inventario/persistencia'
import { flushDelayed } from '../../../lib/store'

/** A Aventura mantém um só registro para Diário, Bolsa e Casa.
 * Esperamos a leitura antes de habilitar transações. Na troca de abas o store
 * mantém a gravação recente em memória (estadoGravando). */
export function useHistorico(inv: Inventory | undefined, prov: Provenance) {
  const [hist, setHist] = useState<Historico | null>(null)
  const ref = useRef<Historico | null>(null)
  useEffect(() => {
    let vivo = true
    void loadHistorico().then(h => { if (vivo) { ref.current = h; setHist(h) } })
    return () => { vivo = false }
  }, [])
  const atual = hist && inv && reconciliarHistorico(hist, inv, prov)
  useEffect(() => {
    if (atual && atual !== hist) {
      ref.current = atual; setHist(atual); void saveHistorico(atual)
    }
  }, [atual, hist])
  const registrar = (antes: Inventory, depois: Inventory, contexto: ContextoPosse, pv: Provenance) => {
    const h = registrarOperacao(ref.current || [], antes, depois, contexto, pv)
    ref.current = h; setHist(h)
    // A callback da Aventura já enfileirou o save de inv/prov/casa. Não deixe
    // o diário chegar antes da posse: dispara as gravações pendentes primeiro.
    flushDelayed()
    void saveHistorico(h)
  }
  return { hist: atual, registrar }
}

export type RegistroPosse = ReturnType<typeof useHistorico>
