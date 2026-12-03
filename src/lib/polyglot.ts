// Conceitos de poliglotismo e aquisição de L3+ aplicados ao portfólio de 25 idiomas.
// Fontes e justificativa: docs/poliglotismo.md.
//  - Transferência em L3+: o aprendiz transfere da língua que percebe como mais próxima (Typological Primacy Model,
//    Rothman 2011/2015), de forma seletiva (Linguistic Proximity Model, Westergaard et al. 2017) e com vantagem quando
//    a transferência ajuda (Cumulative Enhancement Model, Flynn et al. 2004). Logo: ancorar o novo idioma no mais
//    próximo que já se domina, explorar cognatos e avisar falsos amigos e estruturas que NÃO transferem.
//  - Interferência: línguas próximas competem no léxico (BIA+, Dijkstra e van Heuven 2002; controle inibitório,
//    Green 1998) e aprender uma nova pode atrapalhar temporariamente a recuperação de outra (Mickan et al. 2021).
//  - Manutenção: o que se aprende bem decai devagar e reaprende-se rápido (Bahrick 1984; "savings"), e sessões de
//    reativação espaçadas retêm mais a longo prazo que as concentradas (Bahrick et al. 1993).
import { app } from '../state'
import { LANGS, byCode, levelIdx, type Lang, type Level } from './languages'

/** Proximidade aproximada (0 a 1) entre pares do portfólio: léxico compartilhado, gramática e escrita.
 *  Valores ordinais, para ordenar pontes e riscos, não medidas exatas. */
const RAW: Record<string, number> = {
  'pt-es': .9, 'pt-it': .75, 'es-it': .8, 'pt-fr': .6, 'es-fr': .65, 'fr-it': .7,
  'sv-no': .9, 'da-no': .9, 'da-sv': .8, 'de-nl': .7, 'en-nl': .45, 'de-en': .45, 'de-sv': .45, 'de-no': .45, 'da-de': .45, 'nl-sv': .4, 'en-sv': .35, 'en-fr': .35,
  'cs-pl': .7, 'cs-sr': .55, 'pl-sr': .5, 'ru-sr': .55, 'pl-ru': .5, 'cs-ru': .5,
  'ar-he': .45, 'ja-zh': .45, 'ja-ko': .5, 'ko-zh': .35, 'vi-zh': .35, 'fi-hu': .15, 'el-pt': .15,
}
const PAIRS: Record<string, number> = Object.fromEntries(Object.entries(RAW).map(([k, v]) => [k.split('-').sort().join('-'), v]))
const FAMILY = (l: Lang) => (l.code === 'pt' ? 'românica' : l.family)

export function prox(a: string, b: string) {
  if (a === b) return 1
  const k = [a, b].sort().join('-')
  if (PAIRS[k] != null) return PAIRS[k]
  const A = a === 'pt' ? null : byCode(a), B = b === 'pt' ? null : byCode(b)
  const fa = A ? FAMILY(A) : 'românica', fb = B ? FAMILY(B) : 'românica'
  return fa === fb ? .35 : .1
}

export interface Known { code: string; pt: string; native: string; level: Level | 'nativo'; prox: number }

/** Línguas que o Caio já sabe (português nativo + qualquer idioma A2 ou acima), da mais próxima à mais distante do alvo. */
export function known(target: string): Known[] {
  const out: Known[] = [{ code: 'pt', pt: 'Português', native: 'Português', level: 'nativo', prox: prox('pt', target) }]
  LANGS.forEach(l => {
    const g = app.global.langs[l.code]
    if (l.code !== target && g && levelIdx(g.level) >= 2) out.push({ code: l.code, pt: l.pt, native: l.native, level: g.level, prox: prox(l.code, target) })
  })
  return out.sort((a, b) => b.prox - a.prox || (a.level === 'nativo' ? -1 : 1))
}

/** Até 3 pontes úteis: as mais próximas, e sempre o português (âncora nativa). */
export function bridges(target: string) {
  const k = known(target)
  const top = k.filter(x => x.prox >= .3).slice(0, 2)
  if (!top.find(x => x.code === 'pt')) top.push(k.find(x => x.code === 'pt')!)
  if (top.length < 3) { const en = k.find(x => x.code === 'en' && !top.includes(x)); if (en) top.push(en) }
  return top.slice(0, 3)
}

