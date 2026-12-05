import { useMemo, useState } from 'react'
import {
  buscarPadroes, CATALOGO, HOMENAGENS_SEGURAS, VOCABULARIO, type Padrao,
} from '../lib/rpg/biblioteca'

const rotulos: Record<string, string> = {
  misterio: 'Mistério', recorrente: 'Recorrente', cotidiano: 'Cotidiano', sazonal: 'Sazonal',
  afeto: 'Afeto', humor: 'Humor', descoberta: 'Descoberta', dilema: 'Dilema', ciencia: 'Ciência', cultura: 'Cultura',
  conversa: 'Conversa', audio: 'Áudio', observacao: 'Observação', investigacao: 'Investigação', busca: 'Busca',
  negociacao: 'Negociação', producao: 'Produção', curto: 'Curto', sessao: 'Uma sessão', 'varios-capitulos': 'Vários capítulos',
  'cidade-hub': 'Cidade-hub', relacao: 'Relação', memoria: 'Memória', calendario: 'Calendário', oficio: 'Ofício',
  'micro-historia': 'Micro-história', tradicao: 'Tradição', consequencia: 'Consequência', 'falha-produtiva': 'Falha produtiva',
  colaboracao: 'Colaboração', lenda: 'Lenda', vinculo: 'Vínculo', reputacao: 'Reputação', criacao: 'Criação',
  cooperacao: 'Cooperação', interpretacao: 'Interpretação', 'wiki-indice': 'Wiki (índice)',
  'relato-de-jogador': 'Relato de jogador', critica: 'Crítica', apresentacao: 'Apresentação', documentacao: 'Documentação',
  'obra-publica': 'Obra em domínio público', media: 'Média', alta: 'Alta', baixa: 'Baixa',
  lida: 'Lida', parcial: 'Leitura parcial', indexada: 'Só indexada',
}
const label = (v: string) => rotulos[v] || (v[0]?.toUpperCase() || '') + v.slice(1).replace(/-/g, ' ')
const modos = [['padroes', 'Padrões'], ['anti', 'Anti-padrões'], ['homenagens', 'Homenagens seguras']] as const
type Modo = typeof modos[number][0]

function Filtro({ nome, valor, valores, mudar }: { nome: string; valor: string; valores: readonly string[]; mudar: (v: string) => void }) {
  return <label className="field min-w-0">{nome}
    <select className="input" aria-label={nome} value={valor} onChange={e => mudar(e.target.value)}>
      <option value="">Todos</option>
      {valores.map(v => <option key={v} value={v}>{label(v)}</option>)}
    </select>
  </label>
}

const extras = [...new Set([
  ...VOCABULARIO.tags, ...VOCABULARIO.payoff, ...VOCABULARIO.requisito,
  ...VOCABULARIO.ritmo, ...VOCABULARIO.tipoEscolha,
])].sort((a, b) => label(a).localeCompare(label(b), 'pt-BR'))

