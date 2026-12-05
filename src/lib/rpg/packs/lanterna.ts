// A lanterna da segunda cadeira (#332, missão 318): um objeto, uma escolha e um reencontro.
// Ficção: a oficina Sommer, a lanterna, a história de Emil Berger (antigo mestre relojoeiro),
// o recibo de 1998, a fotografia do acervo particular e a carta da filha. Nenhuma peça ou
// documento é apresentado como patrimônio/fonte histórica real. A geografia é a Freiburg
// condensada do jogo, não um roteiro de visitação nem os horários reais do Stadtarchiv.
// Fatos reais conferidos em 05/12/2026: Konviktstraße, rua de lojas na Altstadt
// https://visit.freiburg.de/entdecken/shopping/shopping-highlights/shopping-in-der-konviktstrasse
// Consulta de fotografias e reprodução em sala de leitura, em acordo com o arquivo:
// https://www.freiburg.de/pb/%2CLde_CH/2540143.html
// Artesanato e barracas do Weihnachtsmarkt, inclusive no Rathausplatz:
// https://weihnachtsmarkt.freiburg.de/ ; a janela/reprise segue calendar.ts.
// Não há relógio para consertar: o valor da lanterna está no que ela dizia às pessoas.
import type { ArcDef } from '../arcos'
import type { ItemDef } from '../items'
import type { FichaItem } from '../inventario/types'
import type { PilotLevel } from '../pilot'
import type { Edge, QNode, QuestDef } from '../quest'
import type { StoryPack, StoryScene } from '../stories'

const R = 'de-altstadt'
export const LANTERNA_ID = 'lanterna-vermelha'
export const FOTO_ID = 'lanterna-foto'
export const ESTRELA_ID = 'lanterna-estrela'
export const LANTERNA_CAP1 = 'lanterna-1'
export const LANTERNA_CAP2 = 'lanterna-2'
export const LANTERNA_BILHETE = 'lanterna-carta-aberta'
const PORTA = 'Uhrenwerkstatt Sommer · porta na Konviktstraße'
const OFICINA = 'Uhrenwerkstatt Sommer · interior da oficina'
const ANTIQUARIO = 'Antiquariat Brandt, balcão'
const ARQUIVO = 'Stadtarchiv, sala de leitura'
const MERCADO = 'Rathausplatz, banca do Toni Wehrle'

export const LANTERNA_ARCO: ArcDef = {
  id: 'lanterna', titulo: 'A lanterna da segunda cadeira', tipo: 'historia', lugar: PORTA,
  capitulos: [
    { quest: LANTERNA_CAP1, titulo: 'O vidro vermelho', gancho: 'Entre os relógios da vitrine de Sommer há uma luz vermelha que não marca hora nenhuma. Ela faz sinal para você.' },
    { quest: LANTERNA_CAP2, titulo: 'Depois do expediente', depoisDe: 2,
      gancho: 'Sommer espera uma carta sobre a fotografia das duas cadeiras. Prometeu guardar uma xícara para você.' },
  ],
}

export const LANTERNA_ITEMS: ItemDef[] = [
  { id: LANTERNA_ID, kind: 'lembranca', nome: 'die rote Laterne', glosa: 'lanterna antiga de vidro vermelho, com uma frase gravada no fundo', origem: 'frau-sommer', usos: [LANTERNA_CAP2, 'casa'], raridade: 'raro', protegido: true, unico: true },
  { id: FOTO_ID, kind: 'lembranca', nome: 'das Foto im Holzrahmen', glosa: 'fotografia em moldura de madeira: uma janela iluminada e duas cadeiras', origem: 'frau-sommer', usos: [LANTERNA_CAP2, 'casa'], raridade: 'incomum', unico: true },
  { id: ESTRELA_ID, kind: 'lembranca', nome: 'der kleine Holzstern', glosa: 'estrela de madeira do Toni, lembrança da segunda cadeira no Weihnachtsmarkt', origem: 'toni-wehrle', usos: ['casa'], raridade: 'incomum', unico: true },
]

export const LANTERNA_MEMORIA = {
  'herr-brandt': {
    'lanterna-recibo-achado': {
      de: 'Ohne Ihren Beleg hätte ich das alte Verkaufsbuch nie wieder aufgeschlagen. 1998! Wie die Zeit vergeht.',
      pt: 'Sem seu recibo eu nunca mais teria aberto aquele velho livro de vendas. 1998! Como o tempo passa.',
    },
  },
  'dr-lenz': {
    'lanterna-foto-vista': {
      de: 'Seit unserem Gespräch achte ich auf die kleinen Dinge am Rand eines Fotos. Eine zweite Tasse kann wichtig sein.',
      pt: 'Desde nossa conversa, reparo nas pequenas coisas à margem de uma foto. Uma segunda xícara pode ser importante.',
    },
  },
  'frau-sommer': {
    'lanterna-em-casa': {
      de: 'Bei Ihnen leuchtet jetzt ein Stück meiner alten Werkstatt. Hier steht das Foto am Fenster. Kommen Sie ruhig auf einen Tee herein.',
      pt: 'Agora há um pedacinho da minha velha oficina brilhando na sua casa. Aqui, a foto fica na janela. Entre para tomar chá quando quiser.',
    },
    'lanterna-na-oficina': {
      de: 'Die rote Laterne steht wieder am Fenster. Jeder, der vorbeigeht, kann sie sehen. Schön, dass Sie sie hiergelassen haben.',
      pt: 'A lanterna vermelha voltou à janela. Quem passar pode vê-la. Que bom que você a deixou aqui.',
    },
    'lanterna-segunda-cadeira': {
      de: 'Seit unserem Gespräch steht neben der Werkbank wieder eine zweite Tasse. Klingeln Sie ruhig, wenn Sie vorbeikommen.',
      pt: 'Desde nossa conversa, voltou a haver uma segunda xícara ao lado da bancada. Pode tocar a campainha quando passar.',
    },
  },
  'toni-wehrle': {
    'lanterna-estrela-feita': {
      de: 'Na, wie geht es Ihnen? Den kleinen Stern habe ich nur einmal geschnitzt, für Ihre Geschichte mit Frau Sommer.',
      pt: 'E aí, como vai? Só entalhei uma estrelinha dessas, para a sua história com a Frau Sommer.',
    },
  },
}

