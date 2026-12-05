// A cidade gera acontecimentos (DC-17) e mostra o que mudou desde a última visita (DC-15): o motivo para
// entrar no jogo "só para ver". Tudo determinístico a partir da data: o mural da Münsterplatz troca toda
// semana (os mesmos avisos para a mesma semana, em qualquer aparelho), os eventos do calendário põem os
// seus avisos uns dias antes, e um aviso pode abrir uma história (a gata da Frau Sommer).
// Sem punição por ausência: quem some um mês volta e vê um resumo, não uma lista de perdas.
import * as db from '../store'
import { WORLD_EVENTS, eventById, inWindow, iso, proximaData, type WorldEvent } from './calendar'

export interface Aviso {
  id: string
  de: string // o texto do aviso, em alemão
  pt: string // resumo em português (glosa, só com ajuda)
  abre?: string // id da história que o aviso abre
  evento?: string // aviso de evento do calendário
}

// Avisos de todo dia (rodam por semana). Pessoas e lugares fictícios; nada de telefone de verdade.
export const AVISOS: Aviso[] = [
  { id: 'cidade-av-buecher', de: 'Zu verschenken: Kinderbücher und ein altes Fahrrad. Einfach klingeln, Gerberau 12, 2. Stock.', pt: 'Doa-se: livros infantis e uma bicicleta velha. É só tocar a campainha, Gerberau 12, 2º andar.' },
  { id: 'cidade-av-wg', de: 'Suche Mitbewohnerin für meine WG in der Wiehre: 16 m², ab Januar. Ich koche gern und habe eine Katze. Frag im Café am Augustinerplatz nach Jana!', pt: 'Procuro colega de apartamento na Wiehre: 16 m², a partir de janeiro. Gosto de cozinhar e tenho uma gata. Pergunte pela Jana no café da Augustinerplatz!' },
  { id: 'cidade-av-chor', de: 'Unser Chor sucht Tenöre! Wir proben donnerstags um halb acht. Noten lesen? Nicht nötig. Nur Lust aufs Singen.', pt: 'Nosso coral procura tenores! Ensaiamos às quintas às sete e meia. Ler partitura? Não precisa. Só vontade de cantar.' },
  { id: 'cidade-av-schluessel', de: 'Gefunden: ein Schlüsselbund mit rotem Anhänger, am Bächle vor dem Café. Liegt jetzt im Antiquariat Brandt.', pt: 'Achado: um molho de chaves com chaveiro vermelho, no Bächle em frente ao café. Está agora no antiquário do Herr Brandt.' },
  { id: 'cidade-av-fuehrung', de: 'Stadtführung für Neugierige: Treffpunkt am Fischbrunnen, sonntags um 14 Uhr. Eine Stunde, kostenlos. Ein alter Spruch sagt: Wer ins Bächle tritt, heiratet jemanden aus Freiburg!', pt: 'Passeio pela cidade para curiosos: encontro no Fischbrunnen, domingos às 14h. Uma hora, grátis. Segundo um dito popular, quem pisa num Bächle casa com alguém de Freiburg!' },
  { id: 'cidade-av-hunde', de: 'Liebe Hundebesitzer: Die Bächle sind kein Hundebad! Danke für Ihr Verständnis. Ihre Nachbarn aus der Gerberau.', pt: 'Caros donos de cachorro: os Bächle não são banheira de cachorro! Obrigado pela compreensão. Seus vizinhos da Gerberau.' },
  { id: 'cidade-av-nachhilfe', de: 'Nachhilfe in Mathe und Deutsch, von Studentin, 15 € pro Stunde. Auch für Erwachsene, die Deutsch lernen.', pt: 'Aulas particulares de matemática e alemão, por estudante, 15 € a hora. Também para adultos que aprendem alemão.' },
  { id: 'cidade-av-reinigung', de: 'Achtung: Am Mittwoch wird die Gerberau gereinigt. Bitte bis 8 Uhr alle Fahrräder wegstellen.', pt: 'Atenção: na quarta, a Gerberau vai ser limpa. Por favor, tirem todas as bicicletas até as 8h.' },
  { id: 'cidade-av-uhr', de: 'Ihre Uhr bleibt stehen? Uhrenwerkstatt Sommer, Konviktstraße. Reparatur und Beratung, auch für Kuckucksuhren.', pt: 'Seu relógio parou? Oficina de relógios Sommer, Konviktstraße. Conserto e orientação, inclusive para relógios cuco.' },
]

