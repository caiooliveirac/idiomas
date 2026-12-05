// Aba Bolsa (frente "coleções, loot e economia"): a ronda pela cidade, a feira, os álbuns e a bolsa.
// As regras moram em src/lib/rpg/economia.ts e o conteúdo em src/lib/rpg/packs/loot.ts; esta tela só desenha.
// Ler resolve a ação (placa, vitrine, aviso, proposta do colecionador); a evidência vai para o log W01 como
// roleplay_turn 'done', sem XP (D-84/D-91), independente só na 1ª tentativa sem tradução.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../../world3d/hud/icons'
import { app } from '../../../state'
import { speak } from '../../../lib/claude'
import { logEvent } from '../../../lib/events'
import { TapText } from '../../WordSheet'
import { glossForLine } from '../../../lib/rpg/curriculum'
import { count, type Inventory, type OpResult } from '../../../lib/rpg/items'
import { shuffled } from '../../../lib/rpg/pilotLines'
import { WORLD_CATALOG, WORLD_NPCS } from '../../../lib/rpg/stories'
import { registrar, type Origin, type Provenance } from '../../../lib/rpg/provenance'
import { efetivos, nivel, SKILLS, type SkillLog } from '../../../lib/rpg/skills'
import { bonusClasse, type Classe } from '../../../lib/rpg/classes'
import { loadClasse } from '../../../lib/rpg/bancadaSave'
import {
  acharChave, bancaDoDia, chaveDevolvida, colecoes, comprado, comprar, deixarKiste, devolverChave, escondidoAberto, fotografar,
  kisteDoDia, kisteFeita, montarColecao, oferta, pegarKiste, treinar, trocar, trocou, vendaveis, vender, fallerDoDia,
  colher, comprarPapel, comprarPassagem, correio, naFranca, naPrensa, papelDoLivro, prensar, prontaEm, repetidoDaGreta, retirar,
  anuncioDoDia, atender, atendeu, servem,
  grabbelDoDia, grabbelFeito, grabbeln, descartavelPorAvaliacao,
  berthierNaFeira, encomendaCompleta, encomendaEntregue, entregarEncomenda,
  comprarTroedel, comprouTroedel, falaDoFecho, pechinchar, precoCombinado, troedelDoDia, responderFala, falasFeitas, acertosDoDia,
} from '../../../lib/rpg/economia'
import { BERTHIER_FIM, ENCOMENDAS } from '../../../lib/rpg/packs/loot-berthier'
import { PRECO_GRABBEL } from '../../../lib/rpg/packs/loot-stempel'
import { PAPEL, PASSAGEM, PLANTAS, PRECO_PAPEL, fresca, prensada, type Planta } from '../../../lib/rpg/packs/loot-herbario'
import { AVISO_CHAVE, GRETA_FIM, LOOT_SPOTS, MOSAICOS, MOSAICO_ESCONDIDO, POSTAIS, fallerFala, type LootFala } from '../../../lib/rpg/packs/loot'

import { Inventario } from '../inventario/Inventario'
import { Lojas } from '../inventario/Lojas'
import type { RegistroPosse } from '../inventario/useHistorico'
import { saveCasa } from '../../../lib/rpg/casa'
import { flushDelayed } from '../../../lib/store'
import type { AcaoHistorico, ContextoPosse, Efeito } from '../../../lib/rpg/inventario/acoes'

const CAT = WORLD_CATALOG
const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const spotNome = (id: string) => LOOT_SPOTS.find(s => s.id === id)?.nome || id
const glosa = (id: string) => CAT.get(id)?.glosa || id
const semIsso = (t: string) => t.replace(/^Isso: /, '')

export interface BagProps {
  inv: Inventory
  registro: RegistroPosse
  inspecionar?: string
  onDireta?: () => void
  prov?: Provenance
  skills?: SkillLog
  /** grava inventário, procedência e skills (a Aventura salva) */
  onChange?: (inv: Inventory, prov: Provenance, skills: SkillLog) => void
  /** um NPC guarda um fato (bonds.lembrar) */
  onLembrar?: (npc: string, fato: string) => void
}

type Sub = 'rua' | 'feira' | 'lojas' | 'albuns' | 'bolsa'
type Open = { key: string; fala: LootFala; lingua?: 'de' | 'fr'; then: (assistida: boolean, tentativas: number, escolha: number) => void; tentativa?: (certa: boolean) => void; umaVez?: boolean; riscada?: number | null }