// Cena curta sem cobrança linguística: falas/textos em dois níveis, não uma atividade de avaliação.
// A0 é a faixa inicial do motor (inclui A1); B1 conserva os fatos e dá mais nuances à voz.
// O diálogo, a inscrição e o recibo podem voltar como contexto do inventário e do SRS na r2t4.
type Cena = Record<PilotLevel, StoryScene>
const cena = (
  npc: string | undefined, lugar: string, a1: string, pt1: string, b1 = a1, ptB1 = pt1,
): Cena => ({
  A0: { lingua: 'de', npc, contexto: lugar, fala: a1, glosa: pt1 },
  B1: { lingua: 'de', npc, contexto: lugar, fala: b1, glosa: ptB1 },
})

export const LANTERNA_CENAS: Record<string, Cena> = {
  porta: cena('frau-sommer', 'Entre os relógios da vitrine, uma luz vermelha. A campainha tilinta; Sommer espia pela porta.',
    'Ach, guten Tag! Heute zeige ich Ihnen etwas anderes. Kommen Sie herein.',
    'Ah, bom dia! Hoje quero mostrar uma coisa diferente. Entre.',
    'Ach, gut, dass Sie vorbeikommen. Die Uhr auf dem Tisch kann warten. Ich habe da etwas Seltsames gefunden. Kommen Sie herein.',
    'Ah, que bom que você passou. O relógio na mesa pode esperar. Encontrei uma coisa curiosa. Entre.'),
  bancada: cena('frau-sommer', 'Uma lanterna do tamanho de uma mão; o vidro vermelho colore a luz da bancada.',
    'Das ist eine alte Laterne. Herr Brandt hat sie mir gebracht. Möchten Sie sie haben? Sehen Sie mal, da unten!',
    'É uma lanterna antiga. O Herr Brandt a trouxe para mim. Quer ficar com ela? Olhe só, aqui embaixo!',
    'Herr Brandt hat mir diese alte Laterne aus einer Kiste mitgebracht. Wenn sie Ihnen gefällt, dürfen Sie sie behalten. Nur eins würde mich interessieren: Wer hat das da unten eingeritzt?',
    'O Herr Brandt me trouxe esta lanterna antiga de uma caixa. Se você gostar, pode ficar com ela. Só queria saber uma coisa: quem gravou isso aqui embaixo?'),
  gravacao: cena(undefined, 'Gravação na base de latão, gasta pelos dedos. Sob o vidro aparece a ponta de um papel.',
    'Ein Platz ist frei.', 'Há um lugar livre.'),
  recibo: cena(undefined, 'Recibo dobrado dentro da lanterna, com o carimbo do Antiquariat Brandt.',
    'Antiquariat Brandt · 18.12.1998\nLaterne, rotes Glas. Bezahlt. Abholung nach Ladenschluss.',
    'Antiquariat Brandt · 18/12/1998\nLanterna, vidro vermelho. Pago. Retirada após o fechamento da loja.'),
  brandt: cena('herr-brandt', 'Ao balcão do Antiquariat Brandt, ele sopra a poeira de um livro de vendas. Encontra a data.',
    'Ach, die rote Laterne! Hier: Emil Berger. Frau Sommer hat bei ihm gelernt. Fragen Sie Frau Lenz im Stadtarchiv. Sie hat alte Fotos.',
    'Ah, a lanterna vermelha! Aqui: Emil Berger. Sommer aprendeu com ele. Pergunte à Frau Lenz no Stadtarchiv. Ela tem fotos antigas.',
    'Das rote Glas, Dezember 1998 … da steht es, Emil Berger. Bei ihm hat Frau Sommer gelernt. Seine Tochter hat mir die Kiste mitgebracht. Die Fotos der Familie sind im Stadtarchiv. Frau Lenz hilft Ihnen bestimmt weiter.',
    'O vidro vermelho, dezembro de 1998… está aqui, Emil Berger. Sommer aprendeu com ele. A filha dele me trouxe a caixa. As fotos da família estão no arquivo da cidade. A Frau Lenz certamente vai saber ajudar.'),
  arquivo: cena('dr-lenz', 'Na sala de leitura do Stadtarchiv, Lenz desliza uma cópia autorizada da foto. Um reflexo vermelho, duas cadeiras, duas xícaras.',
    'Da ist Ihre Laterne! Das Foto ist von 1998. Zwei Stühle, zwei Tassen. Für wen ist die zweite Tasse? Ich frage Emils Tochter.',
    'Ali está a sua lanterna! A foto é de 1998. Duas cadeiras, duas xícaras. Para quem é a segunda xícara? Vou perguntar à filha de Emil.',
    'Sehen Sie den roten Fleck am Fenster? Das ist Ihre Laterne. Dezember 1998. Und hier: eine zweite Tasse, vor einem leeren Stuhl. Emils Tochter hat uns die Kopie erlaubt. Ich frage sie, wer dort saß, und schreibe Frau Sommer.',
    'Está vendo a mancha vermelha na janela? É a sua lanterna. Dezembro de 1998. E aqui: uma segunda xícara, diante de uma cadeira vazia. A filha de Emil autorizou a cópia. Vou perguntar quem sentava ali e escrever à Sommer.'),
  cliente: cena('dr-lenz', 'A historiadora inclina a fotografia para você ver a mesa.',
    'Ein Kunde? Vielleicht. Aber sehen Sie die Tasse? Keine Uhr, keine Werkzeuge.',
    'Um cliente? Talvez. Mas está vendo a xícara? Nenhum relógio, nenhuma ferramenta.',
    'Ein Kunde, der noch etwas abholen sollte? Möglich. Aber auffällig ist, dass dort eine Tasse für ihn steht und keine Uhr. Mehr gibt das Bild nicht her. Fragen wir die Familie.',
    'Um cliente que ainda precisava buscar algo? Possível. Mas chama a atenção que há uma xícara para ele e não um relógio. A imagem não nos diz mais que isso. Vamos perguntar à família.'),
  visita: cena('dr-lenz', 'A historiadora olha outra vez para a xícara na fotografia.',
    'Ein Besuch? Ja, das kann sein. Wer war es? Das Foto sagt es nicht.',
    'Uma visita? Sim, pode ser. Quem era? A foto não diz.',
    'Vielleicht war es jemand aus der Familie oder der Nachbarschaft. Dass Emil eine zweite Tasse hingestellt hat, spricht dafür. Aber einen Namen können wir aus dem Foto nicht ablesen.',
    'Talvez fosse alguém da família ou da vizinhança. O fato de Emil ter posto uma segunda xícara aponta para isso. Mas não podemos ler um nome na foto.'),
  escolha: cena('frau-sommer', 'Ela reconhece a bancada na foto. Antes de abrir espaço no parapeito, copia a gravação no verso das duas fotografias.',
    'Das ist Emil! Ich kenne den Stuhl. Für wen war er? Die Laterne gehört Ihnen. Oder sie bleibt hier, und Sie nehmen das Foto mit. Wie Sie möchten.',
    'É o Emil! Conheço a cadeira. Para quem era? A lanterna é sua. Ou fica aqui, e você leva a foto. Como preferir.',
    'Das ist ja Emils Werkbank! Auf dem Stuhl saß ich manchmal in der Pause. Komisch, der war abends immer frei. Die Laterne habe ich Ihnen versprochen. Wenn Sie sie lieber hierlassen, gebe ich Ihnen die zweite Kopie des Fotos im Holzrahmen. Sie können entscheiden, wo dieses Licht künftig zu Hause ist.',
    'É a bancada do Emil! Às vezes eu sentava naquela cadeira na pausa. Engraçado, à noite estava sempre livre. Prometi a lanterna a você. Se preferir deixá-la aqui, te dou a segunda cópia da foto na moldura de madeira. Você decide onde essa luz vai morar.'),
  fim_casa: cena('frau-sommer', 'Ela embrulha o vidro com cuidado. A foto fica na oficina.',
    'Nehmen Sie die Laterne mit nach Hause. Ich stelle das Foto ans Fenster. Besuchen Sie mich wieder, wenn der Brief da ist.',
    'Leve a lanterna para casa. Vou pôr a foto na janela. Venha me visitar quando a carta chegar.',
    'Ich wickele das Glas lieber noch einmal ein. Das Foto behält seinen Platz hier. Wenn die Antwort von Frau Lenz kommt, trinken wir zusammen Tee. Lassen Sie sich Zeit.',
    'É melhor eu embrulhar o vidro mais uma vez. A foto fica aqui. Quando chegar a resposta da Frau Lenz, vamos tomar um chá. Venha no seu tempo.'),
  fim_oficina: cena('frau-sommer', 'O vidro vermelho volta para o parapeito. Ela lhe entrega a foto com uma pequena moldura.',
    'Danke. Die Laterne bleibt am Fenster. Hier ist Ihr Foto. Der Satz steht hinten drauf. Kommen Sie wieder, wenn der Brief da ist.',
    'Obrigada. A lanterna fica na janela. Aqui está sua foto. A frase está no verso. Volte quando a carta chegar.',
    'So sah das Fenster damals aus. Ich lasse die Laterne hier stehen. Auf die Rückseite Ihres Fotos habe ich die Gravur abgeschrieben. Wenn der Brief da ist, erzähle ich Ihnen mehr.',
    'Era assim que a janela ficava antigamente. Vou deixar a lanterna aqui. Copiei a gravação no verso da sua foto. Quando chegar a carta, conto mais.'),
  reencontro: cena('frau-sommer', 'Já é outro dia. Sobre a bancada, um bule e um envelope aberto.',
    'Schön, Sie zu sehen! Der Brief ist da. Setzen Sie sich doch.',
    'Que bom ver você! A carta chegou. Sente-se, por favor.',
    'Ach, Sie sind es! Frau Lenz hat mir die Antwort geschickt. Die Tochter von Emil erinnert sich sehr gut an den Dezember. Setzen Sie sich zu mir, der Tee ist noch warm.',
    'Ah, é você! A Frau Lenz me enviou a resposta. A filha do Emil se lembra muito bem daquele dezembro. Sente-se comigo, o chá ainda está quente.'),
  em_casa: cena('frau-sommer', 'No parapeito, a fotografia no lugar da lanterna.',
    'Sie haben die Laterne mit nach Hause genommen. Hier steht jetzt das Foto. Das gefällt mir.',
    'Você levou a lanterna para casa. Aqui está a foto agora. Gosto disso.',
    'Seit Sie die Laterne mitgenommen haben, stelle ich das Foto ans Fenster. Jeder, der vorbeigeht, sieht Emils Werkbank. Die Laterne hat bei Ihnen ein neues Zuhause, das freut mich.',
    'Desde que você levou a lanterna, deixo a foto na janela. Quem passa vê a bancada do Emil. Fico feliz que a lanterna tenha uma nova casa com você.'),
  na_oficina: cena('frau-sommer', 'No parapeito, o vidro vermelho; ela move o bule para deixar o segundo assento livre.',
    'Sehen Sie? Die Laterne steht wieder hier. Eine Nachbarin war schon zum Tee da.',
    'Está vendo? A lanterna voltou para cá. Uma vizinha já veio tomar chá.',
    'Seit die Laterne wieder am Fenster steht, hat eine Nachbarin schon angeklopft. Sie dachte, ich hätte Besuch. Ich habe ihr einfach eine Tasse hingestellt. Ihr Foto ist hoffentlich gut angekommen.',
    'Desde que a lanterna voltou à janela, uma vizinha já bateu. Achava que eu tinha visita. Simplesmente coloquei uma xícara para ela. Espero que sua foto tenha chegado bem.'),
  pergunta: cena('frau-sommer', 'Sommer empurra uma xícara para você e tira um cartão em branco da gaveta.',
    'Wissen Sie noch, was da unten auf der Laterne stand? Das möchte ich ans Fenster stellen.',
    'Você ainda lembra o que estava escrito embaixo da lanterna? Quero colocar isso na janela.',
    'Ich möchte den alten Spruch wieder ans Fenster stellen. Wissen Sie noch, was wir unten auf der Laterne gelesen haben?',
    'Quero colocar a frase antiga de volta na janela. Você ainda lembra o que lemos embaixo da lanterna?'),
  pista: cena('frau-sommer', 'Ela aponta para a fotografia, não para o texto.',
    'Schauen Sie, die zwei Stühle auf dem Foto. Einer ist noch leer. Da kann sich jemand setzen.',
    'Olhe, as duas cadeiras na foto. Uma ainda está vazia. Alguém pode se sentar ali.',
    'Hier auf dem Foto steht schon eine zweite Tasse. Nur auf dem Stuhl davor sitzt noch niemand. Seltsam, nicht wahr?',
    'Aqui na foto já há uma segunda xícara. Só não tem ninguém na cadeira à frente dela. Curioso, não é?'),
  resposta: cena('frau-sommer', 'O lápis espera, pousado sobre o cartão.',
    'Was glauben Sie?', 'O que você acha?',
    'Was wollte Emil damit sagen, meinen Sie?', 'O que você acha que Emil queria dizer?'),
  lembrou: cena('frau-sommer', 'Ela encosta o cartão já escrito no parapeito e aproxima o envelope.',
    'Ein Platz ist frei. So. Jetzt lesen wir den Brief.',
    'Há um lugar livre. Pronto. Agora lemos a carta.',
    'Ein Platz ist frei. Jetzt steht es wieder am Fenster. Sehen wir einmal, was Emils Tochter schreibt.',
    'Há um lugar livre. Agora volta a ficar na janela. Vejamos o que a filha de Emil escreve.'),
  anotacao: cena('frau-sommer', 'Ela passa o papel da primeira visita para junto do cartão e pega o envelope.',
    'Da ist unser Zettel: Ein Platz ist frei. Jetzt der Brief.',
    'Aqui está nosso papel: há um lugar livre. Agora, a carta.',
    'Hier steht es auf unserem alten Zettel: Ein Platz ist frei. Jetzt möchte ich Ihnen den Brief zeigen.',
    'Aqui está na nossa anotação antiga: há um lugar livre. Agora quero lhe mostrar a carta.'),
  segredo: cena('frau-sommer', 'Ela desdobra a carta da filha de Emil. Ao terminar, vira um pedaço de papel, escreve algumas linhas e o entrega a você.',
    'Emil hat die Laterne für mich ins Fenster gestellt. Ich war neu hier und oft allein. Das Licht hieß: Komm herein, iss mit mir. Ich dachte immer, der Stuhl war für seine Tochter. Aber Emil hat auf mich gewartet.',
    'Emil pôs a lanterna na janela para mim. Eu era nova aqui e ficava muito sozinha. A luz queria dizer: entre, coma comigo. Sempre pensei que a cadeira fosse para a filha dele. Mas Emil estava esperando por mim.',
    'Seine Tochter schreibt: „Papa hat die Laterne gekauft, weil du abends immer allein nach Hause gingst. Wenn das rote Licht brannte, solltest du wissen, dass du zum Essen bleiben durftest, ohne erst fragen zu müssen.“ Ich dachte damals, er wartete auf sie. Dabei hat er auf mich gewartet. Fast dreißig Jahre später verstehe ich das erst.',
    'A filha escreve: “Papai comprou a lanterna porque à noite você sempre voltava para casa sozinha. Quando a luz vermelha estivesse acesa, você deveria saber que podia ficar para comer, sem precisar perguntar primeiro.” Na época achei que ele estivesse esperando por ela. Mas estava esperando por mim. Quase trinta anos, e só agora entendo.'),
  cha: cena('frau-sommer', 'Ela coloca o cartão junto à janela. A água bate de leve contra a porcelana.',
    'Möchten Sie noch Tee? Der Stuhl bleibt jetzt da. Auch für andere Gäste.',
    'Quer mais chá? A cadeira vai ficar aqui agora. Para outros convidados também.',
    'Ab jetzt lasse ich den zweiten Stuhl einfach stehen. Wer kurz Gesellschaft braucht, darf sich setzen. Noch etwas Tee? Wir müssen die Stille nicht immer mit Ticken füllen.',
    'De agora em diante vou deixar a segunda cadeira aqui. Quem precisar um pouco de companhia pode sentar. Mais um pouco de chá? Não precisamos preencher todo silêncio com tique-taque.'),
  mercado: cena('toni-wehrle', 'Entre as luzes das barracas, Toni talha uma estrela de madeira para a janela.',
    'Für Ihre Geschichte mit Frau Sommer. Ein kleiner Stern. Vielleicht sieht ihn jemand am Fenster.',
    'Para a sua história com a Frau Sommer. Uma estrelinha. Talvez alguém a veja na janela.',
    'Frau Sommer hat mir von Ihrem Besuch erzählt. Ich hatte noch ein schönes Stück Holz übrig. Daraus ist dieser Stern geworden, für Sie, als Erinnerung an den zweiten Stuhl. Manchmal reicht ein kleines Zeichen.',
    'A Frau Sommer me contou da sua visita. Sobrou um belo pedaço de madeira. Dele nasceu esta estrela, para você, como lembrança da segunda cadeira. Às vezes basta um pequeno sinal.'),
  fim: cena('frau-sommer', 'Do lado de fora, você ainda vê a cadeira junto à bancada.',
    'Bis bald. Sie wissen ja, wo die Tür ist.',
    'Até logo. Você sabe onde fica a porta.',
    'Auf Wiedersehen. Wenn Sie mal Zeit haben, kennen Sie ja die Tür. Und den Stuhl.',
    'Até logo. Quando tiver tempo, você sabe onde fica a porta. E a cadeira.'),
  fim_mercado: cena('toni-wehrle', 'As luzes das barracas se acendem. Lá adiante, a rua para a oficina.',
    'Grüßen Sie Frau Sommer von mir. Bis bald!',
    'Mande lembranças à Frau Sommer. Até logo!',
    'Grüßen Sie Frau Sommer von mir, wenn Sie sie wiedersehen. Wir laufen uns sicher mal wieder über den Weg.',
    'Mande lembranças à Frau Sommer quando a vir de novo. Com certeza ainda vamos nos encontrar por aí.'),
}

