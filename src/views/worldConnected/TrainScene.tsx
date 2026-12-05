import { useEffect, useRef } from 'react'
import { Bilingual } from './StoryStage'
import { railRoutes, type RailEvent, type RailState } from '../../lib/world/travel/rail'

// A cabine é uma ilustração vetorial original, montada durante a pausa da
// cena 3D. A passagem da paisagem não precisa de outro contexto WebGL, texturas
// ou rede. Interações e anúncio pertencem ao checkpoint puro, não à animação.
function Cabin({ returning }: { returning: boolean }) {
  return <svg className="rail-cabin" viewBox="0 0 760 340" aria-hidden="true">
    <defs>
      <clipPath id="rail-window"><rect x="51" y="40" width="447" height="191" rx="22" /></clipPath>
      <linearGradient id="rail-wall" x2="0" y2="1"><stop stopColor="#f9e9c5" /><stop offset="1" stopColor="#c3ae8e" /></linearGradient>
      <linearGradient id="rail-sky" x2="0" y2="1"><stop stopColor="#93b9ca" /><stop offset="1" stopColor="#ebdab0" /></linearGradient>
      <linearGradient id="rail-seat" x2=".8" y2="1"><stop stopColor="#668b87" /><stop offset="1" stopColor="#37575b" /></linearGradient>
      <linearGradient id="rail-light" x2="0" y2="1"><stop stopColor="#fff6da" stopOpacity=".40" /><stop offset="1" stopColor="#fff6da" stopOpacity="0" /></linearGradient>
    </defs>
    <rect width="760" height="340" fill="url(#rail-wall)" />
    <path d="M0 0h760v14H0zM0 248h760v92H0z" fill="#83735e" />
    <rect x="37" y="26" width="477" height="220" rx="30" fill="#6b5f50" />
    <rect x="45" y="34" width="461" height="204" rx="25" fill="#e9d8b4" />
    <g clipPath="url(#rail-window)">
      <rect x="51" y="40" width="447" height="191" fill="url(#rail-sky)" />
      <circle cx="425" cy="76" r="20" fill="#fff3cc" />
      <g className="rail-distant">
        {[0, 447, 894].map(dx => <g key={dx} transform={`translate(${dx},0)`}>
          <path d="M0 151 64 99 104 130 157 75 226 130 279 102 339 128 390 88 447 151V231H0Z" fill={returning ? '#718e78' : '#8ca19a'} />
          <path d="M0 166Q62 121 116 157T225 152 344 149 447 166V231H0Z" fill="#6f8968" />
          <path d="M0 185Q65 149 121 179T225 174 338 169 447 185V231H0Z" fill="#a1a268" />
          <path d="M0 193 170 168 331 185 447 178V231H0Z" fill={returning ? '#a0a578' : '#c8ac6e'} />
          <path d="M50 201 245 175M124 210 302 181M228 218 369 183M329 231 447 191" stroke="#e0c48a" strokeWidth="4" opacity=".45" />
          <g transform="translate(270 148)"><rect x="0" y="0" width="42" height="24" fill="#e4cf9d" /><path d="m-5 1 26-18 26 18z" fill="#976454" /><rect x="12" y="7" width="8" height="12" fill="#65736d" /></g>
        </g>)}
      </g>
      <g className="rail-near">
        {[0, 447, 894].map(dx => <g key={dx} transform={`translate(${dx},0)`}>
          <path d="M0 220h447v11H0z" fill="#53675c" />
          {[60, 177, 332].map((x,i) => <g key={x} transform={`translate(${x},${i%2?165:179})`}>
            <path d="M-3 51V4h6v47" fill="#76583e" /><path d="M-23 18 0-34 23 18Z M-30 32 0-13 30 32Z" fill="#456955" />
          </g>)}
          <path d="M0 225h447" stroke="#d4bf95" strokeWidth="3" />
        </g>)}
      </g>
      <path d="M92 40h60L57 231H51V126zM286 40h19l-95 191h-19z" fill="url(#rail-light)" />
    </g>
    <path d="M276 36v202" stroke="#dfccaa" strokeWidth="6" />
    <path d="M37 246h476l14 9H24z" fill="#f1dfb8" />
    <rect x="538" y="24" width="180" height="38" rx="6" fill="#344b4e" />
    <text x="628" y="48" fontFamily="sans-serif" fontSize="13" fontWeight="600" textAnchor="middle" fill="#f0d490" letterSpacing="1.3">{returning ? 'PROCHAIN ARRÊT' : 'NÄCHSTER HALT'}</text>
    <path d="M536 99Q536 75 558 75h150q21 0 21 25l10 187H519Z" fill="url(#rail-seat)" stroke="#324b50" strokeWidth="4" />
    <rect x="569" y="88" width="116" height="43" rx="8" fill="#d1d7c2" />
    <path d="M587 91v37M667 91v37" stroke="#b0b8a6" strokeWidth="2" />
    {/* Viajante original, sem personagem ou modelo de terceiro. */}
    <path d="M554 277q-4-81 20-107l39-18 35 5 38 21q23 36 21 99" fill="#a36d49" stroke="#79523d" strokeWidth="3" />
    <path d="M609 159v-20h36v22l-18 20z" fill="#c59b73" />
    <ellipse cx="625" cy="115" rx="33" ry="39" fill="#d9ac80" />
    <path d="M592 114q-6-45 33-46 35 0 35 36l-12-3-9-20q-11 20-47 21" fill="#625249" />
    <path d="M601 114h14m18 0h15M611 130q14 12 27 0" fill="none" stroke="#775542" strokeWidth="3" strokeLinecap="round" />
    <path d="M566 195 587 244 632 221M690 195 677 239 636 221" fill="none" stroke="#c39a76" strokeWidth="19" strokeLinecap="round" />
    <path d="m601 215 35 8 33-11-7 37-31 12-32-9z" fill="#52716f" stroke="#e4cb99" strokeWidth="3" />
    <path d="M631 223v36" stroke="#e9d7b5" strokeWidth="2" />
    <path d="M519 260h227v27H519z" fill="#4f7374" stroke="#324b50" strokeWidth="3" />
    <path d="M0 238q0-23 25-23h110q24 0 24 24l15 101H0Z" fill="url(#rail-seat)" stroke="#324b50" strokeWidth="4" />
    <path d="M30 221h92v19H30z" fill="#d9dcca" />
    <path d="M181 279 454 253 542 284 493 321 185 330z" fill="#b48e62" stroke="#80684c" strokeWidth="4" />
    <path d="M181 279 454 253 542 284 493 309 185 321z" fill="#d9b78a" />
    <path d="M199 323v17m283-23v23" stroke="#695846" strokeWidth="12" />
    <ellipse cx="341" cy="280" rx="25" ry="11" fill="#f2e6c9" /><path d="M326 258h28v20q-14 10-28 0z" fill="#e6d8b8" stroke="#b9a585" />
    <ellipse cx="340" cy="258" rx="14" ry="5" fill="#77543a" /><path d="M354 262q15-4 10 9-4 4-10 4" fill="none" stroke="#e6d8b8" strokeWidth="5" />
    <path d="m398 278 46-5 22 16-49 6z" fill="#f6e2af" stroke="#ad9270" /><path d="m409 281 35-4m-29 8 35-4" stroke="#918169" strokeWidth="2" />
  </svg>
}