function Ficha({ p, modo }: { p: Padrao; modo: Modo }) {
  const cor = p.confianca === 'alta' ? 'text-ok' : p.confianca === 'baixa' ? 'text-red' : 'text-muted'
  return <article className="panel flex flex-col gap-3 min-w-0" aria-labelledby={p.id}>
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <p className="kicker">{label(p.natureza)} · {label(p.tom)} · {label(p.duracao)}</p>
      <span className={'text-xs font-semibold ' + cor}>Confiança: {label(p.confianca)}</span>
    </div>
    <div>
      <h3 id={p.id} className="display text-[25px] leading-tight">{p.nome}</h3>
      <p className="text-xs text-muted mt-1 font-mono break-all">{p.id}</p>
    </div>
    {modo === 'anti' ? <div className="rounded-lg border border-line bg-panel p-3">
      <h4 className="kicker text-red mb-1">Evitar</h4><p>{p.antipadrao}</p>
      <h4 className="kicker mt-3 mb-1">Em vez disso</h4><p>{p.mecanismo}</p>
    </div> : modo === 'homenagens' && p.homenagem ? <div className="rounded-lg border border-line bg-panel p-3">
      <h4 className="kicker mb-1">Gesto / ritmo / arquétipo</h4><p>{p.homenagem.gesto}</p>
      <h4 className="kicker mt-3 mb-1">Transformação original</h4><p>{p.homenagem.transformacao}</p>
      <h4 className="kicker mt-3 mb-1">Limite</h4><p className="text-sm">{p.homenagem.limite}</p>
    </div> : <div>
      <h4 className="kicker mb-1">Mecanismo</h4><p>{p.mecanismo}</p>
    </div>}
    <div className="rounded-lg bg-panel border border-line p-3">
      <h4 className="kicker mb-1">Adaptação · ficção proposta</h4>
      <ul className="space-y-2">{p.adaptacao.map(a => <li key={a}>{a}</li>)}</ul>
    </div>
    <div className="flex flex-wrap gap-1.5 text-xs" aria-label="Marcadores do padrão">
      {p.modalidade.map(t => <span key={t} className="chip text-xs">{label(t)}</span>)}
      {p.tags.map(t => <span key={t} className="border border-line rounded-full px-2 py-1 text-muted">{label(t)}</span>)}
    </div>
    <div className="mt-auto">
      <h4 className="kicker mb-1">Referências e fontes</h4>
      <p className="text-sm mb-2">{p.referencias.map(r => `${r.obra} (${r.ano})`).join(' · ')}</p>
      <ul className="space-y-1 text-sm">
        {p.fontes.map((f, i) => <li key={i} className="flex flex-wrap items-baseline gap-x-2">
          <a href={f.url} target="_blank" rel="noopener noreferrer" className="text-blue underline underline-offset-2 break-all" aria-label={`Abrir fonte ${i + 1} de ${p.nome} (nova aba)`}>
            {new URL(f.url).hostname.replace(/^www\./, '')} ↗
          </a>
          <span className="text-xs text-muted">{label(f.tipo)} · {label(f.acesso)} · {f.acessoEm.split('-').reverse().join('/')}</span>
        </li>)}
      </ul>
    </div>
    <details className="border-t border-line pt-3 text-sm">
      <summary className="cursor-pointer font-semibold">Ficha completa: rotas, evidência e direitos</summary>
      <div className="mt-3 space-y-3">
        <div>
          <h4 className="font-semibold">Soluções alternativas</h4>
          <ol className="list-decimal pl-5 space-y-1">{p.rotas.alternativas.map(a => <li key={a}>{a}</li>)}</ol>
          <p className="mt-2"><b>Recusa:</b> {p.rotas.recusa}</p>
          <p className="mt-1"><b>Falha produtiva:</b> {p.rotas.falha}</p>
          <p className="mt-1"><b>Gancho:</b> {p.rotas.gancho}</p>
        </div>
        <div>
          <h4 className="font-semibold">Aprendizagem · {p.aprendizagem.cefr.join(', ')}</h4>
          <p>{p.aprendizagem.ato} {p.aprendizagem.ajuste}</p>
          <p className="text-muted mt-1">Ritmo: {label(p.ritmo)} · Retorno: {p.payoff.map(label).join(', ')} · Requisitos: {p.requisito.map(label).join(', ')} · Escolhas: {p.tipoEscolha.map(label).join(', ')}</p>
        </div>
        <div>
          <h4 className="font-semibold">Evidência — não é nota de qualidade</h4>
          <p><b>Positiva:</b> {p.evidencia.positiva}</p><p><b>Negativa:</b> {p.evidencia.negativa}</p>
          <p><b>Alcance:</b> {p.evidencia.popularidade}</p><p className="text-muted">{p.evidencia.limite}</p>
        </div>
        <div>
          <h4 className="font-semibold">Contexto cultural e direitos</h4>
          <p><b>Onde cabe:</b> {p.compatCultural.cabe}</p><p><b>Cuidado:</b> {p.compatCultural.cuidado}</p>
          <p><b>Inspirar:</b> {p.direitos.inspira}</p><p><b>Nunca copiar:</b> {p.direitos.nuncaCopiar}</p>
          {modo !== 'anti' && <p><b>Anti-padrão:</b> {p.antipadrao}</p>}
          {modo !== 'homenagens' && p.homenagem && <p><b>Homenagem segura:</b> {p.homenagem.transformacao} {p.homenagem.limite}</p>}
        </div>
        <div>
          <h4 className="font-semibold">Notas de leitura</h4>
          <ul className="list-disc pl-5">{p.referencias.map((r, i) => <li key={i}>{r.obra}: {r.observar}</li>)}</ul>
          <ol className="list-decimal pl-5 mt-1">{p.fontes.map((f, i) => <li key={i}>{f.nota}</li>)}</ol>
        </div>
      </div>
    </details>
  </article>
}