// Dados de conteúdo, não cards nem agenda. Compatíveis com os campos editoriais de #324;
// a fonte local aponta exatamente para a cena que o jogador viu. A foto conserva a inscrição.
export interface TermoLanterna {
  id: string
  lingua: 'de'
  itens: readonly string[]
  lema: string
  forma: string
  glosa: string
  sentido: string
  frase: string
  traducao: string
  fonte: { tipo: 'gravacao' | 'recibo' | 'fala'; quest: string; no: string }
}
export const LANTERNA_TERMOS: readonly TermoLanterna[] = [
  {
    id: 'lanterna-nome', lingua: 'de', itens: [LANTERNA_ID, FOTO_ID],
    lema: 'Laterne', forma: 'Laterne', glosa: 'lanterna', sentido: 'lanterna-objeto',
    frase: 'Das ist eine alte Laterne.', traducao: 'É uma lanterna antiga.',
    fonte: { tipo: 'fala', quest: LANTERNA_CAP1, no: 'bancada' },
  },
  {
    id: 'lanterna-convite', lingua: 'de', itens: [LANTERNA_ID, FOTO_ID],
    lema: 'ein Platz ist frei', forma: 'Ein Platz ist frei', glosa: 'há um lugar livre (para alguém se sentar)', sentido: 'lugar-livre-convite',
    frase: 'Ein Platz ist frei.', traducao: 'Há um lugar livre.',
    fonte: { tipo: 'gravacao', quest: LANTERNA_CAP1, no: 'gravacao' },
  },
  {
    id: 'lanterna-horario', lingua: 'de', itens: [LANTERNA_ID],
    lema: 'nach Ladenschluss', forma: 'nach Ladenschluss', glosa: 'após o fechamento da loja', sentido: 'apos-fechamento-loja',
    frase: 'Abholung nach Ladenschluss.', traducao: 'Retirada após o fechamento da loja.',
    fonte: { tipo: 'recibo', quest: LANTERNA_CAP1, no: 'recibo' },
  },
] as const

