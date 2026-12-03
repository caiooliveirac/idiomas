// Editor de image occlusion: imagem carregada (ou uma cena) + máscaras retângulo/elipse em 0–1, grupos e dois modos.
// Inspirado no image-occlusion-enhanced (modos ao/oa, edição que preserva notas) e no IO nativo do Anki (coordenadas normalizadas, ordinais).
import { useEffect, useRef, useState } from 'react'
import { app, toast } from '../../state'
import { byCode } from '../languages'
import type { Mask, OcclSet } from './types'
import { bigEnough, dragBox, groupsOf, hitMask, moveBox, resizeBox } from './geometry'
import { cleanSet, maskStates, validateSet, type MaskState } from './occlusion'
import { sceneSvg, svgDataUrl } from './scene'
import { delOccl, listOccl, loadPack, saveOccl, allScenes, genScenes } from './store'
import { OcclView } from './Stage'
import { shapesBox } from './geometry'

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

/** Reduz a imagem até caber num documento do db (limite 256 KiB; alvo ~200 KB em data URL). */
export async function compressImage(file: Blob, maxSide = 1280, maxLen = 200_000): Promise<{ url: string; w: number; h: number }> {
  const bmp = await createImageBitmap(file)
  let scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height))
  for (let tries = 0; tries < 8; tries++) {
    const w = Math.max(1, Math.round(bmp.width * scale)), h = Math.max(1, Math.round(bmp.height * scale))
    const c = document.createElement('canvas'); c.width = w; c.height = h
    const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(bmp, 0, 0, w, h)
    for (const q of [0.82, 0.7, 0.58, 0.46]) { const url = c.toDataURL('image/jpeg', q); if (url.length <= maxLen) return { url, w, h } }
    scale *= 0.75
  }
  throw new Error('imagem grande demais')
}

type Drag = null | { kind: 'new'; x0: number; y0: number; id: string } | { kind: 'move'; id: string; x0: number; y0: number; orig: Mask } | { kind: 'resize'; id: string; orig: Mask }

