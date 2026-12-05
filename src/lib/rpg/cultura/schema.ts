// Contrato de curadoria compartilhado pelo jogo e pelo script de incorporação.
// "documentado" classifica o enunciado, não a reputação de quem conta a história.
export const CLASSES_FATO = ['documentado', 'tradicao', 'lenda', 'hipotese'] as const
export type ClasseFato = typeof CLASSES_FATO[number]
export type ClasseCultura = ClasseFato | 'ficcao'
export type Certeza = 'alta' | 'media' | 'baixa'
export type LimitePeriodo = number | string // ano ou AAAA-MM-DD
export type Precisao = 'ano' | 'data' | 'intervalo' | 'aproximado' | 'atual'

export interface PeriodoFato {
  de: LimitePeriodo
  ate: LimitePeriodo
  precisao: Precisao
}
export interface LugarFato {
  /** ID em LUGARES, quando há representação no jogo. Não inventar IDs para lugares reais fora do mapa. */
  id?: string
  nome: string
}
export interface FonteFato {
  url: string
  instituicao: string
  acesso: string // AAAA-MM-DD; nas herdadas, data do registro da pesquisa anterior (ver nota)
  trecho: string // paráfrase original da evidência que sustenta este enunciado
  tipo: 'institucional' | 'referencia'
  verificacao: 'consultada' | 'herdada' | 'indisponivel'
  nota?: string
}
export interface AcervoFato {
  instituicao: string
  url: string // registro de um objeto, não a busca genérica de um catálogo
  licenca: string // exatamente o estatuto de direitos exposto no registro
  credito: string
  acesso: string
}
export interface FatoCultural {
  id: string
  classe: ClasseFato // ficção do jogo é um rótulo de narrativa, não faz parte deste catálogo de evidências
  texto: string
  de: string
  pt: string
  nivel: 'A2' | 'B1'
  periodo: PeriodoFato
  /** Se a conclusão depende de pesquisa posterior ao período, limitar também pelo ano da atestação. */
  conhecidoDesde?: number
  lugares: LugarFato[]
  pessoas: string[]
  temas: string[]
  /** IDs de WORLD_EVENTS ou MM-DD. Sem calendário, é pertinente o ano todo. */
  calendario: string[]
  certeza: Certeza
  fontes: FonteFato[]
  contexto: string
  usoNarrativo: string
  /** Memória e reflexão, nunca matéria-prima para uma aventura casual. Opt-in na busca. */
  sensivel?: boolean
  acervo?: AcervoFato
}

export const anoDe = (v: LimitePeriodo): number => typeof v === 'number' ? v : Number(v.slice(0, 4))

const preenchido = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0
const objeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const listaTextos = (v: unknown): v is string[] => Array.isArray(v) && v.every(preenchido)
const urlValida = (v: unknown): boolean => {
  if (!preenchido(v)) return false
  try { const u = new URL(v); return u.protocol === 'https:' && !!u.hostname && !u.username && !u.password } catch { return false }
}
const anoValido = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 9999
export const dataValida = (v: unknown): v is string => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number(v.slice(0, 4)) < 1) return false
  const d = new Date(v + 'T00:00:00Z')
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v
}
const limiteValido = (v: unknown): v is LimitePeriodo => anoValido(v) || dataValida(v)
const ordem = (v: LimitePeriodo, fim: boolean) => typeof v === 'number' ? String(v).padStart(4, '0') + (fim ? '-12-31' : '-01-01') : v

/** Validação estrutural offline. A veracidade do trecho, tradução e procedência exige curadoria humana.
 * IDs de mapa e calendário vêm das tabelas reais (não de uma lista copiada no JSON). */
