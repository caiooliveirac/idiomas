// Capa de cada caderno: uma cor por idioma, como as séries coloridas dos livrinhos de bolso.
// Serve de pista visual contra a mistura: idiomas parecidos (es/it, de/nl, sv/no/da, cs/pl) têm cores bem distantes.
// Só visual: nada aqui toca em dados.
export const COVERS: Record<string, string> = {
  de: '#f2c200', en: '#22385e', es: '#d2452b', fr: '#2f66d0', it: '#1d8a5a',
  zh: '#b3122e', ja: '#5847b5', ko: '#0e8a8c', ar: '#a8742a', ru: '#8e1c3b',
  nl: '#d0601c', sv: '#2e86c1', no: '#b8323b', da: '#5f7f3a', fi: '#4a5a8a',
  sr: '#8a5a3c', hu: '#4c8c2b', cs: '#c0582b', pl: '#3a6ea5', tr: '#c8102e',
  el: '#1e63b0', he: '#2b8a7e', id: '#d97a1e', vi: '#b5294a', th: '#7b3fa0',
}

const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const hex = (c: number[]) => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
const lum = (c: number[]) => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t)
// texto sobre a capa: tinta escura ou papel claro, o que der mais contraste
const on = (c: number[]) => (lum(c) > 0.2 ? '#17150f' : '#fbf8f1')

export function cover(code: string) {
  const base = rgb(COVERS[code] || COVERS.de)
  // no escuro a capa clareia um pouco para não afundar no fundo
  const dark = lum(base) < 0.12 ? mix(base, [255, 255, 255], 0.38) : lum(base) < 0.3 ? mix(base, [255, 255, 255], 0.16) : base
  return { light: hex(base), dark: hex(dark), onLight: on(base), onDark: on(dark) }
}

export function applyCover(code: string, el: HTMLElement = document.documentElement) {
  const c = cover(code)
  el.style.setProperty('--cov-l', c.light); el.style.setProperty('--cov-d', c.dark)
  el.style.setProperty('--covk-l', c.onLight); el.style.setProperty('--covk-d', c.onDark)
}

/** Estilo inline para pintar um elemento com a capa de outro idioma (Atlas, seletor). */
export const coverVars = (code: string) => {
  const c = cover(code)
  return { '--cov-l': c.light, '--cov-d': c.dark, '--covk-l': c.onLight, '--covk-d': c.onDark } as React.CSSProperties
}
