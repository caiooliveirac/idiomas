// Recorte de áudio da mídia local para o card (W04), sem FFmpeg (D-01).
// Mesmo caminho do FileAudioClipper do asbplayer: um <audio> escondido toca o trecho, a Web Audio desvia o
// som para um MediaStreamDestination (não sai no alto-falante) e o MediaRecorder grava em Opus.
// 24 kbps como o padrão do mpvacious: ~3 KB por segundo, um clipe de 6 s cabe num documento do banco.
import { get, put, del } from '../store'
import { clipWindow } from './context'

const MIMES = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4']
export const MAX_BYTES = 180_000

export function clipMime(isSupported: (m: string) => boolean = m => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) {
  return MIMES.find(m => { try { return isSupported(m) } catch { return false } }) || null
}

export const canClip = () => typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined' && !!(window.AudioContext || (window as any).webkitAudioContext) && !!clipMime()

/** Grava o trecho [a, b] (segundos) do arquivo local em `url`. Resolve null se o navegador não deixar. */
export async function recordClip(url: string, a: number, b: number): Promise<Blob | null> {
  const mime = clipMime(); if (!mime) return null
  const { s, e } = clipWindow(a, b)
  const AC = window.AudioContext || (window as any).webkitAudioContext
  const ctx: AudioContext = new AC()
  const el = new Audio(); el.src = url; el.preload = 'auto'; el.crossOrigin = 'anonymous'
  try {
    await new Promise<void>((res, rej) => { el.onloadedmetadata = () => res(); el.onerror = () => rej(new Error('media')); setTimeout(() => rej(new Error('timeout')), 8000) })
    el.currentTime = s
    await new Promise<void>(res => { el.onseeked = () => res(); setTimeout(res, 1500) })
    const src = ctx.createMediaElementSource(el), dest = ctx.createMediaStreamDestination()
    src.connect(dest)
    if (ctx.state === 'suspended') await ctx.resume().catch(() => {})
    const rec = new MediaRecorder(dest.stream, { mimeType: mime, audioBitsPerSecond: 24000 })
    const chunks: BlobPart[] = []
    rec.ondataavailable = ev => { if (ev.data.size) chunks.push(ev.data) }
    const done = new Promise<Blob>(res => { rec.onstop = () => res(new Blob(chunks, { type: mime.split(';')[0] })) })
    rec.start()
    await el.play()
    await new Promise<void>(res => {
      const t = setTimeout(res, (e - s) * 1000 + 300)
      el.ontimeupdate = () => { if (el.currentTime >= e) { clearTimeout(t); res() } }
      el.onended = () => { clearTimeout(t); res() }
    })
    el.pause(); if (rec.state !== 'inactive') rec.stop()
    const blob = await done
    return blob.size > 500 ? blob : null
  } catch (x) { console.warn('clipe', x); return null }
  finally { el.pause(); el.removeAttribute('src'); ctx.close().catch(() => {}) }
}

const blobToData = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(b) })

/** Id do clipe pelo conteúdo (SHA-256, D-36): o mesmo trecho gravado duas vezes vira um documento só. */
export async function clipId(blob: Blob) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))
  return 'h' + [...h.slice(0, 12)].map(b => b.toString(16).padStart(2, '0')).join('')
}

const clipPath = (code: string, id: string) => `l-${code}/clips/${id}`

/** Guarda o clipe no banco do idioma. Devolve o id, ou null se ficou grande demais. */
export async function saveClip(code: string, blob: Blob) {
  if (blob.size > MAX_BYTES) return null
  const id = await clipId(blob)
  put(clipPath(code, id), { data: await blobToData(blob), mime: blob.type, bytes: blob.size, t: Date.now() })
  return id
}

export const dropClip = (code: string, id: string) => del(clipPath(code, id))

let playing: HTMLAudioElement | null = null
export async function playClip(code: string, id: string) {
  const x = await get<{ data: string }>(clipPath(code, id))
  if (!x?.data) return false
  playing?.pause()
  playing = new Audio(x.data)
  await playing.play().catch(() => {})
  return true
}
