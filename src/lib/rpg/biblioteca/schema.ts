// Vocabulário editorial compartilhado pelo índice, Lab e importador offline.
// Valores estáveis, sem acentos; a apresentação fica em português.
export const VOCABULARIO = {
  natureza: ['cotidiano', 'misterio', 'recorrente', 'sazonal'],
  tom: ['afeto', 'humor', 'misterio', 'descoberta', 'dilema', 'ciencia', 'cultura', 'cotidiano'],
  modalidade: ['conversa', 'audio', 'observacao', 'investigacao', 'busca', 'negociacao', 'producao'],
  duracao: ['curto', 'sessao', 'varios-capitulos', 'sazonal'],
  ritmo: ['incidente', 'contemplativo', 'investigativo', 'episodico', 'ritual', 'cooperativo'],
  payoff: ['vinculo', 'conhecimento', 'acesso', 'colecao', 'objeto', 'reputacao', 'memoria', 'oficio'],
  requisito: ['nenhum', 'lugar', 'objeto', 'calendario', 'relacao', 'memoria', 'fonte', 'oficio'],
  tipoEscolha: ['multirrota', 'dilema', 'cooperacao', 'interpretacao', 'negociacao', 'prioridade', 'criacao'],
  tags: ['cidade-hub', 'oficio', 'memoria', 'calendario', 'lugar', 'objeto', 'relacao', 'arquivo',
    'micro-historia', 'tradicao', 'lenda', 'pista', 'curiosidade', 'falha-produtiva', 'colecao',
    'consequencia', 'reencontro', 'segredo', 'multirrota', 'cotidiano', 'comunidade', 'acessibilidade',
    'viagem', 'ambiguidade', 'escuta', 'colaboracao', 'nostalgia', 'ambiente'],
  cefr: ['A0', 'A1', 'A2', 'B1', 'B2', 'B2.1', 'B2.2', 'C1', 'C2'],
  tipoFonte: ['entrevista', 'GDC', 'postmortem', 'critica', 'relato-de-jogador', 'wiki-indice',
    'estudo', 'documentacao', 'obra-publica', 'institucional', 'apresentacao'],
  acessoFonte: ['lida', 'parcial', 'indexada'],
  confianca: ['alta', 'media', 'baixa'],
} as const

type Valor<K extends keyof typeof VOCABULARIO> = typeof VOCABULARIO[K][number]
export type Natureza = Valor<'natureza'>
export type Tom = Valor<'tom'>
export type Modalidade = Valor<'modalidade'>
export type Duracao = Valor<'duracao'>

export interface Fonte {
  readonly url: string
  readonly tipo: Valor<'tipoFonte'>
  readonly acessoEm: string
  readonly acesso: Valor<'acessoFonte'>
  /** O que foi efetivamente consultado, inclusive limitações. */
  readonly nota: string
}
export interface Padrao {
  readonly id: string
  readonly nome: string
  readonly mecanismo: string
  readonly adaptacao: readonly string[]
  readonly rotas: {
    readonly alternativas: readonly string[]
    readonly recusa: string
    readonly falha: string
    readonly gancho: string
  }
  readonly referencias: readonly { obra: string; ano: number; observar: string }[]
  readonly fontes: readonly Fonte[]
  readonly evidencia: {
    readonly positiva: string
    readonly negativa: string
    readonly popularidade: string
    readonly limite: string
  }
  readonly antipadrao: string
  readonly natureza: Natureza
  readonly tom: Tom
  readonly modalidade: readonly Modalidade[]
  readonly duracao: Duracao
  readonly ritmo: Valor<'ritmo'>
  readonly payoff: readonly Valor<'payoff'>[]
  readonly requisito: readonly Valor<'requisito'>[]
  readonly tipoEscolha: readonly Valor<'tipoEscolha'>[]
  readonly tags: readonly Valor<'tags'>[]
  readonly aprendizagem: {
    readonly ato: string
    readonly cefr: readonly Valor<'cefr'>[]
    readonly ajuste: string
  }
  readonly compatCultural: { readonly cabe: string; readonly cuidado: string }
  readonly confianca: Valor<'confianca'>
  readonly direitos: { readonly inspira: string; readonly nuncaCopiar: string }
  readonly homenagem?: { readonly gesto: string; readonly transformacao: string; readonly limite: string }
}

type Registro = Record<string, unknown>
const registro = (x: unknown): x is Registro => x !== null && typeof x === 'object' && !Array.isArray(x)
const preenchido = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0
const pertence = (x: unknown, k: keyof typeof VOCABULARIO) =>
  (VOCABULARIO[k] as readonly unknown[]).includes(x)

