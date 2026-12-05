// Diário de Aventuras do Diretor: desenha o estado do domínio. O passo é o mesmo grafo e o
// mesmo Challenge das histórias estáticas; só o núcleo pode aceitar, mudar fatos e dar prêmios.
import { useEffect, useRef, useState } from 'react'
import type { LearningEvent } from '../../../lib/events'
import { iso } from '../../../lib/rpg/calendar'
import { LUGARES } from '../../../lib/rpg/routines'
import { SKILLS, efetivos } from '../../../lib/rpg/skills'
import { bonusClasse, type Classe } from '../../../lib/rpg/classes'
import { WORLD_CATALOG } from '../../../lib/rpg/stories'
import { padraoPorId } from '../../../lib/rpg/biblioteca'
import { fatoPorId, rotulo as rotuloCultura } from '../../../lib/rpg/cultura'
import { nodeOf, options, type Ctx, type Edge } from '../../../lib/rpg/quest'
import type { PilotLevel } from '../../../lib/rpg/pilot'
import type { UnitState } from '../../../lib/rpg/curriculum'
import { carregarDiretor, carregarRecursos, persistirDiretor } from '../../../lib/rpg/diretor/save'
import {
  contextoEm, sessao, transicao, jogar, pedirAjuda, voltarCheckpoint, impedimento, retomavel, reconciliar,
  historiaDe, ultimaConsequencia, ganchosPendentes, totalAbertas, ofertasNoDia, MAX_ABERTAS, MAX_OFERTAS_DIA,
  type EstadoDiretor, type Instancia, type Recursos, type Recompensa, type Comando, type Resultado,
} from '../../../lib/rpg/diretor'
import { Icon } from '../../world3d/hud/icons'
import { Challenge } from '../Challenge'
import { FontesCulturais } from './Almanaque'
import { Etiqueta } from './Etiqueta'
import './aventuras.css'

const NATUREZA = { ajuda: 'Ajuda cotidiana', misterio: 'Mistério histórico/cultural', encontro: 'Encontro recorrente' }
const TOM = { cotidiano: 'Cotidiano', afeto: 'Afeto', humor: 'Humor', misterio: 'Mistério', descoberta: 'Descoberta', dilema: 'Dilema', ciencia: 'Ciência', cultura: 'Cultura', nostalgia: 'Nostalgia' }
const DURACAO = { curta: 'Encontro curto', capitulos: 'Em capítulos', sazonal: 'Sazonal' }
const ESTADO = { oferecida: 'Oferta', aceita: 'Em andamento', arquivada: 'Arquivada', abandonada: 'Abandonada', recusada: 'Recusada', concluida: 'Concluída', falhou: 'Outro caminho' }
const MARCO = { oferta: 'Oferta', aceitar: 'Aceitou', recusar: 'Recusou', arquivar: 'Arquivou', retomar: 'Retomou', abandonar: 'Abandonou', passo: 'Escolha', ajuda: 'Pediu ajuda', restaurar: 'Voltou ao ponto seguro', expiracao: 'Resolvida na cidade' }
const MOD = { conversa: 'Conversa', audio: 'Áudio', observacao: 'Observação', investigacao: 'Investigação', busca: 'Busca', negociacao: 'Negociação', producao: 'Produção' }
const diaPt = (dia: string) => dia.split('-').reverse().join('/')
const rotulo = (id: string) => id.replace(/[-_]/g, ' ')
function premios(r?: Recompensa, revelado = false) {
  if (!r) return 'Só a história e suas consequências'
  return [
    ...Object.entries(r.itens || {}).map(([id, n]) => id === 'euro' ? `€ ${n}` : `${n > 1 ? n + '× ' : ''}${WORLD_CATALOG.get(id)?.glosa || id}`),
    ...(r.skills || []).map(id => 'prática: ' + (SKILLS.find(s => s.id === id)?.nome || id)),
    ...(r.conhecimentos || []).map(id => {
      const f = fatoPorId(id)
      return f ? (revelado ? 'Almanaque: ' + rotuloCultura(f.classe) + ' · ' + f.lugares[0].nome : 'descoberta no Almanaque') : 'conhecimento: ' + rotulo(id)
    }),
    ...(r.acessos || []).map(id => 'acesso: ' + rotulo(id)),
  ].join(' · ') || 'Só a história e suas consequências'
}

