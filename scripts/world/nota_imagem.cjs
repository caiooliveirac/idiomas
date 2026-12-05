// Nota numérica de uma captura contra o conceito A (auditoria de tokens, 05/12/2026): o agente lê números em vez de
// abrir a imagem. Compara, por terço da tela (céu/telhados, fachadas, chão), cor média em Lab, brilho, saturação e
// contraste, e dá uma distância total (ΔE médio da grade 16x10, quanto menor, mais perto do conceito).
// Sem dependências novas: decodifica as imagens no Chromium do Playwright.
// Uso: node scripts/world/nota_imagem.cjs <captura.png|jpg> [mais capturas…]   (conceito: CONCEITO=<arquivo>)
// Saída: uma linha JSON por captura. Compare antes/depois: só abra a imagem se a distância caiu.
const { chromium } = require('playwright')
const { readFileSync } = require('fs')
const { resolve, extname } = require('path')

const concept = process.env.CONCEITO || resolve(__dirname, '../../docs/arte/conceitos/A-diorama-pintado.jpg')
const files = process.argv.slice(2)
if (!files.length) { console.error('uso: node scripts/world/nota_imagem.cjs <captura> [...]'); process.exit(2) }
const url = f => `data:image/${/png$/i.test(extname(f)) ? 'png' : 'jpeg'};base64,${readFileSync(f).toString('base64')}`

// Roda no navegador: grade de GW x GH células com a média RGB de cada uma.
const grid = async ({ src, GW, GH }) => {
  const img = new Image(); img.src = src; await img.decode()
  const c = document.createElement('canvas'); c.width = GW; c.height = GH
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, GW, GH)
  return Array.from(g.getImageData(0, 0, GW, GH).data)
}

const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
function lab(r, g, b) {
  const R = lin(r), G = lin(g), B = lin(b)
  const f = t => t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116
  const x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), y = f(0.2126 * R + 0.7152 * G + 0.0722 * B), z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
const GW = 16, GH = 10
function stats(px) {
  const cells = []
  for (let i = 0; i < px.length; i += 4) cells.push(lab(px[i], px[i + 1], px[i + 2]))
  const band = (a, b) => {
    const s = cells.filter((_, i) => { const row = Math.floor(i / GW); return row >= a && row < b })
    const m = k => s.reduce((t, c) => t + c[k], 0) / s.length
    const L = m(0), A = m(1), B = m(2)
    const sd = Math.sqrt(s.reduce((t, c) => t + (c[0] - L) ** 2, 0) / s.length)
    return { L: +L.toFixed(1), a: +A.toFixed(1), b: +B.toFixed(1), croma: +Math.hypot(A, B).toFixed(1), contraste: +sd.toFixed(1) }
  }
  return { cells, terços: { alto: band(0, 3), meio: band(3, 7), baixo: band(7, GH) } }
}

;(async () => {
  const b = await chromium.launch(); const p = await b.newPage()
  const ref = stats(await p.evaluate(grid, { src: url(concept), GW, GH }))
  for (const f of files) {
    const s = stats(await p.evaluate(grid, { src: url(f), GW, GH }))
    const dE = s.cells.reduce((t, c, i) => t + Math.hypot(c[0] - ref.cells[i][0], c[1] - ref.cells[i][1], c[2] - ref.cells[i][2]), 0) / s.cells.length
    const diff = {}
    for (const k of ['alto', 'meio', 'baixo']) diff[k] = { dL: +(s.terços[k].L - ref.terços[k].L).toFixed(1), dCroma: +(s.terços[k].croma - ref.terços[k].croma).toFixed(1), dContraste: +(s.terços[k].contraste - ref.terços[k].contraste).toFixed(1) }
    console.log(JSON.stringify({ arquivo: f, distancia: +dE.toFixed(1), terços: s.terços, vsConceito: diff }))
  }
  await b.close()
})()
