// Adaptador do núcleo puro ao banco privado (site e Artifact). Um documento por instância,
// coleções mensais (máx. 62 por mês), para não estourar a cota de 256 KiB por documento.
// O recibo é gravado ANTES do patrimônio; na próxima visita se recupera qualquer escrita interrompida.
import * as db from '../../store'
import { app } from '../../../state'
import type { Card } from '../../fsrs'
import { iso } from '../calendar'
import { prepararPedagogia } from './pedagogia'
import { agendarNarrador, aplicarCache, podeNarrar } from './lote'
import { logEvent, type LearningEvent, type Modality } from '../../events'
import { BONDS_PATH, INV_PATH, PROV_PATH, SKILLS_PATH, cleanInventory } from '../save'
import { cleanBondWorld } from '../bonds'
import { cleanSkillLog } from '../skills'
import { cleanProvenance } from '../provenance'
import { cleanEstado, cleanMeta, type MetaDiretor } from './clean'
import { confirmarIntegracao, reconciliar } from './estado'
import type { EstadoDiretor, Recursos, Instancia } from './types'

// A janela pode ser fechada pelo HUD e reaberta enquanto um recibo está sendo gravado.
// A próxima leitura espera o commit local terminar, mesmo entre montagens distintas da janela.
let gravacoes: Promise<void> = Promise.resolve()

export const DIRETOR_PATH = 'rpg/diretor/estado'
export const mesPath = (mes: string) => `rpg/diretor/${mes}`
export const instanciaPath = (i: Instancia) => `${mesPath(i.momento.dia.slice(0, 7))}/${i.id}`
const metaDe = (w: EstadoDiretor): MetaDiretor => ({
  v: 1, semente: w.semente, visita: w.visita, meses: [...new Set(w.instancias.map(i => i.momento.dia.slice(0, 7)))].sort(),
})
export async function carregarDiretor(seed: () => string = () => crypto.randomUUID()): Promise<EstadoDiretor> {
  await gravacoes
  db.flushDelayed()
  await db.idle()
  const raw = await db.get<MetaDiretor>(DIRETOR_PATH)
  const meta = cleanMeta(raw, '')
  if (!meta.semente) meta.semente = seed()
  // Inclui o mês civil atual e o da última visita mesmo se rpg/diretor/estado
  // tiver sido corrompido ou sobrescrito por uma réplica antiga na sincronização.
  const meses = [...new Set([
    ...meta.meses,
    iso(new Date()).slice(0, 7),
    ...(meta.visita ? [meta.visita.dia.slice(0, 7)] : []),
  ])].sort()
  const docs = (await Promise.all(meses.map(m => db.list<Instancia>(mesPath(m))))).flat()
  return cleanEstado(meta, docs, meta.semente)
}
/** Lê o ledger e os recursos atuais antes de cada comando, inclusive se uma sync chegou
 * enquanto a janela estava aberta. Falha de leitura não é tratada como bolsa vazia. */
export async function carregarRecursos(fallback: Recursos): Promise<Recursos> {
  await gravacoes
  db.flushDelayed()
  await db.idle()
  const [inv, skills, bonds, prov] = await Promise.all([db.get(INV_PATH), db.get(SKILLS_PATH), db.get(BONDS_PATH), db.get(PROV_PATH)])
  return {
    inv: inv === null ? fallback.inv : cleanInventory(inv),
    skills: skills === null ? fallback.skills : cleanSkillLog(skills),
    bonds: bonds === null ? fallback.bonds : cleanBondWorld(bonds),
    prov: prov === null ? fallback.prov : cleanProvenance(prov),
  }
}

async function put(path: string, val: unknown) {
  if (!await db.put(path, val)) throw new Error('Não foi possível salvar ' + path)
}

async function gravar(antes: EstadoDiretor | null, depois: EstadoDiretor) {
  const m = metaDe(depois)
  if (!antes || JSON.stringify(metaDe(antes)) !== JSON.stringify(m)) await put(DIRETOR_PATH, m)
  const prev = new Map(antes?.instancias.map(i => [i.id, i]))
  for (const i of depois.instancias) if (prev.get(i.id) !== i) await put(instanciaPath(i), i)
}

/** Planeja antes da primeira fala, inclusive no site (sem caps.ai). Nada sai
 * do idioma do desafio. Se o baralho ainda não foi carregado, lemos só seus
 * cards/lexicon sem acionar o inbox/agendador nem escrever perfil. */
