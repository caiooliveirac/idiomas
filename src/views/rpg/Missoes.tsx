// Diário das missões autorais por região (#391, #426). A mesma lista alimenta os testes e o registro.
import { useState } from 'react'
import { MISSOES } from '../../lib/rpg/packs/missoes'
import type { FalhaMissao, MissaoMeta } from '../../lib/rpg/packs/missoes/tipos'
import type { Inventory } from '../../lib/rpg/items'
import { ASSISTED_FROM, type Run } from '../../lib/rpg/quest'
import { storyOf } from '../../lib/rpg/stories'

export const missoesPara = (lang: string, grupo?: MissaoMeta['grupo']) =>
  MISSOES.filter(m => m.lingua === lang && m.regiao.startsWith(lang + '-') && (!grupo || m.grupo === grupo))

// Nome da região de conteúdo, não da língua do caderno nem do título atual da quest.
const NOMES_REGIAO: Record<string, string> = { 'de-altstadt': 'Freiburg', 'fr-saint-claire': 'Saint-Claire' }
export const tituloMissoes = (lang: string) => {
  const regiao = missoesPara(lang)[0]?.regiao
  return regiao ? 'Missões de ' + (NOMES_REGIAO[regiao] || regiao) : 'Missões locais'
}

export const ESTADO_LABEL: Record<'nova' | 'em andamento' | 'concluída', string> = {
  nova: 'Nova',
  'em andamento': 'Em andamento',
  concluída: 'Concluída',
}

// Ajuda e erros dentro de um desafio ficam registrados em run.ajuda (já persistido em rpg/quest-<id>),
// para que voltar ou recarregar após consultar tradução/texto/palavra ou errar nunca gere evidência independente.
const EDGE_HELP_KEY = (edgeId: string) => 'edge:' + edgeId
const EDGE_ERR_KEY = (edgeId: string) => 'err:' + edgeId

export const edgeAssisted = (run: Run, edgeId: string): boolean =>
  (run.ajuda[run.no] || 0) >= ASSISTED_FROM || (run.ajuda[EDGE_HELP_KEY(edgeId)] || 0) >= ASSISTED_FROM

export const edgeErrors = (run: Run, edgeId: string): number =>
  run.ajuda[EDGE_ERR_KEY(edgeId)] || 0

export const markEdgeAssisted = (run: Run, edgeId: string): Run =>
  (run.ajuda[EDGE_HELP_KEY(edgeId)] || 0) >= ASSISTED_FROM
    ? run
    : { ...run, ajuda: { ...run.ajuda, [EDGE_HELP_KEY(edgeId)]: ASSISTED_FROM } }

export const markEdgeError = (run: Run, edgeId: string): Run => ({
  ...run,
  ajuda: { ...run.ajuda, [EDGE_ERR_KEY(edgeId)]: (run.ajuda[EDGE_ERR_KEY(edgeId)] || 0) + 1 },
})

