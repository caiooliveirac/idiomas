// Episódio histórico: "O primeiro trem (1845)" (frente de mistérios e histórias da cidade, DC-16, RPG-27).
// Atividade que diverte até quem já fala alemão: um relógio de bolso parado às 12h40 chega ao antiquário
// num espólio. De quem era? Cruzar o convite, o entalhe da tampa e o jornal do arquivo leva a um dia real
// de Freiburg, a inauguração da ferrovia, e a uma família que ainda está na cidade. No fim, decidir o
// destino do relógio: devolver à família, emprestar ao museu, vender ou guardar.
// Fatos reais (Freiburg Hauptbahnhof, Wikipedia; litografia do Augustinermuseum): a estação foi inaugurada
// em 30 de julho de 1845 (quarta-feira) diante do grão-duque Leopold; o trem puxado pela locomotiva
// "Zähringen" chegou às 12h40; o prefeito Friedrich Wagner recebeu os convidados e os canhões do
// Schlossberg deram salva. Ficção: Anton Kern, o convite, o relógio e a lista de convidados com o nome dele.
// Liga-se ao mistério do pão: o Jonas Kern é o tataraneto (ninguém precisa ter jogado o pão antes).
import type { ItemDef } from '../items'
import type { QuestDef } from '../quest'
import type { PilotLine } from '../pilotLines'
import type { StoryPack } from '../stories'

export const TREM_ID = 'hs-trem'

export const TREM_ITEMS: ItemDef[] = [
  { id: 'hs-uhr', kind: 'objeto', nome: 'die Taschenuhr von 1845', glosa: 'relógio de bolso parado às 12h40, lembrança da chegada do primeiro trem', origem: 'herr-brandt', usos: [TREM_ID], raridade: 'raro', protegido: true, unico: true },
  { id: 'hs-leihschein', kind: 'lembranca', nome: 'Leihschein des Augustinermuseums', glosa: 'recibo de empréstimo do Augustinermuseum: o relógio está ao lado da litografia da estação', origem: 'dr-lenz', usos: [], raridade: 'incomum', unico: true },
  { id: 'hs-brezel-uhr', kind: 'lembranca', nome: 'Eine Brezel nach Antons Rezept', glosa: 'Brezel que o Jonas assou pela receita do tataravô Anton', origem: 'jonas-kern', usos: [], raridade: 'incomum', unico: true },
]

export const TREM_FATOS: Record<string, string> = {
  'hs-auftrag': 'falar com o Herr Brandt', 'hs-karte': 'ler o convite', 'hs-gravur': 'ler o entalhe da tampa',
  'hs-zeitung': 'ouvir a Dr. Lenz no arquivo', 'hs-kern': 'descobrir de quem era o relógio',
}

type Fala = { de: string; pt: string }
export const TREM_MEMORIA: Record<string, Record<string, Fala>> = {
  'jonas-kern': {
    'hs-uhr': { de: 'Antons Uhr hängt jetzt über meinem Ofen. Um zwölf Uhr vierzig mache ich immer eine kleine Pause.', pt: 'O relógio do Anton agora fica pendurado em cima do meu forno. Às 12h40 eu sempre faço uma pausinha.' },
  },
  'dr-lenz': {
    'hs-museu': { de: 'Die Uhr liegt jetzt neben der Lithographie vom Bahnhof. Die Leute bleiben lange davor stehen.', pt: 'O relógio agora está ao lado da litografia da estação. As pessoas ficam um tempão olhando.' },
  },
  'herr-brandt': {
    'hs-vendeu': { de: 'Die Uhr von 1845 hat ein Eisenbahnfreund aus Offenburg gekauft. Er hatte Tränen in den Augen.', pt: 'O relógio de 1845 foi comprado por um fã de trens de Offenburg. Ele ficou com os olhos cheios de lágrimas.' },
    'hs-guardou': { de: 'Tickt die alte Uhr noch bei Ihnen? Ich würde sie auch nicht mehr hergeben.', pt: 'O relógio velho ainda faz tique-taque aí com você? Eu também não largaria mais dele.' },
  },
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]
const desafio = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'de', modalidade, alvo })
function comAjuda<T extends { id: string; texto: string }>(e: T, texto: string): [T, T & { assistida: true }] {
  return [e, { ...e, id: `${e.id}-ajuda`, texto, assistida: true }]
}
const R = 'de-altstadt'