export default function BibliotecaCriativa() {
  const [modo, setModo] = useState<Modo>('padroes')
  const [texto, setTexto] = useState('')
  const [natureza, setNatureza] = useState('')
  const [tom, setTom] = useState('')
  const [modalidade, setModalidade] = useState('')
  const [duracao, setDuracao] = useState('')
  const [tag, setTag] = useState('')
  const [visiveis, setVisiveis] = useState(8)
  const resultados = useMemo(() => buscarPadroes({
    texto, natureza, tom, modalidade, duracao, tags: tag ? [tag] : [], n: CATALOGO.length, seed: 'lab',
  }).filter(p => modo !== 'homenagens' || p.homenagem), [modo, texto, natureza, tom, modalidade, duracao, tag])
  function alterar(set: (v: string) => void) { return (v: string) => { set(v); setVisiveis(8) } }
  function limpar() {
    setTexto(''); setNatureza(''); setTom(''); setModalidade(''); setDuracao(''); setTag(''); setVisiveis(8)
  }
  return <section className="flex flex-col gap-5 pb-8" aria-labelledby="biblioteca-titulo">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="max-w-[76ch]">
        <p className="kicker mb-1">Pesquisa e curadoria · RPG</p>
        <h2 id="biblioteca-titulo" className="display text-[clamp(27px,3.4vw,40px)] leading-tight">Biblioteca criativa do RPG</h2>
        <p className="text-muted mt-2">Repertório local do Diretor de Mundo. Combine mecanismos por contexto, descubra o que evitar e transforme referências em situações próprias. Os exemplos são ficção proposta, não missões prontas.</p>
      </div>
      <div className="flex gap-5 border-l border-line pl-4">
        <div><b className="display text-[28px] num">{CATALOGO.length}</b><p className="text-xs text-muted">padrões</p></div>
        <div><b className="display text-[28px] num">{HOMENAGENS_SEGURAS.length}</b><p className="text-xs text-muted">homenagens</p></div>
      </div>
    </div>
    <div className="panel flex flex-col gap-4">
      <div className="seg flex-wrap self-start max-w-full" role="group" aria-label="Conteúdo da biblioteca">
        {modos.map(([k, t]) => <button key={k} aria-pressed={modo === k} onClick={() => { setModo(k); setVisiveis(8) }}>{t}</button>)}
      </div>
      <label className="field">Buscar por texto
        <input className="input" type="search" value={texto} onChange={e => alterar(setTexto)(e.target.value)} placeholder="Ex.: fotografia, feira, Ragnarok…" />
      </label>
      <div className="grid gap-3 grid-cols-2 min-[900px]:grid-cols-5">
        <Filtro nome="Natureza" valor={natureza} valores={VOCABULARIO.natureza} mudar={alterar(setNatureza)} />
        <Filtro nome="Tom" valor={tom} valores={VOCABULARIO.tom} mudar={alterar(setTom)} />
        <Filtro nome="Modalidade" valor={modalidade} valores={VOCABULARIO.modalidade} mudar={alterar(setModalidade)} />
        <Filtro nome="Duração" valor={duracao} valores={VOCABULARIO.duracao} mudar={alterar(setDuracao)} />
        <Filtro nome="Marcador (tag)" valor={tag} valores={extras} mudar={alterar(setTag)} />
      </div>
      <div className="flex items-center justify-between flex-wrap gap-2">
        <p className="text-sm text-muted" aria-live="polite">{resultados.length} {resultados.length === 1 ? 'resultado' : 'resultados'} · {modo === 'anti' ? 'Riscos de design e alternativas' : modo === 'homenagens' ? 'Acenos opcionais, nunca cópias' : 'Busca contextual, sem rede'}</p>
        <button type="button" className="btn sm ghost" onClick={limpar}>Limpar filtros</button>
      </div>
    </div>
    {resultados.length ? <>
      <div className={'grid grid-cols-1 gap-4 ' + (resultados.length > 1 ? 'min-[860px]:grid-cols-2' : 'max-w-[900px]')}>
        {resultados.slice(0, visiveis).map(p => <Ficha key={modo + p.id} p={p} modo={modo} />)}
      </div>
      {visiveis < resultados.length && <button className="btn ghost self-center" onClick={() => setVisiveis(v => v + 8)}>Mostrar mais ({resultados.length - visiveis} restantes)</button>}
    </> : <div className="panel text-center py-8"><h3 className="font-semibold">Nenhum padrão combina com a consulta</h3><p className="text-muted mt-1">Experimente outro termo ou remova um filtro.</p><button className="btn sm ghost mt-3" onClick={limpar}>Limpar filtros</button></div>}
    <p className="text-sm text-muted">Confiança indica o acesso às fontes, não popularidade nem eficácia garantida. Use os IDs na proveniência da aventura e confirme fatos históricos na camada factual. Nenhum padrão concede XP, moeda ou itens.</p>
  </section>
}