export default function OcclEditor() {
  const code = app.global.current, lang = byCode(code)
  const [sets, setSets] = useState<OcclSet[] | null>(null)
  const [ed, setEd] = useState<OcclSet | null>(null)
  const [preview, setPreview] = useState<{ g: number; back: boolean } | null>(null)
  const [sel, setSel] = useState('')
  const [tool, setTool] = useState<'rect' | 'ellipse'>('rect')
  const [err, setErr] = useState('')
  const [sure, setSure] = useState('')
  const drag = useRef<Drag>(null)
  const file = useRef<HTMLInputElement>(null)
  useEffect(() => { let live = true; Promise.all([listOccl(code), genScenes()]).then(([x]) => live && setSets(x)); return () => { live = false } }, [code])

  const blank = (img: string, iw: number, ih: number, title: string, scene?: string): OcclSet => ({ id: 'o' + uid(), title, img, iw, ih, masks: [], mode: 'ao', created: Date.now(), updated: Date.now(), ...(scene ? { scene } : {}) })
  async function fromFile(f: File | undefined) {
    if (!f) return
    setErr('')
    try { const r = await compressImage(f); setEd(blank(r.url, r.w, r.h, f.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Imagem')); setSel(''); setPreview(null) }
    catch { setErr('Não consegui abrir essa imagem. Tente JPG ou PNG.') }
  }
  /** Oclusão sobre uma cena: as máscaras nascem dos objetos, com os nomes do pacote do idioma (máscara como dado). */
  async function fromScene(id: string) {
    const s = allScenes().find(x => x.id === id); if (!s) return
    const p = await loadPack(code, s.id)
    const set = blank(svgDataUrl(sceneSvg(s)), s.w, s.h, s.pt, s.id)
    set.masks = s.objects.map((o, i) => { const b = shapesBox(o.shapes), pad = 6; return { id: 'm' + i + uid(), shape: 'rect' as const, x: Math.max(0, (b.x - pad) / s.w), y: Math.max(0, (b.y - pad) / s.h), w: Math.min(1, (b.w + 2 * pad) / s.w), h: Math.min(1, (b.h + 2 * pad) / s.h), label: p?.items[o.k]?.w || '', g: i + 1 } })
    setEd(set); setSel(''); setPreview(null)
    if (!p) setErr(`A cena ainda não tem vocabulário em ${lang.pt}: escreva as respostas ou prepare a cena na aba Cenas.`)
  }

  function upd(id: string, f: (m: Mask) => Mask) { setEd(e => e && { ...e, masks: e.masks.map(m => m.id === id ? f(m) : m) }) }
  const onPointer = {
    down: (_e: React.PointerEvent, p: { x: number; y: number }) => {
      if (!ed) return
      const s = ed.masks.find(m => m.id === sel)
      if (s && Math.abs(p.x - (s.x + s.w)) < 0.03 && Math.abs(p.y - (s.y + s.h)) < 0.03) { drag.current = { kind: 'resize', id: s.id, orig: s }; return }
      const hit = hitMask(ed.masks, p.x, p.y)
      if (hit) { setSel(hit.id); drag.current = { kind: 'move', id: hit.id, x0: p.x, y0: p.y, orig: hit }; return }
      const id = 'm' + uid()
      drag.current = { kind: 'new', x0: p.x, y0: p.y, id }
      setEd(e => e && { ...e, masks: [...e.masks, { id, shape: tool, ...dragBox(p.x, p.y, p.x, p.y), label: '', g: 0 }] }); setSel(id)
    },
    move: (_e: React.PointerEvent, p: { x: number; y: number }) => {
      const d = drag.current; if (!d) return
      if (d.kind === 'new') upd(d.id, m => ({ ...m, ...dragBox(d.x0, d.y0, p.x, p.y) }))
      else if (d.kind === 'move') upd(d.id, () => ({ ...d.orig, ...moveBox(d.orig, p.x - d.x0, p.y - d.y0) }))
      else upd(d.id, () => ({ ...d.orig, ...resizeBox(d.orig, p.x, p.y) }))
    },
    up: () => {
      const d = drag.current; drag.current = null
      if (d?.kind === 'new') setEd(e => { if (!e) return e; const m = e.masks.find(x => x.id === d.id); if (m && !bigEnough(m)) { setSel(''); return { ...e, masks: e.masks.filter(x => x.id !== d.id) } } return e })
    },
  }
  function save() {
    if (!ed) return
    const s = cleanSet({ ...ed, updated: Date.now() })
    const e = validateSet(s); if (e.length) { setErr(e.slice(0, 3).join('; ')); return }
    const r = saveOccl(code, s)
    toast(`Salvo: ${r.created} cards novos${r.kept ? `, ${r.kept} mantidos com o histórico` : ''}${r.removed ? `, ${r.removed} apagados` : ''}.`)
    setSets(xs => [s, ...(xs || []).filter(x => x.id !== s.id)]); setEd(null); setErr('')
  }

  if (ed) {
    const m = ed.masks.find(x => x.id === sel)
    const groups = groupsOf(ed.masks.filter(x => x.g > 0))
    const states = preview ? maskStates(ed.masks, preview.g, ed.mode, preview.back) : ed.masks.map((x): MaskState => (x.id === sel ? 'target' : 'hidden'))
    return (
      <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] max-[860px]:grid-cols-1 gap-6 items-start">
        <div>
          <OcclView set={ed} states={states} selected={preview ? undefined : sel} onPointer={preview ? undefined : onPointer} />
          <p className="text-sm text-muted mt-2">{preview ? 'Pré-visualização do card.' : 'Arraste para desenhar uma máscara. Toque numa máscara para escolher; arraste para mover, ou pelo canto inferior direito para redimensionar.'}</p>
        </div>
        <div className="flex flex-col gap-4">
          <label className="field">Título<input className="input" value={ed.title} onChange={e => setEd({ ...ed, title: e.target.value })} /></label>
          <div className="flex flex-wrap gap-2 items-center">
            <div className="seg" role="group" aria-label="Forma"><button aria-pressed={tool === 'rect'} onClick={() => setTool('rect')}>▭ Retângulo</button><button aria-pressed={tool === 'ellipse'} onClick={() => setTool('ellipse')}>◯ Elipse</button></div>
          </div>
          <div className="seg" role="group" aria-label="Modo">
            <button aria-pressed={ed.mode === 'ao'} onClick={() => setEd({ ...ed, mode: 'ao' })} title="Todas cobertas; adivinhe a destacada">Esconder todas</button>
            <button aria-pressed={ed.mode === 'oa'} onClick={() => setEd({ ...ed, mode: 'oa' })} title="Só a do card coberta; as outras dão contexto">Esconder uma</button>
          </div>
          {m && !preview ? (
            <div className="panel" lang={code}>
              <label className="field">Resposta em {lang.pt}<input className="input" autoFocus dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }} value={m.label} onChange={e => upd(m.id, x => ({ ...x, label: e.target.value }))} placeholder={code === 'de' ? 'ex.: die Tür' : ''} /></label>
              <label className="field mt-2">Grupo (máscaras do mesmo grupo viram um só card)
                <select className="input" value={m.g} onChange={e => upd(m.id, x => ({ ...x, g: +e.target.value }))}>
                  <option value={0}>novo grupo</option>{groups.map(g => <option key={g} value={g}>grupo {g}</option>)}
                </select></label>
              <div className="flex gap-2 mt-3"><button className="btn sm ghost" onClick={() => { setEd({ ...ed, masks: ed.masks.filter(x => x.id !== m.id) }); setSel('') }}>Apagar máscara</button>
                <button className="btn sm ghost" onClick={() => upd(m.id, x => ({ ...x, shape: x.shape === 'rect' ? 'ellipse' : 'rect' }))}>Trocar forma</button></div>
            </div>
          ) : !preview && <p className="text-sm text-muted">{ed.masks.length} máscaras · {groupsOf(ed.masks).filter(g => g > 0).length + ed.masks.filter(x => !x.g).length} cards</p>}
          <div className="flex flex-wrap gap-2">
            {preview ? <>
              <button className="btn sm" onClick={() => setPreview({ ...preview, back: !preview.back })}>{preview.back ? 'Frente' : 'Verso'}</button>
              <button className="btn sm ghost" onClick={() => { const gs = groupsOf(cleanSet(ed).masks); setPreview({ g: gs[(gs.indexOf(preview.g) + 1) % gs.length], back: false }) }}>Próximo card</button>
              <button className="btn sm ghost" onClick={() => setPreview(null)}>Voltar a editar</button>
            </> : ed.masks.length > 0 && <button className="btn sm ghost" onClick={() => { const c = cleanSet(ed); setEd(c); setPreview({ g: groupsOf(c.masks)[0], back: false }) }}>Pré-visualizar card</button>}
          </div>
          <div className="flex gap-2 border-t border-line pt-4"><button className="btn y" onClick={save}>Salvar e criar cards</button><button className="btn ghost" onClick={() => { setEd(null); setErr('') }}>Cancelar</button></div>
          {err && <p className="status bad">{err}</p>}
        </div>
      </div>
    )
  }

  return (<div>
    <p className="text-muted max-w-[62ch] mb-5">Cubra partes de uma imagem sua (planta de um apartamento, cardápio, placa, mapa, foto de uma cozinha) e escreva a resposta em {lang.pt}. Cada máscara, ou grupo de máscaras, vira um card no FSRS. Editar depois mantém o histórico dos cards que continuam.</p>
    <div className="flex flex-wrap gap-2 items-end mb-6">
      <button className="btn y" onClick={() => file.current?.click()}>Carregar imagem</button>
      <input ref={file} type="file" accept="image/*" hidden onChange={e => { fromFile(e.target.files?.[0]); e.target.value = '' }} />
      <label className="field w-[240px]">ou partir de uma cena
        <select className="input" value="" onChange={e => e.target.value && fromScene(e.target.value)}>
          <option value="">escolher…</option>{allScenes().map(s => <option key={s.id} value={s.id}>{s.pt}</option>)}
        </select></label>
    </div>
    {err && <p className="status bad mb-3">{err}</p>}
    {sets === null ? <p className="text-muted">Abrindo…</p> : !sets.length ? <p className="text-muted">Nenhuma imagem ainda neste caderno.</p> : (
      <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4">
        {sets.map(s => (
          <div key={s.id} className="rounded-[12px] border border-line bg-raise overflow-hidden">
            <button className="block w-full" onClick={() => { setEd(s); setSel(''); setPreview(null) }}><OcclView set={s} states={s.masks.map(() => 'hidden')} /></button>
            <div className="px-3 py-2 flex items-center justify-between gap-2 text-sm">
              <span><b>{s.title}</b><span className="text-muted"> · {groupsOf(s.masks).length} cards · {new Date(s.updated).toLocaleDateString('pt-BR')}</span></span>
              <button className="btn sm ghost" onClick={() => { if (sure === s.id) { delOccl(code, s.id); setSets(xs => (xs || []).filter(x => x.id !== s.id)); setSure('') } else setSure(s.id) }}>{sure === s.id ? 'Apagar e os cards?' : '×'}</button>
            </div>
          </div>))}
      </div>
    )}
    <p className="text-xs text-muted mt-6">As imagens ficam no seu banco privado do app, comprimidas (até ~200 KB cada).</p>
  </div>)
}
