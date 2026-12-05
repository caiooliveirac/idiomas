// Narrador é uma camada de apresentação, não um autor de regras ou de história factual.
// A IA monta molduras textuais em torno das falas e das consequências autorais.
// Gate fechado: gramática de molduras não assertivas + texto autoral literal.
// Assim uma alegação sem ano, uma promessa de prêmio ou uma mudança sutil de pista
// também não passam, mesmo que estruturalmente tenham o JSON certo.
import { promptNarradorDiretor } from '../../prompts'
import { padraoPorId } from '../biblioteca'
import { fatoPorId, rotulo } from '../cultura'
import type { PilotLine } from '../pilotLines'
import type { PilotLevel } from '../pilot'
import { LEVELS, type Level } from '../../languages'
import type { Consequencia, Instancia } from './types'
import { falaDeFonte } from './pedagogia'

type Par = { fala: string; glosa: string }
const par = (fala: string, glosa: string): Par => ({ fala, glosa })
const FAIXAS = ['A0', 'B1'] as const
const MAX_FALA: Record<PilotLevel, number> = { A0: 360, B1: 680 }
const MAX_PT = 900
const MAX_MOLDURA = 180

export interface Narrativa {
  v: 1
  lingua: string
  abertura: string
  falas: ({ id: string } & Record<PilotLevel, Par>)[]
  desfechos: { id: string; texto: string }[]
  gancho: string | null
  fatos: string[]
}

/** Nomes distintivos, não palavras comuns (ex.: "Stardew", mas não "valley").
 * Revisão editorial continua necessária para reconhecer homenagens não literais. */
export const NOMES_BLOQUEADOS = [
  'Ragnarok Online', 'Prontera', 'Morroc', 'Geffen', 'Poring', 'Skyrim', 'Whiterun', 'Alduin',
  'Dovahkiin', 'Dragonborn', 'Witcher', 'Geralt', 'Rivia', 'Yennefer', 'Ciri', 'Bloody Baron',
  'Red Dead Redemption', 'Arthur Morgan', 'John Marston', 'Disco Elysium', 'Kim Kitsuragi',
  'Harry Du Bois', 'Stardew Valley', 'Pelican Town', 'Animal Crossing', 'Tom Nook',
  'Kingdom Come Deliverance', 'Pentiment', 'Baldur', 'Baldur\'s Gate', 'Shadowheart', 'Astarion',
  'Outer Wilds', 'Genshin Impact', 'Teyvat', 'Paimon', 'Zelda', 'Hyrule', 'Ganondorf',
  'Shenmue', 'Ryo Hazuki', 'Final Fantasy', 'Eorzea', '80 Days', 'Heaven’s Vault', 'Chrono Trigger',
  'Crono', 'Marle', 'Magus', 'Pikachu', 'Pokémon', 'Hogwarts', 'Harry Potter', 'Gandalf', 'Bilbo', 'Frodo', 'Middle Earth',
] as const

const normalizar = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const bloqueado = (s: string) => {
  const k = ' ' + normalizar(s) + ' '
  return NOMES_BLOQUEADOS.some(n => k.includes(' ' + normalizar(n) + ' '))
}
const seguro = (s: unknown, max: number): s is string => typeof s === 'string' && s.trim() === s &&
  s.length > 0 && s.length <= max && !/[<>\p{Cc}\p{Cf}\p{N}]/u.test(s) && !bloqueado(s)
const objeto = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const exatas = (x: unknown, keys: string[]): x is Record<string, unknown> => objeto(x) &&
  (Object.getPrototypeOf(x) === Object.prototype || Object.getPrototypeOf(x) === null) &&
  Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x, k)) &&
  !Object.keys(x).some(k => k === '__proto__' || k === 'constructor' || k === 'prototype')

