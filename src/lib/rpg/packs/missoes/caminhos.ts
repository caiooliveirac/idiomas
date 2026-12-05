// Utilitário de teste, não é motor nem gerador de quests.
// Um caminho simples não repete o mesmo estado lógico AO LONGO DELE: voltar ao mesmo nó
// depois de descobrir uma pista ou trocar um item é outro estado, e deve ser explorado.
// Evidências/ajuda não habilitam passagens; não entram na chave (um ciclo de fala não é progresso).
import { emptyInventory, type Catalog, type Inventory } from '../../items'
import { nodeOf, start, step, type Ctx, type QuestDef, type Run } from '../../quest'

export interface Caminho {
  passagens: string[]
  nos: string[]
  contexto: Ctx
  run: Run
  inv: Inventory
}

function chave(run: Run, inv: Inventory) {
  return JSON.stringify([
    run.no, run.checkpoint, [...run.flags].sort(),
    Object.entries(inv.items).sort(([a], [b]) => a.localeCompare(b)), [...inv.ops].sort(),
  ])
}

/** Todos os contextos estáveis distintos para os requisitos declarados de skill, evento e companhia.
 * Não há diferença de habilitação entre dois níveis de skill que não cruzam um requisito. */
export function contextos(def: QuestDef): Ctx[] {
  const edges = def.nos.flatMap(n => n.saidas)
  const skills = new Map<string, Set<number>>()
  for (const e of edges) if (e.skill) {
    if (!skills.has(e.skill.id)) skills.set(e.skill.id, new Set([0]))
    skills.get(e.skill.id)!.add(e.skill.nivel)
  }
  let ctxs: Ctx[] = [{}]
  for (const [id, niveis] of skills)
    ctxs = ctxs.flatMap(c => [...niveis].map(n => n ? { ...c, skills: { ...c.skills, [id]: n } } : c))
  for (const campo of ['eventos', 'companheiros'] as const) {
    const ids = [...new Set(edges.flatMap(e => {
      const id = campo === 'eventos' ? e.evento : e.com
      return id ? [id] : []
    }))]
    for (const id of ids) ctxs = ctxs.flatMap(c => [c, { ...c, [campo]: [...(c[campo] || []), id] }])
  }
  return ctxs
}

/** Enumera todas as sequências simples início → final, incluindo gêmeas -ajuda.
 * O mesmo caminho pode existir em vários contextos, retornados separadamente.
 * Não insere restaurar/abandonar: esses são testados pelo validate; aqui queremos testemunhas
 * das reparações narrativas, sem reset. Pode-se fornecer outros inventários/contextos (ex.: NPC ausente).
 */
export function enumerarCaminhos(def: QuestDef, cat: Catalog, inicial: Inventory = emptyInventory(), ctxs = contextos(def)): Caminho[] {
  const out: Caminho[] = []
  for (const contexto of ctxs) {
    const visitados = new Set<string>()
    const passagens: string[] = []
    const nos: string[] = []
    const andar = (run: Run, inv: Inventory) => {
      const key = chave(run, inv)
      if (visitados.has(key)) return
      visitados.add(key)
      nos.push(run.no)
      if (run.terminada) {
        out.push({ passagens: [...passagens], nos: [...nos], contexto, run, inv })
      } else {
        for (const e of nodeOf(def, run.no).saidas) {
          const r = step(def, cat, run, inv, e.id, contexto)
          if (!r.ok) continue
          passagens.push(e.id)
          andar(r.run, r.inv)
          passagens.pop()
        }
      }
      nos.pop()
      visitados.delete(key)
    }
    andar(start(def), inicial)
  }
  return out
}
