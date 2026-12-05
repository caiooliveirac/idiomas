import { useCallback, useEffect, useRef, useState } from 'react'
import type { Inventory } from '../../lib/rpg/items'
import type { QuestDef, Run } from '../../lib/rpg/quest'
import { AdventureConflict, loadAdventure, saveAdventure, type AdventureSnapshot } from '../../lib/rpg/save'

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
  const commit = useCallback(async (inv: Inventory, run: Run, edgeId?: string) => {
    if (writing.current || !snapshot) return false
    writing.current = true
    setBusy(true)
    try {
      const next = await saveAdventure(def, inv, run, snapshot.revision, edgeId)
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
  }, [def, snapshot])
  return { snapshot, commit, error, busy, reload: () => retry(n => n + 1) }
}
