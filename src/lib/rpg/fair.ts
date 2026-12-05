// A feira, seus comerciantes e o acervo B 17 são ficcionais. A praça e o mercado existem:
// https://visit.freiburg.de/en/muenstermarkt-cathedral-market-1
import { FAIR_ANCHORS } from '../world/fair'
import type { CollectionDef } from './collections'
import type { ItemDef } from './items'
import type { PilotLevel } from './pilot'
import { ASSISTED_FROM, type Edge, type QNode, type QuestDef, type Run } from './quest'

const region = 'de-altstadt'
const fair = 'feira-bussola'
const photo = 'feira-fotografia'
const stall = 'Banca de Herr Brandt · Münsterplatz'
const market = 'Banca de peças · Münsterplatz'
const workshop = 'Oficina do antiquário'
const archive = 'Arquivo do antiquário'

export const FAIR_ITEMS: ItemDef[] = [
  { id: 'corpo-b17', nome: 'Gehäuse B 17', glosa: 'bússola de agrimensor com o visor rachado', kind: 'objeto', origem: FAIR_ANCHORS.brandt.id, usos: [fair], raridade: 'incomum', protegido: true, unico: true },
  { id: 'broche-feira', nome: 'Anstecknadel', glosa: 'broche de latão da feira de Freiburg', kind: 'lembranca', origem: FAIR_ANCHORS.brandt.id, usos: [fair], raridade: 'incomum', unico: true },
  { id: 'vidro-b17', nome: 'Ersatzglas', glosa: 'visor de reposição', kind: 'materia', origem: 'banca de peças, Freiburg', usos: [fair], raridade: 'comum', protegido: true, unico: true },
  { id: 'bussola-b17', nome: 'Vermessungskompass B 17', glosa: 'bússola restaurada na oficina de Brandt para a feira de Freiburg', kind: 'objeto', origem: workshop, usos: [fair, photo], raridade: 'raro', protegido: true, unico: true },
  { id: 'catalogo-b17', nome: 'Ausstellungskatalog', glosa: 'catálogo da exposição, com a bússola B 17 e o crédito da restauração', kind: 'lembranca', origem: stall, usos: [], raridade: 'incomum', unico: true },
  { id: 'foto-b17', nome: 'Werkstattabzug B 17', glosa: 'cópia da fotografia de oficina de Brandt, antes do reparo na feira de Freiburg', kind: 'lembranca', origem: archive, usos: [], raridade: 'incomum', unico: true },
]

const restoration: CollectionDef = {
  id: 'restauro-b17', nome: 'Bússola B 17',
  pecas: [
    { item: 'corpo-b17', pista: 'Brandt deixou o estojo sobre a banca.' },
    { item: 'vidro-b17', pista: 'Meier vende visores. O antiquário também tem peças de reserva.' },
  ],
  produto: 'bussola-b17', desbloqueia: ['vitrine'],
}

function node(id: string, lugar: string, objetivo: string, ajuda: QNode['ajuda'], saidas: Edge[], checkpoint = false): QNode {
  return { id, lugar, regiao: region, objetivo, ajuda, saidas, checkpoint }
}
function end(id: string, lugar: string, objetivo: string): QNode {
  return { id, lugar, regiao: region, objetivo, saidas: [] }
}
function reading(edge: Edge, alvo: string): Edge[] {
  const normal: Edge = { ...edge, desafio: { lingua: 'de', modalidade: 'ler', alvo } }
  return [normal, { ...normal, id: edge.id + '-ajuda', op: edge.op || edge.id, assistida: true }]
}