export function tremQuest(): QuestDef {
  const recebe = { op: 'hs-uhr', dar: { 'hs-uhr': 1 }, marca: ['hs-auftrag'] }
  const destino = (id: string, texto: string, extra: object) => ({ id, acao: 'entregar' as const, texto, para: 'fim', op: 'hs-destino', tomar: { 'hs-uhr': 1 }, ...extra })
  return {
    id: TREM_ID, version: 1, titulo: 'O primeiro trem (1845)', casa: R, inicio: 'laden', fins: ['fim'],
    nos: [
      {
        id: 'laden', regiao: R, lugar: 'Antiquariat Brandt', objetivo: 'Ver o que chegou no espólio do Herr Brandt.',
        ajuda: H('O antiquário recebeu uma caixa de um espólio.', 'Ele está no balcão; se não estiver, deixou um bilhete.', 'Preste atenção em "Uhr" e "von wem".', '"Von wem?" = de quem?; "Nachlass" = espólio, herança.', 'Ouça com legenda: ele quer saber de quem era o relógio.'),
        saidas: [
          ...comAjuda({ id: 'hs-brandt', acao: 'ouvir' as const, texto: 'Ouvir o Herr Brandt', npc: 'herr-brandt', para: 'spuren', ...recebe, desafio: desafio('ouvir', 'entender o pedido e o trato') }, 'Ouvir o Herr Brandt, com legenda'),
          ...comAjuda({ id: 'hs-zettel', acao: 'ler' as const, texto: 'Ler o bilhete em cima da caixa', para: 'spuren', ...recebe, desafio: desafio('ler', 'entender o recado') }, 'Ler o bilhete com glosas'),
        ],
      },
      {
        id: 'spuren', regiao: R, lugar: 'Antiquariat Brandt', checkpoint: true, objetivo: 'Descobrir de quem era o relógio de bolso parado às 12h40.',
        ajuda: H('Na caixa há um convite e o relógio; a tampa tem um entalhe.', 'Leia o convite e abra a tampa; o arquivo da cidade guarda jornais antigos.', 'O convite e o entalhe têm a mesma data.', '"Einladung" = convite; "Zur Erinnerung an" = em lembrança de.', 'Leia o convite e o entalhe, depois ligue os dois.'),
        saidas: [
          ...comAjuda({ id: 'hs-karte', acao: 'ler' as const, texto: 'Ler o convite amarelado', para: 'spuren', marca: ['hs-karte'], sem: ['hs-karte'], treina: ['investigacao'], desafio: desafio('ler', 'ler para quê, quando e para quem') }, 'Ler o convite com glosas'),
          ...comAjuda({ id: 'hs-gravur', acao: 'examinar' as const, texto: 'Abrir a tampa do relógio e ler o entalhe', para: 'spuren', marca: ['hs-gravur'], sem: ['hs-gravur'], treina: ['avaliacao'], desafio: desafio('ler', 'ler a data, a hora e a dedicatória') }, 'Ler o entalhe com glosas'),
          { id: 'hs-deduzir', acao: 'examinar', texto: 'Ligar o convite e o entalhe: de quem era o relógio?', flags: ['hs-karte', 'hs-gravur'], para: 'spuren', marca: ['hs-kern'], sem: ['hs-kern'], treina: ['investigacao'] },
          { id: 'hs-deduzir-jornal', acao: 'examinar', texto: 'Ligar o entalhe e o jornal: de quem era o relógio?', flags: ['hs-gravur', 'hs-zeitung'], para: 'spuren', marca: ['hs-kern'], sem: ['hs-kern'], treina: ['investigacao'] },
          { id: 'hs-zum-archiv', acao: 'examinar', texto: 'Ir ao arquivo da cidade', para: 'archiv' },
          { id: 'hs-entscheiden', acao: 'examinar', texto: 'Decidir o que fazer com o relógio', para: 'entscheidung' },
        ],
      },
      {
        id: 'archiv', regiao: R, lugar: 'arquivo da cidade', objetivo: 'Ver o que os jornais de 1845 contam.',
        ajuda: H('Os jornais antigos contam o que aconteceu na cidade.', 'A Dr. Lenz conhece o acervo de 1845.', 'Ouça a hora de chegada e os nomes.', '"kam … an" = chegou; "Lokomotive" = locomotiva.', 'Ouça com legenda: o trem chegou às 12h40 e há uma lista de convidados.'),
        saidas: [
          ...comAjuda({ id: 'hs-lenz', acao: 'ouvir' as const, texto: 'Ouvir a Dr. Lenz ler o jornal de 1845', npc: 'dr-lenz', para: 'spuren', marca: ['hs-zeitung'], sem: ['hs-zeitung'], treina: ['investigacao'], desafio: desafio('ouvir', 'entender o que aconteceu às 12h40') }, 'Ouvir a Dr. Lenz, com legenda'),
          { id: 'hs-archiv-zurueck', acao: 'examinar', texto: 'Voltar ao antiquário', para: 'spuren' },
        ],
      },
      {
        id: 'entscheidung', regiao: R, lugar: 'Antiquariat Brandt', checkpoint: true, objetivo: 'O relógio é seu para decidir. Família Kern, museu, venda ou estante?',
        ajuda: H('Cada destino deixa uma lembrança diferente.', 'O Jonas Kern tem banca na feira; a Dr. Lenz fala pelo museu; o Herr Brandt compra.', 'Para devolver à família, primeiro descubra de quem era.', '"weil" = porque, com o verbo no fim.', 'Qualquer escolha termina o episódio.'),
        saidas: [
          ...comAjuda(destino('hs-jonas', 'Levar o relógio ao Jonas Kern, na feira', { npc: 'jonas-kern', flags: ['hs-kern'], dar: { 'hs-brezel-uhr': 1 }, lembra: { npc: 'jonas-kern', fato: 'hs-uhr' }, desafio: desafio('falar', 'explicar por que o relógio é dele') }), 'Levar ao Jonas, com frase-modelo'),
          destino('hs-museum', 'Emprestar ao Augustinermuseum, ao lado da litografia da estação', { npc: 'dr-lenz', flags: ['hs-zeitung'], dar: { 'hs-leihschein': 1 }, lembra: { npc: 'dr-lenz', fato: 'hs-museu' } }),
          destino('hs-verkaufen', 'Vender ao Herr Brandt (25 €)', { acao: 'trocar' as const, npc: 'herr-brandt', dar: { euro: 25 }, lembra: { npc: 'herr-brandt', fato: 'hs-vendeu' } }),
          { id: 'hs-behalten', acao: 'examinar', texto: 'Guardar o relógio na estante de casa', para: 'fim', lembra: { npc: 'herr-brandt', fato: 'hs-guardou' } },
          { id: 'hs-entscheidung-zurueck', acao: 'examinar', texto: 'Investigar mais antes de decidir', para: 'spuren' },
        ],
      },
      { id: 'fim', regiao: R, lugar: 'Antiquariat Brandt', objetivo: 'O relógio parado às 12h40 tem destino. Quem passa pela estação hoje nem imagina a festa de 1845.', saidas: [] },
    ],
  }
}

