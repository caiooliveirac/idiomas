import { missionById } from '../data/missions'
import type { Npc, Station } from '../lib/game/city'
import { goTo } from './CityMap'

export default function WorldStudyLinks({ stations, npcs, missions, openMission, canStudy, onGo = goTo, expanded }: {
  stations: Station[]
  npcs: Npc[]
  missions: readonly { mission: string; name: string }[]
  openMission(id: string): void
  canStudy?(): boolean
  onGo?(go: string): void
  expanded?: boolean
}) {
  function visit(go: string) {
    if (!canStudy || canStudy()) onGo(go)
  }
  const links = <ul className="grid gap-1.5 mt-2">
    {stations.map(s => <li key={s.id} className="flex justify-between gap-3"><span><b className="font-semibold">{s.label}</b> <span className="text-muted">· {s.sub}</span></span><button className="btn sm ghost" onClick={() => visit(s.go)}>Ir</button></li>)}
    {npcs.map(n => <li key={n.id} className="flex justify-between gap-3"><span><b className="font-semibold">{n.done ? '✓ ' : '! '}{n.role}:</b> <span className="text-muted">{n.line}</span></span>{!n.done && <button className="btn sm ghost flex-none" onClick={() => visit(n.go)}>Ir</button>}</li>)}
    {missions.filter(m => missionById(m.mission)).map(m => <li key={m.mission} className="flex justify-between gap-3"><span><b className="font-semibold">✦ {m.name}:</b> <span className="text-muted">{missionById(m.mission)!.title}</span></span><button className="btn sm ghost flex-none" onClick={() => openMission(m.mission)}>Abrir</button></li>)}
  </ul>
  if (expanded) return links
  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer text-muted">Lista de prédios e desafios</summary>
      {links}
    </details>
  )
}
