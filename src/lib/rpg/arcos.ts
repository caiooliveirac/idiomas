// Histórias em capítulos com gancho (aventura e narrativa): mistérios e episódios da cidade que se
// desenrolam em dias JOGADOS diferentes, como os vínculos (bonds.ts), mas sem ser de uma pessoa só.
// Cada capítulo é uma QuestDef comum (quest.ts), validada como qualquer outra; este módulo só decide
// qual capítulo já pode ser jogado e o que o diário mostra como "fio solto" para o jogador querer voltar.
// Regras:
// - o capítulo seguinte abre depois de N dias jogados desde o anterior (um mês fora conta como um dia);
// - o gancho do capítulo seguinte aparece assim que o anterior termina, mesmo antes de abrir;
// - nada se perde por ausência, nada cobra o jogador, e escolhas de um capítulo viram itens e memórias
//   dos NPCs que abrem rotas a mais no próximo (nunca a única: o validador explora sem elas).
// Puro e determinístico: nada aqui grava, chama rede ou paga XP (D-84).

export interface ArcChapter {
  quest: string // id da QuestDef do capítulo
  titulo: string
  gancho?: string // o mistério que puxa para este capítulo, mostrado quando o anterior termina
  depoisDe?: number // dias jogados desde o capítulo anterior
}

export interface ArcDef {
  id: string
  titulo: string
  tipo: 'misterio' | 'historia'
  lugar: string // onde começa, em português
  capitulos: ArcChapter[] // em ordem
}

// capítulo (quest) → dia jogado em que terminou
export type ArcLog = Record<string, number>

export type ChapterStatus = 'feito' | 'livre' | 'espera' | 'trancado'

export interface ChapterView {
  arco: ArcDef
  cap: ArcChapter
  n: number // 1, 2, 3…
  estado: ChapterStatus
  faltam?: number // dias jogados até abrir (estado 'espera')
}

// Estado de cada capítulo. `feitas` são as quests terminadas (o progresso salvo é a fonte da verdade);
// o log só diz em que dia jogado terminou, para contar a espera.
export function chapters(arc: ArcDef, log: ArcLog, dia: number, feitas: ReadonlySet<string>): ChapterView[] {
  const out: ChapterView[] = []
  arc.capitulos.forEach((cap, i) => {
    const n = i + 1
    if (feitas.has(cap.quest)) { out.push({ arco: arc, cap, n, estado: 'feito' }); return }
    if (i === 0) { out.push({ arco: arc, cap, n, estado: 'livre' }); return }
    const prev = arc.capitulos[i - 1]
    if (!feitas.has(prev.quest)) { out.push({ arco: arc, cap, n, estado: 'trancado' }); return }
    const desde = log[prev.quest] ?? -Infinity // terminou e o dia não foi anotado: já passou
    const faltam = (cap.depoisDe || 0) - (dia - desde)
    out.push(faltam > 0 ? { arco: arc, cap, n, estado: 'espera', faltam } : { arco: arc, cap, n, estado: 'livre' })
  })
  return out
}

// Anota o dia em que o capítulo terminou. Idempotente: terminar de novo não reabre a espera.
export function concluirCapitulo(log: ArcLog, quest: string, dia: number): ArcLog {
  return quest in log ? log : { ...log, [quest]: dia }
}

export interface OpenThread {
  quest?: string // capítulo jogável agora (botão no diário)
  titulo: string
  texto: string
  tipo: 'continuar' | 'novo' | 'amanha'
}

// Fios soltos do diário: o que está em andamento, o capítulo novo que já dá para jogar e o gancho do que
// abre num próximo dia. Sempre que um arco não acabou, há pelo menos um fio aqui.
export function fiosSoltos(arcs: readonly ArcDef[], log: ArcLog, dia: number, feitas: ReadonlySet<string>, ativas: ReadonlySet<string>): OpenThread[] {
  const out: OpenThread[] = []
  for (const arc of arcs) {
    const vs = chapters(arc, log, dia, feitas)
    const next = vs.find(v => v.estado !== 'feito')
    if (!next) continue
    const nome = `${arc.titulo} · capítulo ${next.n}: ${next.cap.titulo}`
    if (next.estado === 'livre') {
      const andando = ativas.has(next.cap.quest)
      out.push({ quest: next.cap.quest, titulo: nome, texto: andando ? 'Em andamento: volte de onde parou.' : next.cap.gancho || `Começa em ${arc.lugar}.`, tipo: andando ? 'continuar' : 'novo' })
    } else if (next.estado === 'espera') {
      out.push({ titulo: nome, texto: `${next.cap.gancho || ''} ${next.faltam === 1 ? 'Abre no próximo dia em que você jogar.' : `Abre daqui a ${next.faltam} dias jogados.`}`.trim(), tipo: 'amanha' })
    }
  }
  return out
}

export function cleanArcLog(x: unknown): ArcLog {
  const out: ArcLog = {}
  if (!x || typeof x !== 'object') return out
  for (const [k, v] of Object.entries(x as Record<string, unknown>)) if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.floor(v)
  return out
}
