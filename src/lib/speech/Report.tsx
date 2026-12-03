// Relatório da comparação: alinhamento colorido, o que faltou, ordem e ritmo. Sem nota de "pronúncia".
import { motion } from 'motion/react'
import { band, type Report } from './compare'
import { speak } from '../claude'

const CLS: Record<string, string> = {
  ok: '',
  near: 'bg-ysoft',
  sub: 'bg-ysoft underline decoration-2 decoration-[var(--red)]',
  miss: 'bg-ysoft underline decoration-2 decoration-[var(--ok)] decoration-dotted',
  extra: 'line-through decoration-2 text-red',
}
const TIP: Record<string, string> = { near: 'quase igual', sub: 'veio outra palavra', miss: 'não apareceu', extra: 'não estava no alvo' }

export function Alignment({ r, font, rtl, code }: { r: Report; font?: string; rtl?: boolean; code: string }) {
  const sep = r.unit === 'char' ? '' : ' '
  return <p className="font-read text-[19px] leading-[2]" dir={rtl ? 'rtl' : 'ltr'} lang={code} style={{ fontFamily: font, wordBreak: 'break-word' }}>
    {r.ops.map((o, i) => <span key={i}>
      <span className={'rounded ' + (r.unit === 'char' ? '' : 'px-0.5 ') + CLS[o.op]} title={TIP[o.op] ? `${TIP[o.op]}${o.op === 'sub' || o.op === 'near' ? `: ouviu "${o.hyp}"` : ''}` : ''}>{o.op === 'extra' ? o.hyp : o.show || o.ref}</span>
      {(o.op === 'sub' || o.op === 'near') && <sub className="text-muted text-[12px] mx-0.5">{o.hyp}</sub>}{sep}
    </span>)}
  </p>
}

/** what: 'fala' (o reconhecedor ouviu você) ou 'ditado' (você escreveu o que ouviu). */
export function SpeechReport({ r, what, code, font, rtl, rate = 1 }: { r: Report; what: 'fala' | 'ditado'; code: string; font?: string; rtl?: boolean; rate?: number }) {
  const b = band(r), pct = Math.round(r.coverage * 100)
  const color = b.tone === 'ok' ? 'var(--ok)' : b.tone === 'low' ? 'var(--red)' : undefined
  const u = r.unit === 'char' ? 'caracteres' : 'palavras'
  return <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="panel !bg-bg flex flex-col gap-2" lang="pt">
    <div className="flex flex-wrap justify-between items-baseline gap-2">
      <b>{what === 'fala' ? b.label : pct >= 90 ? 'Você pegou quase tudo' : pct >= 65 ? 'Pegou a maior parte' : 'Pegou pouco'}</b>
      <span className="display num text-[32px]" style={{ color }} title={`${pct}% dos ${u} da frase ${what === 'fala' ? 'reconhecidos' : 'escritos'}`}>{pct}%</span>
    </div>
    <Alignment r={r} font={font} rtl={rtl} code={code} />
    <ul className="text-sm flex flex-col gap-1 m-0 pl-4 list-disc">
      {r.missing.length > 0 && <li>Faltou: {r.missing.slice(0, 8).map((w, i) => <button key={i} className="btn sm ghost !min-h-7 !px-2 mx-0.5" lang={code} style={{ fontFamily: font }} onClick={() => speak([{ text: w }], code, Math.min(rate, 0.85)).catch(() => {})}>▶ {w}</button>)}</li>}
      {r.sub + r.near > 0 && <li>{r.sub + r.near} {r.unit === 'char' ? 'caracteres' : 'palavras'} vieram diferentes (o que {what === 'fala' ? 'o reconhecedor ouviu' : 'você escreveu'} aparece pequeno embaixo).</li>}
      {r.extra > 0 && <li>{r.extra} a mais, riscadas.</li>}
      {r.moved.length > 0 && <li>Ordem trocada: {r.moved.join(', ')}.</li>}
      {r.pace && <li>Ritmo: {r.pace.perMin} {u}/min{r.pace.ratio ? `, ${r.pace.ratio}× a duração do modelo` : ''}{r.pace.verdict === 'lento' ? ' (mais devagar que o modelo: repita até colar no ritmo)' : r.pace.verdict === 'rápido' ? ' (mais rápido que o modelo: confira se não engoliu sílabas)' : ''}.</li>}
      {!r.missing.length && !r.sub && !r.near && !r.extra && !r.moved.length && <li>Tudo bateu.</li>}
    </ul>
    {what === 'fala' && <p className="text-xs text-muted m-0">Isto mede se o reconhecedor de voz chegou às mesmas palavras, não a qualidade da sua pronúncia: ele adivinha pelo contexto e às vezes erra vozes corretas. Use junto com a sua escuta da gravação e a autoavaliação.</p>}
  </motion.div>
}

export const SELF = ['Travei', 'Quase', 'Saiu natural'] as const
export function SelfRate({ value, onPick, label = 'Como soou para você (ritmo e entonação)?' }: { value?: number; onPick: (k: number) => void; label?: string }) {
  return <div className="flex flex-wrap items-center gap-2 text-sm" lang="pt">
    <span className="text-muted">{label}</span>
    {SELF.map((t, k) => <button key={t} aria-pressed={value === k} className={'btn sm ' + (value === k ? '' : 'ghost')} onClick={() => onPick(k)}>{t}</button>)}
  </div>
}
