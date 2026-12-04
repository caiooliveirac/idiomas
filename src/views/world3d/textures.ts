// W21 (D-85): texturas desenhadas em canvas. Nada é baixado: enxaimel, paralelepípedo, placas e cartazes saem daqui.
import * as THREE from 'three'

const PX = 48 // pixels por metro nas fachadas

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.max(4, Math.round(w)); c.height = Math.max(4, Math.round(h))
  return [c, c.getContext('2d')!] as const
}
function tex(c: HTMLCanvasElement, repeat?: [number, number]) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat) }
  return t
}
export const rnd = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }

/** Paralelepípedo da praça (repetido). */
export function cobble(base: string) {
  const [c, g] = canvas(256, 256), r = rnd(7)
  g.fillStyle = base; g.fillRect(0, 0, 256, 256)
  for (let y = 0; y < 256; y += 16) for (let x = (y / 16) % 2 ? -8 : 0; x < 256; x += 16) {
    const l = 0.82 + r() * 0.3
    g.fillStyle = `rgba(${Math.round(120 * l)},${Math.round(112 * l)},${Math.round(102 * l)},0.55)`
    g.beginPath(); g.roundRect(x + 1.5, y + 1.5, 13, 13, 4); g.fill()
  }
  return tex(c, [24, 18])
}