export const resolveChallengeEdge = (edgeId: string, assisted: boolean, tentativas: number, hasHelpTwin: boolean): string =>
  (assisted || tentativas > 1) && hasHelpTwin ? edgeId + '-ajuda' : edgeId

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
  const [grupo, setGrupo] = useState<MissaoMeta['grupo'] | undefined>()
  const missoes = missoesPara(lang)
  if (!missoes.length) return null
  const feitas = missoes.filter(m => runs[m.id]?.terminada).length
  const grupos = [...new Set(missoes.map(m => m.grupo))]
  const visiveis = grupos.filter(g => !grupo || g === grupo)
  return (
    <section aria-labelledby="missoes-regiao" className="grid gap-2 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="missoes-regiao" className="display text-[20px]">{tituloMissoes(lang)}</h2>
          <p className="text-[13px] text-muted">{feitas}/{missoes.length} concluídas · escolha como ajudar.</p>
        </div>
        <button className="btn sm ghost" aria-expanded={expanded} aria-controls="missoes-cartoes" onClick={onToggle}>{expanded ? 'Recolher lista' : 'Mostrar missões'}</button>
      </div>
      <div id="missoes-cartoes" hidden={!expanded} className={expanded ? 'grid gap-3' : undefined}>
        {missoes.length <= 5 ? (
          <div className="grid gap-2">
            {missoes.map(m => {
              const run = runs[m.id]
              const estado = run ? estadoMissao(m, run, inv) : null
              const acao = estado === 'concluída' ? 'Ver conclusão' : estado === 'em andamento' ? 'Continuar missão' : 'Iniciar missão'
              if (run?.terminada) return <article key={m.id} data-missao={m.id} className="card border rounded-xl p-2.5 flex items-center justify-between gap-2 min-w-0">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-muted">{m.tipo} · <span aria-label="Estado: concluída" className="font-semibold">Concluída</span></p>
                  <h3 className="display text-[16px] leading-tight" title={m.nome}>{m.nome.split(' — ')[0]}</h3>
                  <p className="text-[11.5px] text-muted truncate" title={m.finais[run.no]}>{m.finais[run.no]}</p>
                </div>
                <button className="btn sm shrink-0" aria-label={acao + ': ' + m.nome} onClick={() => onPlay(m.id)}>Ver conclusão</button>
              </article>
              return <article key={m.id} data-missao={m.id} className="card border rounded-xl p-2.5 grid gap-1.5 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted">{m.tipo}</p>
                    <h3 className="display text-[16px] leading-tight">{m.nome}</h3>
                  </div>
                  <span className="rounded-full border px-2 py-0.5 text-[11.5px] shrink-0" aria-label={estado ? 'Estado: ' + estado : 'Carregando progresso'}>{estado ? ESTADO_LABEL[estado] : 'Carregando…'}</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <details className="text-[12.5px] min-w-0 flex-1">
                    <summary className="cursor-pointer">Caminhos e recompensa</summary>
                    <ul className="list-disc pl-4">{m.caminhos.map(c => <li key={c}>{c}</li>)}</ul>
                    <p><b>Recompensa:</b> {m.recompensas}</p>
                  </details>
                  <button className="btn sm" aria-label={acao + ': ' + m.nome} disabled={!run} onClick={() => onPlay(m.id)}>{acao}</button>
                </div>
              </article>
            })}
          </div>
        ) : <>
        <div role="group" aria-label="Filtrar missões por grupo" className="flex flex-wrap gap-1.5">
          <button className={'btn sm' + (!grupo ? ' y' : '')} aria-pressed={!grupo} onClick={() => setGrupo(undefined)}>Todas</button>
          {grupos.map(g => <button key={g} className={'btn sm' + (grupo === g ? ' y' : '')} aria-pressed={grupo === g} onClick={() => setGrupo(g)}>{g}</button>)}
        </div>
        {visiveis.map(g => {
          const doGrupo = missoesPara(lang, g)
          return <section key={g} className="grid gap-2 min-w-0" aria-label={g}>
            <div className="flex flex-wrap items-center justify-between gap-1">
              <h3 className="display text-[17px]">{g}</h3>
              <span className="text-[12px] text-muted">{doGrupo.filter(m => runs[m.id]?.terminada).length}/{doGrupo.length} concluídas</span>
            </div>
            <div className="grid gap-2 grid-cols-1 sm:grid-cols-2">
              {doGrupo.map(m => {
                const run = runs[m.id]
                const estado = run ? estadoMissao(m, run, inv) : null
                const acao = estado === 'concluída' ? 'Ver conclusão' : estado === 'em andamento' ? 'Continuar missão' : 'Iniciar missão'
                return (
                  <article key={m.id} data-missao={m.id} className="card border rounded-xl p-3 grid gap-2 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[12px] text-muted">{m.tipo}</span>
                      <span className="rounded-full border px-2 py-0.5 text-[12px]" aria-label={estado ? 'Estado: ' + estado : 'Carregando progresso'}>{estado ? ESTADO_LABEL[estado] : 'Carregando…'}</span>
                    </div>
                    <h4 className="display text-[17px] leading-tight">{m.nome}</h4>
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
        })}
        </>}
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
