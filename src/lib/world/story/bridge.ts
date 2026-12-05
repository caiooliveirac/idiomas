// Ponte de palco #317: seleciona as interações declaradas no roteiro e executa
// exclusivamente quest.options/step + o mesmo save da Aventura. Nenhum Run 3D.
import { worldNow, iso } from '../../rpg/calendar'
import { concluir, convidar, disponiveis, encontrar, lembrar, responder, tick, type BondWorld } from '../../rpg/bonds'
import { count, type Inventory } from '../../rpg/items'
import { nodeOf, options, step, type Edge, type Run } from '../../rpg/quest'
import { loadAdventure, loadBonds, loadProvenance, loadRun, loadSkills, saveAdventure, saveBonds, saveProvenance, saveSkills } from '../../rpg/save'
import { praticar, type SkillLog } from '../../rpg/skills'
import { registrar, type Provenance } from '../../rpg/provenance'
import { WORLD_CATALOG, storyOf } from '../../rpg/stories'
import { ESQUECIDO_BOND, ESQUECIDO_ID, ESQUECIDO_MEMORIA, ESQUECIDO_POSTAL_ID, RE_FATO, RE_ITEM } from '../../rpg/packs/relogio-esquecido'
import { FOTO, POSTAL, REGISTRO } from '../../rpg/packs/relogio-esquecido-falas'
import { levelForCefr, type PilotLine } from '../../rpg/pilotLines'
import { logEvent } from '../../events'
import { ondeEsta } from '../../rpg/routines'
import { RELOGIO_ESQUECIDO_PALCO as PLAN } from './relogio-esquecido'
import { BIBLIOTHEQUE, BOULANGERIE, SAINT_CLAIRE, FAIR_DOOR, FAIR_EXIT, FREIBURG, READING_ROOM, physicalRegion, physicalTarget, residentAt, residentBell, residentInfo } from './sites'
import { TRAVESSIA_ID, TRAVESSIA_ITEMS, TRAVESSIA_FLAGS } from '../../rpg/packs/travessia-saint-claire'
import { commitTravessia, loadTravessiaMemories, loadTravessiaRun, type TravessiaMemories } from './travessia-save'
import { TRAVESSIA_TARGETS, travessiaStageActions, travessiaObjective, travessiaHint, travessiaTargetText } from './travessia-saint-claire'
import type { StageAmbient, StageCondition, StageInteraction, StageText } from './types'

const stories = Object.fromEntries([ESQUECIDO_ID, ESQUECIDO_POSTAL_ID, 'cidade-minka'].map(id => [id, storyOf(id, 'A0')!]))
const main = stories[ESQUECIDO_ID]
const postal = stories[ESQUECIDO_POSTAL_ID]
const allScenes = [...PLAN.cenas, PLAN.coda]

export interface StageSnapshot {
  inv: Inventory
  runs: Readonly<Record<string, Run>>
  bonds: BondWorld
  skills: SkillLog
  prov: Provenance
  travessiaMemories?: TravessiaMemories
}

export async function loadStage(now = new Date()): Promise<StageSnapshot> {
  const travessia = await loadTravessiaRun()
  const travessiaMemories = await loadTravessiaMemories(travessia)
  const [adventure, card, cat, bonds, skills, prov] = await Promise.all([
    loadAdventure(main.def), loadRun(postal.def), loadRun(stories['cidade-minka'].def),
    loadBonds(), loadSkills(), loadProvenance(),
  ])
  const w = tick(bonds, iso(now))
  if (w !== bonds) void saveBonds(w)
  return { inv: adventure.inv, runs: { [ESQUECIDO_ID]: adventure.run, [ESQUECIDO_POSTAL_ID]: card, 'cidade-minka': cat, [TRAVESSIA_ID]: travessia }, bonds: w, skills, prov, travessiaMemories }
}

export function conditionMatches(c: StageCondition | undefined, s: StageSnapshot | null): boolean {
  if (!c) return true
  if (!s) return false
  const run = c.quest && s.runs[c.quest]
  if (c.quest && !run) return false
  if (c.terminada !== undefined && run?.terminada !== c.terminada) return false
  if (c.flags?.some(f => !run?.flags.includes(f)) || c.semFlags?.some(f => run?.flags.includes(f))) return false
  if (c.ops?.some(o => !s.inv.ops.includes(o))) return false
  const ch = c.capituloFeitoHa
  if (ch) {
    const bond = s.bonds.bonds[ch.bond]
    if (bond?.capitulos[ch.capitulo] !== 'feito' || s.bonds.dia - (bond.feitoEm[ch.capitulo] ?? Infinity) < ch.dias) return false
  }
  return true
}

export function fairDoorOpen(now: Date): boolean {
  const events = worldNow(now)
  return PLAN.portas[0].algumEvento.some(event => events.includes(event))
}
export const fairDoorText = (now: Date) => fairDoorOpen(now) ? PLAN.portas[0].aberta : PLAN.portas[0].fechada
const matches = (local: string, id: string, region: string, target: string) =>
  physicalRegion(local) === region && physicalTarget(local, id) === target