/** Grama levemente manchada. */
export function grass(base: string) {
  const [c, g] = canvas(128, 128), r = rnd(3)
  g.fillStyle = base; g.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${40 + r() * 40},${70 + r() * 50},${20 + r() * 30},0.25)`; g.fillRect(r() * 128, r() * 128, 2, 3) }
  return tex(c, [30, 26])
}

export type Facade = 'fachwerk' | 'klinik' | 'glass' | 'brick' | 'funk' | 'plain'

/**
 * Fachada de w × h metros. front = lado da porta. Enxaimel: vigas escuras nos andares, montantes, cruzes de Santo André
 * entre as janelas, térreo em pedra.
 */
export function facade(style: Facade, w: number, h: number, floors: number, plaster: string, front: boolean, seed = 1, brickImg: CanvasImageSource | null = null, brickM = 1.1) {
  const [c, g] = canvas(w * PX, h * PX), W = c.width, H = c.height, fh = H / floors, r = rnd(seed * 31 + 5)
  // mapa de rugosidade do mesmo tamanho: parede fosca (branco), vidro liso (escuro) que reflete o céu
  const [rc, rg] = canvas(w * PX / 2, h * PX / 2)
  rg.fillStyle = '#ffffff'; rg.fillRect(0, 0, rc.width, rc.height)
  const win = (x: number, y: number, ww: number, wh: number, frame = '#3b2a1d', glass = '#5b7a93') => {
    rg.fillStyle = '#1a1a1a'; rg.fillRect(x / 2, y / 2, ww / 2, wh / 2)
    g.fillStyle = frame; g.fillRect(x - 3, y - 3, ww + 6, wh + 6)
    g.fillStyle = glass; g.fillRect(x, y, ww, wh)
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, y, ww * 0.45, wh)
    g.fillStyle = frame; g.fillRect(x + ww / 2 - 1.5, y, 3, wh); g.fillRect(x, y + wh * 0.38, ww, 3)
  }
  const cols = Math.max(1, Math.floor(w / 2.2))
  const colW = W / cols
  if (style === 'fachwerk' || style === 'plain') {
    g.fillStyle = plaster; g.fillRect(0, 0, W, H)
    // térreo em pedra
    g.fillStyle = '#8c8173'; g.fillRect(0, H - fh, W, fh)
    for (let y = H - fh; y < H; y += 14) for (let x = ((y / 14) % 2) * 18; x < W; x += 36) { g.fillStyle = `rgba(60,50,40,${0.12 + r() * 0.12})`; g.fillRect(x, y, 34, 12) }
    if (style === 'fachwerk') {
      const beam = '#3d2b1f', bw = 9
      g.fillStyle = beam
      for (let f = 0; f < floors - 1; f++) { const y = f * fh; g.fillRect(0, y, W, bw); g.fillRect(0, y + fh - bw, W, bw) }
      for (let i = 0; i <= cols; i++) g.fillRect(Math.min(W - bw, i * colW - bw / 2), 0, bw, H - fh)
      g.strokeStyle = beam; g.lineWidth = 8
      for (let f = 0; f < floors - 1; f++) for (let i = 0; i < cols; i++) {
        const x0 = i * colW, y0 = f * fh, x1 = x0 + colW, y1 = y0 + fh
        if ((i + f) % 2 === 0) { g.beginPath(); g.moveTo(x0, y1 - bw); g.lineTo(x0 + colW * 0.28, y0 + fh * 0.62); g.moveTo(x1, y1 - bw); g.lineTo(x1 - colW * 0.28, y0 + fh * 0.62); g.stroke() }
        else { g.beginPath(); g.moveTo(x0 + 4, y0 + bw); g.lineTo(x1 - 4, y1 - bw); g.moveTo(x1 - 4, y0 + bw); g.lineTo(x0 + 4, y1 - bw); g.stroke() }
      }
    }
    for (let f = 0; f < floors - 1; f++) for (let i = 0; i < cols; i++) {
      const ww = colW * 0.36, wh = fh * 0.46
      if (style === 'fachwerk' && (i + f) % 2 === 1 && cols > 2) continue // cruz no lugar da janela
      win(i * colW + (colW - ww) / 2, f * fh + fh * 0.24, ww, wh)
      g.fillStyle = '#5d7a3a'; g.fillRect(i * colW + (colW - ww) / 2 - 4, f * fh + fh * 0.24 + wh + 4, ww + 8, 6) // floreira
    }
    // térreo: vitrines e porta
    for (let i = 0; i < cols; i++) {
      const mid = Math.floor(cols / 2)
      if (front && i === mid) { g.fillStyle = '#4a2f1f'; g.beginPath(); g.roundRect(i * colW + colW * 0.3, H - fh * 0.78, colW * 0.4, fh * 0.78, [colW * 0.2, colW * 0.2, 0, 0]); g.fill(); g.fillStyle = '#d4b35f'; g.fillRect(i * colW + colW * 0.62, H - fh * 0.4, 5, 5) }
      else win(i * colW + colW * 0.18, H - fh * 0.74, colW * 0.64, fh * 0.5, '#2f2a26', '#6d8ca3')
    }
  } else if (style === 'klinik') {
    g.fillStyle = '#f3f4f2'; g.fillRect(0, 0, W, H)
    for (let f = 0; f < floors; f++) { g.fillStyle = '#7ea6c4'; g.fillRect(0, f * fh + fh * 0.28, W, fh * 0.42); rg.fillStyle = '#222'; rg.fillRect(0, (f * fh + fh * 0.28) / 2, W / 2, fh * 0.21); g.fillStyle = '#d6dde2'; for (let x = 0; x < W; x += 60) g.fillRect(x, f * fh + fh * 0.28, 4, fh * 0.42) }
    g.fillStyle = '#c8102e'; g.fillRect(0, H - fh - 10, W, 10)
    if (front) { g.fillStyle = '#9ec3da'; g.fillRect(W / 2 - 90, H - fh * 0.82, 180, fh * 0.82); g.fillStyle = '#e9eef1'; g.fillRect(W / 2 - 2, H - fh * 0.82, 4, fh * 0.82) }
  } else if (style === 'glass') {
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#4b6a82'); gr.addColorStop(1, '#22313f')
    g.fillStyle = gr; g.fillRect(0, 0, W, H)
    rg.fillStyle = '#262626'; rg.fillRect(0, 0, rc.width, rc.height)
    g.fillStyle = 'rgba(220,235,245,.35)'
    for (let x = 0; x < W; x += 36) g.fillRect(x, 0, 3, H)
    for (let y = 0; y < H; y += fh) g.fillRect(0, y, W, 5)
    g.fillStyle = 'rgba(255,255,255,.10)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W * 0.4, 0); g.lineTo(0, H * 0.7); g.fill()
  } else if (style === 'brick') {
    g.fillStyle = '#8f3b24'; g.fillRect(0, 0, W, H)
    const pat = brickImg ? g.createPattern(brickImg, 'repeat') : null
    if (pat) { // foto de tijolo (Poly Haven), na escala de brickM metros por ladrilho
      const iw = (brickImg as HTMLImageElement).width || 512
      pat.setTransform(new DOMMatrix().scale((brickM * PX) / iw))
      g.fillStyle = pat; g.fillRect(0, 0, W, H)
    } else for (let y = 0; y < H; y += 10) for (let x = ((y / 10) % 2) * 12; x < W; x += 24) { g.fillStyle = `rgba(${150 + r() * 40},${60 + r() * 20},${40},0.5)`; g.fillRect(x, y, 22, 8) }
    for (let i = 0; i < cols; i++) win(i * colW + colW * 0.15, fh * 0.2, colW * 0.7, fh * 0.55, '#e7e1d6', '#7795ab')
    if (front) { g.fillStyle = '#3b3b3b'; g.fillRect(W / 2 - 50, H - fh * 0.7, 100, fh * 0.7) }
  } else { // funk
    g.fillStyle = plaster; g.fillRect(0, 0, W, H)
    for (let f = 0; f < floors; f++) for (let i = 0; i < cols; i++) win(i * colW + colW * 0.2, f * fh + fh * 0.22, colW * 0.6, fh * 0.5, '#41505c', '#6e8ea6')
    if (front) { g.fillStyle = '#1f4e79'; g.fillRect(W / 2 - 45, H - fh * 0.75, 90, fh * 0.75) }
  }
  const t = tex(c), rt = new THREE.CanvasTexture(rc)
  rt.colorSpace = THREE.NoColorSpace
  t.userData.rough = rt
  return t
}

/** Telhado de telhas (repetido ao longo da água). */
export function tiles(color: string) {
  const [c, g] = canvas(128, 128)
  g.fillStyle = color; g.fillRect(0, 0, 128, 128)
  for (let y = 0; y < 128; y += 16) {
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, y + 13, 128, 3)
    for (let x = (y / 16) % 2 ? 8 : 0; x < 128; x += 16) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x, y, 2, 14) }
  }
  return tex(c, [3, 3])
}

/** Placa com texto (e linha menor opcional). Devolve textura e proporção. */
export function signTex(text: string, bg: string, fg: string, sub?: string, font = 'Literata, Georgia, serif') {
  const [m] = canvas(8, 8), mg = m.getContext('2d')!
  mg.font = `600 64px ${font}`
  const tw = mg.measureText(text).width
  const subW = sub ? (mg.font = `500 34px ${font}`, mg.measureText(sub).width) : 0
  const W = Math.max(tw, subW) + 80, H = sub ? 140 : 100
  const [c, g] = canvas(W, H)
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, W, H, 14); g.fill()
  g.strokeStyle = fg; g.globalAlpha = 0.35; g.lineWidth = 4; g.beginPath(); g.roundRect(8, 8, W - 16, H - 16, 10); g.stroke(); g.globalAlpha = 1
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.font = `600 64px ${font}`; g.fillText(text, W / 2, sub ? 54 : H / 2 + 3)
  if (sub) { g.font = `500 34px ${font}`; g.globalAlpha = 0.85; g.fillText(sub, W / 2, 108); g.globalAlpha = 1 }
  return { t: tex(c), aspect: W / H }
}

/** Etiqueta flutuante (nome do morador, marca de desafio). */
export function labelTex(text: string, bg = 'rgba(20,20,20,.78)', fg = '#fff', size = 40) {
  const [m] = canvas(8, 8), mg = m.getContext('2d')!
  mg.font = `600 ${size}px "Schibsted Grotesk", system-ui, sans-serif`
  const W = mg.measureText(text).width + size, H = size * 1.6
  const [c, g] = canvas(W, H)
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, W, H, H / 2); g.fill()
  g.fillStyle = fg; g.font = `600 ${size}px "Schibsted Grotesk", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(text, W / 2, H / 2 + 2)
  return { t: tex(c), aspect: W / H }
}

