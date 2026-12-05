// Cenas curadas locais: nenhuma chamada a LLM. Para termos fora do pequeno glossário
// reaproveitamos uma glosa segura do card; se não houver uma pista que permita recuperar
// o sentido, o adaptador prefere a revisão direta a inventar um diálogo ou vazar o alvo.
import type { Card } from '../../fsrs'
import type { Level } from '../../languages'
import { eventById } from '../calendar'
import { WORLD_NPCS } from '../stories'
import { LUGARES } from '../routines'
import type { Origin } from '../provenance'
import { formasAceitas, normalizar, revelaAlvo } from './avaliar'
import { contextosDoCard } from '../inventario/termos'
import type { ModalidadeCena, Perfil } from './perfis'

type Linha = { de: string; pt: string }
type Modelo = { A0: Linha; B1: Linha; acao: string }
const MODELOS: Record<ModalidadeCena, Modelo> = {
  'pedido-falado': {
    A0: { de: 'Guten Tag! Ich brauche Ihre Hilfe. Sagen Sie mir das Wort, bitte.', pt: 'Bom dia! Preciso da sua ajuda. Diga-me a palavra, por favor.' },
    B1: { de: 'Gut, dass Sie gerade da sind! Im Zettel fehlt noch ein Ausdruck. Können Sie mir sagen, welcher?', pt: 'Que bom que está aqui! Falta uma expressão no recado. Pode me dizer qual?' },
    acao: 'Diga o termo para completar o recado.',
  },
  'pedido-escrito': {
    A0: { de: 'Hier ist ein Zettel. Bitte schreiben Sie das Wort auf.', pt: 'Aqui está um papel. Escreva a palavra, por favor.' },
    B1: { de: 'Auf diesem Zettel ist eine Stelle frei geblieben. Können Sie dort den passenden Ausdruck eintragen?', pt: 'Ficou um espaço em branco neste papel. Pode preencher com a expressão adequada?' },
    acao: 'Escreva o termo que falta no papel.',
  },
  identificar: {
    A0: { de: 'Schauen Sie mal. Wie heißt das?', pt: 'Olhe só. Como se chama isso?' },
    B1: { de: 'Bevor ich das hier eintrage: Wie würden Sie das auf Deutsch nennen?', pt: 'Antes de eu registrar isto: como chamaria isso em alemão?' },
    acao: 'Identifique pelo nome em alemão, sem alternativas.',
  },
  descrever: {
    A0: { de: 'Wie sagt man das? Ich mache eine Notiz.', pt: 'Como se diz isso? Vou fazer uma anotação.' },
    B1: { de: 'Ich möchte das möglichst genau beschreiben. Welchen Ausdruck würden Sie für meine Notiz verwenden?', pt: 'Quero descrever isto com precisão. Qual expressão usaria para a minha anotação?' },
    acao: 'Recupere o termo que melhor descreve o que o NPC precisa anotar.',
  },
  'compra-entrega': {
    A0: { de: 'Das ist für den Kunden. Was fehlt auf dem Zettel?', pt: 'Isto é para o cliente. O que falta no recado?' },
    B1: { de: 'Bevor die Bestellung rausgeht, muss ich diese Angabe ergänzen. Können Sie mir dabei helfen?', pt: 'Antes de a encomenda sair, preciso completar este dado. Pode me ajudar?' },
    acao: 'Complete o recado da encomenda com o termo em alemão.',
  },
  escuta: {
    A0: { de: 'Hören Sie bitte zu. Welches Wort suche ich?', pt: 'Escute, por favor. Qual palavra estou procurando?' },
    B1: { de: 'Hören Sie sich meine Erklärung an. Welcher Ausdruck passt dazu? Den notiere ich mir für später.', pt: 'Ouça a minha explicação. Qual expressão combina? Vou anotá-la para depois.' },
    acao: 'Ouça a descrição e recupere o termo em alemão. O texto fica disponível.',
  },
}

