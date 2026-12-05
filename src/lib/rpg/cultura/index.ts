// Fatos culturais curados e recuperáveis. Puro: não consulta a rede, não grava dados e não gera XP.
// IDs são permanentes: origem.fatos do Diretor e o almanaque podem apontar diretamente para eles.
import freiburg from '../../../data/rpg/cultura/de-freiburg.json'
import { WORLD_EVENTS, eventById, inWindow, iso } from '../calendar'
import { LUGARES } from '../routines'
import { anoDe, dataValida, validarLote, type ClasseCultura, type ClasseFato, type FatoCultural } from './schema'
import type { Level } from '../../languages'

export type { ClasseCultura, ClasseFato, Certeza, FatoCultural, FonteFato, LugarFato, PeriodoFato, AcervoFato } from './schema'

const CATALOGOS: Record<string, readonly FatoCultural[]> = {
  'de-freiburg': freiburg as FatoCultural[],
}
const ALIASES: Record<string, string> = { 'de-altstadt': 'freiburg' }

export function rotulo(classe: ClasseCultura): string {
  const nomes: Record<ClasseCultura, string> = {
    documentado: 'Fato documentado', tradicao: 'Tradição', lenda: 'Lenda', hipotese: 'Hipótese', ficcao: 'Ficção do jogo',
  }
  return nomes[classe]
}

const normalizar = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase()
const chave = (lingua: string, cidade: string) => `${lingua}-${ALIASES[cidade] || cidade}`
const porCatalogo = (lingua: string, cidade: string): readonly FatoCultural[] => CATALOGOS[chave(lingua, cidade)] || []

export function fatoPorId(id: string, lingua?: string, cidade?: string): FatoCultural | undefined {
  const candidatos = lingua && cidade ? porCatalogo(lingua, cidade) : Object.values(CATALOGOS).flat()
  return candidatos.find(f => f.id === id)
}

export interface BuscaFatos {
  lingua: string
  cidade: string
  /** ID de LUGARES ou nome real; listas correspondem a qualquer um dos lugares. */
  lugar?: string | readonly string[]
  /** Data local da cidade (Date ou AAAA-MM-DD). Sem data, a busca é de pesquisa, inclusive fora dos festivais. */
  data?: Date | string
  tema?: string | readonly string[]
  classe?: ClasseFato | readonly ClasseFato[]
  excluir?: Iterable<string>
  anoDaCena?: number
  nivel?: Level
  /** Só para cenas explicitamente voltadas à memória, nunca para mistérios leves. */
  incluirSensiveis?: boolean
  n: number
  seed: string | number
}

const comoLista = (s?: string | readonly string[]) => (typeof s === 'string' ? [s] : s || []).map(normalizar)
function dataLocal(v?: Date | string): Date | undefined {
  if (v instanceof Date) return Number.isFinite(v.getTime()) ? v : undefined
  if (!dataValida(v)) return undefined
  const [ano, mes, dia] = v.split('-').map(Number)
  const d = new Date(0)
  d.setFullYear(ano, mes - 1, dia)
  d.setHours(12, 0, 0, 0)
  return d
}

// Eventos sazonais (incl. Fasnet móvel) são janelas, não um mês aproximado.
// Datas MM-DD são aniversários: aumentam a pertinência, mas não apagam a história no resto do ano.
function calendario(f: FatoCultural, data: Date): { valido: boolean; peso: number } {
  const mmdd = iso(data).slice(5)
  let peso = 0
  const janelas = f.calendario.map(eventById).filter(e => e && !e.rotina)
  if (janelas.length && !janelas.some(e => inWindow(e, data))) return { valido: false, peso: 0 }
  for (const c of f.calendario) {
    if (c === mmdd) peso = Math.max(peso, 3)
    const ev = eventById(c)
    if (ev && inWindow(ev, data)) peso = Math.max(peso, ev.rotina ? 1 : 3)
  }
  // Um enunciado sobre horário atual de feira fica indisponível num dia de fechamento.
  if (f.calendario.length && f.calendario.every(c => eventById(c)?.rotina) && peso === 0) return { valido: false, peso }
  return { valido: true, peso }
}

// Hash da semente + id com mistura final: independe da ordem do catálogo e não usa Math.random.
function sorte(s: string): number {
  let h = 2166136261
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  return (h ^ h >>> 16) >>> 0
}

export function buscarFatos(q: BuscaFatos): FatoCultural[] {
  const data = dataLocal(q.data)
  if (q.data !== undefined && !data) return []
  if (q.anoDaCena !== undefined && (!Number.isInteger(q.anoDaCena) || q.anoDaCena < 1)) return []
  const lugares = comoLista(q.lugar), temas = comoLista(q.tema)
  const classes = comoLista(q.classe)
  const excluir = new Set(q.excluir || [])
  const iniciante = q.nivel && ['A0', 'A1', 'A2'].includes(q.nivel)
  const candidatos: { f: FatoCultural; peso: number; sorteio: number }[] = []
  for (const f of porCatalogo(q.lingua, q.cidade)) {
    if (excluir.has(f.id) || (f.sensivel && !q.incluirSensiveis)) continue
    // Conservador: uma frase que abrange um intervalo só pode aparecer após seu limite superior.
    if (q.anoDaCena !== undefined && Math.max(anoDe(f.periodo.ate), f.conhecidoDesde || 0) > q.anoDaCena) continue
    if (q.anoDaCena !== undefined && data?.getFullYear() === q.anoDaCena &&
      typeof f.periodo.ate === 'string' && f.periodo.ate > iso(data)) continue
    if (lugares.length && !f.lugares.some(l => [l.id, l.nome, LUGARES[l.id]?.de, LUGARES[l.id]?.nome].some(x => x && lugares.includes(normalizar(x))))) continue
    if (temas.length && !f.temas.some(t => temas.includes(normalizar(t)))) continue
    if (classes.length && !classes.includes(f.classe)) continue
    if (iniciante && f.nivel === 'B1') continue
    const cal = data ? calendario(f, data) : { valido: true, peso: 0 }
    if (!cal.valido) continue
    candidatos.push({ f, peso: cal.peso, sorteio: sorte(`${q.seed}:${f.id}`) })
  }
  return candidatos.sort((a, b) => b.peso - a.peso || a.sorteio - b.sorteio || a.f.id.localeCompare(b.f.id))
    .slice(0, Number.isFinite(q.n) ? Math.max(0, Math.floor(q.n)) : 0).map(x => x.f)
}

/** Retorna lista de erros (vazia = catálogo íntegro). O teste do check chama esta função. */
export function validarFatos(dados: unknown = Object.values(CATALOGOS).flat()): string[] {
  return validarLote(dados, new Set(Object.keys(LUGARES)), new Set(WORLD_EVENTS.map(e => e.id)))
}
