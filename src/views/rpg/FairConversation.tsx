import { useEffect, useRef, useState } from 'react'
import { speak, stopSpeaking } from '../../lib/claude'
import { speakHere } from '../../lib/corpus/client'
import { levelForCefr } from '../../lib/rpg/pilotLines'
import { canRecord, startRecording, type Rec } from '../../lib/speech/recorder'
import { FAIR_ANCHORS } from '../../lib/world/fair'
import { getToken } from '../../lib/sync'
import type { BrandtHint, BrandtTopic as Topic, FairObservation, FallbackReason } from './fairRuntime'
import { fairVoiceStatus, fairTranscript, FairVoiceUnavailable, RECORD_MS } from './fairVoiceClient'

type Phrase = [string, string]
type Memory = 'vendida' | 'exposta' | 'guardada'

const LINES: Record<Topic | Memory, [Phrase, Phrase]> = {
  abertura: [
    ['Hier lag der Kompass. Sehen Sie den Abdruck im Samt?', 'A bússola ficava aqui. Vê a marca no veludo?'],
    ['Den Samt wollte ich längst ausbürsten. Dann fiel mir auf, wie schön man den Umriss des Kompasses darin sieht.', 'Eu já ia escovar o veludo quando percebi o quanto o contorno da bússola aparece bem nele.'],
  ],
  vidro: [
    ['Das Glas ist flach. Das runde Uhrglas ist gewölbt.', 'O vidro é plano. O vidro redondo de relógio é curvo.'],
    ['Legen Sie die Gläser nebeneinander. Das Uhrglas wölbt sich. Der Kompass braucht eine flache Scheibe.', 'Compare os dois vidros. O de relógio é abaulado. A bússola precisa de um disco plano.'],
  ],
  marca: [
    ['Am Rand steht B 17. So finde ich den Kompass im Buch.', 'Na borda está escrito B 17. É assim que encontro a bússola no livro.'],
    ['B 17 ist meine Inventarnummer. Auch mit neuem Glas bleibt es dasselbe Stück im Katalog.', 'B 17 é meu número de inventário. Mesmo com o vidro novo, continua sendo a mesma peça no catálogo.'],
  ],
  foto: [
    ['Das alte Foto zeigt einen Riss unten rechts.', 'A foto antiga mostra uma rachadura no canto inferior direito.'],
    ['Auf der alten Aufnahme sitzt der Riss unten rechts. Ein seitenverkehrter Abzug hat mich schon einmal hereingelegt.', 'Na foto antiga, a rachadura fica embaixo à direita. Uma cópia espelhada já me enganou uma vez.'],
  ],
  reparo: [
    ['Die Nadel ist in Ordnung. Wir brauchen nur Glas.', 'A agulha está boa. Só precisamos de vidro.'],
    ['Ich tausche nur das Glas aus. Die kleine Kerbe am Rand darf bleiben. Daran erkenne ich das Stück.', 'Só troco o vidro. O pequeno entalhe na borda pode ficar. É assim que reconheço a peça.'],
  ],
  venda: [
    ['Erst das Glas, dann der Preis.', 'Primeiro o vidro, depois o preço.'],
    ['Über den Preis können wir reden, sobald das Glas sitzt. Für eine gute Reparatur zahle ich gern.', 'Podemos falar de preço assim que o vidro estiver no lugar. Eu pago com prazer por um bom reparo.'],
  ],
  vendida: [
    ['Verkauft! Aber das Foto von B 17 habe ich noch.', 'Vendida! Mas eu ainda tenho a foto da B 17.'],
    ['Der Kompass ist verkauft. Zum Glück haben wir die Aufnahme behalten. Sonst hätte ich nur noch die Nummer im Buch.', 'A bússola foi vendida. Ainda bem que guardamos a foto. Senão, só me restaria o número no livro.'],
  ],
  exposta: [
    ['Jetzt steht B 17 in der Ausstellung. Mit neuem Glas!', 'Agora a B 17 está na exposição. Com vidro novo!'],
    ['Seit der Kompass in der Ausstellung liegt, bleiben die Leute an der Vitrine stehen. Gestern wollte einer sogar den Samt kaufen.', 'Desde que a bússola foi para a exposição, as pessoas param diante da vitrine. Ontem um sujeito até quis comprar o veludo.'],
  ],
  guardada: [
    ['Sie haben B 17 behalten. Zeigen Sie mir bei Gelegenheit Ihre Sammlung.', 'Você ficou com a B 17. Uma hora me mostre sua coleção.'],
    ['Schön, dass B 17 bei Ihnen bleibt. Heben Sie das alte Foto dazu auf. Später fragt bestimmt jemand nach dem Glas.', 'Que bom que você ficou com a B 17. Guarde a foto antiga junto. Um dia alguém vai perguntar sobre o vidro.'],
  ],
  despedida: [
    ['Bis bald. Ich bin am Stand.', 'Até logo. Estou na banca.'],
    ['Bis nachher. Ich bleibe noch am Stand und sortiere die Abzüge.', 'Até mais. Ainda vou ficar na banca organizando as cópias das fotos.'],
  ],
  outro: [
    ['Meinen Sie das Glas oder das Foto?', 'Quer dizer o vidro ou a foto?'],
    ['Da bin ich mir nicht sicher. Meinen Sie die Aufnahme, die Nummer am Rand oder das Ersatzglas?', 'Não tenho certeza. Você se refere à foto, ao número na borda ou ao vidro de reposição?'],
  ],
}