// Definições independentes do enunciado do card; sem o lema nem flexões.
// As glosas são pistas de sentido, não uma forma alemã disfarçada.
const DICAS: Record<string, { A0: string; B1: string; pt: string; contexto: string }> = {
  brot: { A0: 'Man isst es oft zum Frühstück. Es ist aus Mehl und Wasser.', B1: 'Man backt es aus Mehl und Wasser und schneidet es meist in Scheiben.', pt: 'pão', contexto: 'A cliente quer levar um alimento assado para fatiar no café da manhã.' },
  brezel: { A0: 'Sie ist braun, mit Salz. Sie hat drei Löcher.', B1: 'Ein Gebäck mit drei Öffnungen und oft groben Salzkörnern auf der braunen Oberfläche.', pt: 'pão salgado em forma de nó (pretzel)', contexto: 'A forma lembra dois braços cruzados.' },
  mehl: { A0: 'Es ist weiß. Man braucht es zum Backen.', B1: 'Ein feines Pulver aus gemahlenem Getreide; damit beginnt man beim Backen.', pt: 'farinha', contexto: 'É o pó que sai da moagem dos grãos.' },
  teig: { A0: 'Mehl und Wasser zusammen. Man muss noch backen.', B1: 'Die geknetete Mischung aus Mehl und Flüssigkeit, bevor sie in den Ofen kommt.', pt: 'massa crua', contexto: 'É o que a padeira sova antes de levar ao forno.' },
  hefe: { A0: 'Damit wird der Teig groß und weich.', B1: 'Ein Pilz, der beim Backen durch Gärung die Mischung aufgehen lässt.', pt: 'fermento biológico', contexto: 'Faz a massa crescer.' },
  apfel: { A0: 'Rot oder grün. Er wächst am Baum.', B1: 'Eine runde Frucht mit Kerngehäuse, oft rot oder grün.', pt: 'maçã', contexto: 'A fruta de casca lisa e miolo com sementes.' },
  erdbeere: { A0: 'Rot und süß, mit vielen kleinen Punkten.', B1: 'Eine rote, süße Frucht mit kleinen Nüsschen auf der Oberfläche.', pt: 'morango', contexto: 'É uma fruta vermelha pequena, com os pontinhos por fora.' },
  tasse: { A0: 'Klein, mit einem Henkel. Für Kaffee oder Tee.', B1: 'Ein kleines Trinkgefäß mit Henkel, aus dem man gern Kaffee oder Tee trinkt.', pt: 'xícara / caneca com alça', contexto: 'O recipiente tem uma alça para segurar sem queimar a mão.' },
  becher: { A0: 'Man trinkt daraus. Oft ohne Henkel.', B1: 'Ein Trinkgefäß, häufig höher als breit und ohne Henkel.', pt: 'copo / caneco sem alça', contexto: 'Um recipiente para beber, geralmente sem alça.' },
  stern: { A0: 'Er leuchtet in der Nacht. Die Sonne ist auch einer.', B1: 'Ein Himmelskörper, der selbst Licht ausstrahlt, wie unsere Sonne.', pt: 'estrela', contexto: 'Não é um planeta: emite luz própria.' },
  mond: { A0: 'Er ist nachts am Himmel. Er ist oft rund.', B1: 'Der natürliche Begleiter unserer Erde, den wir in verschiedenen Phasen sehen.', pt: 'lua', contexto: 'O satélite natural da Terra.' },
  planet: { A0: 'Die Erde ist einer. Er ist rund und umkreist die Sonne.', B1: 'Ein annähernd runder Himmelskörper, der um die Sonne kreist und selbst nicht leuchtet.', pt: 'planeta', contexto: 'A Terra e Marte são exemplos.' },
  teleskop: { A0: 'Damit sieht man den Himmel ganz nah.', B1: 'Ein optisches Instrument, mit dem man sehr weit entfernte Himmelskörper beobachten kann.', pt: 'telescópio', contexto: 'O instrumento para observar o céu de perto.' },
  buch: { A0: 'Viele Seiten. Man kann es lesen.', B1: 'Bedruckte Seiten, die zusammen zwischen zwei Deckeln gebunden sind.', pt: 'livro', contexto: 'Tem páginas encadernadas.' },
  leine: { A0: 'Damit bleibt Luna bei uns.', B1: 'Ein Band, an dem man beim Spaziergang den Hund führt.', pt: 'guia de cachorro', contexto: 'Liga a mão do dono à coleira da Luna.' },
  hund: { A0: 'Luna ist einer. Er bellt.', B1: 'Ein Haustier, das bellt und Menschen oft beim Spaziergang begleitet.', pt: 'cão', contexto: 'É o animal da Frau Keller.' },
  hammer: { A0: 'Damit kommt ein Nagel ins Holz.', B1: 'Ein Werkzeug mit einem schweren Kopf, mit dem man Nägel einschlägt.', pt: 'martelo', contexto: 'A ferramenta usada para bater um prego.' },
  holz: { A0: 'Es kommt vom Baum. Man macht Möbel daraus.', B1: 'Das Material aus dem Stamm eines Baumes, aus dem man Möbel und viele andere Dinge fertigt.', pt: 'madeira', contexto: 'O material que vem do tronco da árvore.' },
  pfand: { A0: 'Man zahlt es für eine Tasse oder Flasche und bekommt es zurück.', B1: 'Ein kleiner Betrag, den man für ein Gefäß bezahlt und bei der Rückgabe wiederbekommt.', pt: 'caução retornável', contexto: 'Valor pago pelo recipiente no mercado, devolvido se a peça voltar ao balcão.' },
  gluehweintasse: { A0: 'Ein warmes Gefäß aus Keramik auf dem Weihnachtsmarkt.', B1: 'Ein festliches Keramikgefäß mit Henkel, das man auf dem Weihnachtsmarkt als Andenken behalten kann.', pt: 'caneca de vinho quente', contexto: 'A peça de cerâmica usada para bebida quente no Rathausplatz.' },
  kruste: { A0: 'Sie ist außen am Brot und oft knusprig.', B1: 'Die braune, knusprige Außenschicht eines frisch gebackenen Gebäcks.', pt: 'crosta do pão', contexto: 'A casca dourada e crocante por fora do pão.' },
  kassenbon: { A0: 'Ein kleiner Zettel nach dem Bezahlen. Darauf steht die Summe.', B1: 'Der gedruckte Beleg, den man nach dem Bezahlen erhält und auf dem alle Posten stehen.', pt: 'recibo de caixa', contexto: 'O papel impresso entregue no caixa com os itens e o total.' },
  rueckgeld: { A0: 'Man zahlt bar und bekommt diesen Rest zurück.', B1: 'Der Betrag, den man bei Barzahlung herausbekommt, wenn man mehr gegeben hat als die Summe.', pt: 'troco', contexto: 'O dinheiro devolvido quando você paga em espécie um valor maior que a conta.' },
  lupe: { A0: 'Ein Glas mit Griff. Damit sieht man kleine Zeichen größer.', B1: 'Ein kleines Handglas, mit dem sich winzige Zeichen und Stempel deutlich vergrößern lassen.', pt: 'lupa', contexto: 'A lente de mão usada para ler inscrições bem pequenas.' },
  laterne: { A0: 'Sie hat Glas und gibt am Abend Licht. Man stellt sie gern ans Fenster.', B1: 'Ein kleines tragbares Gehäuse mit Glas, das abends Licht spendet.', pt: 'lanterna', contexto: 'O objeto de vidro que ilumina a janela quando escurece.' },
  tuete: { A0: 'Sie ist aus Papier. Man trägt darin Einkäufe nach Hause.', B1: 'Ein leichter Beutel aus Papier, in dem man Einkäufe von der Bäckerei mitnimmt.', pt: 'saco', contexto: 'A embalagem de papel usada na padaria.' },
  brotform: { A0: 'Sie ist aus Holz. Darin bekommt der Teig seine Gestalt.', B1: 'Ein geschnitztes Holzgefäß, das dem Teig vor dem Backen eine feste Gestalt gibt.', pt: 'forma de pão', contexto: 'O molde de madeira usado antes de assar a massa.' },
  krater: { A0: 'Eine runde Mulde auf dem Mond.', B1: 'Eine runde Vertiefung auf der Oberfläche eines Himmelskörpers, entstanden durch einen Einschlag.', pt: 'cratera', contexto: 'As marcas circulares visíveis na superfície da Lua pelo telescópio.' },
  schluesselbund: { A0: 'Viele kleine Metallteile an einem Ring. Damit öffnet man Türen.', B1: 'Ein Ring mit mehreren Metallteilen, mit denen man Haustür, Briefkasten und Werkstatt öffnet.', pt: 'molho de chaves', contexto: 'O conjunto de peças na mesma argola usado para abrir portas.' },
}