/** Linha para os prompts: o que o aprendiz já sabe e como usar isso (cognatos, falsos amigos, transferência negativa). */
export function knownLine(target: string) {
  const b = bridges(target)
  return `Languages the learner already knows (closest to ${byCode(target).pt} first): ${b.map(x => `${x.pt === 'Português' ? 'Portuguese' : x.native} (${x.level})`).join(', ')}.`
}

// ---------- interferência entre idiomas em foco ----------
const weak = (c: string) => levelIdx(app.global.langs[c]?.level || 'A0') < 3
/** Pares próximos em foco ao mesmo tempo, ambos abaixo do B1: o caso de maior interferência.
 *  Se um deles já está no B1 ou acima, não é choque, é ponte (aprende-se o novo a partir do forte). */
export function clashes(codes: string[]) {
  const out: { a: string; b: string; p: number }[] = []
  for (let i = 0; i < codes.length; i++) for (let j = i + 1; j < codes.length; j++) {
    const p = prox(codes[i], codes[j]); if (p >= .45 && weak(codes[i]) && weak(codes[j])) out.push({ a: codes[i], b: codes[j], p })
  }
  return out.sort((x, y) => y.p - x.p)
}

/** Idioma conhecido mais parecido com o alvo, exceto o português: é de onde vêm as intrusões mais prováveis. */
export function riskiest(target: string) {
  const all = LANGS.filter(l => l.code !== target && levelIdx(app.global.langs[l.code]?.level || 'A0') >= 1).map(l => ({ code: l.code, p: prox(l.code, target) }))
  return all.sort((a, b) => b.p - a.p)[0]?.p >= .45 ? all[0].code : null
}

// ---------- manutenção: reativação espaçada ----------
/** Intervalo (dias) entre sessões curtas de input para um idioma em manutenção. Mais nível = memória mais estável. */
export function reactivationDays(level: Level) {
  const i = levelIdx(level)
  return i <= 1 ? 4 : i === 2 ? 7 : i === 3 ? 14 : 21
}
const active = (x: any) => x && (x.readings || x.listened || x.outputs)
export function lastInput(code: string): string | null {
  const d = app.data[code]; if (!d) return null
  const ks = Object.keys(d.days).filter(k => active(d.days[k])).sort()
  return ks.at(-1) || null
}
export function reactivationDue(code: string) {
  const lv = app.global.langs[code]?.level || 'A0', every = reactivationDays(lv), last = lastInput(code)
  const since = last ? Math.floor((Date.now() - new Date(last + 'T12:00:00').getTime()) / 864e5) : null
  return { every, last, since, due: since == null || since >= every }
}

// ---------- escada: qual idioma promover a foco ----------
/** Ganho de transferência para começar um idioma agora: proximidade com o que já se domina no B1 ou acima (inclui o português). */
export function ladder() {
  const strong = ['pt', ...LANGS.filter(l => levelIdx(app.global.langs[l.code]?.level || 'A0') >= 3).map(l => l.code)]
  const focus = LANGS.filter(l => app.global.langs[l.code]?.status === 'focus').map(l => l.code)
  return LANGS.filter(l => levelIdx(app.global.langs[l.code]?.level || 'A0') < 3 && app.global.langs[l.code]?.status !== 'focus')
    .map(l => {
      const best = strong.map(c => ({ c, p: prox(c, l.code) })).sort((a, b) => b.p - a.p)[0]
      const clash = focus.filter(weak).map(c => ({ c, p: prox(c, l.code) })).filter(x => x.p >= .6)
      // tiers mais altos pesam mais; FSI menor ajuda; choque com foco atual penaliza
      const score = best.p * 2 + (5 - l.tier) * .25 + (1 - Math.min(l.fsi, 2200) / 2200) * .5 - clash.length * 1.2
      return { l, from: best.c, p: best.p, clash: clash.map(x => x.c), score }
    })
    .sort((a, b) => b.score - a.score)
}
export const langName = (c: string) => (c === 'pt' ? 'português' : byCode(c).pt.toLowerCase())
/** N sugestões variadas: não recomenda juntos dois idiomas próximos entre si (eles se atrapalhariam em foco simultâneo). */
export function ladderPicks(n = 3) {
  const out: ReturnType<typeof ladder> = []
  for (const x of ladder()) { if (out.every(o => prox(o.l.code, x.l.code) < .6)) out.push(x); if (out.length >= n) break }
  return out
}