// Avisos dos eventos: aparecem até 10 dias antes e enquanto o evento dura.
export const AVISOS_EVENTO: Aviso[] = [
  { id: 'cidade-ev-weihnachtsmarkt', evento: 'weihnachtsmarkt', de: 'Der Weihnachtsmarkt ist da! Bis 23. Dezember, rund ums Rathaus. Neu: ein Holzschnitzer aus dem Schwarzwald mit Kuckucken.', pt: 'Chegou o mercado de Natal! Até 23 de dezembro, em volta da prefeitura. Novidade: um entalhador da Floresta Negra com cucos.' },
  { id: 'cidade-ev-nikolaus', evento: 'nikolaus', de: 'Der Nikolaus kommt! Am 6. Dezember um 17 Uhr auf dem Rathausplatz. Wer ein Gedicht aufsagt, bekommt eine Mandarine.', pt: 'O Nikolaus vem aí! Dia 6 de dezembro, às 17h, no Rathausplatz. Quem recitar um versinho ganha uma tangerina.' },
  { id: 'cidade-ev-narrenbier', evento: 'narrenbier', de: 'Am 11.11. beginnt die Fasnet, ganz ohne Maske. Am Abend: Laternenumzug für die Kinder.', pt: 'No dia 11/11 começa a Fasnet, sem máscara nenhuma. À noite: desfile de lanternas para as crianças.' },
  { id: 'cidade-ev-fasnet', evento: 'fasnet', de: 'Narri – Narro! Am Schmutzigen Dunschdig stürmen die Zünfte um 16 Uhr das Rathaus. Am Montag: großer Umzug durch die Altstadt.', pt: '"Narri – Narro!" Na quinta da Fasnet, as guildas tomam a prefeitura às 16h. Na segunda: grande desfile pela Altstadt.' },
  { id: 'cidade-ev-mess-fr', evento: 'fruehjahrsmess', de: "Die Frühjahrsmess' ist da: Riesenrad, Autoscooter und gebrannte Mandeln. Elf Tage lang auf dem Messplatz.", pt: 'Chegou a feira de primavera: roda-gigante, carrinho de bate-bate e amêndoas caramelizadas. Onze dias no recinto da feira.' },
  { id: 'cidade-ev-weinfest', evento: 'weinfest', de: 'Weinfest auf dem Münsterplatz: Donnerstag bis Dienstag, ab 17 Uhr. An jedem Stand gibt es auch Traubensaft.', pt: 'Festa do Vinho na Münsterplatz: de quinta a terça, a partir das 17h. Toda banca tem também suco de uva.' },
  { id: 'cidade-ev-mess-he', evento: 'herbstmess', de: "Herbstmess' auf dem Messplatz! Und nein, das ist kein Oktoberfest: das feiert man in München.", pt: 'Feira de outono no recinto da feira! E não, não é Oktoberfest: essa é festa de Munique.' },
]

// O aviso da Minka fica no mural até a história acabar.
export const AVISO_MINKA: Aviso = { id: 'cidade-av-minka', abre: 'cidade-minka', de: 'Katze entlaufen! Minka, grau getigert, ein weißes Ohr. Bitte nicht jagen! Uhrenwerkstatt Sommer, Konviktstraße.', pt: 'Gata fugiu! Minka, cinza rajada, uma orelha branca. Por favor, não corra atrás! Oficina de relógios Sommer, Konviktstraße.' }

// Semana ISO (segunda a domingo), para o mural trocar na segunda.
export function semana(d: Date): string {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const dia = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - dia)
  const ano = t.getUTCFullYear()
  const n = Math.ceil(((t.getTime() - Date.UTC(ano, 0, 1)) / 86400000 + 1) / 7)
  return `${ano}-W${String(n).padStart(2, '0')}`
}

const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }

