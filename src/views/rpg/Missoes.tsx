// Diário das missões autorais de Freiburg (#391). A mesma lista alimenta os testes e o registro.
import { MISSOES } from '../../lib/rpg/packs/missoes'
import type { FalhaMissao, MissaoMeta } from '../../lib/rpg/packs/missoes/tipos'
import type { Inventory } from '../../lib/rpg/items'
import type { Run } from '../../lib/rpg/quest'
import { storyOf } from '../../lib/rpg/stories'

export const missoesPara = (lang: string) => MISSOES.filter(m => m.lingua === lang && m.regiao.startsWith(lang + '-'))

export function estadoMissao(m: MissaoMeta, run: Run, inv: Inventory): 'nova' | 'em andamento' | 'concluída' {
  if (run.terminada) return 'concluída'
  const inicio = storyOf(m.id, 'A0')!.def.inicio
  const temProgresso = run.no !== inicio || run.flags.length || run.evidencias.length ||
    Object.keys(run.ajuda).length || inv.ops.some(op => op.startsWith('quest:' + m.id + '@' + run.version + ':'))
  return temProgresso ? 'em andamento' : 'nova'
}

export function Missoes({ lang, runs, inv, expanded, onToggle, onPlay }: {
  lang: string
  runs: Readonly<Record<string, Run>>
  inv: Inventory
  expanded: boolean
  onToggle: () => void
  onPlay: (id: string) => void
}) {
  const missoes = missoesPara(lang)
  if (!missoes.length) return null
  const feitas = missoes.filter(m => runs[m.id]?.terminada).length
  return (
    <section aria-labelledby="missoes-freiburg" className="grid gap-2 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="missoes-freiburg" className="display text-[20px]">Missões de Freiburg</h2>
          <p className="text-[13px] text-muted">{feitas}/{missoes.length} concluídas · mais de uma solução.</p>
        </div>
        <button className="btn sm ghost" aria-expanded={expanded} aria-controls="missoes-cartoes" onClick={onToggle}>{expanded ? 'Recolher lista' : 'Mostrar missões'}</button>
      </div>
      <div id="missoes-cartoes" hidden={!expanded} className={expanded ? 'grid gap-2 grid-cols-1 sm:grid-cols-2' : undefined}>
        {missoes.map(m => {
          const run = runs[m.id]
          const estado = run ? estadoMissao(m, run, inv) : null
          const acao = estado === 'concluída' ? 'Ver conclusão' : estado === 'em andamento' ? 'Continuar missão' : 'Iniciar missão'
          return (
            <article key={m.id} data-missao={m.id} className="card border rounded-xl p-3 grid gap-2 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] text-muted">{m.tipo}</span>
                <span className="rounded-full border px-2 py-0.5 text-[12px] capitalize" aria-label={estado ? 'Estado: ' + estado : 'Carregando progresso'}>{estado || 'Carregando…'}</span>
              </div>
              <h3 className="display text-[17px] leading-tight">{m.nome}</h3>
              <div className="text-[13px]">
                <b>Caminhos possíveis</b>
                <ul className="list-disc pl-5 mt-0.5 space-y-0.5">{m.caminhos.map(c => <li key={c}>{c}</li>)}</ul>
              </div>
              <p className="text-[13px]"><b>Recompensa:</b> {m.recompensas}</p>
              {run?.terminada && <p className="text-[13px]"><b>Caminho concluído:</b> {m.finais[run.no]}</p>}
              <button className="btn sm mt-auto" aria-label={acao + ': ' + m.nome} disabled={!run} onClick={() => onPlay(m.id)}>{acao}</button>
            </article>
          )
        })}
      </div>
    </section>
  )
}

export function ContratempoMissao({ falha }: { falha: FalhaMissao }) {
  return <aside role="status" className="rounded-lg border px-3 py-3 grid gap-1 text-[14px]" style={{ background: 'var(--soft, #f4efe6)' }}>
    <b>Contratempo — você pode reparar</b>
    <p>{falha.aconteceu}</p>
    <p><b>Como reparar:</b> {falha.reparo}</p>
  </aside>
}
