// Validador "historia/1": reprova o JSON antes de virar jogo. Duas camadas:
// 1) forma: campos obrigatórios, vocabulário fechado (formato.ts VOCAB), ids únicos, falas ↔ desafios,
//    opções/porquês do mesmo tamanho, fatos e memórias que apontam para algo que existe;
// 2) jogo: compila e passa cada quest no validador anti-softlock do motor (validate.ts), com o catálogo dado.
// Devolve a lista de erros em português (vazia = pode entrar). O elenco do mundo inteiro (NPC citado que
// existe em outro pacote) é conferido em conteudo.test.ts, que enxerga todos os pacotes.
import { catalog, type Catalog, type ItemDef } from '../items'
import { validate } from '../validate'
import { compilarQuest } from './compilar'
import { FORMATO, VOCAB, type FalaJson, type PacoteJson } from './formato'

const texto = (x: unknown) => typeof x === 'string' && x.trim().length > 0
const em = <K extends keyof typeof VOCAB>(k: K, v: unknown) => (VOCAB[k] as readonly unknown[]).includes(v)

function variante(v: any, onde: string, err: string[]) {
  if (!v || typeof v !== 'object') { err.push(`${onde}: variante ausente`); return }
  for (const c of ['fala', 'glosa', 'pergunta']) if (!texto(v[c])) err.push(`${onde}: "${c}" vazio`)
  if (!Array.isArray(v.ensina) || v.ensina.length === 0) err.push(`${onde}: "ensina" precisa de ao menos uma unidade do currículo`)
  if (!Array.isArray(v.opcoes) || v.opcoes.length < 2) { err.push(`${onde}: precisa de 2+ opções`); return }
  if (!Array.isArray(v.porque) || v.porque.length !== v.opcoes.length) err.push(`${onde}: "porque" precisa de um texto por opção`)
  if (v.opcoesGlosa && v.opcoesGlosa.length !== v.opcoes.length) err.push(`${onde}: "opcoesGlosa" precisa de uma glosa por opção`)
  if (!Number.isInteger(v.certa) || v.certa < 0 || v.certa >= v.opcoes.length) err.push(`${onde}: "certa" fora das opções`)
  if (new Set(v.opcoes).size !== v.opcoes.length) err.push(`${onde}: opções repetidas`)
}

function fala(f: FalaJson, onde: string, err: string[]) {
  if (!texto(f.id)) err.push(`${onde}: fala sem id`)
  if (!em('modalidade', f.modalidade)) err.push(`${onde}: modalidade "${f.modalidade}" fora do vocabulário`)
  if (f.lingua && !em('lingua', f.lingua)) err.push(`${onde}: língua "${f.lingua}" fora do vocabulário`)
  for (const n of VOCAB.nivel) variante(f.nivel?.[n], `${onde} ${n}`, err)
}