// Fichas do inventário vivo: os termos são os mesmos do fio criativo, não uma
// segunda lista de palavras. Nada aqui cria cards ou concede aprendizado.
export const FICHAS_LANTERNA: Record<string, FichaItem> = {
  [LANTERNA_ID]: {
    lingua: 'de', categoria: 'colecionavel', figura: 'lanterna',
    A1: { texto: 'Das Glas ist rot. Herr Brandt hat Frau Sommer diese alte Laterne gebracht. Unten steht ein Satz. Im Inneren liegt ein alter Beleg.',
      pt: 'O vidro é vermelho. Herr Brandt trouxe esta lanterna antiga para Frau Sommer. Embaixo há uma frase. Dentro há um recibo antigo.' },
    B1: { texto: 'Herr Brandt brachte die kleine Laterne aus rotem Glas zu Frau Sommer. In den Messingboden ist ein Satz eingeritzt. Dazu gehört ein gefalteter Beleg vom Dezember 1998. Die Ränder des Papiers sind ganz weich.',
      pt: 'Herr Brandt levou a pequena lanterna de vidro vermelho à Frau Sommer. Há uma frase gravada na base de latão. Um recibo dobrado de dezembro de 1998 acompanha a peça. As bordas do papel estão macias.' },
    cultura: 'Peça fictícia de uma antiga oficina da Konviktstraße. A gravação e o recibo são pistas da história, não documentos históricos reais.',
    funcao: 'Na estante de casa, ou na janela de Sommer: você escolhe onde essa luz vai morar.',
    termos: LANTERNA_TERMOS.filter(t => t.itens.includes(LANTERNA_ID)),
  },
  [FOTO_ID]: {
    lingua: 'de', categoria: 'colecionavel', figura: 'foto',
    A1: { texto: 'Frau Lenz hat das Foto gefunden. Frau Sommer hat es in einen Holzrahmen gesteckt. Jetzt steht die Laterne wieder in ihrer Werkstatt. Auf der Rückseite des Fotos steht ein Satz.',
      pt: 'Frau Lenz encontrou a foto. Frau Sommer a pôs numa moldura de madeira. Agora a lanterna fica de novo na oficina dela. No verso da foto há uma frase.' },
    B1: { texto: 'Die gerahmte Kopie aus dem Stadtarchiv zeigt Emils Werkstatt im Jahr 1998. Als Sie die Laterne am Fenster zurückließen, gab Frau Sommer Ihnen das Foto. Auf die Rückseite hat sie die Gravur geschrieben.',
      pt: 'A cópia emoldurada do Stadtarchiv mostra a oficina de Emil em 1998. Quando você deixou a lanterna na janela, Frau Sommer lhe deu a foto. No verso ela copiou a gravação.' },
    cultura: 'Reprodução fictícia autorizada pela família de Emil na história; uma lembrança pode ter valor sem ser a peça original.',
    funcao: 'Um lugar na estante para a visita ao Stadtarchiv e para a escolha de deixar a luz acesa na oficina.',
    termos: LANTERNA_TERMOS.filter(t => t.itens.includes(FOTO_ID)),
  },
  [ESTRELA_ID]: {
    lingua: 'de', categoria: 'colecionavel', figura: 'estrela', evento: 'weihnachtsmarkt',
    A1: { texto: 'Der Stern ist aus Holz. Toni hat ihn für Sie gemacht. Er passt ans Fenster.',
      pt: 'A estrela é de madeira. Toni a fez para você. Ela cabe na janela.' },
    B1: { texto: 'Toni hat den kleinen Stern aus einem Reststück Holz geschnitzt. Er erinnert an die Geschichte vom zweiten Stuhl.',
      pt: 'Toni entalhou a estrelinha a partir de uma sobra de madeira. Ela lembra a história da segunda cadeira.' },
    cultura: 'Presente ficcional de um artesão do Weihnachtsmarkt, lembrança da visita, não pagamento por acertar palavras.',
    funcao: 'Exponha-a em casa como lembrança do reencontro.',
    termos: [],
  },
}

