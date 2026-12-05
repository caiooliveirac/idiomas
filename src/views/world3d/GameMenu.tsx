import { useEffect, useState } from 'react'
import { go } from '../../state'
import { GameWindow } from './hud/Hud'
import { Icon } from './hud/icons'
import './gameMenu.css'

export type GamePanel = 'map' | 'adv' | 'journal' | 'skills' | 'sheet'

type FullscreenDocument = Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void }
type FullscreenRoot = HTMLElement & { webkitRequestFullscreen?: () => void }

function fullscreenElement() {
  return document.fullscreenElement || (document as FullscreenDocument).webkitFullscreenElement
}

async function exitScreen() {
  if (!fullscreenElement()) return
  if (document.exitFullscreen) await document.exitFullscreen()
  else (document as FullscreenDocument).webkitExitFullscreen?.()
}

export function leaveGame(view: string) {
  void exitScreen().catch(() => {})
  go(view)
}

function FullscreenButton() {
  const [active, setActive] = useState(() => !!fullscreenElement())
  const [notice, setNotice] = useState('')
  useEffect(() => {
    const sync = () => { setActive(!!fullscreenElement()); setNotice('') }
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('webkitfullscreenchange', sync)
    return () => { document.removeEventListener('fullscreenchange', sync); document.removeEventListener('webkitfullscreenchange', sync) }
  }, [])
  async function toggle() {
    const root = document.documentElement as FullscreenRoot
    try {
      if (fullscreenElement()) await exitScreen()
      else if (root.requestFullscreen) await root.requestFullscreen()
      else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen()
      else setNotice('A tela cheia do navegador está indisponível neste aparelho.')
    } catch { setNotice('O navegador manteve a visualização atual.') }
  }
  return <><button type="button" className="game-menu-action" aria-pressed={active} onClick={() => void toggle()}>
    <Icon n="fullscreen" size={18} />{active ? 'Sair da tela cheia' : 'Tela cheia'}
  </button>{notice && <small role="status">{notice}</small>}</>
}

const worldLinks = [
  { panel: 'map', label: 'Mapa', icon: 'map', key: 'M' },
  { panel: 'adv', label: 'Aventura', icon: 'diamond', key: 'U' },
  { panel: 'journal', label: 'Diário', icon: 'scroll', key: 'J' },
] as const
const playerLinks = [
  { panel: 'sheet', label: 'Níveis e ficha', icon: 'person', key: 'C' },
  { panel: 'skills', label: 'Árvore de habilidades', icon: 'tree', key: 'K' },
] as const

export function GameMenuButton({ onClick }: { onClick: () => void }) {
  return <button type="button" className="game-menu-trigger" aria-label="Menu do jogo" aria-haspopup="dialog" onClick={onClick}>
    <svg width="17" height="17" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M2 4h12M2 8h12M2 12h12" /></svg>Menu
  </button>
}

export function GameMenu({ onOpen, onClose, onSettings, on3d, onBeta, onExit, hasHud }: {
  onOpen: (panel: GamePanel) => void; onClose: () => void; onSettings?: () => void; on3d?: () => void; onBeta?: () => void; onExit?: () => void; hasHud: boolean
}) {
  const links = (list: readonly (typeof worldLinks[number] | typeof playerLinks[number])[]) =>
    list.map(({ panel, label, icon, key }) => (hasHud || !['sheet', 'skills', 'journal'].includes(panel)) &&
      <button type="button" key={panel} className="game-menu-action" onClick={() => onOpen(panel)}>
        <Icon n={icon} size={18} />{label}<kbd>{key}</kbd>
      </button>)
  function openAdventure(tab: 'bolsa' | 'oficio' | 'cidade') {
    dispatchEvent(new CustomEvent('idiomas:rpg-abrir', { detail: { aba: tab } }))
    onOpen('adv')
  }
  return <GameWindow title="Menu do jogo" icon="map" onClose={onClose}>
    <nav aria-label="Menu do jogo" className="game-menu-groups">
      <section><h3>Exploração</h3>{links(worldLinks)}
        <button type="button" className="game-menu-action" onClick={() => openAdventure('cidade')}><Icon n="map" size={18} />Cidade</button>
        <button type="button" className="game-menu-action" onClick={() => openAdventure('bolsa')}><Icon n="bag" size={18} />Bolsa</button>
        {onBeta && <button type="button" className="game-menu-action" onClick={onBeta}><Icon n="map" size={18} />Mundo (beta)</button>}
      </section>
      <section><h3>Personagem</h3>{links(playerLinks)}
        <button type="button" className="game-menu-action" onClick={() => openAdventure('oficio')}><Icon n="gear" size={18} />Ofícios</button>
      </section>
      <section><h3>Estudo</h3>
        <button type="button" className="game-menu-action" onClick={() => leaveGame('hoje')}><Icon n="book" size={18} />Meu caderno</button>
        <button type="button" className="game-menu-action" onClick={() => leaveGame('idiomas')}><Icon n="chat" size={18} />Idiomas</button>
      </section>
      <section><h3>Sistema</h3>
        {onSettings && <button type="button" className="game-menu-action" onClick={onSettings}><Icon n="gear" size={18} />Ajustes</button>}
        {on3d && <button type="button" className="game-menu-action" onClick={on3d}><Icon n="play" size={18} />Voltar ao 3D</button>}
        <FullscreenButton />
        <button type="button" className="game-menu-action" onClick={onExit || (() => leaveGame('campanha'))}><Icon n="exit" size={18} />Sair para a Campanha</button>
      </section>
    </nav>
  </GameWindow>
}
