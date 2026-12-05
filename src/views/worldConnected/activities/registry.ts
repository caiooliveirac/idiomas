// Atividades ambientais são endereçadas por lugar e alvo; não dependem de ConnectedWorld.
// Somente texto público/ações locais nesta interface (nenhum acesso ao caderno/XP).
import { lazy, type ComponentType } from 'react'
import type { Level } from '../../../lib/languages'
import { APOTHEKE_ID, APOTHEKERIN_ID, HOURS_ID } from '../../../lib/world/regions/interiors/apotheke'

export interface ActivityProps {
  regionId: string
  targetId: string
  lang: string
  level: Level
  visiting: boolean
}
export interface ActivityEntry {
  title: string
  prompt: string
  Panel: ComponentType<ActivityProps>
}
const Apotheke = lazy(() => import('./Apotheke'))

const activities = new Map<string, Readonly<Record<string, ActivityEntry>>>([
  [APOTHEKE_ID, {
    [APOTHEKERIN_ID]: { title: 'Atendimento na Apotheke', prompt: 'Falar', Panel: Apotheke },
    [HOURS_ID]: { title: 'Horários e plantão', prompt: 'Ler placa', Panel: Apotheke },
  }],
])
export function activityFor(placeId: string, targetId: string) {
  const targets = activities.get(placeId)
  return targets && Object.hasOwn(targets, targetId) ? targets[targetId] : undefined
}
