import { useEffect, useRef, useState } from 'react'
import { atlasNodes, reachableOnAtlas, type AtlasLink } from '../../lib/world/atlas'
import { railRoutes, routeAt } from '../../lib/world/travel/rail'
import type { RegionDef } from '../../lib/world/region'

interface Props {
  region: RegionDef
  links: readonly AtlasLink[]
  close(): void
  walk(exit: string): void
  travel(id: string): void
  railway(): void
  reason?: { region: string; text: string } | null
}

const points = new Map(atlasNodes.map(node => [node.id, node]))
const width = 720, height = 350
const railA = points.get('de-altstadt')!, railB = points.get('fr-saint-claire')!
const railPath = `M${railA.map.u * width} ${railA.map.v * height} q-38 -13 ${(railB.map.u - railA.map.u) * width} ${(railB.map.v - railA.map.v) * height}`

export default function WorldAtlas({ region, links, close, walk, travel, railway, reason }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [selected, select] = useState(region.id)
  const node = points.get(selected)!
  const current = selected === region.id
  const exit = region.exits.find(exit => exit.toRegion === selected)
  const rail = routeAt(region.id)
  const route = rail && railRoutes[rail]
  const reachable = reachableOnAtlas(region.id, atlasNodes, links).has(selected)

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => { element?.close() }
  }, [])

  function finish(action: () => void) {
    dialog.current?.close()
    action()
  }

  return (
    <dialog ref={dialog} aria-labelledby="world-atlas-title"
      onCancel={event => { event.preventDefault(); finish(close) }}
      onClick={event => { if (event.target === event.currentTarget) finish(close) }}
      className="m-auto max-h-[90svh] w-[min(94vw,58rem)] max-w-none rounded-xl border border-line bg-panel p-0 text-ink shadow-2xl backdrop:bg-[#172923]/65">
      <div className="p-3 sm:p-5">
        <header className="mb-3 flex items-center justify-between gap-3">
          <h2 className="display text-2xl" id="world-atlas-title">Mapa-múndi</h2>
          <button className="btn sm ghost" onClick={() => finish(close)} autoFocus>Fechar</button>
        </header>
        <div className="grid gap-3 sm:grid-cols-[1.5fr_1fr] sm:gap-4">
          <div>
            <div className="relative aspect-[72/35] overflow-hidden rounded-lg border border-[#aeb9a0] bg-[#cbdacf]">
              <svg viewBox={`0 0 ${width} ${height}`} className="absolute inset-0 h-full w-full" aria-hidden="true">
                <defs>
                  <pattern id="atlas-grid" width="40" height="35" patternUnits="userSpaceOnUse">
                    <path d="M40 0H0V35" fill="none" stroke="#6c9085" strokeOpacity=".22"/>
                  </pattern>
                  <linearGradient id="atlas-land" x2=".25" y2="1">
                    <stop stopColor="#efe7c9"/><stop offset="1" stopColor="#dbd4ae"/>
                  </linearGradient>
                </defs>
                <rect width={width} height={height} fill="url(#atlas-grid)" />
                <g fill="url(#atlas-land)" stroke="#99a489" strokeWidth="2.3" strokeLinejoin="round">
                  <path d="M32 69l33-21 44-4 29-19 54 13 34-5 36 24-14 28-40 12-12 30-29 8-15 31 14 26 16 1 13 19-18 12-32-22-17-29-35-21-9-27-31-13z"/>
                  <path d="M191 197l36 0 19 24 35 14 6 24-22 25-14 31-24 23-9-24-14-17 1-32-17-31-15-14z"/>
                  <path d="M240 25l31-16 43 7 14 16-22 18-20 20-31-13z"/>
                  <path d="M283 146L278 128 294 111 296 100 314 89 340 85 346 48l25-19 8 22-13 25 38-5 34-26 53-9 35 14 36-8 67 22 53-2 24 20-28 15-10 25-32 10-18 34-31 13-8 29-23-12-20-26-16 18-6 27-20-2-13-32-24-16-34 4-20-21-31 1-23-17-21 13z"/>
                  <path d="M319 144l33-7 31 9 31 27 8 31-16 17-20 47-26 14-14-37-10-25-33-18-11-25z"/>
                  <path d="M428 244l8 11-3 18-9 12-5-6zM608 133l13-18 12-2-2 19-7 16-12 11-7-9zM290 90l13-10 1 12-4 14-10 2zM549 212l21 9 16-6 25 16-17 11-22-7-18-8z"/>
                  <path d="M574 269l26-28 31 6 27-7 22 25-7 27-29 15-18-17-33 16-19-15zM692 299l12-19 10 5-8 19-12 12-7-4z"/>
                </g>
                <g fill="none" stroke="#aeb092" strokeWidth="1.5" strokeLinecap="round" opacity=".65">
                  <path d="M120 72l13 19 2 23 17 29m51 80 16 29 6 30 12 23M338 171l17 19 28 7 13 18m80-106 29-12 35 8 24 16m47 149 16-7 26 8"/>
                  <path d="M83 104l21 5m125 119 14 8m116-31 12 4m131-85 25 3m36 15 13 6"/>
                </g>
                <g transform="translate(65 255)" stroke="#5a766b" fill="none">
                  <circle r="22" strokeOpacity=".48"/><path d="M-15 0h30M0-16v32"/>
                  <path d="M0-17 5 0 0 17-5 0z" fill="#e9debf"/><path d="M0-17 5 0H-5z" fill="#5a766b"/>
                  <text y="-28" textAnchor="middle" fill="#405e51" stroke="none" fontSize="15" fontFamily="Georgia">N</text>
                </g>
                {links.map(([from, to]) => {
                  const a = points.get(from)!, b = points.get(to)!
                  const open = a.status === 'available' && b.status === 'available'
                  const x = a.map.u * width, y = a.map.v * height, dx = b.map.u * width, dy = b.map.v * height
                  return <path key={`${from}-${to}`} d={`M${x} ${y} Q${(x + dx) / 2} ${(y + dy) / 2 - (open ? 1 : 27)} ${dx} ${dy}`}
                    fill="none" stroke={open ? '#346451' : '#988b70'} strokeWidth={open ? 3.8 : 2.4}
                    strokeDasharray={open ? undefined : '6 7'} strokeLinecap="round" />
                })}
                {/* A linha de trem é independente do grafo de estrada/atlas. */}
                <path d={railPath}
                  stroke="#ad7342" strokeWidth="5" fill="none" strokeLinecap="round" />
                <path d={railPath}
                  stroke="#f1dfb9" strokeWidth="2" strokeDasharray="3 4" fill="none" />
              </svg>
              {atlasNodes.map(pin => (
                <button type="button" key={pin.id} aria-label={pin.place} aria-pressed={selected === pin.id} tabIndex={-1}
                  onClick={() => select(pin.id)}
                  className={`absolute grid size-6 sm:size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full ${selected === pin.id ? 'bg-[#2b6554]/20' : ''}`}
                  style={{ left: `${pin.map.u * 100}%`, top: `${pin.map.v * 100}%` }}>
                  <span className={`rounded-full border-2 ${pin.id === region.id ? 'size-3.5 border-white bg-[#224d3f] ring-2 ring-[#305c4d]' :
                    pin.status === 'available' ? 'size-3 border-[#ede7c9] bg-[#477962] ring-1 ring-[#477962]' : 'size-2.5 border-[#756b56] bg-[#f1ead1]'}`} />
                </button>
              ))}
            </div>
            {route && <div className="mt-2 rounded-lg border border-line p-2 text-xs">
              <b className="text-[#a36f38]">━ Trem · linha fictícia</b>
              <p className="mt-1"><span lang="de">{railRoutes['freiburg-saint-claire'].from.sign}</span> ↔ <span lang="fr">{railRoutes['freiburg-saint-claire'].to.sign}</span></p>
              <p className="text-muted">A pé até a plataforma; embarque pelo painel de partidas.</p>
              <button className="btn sm mt-1" onClick={() => finish(railway)}>Ir à plataforma</button>
            </div>}
            <div className="mt-3 grid min-h-25 content-start gap-2 rounded-lg border border-line p-3" aria-live="polite">
              <div>
                <h3 className="font-semibold leading-tight" lang={node.lang}>{node.name}</h3>
                <p className="mt-1 text-sm text-muted">{node.description}</p>
                {reason?.region === node.id && <p className="mt-1 text-sm font-semibold">◆ {reason.text}</p>}
              </div>
              {node.status === 'planned' && <p className="text-sm font-semibold">Em breve</p>}
              {current && <p className="text-sm font-semibold">Você está aqui</p>}
              {reachable && <div className="flex flex-wrap gap-2">
                <button className="btn sm" onClick={() => travel(selected)}>Viajar</button>
                {exit && <button className="btn sm ghost" onClick={() => walk(exit.id)}>Ver saída</button>}
              </div>}
              {!current && node.status === 'available' && !reachable && <p className="text-sm text-muted">Sem ligação com a região atual.</p>}
            </div>
          </div>
          <ul className="grid content-start gap-1.5" aria-label="Regiões">
            {atlasNodes.map(pin => (
              <li key={pin.id}>
                <button type="button" onClick={() => select(pin.id)} aria-pressed={selected === pin.id} aria-label={pin.place}
                  aria-current={region.id === pin.id ? 'location' : undefined}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 ${selected === pin.id ? 'border-ink bg-[#85a592]/15' : 'border-line'}`}>
                  <span><b className="block" lang={pin.lang}>{pin.name}</b><small className="text-muted">{pin.place}</small>{reason?.region === pin.id && <small className="block font-semibold">◆ {reason.text}</small>}</span>
                  {region.id === pin.id && <span className="text-xs text-muted">Região atual</span>}
                  {pin.status === 'planned' && <span className="text-xs text-muted">Em breve</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </dialog>
  )
}