const ambientAvailable = (a: StageAmbient, s: StageSnapshot | null, now: Date) =>
  conditionMatches(a.quando, s) && !a.pessoas?.some(n => ondeEsta(n, now)?.lugar.id !== PLAN.locais[a.local].lugar)

function changes(s: StageSnapshot | null, region: string, id: string) {
  return PLAN.mudancas.filter(c => matches(c.local, c.alvo, region, id) && conditionMatches(c.quando, s))
}

const hasMemory = (s: StageSnapshot | null, npc: string, fato: string) =>
  !!s?.bonds.bonds[npc]?.memoria.some(m => m.fato === fato)

export const christmasSecretOpen = (now: Date) => worldNow(now).includes('aberto:weihnachtsmarkt')

// Render e motor consultam a MESMA projeção; nenhum flag adicional para arte.
// A rotina usa a hora simulada (questNow), como os corpos da praça (D-103).
// O calendário de eventos da #317 e os dias jogados continuam na hora real.
export function stageView(s: StageSnapshot | null, now: Date, questNow = now) {
  const visibility = new Map<string, boolean>()
  const props = new Map<string, string>()
  const ambient = new Set<string>()
  const key = (region: string, id: string) => region + ':' + id
  visibility.set(key(FREIBURG, RE_ITEM.canhoto), !!s)
  visibility.set(key(FREIBURG, 'advent-zettel'), christmasSecretOpen(now))
  visibility.set(key(`${FREIBURG}/werkstatt`, 'relogio-gaveta'), !!s)
  visibility.set(key(FREIBURG, 'minka-vitrine'), conditionMatches({ quest: 'cidade-minka', terminada: true }, s))
  visibility.set(key(`${FREIBURG}/werkstatt`, RE_ITEM.postal), false)
  visibility.set(key(`${FREIBURG}/werkstatt`, 'zweiter-stuhl'), false)
  if (hasMemory(s, 'frau-sommer', 're-caderno-hanna')) props.set(key(`${FREIBURG}/werkstatt`, 'hannas-lupe'), 'lido')
  if (hasMemory(s, 'herr-brandt', 're-segredo-natal')) props.set(key(FREIBURG, 'advent-zettel'), 'descoberto')
  const initial = s?.runs[ESQUECIDO_ID]
  visibility.set(key(BIBLIOTHEQUE, 'photo-quai-verso'), initial?.no === 'album' || !!initial?.flags.includes(RE_FATO.segredo))
  visibility.set(key(BOULANGERIE, RE_ITEM.carta), !!s && initial?.no === 'carta' && count(s.inv, RE_ITEM.carta) > 0)
  visibility.set(key(BOULANGERIE, 'enveloppe-messager'), initial?.no === 'boulangerie')
  visibility.set(key(BOULANGERIE, 'relogio-perto-petrin'), !!initial?.flags.includes(RE_FATO.familia))
  visibility.set(key(FREIBURG, 'banco-parada'), initial?.no === 'chegada' && !!s?.inv.ops.includes('quest:' + ESQUECIDO_ID + '@1:re-canhoto'))
  for (const m of PLAN.mudancas) {
    if (!conditionMatches(m.quando, s)) continue
    const k = key(physicalRegion(m.local), physicalTarget(m.local, m.alvo))
    if (m.efeito.tipo === 'visibilidade') visibility.set(k, m.efeito.mostrar)
    if (m.efeito.tipo === 'prop') { props.set(k, m.efeito.estado); if (m.alvo === 'zweiter-stuhl') visibility.set(k, true) }
  }
  for (const a of [...PLAN.textos, ...PLAN.vida])
    if (ambientAvailable(a, s, questNow)) ambient.add(key(physicalRegion(a.local), physicalTarget(a.local, a.alvo)))
  const delivery = s?.runs[TRAVESSIA_ID]
  // O recado na banca é o gancho visível. Na França as duas instalações são
  // pontos de encontro/entrega, não cópias dos corpos dos moradores.
  visibility.set(key(FREIBURG, TRAVESSIA_TARGETS.yilmaz), !!delivery)
  visibility.set(key(SAINT_CLAIRE, TRAVESSIA_TARGETS.odile), !!delivery && delivery.no !== 'pedido')
  visibility.set(key(SAINT_CLAIRE, TRAVESSIA_TARGETS.marcel), !!delivery && delivery.no !== 'pedido')
  visibility.set(key(SAINT_CLAIRE, TRAVESSIA_TARGETS.pista), delivery?.no === 'pista')
  for (const [region, ids] of [[FREIBURG, ['markt-yilmaz']], [SAINT_CLAIRE, ['terrasse-cafe']]] as const)
    for (const id of ids) if (travessiaStageActions(s, region, id, questNow).length || travessiaTargetText(s, region, id, questNow).length) ambient.add(key(region, id))
  // A conversa ambiental só existe enquanto ambos estão no mercado.
  const market = ['frau-yilmaz', 'herr-meier'].every(n => ondeEsta(n, questNow)?.lugar.id === 'muensterplatz')
  return {
    open: fairDoorOpen(now),
    ambient(region: string, id: string) { return ambient.has(key(region, id)) },
    visible(region: string, id: string, kind: 'resident' | 'prop' | 'door' | 'station') {
      if (kind === 'resident') {
        if (id === 'herr-meier') return market
        return residentAt(id, region, questNow)
      }
      return visibility.get(key(region, id)) ?? true
    },
    prop(region: string, id: string) { return props.get(key(region, id)) || '' },
  }
}
export type StageView = ReturnType<typeof stageView>

