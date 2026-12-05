// Persistência: banco privado do Artifact (claude.use('db')) com fallback para localStorage.
// Layout (tudo em data/users/<uid>/, privado por usuário):
//   global                      -> configurações gerais e status de cada idioma
//   l-<lang>                    -> perfil do idioma (nível, série, lacunas, análise)
//   l-<lang>/cards/<id>         -> cards FSRS
//   l-<lang>/days/<yyyy-mm-dd>  -> registro diário
//   l-<lang>/texts/<id>         -> textos lidos (cobertura)
//   l-<lang>/listen/<id>        -> escutas (geradas e externas)
//   l-<lang>/meta/lexicon       -> formas de palavras reconhecidas
//   l-<lang>/meta/current       -> leitura em andamento
//   l-<lang>/events/<yyyy-mm>~<disp>~<parte> -> log de eventos de aprendizagem em lotes (events.ts)

type DocData = Record<string, any>
const C: any = (globalThis as any).claude

export const S: { db: any; uid: string | null; mode: 'db' | 'local' | 'loading' } = { db: null, uid: null, mode: 'loading' }

export const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej({ code: 'timeout' }), ms))])

export async function initStore() {
  try {
    if (C?.use) {
      // oxlint-disable-next-line react-hooks/rules-of-hooks -- C.use é a API de capacidades do Artifact, não o hook use() do React
      const [db, user] = await withTimeout(Promise.all([C.use('db'), C.use('user')]), 12000)
      if (db && user) { S.db = db; S.uid = await user.id(); S.mode = 'db'; return }
    }
  } catch (e) { console.warn('db indisponível', e) }
  S.mode = 'local'
}

const P = (n: string) => (S.uid ? `data/users/${S.uid}/` : 'local/') + n
const LS = {
  get(k: string) { try { return JSON.parse(localStorage.getItem('id:' + k) || 'null') } catch { return null } },
  set(k: string, v: unknown) { try { localStorage.setItem('id:' + k, JSON.stringify(v)) } catch { /* sem storage */ } },
  del(k: string) { try { localStorage.removeItem('id:' + k) } catch { /* */ } },
  list(p: string) {
    const out: DocData[] = []
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)!
        const rest = k.slice(p.length + 4)
        if (k.startsWith('id:' + p + '/') && !rest.includes('/')) {
          try {
            const parsed = JSON.parse(localStorage.getItem(k)!)
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) out.push({ id: rest, ...parsed })
          } catch { /* ignora apenas o documento corrompido, preservando o resto da coleção */ }
        }
      }
    } catch { /* */ }
    return out
  },
}

export async function get<T = DocData>(n: string): Promise<T | null> {
  if (!S.db) return LS.get(P(n))
  const s = await S.db.doc(P(n)).get()
  return s.exists ? s.data() : null
}

export async function list<T = DocData>(n: string): Promise<T[]> {
  if (!S.db) return LS.list(P(n)) as T[]
  const q = await S.db.collection(P(n)).limit(1000).get()
  return q.docs.map((d: any) => ({ id: d.id, ...d.data() }))
}

let chain: Promise<unknown> = Promise.resolve()
// W19 (D-75): a sincronização com o servidor ouve cada gravação. rawSet/rawDel gravam sem avisar (o que veio do servidor).
let writeHook: ((n: string, deleted: boolean) => void) | null = null
export const setWriteHook = (f: typeof writeHook) => { writeHook = f }
const told = (n: string, deleted: boolean) => { try { writeHook?.(n, deleted) } catch { /* a gravação local não depende da sync */ } }
/** Espera as gravações já enfileiradas. */
export const idle = () => chain.then(() => {}, () => {})
export function rawSet(n: string, data: unknown) {
  const v = JSON.parse(JSON.stringify(data))
  chain = chain.then(() => (S.db ? S.db.doc(P(n)).set(v) : LS.set(P(n), v))).catch(e => console.warn('falha ao salvar', n, e))
  return chain
}
export function rawDel(n: string) {
  chain = chain.then(() => (S.db ? S.db.doc(P(n)).delete() : LS.del(P(n)))).catch(e => console.warn(e))
  return chain
}
const timers: Record<string, ReturnType<typeof setTimeout>> = {}
const delayed: Record<string, () => void> = {}
/** W22: enfileira já as gravações que esperavam o atraso (antes de recarregar para atualizar o app). */
export function flushDelayed() {
  for (const n of Object.keys(delayed)) { clearTimeout(timers[n]); delayed[n]() }
}
let onError: (m: string) => void = () => {}
export const setErrorHandler = (f: (m: string) => void) => { onError = f }

