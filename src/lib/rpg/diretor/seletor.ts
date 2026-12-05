import { DIRECAO, SEGREDOS, fiosAbertos } from './direcao'
import { FAMILIAS } from './registry'
import { compilar } from './compilar'
import { satisfaz, diasEntre } from './contexto'
import { aberta, contextoComEstado, ganchosPendentes, MAX_ABERTAS, MAX_OFERTAS_DIA, ofertasNoDia, retomavel, simular, totalAbertas } from './estado'
import type { Contexto, EstadoDiretor, Familia, GanchoPendente, Instancia, Slots } from './types'

/** FNV-1a + Mulberry32. A única entropia vem da semente já guardada no personagem. */
export function hash(s: string): number {
  let h = 2166136261
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return h >>> 0
}
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    let t = a = (a + 0x6D2B79F5) >>> 0
    t = Math.imul(t ^ t >>> 15, t | 1)
    t ^= t + Math.imul(t ^ t >>> 7, t | 61)
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

export function combinacoes(f: Familia): Slots[] {
  const g = f.slots, out: Slots[] = []
  for (const incidente of g.incidentes) for (const pessoa of g.pessoas)
    for (const lugar of g.lugares) for (const objeto of g.objetos) out.push({ incidente, pessoa, lugar, objeto })
  return out
}
export const chaveSlots = (s: Slots) => [s.incidente.id, s.pessoa.id, s.lugar.id, s.objeto.id].join(':')
// Não repetir pessoa/lugar em dias consecutivos espontaneamente. O próprio gancho é a exceção
// (uma promessa de reencontro), não uma nova situação aleatória. Família/tom também
// descansam um dia; a pontuação desfavorece repetições além desse intervalo.
export const COOLDOWN = DIRECAO.cooldown

interface Candidato { f: Familia; s: Slots; gancho?: GanchoPendente; peso: number; chave: string }
const de = (i: Instancia, dia: string) => diasEntre(i.momento.dia, dia)

export function elegivel(w: EstadoDiretor, f: Familia, s: Slots, c: Contexto, gancho?: GanchoPendente): boolean {
  if (f.lingua !== c.lingua || f.regiao !== c.regiao || (f.somenteGancho && !gancho)) return false
  if (f.duracao === 'sazonal' && w.instancias.some(i => i.familia === f.id && i.momento.dia.slice(0, 4) === c.dia.slice(0, 4))) return false
  if (gancho && (gancho.familia !== f.id || gancho.prontoEm > c.dia ||
    (gancho.prontoNoDiaJogado !== undefined && (c.diaJogado ?? 0) < gancho.prontoNoDiaJogado) ||
    (gancho.pessoa && s.pessoa.id !== gancho.pessoa) || (gancho.lugar && s.lugar.id !== gancho.lugar) ||
    (gancho.incidente && s.incidente.id !== gancho.incidente) || (gancho.objeto && s.objeto.id !== gancho.objeto))) return false
  if (SEGREDOS.some(x => x.familia === f.id && (c.fatos[x.chave]?.valor !== true || !(x.lugares as readonly string[]).includes(s.lugar.id)))) return false
  if (![f.requer, s.incidente.requer, s.pessoa.requer, s.lugar.requer, s.objeto.requer].every(r => satisfaz(r, c, s))) return false
  const tom = s.incidente.tom || f.tom
  return !w.instancias.some(i =>
    (aberta(i) && i.familia === f.id) ||
    (retomavel(i, c.dia) && i.familia === f.id && i.slots.pessoa.id === s.pessoa.id) ||
    (i.familia === f.id && de(i, c.dia) < Math.max(i.id === gancho?.instancia ? 1 : COOLDOWN.familia, f.cooldownDias || 1)) ||
    (i.id !== gancho?.instancia && i.slots.pessoa.id === s.pessoa.id && de(i, c.dia) < COOLDOWN.pessoa) ||
    (i.id !== gancho?.instancia && i.slots.lugar.id === s.lugar.id && de(i, c.dia) < COOLDOWN.lugar) ||
    (i.id !== gancho?.instancia && i.tom === tom && de(i, c.dia) < COOLDOWN.tom))
}