export interface StageAction {
  quest: string
  interaction: StageInteraction
  edge: Edge
  assisted?: Edge
  line?: PilotLine
}
const postalReady = (s: StageSnapshot) => disponiveis(ESQUECIDO_BOND, s.bonds).some(c => c.quest === ESQUECIDO_POSTAL_ID)
  || s.bonds.bonds[ESQUECIDO_BOND.id]?.capitulos['re-postal-chegou'] === 'aceito'

function locationMatches(i: StageInteraction, s: StageSnapshot, region: string, id: string, now: Date) {
  // A peça pertence à Bolsa, não à geometria de um lugar. A inscrição pode
  // ser examinada em Freiburg logo que o jogador a carrega, como no roteiro.
  if (i.id === 're-gravura' && id === RE_ITEM.relogio)
    return (region === FREIBURG || region.startsWith(FREIBURG + '/')) && count(s.inv, RE_ITEM.relogio) > 0
  if (i.porRotina) {
    // O mesmo diálogo de Brandt/Sommer no comércio, feira, Stammtisch ou
    // campainha de casa; sem forçar o NPC a ficar no local de trabalho.
    const workplace = physicalRegion(i.local)
    const inGermanStory = PLAN.locais[i.local].regiao === FREIBURG
    const here = workplace === region || inGermanStory && (region === FREIBURG || region === `${FREIBURG}/gasthaus`) || !inGermanStory && region === SAINT_CLAIRE
    if (id === i.porRotina && here && residentAt(id, region, now)) return true
    if (region === FREIBURG && residentBell(id, now) === i.porRotina && i.porRotina === 'herr-brandt') return true
    return false
  }
  // O corpo da Sommer sumiu para a casa nos fundos; a campainha oferece o
  // recado do roteiro mesmo durante o expediente (rota de recuperação).
  if (i.retomada && s.inv.ops.includes(i.retomada.op))
    return matches(i.local, i.retomada.alvo, region, id)
  if (i.id === 're-sair-sala' && region === FREIBURG && id === FAIR_DOOR) return true // Diário/reload deixou Run na sala, avatar fora
  return matches(i.local, i.alvo, region, id)
}

export function stageActions(s: StageSnapshot | null, region: string, target: string, now: Date, questNow = now): StageAction[] {
  if (!s) return []
  const result: StageAction[] = []
  const ctx = { eventos: worldNow(now) }
  for (const scene of allScenes) {
    const story = stories[scene.quest], run = s.runs[scene.quest]
    if (!run || run.terminada || (scene === PLAN.coda && !postalReady(s))) continue
    const beat = scene.momentos.find(b => b.no === run.no)
    if (!beat) continue
    const opts = options(story.def, run, s.inv, ctx).filter(o => !o.bloqueio).map(o => o.edge)
    for (const i of beat.interacoes) {
      if (!locationMatches(i, s, region, target, questNow)) continue
      const available = opts.filter(e => i.arestas.includes(e.id))
      const edge = available.find(e => !e.assistida)
      if (!edge) continue
      result.push({ quest: scene.quest, interaction: i, edge, assisted: available.find(e => e.assistida), line: i.fala ? story.lineFor(i.fala) : undefined })
    }
  }
  return [...result, ...travessiaStageActions(s, region, target, questNow)]
}