export interface ItemEvocado { id: string; origem: Origin; posseAtual?: boolean }
export interface Cena {
  modalidade: ModalidadeCena
  nivel: 'A0/A1' | 'B1'
  motivo: string
  fala: string
  glosa?: string
  acao: string
  /** Pista de sentido já oferecida na situação, não a solução. */
  pedido: string
  pistas: [string, string, string]
  alvo: string
  formas: string[]
  /** Alternativas opcionais, só mostradas depois de escolher reconhecimento. */
  opcoes?: string[]
  /** Reconhecimento semântico curado (em português): não exibe a forma alemã. */
  reconhecimentoAceita?: string[]
  pistaGlosa?: string
  sucesso: string
  reparo: string
  item?: ItemEvocado
}

const GRUPOS = [
  ['Brot', 'Brezel', 'Mehl', 'Teig', 'Hefe'],
  ['Apfel', 'Erdbeere', 'Birne', 'Traube'],
  ['Stern', 'Mond', 'Planet', 'Teleskop'],
  ['Tasse', 'Becher', 'Hammer', 'Holz'],
  ['Hund', 'Leine', 'Decke', 'Napf'],
]
function opcoesPara(c: Card, alvo: string, formas: string[]): string[] | undefined {
  const grupo = GRUPOS.find(g => g.some(w => normalizar(w, 'de') === normalizar(alvo, 'de')))
  if (!grupo) return undefined
  const outras = grupo.filter(w => !revelaAlvo(w, formas, 'de')).slice(0, 2)
  if (outras.length < 2) return undefined
  const i = [...c.id].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 3
  outras.splice(i, 0, alvo)
  return outras
}

