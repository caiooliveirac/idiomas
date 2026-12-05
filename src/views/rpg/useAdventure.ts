import { useCallback, useEffect, useRef, useState } from 'react'
import type { Inventory } from '../../lib/rpg/items'
import type { QuestDef, Run } from '../../lib/rpg/quest'
import { AdventureConflict, loadAdventure, saveAdventure, saveBancadaChange, type AdventureSnapshot } from '../../lib/rpg/save'

import type { BancadaChange } from '../../lib/rpg/bancadaSave'

export function useAdventure(def: QuestDef) {
  const [snapshot, setSnapshot] = useState<AdventureSnapshot | null>(null)
  const [error, setError] = useState('')
  const [attempt, retry] = useState(0)
  const [busy, setBusy] = useState(false)
  const writing = useRef(false)
  useEffect(() => {
    let active = true
    setSnapshot(null)
    setError('')
    loadAdventure(def).then(s => { if (active) setSnapshot(s) })
      .catch(() => { if (active) setError('Não foi possível abrir o diário salvo. Tente carregar de novo.') })
    return () => { active = false }
  }, [def, attempt])
  const persist = useCallback(async (write: (revision: string) => Promise<AdventureSnapshot>) => {
    if (writing.current || !snapshot) return false
    writing.current = true
    setBusy(true)
    try {
      const next = await write(snapshot.revision)
      setSnapshot(next)
      setError('')
      return true
    } catch (e) {
      if (e instanceof AdventureConflict) {
        setSnapshot(e.current)
        setError(e.message)
      } else setError('Não foi possível salvar. Sua última ação pode ser repetida.')
      return false
    } finally {
      writing.current = false
      setBusy(false)
    }
  }, [snapshot])
  const commit = (inv: Inventory, run: Run, edgeId?: string) =>
    persist(revision => saveAdventure(def, inv, run, revision, edgeId))
  const commitBancada = (change: BancadaChange) =>
    persist(revision => saveBancadaChange(def, revision, change))
  return { snapshot, commit, commitBancada, error, busy, reload: () => retry(n => n + 1) }
}
