// Interior pintado da Bäckerei Hug (Protótipo B · HD-2D).
// Abre ao entrar pela porta da padaria na praça, preserva histórico de visitas
// no localStorage (sobrevive ao reload) e devolve o jogador exatamente à frente da porta.
import { useEffect, useState } from 'react'
import { speak } from '../../../../lib/claude'
import type { BakeryDoorHook } from '../../render'

const STORAGE_KEY = 'idiomas:baeckerei-hug:visitas'

function readVisits(): number {
  try {
    const raw = Number(localStorage.getItem(STORAGE_KEY) || '0')
    return Number.isFinite(raw) && raw >= 0 ? raw : 0
  } catch {
    return 0
  }
}

function saveVisits(n: number) {
  try {
    localStorage.setItem(STORAGE_KEY, String(n))
  } catch {
    /* armazenamento bloqueado */
  }
}

export function BakeryInteriorOverlay({
  door,
  studyCode,
  onExit,
}: {
  door: BakeryDoorHook
  studyCode: string
  onExit: () => void
}) {
  const [visits, setVisits] = useState(() => readVisits())
  const [ordered, setOrdered] = useState(false)

  useEffect(() => {
    const next = readVisits() + 1
    saveVisits(next)
    setVisits(next)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onExit()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onExit])

  const lineDe = ordered
    ? 'Bitte schön! Eine frische Laugenbrezel direkt aus dem Ofen. Bis morgen auf dem Münsterplatz!'
    : visits > 1
      ? 'Schön, dass Sie wieder da sind! Die Brezeln und das Bauernbrot sind heute besonders knusprig.'
      : 'Willkommen in der Bäckerei Hug! Seit 1911 backen wir hier am Münsterplatz. Eine warme Brezel?'

  const linePt = ordered
    ? 'Aqui está! Um brezel fresquinho direto do forno. Até amanhã na Münsterplatz!'
    : visits > 1
      ? `Que bom ver você de volta! (Visita nº ${visits} salva.) Os brezels e o pão rústico estão bem crocantes hoje.`
      : 'Bem-vindo à Bäckerei Hug! Desde 1911 assamos aqui na Münsterplatz. Aceita um brezel quentinho?'

  return (
    <div
      className="absolute inset-0 z-20 flex flex-col justify-between bg-[#1b1412]/95 text-[#fff5e1] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Interior da Bäckerei Hug"
    >
      <div className="relative flex-1 min-h-[240px] flex items-end overflow-hidden">
        <img
          src={door.interiorImageUrl}
          alt="Interior pintado da Bäckerei Hug com forno de tijolos a lenha, pães e janela para a praça"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: 'linear-gradient(180deg, rgba(22,15,13,0.45) 0%, rgba(22,15,13,0.08) 45%, rgba(22,15,13,0.88) 100%)' }}
        />

        <div className="relative z-10 w-full flex items-center justify-between px-3 py-2 bg-[#1c1311]/75 border-b border-[#e8c682]/30 self-start">
          <div>
            <strong className="text-sm sm:text-base text-[#ffecc2]" lang="de">Bäckerei Hug · seit 1911</strong>
            <span className="ml-2 text-xs text-[#e7d4b3]">Interior · Visita nº {visits}</span>
          </div>
          <button
            type="button"
            className="btn sm"
            onClick={onExit}
            aria-label="Sair da Bäckerei Hug para a praça"
          >
            Sair para a praça
          </button>
        </div>

        {/* Retrato em sprite da Frau Hug (quadro frontal da folha de sprites) + diálogo */}
        <div className="relative z-10 w-full p-3 sm:p-4 flex flex-col sm:flex-row items-start sm:items-end gap-3">
          <div
            aria-hidden="true"
            className="shrink-0 w-20 h-20 sm:w-24 sm:h-24 rounded-xl border-2 border-[#e5c17d]/70 bg-[#2b1e1a]/85 shadow-lg overflow-hidden"
            style={{
              backgroundImage: `url(${door.frauHugSpriteUrl})`,
              backgroundSize: '800% 800%',
              backgroundPosition: '0% 0%',
              imageRendering: 'auto',
            }}
          />
          <div className="flex-1 rounded-xl border border-[#e5c17d]/45 bg-[#201613]/92 p-3 shadow-lg">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-sm text-[#ffdca0]" lang="de">Frau Hug</strong>
              {studyCode === 'de' && (
                <button
                  type="button"
                  className="btn sm ghost"
                  aria-label="Ouvir fala da Frau Hug"
                  onClick={() => { void speak([{ text: lineDe, language: 'de' }], studyCode).catch(() => {}) }}
                >
                  🔊 Ouvir
                </button>
              )}
            </div>
            <p className="mt-1 text-sm leading-snug text-[#fff6e4]" lang="de">{lineDe}</p>
            <p className="mt-1 text-xs text-[#d9c4a2]">{linePt}</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {!ordered && (
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => setOrdered(true)}
                >
                  Pedir uma Brezel („Eine Brezel, bitte!“)
                </button>
              )}
              <button
                type="button"
                className="btn sm ghost"
                onClick={onExit}
              >
                Voltar à Münsterplatz
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