function OrigemDaAventura({ i }: { i: Instancia }) {
  return <details className="dir-details">
    <summary>De onde veio esta aventura</summary>
    <p>Família: <code>{i.familia}</code> · versão {i.versao}</p>
    <p>As situações e personagens são ficção do jogo. As referências abaixo foram recuperadas na composição; podem antecipar pistas.</p>
    <p><b>Padrões de criação</b></p>
    {!i.origem.padroes.length ? <p>Cena original, sem padrão catalogado.</p> : <ul>
      {i.origem.padroes.map(id => {
        const p = padraoPorId(id)
        return <li key={id} className="mb-2">{p ? <>
          <b>{p.nome}</b> · {p.mecanismo}
          <ul>{p.fontes.map((f, n) => <li key={f.url + n}><a className="underline break-words" href={f.url} target="_blank" rel="noopener noreferrer">Fonte do padrão: {f.tipo} · {new URL(f.url).hostname}</a> ({f.acesso})</li>)}</ul>
        </> : <>Referência de criação não disponível no catálogo ({id}).</>}</li>
      })}
    </ul>}
    <p><b>Referências culturais</b></p>
    {!i.origem.fatos.length ? <p>Sem afirmação histórica catalogada.</p> : <div className="grid gap-2 mt-1">
      {i.origem.fatos.map(id => {
        const f = fatoPorId(id, i.lingua, i.def.casa)
        return f ? <div className="border rounded-lg p-2" key={id} data-fato-id={id}>
          <span className="font-semibold">{rotuloCultura(f.classe)}</span>
          <div>{f.texto}</div>
          <FontesCulturais fato={f} />
        </div> : <p key={id}>Referência cultural não disponível no catálogo ({id}).</p>
      })}
    </div>}
    <p>Composição: {i.slots.incidente.nome} × {i.slots.objeto.nome} · {diaPt(i.momento.dia)}</p>
  </details>
}

interface Props {
  recursos: Recursos
  ctx: Ctx
  classe: Classe | null
  minuto: number
  nivel: PilotLevel
  statesOf: (lang: string) => Map<string, UnitState>
  onBusy: (v: boolean) => void
  onRecursos: (r: Recursos) => void
  onEventos: (e: LearningEvent[]) => void
}

