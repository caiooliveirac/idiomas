// A mesma cidade isométrica da Campanha, com as portas e a ficha disponíveis no modo jogo.
import { useEffect, useMemo, useState } from 'react'
import { GRID_H, GRID_W, greet } from '../../lib/game/city'
import { cover } from '../../lib/covers'
import { worldFor } from '../../lib/world/worlds'
import { useSessionHold } from '../../lib/sessionGuard'
import CityMap from '../CityMap'
import type { World3DProps } from '../World3D'
import { Adventure } from '../rpg/Adventure'
import { GameMenu, GameMenuButton, leaveGame, type GamePanel } from './GameMenu'
import { BeastWin, GameWindow, JournalWin, SheetWin, SkillsWin, markIcon } from './hud/Hud'
import { RoomBody, ROOMS, TRACK_ROOM, type Room } from './hud/Interior'
import { Icon } from './hud/icons'
import type { Mark } from './hud/marks'
import { portasComEncontro, destinoRpg } from './hud/places'
import { carregarDiretor } from '../../lib/rpg/diretor/save'
import { encontrosNaRua, type EncontroRua } from '../../lib/rpg/diretor/rua'

type Panel = GamePanel | 'menu' | 'beast'
const shortcuts: Record<string, Panel> = { m: 'map', c: 'sheet', k: 'skills', u: 'adv', j: 'journal', b: 'beast' }

