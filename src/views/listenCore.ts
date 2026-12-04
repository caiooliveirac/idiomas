// Tocar um episódio e dar a nota de compreensão, igual para a aba Ouvir e para o Rádio do mundo 3D (W23).
import { day, saveDay, saveListen, bump, type Episode } from '../state'
import { speak } from '../lib/claude'
import { logEvent, pctResult } from '../lib/events'
import { today } from '../lib/text'

/** Toca o episódio a partir da fala `from` (ou só ela) e registra a escuta no dia e no log (W01). */
export async function playEpisode(code: string, ep: Episode, o: { from?: number; only?: boolean; rate: number; onLine: (i: number) => void; where?: string }) {
  const from = o.from || 0, t0 = Date.now()
  const ls = ep.lines.map((l, i) => ({ text: l.t, voice: l.s === 'A' ? 'buttery' : 'glassy', id: 'l' + i })).slice(from, o.only ? from + 1 : undefined)
  o.onLine(from)
  await speak(ls, code, o.rate, id => o.onLine(+String(id).slice(1)))
  o.onLine(-1)
  const dd = day(code); dd.listened++; dd.listenSec += Math.round((Date.now() - t0) / 1000); saveDay(code); bump()
  logEvent({ kind: 'listen', modality: 'listen', result: 'done', item: ep.id, n: Math.round((Date.now() - t0) / 1000), src: 'ouvir', meta: { from, only: !!o.only, ...(o.where ? { where: o.where } : {}) } }, code)
}

/** Quantas perguntas o aluno acertou só ouvindo: evidência de compreensão (XP vem do log, não daqui). */
export function scoreEpisode(code: string, ep: Episode, n: number, minutes: number, where?: string) {
  const q = Math.max(1, ep.questions.length)
  logEvent({ kind: 'listen', modality: 'listen', result: pctResult(n / q), item: ep.id, src: 'ouvir', meta: { score: Math.round(n / q * 100) / 100, comprehension: true, ...(where ? { where } : {}) } }, code)
  saveListen({ id: 'g' + Date.now(), date: today(), title: ep.title, kind: 'gerado', minutes, score: n / q }, code)
  bump()
}