/** Erros de forma do pacote (sem rodar o motor). */
export function validarForma(p: PacoteJson): string[] {
  const err: string[] = []
  if (p?.formato !== FORMATO) return [`formato precisa ser "${FORMATO}"`]
  if (!texto(p.pack)) err.push('pack sem id')
  if (!em('lingua', p.lingua)) err.push(`língua "${p.lingua}" fora do vocabulário`)
  for (const [id, n] of Object.entries(p.npcs || {}))
    if (!texto(n?.nome) || !texto(n?.papel) || !texto(n?.lingua)) err.push(`npc ${id}: nome, papel e língua são obrigatórios`)
  const itens = new Set<string>()
  for (const i of p.itens || []) {
    const w = `item ${i.id}`
    if (itens.has(i.id)) err.push(`${w}: duplicado`)
    itens.add(i.id)
    if (!em('kind', i.kind)) err.push(`${w}: kind "${i.kind}" fora do vocabulário`)
    if (!em('raridade', i.raridade)) err.push(`${w}: raridade "${i.raridade}" fora do vocabulário`)
    if (!texto(i.nome) || !texto(i.glosa) || !texto(i.origem)) err.push(`${w}: nome, glosa e origem são obrigatórios`)
    if (!Array.isArray(i.usos)) err.push(`${w}: "usos" precisa ser lista`)
  }
  if (!Array.isArray(p.historias) || p.historias.length === 0) err.push('pacote sem histórias')
  const lembrados = new Map<string, Set<string>>() // npc → fatos que alguma passagem manda lembrar
  const marcados = new Set<string>()
  for (const h of p.historias || []) {
    const w = `história ${h.id}`
    for (const c of ['id', 'fim'] as const) if (!texto(h[c])) err.push(`${w}: "${c}" vazio`)
    const capitulo = (p.arcos || []).some(a => a.capitulos.some(c => c.quest === h.id))
    if (h.diario !== undefined ? !texto(h.diario) : !capitulo) err.push(`${w}: precisa de "diario" ou ser capítulo de um arco`)
    const nos = h.quest?.nos || []
    if (!nos.length) { err.push(`${w}: quest sem nós`); continue }
    const saidas = new Set<string>()
    const desafios = new Map<string, string>() // id → modalidade
    for (const n of nos) for (const s of n.saidas || []) {
      const ws = `${w} ${n.id} → ${s.id}`
      for (const id of [s.id, s.comAjuda ? `${s.id}-ajuda` : null].filter(Boolean)) {
        if (saidas.has(id)) err.push(`${ws}: passagem duplicada (${id})`)
        saidas.add(id)
      }
      if (!em('acao', s.acao)) err.push(`${ws}: ação "${s.acao}" fora do vocabulário`)
      if (!texto(s.texto)) err.push(`${ws}: texto vazio`)
      if (s.desafio) {
        if (!em('modalidade', s.desafio.modalidade)) err.push(`${ws}: modalidade "${s.desafio.modalidade}" fora do vocabulário`)
        if (!texto(s.desafio.alvo)) err.push(`${ws}: desafio sem alvo`)
        desafios.set(s.id, s.desafio.modalidade)
      }
      if (s.comAjuda !== undefined && !texto(s.comAjuda)) err.push(`${ws}: comAjuda vazio`)
      for (const f of [...(s.marca || []), ...(s.feito ? [s.feito] : [])]) marcados.add(f)
      if (s.lembra) (lembrados.get(s.lembra.npc) || lembrados.set(s.lembra.npc, new Set()).get(s.lembra.npc)!).add(s.lembra.fato)
    }
    const falas = new Set<string>()
    for (const f of h.falas || []) {
      fala(f, `${w} fala ${f.id}`, err)
      if (falas.has(f.id)) err.push(`${w}: fala ${f.id} duplicada`)
      falas.add(f.id)
      if (!desafios.has(f.id)) err.push(`${w}: fala ${f.id} não corresponde a nenhuma passagem com desafio`)
      else if (desafios.get(f.id) !== f.modalidade) err.push(`${w}: fala ${f.id} é "${f.modalidade}", o desafio é "${desafios.get(f.id)}"`)
    }
    for (const id of desafios.keys()) if (!falas.has(id)) err.push(`${w}: passagem ${id} tem desafio e não tem fala`)
  }
  const ids = new Set((p.historias || []).map(h => h.id))
  const emArco = new Set<string>()
  for (const a of p.arcos || []) {
    const w = `arco ${a.id}`
    if (!texto(a.id) || !texto(a.titulo) || !texto(a.lugar)) err.push(`${w}: id, título e lugar são obrigatórios`)
    if (!em('tipoArco', a.tipo)) err.push(`${w}: tipo "${a.tipo}" fora do vocabulário`)
    if (!a.capitulos?.length) err.push(`${w}: sem capítulos`)
    a.capitulos?.forEach((c, i) => {
      if (!ids.has(c.quest)) err.push(`${w}: capítulo ${c.quest} não é história deste pacote`)
      if (emArco.has(c.quest)) err.push(`${w}: ${c.quest} já é capítulo de um arco`)
      emArco.add(c.quest)
      if (!texto(c.titulo)) err.push(`${w}: capítulo ${c.quest} sem título`)
      if (i > 0 && !texto(c.gancho)) err.push(`${w}: capítulo ${c.quest} sem gancho (o que puxa o jogador de volta)`)
      if (c.depoisDe !== undefined && !(Number.isInteger(c.depoisDe) && c.depoisDe >= 0)) err.push(`${w}: depoisDe precisa ser inteiro ≥ 0`)
    })
  }
  for (const f of Object.keys(p.fatos || {})) if (!marcados.has(f)) err.push(`fato "${f}" não é revelado por nenhuma passagem`)
  for (const [npc, m] of Object.entries(p.memoria || {})) for (const f of Object.keys(m)) {
    if (!lembrados.get(npc)?.has(f)) err.push(`memória ${npc}/${f}: nenhuma passagem manda lembrar`)
    if (!texto(m[f]?.de) && !texto((m[f] as any)?.fr)) err.push(`memória ${npc}/${f}: fala vazia`)
    if (!texto(m[f]?.pt)) err.push(`memória ${npc}/${f}: glosa pt vazia`)
  }
  return err
}

/**
 * Forma + motor. `mundo` é o catálogo dos outros pacotes (itens citados que não são deste pacote,
 * como "euro"); o do próprio pacote é somado aqui.
 */
export function validarPacote(p: PacoteJson, mundo: readonly ItemDef[] = []): string[] {
  const err = validarForma(p)
  if (err.length) return err
  let cat: Catalog
  try {
    const proprios = new Set(p.itens.map(i => i.id))
    cat = catalog([...mundo.filter(i => !proprios.has(i.id)), ...p.itens])
  } catch (e) { return [String((e as Error).message)] }
  for (const h of p.historias) {
    try {
      const r = validate(compilarQuest(h, p.lingua), cat)
      err.push(...r.erros.map(e => `história ${h.id}: ${e}`))
    } catch (e) { err.push(`história ${h.id}: ${(e as Error).message}`) }
  }
  return err
}
