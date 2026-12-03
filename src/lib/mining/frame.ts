// Imagem do momento na frase minerada (W16, I-23), como o asbplayer faz com o screenshot do vídeo: quando o Estúdio
// tem um vídeo local, um <video> escondido vai até o meio da fala, o quadro é desenhado num <canvas> reduzido e salvo
// em WebP/JPEG. O id é o SHA-256 do conteúdo (D-36): o mesmo quadro guardado duas vezes vira um documento só.
// Sem FFmpeg (D-01). Fica em l-<lang>/frames/<id>, ao lado dos clipes de áudio.
import { get, put, del } from '../store'

export const FRAME_MAX_W = 480
export const FRAME_MAX_BYTES = 70_000
const TYPES = ['image/webp', 'image/jpeg']

/** Instante do quadro: o meio da fala (longe dos cortes de cena, que costumam cair nas bordas da legenda). */
export function frameTime(a: number, b: number): number {
  if (!(b > a)) return Math.max(0, a)
  return Math.max(0, a + (b - a) / 2)
}

/** Tamanho do canvas: largura no máximo FRAME_MAX_W, proporção mantida, inteiros pares. */
export function fitSize(w: number, h: number, max = FRAME_MAX_W): { w: number; h: number } {
  if (!(w > 0 && h > 0)) return { w: 0, h: 0 }
  const k = Math.min(1, max / w)
  const even = (x: number) => Math.max(2, Math.round(x / 2) * 2)
  return { w: even(w * k), h: even(h * k) }
}

/** Id pelo conteúdo, igual ao do clipe: 'h' + 24 hex do SHA-256. */
export async function mediaId(data: ArrayBuffer) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
  return 'h' + [...h.slice(0, 12)].map(b => b.toString(16).padStart(2, '0')).join('')
}

export const framePath = (code: string, id: string) => `l-${code}/frames/${id}`

/** Captura o quadro do vídeo local em `url` no instante do meio de [a, b]. Resolve null se o navegador não deixar. */
export async function grabFrame(url: string, a: number, b: number): Promise<Blob | null> {
  if (typeof document === 'undefined') return null
  const v = document.createElement('video')
  v.muted = true; v.preload = 'auto'; v.playsInline = true; v.crossOrigin = 'anonymous'; v.src = url
  try {
    await new Promise<void>((res, rej) => { v.onloadeddata = () => res(); v.onerror = () => rej(new Error('media')); setTimeout(() => rej(new Error('timeout')), 8000) })
    v.currentTime = frameTime(a, b)
    await new Promise<void>(res => { v.onseeked = () => res(); setTimeout(res, 2000) })
    const { w, h } = fitSize(v.videoWidth, v.videoHeight)
    if (!w) return null
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h
    const g = cv.getContext('2d'); if (!g) return null
    g.drawImage(v, 0, 0, w, h)
    for (const type of TYPES) for (const q of [0.72, 0.55, 0.4]) {
      const blob = await new Promise<Blob | null>(res => cv.toBlob(res, type, q))
      if (blob && blob.type === type && blob.size <= FRAME_MAX_BYTES) return blob
    }
    return null
  } catch (x) { console.warn('quadro', x); return null }
  finally { v.removeAttribute('src'); v.load?.() }
}

/** data: URL sem FileReader (funciona também fora do navegador, nos testes). */
async function toData(b: Blob) {
  const u = new Uint8Array(await b.arrayBuffer())
  let bin = ''
  for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode(...u.subarray(i, i + 0x8000))
  return `data:${b.type || 'application/octet-stream'};base64,${btoa(bin)}`
}

/** Guarda o quadro no banco do idioma; devolve o id, ou null se grande demais. `write` é injetável para teste. */
export async function saveFrame(code: string, blob: Blob, write: (path: string, v: any) => void = put): Promise<string | null> {
  if (blob.size > FRAME_MAX_BYTES) return null
  const id = await mediaId(await blob.arrayBuffer())
  write(framePath(code, id), { data: await toData(blob), mime: blob.type, bytes: blob.size, t: Date.now() })
  return id
}

export async function loadFrame(code: string, id: string): Promise<string | null> {
  const x = await get<{ data: string }>(framePath(code, id))
  return x?.data || null
}
export const dropFrame = (code: string, id: string) => del(framePath(code, id))