function pontuar(w: EstadoDiretor, f: Familia, s: Slots, c: Contexto, aleatorio: number, gancho?: GanchoPendente): number {
  const tom = s.incidente.tom || f.tom, mod = s.incidente.modalidade || f.modalidade, intensidade = s.incidente.intensidade || f.intensidade
  // A variação é por combinação, não um sorteio de frases. História recente pesa mais.
  const recentes = w.instancias.filter(i => de(i, c.dia) <= DIRECAO.janelaDiversidade)
  const continuacaoHoje = w.instancias.some(i => i.momento.dia === c.dia && i.ganchoDe)
  const espera = gancho ? diasEntre(gancho.prontoEm, c.dia) : 0
  let score = aleatorio * 8 + DIRECAO.natureza[f.natureza] + DIRECAO.tom[tom] + (DIRECAO.familia[f.id] || 0)
  if (gancho) score += (!continuacaoHoje || espera >= DIRECAO.esperaPreferencial ? 10_000 : 10) + Math.min(120, espera) * 4
  if (!recentes.some(i => i.natureza === f.natureza)) score += DIRECAO.pesoNaturezaAusente
  if (!w.instancias.some(i => i.familia === f.id)) score += DIRECAO.pesoFamiliaNova
  score -= recentes.filter(i => i.natureza === f.natureza).length * 1.5
  if (f.duracao === 'sazonal') score += 4
  score += fiosAbertos(w, c, f.id).length ? DIRECAO.pesoFio : 0
  if (c.paradeiros[s.pessoa.id] === s.lugar.id) score += 4
  if (c.lugar === s.lugar.id) score += 4
  if (c.preferencias?.includes(f.natureza)) score += 3
  if (c.preferencias?.includes(tom) || c.preferencias?.includes(mod)) score += 2
  for (const i of w.instancias) {
    const idade = de(i, c.dia)
    if (idade < 0 || idade > 14) continue
    const perto = 1 / (1 + idade)
    if (i.familia === f.id) score -= 8 * perto
    if (i.slots.pessoa.id === s.pessoa.id) score -= 10 * perto
    if (i.slots.lugar.id === s.lugar.id) score -= 6 * perto
    if (i.tom === tom) score -= 5 * perto
    if (i.natureza === f.natureza) score -= 3 * perto
    if (i.modalidade === mod) score -= 4 * perto
    if (i.intensidade === intensidade) score -= 2 * perto
    if (i.familia === f.id && chaveSlots(i.slots) === chaveSlots(s)) score -= 35 * perto + 6
  }
  return score
}

export function oferecer(w: EstadoDiretor, c0: Contexto, familias: readonly Familia[] = FAMILIAS): EstadoDiretor {
  if ((w.visita && c0.dia < w.visita.dia) || w.instancias.some(i => i.momento.dia > c0.dia)) return w
  let out = w
  // Ordenar por id evita que a ordem do glob/registro mude o resultado.
  const ordenadas = [...familias].sort((a, b) => a.id.localeCompare(b.id))
  while (ofertasNoDia(out, c0.dia) < MAX_OFERTAS_DIA && totalAbertas(out) < MAX_ABERTAS) {
    const c = contextoComEstado(c0, out)
    const contador = ofertasNoDia(out, c.dia)
    const seed = hash(`${out.semente}:${c.dia}:${contador}`)
    const pendentes = ganchosPendentes(out).filter(g => g.prontoEm <= c.dia)
    const candidatos: Candidato[] = []
    for (const f of ordenadas) for (const s of combinacoes(f)) for (const gancho of [undefined, ...pendentes.filter(g => g.familia === f.id)]) {
      if (!elegivel(out, f, s, c, gancho)) continue
      const chave = [f.id, chaveSlots(s), gancho?.id || 'livre'].join(':')
      // Cada candidato tem sorteio próprio: rejeitar um inválido não desloca toda a sequência.
      // Sorteio de família + variação pequena por combinação: uma família com 100 slots
      // não ganha automaticamente de uma personagem com três objetos.
      const sorte = .65 * rng(hash(seed + ':' + f.id))() + .35 * rng(hash(seed + ':' + chave))()
      const peso = pontuar(out, f, s, c, sorte, gancho)
      candidatos.push({ f, s, gancho, peso, chave })
    }
    candidatos.sort((a, b) => b.peso - a.peso || a.chave.localeCompare(b.chave))
    let nova: Instancia | null = null
    const id = `dir-${hash(out.semente).toString(36)}-${c.dia}-${contador}`
    for (const { f, s, gancho } of candidatos) {
      nova = compilar(f, s, c, id, seed, gancho)
      if (nova) break // validação falhou? próximo candidato, inclusive os procedurais de base.
    }
    if (!nova) break // cidade tranquila, orçamento/cooldown/pré-condições nunca são furados.
    out = { ...out, instancias: [...out.instancias, nova] }
  }
  return out
}

/** Uma chamada por visita/dia, idempotente no mesmo contexto. Não roda com o app fechado. */
export function sessao(w: EstadoDiretor, c: Contexto, diaJogado: number, familias: readonly Familia[] = FAMILIAS): EstadoDiretor {
  return oferecer(simular(w, c, diaJogado), { ...c, diaJogado }, familias)
}