async function preparar(antes: EstadoDiretor | null, depois: EstadoDiretor): Promise<EstadoDiretor> {
  const prev = new Map(antes?.instancias.map(i => [i.id, i]))
  const instancias = await Promise.all(depois.instancias.map(async i => {
    if (!podeNarrar(i)) return i
    const ant = prev.get(i.id)
    let nova = i
    if (!i.pedagogia) {
      try {
        const dados = app.data[i.lingua]
        const cards = dados?.loaded ? dados.cards : await db.list<Card>(`l-${i.lingua}/cards`)
        const conhecidos = dados?.loaded ? dados.lex : new Set((await db.get<{ known: string[] }>(`l-${i.lingua}/meta/lexicon`))?.known || [])
        nova = prepararPedagogia(i, {
          lingua: i.lingua, nivel: app.global.langs[i.lingua]?.level || i.momento.nivel, cards, conhecidos, agora: Date.now(),
        })
      } catch { /* sem dados pedagógicos não impede a cena */ }
    }
    // Uma resposta tardia não altera a cena durante a passagem de uma ação.
    // Aceite/retomada ou visita sem comando são pontos seguros de adoção.
    if (!ant || i.estado === 'oferecida' || ant.estado !== 'aceita' ||
      (JSON.stringify(ant.historico) === JSON.stringify(i.historico) && JSON.stringify(ant.run.ajuda) === JSON.stringify(i.run.ajuda))) {
      if (nova.pedagogia) nova = await aplicarCache(nova)
    }
    return nova
  }))
  return instancias.some((i, n) => i !== depois.instancias[n]) ? { ...depois, instancias } : depois
}

const MOD: Record<string, Modality> = { ouvir: 'listen', ler: 'read', falar: 'speak', escrever: 'write' }

/** A UI recebe os recursos já reconciliados; nenhum componente concede recompensas diretamente.
 * Eventos com id + t estáveis podem ser reenviados sem novo crédito (W01). */
async function persistir(antes: EstadoDiretor | null, depois: EstadoDiretor, recursos: Recursos, bonds = recursos.bonds):
  Promise<{ estado: EstadoDiretor; recursos: Recursos; eventos: LearningEvent[] }> {
  depois = await preparar(antes, depois)
  await gravar(antes, depois)
  const r = reconciliar(depois, { ...recursos, bonds })
  if (r.inv !== recursos.inv) await put(INV_PATH, r.inv)
  if (r.skills !== recursos.skills) await put(SKILLS_PATH, r.skills)
  if (r.bonds !== recursos.bonds) await put(BONDS_PATH, r.bonds)
  if (r.prov !== recursos.prov) await put(PROV_PATH, r.prov)
  const eventos: LearningEvent[] = []
  for (const i of depois.instancias) for (const e of i.evidencias) {
    if (e.integrada) continue
    const l = logEvent({
      id: e.id, t: e.t, kind: 'roleplay_turn', result: 'done', modality: MOD[e.evidencia.modalidade], src: 'rpg',
      item: e.termo ? e.termo.card : `${i.id}/${e.evidencia.edge.replace(/-ajuda$/, '')}`, hints: e.evidencia.tipo === 'assistida' ? 1 : 0,
      meta: { rpg: i.id, tipo: e.evidencia.tipo, tentativas: e.tentativas, unidades: e.unidades.join(','),
        ...(e.termo ? { termo: e.termo.chave, contexto: 'encontro-vencido' } : {}) },
    }, e.evidencia.lingua)
    if (l) eventos.push(l)
  }
  const estado = confirmarIntegracao(depois, new Set(eventos.map(e => e.id)))
  await gravar(depois, estado)
  const anteriores = new Map(antes?.instancias.map(i => [i.id, i.estado]))
  agendarNarrador(estado, estado.instancias.filter(i => i.estado === 'aceita' && anteriores.get(i.id) !== 'aceita'))
  return { estado, recursos: r, eventos }
}

export function persistirDiretor(antes: EstadoDiretor | null, depois: EstadoDiretor, recursos: Recursos, bonds = recursos.bonds) {
  const tarefa = gravacoes.then(() => persistir(antes, depois, recursos, bonds))
  gravacoes = tarefa.then(() => {}, () => {})
  return tarefa
}