export const FAIR_QUEST: QuestDef = {
  id: fair, evento: 'Feira das descobertas', titulo: 'A feira das descobertas', version: 1, casa: region, inicio: 'banca',
  fins: ['vendida', 'exposta', 'guardada'], colecoes: [restoration],
  nos: [
    node('banca', stall, 'A vitrine da feira está pronta. No veludo, só a marca redonda onde deveria estar uma bússola. Brandt deixou o instrumento no estojo, com um broche preso à alça.',
      ['Abra o estojo de madeira.', 'A etiqueta está presa à alça.', 'Brandt oferece a bússola a quem a consertar.', 'Sprung é uma rachadura. Glas é vidro.', 'Aceite o estojo de Brandt ou retire-o com o bilhete assinado.'], [
        { id: 'aceitar-estojo', acao: 'pegar', npc: FAIR_ANCHORS.brandt.id, texto: 'Receber o estojo e o broche de Brandt', para: 'pecas', op: 'estojo', dar: { 'corpo-b17': 1, 'broche-feira': 1 } },
        { id: 'retirar-estojo', acao: 'ler', texto: 'Retirar o estojo com a autorização presa à alça', para: 'pecas', op: 'estojo', dar: { 'corpo-b17': 1, 'broche-feira': 1 } },
      ]),
    node('pecas', market, 'Meier separou um visor pronto para usar. Brandt deixou também uma gaveta de sobras de conserto. Se encontrar uma peça que sirva, você pode ficar com ela.',
      ['Você precisa de um visor para a bússola.', 'A ficha vem no estojo. O caderno está no balcão.', 'A ficha traz uma medida. O caderno identifica o formato.', 'Durchmesser é o diâmetro. Flach significa plano.', 'Para conseguir a peça de graça, consulte a ficha e o caderno e abra a gaveta.'], [
        { id: 'comprar-vidro', acao: 'comprar', texto: 'Comprar o visor de Meier por € 4', npc: FAIR_ANCHORS.meier.id, para: 'oficina', op: 'visor', tomar: { euro: 4 }, dar: { 'vidro-b17': 1 } },
        { id: 'trocar-broche', acao: 'trocar', texto: 'Trocar o broche da feira pelo visor', npc: FAIR_ANCHORS.meier.id, para: 'oficina', op: 'visor', tomar: { 'broche-feira': 1 }, dar: { 'vidro-b17': 1 } },
        { id: 'ver-ficha', acao: 'examinar', texto: 'Virar a ficha presa ao estojo', para: 'ficha', marca: ['medida'] },
        { id: 'ver-caderno', acao: 'ler', texto: 'Procurar B 17 no caderno da oficina', para: 'caderno', marca: ['formato'] },
        { id: 'abrir-gavetas', acao: 'examinar', texto: 'Comparar as três sobras de vidro', para: 'gavetas', flags: ['medida', 'formato'] },
      ], true),
    node('ficha', market, 'O desenho da bússola tem uma linha de cota que atravessa a abertura de uma borda à outra.',
      ['Veja as extremidades da linha.', 'A linha passa pelo centro.', 'O valor impresso descreve só a medida.', 'Öffnung é a abertura do estojo.', 'Anote 38 mm. Falta conferir o formato.'], [
        { id: 'voltar-ficha', acao: 'anotar', texto: 'Guardar a medida e voltar à banca', para: 'pecas' },
      ]),
    node('caderno', market, 'Brandt usou a mesma página para duas encomendas. Um desenho de relógio ocupa a linha de baixo.',
      ['Procure a marca da bússola.', 'A outra linha é de um relógio de bolso.', 'Os dois pedidos especificam formatos diferentes.', 'Flach é plano. Gewölbt é curvo.', 'B 17 pede vidro plano. Falta conferir a medida.'], [
        { id: 'voltar-caderno', acao: 'anotar', texto: 'Guardar a anotação e voltar à banca', para: 'pecas' },
      ]),
    node('gavetas', market, 'As três sobras estão sobre moldes de papel. Você pode experimentar uma sem danificar o instrumento.',
      ['Compare o estojo com os moldes.', 'Uma peça pequena demais escapa do aro.', 'Duas peças têm a medida certa. Confira o pedido de Brandt.', 'Na ficha, 38 mm. No caderno, flach significa plano.', 'Escolha o molde de 38 mm com a palavra flach.'], [
        { id: 'vidro-curvo', treina: [], acao: 'examinar', texto: '38 mm · gewölbt', para: 'tampa-alta', marca: ['provou-vidro-errado'] },
        ...reading({ id: 'separar-vidro', treina: ['investigacao', 'avaliacao'], acao: 'pegar', texto: '38 mm · flach', para: 'oficina', op: 'visor', dar: { 'vidro-b17': 1 } }, 'cruzar medida e formato em duas fichas de oficina'),
        { id: 'vidro-estreito', treina: [], acao: 'examinar', texto: '36 mm · flach', para: 'folga-aro', marca: ['provou-vidro-errado'] },
        { id: 'reler-fichas', acao: 'ler', texto: 'Voltar às fichas da banca', para: 'pecas' },
      ]),
    node('tampa-alta', market, 'O molde bate nas bordas, mas a tampa do estojo encosta no alto do vidro. É por isso que havia um relógio desenhado na outra linha.',
      ['A medida está certa.', 'Observe a altura do vidro.', 'O relógio e a bússola pedem formatos diferentes.', 'Gewölbt é curvo.', 'Volte aos moldes e procure 38 mm · flach.'], [
        { id: 'devolver-curvo', acao: 'examinar', texto: 'Devolver o vidro ao molde', para: 'gavetas' },
      ]),
    node('folga-aro', market, 'Sobra uma meia-lua de papel entre o vidro e o contorno do estojo. Nem vale a pena tirar o aro da bússola.',
      ['O formato parece certo.', 'Compare o vidro com o contorno.', 'A abertura é mais larga.', 'Durchmesser é o diâmetro.', 'Volte aos moldes e procure 38 mm · flach.'], [
        { id: 'devolver-estreito', acao: 'examinar', texto: 'Devolver o vidro ao molde', para: 'gavetas' },
      ]),
    node('oficina', workshop, 'A marca N do estojo está voltada para você. Há um calço de papel sob a agulha. O visor novo continua sobre o pano da bancada.',
      ['Teste o movimento antes de pôr o visor.', 'Examine o papel sob a ponta.', 'O papel segura a agulha para o transporte.', 'Papierstreifen é uma tira de papel.', 'Retire o calço e gire o estojo para testar a agulha.'], [
        { id: 'testar-com-calco', acao: 'examinar', texto: 'Girar o estojo com o calço', para: 'agulha-presa' },
        { id: 'retirar-calco', acao: 'examinar', texto: 'Puxar o calço de papel', para: 'sem-calco' },
      ], true),
    node('agulha-presa', workshop, 'Um quarto de volta. O N mudou de lado e a agulha foi junto. A ponta ainda está presa ao mostrador pela tira de papel.',
      ['Compare a ponta com o N pintado.', 'Eles giraram juntos.', 'O papel ainda prende a ponta.', 'Erst herausziehen significa retirar primeiro.', 'Reponha o estojo na posição inicial e puxe o calço.'], [
        { id: 'soltar-agulha', acao: 'examinar', texto: 'Voltar à posição inicial e puxar o calço', para: 'sem-calco' },
      ]),
    node('sem-calco', workshop, 'O calço saiu inteiro. O N volta a ficar diante de você. Guarde a posição da ponta vermelha antes de mexer no estojo.',
      ['Observe a ponta vermelha.', 'A rosa com as letras está presa ao estojo.', 'Gire a caixa para comparar a posição da agulha.', 'Vierteldrehung é um quarto de volta.', 'Gire o estojo um quarto de volta para a direita.'], [
        { id: 'girar-estojo', acao: 'examinar', texto: 'Girar o estojo um quarto de volta', para: 'agulha-livre' },
      ]),
    node('agulha-livre', workshop, 'O N da rosa foi para o lado. A ponta vermelha permaneceu na direção de antes. Agora o visor pode fechar o estojo.',
      ['Confira onde ficou a ponta vermelha.', 'O calço já está fora.', 'A agulha agora gira livre do estojo.', 'Das Glas einsetzen significa encaixar o vidro.', 'Encaixe o visor no aro e leve a bússola à vitrine.'], [
        { id: 'testar-novamente', acao: 'examinar', texto: 'Voltar o estojo e repetir o teste', para: 'sem-calco' },
        { id: 'restaurar-bussola', acao: 'combinar', texto: 'Encaixar o visor no aro', montar: restoration.id, para: 'vitrine' },
      ]),
    node('vitrine', stall, 'A agulha volta ao norte. O bilhete de Brandt deixa a decisão nas suas mãos. Uma compradora ofereceu € 8. A vitrine ainda tem espaço.',
      ['A bússola já está restaurada.', 'Consulte as opções da feira.', 'A exposição põe seu trabalho no catálogo.', 'Behalten significa ficar com o objeto.', 'Venda por € 8, entregue à exposição ou fique com a bússola.'], [
        { id: 'vender-bussola', acao: 'entregar', texto: 'Aceitar a oferta de € 8', para: 'vendida', tomar: { 'bussola-b17': 1 }, dar: { euro: 8 } },
        { id: 'expor-bussola', acao: 'entregar', texto: 'Ceder a bússola à exposição e receber o catálogo', para: 'exposta', tomar: { 'bussola-b17': 1 }, dar: { 'catalogo-b17': 1 } },
        { id: 'guardar-bussola', acao: 'pegar', texto: 'Guardar a bússola na própria coleção', para: 'guardada', requer: { 'bussola-b17': 1 } },
      ], true),
    end('vendida', stall, 'A compradora leva o estojo debaixo do braço. Os € 8 da venda estão na sua carteira.'),
    end('exposta', stall, 'A bússola ocupa a marca redonda no veludo. Brandt anotou a restauração no catálogo. Sua cópia está na bolsa.'),
    end('guardada', stall, 'Você fecha o estojo e leva a bússola. Brandt guarda a fotografia do visor rachado na gaveta de provas.'),
  ],
}