// Momento de recuperação dentro da carta. O adaptador usa este conteúdo só quando
// a expressão contextual está vencida; a história conserva as saídas sem revisão.
export const LANTERNA_REENCONTROS = [{
  id: 'lanterna-gravacao-reencontro', lingua: 'de' as const, termo: 'lanterna-convite',
  quest: LANTERNA_CAP2, no: 'pergunta', npc: 'frau-sommer', lugarId: 'werkstatt',
  lugar: OFICINA, pergunta: LANTERNA_CENAS.pergunta, pista: LANTERNA_CENAS.pista,
  aceita: ['Ein Platz ist frei', 'Platz ist frei', 'Ein Platz ist noch frei', 'Der Platz ist frei', 'Ein freier Platz'],
  reconhecimento: {
    opcoes: ['Um aviso de fim do expediente', 'Um convite: havia um lugar para alguém se sentar'],
    aceita: ['Um convite: havia um lugar para alguém se sentar'],
  },
  criterio: 'Recuperar a expressão de lugar livre para se sentar. Para a nota de produção, aceitar as variantes curadas (caixa, espaços e pontuação externa não importam); reconhecer o sentido entre opções ou consultar a anotação não prova recuperação independente.',
  aoLembrar: 'Sommer escreve a frase no cartão e abre a carta.',
  aoEsquecer: 'Sommer consulta a anotação da primeira visita, escreve a frase sem repreensão e abre a mesma carta. Nenhum item, capítulo ou vínculo depende do acerto.',
  rotas: { reconhecimento: 'lanterna-relembrar', pista: 'lanterna-pedir-pista', certo: 'lanterna-dizer-convite', recuperacao: 'lanterna-recuperacao-certa', esquecimento: 'lanterna-consultar' },
  nos: { lembrou: 'lembrou', anotacao: 'anotacao', segue: 'segredo' },
}] as const

