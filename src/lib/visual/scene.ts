// Cena → SVG e validação (cenas embutidas, cenas geradas pelo Claude, pacotes de idioma, mnemônicos).
import type { Action, LangPack, Mnemo, Prim, Relation, Rel, Scene, SceneObj } from './types'
import { RELS } from './types'
import { primBox, relationHolds, shapesBox } from './geometry'

/** Paleta nomeada (o Claude pode usar os nomes; também aceitamos #hex). Tons pensados para papel claro e escuro. */
export const PALETTE: Record<string, string> = {
  wall: '#efe6d6', floor: '#d9c4a3', wood: '#b07a45', dark: '#5a4636', ink: '#2b2b2b', white: '#fbfaf7', grey: '#9a9a9a', steel: '#7d8a96',
  red: '#d2473a', orange: '#e8893a', yellow: '#efc54a', green: '#5d9b4f', leaf: '#3f7d3a', blue: '#4a7fc1', sky: '#bcd9ef', teal: '#3c9a96',
  purple: '#8a5aa8', pink: '#e59ab0', skin: '#e9b48f', skin2: '#a8714d', hair: '#3b2a20', glass: '#d6ecf5', cream: '#f4e3b5', brown: '#7a4b2a',
}
export const color = (c: string) => PALETTE[c] || (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c) ? c : '#999')
const okColor = (c: unknown) => typeof c === 'string' && (c in PALETTE || /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c))
const n = (v: number) => Math.round(v * 10) / 10

export function primSvg(p: Prim): string {
  switch (p[0]) {
    case 'r': return `<rect x="${n(p[1])}" y="${n(p[2])}" width="${n(p[3])}" height="${n(p[4])}"${p[6] ? ` rx="${n(p[6])}"` : ''} fill="${color(p[5])}"/>`
    case 'c': return `<circle cx="${n(p[1])}" cy="${n(p[2])}" r="${n(p[3])}" fill="${color(p[4])}"/>`
    case 'e': return `<ellipse cx="${n(p[1])}" cy="${n(p[2])}" rx="${n(p[3])}" ry="${n(p[4])}" fill="${color(p[5])}"/>`
    case 'p': return `<polygon points="${String(p[1]).replace(/[^0-9.,\s-]/g, '')}" fill="${color(p[2])}"/>`
    case 'l': return `<line x1="${n(p[1])}" y1="${n(p[2])}" x2="${n(p[3])}" y2="${n(p[4])}" stroke="${color(p[5])}" stroke-width="${n(p[6] ?? 3)}" stroke-linecap="round"/>`
  }
}
export const shapesSvg = (s: Prim[]) => s.map(primSvg).join('')

/** Corpo do SVG da cena: fundo + um <g id="r-<k>"> por objeto (o id vira hotspot). */
export function sceneInner(s: Scene): string {
  return `<g class="bg">${shapesSvg(s.bg)}</g>` + s.objects.map(o => `<g id="r-${o.k}" data-k="${o.k}" class="obj">${shapesSvg(o.shapes)}</g>`).join('')
}
export function sceneSvg(s: Scene): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s.w} ${s.h}" width="${s.w}" height="${s.h}">${sceneInner(s)}</svg>`
}
export const svgDataUrl = (svg: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
export const mnemoSvg = (m: Mnemo) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${m.w} ${m.h}">${shapesSvg(m.shapes)}</svg>`

/**
 * Figura de um objeto sozinho, recortada da cena (sem fundo): é o referente da palavra, não decoração (D-35).
 * Caixa quadrada com folga, para que objetos finos (pessoa, semáforo) não fiquem esticados no cartão.
 */
export function objectSvg(s: Scene, k: string, pad = 10): string {
  const o = s.objects.find(x => x.k === k); if (!o) return ''
  const b = shapesBox(o.shapes), side = Math.max(b.w, b.h) + 2 * pad
  const x = b.x + b.w / 2 - side / 2, y = b.y + b.h / 2 - side / 2
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(x)} ${n(y)} ${n(side)} ${n(side)}">${shapesSvg(o.shapes)}</svg>`
}
export const objBox = (s: Scene, k: string) => { const o = s.objects.find(x => x.k === k); return o ? shapesBox(o.shapes) : null }