export function validarLote(dados: unknown, lugares: ReadonlySet<string>, eventos: ReadonlySet<string>): string[] {
  if (!Array.isArray(dados) || dados.length === 0) return ['Catálogo vazio ou inválido.']
  const erros: string[] = []
  const ids = new Set<string>()
  dados.forEach((x, i) => {
    const erro = (msg: string) => erros.push(`${preenchido(x?.id) ? x.id : 'Entrada ' + (i + 1)}: ${msg}`)
    if (!objeto(x)) { erro('entrada inválida'); return }
    if (typeof x.id !== 'string' || !/^fato-[a-z]{2}-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x.id)) erro('id inválido')
    else { if (ids.has(x.id)) erro('id duplicado'); ids.add(x.id) }
    if (!CLASSES_FATO.includes(x.classe as ClasseFato)) erro('classe ausente ou inválida')
    for (const campo of ['texto', 'de', 'pt', 'contexto', 'usoNarrativo']) if (!preenchido(x[campo])) erro(`${campo} ausente`)
    if (!['A2', 'B1'].includes(String(x.nivel))) erro('nível CEFR inválido')
    if (!['alta', 'media', 'baixa'].includes(String(x.certeza))) erro('certeza inválida')
    if (x.sensivel !== undefined && typeof x.sensivel !== 'boolean') erro('sensivel deve ser booleano')
    if (x.conhecidoDesde !== undefined && !anoValido(x.conhecidoDesde)) erro('conhecidoDesde inválido')

    const p = x.periodo
    if (!objeto(p) || !limiteValido(p.de) || !limiteValido(p.ate) || !['ano', 'data', 'intervalo', 'aproximado', 'atual'].includes(String(p.precisao))) erro('período inválido')
    else {
      if (ordem(p.de, false) > ordem(p.ate, true)) erro('período invertido')
      if (p.precisao === 'data' && (!dataValida(p.de) || p.de !== p.ate)) erro('precisão data exige um dia exato')
      if (['ano', 'atual'].includes(String(p.precisao)) && (!anoValido(p.de) || p.de !== p.ate)) erro('precisão ano/atual exige um único ano')
    }

    if (!Array.isArray(x.lugares) || x.lugares.length === 0) erro('sem lugares')
    else for (const l of x.lugares) {
      if (!objeto(l) || !preenchido(l.nome)) erro('lugar sem nome real')
      else if (l.id !== undefined && (!preenchido(l.id) || !lugares.has(l.id))) erro(`lugar inexistente: ${String(l.id)}`)
    }
    if (!listaTextos(x.pessoas)) erro('pessoas inválidas (use [] quando não houver)')
    if (!listaTextos(x.temas) || x.temas.length === 0) erro('sem temas')
    if (!listaTextos(x.calendario)) erro('calendário inválido')
    else for (const c of x.calendario) if (!eventos.has(c) && !dataValida('2000-' + c)) erro(`calendário inexistente: ${c}`)

    if (!Array.isArray(x.fontes) || x.fontes.length === 0) erro('sem fonte')
    else {
      let institucional = false
      for (const f of x.fontes) {
        if (!objeto(f) || !urlValida(f.url) || !preenchido(f.instituicao) || !preenchido(f.trecho) || !dataValida(f.acesso) ||
          !['institucional', 'referencia'].includes(String(f.tipo)) || !['consultada', 'herdada', 'indisponivel'].includes(String(f.verificacao))) {
          erro('fonte incompleta ou URL inválida'); continue
        }
        if (f.verificacao !== 'consultada' && !preenchido(f.nota)) erro('fonte herdada/indisponível requer nota')
        if (f.verificacao === 'indisponivel' && x.certeza !== 'baixa') erro('fonte indisponível requer certeza baixa')
        if (f.tipo === 'institucional' && f.verificacao !== 'indisponivel') institucional = true
      }
      if (x.classe === 'documentado' && !institucional) erro('documentado exige fonte institucional consultada ou herdada')
    }
    if (x.acervo !== undefined) {
      const a = x.acervo
      if (!objeto(a) || !urlValida(a.url) || !preenchido(a.instituicao) || !preenchido(a.licenca) || !preenchido(a.credito) || !dataValida(a.acesso)) erro('acervo sem direitos/procedência completos')
    }
  })
  return erros
}