function isMemory(s: string): s is Memory { return s === 'vendida' || s === 'exposta' || s === 'guardada' }
const facts: Topic[] = ['vidro', 'marca', 'foto', 'reparo', 'venda']
const explains: Partial<Record<Topic, Phrase>> = {
  vidro: ['Sehen Sie die beiden Bestellungen? Eine Scheibe ist für die Taschenuhr.', 'Vê os dois pedidos? Um dos vidros é para o relógio de bolso.'],
  marca: ['Zwei Stücke können gleich aussehen. Im Buch hat jedes seine eigene Nummer.', 'Duas peças podem parecer iguais. No livro, cada uma tem um número próprio.'],
  foto: ['Halten Sie das Bild neben die Nummer im Buch. Können Sie die 17 auf beiden lesen?', 'Ponha a foto ao lado do número no livro. Dá para ler o 17 nos dois?'],
  reparo: ['Sehen Sie? Wenn ich das Gehäuse drehe, bleibt die Nadel frei.', 'Está vendo? Quando giro a caixa, a agulha continua solta.'],
  venda: ['Mit einem Sprung im Glas lässt sich das Stück schwer ausstellen.', 'É difícil expor a peça com o vidro rachado.'],
}
type SaveHint = (topic: BrandtHint) => Promise<boolean>

export function brandtReply(input: string, memory: string, level?: string, previous?: Topic) {
  const t = input.toLocaleLowerCase('de').trim()
  let topic: Topic = 'outro'
  if (/preis|verkauf|kauf|geld|euro|koste[nt]|preço|vender|teuer|bezahlen/.test(t)) topic = 'venda'
  else if (/foto|photo|bild|negativ|aufnahme|abzug|riss|rachadura/.test(t)) topic = 'foto'
  else if (/nummer|zeichen|marke|markierung|inschrift|b\s*17|inventar|marca|número/.test(t)) topic = 'marca'
  else if (/glas|scheibe|flach|gewölbt|durchmesser|vidro|maß|pas{1,2}t/.test(t)) topic = 'vidro'
  else if (/repar|nadel|kompass|bússola|werkstatt|kaputt/.test(t)) topic = 'reparo'
  else if (/danke|tschüss|auf wiedersehen|obrigad/.test(t)) topic = 'despedida'
  else if (!t || /^(guten tag|hallo|grüß|ola\b|olá)/u.test(t)) topic = 'abertura'
  else if (previous && facts.includes(previous) && /warum|wieso|nochmal|noch einmal|por qu|wie bitte/.test(t)) topic = previous
  const remembered = isMemory(memory)
  const line = LINES[remembered && (topic === 'abertura' || topic === 'venda' || topic === 'reparo') ? memory : topic]
  const followup = topic === previous && /warum|wieso|por qu/.test(t)
  const [de, pt] = (followup && explains[topic]) || line[levelForCefr(level) === 'A0' ? 0 : 1]
  return { topic, de, pt }
}

// Garante que a legenda, a glosa e o TTS só recebam uma pista após confirmação do diário.
export async function confirmedBrandtReply(text: string, memory: string, level: string | undefined, previous: Topic, onHint?: SaveHint, onOther?: (topic: Topic) => Promise<boolean>) {
  const reply = brandtReply(text, memory, level, previous)
  if (reply.topic === 'vidro' || reply.topic === 'foto') {
    try { if (!await onHint?.(reply.topic)) return null } catch { return null }
  } else if (onOther) {
    try { if (!await onOther(reply.topic)) return null } catch { return null }
  }
  return reply
}

type Observe = (observation: FairObservation) => Promise<boolean>

