// Elenco único de moradores por idioma/região (RPG-03, RPG-29).
// Compõe por import os 11 âncoras de routines.ts/stories.ts, os 6 residentes de residentes.ts
// e os moradores autorais de src/data/rpg/npcs/de-freiburg.ts (total: 24 em Freiburg).
// Idiomas sem elenco devolvem lista vazia sem quebrar (os 25 idiomas continuam isolados).
import { RESIDENTES } from '../residentes'
import { ROTINAS } from '../routines'
import { VISITANTES_MUNDO, WORLD_NPCS } from '../stories'
import {
  ANCORAS_FREIBURG,
  FREIBURG_LANG,
  FREIBURG_REGIAO,
  NOVOS_FREIBURG,
  RESIDENTES_FREIBURG,
} from '../../../data/rpg/npcs/de-freiburg'
import type { Morador, RelacaoResolvida } from './types'

function montarFreiburg(): readonly Morador[] {
  const rotinaPorId = new Map(ROTINAS.map(r => [r.npc, r]))
  const residentePorId = new Map(RESIDENTES.map(r => [r.id, r]))

  const ancoras: Morador[] = []
  for (const comp of ANCORAS_FREIBURG) {
    const rotina = rotinaPorId.get(comp.id)
    const base = WORLD_NPCS[comp.id]
    if (!rotina || !base) continue
    const visitanteEvento = VISITANTES_MUNDO[comp.id]
    ancoras.push({
      id: comp.id,
      nome: base.nome,
      categoria: visitanteEvento ? 'visitante' : 'ancora',
      lingua: base.lingua || FREIBURG_LANG,
      regiao: FREIBURG_REGIAO,
      profissao: base.papel,
      tratamento: comp.tratamento,
      rotina,
      personalidade: comp.personalidade,
      objetivos: comp.objetivos,
      relacoes: comp.relacoes,
      falas: comp.falas,
      preferencias: comp.preferencias,
      ...(visitanteEvento ? { visitanteEvento } : {}),
    })
  }

  const residentes: Morador[] = []
  for (const comp of RESIDENTES_FREIBURG) {
    const res = residentePorId.get(comp.id)
    if (!res) continue
    residentes.push({
      id: res.id,
      nome: res.nome,
      categoria: 'residente',
      lingua: FREIBURG_LANG,
      regiao: FREIBURG_REGIAO,
      profissao: res.papel,
      tratamento: comp.tratamento,
      rotina: res.rotina,
      personalidade: comp.personalidade,
      objetivos: comp.objetivos,
      relacoes: comp.relacoes,
      falas: [...res.falas.map(f => comp.falasPorEvento?.[f.evento || ''] ?? f), ...(comp.falasExtras || [])],
      preferencias: comp.preferencias,
    })
  }

  return [...ancoras, ...residentes, ...NOVOS_FREIBURG]
}

const ELENCO_DE: readonly Morador[] = montarFreiburg()

const ELENCOS_POR_IDIOMA: Readonly<Record<string, readonly Morador[]>> = {
  [FREIBURG_LANG]: ELENCO_DE,
}

const ALIAS_REGIAO: Readonly<Record<string, string>> = {
  'de-freiburg': FREIBURG_REGIAO,
}

const normalizarRegiao = (regiao: string) => ALIAS_REGIAO[regiao] || regiao

/** Lista de códigos de idioma que já possuem elenco cadastrado. */
export function idiomasComElenco(): string[] {
  return Object.keys(ELENCOS_POR_IDIOMA)
}

/**
 * Devolve todos os moradores de um idioma (e opcionalmente filtrados por região).
 * Para idiomas ou regiões ainda sem elenco, devolve lista vazia sem lançar erro.
 */
export function elenco(lang: string, regiao?: string): readonly Morador[] {
  const lista = Object.hasOwn(ELENCOS_POR_IDIOMA, lang) ? ELENCOS_POR_IDIOMA[lang] : undefined
  if (!lista) return []
  if (!regiao) return lista
  const alvo = normalizarRegiao(regiao)
  return lista.filter(m => m.regiao === alvo)
}

/** Busca um morador pelo id estável (opcionalmente restrito a um idioma). */
export function moradorPorId(id: string, lang?: string): Morador | undefined {
  if (lang) return elenco(lang).find(m => m.id === id)
  for (const lista of Object.values(ELENCOS_POR_IDIOMA)) {
    const found = lista.find(m => m.id === id)
    if (found) return found
  }
  return undefined
}

/** Devolve as relações de um morador já ligadas à ficha completa de cada conhecido. */
export function relacoesDe(id: string, lang?: string): RelacaoResolvida[] {
  const m = moradorPorId(id, lang)
  if (!m) return []
  const out: RelacaoResolvida[] = []
  for (const r of m.relacoes) {
    const alvo = moradorPorId(r.com, lang ?? m.lingua)
    if (alvo) out.push({ ...r, alvo })
  }
  return out
}
