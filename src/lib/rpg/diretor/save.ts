// Adaptador do núcleo puro ao banco privado (site e Artifact). Um documento por instância,
// coleções mensais (máx. 62 por mês), para não estourar a cota de 256 KiB por documento.
// O recibo é gravado ANTES do patrimônio; na próxima visita se recupera qualquer escrita interrompida.
import * as db from '../../store'
import { logEvent, type LearningEvent, type Modality } from '../../events'
import { BONDS_PATH, INV_PATH, PROV_PATH, SKILLS_PATH } from '../save'
import { cleanEstado, cleanMeta, type MetaDiretor } from './clean'
import { confirmarIntegracao, reconciliar } from './estado'
import type { EstadoDiretor, Recursos, Instancia } from './types'

export const DIRETOR_PATH = 'rpg/diretor/estado'
export const mesPath = (mes: string) => `rpg/diretor/${mes}`
export const instanciaPath = (i: Instancia) => `${mesPath(i.momento.dia.slice(0, 7))}/${i.id}`
const metaDe = (w: EstadoDiretor): MetaDiretor => ({
  v: 1, semente: w.semente, visita: w.visita, meses: [...new Set(w.instancias.map(i => i.momento.dia.slice(0, 7)))].sort(),
})
export async function carregarDiretor(seed = () => crypto.randomUUID()): Promise<EstadoDiretor> {
  await db.idle()
  const raw = await db.get<MetaDiretor>(DIRETOR_PATH)
  const meta = cleanMeta(raw, seed())
  const docs = (await Promise.all(meta.meses.map(m => db.list<Instancia>(mesPath(m))))).flat()
  return cleanEstado(meta, docs, meta.semente)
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

const MOD: Record<string, Modality> = { ouvir: 'listen', ler: 'read', falar: 'speak', escrever: 'write' }

/** A UI recebe os recursos já reconciliados; nenhum componente concede recompensas diretamente.
 * Eventos com id + t estáveis podem ser reenviados sem novo crédito (W01). */
export async function persistirDiretor(antes: EstadoDiretor | null, depois: EstadoDiretor, recursos: Recursos):
  Promise<{ estado: EstadoDiretor; recursos: Recursos; eventos: LearningEvent[] }> {
  await gravar(antes, depois)
  const r = reconciliar(depois, recursos)
  if (r.inv !== recursos.inv) await put(INV_PATH, r.inv)
  if (r.skills !== recursos.skills) await put(SKILLS_PATH, r.skills)
  if (r.bonds !== recursos.bonds) await put(BONDS_PATH, r.bonds)
  if (r.prov !== recursos.prov) await put(PROV_PATH, r.prov)
  const eventos: LearningEvent[] = []
  for (const i of depois.instancias) for (const e of i.evidencias) {
    if (e.integrada) continue
    const l = logEvent({
      id: e.id, t: e.t, kind: 'roleplay_turn', result: 'done', modality: MOD[e.evidencia.modalidade], src: 'rpg',
      item: `${i.id}/${e.evidencia.edge.replace(/-ajuda$/, '')}`, hints: e.evidencia.tipo === 'assistida' ? 1 : 0,
      meta: { rpg: i.id, tipo: e.evidencia.tipo, tentativas: e.tentativas, unidades: e.unidades.join(',') },
    }, e.evidencia.lingua)
    if (l) eventos.push(l)
  }
  const estado = confirmarIntegracao(depois, new Set(eventos.map(e => e.id)))
  await gravar(depois, estado)
  return { estado, recursos: r, eventos }
}