export function Bag({ inv, prov = {}, skills = {}, onChange, onLembrar, registro, inspecionar, onDireta }: BagProps) {
  const [sub, setSub] = useState<Sub>(inspecionar || !onChange ? 'bolsa' : 'rua')
  const [open, setOpen] = useState<Open | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [lidoFaller, setLidoFaller] = useState<string | null>(null)
  const [lidoAviso, setLidoAviso] = useState(false)
  const [lidoAnuncio, setLidoAnuncio] = useState<string | null>(null)
  const [lidasEnc, setLidasEnc] = useState<string[]>([])
  // traduzir ou tocar numa palavra da placa conta como ajuda: a leitura sai como assistida
  const [kisteAjuda, setKisteAjuda] = useState(false)
  const { hist, registrar: registrarPosse } = registro
  const [cidade, setCidade] = useState<'de' | 'fr'>('de')
  const dia = hoje()
  // Avaliação efetiva: nível das ações + lupa (equipamento) + ofício de aprendiz, como na bancada
  const [classe, setClasse] = useState<Classe | null>(null)
  useEffect(() => {
    loadClasse().then(setClasse).catch(() => {})
    const f = (e: Event) => setClasse((e as CustomEvent).detail)
    window.addEventListener('idiomas:rpg-classe', f)
    return () => window.removeEventListener('idiomas:rpg-classe', f)
  }, [])
  const ef = efetivos(skills, inv.items, classe ? bonusClasse(classe) : {})
  const aval = ef.avaliacao || 0
  const barg = ef.barganha || 0

  // aplica uma operação, registra a procedência do que chegou e conta a ação para as skills
  const apply = (r: OpResult, origem: { lugar: string; com?: string }, treino?: { chave: string; skills: string[] }, okMsg?: string, contexto?: ContextoPosse, origemCompleta?: Origin) => {
    if (r.ok === false) { setMsg(r.motivo); return false }
    if (r.repetida) return true
    if (!onChange || !hist) return false
    const o = origemCompleta || { quando: dia, lugar: origem.lugar, regiao: 'de-altstadt', quest: 'loot', titulo: 'Achados de Freiburg', com: origem.com }
    const pv = registrar(prov, inv, r.inv, CAT, o)
    let sk = skills
    if (treino) {
      sk = treinar(skills, treino.chave, treino.skills)
      const subiu = SKILLS.filter(x => nivel(sk, x.id) > nivel(skills, x.id))
      if (subiu.length) okMsg = `${okMsg ? okMsg + ' ' : ''}${subiu.map(x => `${x.nome} subiu para ${nivel(sk, x.id)}.`).join(' ')}`
    }
    onChange(r.inv, pv, sk)
    const id = r.inv.ops[r.inv.ops.length - 1] || ''
    const acao: AcaoHistorico = id.startsWith('loot:venda:') ? 'vender' :
      id.startsWith('loot:compra:') ? 'comprar' : id.startsWith('loot:troca:') ? 'trocar' :
      id === 'loot:chave:devolver' ? 'entregar' : id.startsWith('montar:') ? 'usar' : 'obter'
    registrarPosse(inv, r.inv, contexto || { ...o, acao }, pv)
    const ganho = Object.entries(r.inv.items).map(([id, n]) => [id, n - count(inv, id)] as const).filter(([, d]) => d > 0)
    setMsg([okMsg, ganho.length ? 'Você recebeu: ' + ganho.map(([id, d]) => id === 'euro' ? `${d} €` : `${d > 1 ? d + '× ' : ''}${glosa(id)}`).join(', ') + '.' : ''].filter(Boolean).join(' ') || null)
    return true
  }
  const aplicarEfeito = (ef: Efeito) => {
    if (ef.resultado.ok === false) { setMsg(ef.resultado.motivo); return false }
    if (ef.resultado.repetida || !onChange || !hist) return false
    if (ef.casa) saveCasa(ef.casa)
    const treino = ef.contexto.acao === 'vender' && ef.contexto.item ? { chave: `loot:venda:${ef.contexto.item}`, skills: ['avaliacao'] } : undefined
    const ok = apply(ef.resultado, ef.contexto, treino, ef.mensagem, ef.contexto, ef.origem)
    if (ok && ef.lembrar) { onLembrar?.(ef.lembrar.npc, ef.lembrar.fato); flushDelayed() }
    if (ok) setMsg(null) // a ficha e a loja apresentam a confirmação junto à ação
    return ok
  }
  const evid = (key: string, assistida: boolean, tentativas: number, lingua: 'de' | 'fr' = 'de') => logEvent({
    kind: 'roleplay_turn', result: 'done', modality: 'read', src: 'rpg', item: `loot/${key}`, hints: assistida ? 1 : 0,
    meta: { rpg: 'loot', tipo: !assistida && tentativas === 1 ? 'independente' : 'assistida', tentativas, unidades: '' },
  }, lingua)

  // pechinchar no Trödelstand: três falas seguidas. Cada fala grava no primeiro clique se saiu de primeira
  // (economia.responderFala); os callbacks leem o inventário e o apply da renderização mais recente.
  const atual = useRef({ inv, apply })
  atual.current = { inv, apply }
  const fecharPechincha = () => {
    const { inv: i, apply: ap } = atual.current
    const t = troedelDoDia(dia, i), n = acertosDoDia(i, dia), f = falaDoFecho(t, n, barg)
    ap(pechinchar(i, dia, barg, CAT), { lugar: 'Stühlinger Kirchplatz' }, n >= 2 ? { chave: `loot:troedel:${t.item}`, skills: ['barganha'] } : undefined, `„${f.de}" (${f.pt})`)
  }
  const pechincha = (passo: number) => {
    if (passo > 2) return fecharPechincha()
    const t = troedelDoDia(dia, inv)
    setOpen({ key: `troedel/${dia}/${passo}`, fala: { ...t.passos[passo], quem: `O Trödler, fala ${passo + 1} de 3` },
      tentativa: certa => { const r = responderFala(atual.current.inv, dia, passo, certa, CAT); if (r.ok && !r.repetida) onChange?.(r.inv, prov, skills) },
      then: () => pechincha(passo + 1) })
  }

  if (!hist) return <p className="text-muted">Abrindo a bolsa…</p>
  if (open) return <LootChallenge key={open.key} fala={open.fala} lingua={open.lingua || 'de'} onTentativa={open.tentativa} umaVez={open.umaVez} riscada={open.riscada} onBack={() => setOpen(null)} onDone={(a, t, e) => { evid(open.key, a, t, open.lingua); setOpen(null); open.then(a, t, e) }} />

  const euros = count(inv, 'euro')
  const k = kisteDoDia(dia)
  const banca = bancaDoDia(dia)
  const faller = fallerDoDia(dia)
  const mosaicos = escondidoAberto(inv) ? [...MOSAICOS, MOSAICO_ESCONDIDO] : MOSAICOS
  const cols = colecoes(inv)
  const temChave = count(inv, 'loot-schluessel') > 0
  const plantaFeita = (p: Planta) => count(inv, fresca(p.id)) > 0 || count(inv, prensada(p.id)) > 0 || inv.ops.includes(`loot:colher:${p.id}`) || inv.ops.includes(`loot:correio:${p.id}`) || count(inv, 'loot-herbarium') > 0
  const plantaBtn = (p: Planta) => plantaFeita(p)
    ? <p key={p.id} className="flex gap-2 items-baseline text-[14px]"><Icon n="check" size={15} />{p.lugar}: {p.pt} ({p.nome})</p>
    : <button key={p.id} className="btn justify-start text-left" onClick={() => setOpen({ key: `planta/${p.id}`, fala: p.guia, lingua: p.lingua, then: () => apply(colher(inv, p.id, dia, CAT), { lugar: p.lugar }, { chave: `loot:planta:${p.id}`, skills: ['investigacao'] }, 'Na bolsa, fresquinha. Agora ela precisa ir para a prensa (aba Álbuns).') })}>
      <Icon n="tree" size={18} /><span>{p.lugar}: procurar: {p.nome}<span className="block text-[12.5px] text-muted">ler o guia de campo {p.lingua === 'fr' ? 'em francês' : 'em alemão'} e achar a planta</span></span>
    </button>

  return (
    <div className="grid gap-3">
      {onChange && <div className="seg inv-bag-tabs" style={{ overflowX: 'auto', whiteSpace: 'nowrap', maxWidth: '100%' }}>
        <button aria-pressed={sub === 'rua'} onClick={() => { setSub('rua'); setMsg(null) }}>Rua</button>
        <button aria-label="Feira e antiquário" aria-pressed={sub === 'feira'} onClick={() => { setSub('feira'); setMsg(null) }}><span className="inv-feira-desktop">Feira e antiquário</span><span className="inv-feira-mobile">Feira</span></button>
        <button aria-pressed={sub === 'lojas'} onClick={() => { setSub('lojas'); setMsg(null) }}>Lojas</button>
        <button aria-pressed={sub === 'albuns'} onClick={() => { setSub('albuns'); setMsg(null) }}>Álbuns{cols.some(c => c.completa && count(inv, c.def.produto) === 0 && !inv.ops.includes(`montar:${c.def.id}`)) ? ' ·' : ''}</button>
        <button aria-pressed={sub === 'bolsa'} onClick={() => { setSub('bolsa'); setMsg(null) }}>Inventário</button>
      </div>}
      {msg && <p className="text-[14px] rounded-lg px-3 py-2 border" role="status">{msg}</p>}

      {sub === 'rua' && onChange && <div className="flex flex-wrap gap-2">
        <button className="btn sm" aria-pressed={cidade === 'de'} onClick={() => setCidade('de')}>Freiburg</button>
        <button className="btn sm" aria-pressed={cidade === 'fr'} onClick={() => setCidade('fr')}>Saint-Claire (França)</button>
      </div>}

      {sub === 'rua' && cidade === 'fr' && <>
        {!naFranca(inv, dia) ? <section className="card p-3 grid gap-2">
          <h3 className="display text-[17px]">Freiburg Hauptbahnhof</h3>
          <p className="text-[14px]">O trem regional atravessa o Reno até Saint-Claire. A passagem de ida e volta vale para hoje, e a volta está garantida.</p>
          <button className="btn justify-self-start" disabled={euros < PASSAGEM} onClick={() => apply(comprarPassagem(inv, dia, CAT), { lugar: 'Freiburg Hauptbahnhof' }, undefined, 'Boa viagem! Bienvenue à Saint-Claire.')}><Icon n="map" size={18} /> Comprar ida e volta · {PASSAGEM} €</button>
          {euros < PASSAGEM && <p className="text-[12.5px] text-muted">Sem dinheiro para o trem? O Herr Faller conhece a florista de lá e pode encomendar a planta pelo correio (aba Feira).</p>}
        </section> : <>
          <p className="text-[13px] text-muted">Saint-Claire · hoje. O trem de volta sai quando você quiser.</p>
          <section className="grid gap-2">
            <h3 className="display text-[17px]">Plantas de inverno de Saint-Claire</h3>
            {PLANTAS.filter(p => p.lingua === 'fr').map(plantaBtn)}
          </section>
        </>}
      </>}

      {sub === 'rua' && cidade === 'de' && <>
        <p className="text-[13px] text-muted">Freiburg, cidade velha · hoje. O que está na rua muda todo dia; volte amanhã.</p>
        <section className="card p-3 grid gap-2">
          <h3 className="display text-[17px]">Uma caixa na calçada · {spotNome(k.spot)}</h3>
          {kisteFeita(inv, dia) ? <p className="text-[14px] text-muted">Você já passou pela caixa de hoje. Amanhã aparece outra, em outra rua.</p> : <>
            <p className="text-[14px]">Dentro: {k.item ? glosa(k.item) : 'coisas variadas'}. Uma placa de papelão diz:</p>
            <Placa texto={k.schild} traducao={k.schildPt} onAjuda={() => setKisteAjuda(true)} />
            <div className="flex flex-wrap gap-2">
              <button className="btn" onClick={() => {
                if (k.livre) { if (apply(pegarKiste(inv, dia, CAT), { lugar: spotNome(k.spot) })) evid(`kiste/${dia}`, kisteAjuda, 1) }
                else { apply(deixarKiste(inv, dia, CAT), { lugar: spotNome(k.spot) }); setMsg(`Uma moradora aparece na janela: „Hallo! Das ist nicht zu verschenken!" (Ei, isso não é para doar!) Você devolve tudo. ${semIsso(k.porque[1])}`) }
              }}><Icon n="bag" size={18} /> Pegar</button>
              <button className="btn ghost" onClick={() => {
                apply(deixarKiste(inv, dia, CAT), { lugar: spotNome(k.spot) })
                if (k.livre) setMsg(`Era de graça. ${semIsso(k.porque[0])} Amanhã tem outra caixa.`)
                else { evid(`kiste/${dia}`, kisteAjuda, 1); setMsg(`Boa leitura. ${semIsso(k.porque[1])}`) }
              }}>Deixar</button>
            </div>
          </>}
        </section>

        <section className="card p-3 grid gap-2">
          <h3 className="display text-[17px]">Gerberau, junto ao Bächle</h3>
          {chaveDevolvida(inv) ? <p className="text-[14px] text-muted">A água corre limpa. As chaves já voltaram para a Frau Pfaff.</p>
            : temChave ? <>
              <p className="text-[14px]">Você está com um molho de chaves de chaveiro vermelho. Na porta da padaria da Münsterplatz há um aviso.</p>
              {!lidoAviso ? <button className="btn justify-start" onClick={() => setOpen({ key: 'chave/aviso', fala: AVISO_CHAVE, then: () => setLidoAviso(true) })}><Icon n="book" size={18} /> Ler o aviso da padaria</button>
                : <button className="btn justify-start" onClick={() => { if (apply(devolverChave(inv, CAT), { lugar: 'Bäckerei Pfaff', com: 'loot-frau-pfaff' }, undefined, '„Meine Schlüssel! Danke!" A Frau Pfaff paga o Finderlohn.')) onLembrar?.('loot-frau-pfaff', 'loot-chaves') }}><Icon n="door" size={18} /> Entregar as chaves na padaria</button>}
            </> : <>
              <p className="text-[14px]">Algo brilha no fundo do riacho estreito: um molho de chaves.</p>
              <button className="btn justify-start" onClick={() => apply(acharChave(inv, CAT), { lugar: 'Gerberau, no Bächle' })}><Icon n="bag" size={18} /> Pegar as chaves (cuidado para não pisar no Bächle)</button>
            </>}
        </section>

        <section className="grid gap-2">
          <h3 className="display text-[17px]">Mosaicos da calçada</h3>
          <p className="text-[13px] text-muted">Em Freiburg, muitas lojas têm na calçada um mosaico de pedrinhas com o símbolo do ofício. Às vezes a loja mudou, e a vitrine conta a história.</p>
          {mosaicos.map(m => count(inv, m.item) > 0 || (count(inv, 'loot-mosaik-heft') > 0 && m !== MOSAICO_ESCONDIDO)
            ? <p key={m.item} className="flex gap-2 items-baseline text-[14px]"><Icon n="check" size={15} />{spotNome(m.spot)}: {m.glosa}</p>
            : <button key={m.item} className="btn justify-start text-left" onClick={() => setOpen({ key: `mosaico/${m.item}`, fala: m.fala, then: () => apply(fotografar(inv, m.item, CAT), { lugar: spotNome(m.spot) }, { chave: `loot:mosaico:${m.item}`, skills: ['investigacao'] }, 'Foto tirada para o caderno.') })}>
              <Icon n="map" size={18} /><span>{m === MOSAICO_ESCONDIDO ? 'Lado sul do Münster: um mosaico que quase ninguém vê' : `${spotNome(m.spot)}: um mosaico na calçada`}<span className="block text-[12.5px] text-muted">ler a vitrine e fotografar</span></span>
            </button>)}
        </section>

        <section className="grid gap-2">
          <h3 className="display text-[17px]">Plantas de inverno para o herbário</h3>
          <p className="text-[13px] text-muted">Com o guia de campo na mão: reconheça a planta, leve uma amostra, prense por um dia. Duas delas só crescem em Saint-Claire.</p>
          {PLANTAS.filter(p => p.lingua === 'de').map(plantaBtn)}
        </section>
      </>}

      {sub === 'feira' && <>
        <section className="card p-3 grid gap-2">
          <h3 className="display text-[17px]">Papelaria · Bertoldstraße</h3>
          <p className="text-[14px]">Löschpapier, a folha que seca a planta na prensa: {PRECO_PAPEL} € cada. Você tem {count(inv, PAPEL)}.</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn" disabled={euros < PRECO_PAPEL} onClick={() => apply(comprarPapel(inv, CAT), { lugar: 'papelaria' })}><Icon n="bag" size={18} /> Comprar uma folha · {PRECO_PAPEL} €</button>
            {count(inv, 'loot-kochbuch') > 0 && <button className="btn ghost" onClick={() => apply(papelDoLivro(inv, CAT), { lugar: 'em casa' }, undefined, 'As páginas grossas do livro velho servem bem na prensa.')}>Usar o livro de receitas velho (3 folhas)</button>}
          </div>
        </section>

        <section className="card p-3 grid gap-2">
          <h3 className="display text-[17px]">Banca da Frau Wössner · Augustinerplatz</h3>
          <p className="text-[13px] text-muted">Hoje ela tem estes postais da mesma letra, assinados "Greta". Amanhã serão outros.</p>
          {banca.map(o => {
            const p = POSTAIS.find(x => x.item === o.item)!
            const ja = comprado(inv, dia, o.item)
            return <button key={o.item} className="btn justify-start text-left" disabled={ja || euros < o.preco}
              onClick={() => apply(comprar(inv, dia, o.item, CAT), { lugar: 'banca da Frau Wössner', com: 'loot-frau-woessner' })}>
              <Icon n="bag" size={18} /><span>Postal: {p.pt.slice(2)} · {o.preco} €{count(inv, o.item) > 0 ? <span className="block text-[12.5px] text-muted">você já tem {count(inv, o.item)}</span> : null}
                {ja ? <span className="block text-[12.5px] text-muted">comprado hoje</span> : euros < o.preco ? <span className="block text-[12.5px] text-muted">dinheiro insuficiente: venda algo ao Herr Brandt ou procure nas caixas da rua</span> : null}</span>
            </button>
          })}
          <div className="grid gap-1 mt-1">
            <p className="text-[14px]"><b>Caixa de envelopes velhos</b> · {PRECO_GRABBEL} € por tentativa, uma por dia. Um tem carimbo especial.</p>
            {grabbelFeito(inv, dia) ? <p className="text-[13.5px] text-muted">Você já tirou o envelope de hoje. Amanhã ela traz outros três.</p>
              : <button className="btn justify-start text-left" disabled={euros < PRECO_GRABBEL} onClick={() => setOpen({ key: `grabbel/${dia}`, fala: grabbelDoDia(dia).fala, umaVez: true, riscada: descartavelPorAvaliacao(aval),
                  // a escolha grava (e cobra) no primeiro clique, antes de revelar a resposta: sair da tela não desfaz
                  tentativa: certa => { const { inv: i, apply: ap } = atual.current; ap(grabbeln(i, dia, certa ? 0 : 1, CAT), { lugar: 'banca da Frau Wössner', com: 'loot-frau-woessner' }, certa ? { chave: `loot:grabbel:${grabbelDoDia(dia).especial.item}`, skills: ['avaliacao'] } : undefined, certa ? '„Gutes Auge!" (Bom olho!)' : '„Nächstes Mal vielleicht." (Quem sabe na próxima.)') },
                  then: () => {} })}>
                <Icon n="scroll" size={18} /><span>Ler os carimbos e tirar um envelope<span className="block text-[12.5px] text-muted">{euros < PRECO_GRABBEL ? 'falta 1 €' : 'só vale a primeira escolha'}</span></span>
              </button>}
          </div>
        </section>

        {(() => {
          const t = troedelDoDia(dia, inv)
          const combinado = precoCombinado(inv, dia)
          const preco = combinado ?? t.preco
          return <section className="card p-3 grid gap-2">
            <h3 className="display text-[17px]">Trödelstand · Stühlinger Kirchplatz</h3>
            {comprouTroedel(inv, dia) ? <p className="text-[14px] text-muted">„Viel Spaß damit!" Amanhã ele traz outra coisa.</p> : <>
              <p className="text-[14px]">Um senhor de boné vende uma coisa velha por dia. Hoje: {glosa(t.item)}. Ele pede {t.preco} €.{combinado != null && combinado < t.preco ? ` Vocês combinaram ${combinado} €.` : combinado != null ? ' Ele não baixou.' : ''}</p>
              <div className="flex flex-wrap gap-2">
                {combinado == null && <button className="btn" onClick={() => pechincha(falasFeitas(inv, dia).length)}><Icon n="chat" size={18} /> {falasFeitas(inv, dia).length ? 'Continuar a conversa' : 'Pechinchar (em alemão)'}</button>}
                <button className={combinado == null ? 'btn ghost' : 'btn'} disabled={euros < preco} onClick={() => apply(comprarTroedel(inv, dia, CAT), { lugar: 'Stühlinger Kirchplatz' }, undefined, '„Viel Spaß damit!"')}><Icon n="bag" size={18} /> Comprar · {preco} €</button>
              </div>
              <p className="text-[12.5px] text-muted">{combinado == null ? 'Três falas: abrir a conversa, achar o defeito no que ele diz e fazer uma oferta. Cada uma certa de primeira baixa o preço. ' : ''}{euros < preco ? 'Falta dinheiro: venda algo ao Herr Brandt ou atenda o mural. ' : ''}O Herr Brandt paga {oferta(t.item, aval) ?? 0} € por isso{aval >= 1 ? ' (com a sua Avaliação)' : ''}.</p>
            </>}
          </section>
        })()}

        {berthierNaFeira(dia) ? <section className="card p-3 grid gap-2">
          <h3 className="display text-[17px]">Weihnachtsmarkt · barraca da {WORLD_NPCS['loot-mme-berthier']?.nome}</h3>
          <p className="text-[14px]">A florista de Saint-Claire veio ao mercado de Natal com flores secas e uma lista de encomendas dos clientes dela, escrita em francês. {encomendaCompleta(inv) ? '' : 'Ela paga bem pelo que está na lista.'}</p>
          {ENCOMENDAS.map(e => encomendaEntregue(inv, e.item)
            ? <p key={e.item} className="flex gap-2 items-baseline text-[14px]"><Icon n="check" size={15} />Para {e.cliente}: {glosa(e.item)} · entregue</p>
            : !lidasEnc.includes(e.item)
              ? <button key={e.item} className="btn justify-start text-left" onClick={() => setOpen({ key: `encomenda/${e.item}`, fala: e.fala, lingua: 'fr', then: () => setLidasEnc(l => [...l, e.item]) })}><Icon n="scroll" size={18} /><span>Ler a linha para {e.cliente}<span className="block text-[12.5px] text-muted">em francês</span></span></button>
              : <button key={e.item} className="btn justify-start text-left" disabled={count(inv, e.item) === 0}
                  onClick={() => apply(entregarEncomenda(inv, dia, e.item, CAT), { lugar: 'Weihnachtsmarkt', com: 'loot-mme-berthier' }, { chave: `loot:encomenda:${e.item}`, skills: ['barganha'] }, encomendaCompleta({ ...inv, ops: [...inv.ops, `loot:encomenda:${e.item}`] }) ? `« ${BERTHIER_FIM.fr} » (${BERTHIER_FIM.pt})` : '« Merci ! »')}>
                <Icon n="diamond" size={18} /><span>Entregar {glosa(e.item)} para {e.cliente} · {e.paga} €<span className="block text-[12.5px] text-muted">{count(inv, e.item) === 0 ? 'você não tem: passa pelo Trödelstand do Stühlinger (um objeto por dia)' : `o antiquário pagaria ${oferta(e.item, aval) ?? 0} €`}</span></span>
              </button>)}
          {encomendaCompleta(inv) && <p className="text-[13.5px]">Lista completa. A forma de kougelhopf da avó dela está na sua bolsa, para a cozinha de casa.</p>}
        </section> : !encomendaCompleta(inv) && <p className="text-[13px] text-muted">A Madame Berthier traz encomendas de Saint-Claire ao Weihnachtsmarkt (do fim de novembro a 23 de dezembro).</p>}

        <section className="card p-3 grid gap-2">
          <h3 className="display text-[17px]">{WORLD_NPCS['loot-herr-faller']?.nome}, colecionador</h3>
          {trocou(inv, dia) ? <p className="text-[14px] text-muted">Vocês já trocaram hoje. „Bis morgen!"</p>
            : lidoFaller !== dia ? <button className="btn justify-start" onClick={() => setOpen({ key: `faller/${dia}`, fala: fallerFala(faller.quer, faller.tem), then: () => setLidoFaller(dia) })}><Icon n="chat" size={18} /> Ouvir o que ele propõe</button>
            : <>
              <p className="text-[14px]">Ele dá {faller.tem.pt} e quer {faller.quer.pt}.{count(inv, faller.quer.item) === 1 ? ' Atenção: é o único que você tem, e vai faltar no álbum.' : ''}</p>
              <button className="btn justify-start text-left" disabled={count(inv, faller.quer.item) === 0} onClick={() => {
                if (apply(trocar(inv, dia, CAT), { lugar: 'banca da Frau Wössner', com: 'loot-herr-faller' }, { chave: `loot:troca:${faller.quer.item}>${faller.tem.item}`, skills: ['barganha'] }, '„Abgemacht!"')) onLembrar?.('loot-herr-faller', 'loot-troca')
              }}><Icon n="roll" size={18} /><span>Trocar{count(inv, faller.quer.item) === 0 ? <span className="block text-[12.5px] text-muted">você não tem {faller.quer.pt}</span> : null}</span></button>
            </>}
        </section>

        {PLANTAS.some(p => p.lingua === 'fr' && !plantaFeita(p)) && <section className="card p-3 grid gap-2">
          <h3 className="display text-[17px]">Correio para Saint-Claire</h3>
          <p className="text-[14px]">O Herr Faller troca cartas com a Madame Berthier, florista em Saint-Claire, que coleciona postais de Freiburg. Por um postal repetido da Greta, ela manda uma planta já prensada.</p>
          {PLANTAS.filter(p => p.lingua === 'fr' && !plantaFeita(p)).map(p => <button key={p.id} className="btn justify-start text-left" disabled={!repetidoDaGreta(inv)}
            onClick={() => apply(correio(inv, p.id, CAT), { lugar: 'correio de Saint-Claire', com: 'loot-mme-berthier' }, { chave: `loot:correio:${p.id}`, skills: ['barganha'] }, '« Avec plaisir ! » A carta chega com a planta prensada.')}>
            <Icon n="scroll" size={18} /><span>Pedir {p.pt} ({p.nome}){!repetidoDaGreta(inv) ? <span className="block text-[12.5px] text-muted">precisa de um postal da Greta repetido</span> : <span className="block text-[12.5px] text-muted">vai um {glosa(repetidoDaGreta(inv)!)}</span>}</span>
          </button>)}
        </section>}

        {(() => {
          const a = anuncioDoDia(dia)
          return <section className="card p-3 grid gap-2">
            <h3 className="display text-[17px]">Mural "Gesucht" · Augustinerplatz</h3>
            {atendeu(inv, dia) ? <p className="text-[14px] text-muted">Você já atendeu o anúncio de hoje. Amanhã aparece outro.</p>
              : lidoAnuncio !== dia ? <button className="btn justify-start" onClick={() => setOpen({ key: `anuncio/${dia}`, fala: a.fala, then: () => setLidoAnuncio(dia) })}><Icon n="book" size={18} /> Ler o anúncio de hoje</button>
              : servem(inv, dia).length === 0 ? <p className="text-[14px] text-muted">{a.de} procura {glosa(a.item)} ({a.preco} €). Você não tem: procure nas caixas da rua, na banca ou com o Herr Faller.</p>
              : <div className="grid gap-2">{servem(inv, dia).map(id => <button key={id} className="btn justify-start text-left" onClick={() => apply(atender(inv, dia, CAT, id), { lugar: 'Augustinerplatz' }, { chave: `loot:anuncio:${a.item}`, skills: ['barganha'] }, `${a.de} agradece.`)}>
                <Icon n="diamond" size={18} /><span>Entregar {glosa(id)} a {a.de} · {a.preco} €<span className="block text-[12.5px] text-muted">o antiquário pagaria {oferta(id, aval) ?? 0} €{id.startsWith('loot-karte-') ? ' · é peça do álbum da Greta' : ''}</span></span>
              </button>)}</div>}
          </section>
        })()}

        <section className="card p-3 grid gap-2">
          <h3 className="display text-[17px]">Antiquariat Brandt · vender</h3>
          <p className="text-[13px] text-muted">{aval >= 1 ? 'Com Avaliação, você recusa a primeira oferta e ele paga 50% a mais.' : 'Ele paga o preço de balcão. Quem sabe avaliar (Avaliação 1) recusa a primeira oferta e recebe mais.'} Fotos, chaves e itens de missão não se vendem.</p>
          {vendaveis(inv).length === 0 ? <p className="text-[14px] text-muted">Nada que ele compre na sua bolsa agora.</p>
            : vendaveis(inv).map(id => <button key={id} className="btn justify-start text-left" onClick={() => apply(vender(inv, id, aval, CAT), { lugar: 'Antiquariat Brandt', com: 'herr-brandt' }, { chave: `loot:venda:${id}`, skills: ['avaliacao'] })}>
              <Icon n="diamond" size={18} /><span>Vender {glosa(id)} · {oferta(id, aval)} €<span className="block text-[12.5px] text-muted">você tem {count(inv, id)}{id.startsWith('loot-karte-') ? ' · o álbum completo vale bem mais que os cinco soltos' : ''}</span></span>
            </button>)}
        </section>
      </>}

      {sub === 'albuns' && <>
        {(PLANTAS.some(p => count(inv, fresca(p.id)) > 0) || naPrensa(inv).length > 0) && <section className="card p-3 grid gap-2">
          <h3 className="display text-[17px]">Prensa de plantas · {count(inv, PAPEL)} folha(s) de papel</h3>
          {PLANTAS.filter(p => count(inv, fresca(p.id)) > 0).map(p => <button key={p.id} className="btn justify-start text-left" disabled={count(inv, PAPEL) === 0}
            onClick={() => apply(prensar(inv, p.id, dia, CAT), { lugar: 'em casa' }, { chave: `loot:prensar:${p.id}`, skills: ['fabricacao'] }, 'Na prensa. Amanhã ela estará seca.')}>
            <Icon n="book" size={18} /><span>Prensar {p.pt} ({p.nome}){count(inv, PAPEL) === 0 ? <span className="block text-[12.5px] text-muted">falta papel: papelaria (aba Feira) ou o livro de receitas velho</span> : null}</span>
          </button>)}
          {naPrensa(inv).map(p => prontaEm(inv, p.id, dia)
            ? <button key={p.id} className="btn justify-start" onClick={() => apply(retirar(inv, p.id, dia, CAT), { lugar: 'em casa' }, undefined, 'Seca e lisa, pronta para o herbário.')}><Icon n="check" size={18} /> Tirar da prensa: {p.pt}</button>
            : <p key={p.id} className="text-[14px] text-muted">{p.pt} na prensa: volte amanhã.</p>)}
        </section>}
        {cols.map(c => {
          const pronto = count(inv, c.def.produto) > 0
          // montado antes e vendido: a montagem é uma só (id fixo), então não se oferece de novo
          const jaMontou = !pronto && inv.ops.includes(`montar:${c.def.id}`)
          return <section key={c.def.id} className="card p-3 grid gap-2">
            <h3 className="display text-[17px]">{c.def.nome} · {pronto ? c.def.pecas.length : c.tem.length}/{c.def.pecas.length}</h3>
            <ul className="grid gap-1.5">
              {c.def.pecas.map(p => {
                const tem = pronto || c.tem.includes(p.item), n = count(inv, p.item)
                return <li key={p.item} className="flex gap-2 items-baseline text-[14px]"><Icon n={tem ? 'check' : 'lock'} size={15} /><span>{tem ? glosa(p.item) : `Falta · ${p.pista}`}{n > 1 ? <span className="text-muted"> · {n}× (repetido: dá para trocar)</span> : null}</span></li>
              })}
            </ul>
            {jaMontou && <p className="text-[13.5px] text-muted">Você já montou este álbum e ele saiu da sua estante. Os postais que sobraram valem como repetidos: troque ou venda.</p>}
            {!pronto && !jaMontou && c.completa && <button className="btn justify-self-start" onClick={() => apply(montarColecao(inv, c.def.id, CAT), { lugar: 'em casa' }, undefined, c.def.id === 'loot-greta' ? `${GRETA_FIM.pt}` : `Pronto. Novo lugar: ${c.def.desbloqueia.join(', ')}.`)}><Icon n="star" size={18} /> Montar</button>}
            {pronto && <p className="text-[13.5px]">Completo: {glosa(c.def.produto)} (na sua estante). {c.def.id === 'loot-greta' ? GRETA_FIM.pt : `Abriu: ${c.def.desbloqueia.join(', ')}.`}</p>}
          </section>
        })}
        {POSTAIS.some(p => count(inv, p.item) > 0 || count(inv, 'loot-greta-album') > 0) && <section className="grid gap-2">
          <h3 className="display text-[17px]">O verso dos postais</h3>
          {POSTAIS.filter(p => count(inv, p.item) > 0 || count(inv, 'loot-greta-album') > 0).map(p => <div key={p.item} className="card p-3">
            <p className="text-[12.5px] text-muted mb-1">Postal: {p.pt.slice(2)}, 1958</p>
            <Placa texto={p.verso} traducao={p.versoPt} />
          </div>)}
        </section>}
      </>}

      {sub === 'lojas' && <Lojas inv={inv} onEfeito={aplicarEfeito} onInventario={() => { setSub('bolsa'); setMsg(null) }} />}
      {sub === 'bolsa' && <Inventario inicial={inspecionar} onDireta={onDireta} inv={inv} prov={prov} hist={hist} avaliacao={aval} onEfeito={onChange && aplicarEfeito} />}
    </div>
  )
}