const H = (a: string, b: string, c: string, d: string, e: string): QNode['ajuda'] => [a, b, c, d, e]
const n = (id: string, lugar: string, objetivo: string, ajuda: QNode['ajuda'], saidas: Edge[], checkpoint = true): QNode =>
  ({ id, regiao: R, lugar, objetivo, ajuda, saidas, checkpoint })
const fim = (id: string, lugar: string, objetivo: string): QNode => ({ id, regiao: R, lugar, objetivo, saidas: [] })
const ir = (id: string, texto: string, para: string, extra: Partial<Edge> = {}): Edge => ({ id, texto, para, acao: 'examinar', ...extra })
const ganha = { op: 'receber-lanterna', dar: { [LANTERNA_ID]: 1 } }
const lembraFoto = { lembra: { npc: 'dr-lenz', fato: 'lanterna-foto-vista' } }

export function lanternaQuest1(): QuestDef {
  return {
    id: LANTERNA_CAP1, version: 1, titulo: 'A lanterna da segunda cadeira · I. O vidro vermelho',
    casa: R, inicio: 'porta', fins: ['fim_casa', 'fim_oficina'],
    nos: [
      n('porta', PORTA, 'Uma pequena lanterna de vidro vermelho aparece entre os relógios da vitrine. Na porta, a relojoeira faz um sinal para você. (História fictícia.)',
        H('Entre na oficina.', 'A Frau Sommer deixou uma peça separada para você.', 'Não é um relógio.', 'Laterne = lanterna.', 'Abra a porta e recolha a peça, ou o pacote no balcão.'), [
          ir('lanterna-entrar', 'Entrar na oficina', 'bancada'),
        ], false),
      n('bancada', OFICINA, 'Não há ponteiros, nem marca de fabricante. Ela pede que você descubra de onde veio a lanterna antes de lhe dar um novo lugar.',
        H('Olhe a peça de perto.', 'Vire a lanterna sobre o pano da bancada.', 'Há letras gastas na base.', 'unten = embaixo.', 'Examine a gravação; não precisa abrir a peça.'), [
          ir('lanterna-virar', 'Aceitar a lanterna, virá-la e ler as letras', 'gravacao', { acao: 'pegar', npc: 'frau-sommer', ...ganha }),
          ir('lanterna-pacote', 'Se ela estiver ocupada, pegar a peça que reservou e examiná-la', 'gravacao', { acao: 'pegar', ...ganha }),
        ]),
      n('gravacao', OFICINA, 'Uma frase em vez de um nome. Sob o vidro há um papel dobrado, preso há anos.',
        H('A frase parece um recado, não uma assinatura.', 'Examine também o papel.', 'Há um carimbo e uma data.', 'Platz = lugar (para sentar); frei = livre.', 'Abra o recibo para descobrir de onde veio a lanterna.'), [
          ir('lanterna-recibo', 'Desdobrar o recibo', 'recibo', { acao: 'ler' }),
        ]),
      n('recibo', OFICINA, 'O carimbo liga a peça ao antiquário. Que dia foi esse, e o que havia de estranho na retirada?',
        H('O carimbo identifica quem vendeu a peça.', 'Procure o Antiquariat Brandt.', 'Leve a data e a anotação do horário.', 'nach Ladenschluss = depois do fechamento da loja.', 'Compare o recibo com o livro de vendas do Herr Brandt.'), [
          ir('lanterna-brandt', 'Levar o recibo ao Antiquariat Brandt', 'brandt', { lembra: { npc: 'herr-brandt', fato: 'lanterna-recibo-achado' } }),
          ir('lanterna-rever-gravacao', 'Olhar de novo a gravação', 'gravacao'),
        ]),
      n('brandt', ANTIQUARIO, 'O Herr Brandt localiza a venda antiga. A filha do comprador permitiu que ele repassasse a peça; só as fotos foram para o arquivo. Há uma pista de quem recebeu a lanterna.',
        H('O nome de Emil Berger aparece no registro.', 'A Dr. Lenz tem acesso às fotos.', 'Leve a data do recibo ao arquivo.', 'Fotos = fotos; Uhrmacher = relojoeiro.', 'Consultar a reprodução que a historiadora separou.'), [
          ir('lanterna-ir-arquivo', 'Procurar a Dr. Lenz no Stadtarchiv', 'arquivo', { acao: 'perguntar', npc: 'dr-lenz', ...lembraFoto }),
          ir('lanterna-copia-arquivo', 'Pedir por escrito a cópia autorizada do arquivo', 'arquivo', { acao: 'ler', ...lembraFoto }),
          ir('lanterna-rever-recibo', 'Conferir o recibo antes de sair', 'recibo'),
        ]),
      n('arquivo', ARQUIVO, 'Na foto de 1998, o reflexo vermelho recorta duas cadeiras da mesma oficina. Uma xícara espera diante da cadeira vazia. A historiadora vai perguntar à filha do relojoeiro sobre a cena.',
        H('A lanterna aparece na janela, não na bancada.', 'A foto e a inscrição se complementam.', 'Uma cadeira está vazia. Para quem?', 'Stuhl = cadeira; leer = vazio.', 'Leve a reprodução à Frau Sommer e espere a resposta da família.'), [
          ir('lanterna-hipotese-cliente', 'Talvez Emil esperasse um cliente?', 'cliente', { acao: 'perguntar' }),
          ir('lanterna-hipotese-visita', 'Talvez Emil esperasse uma visita?', 'visita', { acao: 'perguntar' }),
          ir('lanterna-voltar', 'Voltar à oficina com a foto', 'escolha'),
          ir('lanterna-rever-brandt', 'Rever o registro de venda', 'brandt'),
        ]),
      n('cliente', ARQUIVO, 'A hipótese faz sentido, mas a xícara não explica tudo. Lenz prefere esperar a resposta da filha.',
        H('Ainda não há certeza.', 'A historiadora guarda a pergunta.', 'Leve a foto à oficina.', 'Kunde = cliente.', 'Volte com a cópia; a carta esclarecerá a dúvida.'), [
          ir('lanterna-cliente-voltar', 'Voltar à oficina com a foto', 'escolha'),
          ir('lanterna-cliente-rever', 'Olhar novamente a fotografia', 'arquivo'),
        ]),
      n('visita', ARQUIVO, 'Lenz anota sua hipótese junto à data. A pessoa ainda está sem nome.',
        H('Ainda não há certeza.', 'A historiadora guarda a pergunta.', 'Leve a foto à oficina.', 'Besuch = visita.', 'Volte com a cópia; a carta esclarecerá a dúvida.'), [
          ir('lanterna-visita-voltar', 'Voltar à oficina com a foto', 'escolha'),
          ir('lanterna-visita-rever', 'Olhar novamente a fotografia', 'arquivo'),
        ]),
      n('escolha', OFICINA, 'A luz vermelha atravessa o vidro sobre a foto. A Frau Sommer lhe oferece duas formas de guardar essa descoberta. Não há escolha certa: uma muda a sua janela, a outra muda a dela.',
        H('O Herr Brandt autorizou que a lanterna fosse sua.', 'A Frau Sommer tem duas cópias da foto, com autorização.', 'Você leva a lanterna ou mantém a peça nesta janela e leva a foto.', 'mitnehmen = levar; hierlassen = deixar aqui.', 'Escolha a lembrança que quer guardar em casa.'), [
          ir('lanterna-guardar', 'Levar a lanterna para casa', 'fim_casa', { acao: 'pegar', lembra: { npc: 'frau-sommer', fato: 'lanterna-em-casa' } }),
          ir('lanterna-deixar', 'Deixar a luz na oficina e levar a foto', 'fim_oficina',
            { acao: 'entregar', requer: { [LANTERNA_ID]: 1 }, tomar: { [LANTERNA_ID]: 1 }, dar: { [FOTO_ID]: 1 }, npc: 'frau-sommer', op: 'destino-lanterna', lembra: { npc: 'frau-sommer', fato: 'lanterna-na-oficina' } }),
          ir('lanterna-rever-foto', 'Olhar a fotografia mais uma vez', 'arquivo'),
        ]),
      fim('fim_casa', OFICINA, 'A lanterna está na sua bolsa. Exponha-a na estante da aba Casa, se quiser. Ainda falta descobrir quem Emil esperava.'),
      fim('fim_oficina', OFICINA, 'A luz ficou na oficina; a fotografia é sua. Exponha-a na estante da aba Casa, se quiser. Ainda falta descobrir quem Emil esperava.'),
    ],
  }
}

