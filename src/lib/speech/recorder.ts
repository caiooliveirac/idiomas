// Gravação local para o aluno se ouvir (MediaRecorder). O áudio fica só na memória da página: não vai para o
// banco nem para o Claude. No Artifact o microfone pode estar bloqueado (o ditado da plataforma não entrega som),
// então tudo é detectado em tempo de execução e a UI esconde o botão quando não dá.

export const canRecord = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof (globalThis as any).MediaRecorder !== 'undefined'

let blocked = false
export const recordBlocked = () => blocked

export interface Rec { stop: () => Promise<{ url: string; ms: number } | null>; cancel: () => void }

/** Começa a gravar. Rejeita com {code:'blocked'} se o navegador ou a moldura do Artifact negarem o microfone. */
export async function startRecording(maxMs = 30000): Promise<Rec> {
  if (!canRecord() || blocked) throw { code: 'blocked' }
  let stream: MediaStream
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }) }
  catch (e: any) { if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') blocked = true; throw { code: 'blocked', message: e?.name } }
  const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', ''].find(m => !m || (MediaRecorder as any).isTypeSupported?.(m)) || ''
  const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
  const chunks: Blob[] = [], t0 = performance.now()
  mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
  const done = new Promise<{ url: string; ms: number } | null>(res => {
    mr.onstop = () => { stream.getTracks().forEach(t => t.stop()); res(chunks.length ? { url: URL.createObjectURL(new Blob(chunks, { type: mr.mimeType || 'audio/webm' })), ms: performance.now() - t0 } : null) }
  })
  mr.start()
  const timer = setTimeout(() => { if (mr.state === 'recording') mr.stop() }, maxMs)
  return {
    stop: () => { clearTimeout(timer); if (mr.state === 'recording') mr.stop(); return done },
    cancel: () => { clearTimeout(timer); chunks.length = 0; if (mr.state === 'recording') mr.stop(); else stream.getTracks().forEach(t => t.stop()) },
  }
}