function Placa({ texto, traducao, onAjuda }: { texto: string; traducao?: string; onAjuda?: () => void }) {
  const [ver, setVer] = useState(false)
  const glossFor = useMemo(() => glossForLine('de', texto), [texto])
  return <div className="rounded-lg px-3 py-2 border">
    {app.global.current === 'de' ? <div onClickCapture={e => { if ((e.target as HTMLElement).classList?.contains('w')) onAjuda?.() }}><TapText text={texto} glossFor={glossFor as any} className="text-[16px] leading-snug" /></div> : <p lang="de" className="text-[16px] leading-snug">{texto}</p>}
    {traducao && (ver ? <p className="text-[13px] text-muted mt-1">{traducao}</p> : <button className="text-[12.5px] text-muted underline mt-1" onClick={() => { setVer(true); onAjuda?.() }}>ver tradução</button>)}
  </div>
}

// umaVez: a primeira escolha vale (escolher um envelope); riscada: opção que a Avaliação descarta
function LootChallenge({ fala, lingua = 'de', onDone, onBack, onTentativa, umaVez, riscada }: { fala: LootFala; lingua?: 'de' | 'fr'; onDone: (assistida: boolean, tentativas: number, escolha: number) => void; onBack: () => void; onTentativa?: (certa: boolean) => void; umaVez?: boolean; riscada?: number | null }) {
  const order = useMemo(() => shuffled(fala.fala, fala.opcoes.length), [fala.fala, fala.opcoes.length])
  const [helped, setHelped] = useState(false)
  const [wrong, setWrong] = useState<number[]>([])
  const [right, setRight] = useState(false)
  const who = fala.npc ? WORLD_NPCS[fala.npc] : null
  const glossFor = useMemo(() => glossForLine(lingua, fala.fala), [lingua, fala.fala])
  const last = wrong[wrong.length - 1]
  const acabou = right || (!!umaVez && wrong.length > 0)
  return (
    <div className="grid gap-3">
      <p className="text-[13px] text-muted">{who ? `${who.nome}, ${who.papel}` : fala.quem || 'Texto'} · {lingua === 'fr' ? 'francês' : 'alemão'}</p>
      <div className="card p-3">
        {app.global.current === lingua ? <div onClickCapture={e => { if ((e.target as HTMLElement).classList?.contains('w')) setHelped(true) }}><TapText text={fala.fala} glossFor={glossFor as any} className="text-[17px] leading-snug" /></div> : <p lang={lingua} className="text-[17px] leading-snug">{fala.fala}</p>}
        {helped && <p className="text-[13.5px] text-muted mt-1">{fala.glosa}</p>}
        <div className="flex flex-wrap gap-2 mt-2">
          <button className="btn sm" onClick={() => speak([{ text: fala.fala, voice: fala.npc ? `npc:${fala.npc}` : undefined, language: lingua }], lingua).catch(() => {})}><Icon n="sound" size={16} /> Ouvir</button>
          {!helped && <button className="btn sm ghost" onClick={() => setHelped(true)}>Mostrar tradução</button>}
        </div>
      </div>
      <p className="text-[15px]"><b>{fala.pergunta}</b></p>
      <div className="grid gap-2">
        {order.map(i => <button key={i} className={'btn text-left justify-start' + (right && i === fala.certa ? ' y' : '')} disabled={(acabou && i !== fala.certa && !wrong.includes(i)) || (right && i !== fala.certa) || (!umaVez && wrong.includes(i)) || (umaVez && acabou) || i === riscada} aria-pressed={right && i === fala.certa}
          style={i === riscada ? { textDecoration: 'line-through', opacity: 0.5 } : undefined}
          onClick={() => { if (acabou) return; if (!wrong.length) onTentativa?.(i === fala.certa); if (i === fala.certa) setRight(true); else setWrong([...wrong, i]) }}>{fala.opcoes[i]}</button>)}
      </div>
      {riscada != null && !acabou && <p className="text-[12.5px] text-muted">Com a sua Avaliação, você nota de cara que o riscado é um carimbo comum.</p>}
      {!umaVez && !right && last !== undefined && <p className="text-[14px] rounded-lg px-3 py-2 border"><b>Não foi isso.</b> {fala.porque[last]} Tente de novo: errar aqui não tira nada.</p>}
      {umaVez && !right && last !== undefined && <div className="grid gap-2">
        <p className="text-[14px] rounded-lg px-3 py-2 border"><b>Era comum.</b> {fala.porque[last]} O especial era: „{fala.opcoes[fala.certa]}". {(t => t.charAt(0).toUpperCase() + t.slice(1))(semIsso(fala.porque[fala.certa]))}</p>
        <button className="btn justify-self-start" onClick={() => onDone(helped, 2, last)}>Continuar</button>
      </div>}
      {right && <div className="grid gap-2">
        <p className="text-[14px] rounded-lg px-3 py-2" style={{ background: 'var(--soft, #f4efe6)' }}><b>Certo.</b> {fala.porque[fala.certa]}</p>
        <button className="btn justify-self-start" onClick={() => onDone(helped, wrong.length + 1, fala.certa)}>Continuar</button>
      </div>}
      {!acabou && <button className="btn sm ghost justify-self-start" onClick={onBack}>Voltar</button>}
    </div>
  )
}