// Molduras composicionais: opinião/interjeição/pergunta, jamais relato de um acontecimento.
// LLM escolhe/combina em função do incidente, tom, objeto e padrões recuperados. A0 curto;
// B1 pode encadear duas. Para cada molde há glosa curada, evitando tradução inventada.
// Os dois idiomas são os previstos por PilotLine; idioma sem gramática fica no bolso.
const DE = {
  A0: [par('Bitte!', 'Por favor!'), par('Schauen Sie genau hin!', 'Olhe com atenção!'),
    par('Nur kurz!', 'Só um instante!'), par('Na, dann!', 'Então, vamos lá!'),
    par('Ganz ruhig.', 'Com calma.'), par('Mal sehen!', 'Vamos ver!'),
    par('Hmm, gute Frage!', 'Hmm, boa pergunta!'), par('Keine Eile.', 'Sem pressa.')],
  B1: [par('Schauen wir noch einmal genau hin!', 'Vamos olhar mais uma vez com atenção!'),
    par('Lieber in Ruhe als überstürzt.', 'Melhor com calma do que com pressa.'),
    par('Tja, wie gehen wir vor?', 'Bem, como vamos proceder?'),
    par('Auf die Einzelheiten kommt es an.', 'O que importa são os detalhes.'),
    par('Das lässt sich in Ruhe überlegen.', 'Isso pode ser pensado com calma.'),
    par('Wollen wir es gemeinsam versuchen?', 'Vamos tentar juntos?'),
    par('Nun, mal sehen!', 'Bem, vamos ver!'), par('Eine gute Frage, nicht wahr?', 'Uma boa pergunta, não é?')],
}
const FR = {
  A0: [par('S’il vous plaît !', 'Por favor!'), par('Regardez bien !', 'Olhe com atenção!'),
    par('Un instant !', 'Um instante!'), par('On y va ?', 'Vamos lá?'),
    par('Tout doucement.', 'Com calma.'), par('Voyons !', 'Vamos ver!')],
  B1: [par('Regardons de plus près !', 'Vamos olhar mais de perto!'),
    par('Mieux vaut prendre son temps.', 'Melhor ir com calma.'),
    par('Comment allons-nous faire ?', 'Como vamos fazer?'),
    par('Les détails comptent.', 'Os detalhes importam.'),
    par('On peut y réfléchir tranquillement.', 'Podemos pensar nisso com calma.'),
    par('Essayons ensemble, voulez-vous ?', 'Vamos tentar juntos, quer?')],
}
const moldurasIdioma = (lingua: string) => lingua === 'de' ? DE : lingua === 'fr' ? FR : null