export const FAIR_FOLLOWUP: QuestDef = {
  id: photo, evento: 'Feira das descobertas', titulo: 'A prova de contato', version: 1, casa: region, inicio: 'arquivo', fins: ['catalogada'],
  nos: [
    node('arquivo', archive, 'Brandt separou três provas fotográficas da B 17. O arquivo precisa de uma cópia anterior ao conserto e na orientação correta.',
      ['Procure a foto anterior ao reparo.', 'Leia a anotação no envelope.', 'Confira o lado da rachadura e a inscrição no estojo.', 'Rechts unten significa embaixo, à direita.', 'Separe a foto com B 17 legível e a rachadura embaixo, à direita.'], [
        { id: 'abrir-envelope', acao: 'examinar', texto: 'Abrir o envelope das provas', para: 'provas' },
      ]),
    node('provas', archive, 'Coloque uma das provas no passe-partout do arquivo. A inscrição e a rachadura precisam coincidir com a ficha.',
      ['A foto documenta o estado em que a bússola chegou.', 'Uma prova foi ampliada com o negativo virado.', 'O código deve ser legível e o vidro ainda deve ter a rachadura.', 'Vor der Reparatur significa antes do reparo.', 'Escolha a prova com inscrição B 17 e rachadura embaixo, à direita.'], [
        { id: 'prova-nova', treina: [], acao: 'examinar', texto: 'B 17 · ohne Riss', para: 'sem-rachadura', marca: ['provou-foto-errada'] },
        { id: 'prova-invertida', treina: [], acao: 'examinar', texto: '71 B · Riss links unten', para: 'espelhada', marca: ['provou-foto-errada'] },
        ...reading({ id: 'arquivar-prova', acao: 'anotar', texto: 'B 17 · Riss rechts unten', para: 'catalogada', dar: { 'foto-b17': 1 } }, 'identificar orientação e estado anterior numa ficha de acervo'),
        { id: 'reler-envelope', acao: 'ler', texto: 'Reler o verso do envelope', para: 'arquivo' },
      ], true),
    node('sem-rachadura', archive, 'O código coincide. Só que o vidro já está inteiro. Esta prova foi feita depois que você fechou o aro.',
      ['Confira a data relativa à restauração.', 'O arquivo quer o estado de entrada.', 'Procure a marca que o conserto eliminou.', 'Riss é uma rachadura.', 'Recoloque a foto e procure a rachadura à direita.'], [
        { id: 'devolver-nova', acao: 'examinar', texto: 'Recolocar a prova no envelope', para: 'provas' },
      ]),
    node('espelhada', archive, 'O número também saiu ao contrário. O negativo estava virado quando fizeram esta ampliação.',
      ['A rachadura existe.', 'Confira a orientação.', 'Compare a inscrição com a ficha.', 'Rechts é direita. Links é esquerda.', 'Recoloque a prova e procure B 17 legível.'], [
        { id: 'devolver-invertida', acao: 'examinar', texto: 'Recolocar a prova no envelope', para: 'provas' },
      ]),
    end('catalogada', archive, 'A primeira prova vai para o arquivo. A segunda tiragem, com a marca do antiquário no verso, fica com você.'),
  ],
}

