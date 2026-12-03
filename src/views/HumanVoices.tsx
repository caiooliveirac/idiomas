// D-77: frases do pacote que têm gravação humana publicada em /audio/<lang>/human/.
import { useMemo, useState } from 'react'
import { byCode } from '../lib/languages'
import { humanCredit, playHuman, type HumanClip } from '../data/lang/human'
import type { PackIx, RealSentence } from '../data/lang/pack'
import { useHumanMap, usePack } from './WordSheet'
import { Panel } from '../ui'

const PAGE = 6

export function voicedSentences(ix: PackIx, map: Map<number, HumanClip>): RealSentence[] {
  const out: RealSentence[] = []
  const seen = new Set<number>()
  for (const rows of ix.tx.values()) for (const r of rows) {
    if (map.has(r.id) && !seen.has(r.id)) { seen.add(r.id); out.push(r) }
  }
  return out
}

export function HumanVoices({ code }: { code: string }) {
  const ix = usePack(code)
  const map = useHumanMap(code)
  const lang = byCode(code)
  const all = useMemo(() => (ix && map ? voicedSentences(ix, map) : []), [ix, map])
  const [page, setPage] = useState(0)
  const [shown, setShown] = useState<Record<number, boolean>>({})
  const [miss, setMiss] = useState(false)
  if (!all.length) return null
  const pages = Math.ceil(all.length / PAGE)
  const list = all.slice((page % pages) * PAGE, (page % pages) * PAGE + PAGE)
  const play = async (r: RealSentence, rate = 1) => {
    const c = map!.get(r.id)
    setMiss(!(c && await playHuman(code, c, rate)))
  }
  return (
    <Panel title="Vozes humanas">
      <p className="text-sm text-muted mb-2">Gravações de falantes no Tatoeba, o arquivo original. Ouça antes de ler. A licença de cada voz fica ao lado.</p>
      <div className="flex flex-col gap-2">
        {list.map(r => {
          const c = map!.get(r.id)!
          return (
            <div key={r.id} className="border-b border-line pb-2 text-sm">
              <div className="flex flex-wrap gap-1.5">
                <button className="btn sm" onClick={() => play(r)}>▶ Ouvir</button>
                <button className="btn sm ghost" onClick={() => play(r, 0.75)}>▶ Devagar</button>
                <button className="btn sm ghost" onClick={() => setShown(s => ({ ...s, [r.id]: !s[r.id] }))}>{shown[r.id] ? 'Esconder' : 'Revelar'}</button>
              </div>
              {shown[r.id] && <div className="mt-1.5">
                <p className="m-0 font-read" style={{ fontFamily: lang.font }} lang={code} dir={lang.rtl ? 'rtl' : 'ltr'}>{r.text}</p>
                <p className="m-0 text-muted">{r.trLang === 'pt' ? 'PT' : 'EN'}: {r.tr}</p>
                <a className="text-muted underline text-xs" href={r.url} target="_blank" rel="noopener noreferrer">Tatoeba #{r.id} · texto CC BY 2.0 FR · {humanCredit(c)}</a>
              </div>}
            </div>
          )
        })}
      </div>
      {miss && <p className="text-sm text-muted mt-2">O áudio não carregou.</p>}
      <div className="flex justify-between items-center mt-2 text-sm text-muted">
        <span>{all.length} frases com voz humana</span>
        <button className="btn sm ghost" onClick={() => { setPage(page + 1); setShown({}) }}>Outras →</button>
      </div>
    </Panel>
  )
}