function molduras(i: Instancia) {
  const o = i.slots.objeto.nome, p = i.slots.pessoa.nome, l = i.slots.lugar.nome
  return {
    abertura: ['Antes de decidir, vale olhar de perto.', 'Uma pergunta de cada vez.',
      'Não é preciso ter todas as respostas de uma vez.', 'Talvez valha ouvir antes de decidir.',
      `O ponto de partida: ${o}.`, `Uma pergunta para ${p}.`, `Um momento em ${l}.`,
      `Que pergunta faria a ${p} sobre ${o}?`, `Vale ouvir ${p} antes de decidir.`,
      ...(i.natureza === 'ajuda' ? ['O que seria uma ajuda de verdade?', 'Convém entender antes de agir.'] :
        i.natureza === 'misterio' ? ['Que detalhe falta para ligar as pistas?', 'A melhor pista talvez esteja à vista.'] :
        ['Que lembrança merece uma nova visita?', 'Vale ouvir o que a memória traz.']),
      ...(i.tom === 'nostalgia' || i.tom === 'afeto' ? ['Há espaço para ouvir com calma.', 'Uma pausa para prestar atenção.'] :
        i.tom === 'misterio' || i.tom === 'descoberta' ? ['O que um detalhe pode revelar?', 'Vale desconfiar das primeiras impressões.'] :
        ['Por onde começar?', 'Nem tudo precisa ser resolvido com pressa.'])],
    sucesso: ['Por ora, basta.', 'Valeu a atenção aos detalhes.', 'Uma pausa antes de seguir.', 'Que bom poder escolher com calma.', 'O importante é a escolha.'],
    falha: ['Nem toda pergunta precisa de uma resposta imediata.', 'Melhor deixar espaço para outra tentativa.',
      'Sem pressa de encerrar a questão.', 'Vale voltar com outro olhar.'],
    gancho: ['O que ainda cabe descobrir?', 'Talvez valha voltar com outro olhar.', 'Uma pergunta para outra ocasião.', 'Por ora, é hora de seguir.'],
  }
}
// Uma citação/documento de uma aventura com fonte (inclusive a lenda ou o fato
// contado em voz alta) e a escrita guiada da t5 não recebem adornos.
// Nas demais falas o próprio objeto resolvido pode aparecer
// como foco de uma pergunta, se o autor tiver dado o nome na língua-alvo.
function moldurasFala(i: Instancia, l: PilotLine): Record<PilotLevel, Par[]> {
  const base = moldurasIdioma(i.lingua)
  const out: Record<PilotLevel, Par[]> = { A0: [], B1: [] }
  if (!base || falaDeFonte(l) || l.modalidade === 'escrever' || (l.modalidade === 'ler' && i.origem.fatos.length)) return out
  const o = i.slots.objeto as Instancia['slots']['objeto'] & { de?: string; fr?: string }
  const nome = i.lingua === 'de' ? o.de : o.fr
  for (const f of FAIXAS) {
    out[f] = [...base[f]]
    const menciona = (fala: string, termo: string) => (' ' + normalizar(fala) + ' ').includes(' ' + normalizar(termo) + ' ')
    // O objeto pode ser o foco expressivo da pessoa resolvida mesmo numa deixa
    // cujo original era genérico. Só usa a forma lexical já escrita pelo autor
    // em alguma fala dessa faixa. Não revelar motivo/detalhe da pista.
    if (l.modalidade !== 'ler' && l.npc === i.slots.pessoa.id && seguro(nome, 50) && seguro(o.nome, 90) &&
      i.falas.some(outra => menciona(outra.nivel[f].fala, nome)) &&
      !(i.pedagogia?.alvos || []).some(a => a.tipo === 'vencido' && menciona(nome, a.termo) && !menciona(l.nivel[f].fala, a.termo))) {
      const nomePt = o.nome.replace(/^[A-ZÀ-Ý]/, c => c.toLowerCase())
      out[f].push(
        i.lingua === 'de' ? par(`Also: ${nome}?`, `Então: ${nomePt}?`) : par(`Alors : ${nome} ?`, `Então: ${nomePt}?`),
        i.lingua === 'de' ? par(`Ah, ${nome}!`, `Ah, ${nomePt}!`) : par(`Ah, ${nome} !`, `Ah, ${nomePt}!`),
      )
    }
  }
  return out
}
const baseResumo = (i: Instancia) => i.aberturaBolso?.resumo ?? i.resumo
const nivelDe = (i: Instancia): Level => i.pedagogia?.nivel || i.momento.nivel

/** Só dados pertinentes à instância. Sem saldo/XP, identificador de card, texto
 * pessoal livre, fontes externas ou instruções da biblioteca dentro da resposta. */
export function entradaNarrador(i: Instancia) {
  const padroes = i.origem.padroes.map(padraoPorId)
  const fatos = i.origem.fatos.map(id => fatoPorId(id, i.lingua, i.def.casa))
  if (padroes.some(p => !p) || fatos.some(f => !f) || !moldurasIdioma(i.lingua)) return null
  const ms = molduras(i)
  return {
    v: 1, lingua: i.lingua, nivel: nivelDe(i), semente: i.semente, familia: i.familia, versao: i.versao,
    instancia: i.id, natureza: i.natureza, tom: i.tom, modalidade: i.modalidade, duracao: i.duracao,
    slots: i.slots, momento: i.momento, ganchoDe: i.ganchoDe, memoria: i.memoriaNarrativa || [],
    padroes: padroes.map(p => ({ id: p!.id, mecanismo: p!.mecanismo, adaptacao: p!.adaptacao, cuidado: p!.compatCultural.cuidado })),
    fatos: fatos.map(f => ({ id: f!.id, classe: f!.classe, rotulo: rotulo(f!.classe), texto: f!.texto, de: f!.de, pt: f!.pt, certeza: f!.certeza, periodo: f!.periodo, contexto: f!.contexto, usoNarrativo: f!.usoNarrativo })),
    termos: (i.pedagogia?.alvos || []).map(a => ({ termo: a.termo, tipo: a.tipo, glosa: a.glosa, passos: a.passos })),
    abertura: baseResumo(i), objetivos: i.objetivos,
    passos: i.falas.map(l => ({ id: l.id, modalidade: l.modalidade, npc: l.npc, A0: l.nivel.A0, B1: l.nivel.B1, molduras: moldurasFala(i, l) })),
    rotas: i.def.fins.map(id => ({ id, estado: i.desfechos[id].estado, texto: i.desfechos[id].texto, gancho: i.desfechos[id].gancho?.texto })),
    molduras: { ...ms, abertura: ms.abertura.filter(s => seguro(s, MAX_MOLDURA)) },
  }
}
export type EntradaNarrador = NonNullable<ReturnType<typeof entradaNarrador>>