// Texto é fallback. Mesmo STT bem-sucedido não é avaliação de produção.
export function confirmedConversationTurn(text: string, memory: string, level: string | undefined, previous: Topic, source: 'texto' | 'stt', observe: Observe) {
  const confirm = (topic: Topic) => observe({ topic, fallback: source === 'texto' ? 'texto' : undefined })
  return confirmedBrandtReply(text, memory, level, previous, confirm, confirm)
}

// O servidor recebe amostras de tamanho fixo e consegue verificar a duração sem confiar no relógio do cliente.
async function pcm16(url: string) {
  const res = await fetch(url)
  const buffer = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await res.arrayBuffer())
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, ch) => buffer.getChannelData(ch))
  const size = Math.min(buffer.length, RECORD_MS * 16)
  const result = new ArrayBuffer(size * 2)
  const pcm = new DataView(result)
  for (let i = 0; i < size; i++) {
    const mean = channels.reduce((sum, ch) => sum + ch[i], 0) / channels.length
    const sample = Math.max(-1, Math.min(1, mean))
    pcm.setInt16(i * 2, Math.round(sample * (sample < 0 ? 32768 : 32767)), true)
  }
  return result
}

type Stage = 'idle' | 'permission' | 'recording' | 'sending'

export function FairConversation({ memory = '', level, previous, busy = false, onObservation }: { memory?: string; level?: string; previous?: Topic; busy?: boolean; onObservation: Observe }) {
  const [ready, setReady] = useState(false)
  const [stage, setStage] = useState<Stage>('idle')
  const [input, setInput] = useState('')
  const [said, setSaid] = useState('')
  const [line, setLine] = useState(() => brandtReply('', memory, level))
  const [translated, setTranslated] = useState(false)
  const [slow, setSlow] = useState(levelForCefr(level) === 'A0')
  const [status, setStatus] = useState('')
  const [voiceMessage, setVoiceMessage] = useState('')
  const rec = useRef<Rec | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pending = useRef<AbortController | null>(null)
  const sequence = useRef(0)
  const lastTopic = useRef<Topic>(previous || 'abertura')
  const observe = useRef(onObservation)
  observe.current = onObservation
  const busyRef = useRef(busy)
  busyRef.current = busy
  const pendingFallback = useRef<Exclude<FallbackReason, 'texto'> | null>(null)
  // A disponibilidade da voz não bloqueia o texto. O registro é confirmado pelo mesmo
  // diário que guarda a assistência, sem criar outro documento de progresso.
  const reportFallback = (reason: Exclude<FallbackReason, 'texto'>, message: string) => {
    setVoiceMessage(message)
    if (busyRef.current) { pendingFallback.current = reason; return }
    void observe.current({ fallback: reason }).then(ok => {
      if (!ok && !pendingFallback.current) pendingFallback.current = reason
    }).catch(() => {})
  }
  useEffect(() => {
    if (busy || !pendingFallback.current) return
    const reason = pendingFallback.current
    pendingFallback.current = null
    void observe.current({ fallback: reason }).catch(() => {})
  }, [busy])
  const clearTimer = () => { if (timer.current) clearTimeout(timer.current); timer.current = null }
  const cancel = () => {
    sequence.current++
    pending.current?.abort()
    clearTimer()
    const r = rec.current
    rec.current = null
    if (r) void r.stop().then(c => { if (c) URL.revokeObjectURL(c.url) }).catch(() => {})
    void stopSpeaking()
  }

  useEffect(() => {
    const ac = new AbortController()
    setLine(brandtReply('', memory, level))
    setSaid(''); setTranslated(false); setStatus(''); setVoiceMessage(''); setStage('idle'); setReady(false)
    pendingFallback.current = null
    lastTopic.current = previous || 'abertura'
    void fairVoiceStatus({
      site: speakHere(), microphone: canRecord(),
      decoder: typeof OfflineAudioContext !== 'undefined', token: getToken(),
    }, ac.signal).then(v => {
      if (ac.signal.aborted) return
      setReady(v.on)
      if (v.on === false) reportFallback(v.reason, v.message)
    })
    return () => { ac.abort(); cancel() }
  }, [memory, level])

  const play = (text: string) => {
    void stopSpeaking()
    void speak([{ text, language: 'de', voice: 'npc:' + FAIR_ANCHORS.brandt.id }], 'de', slow ? 0.78 : 1).catch(() => {})
  }

  const answer = async (text: string, source: 'texto' | 'stt') => {
    if (!text.trim() || busyRef.current) return
    const id = sequence.current
    const reply = await confirmedConversationTurn(text, memory, level, lastTopic.current, source, observe.current)
    if (id !== sequence.current) return
    if (!reply) {
      setInput(text)
      setStatus('O diário não conseguiu registrar a conversa. Toque em Dizer para repetir sua fala.')
      return
    }
    if (facts.includes(reply.topic)) {
      lastTopic.current = reply.topic
    }
    setLine(reply); setSaid(text.trim()); setTranslated(false); setInput('')
    play(reply.de)
  }

  const sendRecording = async () => {
    const captured = rec.current
    if (!captured) return
    rec.current = null
    clearTimer()
    setStage('sending')
    const id = sequence.current
    const ac = new AbortController()
    pending.current = ac
    const timeout = setTimeout(() => ac.abort(), 15000)
    const t0 = performance.now()
    let url = ''
    try {
      const clip = await captured.stop()
      if (!clip) throw new FairVoiceUnavailable('transcricao')
      url = clip.url
      if (ac.signal.aborted) throw new FairVoiceUnavailable('timeout')
      const pcm = await pcm16(url)
      const text = await fairTranscript(pcm, getToken(), ac.signal)
      if (id === sequence.current) {
        try { performance.measure('feira:soltar-ate-transcricao', { start: t0, end: performance.now() }) } catch { /* métrica opcional */ }
        setStatus(''); setVoiceMessage(''); await answer(text, 'stt')
      }
    } catch (e) {
      if (id === sequence.current) {
        const failure = e instanceof FairVoiceUnavailable ? e : new FairVoiceUnavailable(ac.signal.aborted ? 'timeout' : 'sem-voz')
        reportFallback(failure.reason, failure.message)
      }
    } finally {
      clearTimeout(timeout)
      if (url) URL.revokeObjectURL(url)
      if (id === sequence.current) { pending.current = null; setStage('idle') }
    }
  }

  const record = async () => {
    cancel()
    const id = sequence.current
    setStage('permission'); setStatus(''); setVoiceMessage('')
    try {
      const capture = await startRecording(RECORD_MS)
      if (sequence.current !== id) {
        void capture.stop().then(clip => { if (clip) URL.revokeObjectURL(clip.url) })
        return
      }
      rec.current = capture; setStage('recording')
      timer.current = setTimeout(() => { void sendRecording() }, RECORD_MS)
    } catch {
      if (sequence.current === id) { setStage('idle'); reportFallback('sem-microfone', 'Microfone indisponível. Você pode escrever.'); setReady(false) }
    }
  }

  return <section className="card grid gap-2 p-3" aria-label="Conversa com Herr Brandt">
      <div aria-live="polite">
        {said && <p className="text-muted text-[13px]">Você · {said}</p>}
        <p lang="de" className="leading-snug">{line.de}</p>
        {translated && <p className="text-muted">{line.pt}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="btn sm" disabled={stage !== 'idle'} onClick={() => play(line.de)}>Ouvir</button>
        <button className="btn sm ghost" onClick={() => { void stopSpeaking() }}>Interromper voz</button>
        <button className="btn sm ghost" aria-pressed={slow} onClick={() => setSlow(!slow)}>Fala lenta</button>
        <button className="btn sm ghost" aria-pressed={translated} onClick={() => setTranslated(!translated)}>Tradução</button>
      </div>
      <form className="flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); cancel(); setStage('idle'); setStatus(''); void answer(input, 'texto') }}>
        <label className="grid flex-1 gap-1"><span className="text-[13px]">Sua fala</span>
          <input maxLength={400} value={input} lang="de" onChange={e => setInput(e.target.value)} placeholder="Welches Glas passt?" /></label>
        <button type="submit" className="btn sm self-end" disabled={busy || !input.trim()}>Dizer</button>
      </form>
      {ready && <div>
        <button className="btn sm" disabled={stage === 'permission' || stage === 'sending'} onClick={() => { if (stage === 'recording') void sendRecording(); else void record() }}>
          {stage === 'recording' ? 'Enviar gravação' : stage === 'permission' ? 'Aguardando microfone…' : stage === 'sending' ? 'Transcrevendo…' : 'Gravar fala'}
        </button>
        {stage !== 'idle' && <button className="btn sm ghost" onClick={() => { cancel(); setStage('idle') }}>Cancelar</button>}
        <p className="text-muted text-[12px]">Até 12 segundos. A gravação é enviada à ElevenLabs ao tocar em enviar ou ao fim desse tempo.</p>
      </div>}
      {voiceMessage && <p role="status" className="text-muted text-[13px]">{voiceMessage}</p>}
      {status && <p role="status" className="text-muted text-[13px]">{status}</p>}
  </section>
}