export function TrainScene({ rail, available, retry, error, event, retryArrival, retryBoarding, cancelTrip }: {
  rail: RailState
  available: boolean
  retry: boolean
  error: string
  event(e: RailEvent): void
  retryArrival(): void
  retryBoarding(): void
  cancelTrip(): void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const trip = rail.trip!
  const { from, to, scene } = railRoutes[trip.route]
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  useEffect(() => {
    if (!available || trip.phase !== 'aboard' || trip.announced) return
    const timer = window.setTimeout(() => event({ type: 'announce' }), 3000)
    return () => clearTimeout(timer)
  }, [available, trip.phase, trip.announced, event])
  return <dialog ref={ref} className="rail-dialog" aria-labelledby="rail-title" onCancel={e => e.preventDefault()}>
    <div className="rail-ticket">
      <span>LINHA REGIONAL · VIAGEM FICTÍCIA</span>
      <span>02 · {trip.phase === 'boarding' ? 'Embarque' : trip.phase === 'aboard' ? 'A bordo' : 'Desembarque'}</span>
    </div>
    {trip.phase === 'aboard' ? <>
      <header className="rail-head">
        <small lang={from.lang}>{from.sign}</small>
        <h2 id="rail-title" lang={to.lang}>{to.sign}</h2>
        <p>{to.labelPt}</p>
      </header>
      <Cabin returning={to.lang === 'de'} />
      <div className="rail-cabin-actions" aria-label="O vagão">
        <button className="btn sm" aria-pressed={trip.detail === 'window'} disabled={!available} onClick={() => event({ type: 'look', detail: 'window' })}>Olhar pela janela</button>
        <button className="btn sm" aria-pressed={trip.detail === 'passenger'} disabled={!available} onClick={() => event({ type: 'look', detail: 'passenger' })}>Falar com passageiro</button>
      </div>
      <div className="rail-cabin-body">
        {trip.detail === 'passenger' ? <div className="grid gap-1">
          <small className="rail-kicker"><span lang={from.lang}>{from.lang === 'de' ? 'Mitreisender' : 'Voyageur'}</span> · Passageiro</small>
          <Bilingual text={scene.aBordo} />
        </div> : <div className="rail-window-caption">
          <p>{to.lang === 'fr' ? 'Os telhados de Freiburg ficam para trás. Campos e pequenos vilarejos passam pela janela.' : 'O bairro francês fica para trás. Do outro lado dos campos, as colinas familiares.'}</p>
          <small lang={to.lang}>{to.lang === 'fr' ? 'En route vers Saint-Claire' : 'Unterwegs nach Freiburg'}</small>
        </div>}
        <div className="rail-announcement" aria-live="polite">
          {trip.announced ? <>
            <small className="rail-kicker">Próxima parada · anúncio</small>
            <Bilingual text={{ ...scene.chegada,
              texto: (to.lang === 'fr' ? 'Prochain arrêt : Saint-Claire. ' : 'Nächster Halt: Freiburg. ') + scene.chegada.texto,
              glosa: (to.lang === 'fr' ? 'Próxima parada: Saint-Claire. ' : 'Próxima parada: Freiburg. ') + scene.chegada.glosa }} />
          </> : <><small className="rail-kicker">Embarque · anúncio</small><Bilingual text={scene.embarque} /></>}
        </div>
      </div>
      <footer className="rail-footer">
        {rail.seen && <button className="btn sm ghost" disabled={!available} onClick={() => event({ type: 'skip' })}>Pular viagem</button>}
        <button className="btn" disabled={!available || !trip.announced} onClick={() => event({ type: 'disembark' })}>{trip.announced ? 'Desembarcar' : 'Aguardando anúncio…'}</button>
      </footer>
    </> : <div className="rail-cover" role="status" aria-live="polite">
      <span className="rail-kicker">{trip.phase === 'boarding' ? 'Embarcando' : 'Chegando'}</span>
      <h2 id="rail-title" lang={to.lang}>{to.sign}</h2>
      <p>{to.labelPt}</p>
      <Bilingual text={trip.phase === 'boarding' ? scene.embarque : scene.chegada} />
      {error ? <><p role="alert">{error}</p><div className="flex flex-wrap gap-2 justify-center">
        <button className="btn" onClick={retryBoarding}>Tentar novamente</button>
        <button className="btn sm ghost" onClick={cancelTrip}>Voltar à plataforma</button>
      </div></> : retry ? <><p>O destino não abriu. A viagem está guardada.</p><div className="flex flex-wrap gap-2 justify-center">
        <button className="btn" onClick={retryArrival}>Tentar desembarque novamente</button>
        <button className="btn sm ghost" onClick={cancelTrip}>Voltar à plataforma</button>
      </div></> :
        <p className="rail-loading">{trip.phase === 'boarding' ? 'Confirmando partida…' : 'Carregando…'}</p>}
    </div>}
  </dialog>
}