function combinaMoldura(s: unknown, opcoes: string[], max = 2): s is string {
  if (!seguro(s, MAX_MOLDURA)) return false
  if (opcoes.includes(s)) return true
  return max > 1 && opcoes.some(x => s.startsWith(x + ' ') && opcoes.some(y => y !== x && s === x + ' ' + y))
}

function validaFala(x: unknown, base: Par, moldes: Par[], f: PilotLevel, curta: boolean): x is Par {
  if (!exatas(x, ['fala', 'glosa']) || typeof x.fala !== 'string' || typeof x.glosa !== 'string' ||
    x.fala.length > Math.max(MAX_FALA[f], base.fala.length) ||
    x.glosa.length > Math.max(MAX_PT, base.glosa.length) || bloqueado(x.fala) || bloqueado(x.glosa)) return false
  // Não se valida linguagem por uma etiqueta autodeclarada nem por diacríticos.
  // O par vem da gramática daquele idioma e a pista autoral permanece byte a byte.
  // Numerais permitidos são somente os que já estavam no roteiro; fatos novos são
  // referenciados por id, não texto histórico livre, nem mesmo se não contiver ano.
  const igual = (a: Par) => x.fala === a.fala && x.glosa === a.glosa
  const juntar = (a: Par, b: Par): Par => par(a.fala + ' ' + b.fala, a.glosa + ' ' + b.glosa)
  if (igual(base)) return true
  for (const a of moldes) {
    if (igual(juntar(a, base)) || igual(juntar(base, a))) return true
    if (f === 'B1' && !curta) for (const b of moldes) {
      if (a === b) continue
      if (igual(juntar(juntar(a, b), base)) || igual(juntar(juntar(a, base), b)) || igual(juntar(juntar(base, a), b))) return true
    }
  }
  return false
}

export function validarNarrativa(i: Instancia, raw: unknown): Narrativa | null {
  try {
    const ms = molduras(i)
    if (!moldurasIdioma(i.lingua) || !exatas(raw, ['v','lingua','abertura','falas','desfechos','gancho','fatos']) ||
      raw.v !== 1 || raw.lingua !== i.lingua || !combinaMoldura(raw.abertura, ms.abertura) ||
      !Array.isArray(raw.falas) || raw.falas.length !== i.falas.length ||
      !Array.isArray(raw.desfechos) || raw.desfechos.length !== i.def.fins.length ||
      !Array.isArray(raw.fatos) || raw.fatos.length > i.origem.fatos.length ||
      new Set(raw.fatos).size !== raw.fatos.length || !raw.fatos.every(id => typeof id === 'string' && i.origem.fatos.includes(id))) return null
    const falas: Narrativa['falas'] = []
    for (const l of i.falas) {
      const candidatos = raw.falas.filter(v => objeto(v) && v.id === l.id)
      if (candidatos.length !== 1) return null
      const x = candidatos[0]
      if (!exatas(x, ['id','A0','B1']) || l.lingua !== i.lingua) return null
      const A0 = x.A0, B1 = x.B1
      const mf = moldurasFala(i, l)
      if (!validaFala(A0, l.nivel.A0, mf.A0, 'A0', true) ||
        !validaFala(B1, l.nivel.B1, mf.B1, 'B1', i.duracao === 'curta' || i.intensidade === 1)) return null
      falas.push({ id: l.id, A0: par(A0.fala, A0.glosa), B1: par(B1.fala, B1.glosa) })
    }
    // Como a fala mantém o original, todos os alvos do plano continuam presentes
    // na(s) faixa(s) declarada(s). Prova também explícita para o contrato do narrador.
    for (const a of i.pedagogia?.alvos || []) for (const p of a.passos) for (const f of p.faixas) {
      const fala = falas.find(l => l.id === p.id)?.[f].fala
      if (!fala || !(' ' + normalizar(fala) + ' ').includes(' ' + normalizar(a.termo) + ' ')) return null
    }
    const desfechos: Narrativa['desfechos'] = []
    for (const id of i.def.fins) {
      const candidatos = raw.desfechos.filter(v => objeto(v) && v.id === id)
      if (candidatos.length !== 1) return null
      const x = candidatos[0]
      if (!exatas(x, ['id', 'texto']) || !combinaMoldura(x.texto, i.desfechos[id].estado === 'concluida' ? ms.sucesso : ms.falha, 1)) return null
      desfechos.push({ id, texto: x.texto })
    }
    const temGancho = i.def.fins.some(id => !!i.desfechos[id].gancho)
    if (temGancho ? !combinaMoldura(raw.gancho, ms.gancho, 1) : raw.gancho !== null) return null
    return { v: 1, lingua: i.lingua, abertura: raw.abertura, falas, desfechos, gancho: raw.gancho as string | null, fatos: [...raw.fatos] }
  } catch { return null }
}