// ---------- validação ----------
function checkPrim(p: any, w: number, h: number): string | null {
  if (!Array.isArray(p) || typeof p[0] !== 'string') return 'primitiva malformada'
  const nums = (idx: number[]) => idx.every(i => typeof p[i] === 'number' && isFinite(p[i]))
  const kinds: Record<string, () => boolean> = {
    r: () => p.length >= 6 && nums([1, 2, 3, 4]) && p[3] > 0 && p[4] > 0 && okColor(p[5]),
    c: () => p.length === 5 && nums([1, 2, 3]) && p[3] > 0 && okColor(p[4]),
    e: () => p.length === 6 && nums([1, 2, 3, 4]) && p[3] > 0 && p[4] > 0 && okColor(p[5]),
    p: () => p.length === 3 && typeof p[1] === 'string' && /^[0-9.,\s-]+$/.test(p[1]) && okColor(p[2]),
    l: () => p.length >= 6 && nums([1, 2, 3, 4]) && okColor(p[5]),
  }
  if (!kinds[p[0]] || !kinds[p[0]]()) return `primitiva inválida ${JSON.stringify(p).slice(0, 60)}`
  const b = primBox(p as Prim)
  if (b.x < -2 || b.y < -2 || b.x + b.w > w + 2 || b.y + b.h > h + 2) return `primitiva fora da tela ${JSON.stringify(p).slice(0, 60)}`
  return null
}

/** Lista de problemas (vazia = cena válida). Relações falsas na geometria são erro. */
export function validateScene(s: Scene): string[] {
  const e: string[] = []
  if (!s || typeof s !== 'object') return ['cena vazia']
  if (!/^[a-z0-9-]{2,40}$/.test(s.id || '')) e.push('id inválido')
  if (!(s.w > 0 && s.h > 0)) e.push('tamanho inválido')
  if (!Array.isArray(s.objects) || s.objects.length < 3) e.push('menos de 3 objetos')
  const keys = new Set<string>()
  ;(s.bg || []).forEach(p => { const x = checkPrim(p, s.w, s.h); if (x) e.push('fundo: ' + x) })
  ;(s.objects || []).forEach(o => {
    if (!/^[a-z0-9_]{1,30}$/.test(o.k || '')) e.push(`chave inválida "${o.k}"`)
    if (keys.has(o.k)) e.push(`chave repetida "${o.k}"`)
    keys.add(o.k)
    if (!o.pt) e.push(`${o.k}: sem glosa PT`)
    if (!o.shapes?.length) e.push(`${o.k}: sem desenho`)
    ;(o.shapes || []).forEach(p => { const x = checkPrim(p, s.w, s.h); if (x) e.push(`${o.k}: ${x}`) })
  })
  ;(s.relations || []).forEach((r, i) => {
    if (!keys.has(r.a) || !keys.has(r.b)) { e.push(`relação ${i}: objeto inexistente`); return }
    if (!RELS.includes(r.rel)) { e.push(`relação ${i}: tipo "${r.rel}" desconhecido`); return }
    if (!relationHolds(objBox(s, r.a)!, r.rel, objBox(s, r.b)!)) e.push(`relação ${i}: "${r.a} ${r.rel} ${r.b}" não bate com o desenho`)
  })
  ;(s.actions || []).forEach((a, i) => { if (!keys.has(a.who) || (a.obj && !keys.has(a.obj))) e.push(`ação ${i}: objeto inexistente`) })
  return e
}