const LEMBRA_PISTA = 'lanterna-pista-vista'
export function lanternaQuest2(): QuestDef {
  return {
    id: LANTERNA_CAP2, version: 1, titulo: 'A lanterna da segunda cadeira · II. Depois do expediente',
    casa: R, inicio: 'reencontro', fins: ['fim', 'fim_mercado'],
    nos: [
      n('reencontro', OFICINA, 'Passaram-se alguns dias jogados. A porta se abre antes que você bata. A Frau Sommer o convida a sentar; chegou a resposta da filha de Emil.',
        H('Sente-se com a Frau Sommer.', 'Ela recebeu uma carta, e quer conversar.', 'Você pode contar da lembrança ou apenas se sentar.', 'Brief = carta.', 'Aceite o chá, mesmo sem trazer o objeto.'), [
          ir('lanterna-reencontro-original', 'Contar como ficou a lanterna em casa', 'em_casa', { acao: 'perguntar', requer: { [LANTERNA_ID]: 1 } }),
          ir('lanterna-reencontro-foto', 'Olhar a lanterna na janela e contar da fotografia', 'na_oficina', { acao: 'perguntar', requer: { [FOTO_ID]: 1 } }),
          ir('lanterna-reencontro-neutro', 'Puxar a cadeira', 'pergunta', { acao: 'perguntar' }),
        ], false),
      n('em_casa', OFICINA, 'A fotografia ganhou um lugar na oficina. A outra lembrança está com você.',
        H('Agora vocês têm algo em comum.', 'Escute o que ela quer escrever.', 'Ela tem um cartão novo.', 'Foto = fotografia.', 'Aproxime a cadeira.'), [
          ir('lanterna-original-sentar', 'Aproximar a cadeira', 'pergunta'),
        ]),
      n('na_oficina', OFICINA, 'Sua escolha devolveu a luz a esta janela. A Frau Sommer lhe serve chá.',
        H('A lanterna voltou à oficina.', 'A vizinhança já reparou na luz.', 'Ela quer escrever um cartão.', 'Fenster = janela.', 'Aproxime a cadeira.'), [
          ir('lanterna-foto-sentar', 'Aproximar a cadeira', 'pergunta'),
        ]),
      n('pergunta', OFICINA, 'Ela quer deixar um cartão junto à janela. A ponta do lápis espera o que você disser.',
        H('Ela quer a frase que vocês leram na primeira visita.', 'Pense no momento em que virou a lanterna.', 'Lembre da cadeira desocupada na fotografia.', 'Se não vier à memória, peça a anotação.', 'Ela guardou a anotação. Consulte-a e continuem a conversa.'), [
          // Passagem consumida pelo recibo do adaptador; nunca é uma opção de produção sem tentativa na UI.
          ir('lanterna-recuperacao-certa', 'Contar a frase que lembrou', 'lembrou', { acao: 'perguntar' }),
          ir('lanterna-relembrar', 'Tentar lembrar o sentido da frase', 'resposta', { acao: 'perguntar' }),
          ir('lanterna-pedir-pista', 'Pedir uma pista', 'pista', { acao: 'perguntar', marca: [LEMBRA_PISTA] }),
          ir('lanterna-consultar', 'Vamos ver a anotação juntos', 'anotacao', { acao: 'perguntar' }),
        ]),
      n('pista', OFICINA, 'A Frau Sommer vira a fotografia na sua direção. Espera, sem pressa.',
        H('Olhe as duas cadeiras.', 'Ela dá uma pista sem ler a gravação.', 'Pense no que alguém diria a um visitante.', 'Você pode consultar a anotação.', 'Não precisa adivinhar. A anotação está na mesa.'), [
          ir('lanterna-pista-responder', 'Tentar lembrar com a pista', 'resposta', { acao: 'perguntar' }),
          ir('lanterna-pista-consultar', 'Melhor olhar a anotação juntos', 'anotacao', { acao: 'ler' }),
        ]),
      n('resposta', OFICINA, 'Diga a ela o que lembra, mesmo que não recorde as palavras em alemão.',
        H('A frase não era sobre o preço da peça.', 'Ela está pensando na segunda cadeira.', 'Se estiver em dúvida, não precisa escolher ao acaso.', 'Diga que prefere olhar a anotação.', 'A carta será aberta de qualquer jeito.'), [
          ir('lanterna-dizer-convite', 'Dizer que havia um lugar livre para alguém', 'lembrou', { acao: 'perguntar' }),
          ir('lanterna-dizer-horario', 'Dizer que talvez fosse um aviso de fim do expediente', 'anotacao', { acao: 'perguntar' }),
          ir('lanterna-resposta-pista', 'Pedir uma pista antes de responder', 'pista', { acao: 'perguntar', sem: [LEMBRA_PISTA], marca: [LEMBRA_PISTA] }),
          ir('lanterna-resposta-consultar', 'Não tenho certeza. Olhar a anotação', 'anotacao', { acao: 'ler' }),
        ]),
      n('lembrou', OFICINA, 'A Frau Sommer completa o cartão e coloca o envelope entre vocês.',
        H('A frase voltou.', 'Agora ela pode ler a carta.', 'O cartão recebe as palavras da gravação.', 'Genau so = exatamente assim.', 'Escute a resposta da filha de Emil.'), [
          ir('lanterna-abrir-carta', 'Ouvir a carta com Sommer', 'segredo', { acao: 'ouvir', marca: [LANTERNA_BILHETE], lembra: { npc: 'frau-sommer', fato: 'lanterna-segunda-cadeira' } }),
        ]),
      n('anotacao', OFICINA, 'Vocês encontram a frase anotada. Ela completa o cartão, sem pedir que você tente de novo.',
        H('Vocês podem consultar o que descobriram.', 'Ela mesma anota a frase no cartão.', 'Agora vem a resposta da família.', 'Kein Problem = não tem problema.', 'Escute a resposta da filha de Emil.'), [
          ir('lanterna-abrir-carta-juntos', 'Ouvir a carta com Sommer', 'segredo', { acao: 'ouvir', marca: [LANTERNA_BILHETE], lembra: { npc: 'frau-sommer', fato: 'lanterna-segunda-cadeira' } }),
        ]),
      n('segredo', OFICINA, 'Ela tira os óculos e pousa a carta ao lado da xícara. Você pode ficar mais um pouco.',
        H('A inscrição era um convite.', 'A carta conta por que a lanterna estava na janela.', 'A jovem relojoeira não queria incomodar o mestre.', 'allein = sozinho(a).', 'Faça companhia a ela um pouco mais.'), [
          ir('lanterna-ficar-cha', 'Ficar mais um pouco para tomar chá', 'cha', { acao: 'perguntar' }),
          ir('lanterna-ir-para-casa', 'Agradecer e levar o bilhete para casa', 'fim'),
        ]),
      n('cha', OFICINA, 'O segundo assento não será mais ocupado só por caixas de peças. Se for época do Weihnachtsmarkt, Toni tem uma pequena lembrança desta história; não é preciso ir para concluir.',
        H('A história já está completa.', 'Na janela ficou um cartão para os próximos visitantes.', 'Você pode ir para casa ou passar na banca de Toni.', 'Stern = estrela.', 'Despeça-se, ou visite o mercado de Natal (também em reprise).'), [
          ir('lanterna-mercado', 'Passar no Weihnachtsmarkt, na banca do Toni', 'mercado', { evento: 'weihnachtsmarkt', npc: 'toni-wehrle' }),
          ir('lanterna-despedir', 'Agradecer pelo chá e voltar para casa', 'fim'),
        ]),
      n('mercado', MERCADO, 'Toni ouviu a história da janela iluminada. Há uma pequena estrela de madeira, entalhada para lembrar essa visita.',
        H('A estrela é um presente, não pagamento.', 'Toni tem uma na banca.', 'A madeira tem um pequeno furo para pendurar.', 'Holzstern = estrela de madeira.', 'Aceite a estrela, ou agradeça e siga para casa.'), [
          ir('lanterna-aceitar-estrela', 'Aceitar a estrela comemorativa do Toni', 'fim_mercado', { acao: 'pegar', npc: 'toni-wehrle', evento: 'weihnachtsmarkt', dar: { [ESTRELA_ID]: 1 }, lembra: { npc: 'toni-wehrle', fato: 'lanterna-estrela-feita' } }),
          ir('lanterna-mercado-voltar', 'Agradecer e seguir para casa', 'fim_mercado'),
        ]),
      fim('fim', PORTA, 'A cadeira continua na oficina. Você leva o bilhete e uma história para contar.'),
      fim('fim_mercado', MERCADO, 'Do calor da oficina às luzes das barracas, a história da segunda cadeira já encontrou mais alguém.'),
    ],
  }
}

export const LANTERNA_PACK: StoryPack = {
  id: 'lanterna', items: LANTERNA_ITEMS,
  npcs: {}, // Sommer, Brandt, Lenz e Toni já têm identidade, rotina, persona e voz no mundo.
  arcos: [LANTERNA_ARCO], memoria: LANTERNA_MEMORIA,
  story: (id, level) => {
    const def = id === LANTERNA_CAP1 ? lanternaQuest1() : id === LANTERNA_CAP2 ? lanternaQuest2() : null
    if (!def) return null
    return {
      id, def, lineFor: () => undefined,
      sceneFor: no => LANTERNA_CENAS[no]?.[level],
      arco: { arc: LANTERNA_ARCO, capitulo: id },
      fim: id === LANTERNA_CAP1 ? 'A lembrança é sua. Sommer vai guardar a carta; a porta espera por você depois de dois novos dias jogados.' : 'Na Casa ficou o bilhete de Sommer. Na oficina, uma xícara à sua espera.',
    }
  },
}