const compact = (s?: string) => (s || '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim()
const dataPt = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split('-').reverse().join('/') : d

// Não usa nome do objeto na fala inicial: quando o alvo é Tasse, mencionar "die Tasse"
// invalidaria a recuperação. Recorda o evento/lugar real e deixa o jogador recuperar o nome.
function evocacao(item: ItemEvocado, formas: string[]): Linha {
  const origem = item.origem
  const ev = origem.evento && eventById(origem.evento)
  const limpa = (s?: string) => !!s && !revelaAlvo(s, formas, 'de')
  if (ev && limpa(ev.de)) return { de: ev.id === 'weihnachtsmarkt' ? 'Sie haben doch damals etwas vom Weihnachtsmarkt mitgenommen. Erinnern Sie sich?' : `Sie haben damals etwas mitgenommen, bei der Veranstaltung „${ev.de}“. Erinnern Sie sich?`, pt: `Você levou uma lembrança de lá: ${ev.nome}. Lembra?` }
  const lugar = (Object.hasOwn(LUGARES, origem.lugar) ? LUGARES[origem.lugar] : undefined) || Object.values(LUGARES).find(l => origem.lugar?.includes(l.de))
  if (lugar && lugar.id !== 'casa' && limpa(lugar.de)) return { de: `Sie haben doch damals etwas mitgenommen. Dort, bei ${lugar.de}. Erinnern Sie sich?`, pt: `Você levou uma lembrança naquela visita a ${lugar.nome}. Lembra?` }
  const npc = origem.com && WORLD_NPCS[origem.com]
  if (npc && npc.lingua === 'de' && limpa(npc.nome)) return { de: `Sie haben doch damals bei ${npc.nome} etwas mitgenommen. Erinnern Sie sich?`, pt: `Você levou uma lembrança naquela visita a ${npc.nome}. Lembra?` }
  return { de: 'Sie haben doch damals etwas mitgenommen. Erinnern Sie sich?', pt: 'Você levou uma lembrança naquela ocasião. Lembra?' }
}

// Fatia vertical: pedido realmente deixado por uma cliente, não um NPC
// perguntando a tradução de um card. A resposta completa a encomenda.
function encomendaPao(nivel: 'A0' | 'B1', modalidade: ModalidadeCena): Linha {
  const escrever = modalidade === 'pedido-escrito'
  return nivel === 'A0'
    ? { de: `Eine Kundin wartet. Sie möchte etwas aus Mehl und Wasser, in Scheiben. ${escrever ? 'Was schreibe ich auf den Zettel?' : 'Was packe ich ein?'}`, pt: `Uma cliente espera. Quer algo feito de farinha e água, em fatias. ${escrever ? 'O que anoto no recado?' : 'O que embrulho?'}` }
    : { de: `Eine Kundin hat gerade angerufen. Sie braucht etwas aus Mehl und Wasser, am besten schon in Scheiben geschnitten. ${escrever ? 'Was soll ich für meine Kollegin auf den Zettel schreiben?' : 'Was lege ich für sie zurück?'}`, pt: 'Uma cliente acabou de ligar. Precisa de algo feito de farinha e água, de preferência já fatiado. O que separo para ela?' }
}

export function criarCena(lang: string, c: Card, p: Perfil, nivel: Level, modalidade: ModalidadeCena, item?: ItemEvocado): Cena | null {
  if (lang !== 'de') return null // outros idiomas ganham curadoria própria, não textos alemães
  const alvo = compact(c.lemma)
  const formas = formasAceitas(c, lang)
  if (!alvo || alvo.length > 120 || !formas.length || formas.some(f => f.length > 120)) return null
  const iniciante = ['A0', 'A1', 'A2'].includes(nivel)
  const modelo = MODELOS[modalidade]
  const pao = p.npc === 'frau-hug' && normalizar(alvo, lang) === 'brot' && !item
  const v = pao ? encomendaPao(iniciante ? 'A0' : 'B1', modalidade) : iniciante ? modelo.A0 : modelo.B1
  const lema = normalizar(alvo, lang)
  const d = Object.hasOwn(DICAS, lema) ? DICAS[lema] : undefined
  const segura = (s: string) => !!s && s.length <= 240 && !revelaAlvo(s, formas, lang)
  const ctxs = contextosDoCard(c)
  const glosasPt = new Set(ctxs.map(x => compact(x.glosa).toLocaleLowerCase('pt')))
  const ptCard = compact(c.pt)
  const ptLegado = ctxs.find(x => compact(x.tr) === ptCard)?.glosa
  const pt = compact(ptLegado) || ptCard || d?.pt || ''
  const deLimpo = compact(c.de)
  // Nunca injetar glosa em português de cards legados do inventário na fala alemã/TTS.
  const deDoCard = deLimpo && !glosasPt.has(deLimpo.toLocaleLowerCase('pt')) ? deLimpo : ''
  const dicaDe = (iniciante ? d?.A0 : d?.B1) || deDoCard
  // A fala é uma pergunta + descrição, jamais lê a frente/verso do flashcard.
  const descricao = segura(dicaDe) ? dicaDe : ''
  const pedido = iniciante && segura(pt) ? pt : descricao
  if (!pedido || !segura(pedido)) return null
  const e = item && evocacao(item, formas)
  const fala = [e?.de, v.de, pao ? '' : descricao].filter(Boolean).join(' ')
  const glosa = iniciante ? [e?.pt, v.pt].filter(Boolean).join(' ') : undefined
  const origem = item?.origem
  const localSeguro = origem?.lugar && segura(origem.lugar) ? ` em ${origem.lugar}` : ''
  const npcNome = WORLD_NPCS[p.npc]?.nome || 'A pessoa'
  const motivo = origem ? `${npcNome} lembra da sua visita${localSeguro} (${dataPt(origem.quando)}). ${item?.posseAtual ? 'A lembrança está na sua bolsa. ' : ''}${p.motivo}` : p.motivo
  const cloze = compact(c.front.replace(/\*\*[^*]+\*\*/g, '…'))
  const contexto = d?.contexto || (cloze.includes('…') && cloze.length > 4 && segura(cloze) ? cloze : '')
  const categoria = `Pense no assunto desta visita: ${p.assuntos[0]}.`
  const pista1 = contexto && segura(contexto) ? contexto : segura(compact(c.ctx?.tr)) ? compact(c.ctx?.tr)
    : segura(categoria) ? categoria : 'Relacione a descrição ao recado que precisa completar.'
  const letra = normalizar(alvo, lang)[0]
  // Para a pista não revelar integralmente alvos de uma letra, omitimos a inicial nesses casos.
  const inicial = normalizar(alvo, lang).length > 1 ? `“${letra}”` : ''
  const dicaLetra = inicial ? `A forma de dicionário começa com ${inicial}.` : 'É a forma de dicionário, sem o artigo.'
  const pista2 = segura(dicaLetra) ? dicaLetra : inicial
  if (!segura(pista2)) return null
  const cena: Cena = { modalidade, nivel: iniciante ? 'A0/A1' : 'B1', motivo, fala, glosa, acao: pao ? (modalidade === 'pedido-escrito' ? 'Anote em alemão o alimento que a cliente quer.' : 'Diga o que separar para a cliente, em alemão.') : modelo.acao, pedido, pistas: [pista1, pista2, alvo], alvo, formas, opcoes: opcoesPara(c, alvo, formas), sucesso: p.sucesso, reparo: p.reparo, item }
  // Guarda TODOS os campos mostrados antes de submeter, inclusive nomes próprios na cena,
  // pistas leves e glosa. Se o termo é muito genérico para esta fala, não força a revisão.
  if ([cena.fala, cena.glosa || '', cena.motivo, cena.acao, cena.pedido, pista1].some(s => revelaAlvo(s, formas, lang))) return null
  return cena
}