export function bolso(i: Instancia): Instancia {
  if (!i.aberturaBolso) return { ...i, texto: 'bolso', narrativa: undefined }
  return { ...i, texto: 'bolso', narrativa: undefined, aberturaBolso: undefined, resumo: i.aberturaBolso.resumo,
    def: { ...i.def, nos: i.def.nos.map(n => n.id === i.def.inicio ? { ...n, objetivo: i.aberturaBolso!.objetivo } : n) } }
}

/** Única função que aplica JSON do modelo; nunca espalha o objeto recebido
 * no snapshot, no grafo, nos fatos ou nos recibos. Abertura e frases são aditivas. */
export function aplicarNarrativa(i: Instancia, raw: unknown): Instancia {
  const base = bolso(i), n = validarNarrativa(base, raw)
  if (!n) return base
  const objetivo = base.def.nos.find(no => no.id === base.def.inicio)!.objetivo
  return { ...base, texto: 'narrador', narrativa: n, aberturaBolso: { resumo: base.resumo, objetivo },
    resumo: n.abertura + ' ' + base.resumo,
    def: { ...base.def, nos: base.def.nos.map(no => no.id === base.def.inicio ? { ...no, objetivo: n.abertura + ' ' + no.objetivo } : no) } }
}

export function falaNarrada(i: Instancia, l: PilotLine): PilotLine {
  const n = i.narrativa?.falas.find(x => x.id === l.id)
  if (!n || i.texto !== 'narrador') return l
  return { ...l, nivel: Object.fromEntries(FAIXAS.map(f => [f, { ...l.nivel[f], fala: n[f].fala, glosa: n[f].glosa }])) as PilotLine['nivel'] }
}

export function desfechoNarrado(i: Instancia, id: string): Consequencia {
  const c = i.desfechos[id], n = i.narrativa?.desfechos.find(x => x.id === id)
  if (!n || i.texto !== 'narrador') return c
  return { ...c, texto: c.texto + ' ' + n.texto,
    gancho: c.gancho && i.narrativa?.gancho ? { ...c.gancho, texto: c.gancho.texto + ' ' + i.narrativa.gancho } : c.gancho }
}

/** Nenhuma espera no domínio. O adaptador pode pedir em idle ou no aceite;
 * a sessão segue no bolso enquanto esta promessa não resolver. */
export async function narrar(i: Instancia): Promise<Narrativa | null> {
  const { askJSON, caps } = await import('../../claude')
  if (!caps.ai) return null
  const entrada = entradaNarrador(i)
  if (!entrada || !LEVELS.includes(entrada.nivel)) return null
  try {
    const prompt = promptNarradorDiretor(entrada)
    if (prompt.length > 36_000) return null
    // A API sample pode não responder. O teto já foi reservado; resultado
    // atrasado não volta para a cena nem segura a fila das outras ofertas.
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const raw = await Promise.race([
        askJSON<unknown>(prompt, { tier: 'quick' }),
        new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), 20_000) }),
      ])
      return validarNarrativa(i, raw)
    } finally { clearTimeout(timer) }
  } catch { return null }
}