export function stageTexts(s: StageSnapshot | null, region: string, target: string, now: Date, cefr?: string, questNow = now): StageText[] {
  if (region === FREIBURG && target === FAIR_DOOR) return [fairDoorText(now)]
  if (target === RE_ITEM.relogio && s && count(s.inv, RE_ITEM.relogio) > 0)
    return PLAN.textos.find(t => t.id === 're-inscricao')!.textos.slice()
  if (target === RE_ITEM.postal && s && count(s.inv, RE_ITEM.postal) > 0)
    return [{ lingua: 'fr', texto: POSTAL.fr, glosa: POSTAL.pt }]
  if (target === RE_ITEM.foto && s && count(s.inv, RE_ITEM.foto) > 0)
    return [{ lingua: 'fr', texto: FOTO.fr, glosa: FOTO.pt }]
  if (target === RE_ITEM.registro && s && count(s.inv, RE_ITEM.registro) > 0)
    return [{ lingua: 'de', texto: REGISTRO.de, glosa: REGISTRO.pt }]
  if (region === `${FREIBURG}/werkstatt` && target === 'hannas-lupe') {
    return [{
      lingua: 'de',
      texto: '14. Mai 1987 · Élise hat den Zug um 17 Uhr verpasst — mit einem Lächeln. Zweite Tasse Kaffee. — H. S.',
      glosa: '14 de maio de 1987 · Élise perdeu o trem das 17h — com um sorriso. Segunda xícara de café. — H. S.',
    }]
  }
  if (region === FREIBURG && target === 'advent-zettel' && christmasSecretOpen(now)) {
    return [{
      lingua: 'de',
      texto: 'Nur im Dezember · Auf Seite 47 im Reparaturbuch liegt eine gepresste Tannennadel aus Saint-Claire. — H. Brandt',
      glosa: 'Só em dezembro · Na página 47 do livro de consertos há uma folha de pinheiro prensada vinda de Saint-Claire. — H. Brandt',
    }]
  }
  const out: StageText[] = travessiaTargetText(s, region, target, questNow)
  for (const a of [...PLAN.textos, ...PLAN.vida]) {
    if (!matches(a.local, a.alvo, region, target) || !ambientAvailable(a, s, questNow)) continue
    if (a.id === 're-anuncio-haltestelle') out.push(a.textos[levelForCefr(cefr) === 'A0' ? 0 : 1])
    else out.push(...a.textos)
  }
  const c = changes(s, region, target).map(x => x.efeito).find(e => e.tipo === 'prop' && e.legenda)
  if (c?.tipo === 'prop') return [c.legenda!]
  if (s) {
    const run = s.runs[ESQUECIDO_ID]
    const bell = residentBell(target, questNow)
    const npc = bell || target
    const here = (local: string) => physicalRegion(local) === region || !!bell && region === FREIBURG ||
      region === SAINT_CLAIRE && PLAN.locais[local].regiao === SAINT_CLAIRE && residentAt(npc, region, questNow)
    const greeting = PLAN.mudancas.find(m => m.alvo === npc && here(m.local) && m.efeito.tipo === 'saudacao' && conditionMatches(m.quando, s))
    if (greeting?.efeito.tipo === 'saudacao') out.push(greeting.efeito.fala)
    else if (npc === 'herr-brandt' && hasMemory(s, npc, 're-encontrou-canhoto')) {
      const f = ESQUECIDO_MEMORIA[npc]['re-encontrou-canhoto']
      out.push({ lingua: 'de', texto: f.de, glosa: f.pt })
    } else if (npc === 'frau-sommer' && s.inv.ops.includes('quest:' + ESQUECIDO_ID + '@1:re-recebe-relogio')) {
      const response = PLAN.cenas[1].momentos[0].interacoes[0].resposta
      if (response && !run.terminada) out.push(response)
    }
    if (npc === 'frau-sommer' && hasMemory(s, 'frau-sommer', 're-caderno-hanna')) {
      const f = ESQUECIDO_MEMORIA['frau-sommer']['re-caderno-hanna']
      if (!out.some(t => t.texto === f.de)) out.push({ lingua: 'de', texto: f.de, glosa: f.pt })
    }
    if (npc === 'herr-brandt' && hasMemory(s, 'herr-brandt', 're-segredo-natal')) {
      const f = ESQUECIDO_MEMORIA['herr-brandt']['re-segredo-natal']
      if (!out.some(t => t.texto === f.de)) out.push({ lingua: 'de', texto: f.de, glosa: f.pt })
    }
    if (npc === 'herr-brandt' && run.terminada) {
      const key = run.flags.includes(RE_FATO.vitrine) ? 're-vitrine-comentada-vitrine' : 're-vitrine-comentada-familia'
      if (hasMemory(s, 'herr-brandt', key)) {
        const f = ESQUECIDO_MEMORIA['herr-brandt'][key]
        if (!out.some(t => t.texto === f.de)) out.push({ lingua: 'de', texto: f.de, glosa: f.pt })
      }
    }
    if (region === FREIBURG && target === 'baeckerei-verkauf' && run.terminada) {
      const vitrine = run.flags.includes(RE_FATO.vitrine)
      out.push(vitrine
        ? { lingua: 'de', texto: 'Haben Sie die kleine Uhr bei Frau Sommer gesehen? « Une minute encore » — ich bleibe jeden Morgen kurz stehen.', glosa: 'Você viu o reloginho na Frau Sommer? “Mais um minuto” — paro um instante ali toda manhã.' }
        : { lingua: 'de', texto: 'Frau Sommer hat das Bild ihrer Mutter ins Schaufenster gestellt. Die ganze Straße kannte Hanna.', glosa: 'Frau Sommer colocou a foto da mãe na vitrine. A rua inteira conhecia a Hanna.' })
    }
    if (region === FREIBURG && target === 'kaufhaus-empfang' && run.terminada) {
      out.push({
        lingua: 'de',
        texto: 'Willkommen! Im Obergeschoss bereiten wir eine neue Ausstellung alter Reisekoffer vor — die Tür bleibt noch zu.',
        glosa: 'Bem-vindo! No andar de cima preparamos uma nova mostra de malas antigas de viagem — a porta ainda fica fechada.',
      })
    }
    // Revisitas são falas, não ações repetíveis que dão item. O convite
    // do postal depende do vínculo/dias jogados, nunca de hora de relógio.
    for (const revisit of PLAN.revisitas) {
      if (revisit.npc !== npc || !here(revisit.local) || !conditionMatches(revisit.quando, s) ||
        (revisit.quest === ESQUECIDO_POSTAL_ID && !postalReady(s))) continue
      if (!out.some(t => t.texto === revisit.fala.texto)) out.push(revisit.fala)
    }
    if (target === 'banco-parada') {
      const text = PLAN.cenas[0].momentos[0].interacoes[1].retomada?.texto
      if (text) out.push(text)
    }
  }
  if (!out.length && (region === FREIBURG || region.startsWith(FREIBURG + '/'))) {
    const text = GERMAN_DETAILS[target]
    if (text) out.push({ lingua: 'de', texto: text[0], glosa: text[1] })
  }
  if (!out.length && (region === SAINT_CLAIRE || region.startsWith(SAINT_CLAIRE + '/'))) {
    const text = FRENCH_DETAILS[target]
    if (text) out.push({ lingua: 'fr', texto: text[0], glosa: text[1] })
  }
  return out
}