/** Grava o documento inteiro. Escritas são serializadas; `delay` agrupa escritas rápidas no mesmo doc.
 *  A promessa diz quando a gravação que leva este dado (ou uma posterior do mesmo doc) terminou:
 *  true se gravou, false se falhou de vez. Quem não precisa saber pode ignorá-la. */
const waiters: Record<string, ((ok: boolean) => void)[]> = {}
type RetryWrite = { timer: ReturnType<typeof setTimeout>; waiters: ((ok: boolean) => void)[] }
const retries = new Map<string, Set<RetryWrite>>()

// Uso explícito de um gravador que comprovou o snapshot anterior e agora grava
// seu sucessor. Uma tentativa atrasada desse mesmo doc nunca pode repor o snapshot.
function cancelObsoleteRetries(n: string) {
  const pending = retries.get(n)
  if (!pending) return
  retries.delete(n)
  const obsolete = new Set([...pending].flatMap(r => r.waiters))
  for (const r of pending) clearTimeout(r.timer)
  if (waiters[n]) {
    waiters[n] = waiters[n].filter(w => !obsolete.has(w))
    if (!waiters[n].length) delete waiters[n]
  }
  for (const w of obsolete) w(true)
}
export function put(n: string, data: unknown, delay = 0): Promise<boolean> {
  const done = new Promise<boolean>(res => { (waiters[n] ||= []).push(res) })
  const run = () => {
    delete timers[n]; delete delayed[n]
    const w = waiters[n] || []
    delete waiters[n]
    const v = JSON.parse(JSON.stringify(data))
    told(n, false)
    chain = chain.then(() => (S.db ? S.db.doc(P(n)).set(v) : LS.set(P(n), v))).then(() => { for (const f of w) f(true) }).catch((e: any) => {
      console.warn('falha ao salvar', n, e)
      if (e?.code === 'quota_exceeded') onError('Banco cheio: ' + (e.message || ''))
      if (e?.code === 'unavailable') {
        ;(waiters[n] ||= []).push(...w)
        const pending = retries.get(n) || new Set<RetryWrite>()
        retries.set(n, pending)
        const retry: RetryWrite = {
          waiters: w,
          timer: setTimeout(() => {
            pending.delete(retry)
            if (!pending.size) retries.delete(n)
            void put(n, data)
          }, 1500),
        }
        pending.add(retry)
      }
      else for (const f of w) f(false)
    })
  }
  clearTimeout(timers[n])
  if (delay) { timers[n] = setTimeout(run, delay); delayed[n] = run }
  else run()
  return done
}

/** Grava já e devolve a promessa (para quem precisa saber se gravou, como a fila de eventos). */
export async function setNow(n: string, data: unknown, supersedeObsoleteRetries = false) {
  if (supersedeObsoleteRetries) {
    // O chamador já leu/validou o snapshot anterior. Não cancelar retries de outros docs.
    cancelObsoleteRetries(n)
    await idle()
    cancelObsoleteRetries(n) // um pedido que estava em voo pode ter falhado nesse intervalo
  }
  const v = JSON.parse(JSON.stringify(data))
  if (S.db) { await S.db.doc(P(n)).set(v); told(n, false); return }
  localStorage.setItem('id:' + P(n), JSON.stringify(v))   // lança se cheio/bloqueado: a fila de eventos mantém e tenta de novo
  told(n, false)
}

export function del(n: string) {
  told(n, true)
  chain = chain.then(() => (S.db ? S.db.doc(P(n)).delete() : LS.del(P(n)))).catch(e => console.warn(e))
}