export function Aventuras(props: Props) {
  const [estado, setEstado] = useState<EstadoDiretor | null>(null)
  const [busy, setBusy] = useState(false)
  const [erro, setErro] = useState('')
  const [playing, setPlaying] = useState<string | null>(null)
  const [confirmando, setConfirmando] = useState<string | null>(null)
  const [edge, setEdge] = useState<Edge | null>(null)
  const [hint, setHint] = useState<{ nivel: number; texto: string } | null>(null)
  const [verMais, setVerMais] = useState(false)
  const ref = useRef(props); ref.current = props
  const atual = useRef<EstadoDiretor | null>(null)
  const locked = useRef(false)
  const mounted = useRef(false)
  const visitaPendente = useRef(false)
  const agora = new Date(props.minuto * 60_000)
  const dia = iso(agora)
  const [retry, setRetry] = useState(0)

  const skillsDe = (r: Recursos) => efetivos(r.skills, r.inv.items, ref.current.classe ? bonusClasse(ref.current.classe, r.skills) : {})
  const contexto = (r: Recursos) => contextoEm(new Date(ref.current.minuto * 60_000), r, 'de', ref.current.nivel, { skills: skillsDe(r) })
  // Operações da UI são serializadas; enquanto um recibo está sendo salvo, as outras abas não
  // podem gravar uma cópia velha da bolsa. Na próxima visita, recupera recibos ainda pendentes.
  async function executar(comando?: (w: EstadoDiretor, r: Recursos) => Resultado | null) {
    if (locked.current) return false
    locked.current = true; setBusy(true); ref.current.onBusy(true); setErro('')
    try {
      // Não se executa sobre a cópia visual da última visita: uma sync pode ter chegado.
      const [antes, r] = await Promise.all([carregarDiretor(), carregarRecursos(ref.current.recursos)])
      const recuperado = reconciliar(antes, r)
      const c = contexto(recuperado)
      // Uma virada de dia, inclusive enquanto o Diário está aberto, é tratada antes do comando.
      let depois = sessao(antes, c, recuperado.bonds.dia)
      if (comando) {
        const resultado = comando(depois, recuperado)
        if (resultado?.ok) {
          depois = resultado.estado
          const novosRecursos = reconciliar(depois, r)
          depois = sessao(depois, contexto(novosRecursos), novosRecursos.bonds.dia)
        } else if (resultado && resultado.ok === false && mounted.current) setErro(resultado.motivo)
      }
      const salvo = await persistirDiretor(antes, depois, r)
      atual.current = salvo.estado
      if (mounted.current) {
        ref.current.onRecursos(salvo.recursos)
        ref.current.onEventos(salvo.eventos)
        setEstado(salvo.estado)
      }
      return true
    } catch (e) {
      // Pode ter gravado o recibo antes de falhar. Nunca reexecutar a partir de um snapshot velho.
      atual.current = null
      if (mounted.current) setErro('Não foi possível salvar o Diário. Seus recibos já gravados serão recuperados. Tente carregar novamente.')
      console.warn('Diretor de Mundo:', e)
      return false
    } finally {
      locked.current = false
      if (mounted.current) {
        setBusy(false); ref.current.onBusy(false)
        if (visitaPendente.current) { visitaPendente.current = false; setRetry(n => n + 1) }
      }
    }
  }
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; ref.current.onBusy(false) }
  }, [])
  useEffect(() => {
    if (locked.current) visitaPendente.current = true
    else void executar()
  }, [dia, retry])

  const comando = async (i: Instancia, c: Comando) => {
    const ok = await executar((w, r) => transicao(w, i.id, c, contexto(r).dia, r.bonds.dia))
    if (ok) { setConfirmando(null); setEdge(null); setHint(null) }
  }

  if (!estado) return <div className="dir-loading" role="status">
    {erro ? <><p>{erro}</p><button className="btn sm" onClick={() => setRetry(r => r + 1)} disabled={busy}>Tentar novamente</button></> : <p>Consultando o que mudou em Freiburg…</p>}
  </div>

  const i = estado.instancias.find(x => x.id === playing && x.estado === 'aceita')
  const voltar = () => { setPlaying(null); setEdge(null); setHint(null); setConfirmando(null); setErro('') }
  const go = async (i: Instancia, id: string, extra?: { tentativas: number; unidades: string[] }) => {
    const ok = await executar((w, r) => jogar(w, i.id, i.run.no, id, contexto(r).dia, Date.now(), r, { ...ref.current.ctx, skills: skillsDe(r) }, extra))
    if (ok) { setEdge(null); setHint(null) }
  }
  const ajuda = async (i: Instancia) => {
    let h: { nivel: number; texto: string } | null = null
    const ok = await executar(w => {
      const x = pedirAjuda(w, i.id)
      if (!x) return null
      h = { nivel: x.nivel, texto: x.texto }
      return { ok: true, estado: x.estado }
    })
    if (ok) setHint(h)
  }
  const erroUI = erro && <div role="alert" className="dir-notice">{erro} {!atual.current && <button className="btn sm" disabled={busy} onClick={() => setRetry(r => r + 1)}>Recarregar</button>}</div>
  if (i) {
    const story = historiaDe(i), node = nodeOf(i.def, i.run.no)
    const ComponenteDesafio = edge && story.lineFor(edge.id)?.modalidade === 'escrever' ? Etiqueta : Challenge
    const opts = options(i.def, i.run, props.recursos.inv, props.ctx)
    const visible = opts.filter(o => !o.bloqueio?.startsWith('já feito') && !(o.edge.assistida && opts.some(x => x.edge.id === o.edge.id.replace(/-ajuda$/, ''))))
    return <div className="dir-diary">
      <div className="dir-player-top"><button className="btn sm ghost" disabled={busy} onClick={voltar}>← Diário de Aventuras</button><span className="dir-badge">{ESTADO[i.estado]}</span></div>
      <div className="dir-player-intro"><p className="dir-eyebrow">{NATUREZA[i.natureza]} · {node.lugar}</p><h2 className="display">{i.def.titulo}</h2><p className="text-muted">{i.slots.pessoa.nome}</p>{i.natureza === 'misterio' && <p className="text-[12.5px] text-muted">Ficção do jogo · as fontes culturais têm classe própria.</p>}</div>
      {erroUI}
      {edge && story.lineFor(edge.id) ? <fieldset className="dir-fieldset" disabled={busy}>
        <ComponenteDesafio key={i.id + '/' + edge.id} edge={edge} line={story.lineFor(edge.id)!}
          states={props.statesOf(story.lineFor(edge.id)!.lingua)} hasHelp={opts.some(o => o.edge.id === edge.id + '-ajuda' && !o.bloqueio)}
          helpLevel={i.run.ajuda[i.run.no] || 0}
          onDone={(assisted, tentativas, unidades) => void go(i, assisted && opts.some(o => o.edge.id === edge.id + '-ajuda') ? edge.id + '-ajuda' : edge.id, { tentativas, unidades })}
          onBack={() => setEdge(null)} />
      </fieldset> : <>
        <div className="dir-goal"><b>Objetivo</b><p>{node.objetivo}</p></div>
        {hint && <p className="dir-notice"><b>Ajuda {hint.nivel}/5:</b> {hint.texto}</p>}
        <div className="grid gap-2">
          {visible.map(({ edge: e, bloqueio }) => <button key={e.id} className="btn text-left justify-start" disabled={busy || !!bloqueio} title={bloqueio || undefined}
            onClick={() => { setErro(''); if (story.lineFor(e.id) && e.desafio) setEdge(e); else void go(i, e.id) }}>
            <Icon n={e.desafio?.modalidade === 'ouvir' ? 'ear' : e.desafio?.modalidade === 'falar' ? 'chat' : e.desafio ? 'book' : 'door'} size={18} />
            <span>{e.texto}{bloqueio && <small className="block text-muted">{bloqueio}</small>}</span>
          </button>)}
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn sm" disabled={busy} onClick={() => void ajuda(i)}>Pedir ajuda</button>
          {i.run.checkpoint !== i.run.no && <button className="btn sm ghost" disabled={busy} onClick={() => void executar(w => voltarCheckpoint(w, i.id, dia))}>Voltar ao último ponto seguro</button>}
        </div>
      </>}
      <small role="status" className="text-muted">{busy ? 'Salvando…' : 'Sua escolha muda a história, não o patrimônio.'}</small>
    </div>
  }
  const recentes = [...estado.instancias].reverse()
  const ofertas = recentes.filter(i => i.estado === 'oferecida')
  const aceitas = recentes.filter(i => i.estado === 'aceita')
  const arquivos = recentes.filter(i => retomavel(i, dia))
  const encerradas = recentes.filter(i => ['concluida','recusada','falhou'].includes(i.estado) || i.estado === 'abandonada' && !retomavel(i, dia))
  const c = contexto(props.recursos)
  const ganchos = ganchosPendentes(estado)
  const bloqueio = (i: Instancia, cmd: Comando) => impedimento(estado, i, cmd, dia)
  const botao = (i: Instancia, cmd: Comando, texto: string, primaria = false) =>
    <button className={'btn sm' + (primaria ? ' dir-primary' : ' ghost')} disabled={busy || !!bloqueio(i, cmd)} title={bloqueio(i, cmd) || undefined} onClick={() => void comando(i, cmd)}>{texto}</button>
  const card = (i: Instancia) => {
    const fim = ultimaConsequencia(i)
    const estadoNome = i.recibos.at(-1)?.chave === 'expiracao' ? 'Resolvida na cidade' : ESTADO[i.estado]
    const paradeiro = c.paradeiros[i.slots.pessoa.id]
    const mudou = paradeiro && paradeiro !== i.slots.lugar.id
    const terminal = ['concluida','recusada','falhou'].includes(i.estado)
    const continuacao = fim?.gancho && estado.instancias.find(j => j.ganchoDe === `dir:${i.id}:${i.recibos.at(-1)?.chave}`)
    return <article key={i.id} className={'dir-card dir-' + i.estado} aria-label={i.def.titulo}>
      <div className="dir-card-top"><span className="dir-eyebrow">{NATUREZA[i.natureza]}</span><span className="dir-badge">{estadoNome}</span></div>
      <h3 className="display">{i.def.titulo}</h3>
      <p className="dir-location"><Icon n="person" size={15} /> {i.slots.pessoa.nome} <span>·</span> {i.slots.lugar.nome}</p>
      {!terminal && mudou && <p className="dir-now">Agora: {LUGARES[paradeiro]?.nome || paradeiro} (a situação continua acessível pelo diário).</p>}
      <p className="dir-tags">{TOM[i.tom]} · {MOD[i.modalidade]} · {DURACAO[i.duracao]} · {i.minutos} min</p>
      <p className="dir-summary">{i.resumo}</p>
      {!terminal && <>
        {i.estado === 'aceita' && <p className="dir-progress"><b>Próximo passo:</b> {nodeOf(i.def, i.run.no).objetivo}</p>}
        {i.estado !== 'aceita' && <details className="dir-details"><summary>Objetivos</summary><ul>{i.objetivos.map((o, n) => <li key={n}>{o}</li>)}</ul></details>}
        <p className="dir-pay"><b>Recompensa possível:</b> {[...new Set(i.alternativas.map(f => premios(i.desfechos[f].recompensa)))].join(' ou ')}</p>
      </>}
      {fim && <div className="dir-consequence"><b>{i.estado === 'abandonada' ? 'O que ficou:' : 'O que aconteceu:'}</b><p>{fim.texto}</p>
        {fim.recompensa && <p className="dir-pay"><b>Recompensa registrada:</b> {premios(fim.recompensa, true)}</p>}
        {fim.gancho && (continuacao ? <p className="dir-hook">Continuação no Diário: {continuacao.def.titulo} · {ESTADO[continuacao.estado]}</p> : <p className="dir-hook">Fio solto: {fim.gancho.texto}</p>)}
        {!fim.recompensa && terminal && <small className="text-muted">Sem perda de itens ou dinheiro.</small>}
      </div>}
      <OrigemDaAventura i={i} />
      {i.historico.length > 1 && <details className="dir-details"><summary>Histórico</summary>
        <ul>{i.historico.map((h, j) => <li key={j}>{diaPt(h.dia)} · {h.marco === 'passo' ? i.def.nos.flatMap(n => n.saidas).find(e => e.id === h.edge)?.texto || 'Escolha' : MARCO[h.marco]}{h.texto ? ' — ' + h.texto : ''}</li>)}</ul>
      </details>}
      {confirmando === i.id ? <div className="dir-confirm" role="alert">
        <b>Abandonar esta aventura?</b><p>{i.abandono.texto}</p><p>Você não perde itens, dinheiro nem o progresso.</p>
        <div className="dir-actions">{botao(i, 'abandonar', 'Confirmar abandono')}<button className="btn sm" disabled={busy} onClick={() => setConfirmando(null)}>Continuar aventura</button></div>
      </div> : <div className="dir-actions">
        {i.estado === 'oferecida' && <>{botao(i, 'aceitar', 'Aceitar', true)}{botao(i, 'recusar', 'Agora não')}{botao(i, 'arquivar', 'Arquivar')}</>}
        {i.estado === 'aceita' && <><button className="btn sm dir-primary" disabled={busy} onClick={() => { setPlaying(i.id); setEdge(null); setHint(null) }}>Jogar</button>{botao(i, 'arquivar', 'Arquivar')}<button className="btn sm ghost" disabled={busy} onClick={() => setConfirmando(i.id)}>Abandonar</button></>}
        {retomavel(i, dia) && <>{botao(i, 'retomar', 'Retomar', true)}{bloqueio(i, 'retomar') && <small className="text-muted">{bloqueio(i, 'retomar')}</small>}</>}
      </div>}
    </article>
  }
  return <div className="dir-diary" aria-busy={busy}>
    <header className="dir-banner">
      <div><p className="dir-eyebrow">Diário de Aventuras · {diaPt(dia)}</p><h2 className="display">Hoje em Freiburg</h2><p>Histórias surgem das pessoas, lugares e escolhas que você encontra. Aceite só o que despertar curiosidade.</p></div>
      <div className="dir-budget"><span><b>{ofertasNoDia(estado, dia)}/{MAX_OFERTAS_DIA}</b> ofertas de hoje</span><span><b>{totalAbertas(estado)}/{MAX_ABERTAS}</b> abertas</span></div>
    </header>
    {erroUI}
    {busy && <p role="status" className="text-muted text-[13px]">Salvando o Diário…</p>}
    {!!estado.visita?.novidades.length && <section className="dir-news"><h3 className="display">Desde a última visita</h3>
      <ul>{estado.visita.novidades.map((n, j) => <li key={j}>{n}</li>)}</ul></section>}
    <section className="dir-section" aria-label="Ofertas do dia">
      {ofertas.length ? <div className="dir-offers">{ofertas.map(card)}</div> : <p className="dir-empty">A cidade está tranquila por enquanto. Você pode revisitar uma aventura ou seguir explorando.</p>}
    </section>
    <section className="dir-section" aria-label="Em andamento"><h2 className="display">Em andamento <small>{aceitas.length}</small></h2>
      {aceitas.length ? aceitas.map(card) : <p className="dir-empty">As aventuras que você aceitar ficam aqui.</p>}</section>
    <section className="dir-section" aria-label="Arquivadas"><h2 className="display">Arquivadas <small>{arquivos.length}</small></h2>
      {arquivos.length ? arquivos.map(card) : <p className="dir-empty">Guarde uma história para quando tiver vontade de voltar.</p>}</section>
    {ganchos.length > 0 && <section className="dir-news"><h3 className="display">Fios que ficaram</h3>
      <ul>{ganchos.slice(0, 5).map(g => <li key={g.id}>{g.texto} <small>({g.prontoEm <= dia && (g.prontoNoDiaJogado ?? 0) <= props.recursos.bonds.dia ? 'a cidade já pode ter novidade' : 'em outra visita'})</small></li>)}</ul></section>}
    <section className="dir-section" aria-label="Encerradas"><h2 className="display">Encerradas <small>{encerradas.length}</small></h2>
      {encerradas.length ? (verMais ? encerradas : encerradas.slice(0, 6)).map(card) : <p className="dir-empty">Aqui ficarão as escolhas realizadas e suas consequências.</p>}
      {encerradas.length > 6 && <button className="btn sm ghost" onClick={() => setVerMais(x => !x)}>{verMais ? 'Ver só as recentes' : 'Ver todas as encerradas'}</button>}
    </section>
  </div>
}
