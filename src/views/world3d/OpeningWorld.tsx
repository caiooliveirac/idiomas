import { Icon } from './hud/icons'

export function OpeningWorld() {
  return (
    <div role="status" className="world-loading">
      <Icon n="map" size={34} />
      <span>Entrando na cidade…</span>
    </div>
  )
}