/** Cena vinda do Claude: normaliza, descarta relações falsas (em vez de rejeitar tudo) e valida o resto. */
export function sanitizeScene(raw: any, id: string, date: string): { scene: Scene | null; errors: string[]; dropped: Relation[] } {
  const w = 800, h = 500
  const objects: SceneObj[] = (Array.isArray(raw?.objects) ? raw.objects : []).slice(0, 14).map((o: any) => ({
    k: String(o?.k || '').toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 30), pt: String(o?.pt || '').slice(0, 40),
    kind: ['obj', 'person', 'animal', 'place'].includes(o?.kind) ? o.kind : 'obj',
    shapes: (Array.isArray(o?.shapes) ? o.shapes : []).slice(0, 30).filter((p: any) => !checkPrim(p, w, h)),
  })).filter((o: SceneObj) => o.k && o.shapes.length)
  const keys = new Set(objects.map(o => o.k))
  const bg: Prim[] = (Array.isArray(raw?.bg) ? raw.bg : []).slice(0, 40).filter((p: any) => !checkPrim(p, w, h))
  const s: Scene = { id, v: 1, pt: String(raw?.pt || 'Cena').slice(0, 50), env: String(raw?.env || '').slice(0, 30), w, h, bg, objects, relations: [], actions: [], prov: { by: 'claude-gerado', date } }
  const dropped: Relation[] = []
  ;(Array.isArray(raw?.relations) ? raw.relations : []).forEach((r: any) => {
    const rel = { a: String(r?.a), rel: r?.rel as Rel, b: String(r?.b) }
    if (keys.has(rel.a) && keys.has(rel.b) && RELS.includes(rel.rel) && relationHolds(objBox(s, rel.a)!, rel.rel, objBox(s, rel.b)!)) s.relations.push(rel)
    else dropped.push(rel)
  })
  s.actions = (Array.isArray(raw?.actions) ? raw.actions : []).map((a: any): Action => ({ who: String(a?.who), verb: String(a?.verb || '').slice(0, 30), ...(a?.obj ? { obj: String(a.obj) } : {}) })).filter((a: Action) => keys.has(a.who) && (!a.obj || keys.has(a.obj)) && a.verb)
  const errors = validateScene(s)
  return { scene: errors.length ? null : s, errors, dropped }
}

export function validatePack(s: Scene, p: LangPack): string[] {
  const e: string[] = []
  if (!p?.items) return ['pacote vazio']
  s.objects.forEach(o => { const it = p.items[o.k]; if (!it?.w?.trim() || !it?.lemma?.trim()) e.push(`falta "${o.k}"`) })
  if ((p.rel || []).length !== s.relations.length) e.push(`relações: ${p.rel?.length || 0} de ${s.relations.length}`)
  ;(p.rel || []).forEach((t, i) => { if (!String(t || '').trim()) e.push(`relação ${i} vazia`) })
  if ((p.act || []).length !== s.actions.length) e.push(`ações: ${p.act?.length || 0} de ${s.actions.length}`)
  const keys = new Set(s.objects.map(o => o.k))
  ;[...(p.ins || []), ...(p.act || [])].forEach((x, i) => { if (!keys.has(x?.a) || !String(x?.t || '').trim()) e.push(`frase ${i}: resposta "${x?.a}" inexistente`) })
  return e
}

/** Normaliza um pacote vindo do Claude; ações herdam a resposta do sujeito da cena. */
export function sanitizePack(raw: any, s: Scene, lang: string, date: string): { pack: LangPack | null; errors: string[] } {
  const items: LangPack['items'] = {}
  s.objects.forEach(o => {
    const it = raw?.items?.[o.k]
    if (it) items[o.k] = { w: String(it.w || it.lemma || '').slice(0, 60), lemma: String(it.lemma || it.w || '').slice(0, 60), ...(it.translit ? { translit: String(it.translit).slice(0, 80) } : {}), ...(Array.isArray(it.forms) && it.forms.length ? { forms: it.forms.slice(0, 4).map((f: any) => String(f).slice(0, 40)).filter(Boolean) } : {}) }
  })
  const rel = (Array.isArray(raw?.rel) ? raw.rel : []).map((t: any) => String(t || '').slice(0, 160)).slice(0, s.relations.length)
  const act = s.actions.map((a, i) => ({ t: String(raw?.act?.[i]?.t ?? raw?.act?.[i] ?? '').slice(0, 160), a: a.who }))
  const keys = new Set(s.objects.map(o => o.k))
  const ins = (Array.isArray(raw?.ins) ? raw.ins : []).map((x: any) => ({ t: String(x?.t || '').slice(0, 160), a: String(x?.a || '') })).filter((x: any) => x.t && keys.has(x.a)).slice(0, 6)
  const pack: LangPack = { lang, scene: s.id, v: 1, items, rel, ins, act, prov: { by: 'claude-gerado', date } }
  const errors = validatePack(s, pack)
  return { pack: errors.length ? null : pack, errors }
}

export function sanitizeMnemo(raw: any): Mnemo | null {
  const w = 400, h = 260
  const shapes: Prim[] = (Array.isArray(raw?.shapes) ? raw.shapes : []).slice(0, 40).filter((p: any) => !checkPrim(p, w, h))
  if (shapes.length < 2) return null
  const keyword = String(raw?.keyword || '').trim().slice(0, 40)
  return { caption: String(raw?.caption || '').slice(0, 220), shapes, w, h, ...(keyword ? { keyword } : {}) }
}
