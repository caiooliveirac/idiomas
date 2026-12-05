// Escolha do dia e memória de leitura, separadas da persistência e da UI.
import { WORLD_EVENTS, inWindow, iso } from '../calendar'
import type { Level } from '../../languages'
import { buscarFatos, type FatoCultural } from './index'

export interface VistosCidade {
  dia: string
  hoje: string[] // a seleção do dia não muda ao reabrir a aba
  vistos: string[] // únicos, em ordem de recência (mais recente no final)
}
export interface DiarioCultura {
  cidades: Record<string, VistosCidade>
}
export const VISTOS_CULTURA_PATH = 'rpg/cultura/vistos'
export const chaveCultura = (lingua: string, cidade: string) => `${lingua}-${cidade}`

export function limparDiario(x: unknown): DiarioCultura {
  const obj = x as DiarioCultura
  const cidades: DiarioCultura['cidades'] = {}
  if (obj?.cidades && typeof obj.cidades === 'object' && !Array.isArray(obj.cidades)) {
    for (const [chave, v] of Object.entries(obj.cidades)) {
      if (!/^[a-z]{2}-[a-z0-9-]+$/.test(chave) || !v || typeof v.dia !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v.dia)) continue
      const ids = (xs: unknown) => Array.isArray(xs) ? [...new Set(xs.filter((id): id is string => typeof id === 'string' && /^fato-[a-z]{2}-[a-z0-9-]+$/.test(id)))] : []
      cidades[chave] = { dia: v.dia, hoje: ids(v.hoje).slice(0, 2), vistos: ids(v.vistos) }
    }
  }
  return { cidades }
}

interface DiaCultura {
  lingua: string
  cidade: string
  data: Date
  lugares: readonly string[]
  nivel?: Level
}

export function fatosDoDia(q: DiaCultura, anterior?: VistosCidade): { fatos: FatoCultural[]; registro: VistosCidade } {
  const dia = iso(q.data)
  const base = { lingua: q.lingua, cidade: q.cidade, data: q.data, nivel: q.nivel, seed: dia, n: Number.MAX_SAFE_INTEGER }
  const todos = buscarFatos(base)
  if (anterior?.dia === dia && anterior.hoje.length) {
    // Mantém a seleção já exibida; filtra conteúdo removido/sensível depois de uma atualização do catálogo.
    const fatos = anterior.hoje.flatMap(id => todos.filter(f => f.id === id))
    if (fatos.length === anterior.hoje.length) return { fatos, registro: anterior }
  }

  const sazonais = new Set(WORLD_EVENTS.filter(e => !e.rotina && inWindow(e, q.data)).map(e => e.id))
  const especiais = todos.filter(f => f.calendario.some(c => sazonais.has(c) || c === dia.slice(5)))
  const perto = q.lugares.length ? buscarFatos({ ...base, lugar: q.lugares }) : []
  const vistos = anterior?.vistos || []
  const escolhidos: FatoCultural[] = []
  const escolher = (...pools: FatoCultural[][]) => {
    for (const pool of pools) {
      const candidatos = pool.filter(f => !escolhidos.some(e => e.id === f.id))
      if (!candidatos.length) continue
      // Se já leu todos os pertinentes, revisita primeiro a lembrança mais antiga.
      const f = candidatos.find(f => !vistos.includes(f.id)) ||
        candidatos.reduce((a, b) => vistos.indexOf(a.id) <= vistos.indexOf(b.id) ? a : b)
      escolhidos.push(f)
      return
    }
  }
  // Uma história do calendário, uma de um lugar ocupado. Sem festival, priorizar os lugares.
  escolher(especiais, perto, todos)
  escolher(perto, todos)
  const hoje = escolhidos.map(f => f.id)
  return { fatos: escolhidos, registro: { dia, hoje, vistos: [...vistos.filter(id => !hoje.includes(id)), ...hoje] } }
}