const GERMAN_DETAILS: Record<string, readonly [string, string]> = {
  'frau-sommer': ['Guten Tag. Haben Sie eine Uhr dabei? Stellen Sie sie ruhig hierher.', 'Bom dia. Trouxe algum relógio? Pode colocá-lo aqui sem pressa.'],
  'herr-brandt': ['Schauen Sie sich ruhig um. Alte Bücher beißen nicht.', 'Fique à vontade para olhar. Livros antigos não mordem.'],
  'baeckerei-verkauf': ['Guten Morgen! Ein Brot oder eine Brezel?', 'Bom dia! Um pão ou uma brezel?'],
  'kaufhaus-empfang': ['Willkommen! Hier ist die Ausstellung.', 'Bem-vindo! A exposição é aqui.'],
  'herr-meier': ['Guten Tag! Frischer Käse aus dem Schwarzwald.', 'Bom dia! Queijo fresco da Floresta Negra.'],
  wanduhren: ['Sieben Uhren, sieben verschiedene Takte — aber alle zeigen dieselbe Stunde.', 'Sete relógios, sete compassos diferentes — mas todos marcam a mesma hora.'],
  'relogio-gaveta': ['In der offenen Schublade tickt eine alte Taschenuhr — Nummer 47.', 'Na gaveta aberta bate um antigo relógio de bolso — número 47.'],
}

// Falas e detalhes de vida também existem sem uma quest em andamento.
const FRENCH_DETAILS: Record<string, readonly [string, string]> = {
  camille: ['Bonjour ! En terrasse ou à l’intérieur ?', 'Olá! Na varanda ou lá dentro?'],
  lucie: ['Bonjour ! Les baguettes sortent du four.', 'Olá! As baguetes estão saindo do forno.'],
  nadia: ['Bonjour ! Vous cherchez un document ?', 'Olá! Procura algum documento?'],
  ines: ['Bonjour ! Vous aimez les romans policiers ?', 'Olá! Gosta de romances policiais?'],
  malik: ['Salut ! On enregistre l’émission du matin.', 'Oi! Estamos gravando o programa da manhã.'],
  jeanne: ['Bonjour ! Le concert commence à midi.', 'Olá! O concerto começa ao meio-dia.'],
  mathis: ['Salut ! Le chemin des champs passe par le vieux pont.', 'Oi! O caminho dos campos passa pela velha ponte.'],
  'registre-archives': ['Registres de Saint-Claire. Consultation sur place.', 'Registros de Saint-Claire. Consulta no local.'],
  tirages: ['Tirages de photographies du quartier.', 'Cópias de fotografias do bairro.'],
  pains: ['Pain de campagne et baguettes.', 'Pão rústico e baguetes.'],
  'caixa-recados': ['Messages pour Lucie. Merci de laisser votre nom.', 'Recados para Lucie. Por favor, deixe seu nome.'],
  'mesa-choix': ['Deux tasses, près de la fenêtre.', 'Duas xícaras, perto da janela.'],
  'photo-quai-verso': ['Un quai, deux amies, 1987.', 'Uma plataforma, duas amigas, 1987.'],
}

export function stageHint(s: StageSnapshot | null, target: string, now: Date, questNow = now) {
  const deliveryHint = travessiaHint(target, questNow)
  if (deliveryHint) return deliveryHint
  if (['door-archives', 'ficha-contact'].includes(target)) return residentInfo('nadia', questNow)
  if (['door-boulangerie', 'caixa-recados'].includes(target)) return residentInfo('lucie', questNow)
  if (target === 'door-bibliotheque') return residentInfo('ines', questNow)
  if (['campainha', 'door-werkstatt'].includes(target)) return residentInfo('frau-sommer', questNow)
  if (['brandt-campainha', 'door-antiquariat'].includes(target)) return residentInfo('herr-brandt', questNow)
  if (target === FAIR_DOOR && s?.runs[ESQUECIDO_ID].no === 'leseraum')
    return 'Se você estiver fora da sala, retome a busca pela caixa externa.'
  return ''
}

export function stageClockObjective(s: StageSnapshot | null) {
  if (!s || s.runs[ESQUECIDO_ID].terminada) return null
  const run = s.runs[ESQUECIDO_ID]
  return { title: main.def.titulo, node: nodeOf(main.def, run.no) }
}