/** Coluna de cartazes (Litfaßsäule): cartazes com frases no idioma-alvo. */
export function posters(lines: string[]) {
  const [c, g] = canvas(1024, 384), cols = ['#f2c14e', '#e85d4a', '#7cb7d6', '#f4efe6', '#9bc27a']
  g.fillStyle = '#e8e0d0'; g.fillRect(0, 0, 1024, 384)
  const n = Math.max(3, lines.length * 2), w = 1024 / n
  for (let i = 0; i < n; i++) {
    const s = lines[i % lines.length]
    g.fillStyle = cols[i % cols.length]; g.fillRect(i * w + 6, 18, w - 12, 348)
    g.fillStyle = '#1b1b1b'; g.textAlign = 'center'; g.font = '700 26px Literata, Georgia, serif'
    const words = s.split(' '); let line = '', y = 80
    for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (g.measureText(t).width > w - 30) { g.fillText(line, i * w + w / 2, y); y += 34; line = wd } else line = t }
    if (line) g.fillText(line, i * w + w / 2, y)
  }
  return tex(c)
}

/** Toldo listrado da barraca. */
export function stripes(a: string, b: string) {
  const [c, g] = canvas(128, 32)
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(i * 16, 0, 16, 32) }
  return tex(c)
}

/** Areia da arena. */
export function sand() {
  const [c, g] = canvas(128, 128), r = rnd(11)
  g.fillStyle = '#d8c39a'; g.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(120,90,50,${r() * 0.18})`; g.fillRect(r() * 128, r() * 128, 2, 2) }
  return tex(c, [4, 4])
}