const V = (x: PilotLine['nivel']['A0']) => x

export const TREM_LINES: PilotLine[] = [
  {
    id: 'hs-brandt', npc: 'herr-brandt', lingua: 'de', modalidade: 'ouvir', cena: 'curioso, abrindo uma caixa de papelão no balcão',
    nivel: {
      A0: V({ fala: 'Schauen Sie: eine alte Taschenuhr und eine Karte, aus einem Nachlass. Die Uhr ist von 1845, glaube ich. Aber von wem? Ich weiß es nicht.', glosa: 'Olhe: um relógio de bolso antigo e um cartão, de um espólio. O relógio é de 1845, eu acho. Mas de quem? Eu não sei.', ensina: ['de.A1.procedencia'], pergunta: 'O que o Herr Brandt quer saber?',
        opcoes: ['De quem era o relógio de bolso', 'Quanto vale o relógio de bolso', 'Onde comprar um relógio de bolso'], certa: 0,
        porque: ['Isso: "Aber von wem? Ich weiß es nicht."', 'Ele não fala de valor ("wert"); pergunta "von wem?", de quem.', 'Ele já tem o relógio; quer saber de quem era.'] }),
      B1: V({ fala: 'Das kam gestern mit einem Nachlass aus der Wiehre: eine Taschenuhr, die um zwölf Uhr vierzig stehen geblieben ist, und eine Einladungskarte. Wenn Sie herausfinden, wem die Uhr gehört hat, dürfen Sie entscheiden, was mit ihr passiert.', glosa: 'Isto chegou ontem num espólio da Wiehre: um relógio de bolso que parou às 12h40 e um cartão de convite. Se você descobrir de quem era o relógio, pode decidir o que acontece com ele.', ensina: ['de.A1.horas'], pergunta: 'Qual é o trato?',
        opcoes: ['Se descobrir de quem era o relógio, você decide o destino dele', 'Se descobrir de quem era o relógio, ele te paga', 'Se consertar o relógio, ele fica com você'], certa: 0,
        porque: ['Isso: "Wenn Sie herausfinden, wem die Uhr gehört hat, dürfen Sie entscheiden".', 'Ele não fala em pagar; você ganha a decisão ("entscheiden").', 'Ele não pede conserto: pede para descobrir ("herausfinden") de quem era.'] }),
    },
  },
  {
    id: 'hs-zettel', lingua: 'de', modalidade: 'ler', cena: 'bilhete preso na caixa, letra apressada',
    nivel: {
      A0: V({ fala: 'Taschenuhr und Karte für Sie! Von wem ist die Uhr? Bitte finden Sie es heraus. Danke! – Brandt', glosa: 'Relógio de bolso e cartão para você! De quem é o relógio? Por favor, descubra. Obrigado! – Brandt', ensina: ['de.A1.datas'], pergunta: 'O que o bilhete pede?',
        opcoes: ['Descobrir de quem é o relógio', 'Consertar o relógio', 'Vender o relógio'], certa: 0,
        porque: ['Isso: "Von wem ist die Uhr? Bitte finden Sie es heraus."', 'Não há conserto ("reparieren") no bilhete.', 'Não há venda ("verkaufen") no bilhete.'] }),
      B1: V({ fala: 'Bin gleich zurück, nur kurz beim Notar. Die Taschenuhr und die Karte aus dem Nachlass sind für Sie: Wenn Sie herausfinden, wem die Uhr gehört hat, entscheiden Sie, was mit ihr passiert. – Brandt', glosa: 'Volto já, só fui rapidinho ao cartório. O relógio de bolso e o cartão do espólio são para você: se descobrir de quem era o relógio, você decide o que acontece com ele. – Brandt', ensina: ['de.A2.recado', 'de.A1.datas'], pergunta: 'O que o bilhete diz?',
        opcoes: ['Ele volta já; se você descobrir de quem era o relógio, decide o destino dele', 'Ele volta amanhã; se você descobrir de quem era o relógio, decide o destino dele', 'Ele volta já; o relógio vai para o cartório'], certa: 0,
        porque: ['Isso: "Bin gleich zurück" e "entscheiden Sie, was mit ihr passiert".', '"gleich zurück" = volto já, não amanhã.', 'Ele foi ao cartório ("beim Notar"); o relógio é para você ("für Sie").'] }),
    },
  },
  {
    id: 'hs-karte', lingua: 'de', modalidade: 'ler', cena: 'cartão de convite amarelado, letra de imprensa antiga',
    nivel: {
      A0: V({ fala: 'Einladung! Eisenbahn Freiburg. Mittwoch, 30. Juli 1845, um zwölf Uhr am Bahnhof. Für Bäcker Anton Kern.', glosa: 'Convite! Ferrovia de Freiburg. Quarta-feira, 30 de julho de 1845, ao meio-dia, na estação. Para o padeiro Anton Kern.', ensina: ['de.A1.horas', 'de.A1.datas'], pergunta: 'Para que é o convite?',
        opcoes: ['Para a festa da ferrovia, em 30 de julho de 1845, ao meio-dia', 'Para uma viagem de trem em 13 de julho de 1845', 'Para a festa da ferrovia, às duas da tarde'], certa: 0,
        porque: ['Isso: "Eisenbahn", "30. Juli 1845" e "um zwölf Uhr".', 'A data é 30 ("dreißigsten"), não 13.', '"um zwölf Uhr" = ao meio-dia.'] }),
      B1: V({ fala: 'Der Stadtrat beehrt sich, Herrn Bäckermeister Anton Kern zur feierlichen Eröffnung der Eisenbahn einzuladen. Mittwoch, den 30. Juli 1845. Empfang am Bahnhof um zwölf Uhr; Ankunft des ersten Zuges gegen Mittag.', glosa: 'A Câmara tem a honra de convidar o mestre padeiro Anton Kern para a inauguração solene da ferrovia. Quarta-feira, 30 de julho de 1845. Recepção na estação ao meio-dia; chegada do primeiro trem por volta do meio-dia.', ensina: ['de.A1.horas'], pergunta: 'Quem foi convidado, e para quê?',
        opcoes: ['O mestre padeiro Anton Kern, para a inauguração da ferrovia', 'O prefeito Anton Kern, para a inauguração da ferrovia', 'O mestre padeiro Anton Kern, para a inauguração da Câmara'], certa: 0,
        porque: ['Isso: "Herrn Bäckermeister Anton Kern" e "Eröffnung der Eisenbahn".', 'Quem convida é a Câmara ("Stadtrat"); Anton é padeiro ("Bäckermeister").', 'A inauguração é da ferrovia ("Eisenbahn"), não da Câmara.'] }),
    },
  },
  {
    id: 'hs-gravur', lingua: 'de', modalidade: 'ler', cena: 'entalhe fino por dentro da tampa do relógio',
    nivel: {
      A0: V({ fala: 'Zähringen · 30. Juli 1845 · 12.40 Uhr · Für Bäcker Anton Kern', glosa: 'Zähringen · 30 de julho de 1845 · 12h40 · Para o padeiro Anton Kern', ensina: ['de.A1.horas', 'de.A1.datas'], pergunta: 'O que diz o entalhe?',
        opcoes: ['30 de julho de 1845, 12h40, para o padeiro Anton Kern', '13 de julho de 1845, 12h40, para o padeiro Anton Kern', '30 de julho de 1854, 12h40, do padeiro Anton Kern'], certa: 0,
        porque: ['Isso: "30. Juli 1845 · 12.40 Uhr · Für Bäcker Anton Kern".', 'O dia é 30, não 13.', 'O ano é 1845, e "Für" = para, não "de".'] }),
      B1: V({ fala: 'Zur Erinnerung an die Ankunft der Lokomotive „Zähringen“ in Freiburg, 30. Juli 1845, zwölf Uhr vierzig. Für Bäckermeister A. Kern, mit Dank für die Brezeln des Festes.', glosa: 'Em lembrança da chegada da locomotiva "Zähringen" a Freiburg, 30 de julho de 1845, 12h40. Para o mestre padeiro A. Kern, com agradecimento pelas Brezeln da festa.', ensina: ['de.A1.horas', 'de.A1.datas'], pergunta: 'Por que A. Kern ganhou o relógio?',
        opcoes: ['Pelas Brezeln da festa da chegada do trem', 'Por dirigir a locomotiva Zähringen', 'Por ter construído a estação'], certa: 0,
        porque: ['Isso: "mit Dank für die Brezeln des Festes".', '"Zähringen" é a locomotiva que chegou; Kern era padeiro ("Bäckermeister").', 'O entalhe agradece pelas Brezeln, não por uma obra.'] }),
    },
  },
  {
    id: 'hs-lenz', npc: 'dr-lenz', lingua: 'de', modalidade: 'ouvir', cena: 'no arquivo, folheando um jornal amarelado com cuidado',
    nivel: {
      A0: V({ fala: 'Damals, am 30. Juli 1845, kam der erste Zug nach Freiburg. Die Lokomotive hieß Zähringen. Um zwölf Uhr vierzig war sie da, und auf dem Schlossberg schossen die Kanonen. Auf der Gästeliste: Bäcker Anton Kern.', glosa: 'Naquela época, em 30 de julho de 1845, chegou o primeiro trem a Freiburg. A locomotiva se chamava Zähringen. Às 12h40 ela chegou, e no Schlossberg os canhões dispararam. Na lista de convidados: o padeiro Anton Kern.', ensina: ['de.A1.horas', 'de.A1.antigamente'], pergunta: 'O que a Dr. Lenz conta?',
        opcoes: ['O primeiro trem chegou às 12h40, puxado pela Zähringen, com canhões no Schlossberg', 'O primeiro trem chegou às 2h40, puxado pela Zähringen', 'O primeiro trem saiu de Freiburg rumo ao Schlossberg'], certa: 0,
        porque: ['Isso: "Um zwölf Uhr vierzig war sie da" e "auf dem Schlossberg schossen die Kanonen".', '"zwölf Uhr vierzig" = 12h40.', 'O trem chegou a Freiburg ("nach Freiburg"); no Schlossberg estavam os canhões.'] }),
      B1: V({ fala: 'Damals stand es so in der Zeitung: Am 30. Juli 1845 wurde der Bahnhof eröffnet, in Anwesenheit von Großherzog Leopold. Der Zug mit der Lokomotive „Zähringen“ kam um zwölf Uhr vierzig an, Bürgermeister Wagner begrüßte die Gäste, und auf dem Schlossberg schossen die Kanonen Salut. Und hier, in der Liste der Festgäste: Bäckermeister Anton Kern.', glosa: 'Naquela época saiu assim no jornal: em 30 de julho de 1845 a estação foi inaugurada, na presença do grão-duque Leopold. O trem com a locomotiva "Zähringen" chegou às 12h40, o prefeito Wagner recebeu os convidados e no Schlossberg os canhões deram salva. E aqui, na lista dos convidados da festa: o mestre padeiro Anton Kern.', ensina: ['de.A1.horas', 'de.A1.antigamente'], pergunta: 'O que liga o relógio à festa?',
        opcoes: ['Anton Kern está na lista de convidados da festa', 'Anton Kern era o maquinista da Zähringen', 'Anton Kern era o prefeito que recebeu os convidados'], certa: 0,
        porque: ['Isso: "in der Liste der Festgäste: Bäckermeister Anton Kern".', 'O jornal não fala de maquinista; Kern era padeiro.', 'O prefeito era Wagner ("Bürgermeister Wagner").'] }),
    },
  },
  {
    id: 'hs-jonas', npc: 'jonas-kern', lingua: 'de', modalidade: 'falar', cena: 'surpreso, limpando as mãos de farinha no avental',
    nivel: {
      A0: V({ fala: 'Jonas: „Eine alte Uhr? Für mich? Warum?“', glosa: 'Jonas: "Um relógio velho? Para mim? Por quê?"', ensina: ['de.A1.porque'], pergunta: 'Explique por que o relógio é dele.',
        opcoes: ['Weil sie von Anton Kern ist. Er war Bäcker, wie Sie.', 'Weil sie von Anton Kern ist. Er war Lokführer, wie Sie.', 'Weil sie ist von Anton Kern. Er war Bäcker, wie Sie.'], certa: 0,
        porque: ['Isso: "weil" com o verbo no fim ("von Anton Kern ist"), e Anton era padeiro como ele.', 'Anton era padeiro ("Bäcker"); "Lokführer" é maquinista.', 'Depois de "weil" o verbo vai para o fim: "weil sie von Anton Kern ist".'],
        opcoesGlosa: ['Porque ele é do Anton Kern. Ele era padeiro, como você.', 'Porque ele é do Anton Kern. Ele era maquinista, como você.', 'Porque ele é do Anton Kern (ordem errada). Ele era padeiro, como você.'] }),
      B1: V({ fala: 'Jonas: „Anton Kern? So hieß mein Ururgroßvater! Was hat er denn mit dieser Uhr zu tun?“', glosa: 'Jonas: "Anton Kern? Era o nome do meu tataravô! O que ele tem a ver com este relógio?"', ensina: ['de.A1.porque', 'de.B1.relato'], pergunta: 'Conte a história do relógio.',
        opcoes: ['Er hat die Uhr bekommen, weil er 1845 die Brezeln für das Bahnhofsfest gebacken hat. Die Uhr habe ich bei Herrn Brandt gefunden.', 'Er hat die Uhr bekommen, weil er 1845 die Brezeln für das Bahnhofsfest gekauft hat. Die Uhr habe ich bei Herrn Brandt gefunden.', 'Er hat die Uhr bekommen, weil er hat 1845 die Brezeln für das Bahnhofsfest gebacken. Die Uhr habe ich bei Herrn Brandt gefunden.'], certa: 0,
        porque: ['Isso: o motivo vem com "weil … gebacken hat", e o relógio veio do Herr Brandt.', 'Ele assou ("gebacken") as Brezeln, não comprou ("gekauft").', 'Depois de "weil" o verbo conjugado vai para o fim: "weil er … gebacken hat".'],
        opcoesGlosa: ['Ele ganhou o relógio porque assou as Brezeln da festa da estação em 1845. Achei o relógio com o Herr Brandt.', 'Ele ganhou o relógio porque comprou as Brezeln da festa da estação em 1845. Achei o relógio com o Herr Brandt.', 'Ele ganhou o relógio porque assou as Brezeln da festa (ordem errada). Achei o relógio com o Herr Brandt.'] }),
    },
  },
]

export const tremLineFor = (edgeId: string): PilotLine | undefined => TREM_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))

export const HISTORIA_TREM: StoryPack = {
  id: 'historia-trem', items: TREM_ITEMS, npcs: {}, fatos: TREM_FATOS, memoria: TREM_MEMORIA,
  diario: [{ id: TREM_ID, nome: 'O primeiro trem (1845)' }],
  story: id => id === TREM_ID ? { id, def: tremQuest(), lineFor: tremLineFor, fim: 'Episódio de 1845 concluído. Veja em Pessoas quem lembra de você, e a estante na aba Casa.' } : null,
}