export function stageObjective(s: StageSnapshot | null) {
  return travessiaObjective(s?.runs[TRAVESSIA_ID]) || stageClockObjective(s)
}

export const stageItems = (s: StageSnapshot | null) => [...Object.values(RE_ITEM), ...Object.values(TRAVESSIA_ITEMS)].flatMap(id => {
  const n = s ? count(s.inv, id) : 0
  const item = WORLD_CATALOG.get(id)
  return n && item ? [{ id, name: item.nome, glosa: item.glosa, lingua: ([RE_ITEM.carta, RE_ITEM.foto, RE_ITEM.postal, TRAVESSIA_ITEMS.pote] as string[]).includes(id) ? 'fr' : 'de', n }] : []
})

/** Pequenos momentos vivos fora da linha obrigatória da quest: cada um fica gravado em rpg/bonds. */
export interface StageMoment {
  id: string
  npc: string
  fato: string
  label: string
  saved: boolean
  savedNote: string
  response: StageText
}

export function stageMoments(s: StageSnapshot | null, region: string, target: string, now: Date): StageMoment[] {
  if (!s) return []
  const run = s.runs[ESQUECIDO_ID]
  const out: StageMoment[] = []
  // 1. Objeto com história num interior: caderno de bancada de Hanna (1987) na oficina.
  if (region === `${FREIBURG}/werkstatt` && target === 'hannas-lupe') {
    out.push({
      id: 'hannas-lupe', npc: 'frau-sommer', fato: 're-caderno-hanna',
      label: 'Anotar esta lembrança de Hanna',
      saved: hasMemory(s, 'frau-sommer', 're-caderno-hanna'),
      savedNote: 'Lembrança guardada: a anotação de Hanna de 14 de maio de 1987.',
      response: {
        lingua: 'de',
        texto: 'Das war meine Mutter: « Mit einem Lächeln. » Sie hat nie bedauert, dass der Zug abfuhr.',
        glosa: 'Essa era minha mãe: “Com um sorriso.” Ela nunca lamentou que o trem tivesse partido.',
      },
    })
  }
  // 2. Segredo que só aparece no Weihnachtsmarkt (calendário real em calendar.ts).
  if (region === FREIBURG && target === 'advent-zettel' && christmasSecretOpen(now)) {
    out.push({
      id: 'advent-zettel', npc: 'herr-brandt', fato: 're-segredo-natal',
      label: 'Guardar este segredo de dezembro',
      saved: hasMemory(s, 'herr-brandt', 're-segredo-natal'),
      savedNote: 'Segredo de inverno guardado: a folha de pinheiro de Saint-Claire na página 47.',
      response: {
        lingua: 'de',
        texto: 'Ein kleiner Wintergruß zwischen zwei Städten — nur wer im Dezember hinsieht, findet ihn.',
        glosa: 'Uma pequena saudação de inverno entre duas cidades — só quem olha em dezembro encontra.',
      },
    })
  }
  // 3. Vizinhos que comentam o que mudou na vitrine de Sommer depois do reencontro.
  if (run.terminada && (target === 'baeckerei-verkauf' || target === 'herr-brandt')) {
    const vitrine = run.flags.includes(RE_FATO.vitrine)
    const fato = vitrine ? 're-vitrine-comentada-vitrine' : 're-vitrine-comentada-familia'
    const npc = target === 'herr-brandt' ? 'herr-brandt' : 'baeckerei-verkauf'
    out.push({
      id: `vitrine-${npc}`, npc, fato,
      label: vitrine ? 'Falar sobre o relógio na vitrine' : 'Falar sobre a foto de Hanna na vitrine',
      saved: hasMemory(s, npc, fato),
      savedNote: 'Comentário da rua guardado na memória da vizinhança.',
      response: npc === 'herr-brandt'
        ? { lingua: 'de', texto: ESQUECIDO_MEMORIA['herr-brandt'][fato].de, glosa: ESQUECIDO_MEMORIA['herr-brandt'][fato].pt }
        : vitrine
          ? { lingua: 'de', texto: 'Schön, dass die kleine Uhr wieder tickt! Grüßen Sie Frau Sommer von der Bäckerei.', glosa: 'Que bom que o reloginho voltou a bater! Mande lembranças da padaria à Frau Sommer.' }
          : { lingua: 'de', texto: 'Hanna war jeden Morgen die Erste beim Bäcker. Ihr Bild im Fenster passt genau dorthin.', glosa: 'Hanna era toda manhã a primeira na padaria. A foto dela na janela combina perfeitamente ali.' },
    })
  }
  // 4. Segunda cena com Frau Sommer na segunda cadeira após o reencontro.
  if (region === `${FREIBURG}/werkstatt` && target === 'zweiter-stuhl' && run.terminada) {
    const segredo = run.flags.includes(RE_FATO.segredo)
    const caderno = hasMemory(s, 'frau-sommer', 're-caderno-hanna')
    out.push({
      id: 'cafe-segunda-cadeira', npc: 'frau-sommer', fato: 're-cafe-tomado',
      label: 'Sentar para o café com Frau Sommer',
      saved: hasMemory(s, 'frau-sommer', 're-cafe-tomado'),
      savedNote: 'Você já tomou café na segunda cadeira da oficina. O lugar segue livre.',
      response: segredo || caderno
        ? {
            lingua: 'de',
            texto: 'Sie wissen also, warum der Zug ohne Élise fuhr … Trinken wir auf die zwei Freundinnen. Übrigens: im Kaufhaus bereiten sie eine Ausstellung über alte Reisekoffer vor.',
            glosa: 'Então você sabe por que o trem partiu sem Élise… Vamos brindar às duas amigas. A propósito: no Kaufhaus estão preparando uma mostra sobre malas antigas de viagem.',
          }
        : {
            lingua: 'de',
            texto: 'Schön, dass Sie ohne Eile hier sitzen. Bald öffnet im Kaufhaus eine neue Ausstellung — und am Bahnhof steht schon ein neues Ziel auf der Tafel.',
            glosa: 'Que bom que você se senta aqui sem pressa. Logo abre uma nova mostra no Kaufhaus — e na estação já há um novo destino no painel.',
          },
    })
  }
  return out
}

