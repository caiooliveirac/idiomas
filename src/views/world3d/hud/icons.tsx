// W23: ícones do jogo. Traço único de 1,8 px em 24×24, sem emoji, para ficarem iguais em todo aparelho.
import type { Track } from '../../../lib/game/economy'

const P: Record<string, string> = {
  // trilhas (skills)
  cards: 'M7 4h11a1 1 0 0 1 1 1v13M5 7h10a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Zm2.5 5h5M7.5 15h3.5',
  ear: 'M8 9a4.5 4.5 0 1 1 8.2 2.6c-.9 1.2-2.2 1.9-2.2 3.6a3 3 0 0 1-5.6 1.5M11 10.2a1.6 1.6 0 1 1 2.5 1.3',
  book: 'M12 6.5C10 5 7.5 4.5 4 5v13c3.5-.5 6 0 8 1.5m0-13C14 5 16.5 4.5 20 5v13c-3.5-.5-6 0-8 1.5m0-13v13',
  mic: 'M12 3.5a2.8 2.8 0 0 1 2.8 2.8v5.2a2.8 2.8 0 0 1-5.6 0V6.3A2.8 2.8 0 0 1 12 3.5ZM6.5 11a5.5 5.5 0 0 0 11 0M12 16.5V20m-3 0h6',
  pen: 'M15.5 4.5l4 4L9 19H5v-4L15.5 4.5Zm-2.5 2.5l4 4',
  // lugares e ações
  dumbbell: 'M3.5 10v4m3-6v8m0-4h11m0-4v8m3-6v4',
  swords: 'M5 4l9 9m-2 4l5-5m2 7l-3-3M19 4l-9 9m2 4l-5-5m-2 7l3-3',
  door: 'M6 20V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v15M4 20h16m-6.5-8h.01',
  chat: 'M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 3.5V16H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z',
  map: 'M9 5 4 7v12l5-2 6 2 5-2V5l-5 2-6-2Zm0 0v12m6-10v12',
  person: 'M12 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6.5 8.5a6.5 6.5 0 0 1 13 0',
  tree: 'M12 3v18m0-13-4-3m4 7 5-4m-5 9-6-4m6 4 6-3',
  scroll: 'M7 4h11a2 2 0 0 1 0 4h-2v10a2 2 0 0 1-2 2H6a2 2 0 0 1 0-4h2V6a2 2 0 0 0-2-2Zm0 0a2 2 0 0 0-2 2v1m6 2h3m-3 3.5h3',
  quest: 'M12 4v10m0 4v.5',
  diamond: 'M12 3.5 20.5 12 12 20.5 3.5 12 12 3.5Z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6 6 18',
  sound: 'M4 9.5h3.5L12 6v12l-4.5-3.5H4v-5Zm11.5-.5a4 4 0 0 1 0 6m2.5-8.5a7.5 7.5 0 0 1 0 11',
  roll: 'M19 12a7 7 0 1 1-2-4.9M19 4v4h-4',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7.5 7.5 0 0 0-2-1.2L14.6 3h-4l-.4 2.6a7.5 7.5 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5a7.4 7.4 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7.5 7.5 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7.5 7.5 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z',
  exit: 'M14 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 8l-4 4 4 4m-4-4h10',
  fullscreen: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  star: 'M12 3.8l2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7 1-5.6-4.1-4 5.6-.8L12 3.8Z',
  shield: 'M12 3.5 19 6v5.5c0 4.3-3 7.4-7 9-4-1.6-7-4.7-7-9V6l7-2.5Z',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6v-9Z',
  play: 'M8 5.5v13l10.5-6.5L8 5.5Z',
  bag: 'M5 8h14l-1 12H6L5 8Zm4 0V6.5a3 3 0 0 1 6 0V8',
}
export type IconName = keyof typeof P

export const TRACK_ICON: Record<Track, IconName> = { vocab: 'cards', ouvir: 'ear', ler: 'book', falar: 'mic', escrever: 'pen' }
/** Ícone de cada prédio da Campanha (city.ts). */
export const STATION_ICON: Record<string, IconName> = { arquivo: 'cards', biblioteca: 'book', radio: 'ear', praca: 'mic', ginasio: 'dumbbell', arena: 'swords' }

export function Icon({ n, size = 20, className, title }: { n: IconName; size?: number; className?: string; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={n === 'quest' ? 3 : 1.8} strokeLinecap="round" strokeLinejoin="round"
      className={className} aria-hidden={title ? undefined : true} role={title ? 'img' : undefined}>
      {title && <title>{title}</title>}
      <path d={P[n]} />
    </svg>
  )
}

/** Caminho do ícone para desenhar no canvas do minimapa (Path2D). */
export const iconPath = (n: IconName) => P[n]