function urlValida(s: unknown): boolean {
  if (!preenchido(s)) return false
  try {
    const url = new URL(s)
    return (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname.includes('.') &&
      !url.username && !url.password
  } catch { return false }
}
function dataValida(s: unknown): boolean {
  if (!preenchido(s) || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(s + 'T00:00:00Z')
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === s
}

/** Acumula todos os problemas; aceita dados não confiáveis vindos de JSON.
 * Não tenta verificar a veracidade das fontes pela rede: isso é curadoria humana.
 */
export function validarEntradas(dados: unknown): string[] {
  if (!Array.isArray(dados) || !dados.length) return ['Catálogo deve conter um array não vazio de padrões.']
  const erros: string[] = [], ids = new Set<string>()
  for (const [i, p] of dados.entries()) {
    if (!registro(p)) { erros.push(`Entrada ${i + 1}: objeto obrigatório.`); continue }
    const id = preenchido(p.id) ? p.id : `Entrada ${i + 1}`
    const erro = (campo: string, motivo: string) => erros.push(`${id} · ${campo}: ${motivo}`)
    const texto = (obj: Registro, k: string, campo = k) => {
      if (!preenchido(obj[k])) erro(campo, 'texto obrigatório')
    }
    const lista = (x: unknown, campo: string, min = 1, max = Infinity): x is unknown[] => {
      if (!Array.isArray(x) || x.length < min || x.length > max) {
        erro(campo, `lista com ${min}${max < Infinity ? '–' + max : '+'} elemento(s)`)
        return false
      }
      return true
    }
    const textos = (obj: Registro, k: string, campo = k, min = 1, max = Infinity) => {
      const x = obj[k]
      if (lista(x, campo, min, max) && (!x.every(preenchido) || new Set(x).size !== x.length))
        erro(campo, 'textos não vazios e distintos')
    }
    const campos = (k: string, chaves: string[]) => {
      const x = p[k]
      if (!registro(x)) { erro(k, 'objeto obrigatório'); return }
      chaves.forEach(c => texto(x, c, k + '.' + c))
    }
    const enumLista = (campo: string, x: unknown, k: keyof typeof VOCABULARIO) => {
      if (lista(x, campo) && (!x.every(v => pertence(v, k)) || new Set(x).size !== x.length))
        erro(campo, 'valores distintos do vocabulário: ' + VOCABULARIO[k].join(', '))
    }

    if (!preenchido(p.id) || !/^bib-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.id)) erro('id', 'use bib-<slug>')
    else if (ids.has(p.id)) erro('id', 'duplicado')
    else ids.add(p.id)
    for (const k of ['nome', 'mecanismo', 'antipadrao']) texto(p, k)
    textos(p, 'adaptacao', 'adaptacao', 1, 3)
    campos('rotas', ['recusa', 'falha', 'gancho'])
    if (registro(p.rotas)) textos(p.rotas, 'alternativas', 'rotas.alternativas', 2)
    for (const k of ['natureza', 'tom', 'duracao', 'ritmo', 'confianca'] as const)
      if (!pertence(p[k], k)) erro(k, 'fora do vocabulário')
    for (const k of ['modalidade', 'payoff', 'requisito', 'tipoEscolha', 'tags'] as const)
      enumLista(k, p[k], k)
    if (Array.isArray(p.requisito) && p.requisito.includes('nenhum') && p.requisito.length > 1)
      erro('requisito', 'nenhum não pode ser combinado')
    campos('aprendizagem', ['ato', 'ajuste'])
    if (registro(p.aprendizagem)) enumLista('aprendizagem.cefr', p.aprendizagem.cefr, 'cefr')
    campos('compatCultural', ['cabe', 'cuidado'])
    campos('direitos', ['inspira', 'nuncaCopiar'])
    campos('evidencia', ['positiva', 'negativa', 'popularidade', 'limite'])
    if (p.homenagem !== undefined) campos('homenagem', ['gesto', 'transformacao', 'limite'])
    if (lista(p.referencias, 'referencias')) for (const [j, r] of p.referencias.entries()) {
      if (!registro(r)) { erro('referencias.' + j, 'objeto obrigatório'); continue }
      texto(r, 'obra', `referencias.${j}.obra`)
      texto(r, 'observar', `referencias.${j}.observar`)
      if (typeof r.ano !== 'number' || !Number.isInteger(r.ano)) erro(`referencias.${j}.ano`, 'ano inteiro')
    }
    if (lista(p.fontes, 'fontes')) {
      for (const [j, f] of p.fontes.entries()) {
        const campo = 'fontes.' + j
        if (!registro(f)) { erro(campo, 'objeto obrigatório'); continue }
        if (!urlValida(f.url)) erro(campo + '.url', 'URL HTTP(S) pública obrigatória')
        if (!dataValida(f.acessoEm)) erro(campo + '.acessoEm', 'data ISO (AAAA-MM-DD) válida obrigatória')
        if (!pertence(f.tipo, 'tipoFonte')) erro(campo + '.tipo', 'fora do vocabulário')
        if (!pertence(f.acesso, 'acessoFonte')) erro(campo + '.acesso', 'fora do vocabulário')
        texto(f, 'nota', campo + '.nota')
      }
      // Uma fonte meramente indexada não basta para promover a confiança de uma entrada.
      const acessos = p.fontes.filter(registro).map(f => f.acesso)
      if (acessos.includes('indexada') && p.confianca !== 'baixa')
        erro('confianca', 'fonte indexada/inacessível exige baixa')
      else if (p.confianca === 'alta' && !acessos.includes('lida'))
        erro('confianca', 'alta exige ao menos uma fonte lida')
    }
  }
  return erros
}