// Faltam quantos dias para o evento (0 = acontecendo hoje; null = longe ou já passou)?
function emBreve(ev: WorldEvent, d: Date, antes = 10): number | null {
  if (inWindow(ev, d)) return 0
  const p = proximaData(ev, d)
  if (!p) return null
  const dias = Math.round((p.getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400000)
  return dias <= antes ? dias : null
}

// O mural desta semana: avisos de evento (até 10 dias antes), o da Minka enquanto ela não voltou, e três
// avisos comuns escolhidos pela semana.
export function mural(d: Date, opts: { minkaFeita?: boolean } = {}): Aviso[] {
  const ev = AVISOS_EVENTO.filter(a => { const e = eventById(a.evento!); return e && emBreve(e, d) !== null })
  const s = semana(d)
  const comuns = [...AVISOS].sort((a, b) => hash(s + a.id) - hash(s + b.id)).slice(0, 3)
  return [...ev, ...(opts.minkaFeita ? [] : [AVISO_MINKA]), ...comuns]
}

// ---------- o que mudou desde a última visita

export interface Visto { data: string; avisos: string[] } // data AAAA-MM-DD da última visita e avisos já vistos

export interface Novidade { tipo: 'diretor' | 'evento-comecou' | 'evento-acabou' | 'visitante-chegou' | 'visitante-foi' | 'aviso' | 'semana'; texto: string; evento?: string; aviso?: string }

const entre = (e: WorldEvent, a: Date, b: Date) => {
  for (let i = 1; i < 90; i++) { const x = new Date(a.getFullYear(), a.getMonth(), a.getDate() + i); if (x >= b) return false; if (inWindow(e, x)) return true }
  return false
}
const parse = (s: string) => { const [y, m, dd] = s.split('-').map(Number); return new Date(y, m - 1, dd) }

// Compara o mundo da última visita com o de hoje. Primeira visita: nada (a aba já mostra tudo).
export function novidades(visto: Visto | null, d: Date, avisosHoje: Aviso[], visitantes: Record<string, string>, nomes: Record<string, { nome: string }>): Novidade[] {
  if (!visto || visto.data === iso(d)) return visto ? avisosHoje.filter(a => !visto.avisos.includes(a.id)).map(a => ({ tipo: 'aviso' as const, texto: `Aviso novo no mural: ${a.pt}`, aviso: a.id })) : []
  const antes = parse(visto.data)
  const out: Novidade[] = []
  for (const e of WORLD_EVENTS) {
    if (e.rotina) continue
    const era = inWindow(e, antes), agora = inWindow(e, d)
    if (!era && agora) out.push({ tipo: 'evento-comecou', texto: `Começou: ${e.de} (${e.nome}), em ${e.lugar}. ${e.muda[0]}.`, evento: e.id })
    if (era && !agora && e.reprise) out.push({ tipo: 'evento-acabou', texto: `Acabou: ${e.de}. Ainda dá para jogar em reprise pelo Diário.`, evento: e.id })
    // começou e acabou enquanto você estava fora (até 90 dias): fica em reprise, sem cobrança
    if (!era && !agora && e.reprise && entre(e, antes, d)) out.push({ tipo: 'evento-acabou', texto: `Enquanto você esteve fora teve ${e.de} (${e.nome}). Dá para jogar em reprise pelo Diário.`, evento: e.id })
  }
  for (const [npc, ev] of Object.entries(visitantes)) {
    const e = eventById(ev)
    if (!e) continue
    const era = inWindow(e, antes), agora = inWindow(e, d)
    if (!era && agora) out.push({ tipo: 'visitante-chegou', texto: `${nomes[npc]?.nome || npc} chegou à cidade para o ${e.nome}.`, evento: ev })
    if (era && !agora) out.push({ tipo: 'visitante-foi', texto: `${nomes[npc]?.nome || npc} voltou para casa depois do ${e.nome}. Volta na próxima temporada.`, evento: ev })
  }
  if (semana(antes) !== semana(d)) out.push({ tipo: 'semana', texto: 'O mural da Münsterplatz tem avisos novos desta semana.' })
  for (const a of avisosHoje) if (!visto.avisos.includes(a.id) && (a.evento || a.abre)) out.push({ tipo: 'aviso', texto: `No mural: ${a.pt}`, aviso: a.id })
  return out
}

// Gravação da frente (rpg/cidade/…): só a data da última visita e os avisos vistos.
export const VISTO_PATH = 'rpg/cidade/visto'
export function cleanVisto(x: unknown): Visto | null {
  const v = x as Visto | null
  return v && typeof v.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.data) ? { data: v.data, avisos: Array.isArray(v.avisos) ? v.avisos.filter(a => typeof a === 'string').slice(-60) : [] } : null
}
export const loadVisto = async (): Promise<Visto | null> => cleanVisto(await db.get(VISTO_PATH).catch(() => null))
export const saveVisto = (v: Visto) => db.put(VISTO_PATH, v, 300)

// Visita simulada pelo Diretor, a mesma que o Diário mostra; sem reexecutar o relógio.
export function novidadesDiretor(visita: { novidades: readonly string[] } | null | undefined): Novidade[] {
  return (visita?.novidades || []).map(texto => ({ tipo: 'diretor', texto }))
}