export function stageMemories(s: StageSnapshot | null): { id: string; text: string }[] {
  if (!s) return []
  const out: { id: string; text: string }[] = []
  if (s.runs[ESQUECIDO_ID].flags.includes(RE_FATO.segredo))
    out.push({ id: 'segredo-foto', text: 'Verso da foto (Saint-Claire): Hanna e Élise deixaram o trem partir de propósito.' })
  if (hasMemory(s, 'frau-sommer', 're-caderno-hanna'))
    out.push({ id: 'caderno-hanna', text: 'Caderno de bancada (1987): Hanna anotou o trem perdido “com um sorriso”.' })
  if (hasMemory(s, 'herr-brandt', 're-segredo-natal'))
    out.push({ id: 'segredo-natal', text: 'Segredo de dezembro (Weihnachtsmarkt): a folha de pinheiro de Saint-Claire na pág. 47.' })
  if (hasMemory(s, 'baeckerei-verkauf', 're-vitrine-comentada-vitrine') || hasMemory(s, 'baeckerei-verkauf', 're-vitrine-comentada-familia') ||
      hasMemory(s, 'herr-brandt', 're-vitrine-comentada-vitrine') || hasMemory(s, 'herr-brandt', 're-vitrine-comentada-familia'))
    out.push({ id: 'rua-vitrine', text: 'A vizinhança da Münsterplatz notou o que mudou na vitrine de Frau Sommer.' })
  if (hasMemory(s, 'frau-sommer', 're-cafe-tomado'))
    out.push({ id: 'cafe-sommer', text: 'Café na segunda cadeira: Frau Sommer tem uma xícara separada para você.' })
  const delivery = s.runs[TRAVESSIA_ID]
  if (delivery?.flags.includes(TRAVESSIA_FLAGS.odile)) out.push({ id: TRAVESSIA_ID + '-fr', text: delivery.flags.includes(TRAVESSIA_FLAGS.marcel) ? 'Marcel recebeu o caixote para Odile; os dois lembram do favor.' : 'Odile recebeu as etiquetas e lembra do favor.' })
  if (delivery?.terminada) out.push({ id: TRAVESSIA_ID + '-de', text: 'Encomenda das mirabelas concluída em Freiburg. Frau Yilmaz lembra do favor.' })
  return out
}

export function stageEpilogue(s: StageSnapshot | null) {
  if (!s || !s.runs[ESQUECIDO_ID].terminada) return null
  const run = s.runs[ESQUECIDO_ID]
  const node = nodeOf(main.def, run.no)
  const postalDone = s.runs[ESQUECIDO_POSTAL_ID].terminada
  const postalWaiting = !postalDone && postalReady(s)
  const bond = s.bonds.bonds[ESQUECIDO_BOND.id]
  const daysLeft = postalDone || postalWaiting ? 0 : Math.max(1, 2 - (s.bonds.dia - (bond?.feitoEm['re-encontro'] ?? s.bonds.dia)))
  return {
    ending: run.flags.includes(RE_FATO.vitrine) ? 'vitrine' as const : 'familia' as const,
    text: node.objetivo,
    postalDone,
    postalWaiting,
    daysLeft,
  }
}

export function recordStageMoment(npc: string, fato: string, now = () => new Date()): Promise<{ ok: boolean; snapshot: StageSnapshot; saved: boolean }> {
  const work = queue.then(async () => {
    const t = now()
    const s = await loadStage(t)
    const bonds = lembrar(encontrar(s.bonds, npc, iso(t)), npc, fato)
    const saved = bonds === s.bonds ? true : await saveBonds(bonds)
    return { ok: true, snapshot: { ...s, bonds }, saved }
  })
  queue = work.catch(() => {})
  return work
}

export interface StageRequest {
  region: string
  target: string
  quest: string
  edge: string
  tentativas?: number
  unidades?: string[]
}
type Result = { ok: true; snapshot: StageSnapshot; texts: StageText[]; gained: string[]; saved: boolean } |
  { ok: false; snapshot: StageSnapshot; motivo: string }

