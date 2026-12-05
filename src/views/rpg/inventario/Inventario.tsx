import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp, L } from '../../../state'
import { norm } from '../../../lib/text'
import { byCode } from '../../../lib/languages'
import { WORLD_CATALOG, storyOf } from '../../../lib/rpg/stories'
import { count, type Inventory, type ItemDef } from '../../../lib/rpg/items'
import type { Provenance, Origin } from '../../../lib/rpg/provenance'
import { emptyCasa, lugaresDe, loadCasa, ondeEsta, reconciliar, type CasaState } from '../../../lib/rpg/casa'
import { CATEGORIAS, type FichaItem, type Termo } from '../../../lib/rpg/inventario/types'
import { COLECOES, colecoesDoItem, dataPt, descreverOrigem, fichaDe, nomeItem, npcNome, origensDoItem, textoNoNivel, type TipoOrigem } from '../../../lib/rpg/inventario/fichas'
import { acoesDoItem, agir, opDaAcao, viuInscricao, type Efeito } from '../../../lib/rpg/inventario/acoes'
import { historicoDoItem, type Historico } from '../../../lib/rpg/inventario/historico'
import { adicionarTermos, exporTermos } from '../../../lib/rpg/inventario/revisao'
import { cardDoTermo, chaveTermo, contextoDoTermo, type FonteTermo } from '../../../lib/rpg/inventario/termos'
import { CANECA, RECIBO } from '../../../lib/rpg/packs/objetos-freiburg'
import { itemDaLanterna, origemDaLanterna } from '../../../lib/rpg/packs/lanternaVida'
import { Icon } from '../../world3d/hud/icons'
import { TapText } from '../../WordSheet'
import { FiguraItem } from './FiguraItem'
import { ouvirObjeto } from './voz'
import { LinhaDoTempo, MinhaHistoria } from './Historico'
import './Inventario.css'

const CAT = WORLD_CATALOG
const buscaNorm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase()
const raridade = (d: ItemDef) => <span className={`inv-rarity inv-rarity-${d.raridade}`}>◆ {d.raridade === 'raro' ? 'Raro' : d.raridade === 'incomum' ? 'Incomum' : 'Comum'}</span>
function Selo({ ficha }: { ficha: FichaItem }) {
  return <span className={`inv-badge inv-badge-${ficha.categoria}`}>{CATEGORIAS[ficha.categoria]}</span>
}