interface FairLine { de: string; pt: string; npc?: string; fonte: string }
interface Transcript { fonte: string; npc?: string; A0: [string, string]; B1: [string, string] }
const brandt = { fonte: 'Herr Brandt · antiquário', npc: FAIR_ANCHORS.brandt.id }
const lines: Record<string, Transcript> = {
  banca: { ...brandt,
    A0: ['Mein Kompass. Sehen Sie den Sprung im Glas? Wer ihn repariert, darf ihn behalten.', 'Minha bússola. Vê a rachadura no vidro? Quem a consertar pode ficar com ela.'],
    B1: ['Für die Vitrine hatte ich sogar den Samt zugeschnitten. Dann sehe ich diesen Sprung. Bringen Sie den Kompass wieder in Ordnung, gehört er Ihnen. Abgemacht?', 'Eu até cortei o veludo para a vitrine. Aí vi essa rachadura. Se consertar a bússola, ela é sua. Combinado?'] },
  pecas: { fonte: 'Herr Meier · banca de peças', npc: FAIR_ANCHORS.meier.id,
    A0: ['Vier Euro für das Glas. Oder die Anstecknadel da. Die fehlt mir noch.', 'Quatro euros pelo vidro. Ou esse broche aí. Ainda me falta esse.'],
    B1: ['Vier Euro. Wobei … die Anstecknadel an Ihrem Etui fehlt mir noch. Mein Bruder hat sie seit Jahren, und ich suche immer noch.', 'Quatro euros. Pensando bem… ainda me falta esse broche no seu estojo. Meu irmão tem um há anos e eu continuo procurando.'] },
  ficha: { fonte: 'Ficha que acompanha o estojo',
    A0: ['B 17. Öffnung: 38 mm.', 'B 17. Abertura de 38 mm.'],
    B1: ['B 17. Durchmesser der Öffnung: 38 mm. Beschädigtes Glas im Etui aufbewahren.', 'B 17. A abertura tem 38 mm de diâmetro. Guardar o vidro danificado no estojo.'] },
  caderno: { fonte: 'Caderno de encomendas de Brandt',
    A0: ['B 17, Kompass: flaches Glas. Taschenuhr: gewölbtes Glas.', 'B 17, bússola com vidro plano. Relógio de bolso com vidro curvo.'],
    B1: ['Für Brandts Kompass B 17 ein flaches Glas zurücklegen. Das gewölbte ist für die Taschenuhr im oberen Fach.', 'Reservar um vidro plano para a bússola B 17 de Brandt. O curvo é para o relógio de bolso no compartimento de cima.'] },
  oficina: { fonte: 'Instrução deixada na bancada',
    A0: ['Erst den Papierstreifen herausziehen. Dreht sich die Nadel frei?', 'Primeiro, retire a tira de papel. A agulha gira livremente?'],
    B1: ['Der Papierstreifen hält die Nadel beim Transport fest. Ziehen Sie ihn heraus und prüfen Sie, ob sich die Nadel frei dreht.', 'A tira de papel prende a agulha durante o transporte. Retire-a e veja se a agulha gira livremente.'] },
  'sem-calco': { fonte: 'Lembrete no pano da bancada',
    A0: ['Eine Vierteldrehung nach rechts. Bleibt die Spitze im Norden?', 'Um quarto de volta para a direita. A ponta continua ao norte?'],
    B1: ['Drehen Sie nur das Gehäuse, eine Vierteldrehung nach rechts. Achten Sie auf die rote Spitze.', 'Gire só o estojo, um quarto de volta para a direita. Observe a ponta vermelha.'] },
  vitrine: { fonte: 'Bilhete assinado por Brandt',
    A0: ['Behalten, verkaufen oder hier zeigen. Sie entscheiden. — Brandt', 'Fique com ela, venda ou exponha aqui. Você decide. — Brandt'],
    B1: ['Die Arbeit war Ihre. Ob Sie den Kompass behalten, verkaufen oder unter Glas stellen, überlasse ich Ihnen. — Brandt', 'Foi você quem fez o trabalho. Ficar com a bússola, vendê-la ou colocá-la na vitrine fica a seu critério. — Brandt'] },
  arquivo: { fonte: 'Envelope das provas · acervo Brandt',
    A0: ['B 17, vor der Reparatur. Riss rechts unten. Nummer gut lesbar.', 'B 17, antes do conserto. Rachadura embaixo, à direita. Número bem legível.'],
    B1: ['B 17 bei der Ankunft in der Werkstatt. Der Riss sitzt rechts unten im Glas. Beim Abziehen auf die lesbare Nummer achten.', 'B 17 ao chegar à oficina. A rachadura fica embaixo, à direita no vidro. Ao fazer a cópia, conferir se o número está legível.'] },
  vendida: { ...brandt,
    A0: ['Die Käuferin war noch einmal hier. Sie nimmt den Kompass morgen mit auf ihre Wanderung.', 'A compradora passou aqui de novo. Amanhã vai levar a bússola na caminhada.'],
    B1: ['Die Käuferin hat mir ihre Wanderkarte gezeigt. Ihr alter Kompass darf also endlich wieder einmal raus.', 'A compradora me mostrou o mapa da trilha. Então sua velha bússola vai sair de casa de novo.'] },
  exposta: { ...brandt,
    A0: ['Sehen Sie die Kinder an der Vitrine? Alle wollen die Nadel sehen.', 'Está vendo as crianças na vitrine? Todas querem ver a agulha.'],
    B1: ['Heute früh stand ein Junge vor Ihrer Vitrine. Er hat seinen Vater dreimal um das Glas herumgeschickt. Er wollte wissen, ob die Nadel mitkommt.', 'Hoje cedo um menino parou na sua vitrine. Mandou o pai dar três voltas em torno dela. Queria saber se a agulha o acompanharia.'] },
  guardada: { ...brandt,
    A0: ['Und, zeigt Ihr Kompass noch nach Norden? Der Platz in der Vitrine ist jetzt für die Fotos.', 'E aí, a sua bússola ainda aponta para o norte? O espaço da vitrine agora é das fotos.'],
    B1: ['Ich habe den Abdruck im Samt noch nicht ausgebürstet. Ihr Kompass fehlt mir ein bisschen. Für die Fotos passt der Platz jedenfalls gut.', 'Ainda não escovei a marca no veludo. Sinto um pouco a falta da sua bússola. De todo modo, o espaço serve bem para as fotos.'] },
}

export function fairLine(nodeId: string, level: PilotLevel): FairLine | undefined {
  const line = lines[nodeId]
  if (!line) return undefined
  const [de, pt] = line[level]
  return { de, pt, fonte: line.fonte, npc: line.npc }
}

export function fairMemory(run: Run | null, level: PilotLevel): FairLine | undefined {
  if (!run?.terminada || run.quest !== FAIR_QUEST.id || !FAIR_QUEST.fins.includes(run.no)) return undefined
  return fairLine(run.no, level)
}

// Conserva a assistência dada na fonte mesmo se o jogador fecha e reabre o diário no nó de resposta.
export function fairReadingAssisted(run: Run): boolean {
  const clues = run.quest === fair ? ['pecas', 'ficha', 'caderno', 'gavetas'] : ['arquivo', 'provas']
  return run.flags.includes('provou-vidro-errado') || run.flags.includes('provou-foto-errada') ||
    clues.some(id => (run.ajuda[id] || 0) >= ASSISTED_FROM)
}
