// W22 (D-88) · Telas de abertura do iPhone e ícones dos atalhos do manifest.
// Uso, na raiz do repositório:  node scripts/pwa/splash.mjs
// Gera public/splash/<w>x<h>-<claro|escuro>.png (11 iPhones × 2 temas, retrato), public/atalhos/*-{96,192}.png
// e reescreve o bloco de <link rel="apple-touch-startup-image"> do index.html.
// Só usa o ImageMagick (`magick` da versão 7 ou `convert` da 6); nenhuma dependência npm.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'

// Pontos CSS × DPR. Fonte: tabela da docs/specs/W22-pwa.md, seção 7.
export const TELAS = [
  [440, 956, 3], // 16 Pro Max, 17 Pro Max
  [430, 932, 3], // 14 Pro Max, 15 Plus/Pro Max, 16 Plus
  [428, 926, 3], // 12/13 Pro Max, 14 Plus
  [420, 912, 3], // iPhone Air
  [414, 896, 3], // XS Max, 11 Pro Max
  [414, 896, 2], // XR, 11
  [402, 874, 3], // 16 Pro, 17, 17 Pro
  [393, 852, 3], // 14 Pro, 15, 15 Pro, 16
  [390, 844, 3], // 12, 13, 14, 16e
  [375, 812, 3], // X, XS, 11 Pro, 12/13 mini
  [375, 667, 2], // 8, SE 2.ª e 3.ª
]
// As mesmas cores do theme-color do index.html (--bg claro e escuro).
export const TEMAS = [['claro', '#fbf9f4', 'light'], ['escuro', '#141310', 'dark']]
const ICONE = 'public/icone-512.png'
const LARANJA = '#f86a10'

export const arquivo = (w, h, r, tema) => `splash/${w * r}x${h * r}-${tema}.png`
export function tags() {
  return TELAS.flatMap(([w, h, r]) => TEMAS.map(([tema, , scheme]) =>
    `<link rel="apple-touch-startup-image" href="/${arquivo(w, h, r, tema)}" media="screen and (device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait) and (prefers-color-scheme: ${scheme})">`))
}

function im() {
  for (const bin of ['magick', 'convert']) {
    try { execFileSync(bin, ['-version'], { stdio: 'ignore' }); return bin } catch { /* tenta o próximo */ }
  }
  throw new Error('ImageMagick não encontrado (magick ou convert)')
}

function splash(bin) {
  mkdirSync('public/splash', { recursive: true })
  let total = 0
  for (const [w, h, r] of TELAS) {
    for (const [tema, cor] of TEMAS) {
      const W = w * r, H = h * r, lado = Math.round(W * 0.28), raio = Math.round(lado * 0.225)
      const out = 'public/' + arquivo(w, h, r, tema)
      execFileSync(bin, [
        '-size', `${W}x${H}`, `xc:${cor}`,
        // o ícone a 28 % da largura, com os cantos arredondados como na tela de início
        '(', ICONE, '-resize', `${lado}x${lado}`, '-alpha', 'set',
        '(', '-size', `${lado}x${lado}`, 'xc:none', '-fill', 'white', '-draw', `roundrectangle 0,0 ${lado - 1},${lado - 1} ${raio},${raio}`, ')',
        '-compose', 'DstIn', '-composite', ')',
        '-gravity', 'center', '-compose', 'Over', '-composite',
        // paleta indexada sem pontilhado (o fundo fica na cor exata), sem metadados nem data: o mesmo ícone gera os mesmos bytes
        '-alpha', 'off', '+dither', '-colors', '255', '-strip',
        '-define', 'png:compression-level=9', '-define', 'png:exclude-chunks=date,time', `PNG8:${out}`,
      ])
      total += statSync(out).size
    }
  }
  return total
}

// Desenhos simples em branco sobre o laranja do ícone, numa grade de 96 (desenhados a 4× e reduzidos).
const GLIFOS = {
  // dois cards empilhados
  estudar: [
    '-fill', 'rgba(255,255,255,0.55)', '-draw', 'push graphic-context translate 44,50 rotate -12 roundrectangle -17,-22 17,22 5,5 pop graphic-context',
    '-fill', 'white', '-draw', 'push graphic-context translate 53,49 rotate 8 roundrectangle -17,-22 17,22 5,5 pop graphic-context',
    '-fill', LARANJA, '-draw', 'push graphic-context translate 53,49 rotate 8 roundrectangle -10,-13 10,-9 2,2 roundrectangle -10,-4 4,0 2,2 pop graphic-context',
  ],
  // bandeira da campanha
  campanha: [
    '-fill', 'white', '-draw', 'roundrectangle 31,24 36,74 2.5,2.5',
    '-draw', 'path "M 36,27 L 68,27 L 60,39 L 68,51 L 36,51 Z"',
  ],
  // cubo: o mundo 3D
  mundo: [
    '-fill', 'white', '-draw', 'polygon 48,22 70,34 48,46 26,34',
    '-fill', 'rgba(255,255,255,0.78)', '-draw', 'polygon 26,38 46,49 46,74 26,62',
    '-fill', 'rgba(255,255,255,0.55)', '-draw', 'polygon 70,38 50,49 50,74 70,62',
  ],
}

function atalhos(bin) {
  mkdirSync('public/atalhos', { recursive: true })
  for (const [nome, glifo] of Object.entries(GLIFOS)) {
    for (const lado of [96, 192]) {
      execFileSync(bin, [
        '-size', '384x384', 'xc:none', '-fill', LARANJA, '-draw', 'circle 192,192 192,2',
        '-draw', 'scale 4,4', ...glifo.flatMap(x => (x.startsWith('-') || x.startsWith('rgba') || x === 'white' || x === LARANJA ? [x] : [`scale 4,4 ${x}`])),
        '-resize', `${lado}x${lado}`, '-depth', '8', '-strip', '-define', 'png:compression-level=9', '-define', 'png:exclude-chunks=date,time',
        `public/atalhos/${nome}-${lado}.png`,
      ])
    }
  }
}

function html() {
  const src = readFileSync('index.html', 'utf8')
  const bloco = /(<!-- splash:início[^>]*-->\n)[\s\S]*?(<!-- splash:fim -->)/
  if (!bloco.test(src)) throw new Error('index.html sem o bloco splash:início … splash:fim')
  writeFileSync('index.html', src.replace(bloco, (_m, a, b) => a + tags().join('\n') + '\n' + b))
}

if (process.argv[1]?.endsWith('splash.mjs')) {
  const bin = im()
  const total = splash(bin)
  atalhos(bin)
  html()
  console.log(`${TELAS.length * TEMAS.length} telas em public/splash (${(total / 1024).toFixed(0)} KB), 6 ícones em public/atalhos, index.html atualizado`)
}