// Serializar cliques/teclas e reler o save no instante da ação: não aplicar
// uma opção que ficou em um painel antigo (mudança de hora, Diário, duplo toque).
let queue: Promise<unknown> = Promise.resolve()
export function actOnStage(req: StageRequest, now = () => new Date(), gameClock = now): Promise<Result> {
  const work = queue.then(() => execute(req, now, gameClock))
  queue = work.catch(() => {})
  return work
}

async function execute(req: StageRequest, clock: () => Date, gameClock: () => Date): Promise<Result> {
  const s = await loadStage(clock())
  const now = clock(), questNow = gameClock()
  const a = stageActions(s, req.region, req.target, now, questNow).find(a => a.quest === req.quest && (a.edge.id === req.edge || a.assisted?.id === req.edge))
  if (!a) return { ok: false, snapshot: s, motivo: 'Esta ação não está mais disponível aqui.' }
  if (a.quest === TRAVESSIA_ID) {
    const r = await commitTravessia(s.runs[a.quest], req.edge, questNow, req.tentativas, req.unidades)
    const gained = Object.entries(r.inv.items).filter(([id, n]) => n > count(s.inv, id)).map(([id]) => WORLD_CATALOG.get(id)?.glosa || id)
    return { ok: true, snapshot: await loadStage(now), texts: [a.interaction.resposta].filter(Boolean), gained, saved: true }
  }
  const story = stories[a.quest], run = s.runs[a.quest]
  const e = req.edge === a.edge.id ? a.edge : a.assisted!
  const r = step(story.def, WORLD_CATALOG, run, s.inv, e.id, { eventos: worldNow(now) })
  if (r.ok === false) return { ok: false, snapshot: s, motivo: r.motivo }
  let bonds = s.bonds
  if (a.interaction.porRotina) bonds = encontrar(bonds, a.interaction.porRotina, iso(now))
  if (a.quest === ESQUECIDO_POSTAL_ID) {
    bonds = convidar(bonds, ESQUECIDO_BOND.id, 're-postal-chegou')
    bonds = responder(bonds, ESQUECIDO_BOND.id, 're-postal-chegou', 'aceitar')
  }
  if (e.lembra) bonds = lembrar(bonds, e.lembra.npc, e.lembra.fato)
  if (r.run.terminada && story.vinculo) bonds = concluir(bonds, story.vinculo.bond, story.vinculo.capitulo)
  const skills = praticar(s.skills, story.def.id, e)
  const node = nodeOf(story.def, run.no)
  const prov = registrar(s.prov, s.inv, r.inv, WORLD_CATALOG, {
    quando: iso(now), lugar: a.interaction.porRotina ? ondeEsta(a.interaction.porRotina, questNow)?.lugar.de || node.lugar : node.lugar,
    regiao: node.regiao, quest: story.def.id, titulo: story.def.titulo, evento: e.evento, com: e.npc,
  })
  const writes = [saveAdventure(story.def, r.inv, r.run)]
  if (bonds !== s.bonds) writes.push(saveBonds(bonds))
  if (skills !== s.skills) {
    writes.push(saveSkills(skills))
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('idiomas:rpg-skills', { detail: skills }))
  }
  if (prov !== s.prov) writes.push(saveProvenance(prov))
  // O Challenge do palco atual oferece reconhecimento, não captura de voz
  // ou escrita. Mesmo a escolha de uma fala é leitura (D-99); preservar a
  // escuta, a língua da fala e a distinção independente/assistida.
  // Não logar de novo em operação de recompensa repetida.
  if (r.evidencia && !run.evidencias.some(old => old.edge.replace(/-ajuda$/, '') === e.id.replace(/-ajuda$/, ''))) {
    const assisted = r.evidencia.tipo === 'assistida' || (req.tentativas ?? 1) > 1
    logEvent({ kind: 'roleplay_turn', result: 'done', modality: r.evidencia.modalidade === 'ouvir' ? 'listen' : 'read', src: 'rpg',
      item: `${story.def.id}/${e.id.replace(/-ajuda$/, '')}`, hints: assisted ? 1 : 0,
      meta: { rpg: story.def.id, tipo: assisted ? 'assistida' : 'independente', tentativas: req.tentativas ?? 1, unidades: (req.unidades || []).join(',') },
    }, r.evidencia.lingua)
  }
  const gained = Object.entries(r.inv.items).filter(([id, n]) => n > count(s.inv, id)).map(([id]) => WORLD_CATALOG.get(id)?.glosa || id)
  return { ok: true, snapshot: { inv: r.inv, runs: { ...s.runs, [a.quest]: r.run }, bonds, skills, prov },
    texts: [a.interaction.texto, a.interaction.resposta].filter(Boolean), gained, saved: (await Promise.all(writes)).every(Boolean) }
}

// Portas e trem usam o mesmo seletor de arestas do palco.
export const fairDoorAction = (s: StageSnapshot | null, region: string, id: string, now: Date) =>
  stageActions(s, region, id, now).find(a => a.interaction.tipo === 'porta' && (region === READING_ROOM ? id === FAIR_EXIT : id === FAIR_DOOR))
