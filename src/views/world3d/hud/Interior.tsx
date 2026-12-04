// W23: entrar numa casa abre a atividade dela por cima do mundo, sem trocar de aba nem rolar a página.
// As abas são carregadas sob demanda (import dinâmico) para não pesar a Campanha.
import { lazy, Suspense, type ComponentType } from 'react'
import type { Track } from '../../../lib/game/economy'

const load = (f: () => Promise<{ default: ComponentType<any> }>) => lazy(f)
/** Destino da Campanha (city.ts / quests.ts) → aba que abre dentro do mundo. */
export const ROOMS: Record<string, { view: ComponentType<any>; title: string }> = {
  cards: { view: load(() => import('../../Cards')), title: 'Cards' },
  ler: { view: load(() => import('../../Read')), title: 'Ler' },
  ouvir: { view: load(() => import('../../Listen')), title: 'Ouvir' },
  produzir: { view: load(() => import('../../Produce')), title: 'Falar e escrever' },
  treinar: { view: load(() => import('../../Train')), title: 'Treinar' },
}
export const TRACK_ROOM: Record<Track, string> = { vocab: 'cards', ouvir: 'ouvir', ler: 'ler', falar: 'produzir', escrever: 'produzir' }
const Missions = load(() => import('../../Missions'))
const Boss = load(() => import('../../Boss'))

export type Room = { kind: 'view'; go: string } | { kind: 'mission'; id: string } | { kind: 'boss' }

export function RoomBody({ room, code }: { room: Room; code: string }) {
  const V = room.kind === 'view' ? ROOMS[room.go]?.view : null
  return (
    <Suspense fallback={<p className="text-muted p-6">Abrindo…</p>}>
      {room.kind === 'mission' ? <Missions initial={room.id} embedded /> : room.kind === 'boss' ? <div className="p-1"><Boss code={code} /></div> : V ? <V /> : null}
    </Suspense>
  )
}