export function GameCity(p: World3DProps & { reason: string | null; on3d: () => void; onRefresh: () => void }) {
  const [panel, setPanel] = useState<Panel | null>(null)
  const [room, setRoom] = useState<{ location: string; content: Room } | null>(null)
  const world = useMemo(() => worldFor(p.code, greet(p.code), cover(p.code).light), [p.code])
  const city = world.title
  // O mesmo endereço no fallback 2.5D: sem física 3D, a entrada do mapa é
  // clicável. Ao fechar a Aventura, relê o save em vez de oferecer outra cena.
  const [encontros, setEncontros] = useState<EncontroRua[]>([])
  useEffect(() => {
    let on = true
    if (p.code !== 'de') { setEncontros([]); return }
    if (panel !== 'adv') void carregarDiretor().then(w => { if (on) setEncontros(encontrosNaRua(w, new Date())) }).catch(() => {})
    return () => { on = false }
  }, [p.code, panel])
  const marks = useMemo<Mark[]>(() => portasComEncontro(world, [
    ...p.stations.map(s => ({ kind: 'station' as const, id: s.id, name: s.label, label: s.sub, x: s.x + s.w / 2, z: s.y + s.d / 2, h: 0, go: s.go, state: s.badge ? 'todo' as const : 'idle' as const })),
    ...p.npcs.map(n => ({ kind: 'npc' as const, id: n.id, name: n.role, label: n.line, x: n.x, z: n.y, h: 0, go: n.go, state: n.done ? 'done' as const : 'todo' as const })),
  ], encontros), [world, p.stations, p.npcs, encontros])
  const stations = useMemo(() => p.stations.map(s => {
    const m = marks.find(m => m.kind === 'station' && m.id === s.id)
    return m && m.go !== s.go ? { ...s, go: m.go!, sub: m.label } : s
  }), [p.stations, marks])
  useSessionHold('mundo', !!room)
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const open = () => { setRoom(null); setPanel('adv') }
    addEventListener('idiomas:rpg-abrir', open)
    return () => { document.body.style.overflow = prev; removeEventListener('idiomas:rpg-abrir', open) }
  }, [])

  const close = () => { setRoom(null); setPanel(null); if (room || panel === 'adv') p.onRefresh() }
  function visit(target: string, name?: string) {
    setPanel(null)
    const destino = destinoRpg(target)
    if (destino) { dispatchEvent(new CustomEvent('idiomas:rpg-abrir', { detail: destino })); return }
    if (target === '#fera') { setPanel('beast'); return }
    if (target === 'campanha' || target === '#chefe') { setRoom({ location: 'Chefe da semana', content: { kind: 'boss' } }); return }
    const activity = ROOMS[target]
    if (activity) { setRoom({ location: name || activity.title, content: { kind: 'view', go: target } }); return }
    leaveGame(target)
  }
  const atMark = (m: Mark) => { if (m.go) visit(m.go, m.name) }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable=true]')) return
      const k = e.key.toLowerCase()
      if (k === 'escape') { e.preventDefault(); if (room || panel) close(); else setPanel('menu'); return }
      const dest = shortcuts[k]
      if (!room && dest && (p.hud || ['map', 'adv'].includes(dest))) { e.preventDefault(); setPanel(v => v === dest ? null : dest) }
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })
  const hud = p.hud
  return <section className="hud-full game-fallback" aria-label={city + ': jogo em tela cheia'}>
    <header className="game-fallback-header">
      <div><h1 className="display">{city}</h1><small>Cidade 2.5D · Nível {p.baseLv}</small></div>
      <GameMenuButton onClick={() => setPanel('menu')} />
    </header>
    {p.reason && <p className="game-fallback-reason" role="status">{p.reason}</p>}
    <div className="game-fallback-world" inert={!!panel || !!room}><CityMap {...p} stations={stations} onGo={visit} paused={!!panel || !!room} /></div>
    <nav className="game-fallback-links" aria-label="Atalhos do jogo" inert={!!panel || !!room}>
      <button onClick={() => setPanel('map')}><Icon n="map" size={18} />Mapa</button>
      {hud && <button onClick={() => setPanel('skills')}><Icon n="tree" size={18} />Habilidades</button>}
      {hud && <button onClick={() => setPanel('sheet')}><Icon n="person" size={18} />Níveis</button>}
      <button onClick={() => setPanel('adv')}><Icon n="diamond" size={18} />Aventura</button>
    </nav>
    {panel === 'menu' && <GameMenu onOpen={setPanel} onClose={close} on3d={p.on3d} onBeta={p.onWorldView && (() => p.onWorldView?.('beta'))} hasHud={!!hud} />}
    {panel === 'map' && <GameWindow title="Mapa da cidade" icon="map" sub={city} onClose={close} wide>
      <div className="game-fallback-map" aria-label="Prédios e moradores da cidade">
        {marks.map(m => <button key={m.kind + m.id} title={m.name} aria-label={m.name} data-kind={m.kind}
          style={{ left: m.x / GRID_W * 100 + '%', top: m.z / GRID_H * 100 + '%' }} onClick={() => atMark(m)}><Icon n={markIcon(m)} size={15} /></button>)}
      </div>
      <div className="game-fallback-locations">
        {marks.map(m => <button key={m.kind + m.id} className="game-menu-action" onClick={() => atMark(m)}>
          <Icon n={markIcon(m)} size={18} /><span>{m.name}<small>{m.label}</small></span>
        </button>)}
      </div>
    </GameWindow>}
    {panel === 'adv' && <Adventure lang={p.code} onClose={close} />}
    {panel === 'sheet' && hud && <SheetWin d={hud} onClose={close} onSkills={() => setPanel('skills')} />}
    {panel === 'skills' && hud && <SkillsWin d={hud} onClose={close} onTrain={t => visit(TRACK_ROOM[t])} />}
    {panel === 'beast' && hud && <BeastWin d={hud} onClose={close} onTrain={t => visit(TRACK_ROOM[t])} />}
    {panel === 'journal' && hud && <JournalWin d={hud} marks={marks} onClose={close} onMark={atMark} onQuest={q => visit(q.go)} />}
    {room && <div className="hud-room" role="dialog" aria-modal="true" aria-label={room.location}>
      <header className="hud-room-h"><Icon n="door" size={20} /><b className="display">{room.location}</b>
        <button className="btn sm ml-auto" onClick={close}><Icon n="exit" size={16} />Voltar à praça</button></header>
      <div className="hud-room-b"><RoomBody room={room.content} code={p.code} /></div>
    </div>}
  </section>
}
