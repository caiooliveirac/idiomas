// Ilustrações SVG originais desta implementação (#324/#357), autor: contribuidores do
// projeto Idiomas; licença ISC (package.json). Sem fontes, imagens ou assets externos.
import type { Figura } from '../../../lib/rpg/inventario/types'
import { Icon } from '../../world3d/hud/icons'

export function FiguraItem({ figura, size = 72 }: { figura: Figura; size?: number }) {
  if (figura === 'objeto') return <span className="inv-figura inv-figura-generica" style={{ width: size, height: size }}><Icon n="bag" size={size * .59} /></span>
  return <svg className="inv-figura" width={size} height={size} viewBox="0 0 80 80" aria-hidden="true" fill="none" stroke="#493a30" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <ellipse cx="40" cy="66" rx="27" ry="4" fill="#372a1f" stroke="none" opacity=".10" />
    {figura === 'lanterna' && <>
      <path d="M33 15V11a7 7 0 0 1 14 0v4" strokeWidth="3"/>
      <path d="M24 27L31 14H49L56 27Z" fill="#b99b5f"/>
      <path d="M24 27H56L53 60H27Z" fill="#a63832"/>
      <path d="M30 30H50L48 57H32Z" fill="#d45b41"/>
      <path d="M38 52Q30 46 40 36Q50 47 42 52Z" fill="#ffda86" stroke="none"/>
      <path d="M24 27L27 60M56 27L53 60M40 27V60" stroke="#785b3f"/>
      <path d="M24 59H56L59 65H21Z" fill="#c39c64"/>
    </>}
    {figura === 'foto' && <>
      <rect x="9" y="17" width="62" height="46" rx="2" fill="#9b683e"/>
      <rect x="15" y="23" width="50" height="34" fill="#e5d2a9"/>
      <path d="M17 34H63V55H17Z" fill="#c4b395" stroke="none"/>
      <path d="M32 25H49V38H32Z" fill="#786c5e"/>
      <path d="M38 28H43V36H38Z" fill="#a63832"/>
      <path d="M22 40H32V49H22ZM48 40H58V49H48ZM24 49V54M30 49V54M50 49V54M56 49V54" fill="#8e765c"/>
    </>}
    {figura === 'estrela' && <>
      <path d="M40 12L48 31L68 33L53 47L57 67L40 57L23 67L27 47L12 33L32 31Z" fill="#c99254"/>
      <path d="M40 12L40 57M32 31L57 67M48 31L23 67" stroke="#a36f40"/>
      <circle cx="40" cy="23" r="3" fill="#f4e7cf"/>
      <path d="M40 20Q51 5 40 5Q29 5 40 20" stroke="#805a34"/>
    </>}
    {figura === 'caneca' && <>
      <path d="M58 30C78 25 79 54 58 55L58 48Q71 46 68 37Q66 32 58 37" fill="#bc5438" />
      <path d="M17 26L21 61Q39 73 57 61L62 26Z" fill="#b64936" />
      <ellipse cx="39.5" cy="26" rx="22.5" ry="8.5" fill="#f1ddc3" />
      <ellipse cx="39.5" cy="26" rx="17.5" ry="4.5" fill="#6d362d" stroke="none" />
      <path d="M22 53L57 53M26 48L32 37L38 48M39 48L46 34L53 48M32 48V52M46 48V52" stroke="#ffdf9e" strokeWidth="2" />
      <path d="M24 59Q39 66 53 59" stroke="#dd8c59" />
    </>}
    {figura === 'brezel' && <>
      <path d="M40 36C20 8 5 36 16 54C24 68 43 51 55 29C62 17 74 24 70 45C66 64 52 62 40 43L25 26" stroke="#683921" strokeWidth="14" />
      <path d="M40 36C20 8 5 36 16 54C24 68 43 51 55 29C62 17 74 24 70 45C66 64 52 62 40 43L25 26" stroke="#c57a37" strokeWidth="10" />
      <path d="M19 41l2 1M24 54l3 -1M35 46l2 -2M49 36l2 -2M59 28l2 1M64 46l-1 2M51 54l-2 -1M26 28l-2 1" stroke="#fff4d3" strokeWidth="3.4" />
    </>}
    {figura === 'recibo' && <>
      <path d="M23 9L58 14L50 68L43 63L37 67L30 61L23 65L15 60Z" fill="#faf0db" />
      <path d="M29 21L49 24M27 28L46 31M25 36L34 37M41 38L48 39M24 44L33 45M39 46L47 47M22 53L46 56" />
      <path d="M23 15l4 1M30 16l4 1M36 17l4 1" stroke="#b64936" />
    </>}
    {figura === 'lupa' && <>
      <path d="M49 48L70 67Q74 72 66 74L45 54" fill="#9a5b30" />
      <circle cx="33" cy="33" r="22" fill="#c39c64" />
      <circle cx="33" cy="33" r="17.5" fill="#cfe7e8" />
      <path d="M22 34Q22 22 34 21M26 42Q31 45 36 43" stroke="#fff" strokeWidth="3" />
    </>}
    {figura === 'plaqueta' && <>
      <path d="M24 8H56L48 37H32Z" fill="#435f77" />
      <path d="M32 8L36 33M48 8L44 33" stroke="#f4d8a0" strokeWidth="4" />
      <path d="M40 30L61 39L60 60L40 72L20 60L19 39Z" fill="#c9a15c" />
      <path d="M27 46Q40 38 53 46L50 56L40 61L30 56Z" fill="#81553d" />
      <path d="M31 47h4m10 0h4M36 54q4 4 8 0" stroke="#f9e2af" />
    </>}
    {figura === 'lua' && <>
      <path d="M10 13L68 9L72 64L14 69Z" fill="#f3e6cd" />
      <path d="M15 17L64 14L67 54L18 58Z" fill="#213947" />
      <circle cx="40" cy="35" r="17" fill="#d6cbb4" stroke="none" />
      <path d="M46 19A17 17 0 1 1 47 50Q57 35 46 19" fill="#7f827b" stroke="none" />
      <circle cx="34" cy="28" r="4" stroke="#a59a83" /><circle cx="39" cy="43" r="5" stroke="#a59a83" /><circle cx="28" cy="37" r="2.5" stroke="#a59a83" />
      <path d="M27 62L53 60" stroke="#8e775f" />
    </>}
    {figura === 'saco' && <>
      <path d="M19 12L59 14L64 65L17 68Z" fill="#e2c493" /><path d="M19 12L40 20L59 14M22 60L25 23M57 59L55 24" stroke="#aa875d" />
      <rect x="27" y="35" width="28" height="19" rx="1" stroke="#916748" strokeDasharray="2 2" /><path d="M32 41h18M32 47h11" stroke="#916748" />
    </>}
    {figura === 'forma' && <>
      <path d="M14 23Q40 9 66 23L62 62Q40 76 18 62Z" fill="#b9804b" /><ellipse cx="40" cy="31" rx="20" ry="14" fill="#815331" /><ellipse cx="40" cy="31" rx="15" ry="9" fill="#d1a36f" />
      <path d="M22 54Q40 64 58 53M24 48L22 58M56 48L58 58" />
      <path d="M32 30L35 25M39 34L42 25M48 32L50 28" stroke="#815331" />
    </>}
    {figura === 'chave' && <>
      <circle cx="39" cy="23" r="12" stroke="#9c8465" strokeWidth="4" />
      <path d="M31 31L17 58L20 64L26 61L29 54L33 55L37 48L39 34Z" fill="#c2ad89" />
      <path d="M45 33L48 64L55 69L58 63L56 57L61 55L58 36Z" fill="#d0b470" />
      <path d="M45 8L61 15L57 34L45 30L40 15Z" fill="#b64936" /><circle cx="49" cy="15" r="2" fill="#faf0db" />
    </>}
    {figura === 'livro' && <>
      <path d="M15 16Q28 10 40 17Q53 10 65 16V61Q53 55 40 62Q27 55 15 61Z" fill="#ad7348" />
      <path d="M19 15Q29 9 40 17Q51 9 61 15V54Q51 51 40 58Q29 51 19 54Z" fill="#f5e6c7" />
      <path d="M40 17V58M24 25L35 27M24 32L35 34M24 39L35 41M45 27L56 25M45 34L56 32M45 41L56 39" stroke="#ac977a" />
    </>}
  </svg>
}