interface Props {
  inv: Inventory
  inicial?: string
  onDireta?: () => void
  prov: Provenance
  hist: Historico
  avaliacao: number
  onEfeito?: (ef: Efeito) => boolean
}
export function Inventario({ inv, prov, hist, avaliacao, onEfeito, inicial, onDireta }: Props) {
  const [visao, setVisao] = useState<'objetos' | 'historia'>('objetos')
  const [busca, setBusca] = useState('')
  const [mostrarFiltros, setMostrarFiltros] = useState(false)
  const [categoria, setCategoria] = useState('')
  const [colecao, setColecao] = useState('')
  const [origem, setOrigem] = useState('')
  const [selecionado, setSelecionado] = useState<string | null>(inicial && count(inv, inicial) > 0 ? inicial : null)
  const [casa, setCasa] = useState<CasaState | null>(null)
  useEffect(() => { let on = true; void loadCasa().then(s => { if (on) setCasa(s) }); return () => { on = false } }, [])
  const casaAtual = reconciliar(casa || emptyCasa(), inv)
  const itens = Object.entries(inv.items).filter(([id, n]) => id !== 'euro' && n > 0).flatMap(([id, n]) => {
    const d = CAT.get(id)
    return d ? [{ d, n, f: fichaDe(d, prov[id]) }] : []
  })
  const filtrados = itens.filter(({ d, f }) => {
    const q = buscaNorm(busca.trim())
    return (!q || buscaNorm(`${nomeItem(d.id)} ${d.nome} ${d.glosa}`).includes(q)) &&
      (!categoria || f.categoria === categoria) &&
      (!colecao || (colecao === 'sem' ? !colecoesDoItem(d.id).length : colecoesDoItem(d.id).some(c => c.id === colecao))) &&
      (!origem || origensDoItem(d.id, prov[d.id], f, hist).has(origem as TipoOrigem))
  }).sort((a, b) => nomeItem(a.d.id).localeCompare(nomeItem(b.d.id), 'de'))
  const escolhido = selecionado ? CAT.get(selecionado) : undefined
  const voltar = () => setSelecionado(null)
  if (escolhido) return <Inspecao key={escolhido.id} d={escolhido} inv={inv} origem={prov[escolhido.id]} hist={hist}
    onDireta={onDireta} casa={casaAtual} casaPronta={!!casa} avaliacao={avaliacao} onVoltar={voltar} onEfeito={onEfeito && (ef => {
      const ok = onEfeito(ef)
      if (ok && ef.casa) setCasa(ef.casa)
      return ok
    })} />

  return <div className="inv-ui grid gap-3">
    <header className="inv-hero">
      <div><p className="inv-kicker">Aventura · Bolsa</p><h2 className="display inv-title">Seu inventário</h2><p className="text-muted text-[13px]">{itens.length} {itens.length === 1 ? 'tipo de objeto' : 'tipos de objeto'} · lembranças da sua jornada</p></div>
      <div className="inv-balance"><span className="inv-kicker">Carteira</span><b>€ {count(inv, 'euro')}</b></div>
    </header>
    <div className="inv-tabs seg" role="group" aria-label="Visão do inventário">
      <button aria-pressed={visao === 'objetos'} onClick={() => setVisao('objetos')}>Objetos</button>
      <button aria-pressed={visao === 'historia'} onClick={() => setVisao('historia')}>Minha história</button>
    </div>
    {visao === 'historia' ? <MinhaHistoria hist={hist} prov={prov} /> : <>
      <div className="inv-searchbar">
        <label className="inv-control inv-search">Buscar objeto<input type="search" placeholder="Nome ou significado…" value={busca} onChange={e => setBusca(e.target.value)} /></label>
        <button className="btn sm ghost inv-filter-toggle" aria-expanded={mostrarFiltros} aria-controls="inv-filtros" onClick={() => setMostrarFiltros(v => !v)}>Filtros{[categoria, colecao, origem].filter(Boolean).length ? ` · ${[categoria, colecao, origem].filter(Boolean).length}` : ''} {mostrarFiltros ? '−' : '+'}</button>
      </div>
      <div id="inv-filtros" className={`inv-filters ${mostrarFiltros ? 'inv-filters-open' : ''}`}>
        <label className="inv-control">Categoria<select aria-label="Categoria" value={categoria} onChange={e => setCategoria(e.target.value)}><option value="">Todas</option>{Object.entries(CATEGORIAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="inv-control">Coleção<select aria-label="Coleção" value={colecao} onChange={e => setColecao(e.target.value)}><option value="">Todas</option>{COLECOES.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}<option value="sem">Sem coleção</option></select></label>
        <label className="inv-control">Origem<select aria-label="Origem" value={origem} onChange={e => setOrigem(e.target.value)}><option value="">Todas</option><option value="evento">Evento</option><option value="quest">Quest</option><option value="loja">Loja</option><option value="outra">Outra / desconhecida</option></select></label>
      </div>
      <div className="flex items-center justify-between gap-2 text-[12.5px] text-muted"><span>{filtrados.length} de {itens.length} objetos</span>
        {(busca || categoria || colecao || origem) && <button className="underline" onClick={() => { setBusca(''); setCategoria(''); setColecao(''); setOrigem('') }}>Limpar filtros</button>}
      </div>
      {filtrados.length ? <div className="inv-grid">{filtrados.map(({ d, n, f }) => <button key={d.id} className="inv-tile" onClick={() => setSelecionado(d.id)}>
        <span className="inv-tile-art"><FiguraItem figura={f.figura} /></span><span className="inv-qty">{n}×</span>
        <span className="inv-name" lang={f.lingua}>{nomeItem(d.id)}</span><Selo ficha={f} />{raridade(d)}
        {d.protegido && <span className="text-[11px] text-muted">Item protegido</span>}
        {ondeEsta(casaAtual, d.id) && <span className="text-[11px] text-muted">Exposto em casa</span>}
      </button>)}</div> : <div className="card p-4 text-center"><Icon n="bag" size={32} /><p className="text-[14px] mt-2">{itens.length ? 'Nenhum objeto com esses filtros.' : 'Sua bolsa está vazia.'}</p><p className="text-muted text-[13px]">{itens.length ? 'Tente outra busca ou limpe os filtros.' : 'Passe nas Lojas, explore a Rua ou siga uma história do Diário.'}</p></div>}
      <p className="text-muted text-[12.5px]">Toque num objeto para escutar seu nome, explorar a história e escolher termos para a revisão.</p>
    </>}
  </div>
}

function Inspecao({ d, inv, origem, hist, casa, casaPronta, avaliacao, onVoltar, onEfeito, onDireta }: {
  d: ItemDef; inv: Inventory; origem?: Origin; hist: Historico; casa: CasaState; casaPronta: boolean; avaliacao: number; onVoltar: () => void; onEfeito?: Props['onEfeito']; onDireta?: () => void
}) {
  const { global } = useApp()
  const painel = useRef<HTMLElement>(null)
  useEffect(() => { painel.current?.closest('.hud-win-b')?.scrollTo({ top: 0 }) }, [])
  const f = fichaDe(d, origem), lang = f.lingua
  const nivel = global.langs[lang]?.level
  const texto = textoNoNivel(f, nivel)
  const fonte: FonteTermo = { itemId: d.id, nome: nomeItem(d.id), lingua: lang, lugar: origem?.lugar }
  const [traducao, setTraducao] = useState(false)
  const [glossario, setGlossario] = useState(false)
  const [ajuda, setAjuda] = useState(false)
  const [selecionados, setSelecionados] = useState<string[]>([])
  const [nota, setNota] = useState<string | null>(null)
  const [efeitoMsg, setEfeitoMsg] = useState<string | null>(null)
  const [semVoz, setSemVoz] = useState(false)
  const quantidade = count(inv, d.id)
  const itemHist = historicoDoItem(hist, d.id)
  const origemRecuperada = itemHist.find(l => l.entrou[d.id] && l.titulo)
  const emCasa = ondeEsta(casa, d.id)
  const lembrancaLanterna = itemDaLanterna(d.id)
  const origemNarrativa = origemDaLanterna(d.id, origem)
  const termos = f.termos
  const noIdioma = lang === global.current && !!L(lang)?.loaded
  // Inspecionar é exposição, não recuperação. O registro de ajuda é separado.
  useEffect(() => { if (noIdioma) exporTermos(lang, termos, fonte) }, [d.id, noIdioma])
  const pedirAjuda = () => {
    if (!ajuda) {
      setAjuda(true)
      if (noIdioma) exporTermos(lang, termos, fonte, true)
    }
  }
  const glossFor = useMemo(() => (w: string) => {
    const t = termos.find(t => norm(t.forma) === norm(w) || norm(t.lema) === norm(w))
    return t ? { w, lemma: t.lema, pt: t.glosa } : undefined
  }, [termos])
  const ouvir = (str: string) => {
    void ouvirObjeto(str, lang, nivel?.startsWith('A') ? 0.85 : 1).then(ok => setSemVoz(!ok))
  }
  const salvar = () => {
    const lista = termos.filter(t => selecionados.includes(chaveTermo(t)))
    const res = adicionarTermos(lang, lista, fonte, ajuda)
    const novos = res.filter(r => r.estado === 'novo').length
    const contextos = res.filter(r => r.estado === 'contexto').length
    const iguais = res.length - novos - contextos
    setNota([novos ? `${novos} ${novos === 1 ? 'termo guardado' : 'termos guardados'} na revisão.` : '', contextos ? `${contextos === 1 ? 'Já está na sua revisão; novo contexto anexado.' : contextos + ' contextos anexados a cards existentes.'}` : '', iguais ? 'Já está na sua revisão. Nenhum card duplicado.' : ''].filter(Boolean).join(' ') || 'A revisão desse idioma não está disponível.')
    setSelecionados([])
  }
  const cards = noIdioma ? L(lang).cards : []
  const jaSalvo = (t: Termo) => {
    const c = cardDoTermo(cards, t)
    if (!c) return null
    const cx = contextoDoTermo(c, t, fonte)
    return { desde: cx?.desde || c.created, mesmo: !!cx }
  }
  const procedencia = (
    <section className="inv-section">
      <h3 className="display">De onde veio</h3>
      <div className="card p-3 grid gap-2">
        {origemNarrativa ? <>
          <p className="text-[14px] leading-snug">{origemNarrativa}</p>
          <p className="text-[12px] text-muted">{dataPt(origem!.quando)} · {origem!.lugar}</p>
        </> : <p className="text-[14px]">{descreverOrigem(origem)}</p>}
        {!origem && <p className="text-muted text-[13px]">Origem no catálogo: {npcNome(d.origem)}.</p>}
        {!origem && origemRecuperada && <p className="text-[12.5px] text-muted">Pelo registro da operação: {[origemRecuperada.titulo, origemRecuperada.lugar, origemRecuperada.com && 'com ' + npcNome(origemRecuperada.com)].filter(Boolean).join(' · ')} (detalhes recuperados).</p>}
        {f.evento && !origem?.evento && <p className="text-[12.5px] text-muted">Lembrança temática de {f.evento === 'fasnet' ? 'Fasnet (desfile ou ensaio)' : 'Weihnachtsmarkt'}.</p>}
        {emCasa && <p className="text-[13px]">À vista em casa: {lugaresDe(casa).find(l => l.id === emCasa)?.glosa}.</p>}
        {colecoesDoItem(d.id).map(c => <p key={c.id} className="flex items-center gap-2 text-[13px]"><Icon n="star" size={16} /> Coleção: {c.nome}</p>)}
        {!lembrancaLanterna && !colecoesDoItem(d.id).length && <p className="text-[12.5px] text-muted">Sem coleção de montagem.</p>}
      </div>
    </section>
  )
  return <article ref={painel} className="inv-ui grid gap-4">
    <button className="btn sm ghost justify-self-start" onClick={onVoltar}>← Voltar aos objetos</button>
    <header className="inv-detail-head">
      <div className="inv-detail-art"><FiguraItem figura={f.figura} size={88} /></div>
      <div className="min-w-0 grid gap-1"><div className="flex flex-wrap gap-1 items-center"><Selo ficha={f} />{raridade(d)}</div>
        <h2 className="display" lang={lang}>{nomeItem(d.id)}</h2><p className="text-muted text-[12.5px]">{quantidade ? `${quantidade}× em sua posse` : 'Não está mais na sua posse'}{d.unico ? ' · peça única' : ''}{d.protegido ? ' · protegida' : ''}</p>
        <button className="btn sm ghost justify-self-start" onClick={() => ouvir(nomeItem(d.id))}><Icon n="sound" size={16} /> Ouvir nome</button>
      </div>
    </header>

    {lembrancaLanterna && procedencia}

    <section className="card p-3 inv-section">
      <div className="flex flex-wrap items-center justify-between gap-1"><h3 className="display">O que é</h3><span className="text-[11.5px] text-muted">{byCode(lang).pt || lang} · {texto === f.B1 && f.B1 !== f.A1 ? 'B1+' : 'A0–A2'}</span></div>
      {lang === global.current ? <div onClickCapture={e => { if ((e.target as HTMLElement).classList?.contains('w')) pedirAjuda() }} onKeyDownCapture={e => { if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).classList?.contains('w')) pedirAjuda() }}>
        <TapText text={texto.texto} glossFor={glossFor} className="text-[17px] leading-relaxed" />
      </div> : <p className="font-read text-[17px]" lang={lang}>{texto.texto}</p>}
      <div className="flex flex-wrap gap-2">
        <button className="btn sm" onClick={() => ouvir(texto.texto)}><Icon n="sound" size={16} /> Ouvir descrição</button>
        <button className="btn sm ghost" aria-expanded={traducao} onClick={() => { if (!traducao) pedirAjuda(); setTraducao(!traducao) }}>{traducao ? 'Ocultar tradução' : 'Mostrar tradução'}</button>
      </div>
      {semVoz && <p className="text-muted text-[12.5px]" role="status">Áudio indisponível agora. Você pode continuar lendo.</p>}
      {traducao && <div className="inv-note text-[13.5px]"><b>{d.glosa}</b><p className="mt-1">{texto.pt}</p></div>}
      {ajuda && <span className="text-[12px] text-muted">Ajuda consultada · sem nota de revisão</span>}
      {d.id === CANECA && viuInscricao(inv) && <div className="inv-note"><p className="inv-kicker">Descoberta com a lupa</p><b lang="de">Freiburg · Rathausplatz</b><p className="text-[13px]">Uma pequena inscrição no fundo da caneca.</p></div>}
      {f.cultura && <details onToggle={e => { if (e.currentTarget.open) pedirAjuda() }}><summary className="cursor-pointer font-semibold">Contexto cultural e variantes</summary><p className="mt-2 text-[13.5px]">{f.cultura}</p>
        {f.variantes?.map(v => <p className="text-[13px] mt-1" key={v.forma}><b lang={lang}>{v.forma}</b> — {v.nota}</p>)}
        {f.fonteCultural && <a className="underline text-[12px] mt-1 inline-block" href={f.fonteCultural} target="_blank" rel="noreferrer">Referência cultural</a>}
      </details>}
    </section>

    {!lembrancaLanterna && procedencia}

    <section className="inv-section">
      <h3 className="display">Termos deste objeto</h3>
      {termos.length ? <>
        <p className="text-[13px] text-muted">{lembrancaLanterna ? 'Quer guardar alguma palavra ou frase junto com a lembrança? É opcional: a aventura continua do mesmo jeito.' : 'Selecione o que quer lembrar depois. Ler ou comprar não significa que aprendeu; guardar cria uma oportunidade de revisão.'}</p>
        {!noIdioma && <div className="inv-note">Esta ficha é de {byCode(lang).pt || lang}. Abra esse idioma para guardar os termos na revisão correspondente.</div>}
        <button className="btn sm ghost justify-self-start" aria-expanded={glossario} onClick={() => { if (!glossario) pedirAjuda(); setGlossario(!glossario) }}>{glossario ? 'Ocultar glossário' : 'Mostrar glossário'}</button>
        <div className="grid gap-2">{termos.map(t => {
          const chave = chaveTermo(t), salvo = jaSalvo(t)
          return <label className="inv-term" key={chave}><input type="checkbox" disabled={!noIdioma} checked={selecionados.includes(chave)} onChange={e => setSelecionados(s => e.target.checked ? [...s, chave] : s.filter(x => x !== chave))} />
            <span><b lang={lang}>{t.forma}</b>{glossario && <span className="text-muted text-[13px]"> · {t.glosa}</span>}
              <span lang={lang} className="block font-read text-[14px] mt-0.5">{t.frase}</span>
              {glossario && <span className="block text-muted text-[12.5px]">{t.traducao}</span>}
              {t.fonte && <span className="block text-muted text-[11.5px]">{t.fonte.tipo === 'gravacao' ? 'Gravação' : t.fonte.tipo === 'recibo' ? 'Recibo' : 'Fala'} · {storyOf(t.fonte.quest, 'A0')?.def.titulo.split(' · ').at(-1) || t.fonte.quest}</span>}
              {salvo && <span className="block inv-term-saved">{salvo.mesmo ? 'Na revisão desde ' : 'Já está na sua revisão desde '}{new Date(salvo.desde).toLocaleDateString('pt-BR')}{!salvo.mesmo && ' · selecione para anexar este contexto'}</span>}
            </span>
          </label>
        })}</div>
        <button className="btn justify-center" disabled={!selecionados.length || !noIdioma} onClick={salvar}><Icon n="cards" size={18} /> Guardar na revisão{selecionados.length ? ` (${selecionados.length})` : ''}</button>
        {nota && <p className="inv-note text-[13px]" role="status">{nota}</p>}
        {termos.some(t => t.fonte) && <p className="text-[12px] text-muted">{lembrancaLanterna ? 'O que guardar entra em Cards, sem nota. Depois da primeira revisão, podem voltar numa conversa quando vencerem.' : 'As cartas novas entram em Cards. Após a primeira revisão, o FSRS decide quando voltam a vencer; uma conversa futura pode reencontrar o que você guardou.'}</p>}
        {onDireta && termos.some(t => t.fonte && jaSalvo(t)?.mesmo) && <button className="btn sm ghost justify-self-start" onClick={onDireta}>Abrir Cards</button>}
      </> : <p className="text-muted text-[13px]">{lembrancaLanterna ? 'Uma lembrança para guardar, sem nada a estudar aqui. Você pode ouvir seu nome.' : 'Este objeto antigo ainda não tem termos curados. Você pode ouvir seu nome e consultar a procedência.'}</p>}
    </section>

    <section className="inv-section">
      <h3 className="display">O que fazer com ele</h3>
      <p className="text-[13.5px]">{f.funcao}</p>
      {!quantidade ? <p className="text-[13px] text-muted">Este objeto já saiu da sua bolsa. A história fica abaixo.</p> : !onEfeito || !casaPronta ? <p className="text-muted text-[13px]">{casaPronta ? 'Somente consulta.' : 'Carregando ações…'}</p> :
        <div className="inv-actions">{acoesDoItem(inv, CAT, d.id, casa, avaliacao).map(o => <div key={`${o.acao}:${o.lugar || ''}`} className="inv-action">
          <button className={'btn sm' + (o.motivo ? ' ghost' : '')} disabled={!!o.motivo} onClick={() => {
            const ef = agir(inv, CAT, casa, d.id, o, opDaAcao(inv, d.id, o.acao), new Date(), avaliacao)
            if (onEfeito(ef)) setEfeitoMsg(ef.mensagem || 'Feito.')
            else if (ef.resultado.ok === false) setEfeitoMsg(ef.resultado.motivo)
          }}>{o.titulo}</button>
          {(o.motivo || o.detalhe) && <p className="text-[11.5px] text-muted px-1">{o.motivo || o.detalhe}</p>}
        </div>)}</div>}
      {efeitoMsg && <p className="inv-note" role="status">{efeitoMsg}</p>}
    </section>

    {d.id === RECIBO && <section className="card p-3 inv-section">
      <h3 className="display">Seus recibos</h3>
      {itemHist.filter(l => l.acao === 'comprar' && l.saiu.euro).slice().reverse().map(l => <div key={l.id} className="border rounded-lg p-2 text-[13px]">
        <p><b>{l.lugar}</b> · {l.quando && dataPt(l.quando)}</p>
        {Object.entries(l.entrou).filter(([id]) => id !== RECIBO).map(([id, n]) => <p key={id} lang="de">{n}× {nomeItem(id)}</p>)}
        {l.detalhe && <p className="text-muted">{l.detalhe}</p>}
        <p lang="de" className="font-semibold">Summe: € {l.saiu.euro} · bar</p>
      </div>)}
    </section>}
    <section className="inv-section"><h3 className="display">Histórico do objeto</h3><LinhaDoTempo hist={itemHist} /></section>
  </article>
}
