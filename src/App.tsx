import type React from 'react'
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { caps, onCaps, mountSoundButton, setAudioNotifier, audio } from './lib/claude'
import { app, toast, useApp, go, setLang, queueFor, focusLangs, maintainLangs, day, saveDay, L } from './state'
import { byCode } from './lib/languages'
import Today from './views/Today'
import Read from './views/Read'
import Listen from './views/Listen'
import Train from './views/Train'
import Cards from './views/Cards'
import Produce from './views/Produce'
import Progress from './views/Progress'
import Atlas from './views/Atlas'
import Bridges from './views/Bridges'
import { SheetHost } from './views/WordSheet'

const TABS: [string, string][] = [['hoje', 'Hoje'], ['ler', 'Ler'], ['ouvir', 'Ouvir'], ['treinar', 'Treinar'], ['cards', 'Cards'], ['produzir', 'Falar e escrever'], ['pontes', 'Pontes'], ['progresso', 'Progresso'], ['idiomas', 'Idiomas']]
const VIEWS: Record<string, () => React.ReactElement> = { hoje: Today, ler: Read, ouvir: Listen, treinar: Train, cards: Cards, produzir: Produce, pontes: Bridges, progresso: Progress, idiomas: Atlas }

// tempo ativo por habilidade (só conta com a aba visível e interação nos últimos 2 min)
let lastInput = Date.now()
if (typeof window !== 'undefined') {
  ;['pointerdown', 'keydown', 'scroll'].forEach(t => addEventListener(t, () => { lastInput = Date.now() }, { passive: true }))
  setInterval(() => {
    if (!app.ready || document.visibilityState !== 'visible' || Date.now() - lastInput > 120000 || !L()) return
    const d = day(); d.sec[app.view] = (d.sec[app.view] || 0) + 15; saveDay()
  }, 15000)
}

function LangSwitch() {
  const [open, setOpen] = useState(false)
  const cur = byCode(app.global.current), lvl = app.global.langs[cur.code]?.level
  const list = [...focusLangs(), ...maintainLangs()]
  if (!list.find(l => l.code === cur.code)) list.unshift(cur)
  return (
    <div className="relative">
      <button className="btn ghost sm" onClick={() => setOpen(o => !o)} aria-expanded={open}>
        <span style={{ fontFamily: cur.font }}>{cur.native}</span><span className="tag">{lvl}</span><span aria-hidden>▾</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: .14 }}
            className="absolute z-50 mt-2 w-64 rounded-xl border border-line bg-bg p-2 shadow-xl" onMouseLeave={() => setOpen(false)}>
            {list.map(l => (
              <button key={l.code} className="w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left hover:bg-panel"
                onClick={() => { setLang(l.code); setOpen(false) }}>
                <span><b style={{ fontFamily: l.font }}>{l.native}</b> <span className="text-muted text-sm">{l.pt}</span></span>
                <span className="flex items-center gap-1">{queueFor(l.code).length > 0 && <span className="tag" style={{ background: 'var(--red)', color: '#fff' }}>{queueFor(l.code).length}</span>}<span className="tag">{app.global.langs[l.code].level}</span></span>
              </button>
            ))}
            <button className="w-full rounded-lg px-3 py-2 text-left text-sm font-bold hover:bg-panel" onClick={() => { go('idiomas'); setOpen(false) }}>Todos os 25 idiomas →</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function App() {
  useApp()
  useEffect(() => {
    const h = location.hash.slice(1); if (VIEWS[h]) app.view = h
    setAudioNotifier(toast)
  }, [])
  const slot = useRef<HTMLSpanElement>(null)
  useEffect(() => { let done = false; const f = () => { if (!done && caps.tts && slot.current) { done = true; const el = slot.current; mountSoundButton(el).then(() => { if (!audio.soundDrawn) el.style.display = 'none' }) } }; f(); return onCaps(f) }, [])
  const V = VIEWS[app.view] || Today
  const cur = byCode(app.global.current)
  const due = L() ? queueFor().length : 0
  return (
    <>
      <header className="sticky z-40 bg-bg border-b border-line" style={{ top: 'env(safe-area-inset-top,0px)' }}>
        <div className="gut"><div className="wrap flex flex-wrap items-center gap-x-5 gap-y-1 py-2 min-h-[58px]">
          <div className="display text-[20px] flex items-center gap-2"><i className="inline-block w-[18px] h-[22px] bg-y border-2 border-ink" />Idiomas</div>
          <LangSwitch />
          <span ref={slot} className="inline-block w-10 h-10 flex-none" aria-hidden />
          <nav className="scroll-x flex gap-1 ml-auto max-[820px]:ml-0 max-[820px]:w-full" aria-label="Seções">
            {TABS.map(([k, n]) => (
              <button key={k} className={'tab flex-none rounded-md px-3 min-h-10 font-bold whitespace-nowrap ' + (app.view === k ? 'bg-y text-yk' : 'text-muted hover:text-ink')}
                aria-current={app.view === k} onClick={() => go(k)}>
                {n}{k === 'cards' && due > 0 && <span className="ml-1 inline-block min-w-5 rounded-full bg-red px-1.5 text-center text-xs leading-5 text-white">{due}</span>}
              </button>
            ))}
          </nav>
        </div></div>
      </header>
      <main lang={cur.code} className="pb-24">
        {!app.ready || !L() ? <div className="gut"><div className="wrap py-16 text-muted">Carregando seus idiomas…</div></div> : (
          <AnimatePresence mode="wait">
            <motion.div key={app.view + app.global.current} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .18 }}>
              <V />
            </motion.div>
          </AnimatePresence>
        )}
        <SheetHost />
      </main>
      <div className="fixed left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2" style={{ bottom: 'calc(20px + env(safe-area-inset-bottom,0px))' }}>
        <AnimatePresence>{app.toasts.map(t => (
          <motion.div key={t.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-lg bg-ink px-4 py-2.5 text-sm text-bg max-w-[min(92vw,520px)]">{t.msg}</motion.div>
        ))}</AnimatePresence>
      </div>
    </>
  )
}
