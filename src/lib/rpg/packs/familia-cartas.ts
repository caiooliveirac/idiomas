// Frente "vínculos, família e vizinhos" (DC-14: "a mãe do personagem pode compartilhar cartas antigas e
// memórias familiares que dão origem a uma investigação envolvendo outros países"). A família do próprio
// jogador: a mãe, no Brasil, manda uma caixa de cartas da bisavó Helena, que em 1953–54 morou em Freiburg
// com a família de costureiras Baumann, na Gerberau, e ficou amiga da filha, Liesel. Três capítulos:
//   1. A caixa da mãe: ler a carta de 1954 e descobrir o que houve com os Baumann (a Frau Keller lembra,
//      o arquivo do Dr. Lenz tem o registro, ou um senhor na Weinstube aponta uma foto) e escrever em francês
//      para a família Roux, em Estrasburgo.
//   2. A resposta da Claire: a neta da Liesel responde em francês e vem à feira de sábado.
//   3. Duas famílias na cozinha: a Claire (francês), a Frau Keller (alemão) e a sua mãe por vídeo (português);
//      você interpreta, ou usa o tradutor do celular.
// Alemão e francês no mesmo capítulo: cada desafio registra a evidência na própria língua (l-de, l-fr).
// Helena, os Baumann, os Roux e o registro de 1958 são ficção; ruas, praça e cidades são reais.
import type { ItemDef } from '../items'
import type { QuestDef } from '../quest'
import type { BondDef, Greeting } from '../bonds'
import type { PilotLine } from '../pilotLines'
import type { Fala, Npc, StoryPack } from '../stories'

export const CARTAS_NPCS: Record<string, Npc> = {
  'fam-mae': { nome: 'Sua mãe', papel: 'no Brasil, por telefone e vídeo', lingua: 'pt' },
  'claire-roux': { nome: 'Claire Roux', papel: 'neta da Liesel Baumann, de Estrasburgo', lingua: 'fr' },
}

export const CARTAS_ITEMS: ItemDef[] = [
  { id: 'famc-briefe', kind: 'objeto', nome: 'die Briefe von Liesel', glosa: 'cartas da Liesel para a bisavó Helena (1953–1958), na caixa que sua mãe mandou', origem: 'fam-mae', usos: ['famc-briefe', 'famc-claire'], raridade: 'raro', protegido: true, unico: true },
  { id: 'famc-foto-1953', kind: 'lembranca', nome: 'Photo : Helena et Liesel, 1953', glosa: 'foto: Helena e Liesel no Martinstor, 1953 (cópia da Claire)', origem: 'claire-roux', usos: [], raridade: 'raro', unico: true },
  { id: 'famc-album', kind: 'lembranca', nome: 'Album : deux familles', glosa: 'álbum das duas famílias: as cartas, a foto de 1953 e vocês na cozinha da Frau Keller', origem: 'claire-roux', usos: [], raridade: 'incomum', unico: true },
]

export const CARTAS_BOND: BondDef = {
  id: 'familia-cartas',
  npc: 'fam-mae',
  nome: 'Sua família: as cartas da bisavó Helena',
  tipo: 'familia',
  lingua: 'pt',
  gosta: ['histórias da família', 'fotos antigas', 'saber das pessoas que você conhece em Freiburg'],
  limites: ['a mãe não viaja agora; participa por telefone e vídeo', 'as cartas são da família: não se vendem'],
  conhecidos: ['frau-keller', 'dr-lenz'],
  capitulos: [
    { id: 'briefe', quest: 'famc-briefe', titulo: 'A caixa da mãe', convite: 'Chegou uma caixa do Brasil, e sua mãe está ligando: "abre, são as cartas da bisa Helena!"', iniciativa: 'npc' },
    { id: 'claire', quest: 'famc-claire', titulo: 'A resposta da Claire', convite: 'Uma carta de Estrasburgo chegou, escrita em francês.', requer: ['briefe'], depoisDe: 1, iniciativa: 'npc' },
    { id: 'kueche', quest: 'famc-kueche', titulo: 'Duas famílias na cozinha', convite: 'A Frau Keller convida você e a Claire para um café, e sua mãe quer entrar por vídeo.', requer: ['claire'], depoisDe: 1, iniciativa: 'npc' },
  ],
}

// A mãe fala português (é a família do jogador); o campo "de" leva a fala na língua de quem fala.
export const CARTAS_GREETINGS: Record<Greeting, Fala> = {
  primeira: { de: 'Filho, filha, sei lá como te chamar agora que você mora na Alemanha! Tô mandando uma coisa pra você.', pt: '' },
  reencontro: { de: 'Que saudade! Me conta tudo: e a Frau Keller, e a cachorrinha?', pt: '' },
  'depois-recusa': { de: 'Tudo bem, sem pressa. As cartas esperaram setenta anos, esperam mais um pouco.', pt: '' },
  'depois-capitulo': { de: 'Chorei aqui. A bisa ia gostar de saber disso.', pt: '' },
  rotina: { de: 'Oi! Achei mais uma foto da bisa Helena, depois te mando.', pt: '' },
}

export const CARTAS_MEMORIA: Record<string, Record<string, Fala>> = {
  'frau-keller': {
    'famc-baumann': { de: 'Ich habe heute an die Baumanns gedacht. Die Schneiderei war genau da, wo jetzt das Café ist.', pt: 'Pensei hoje nos Baumann. A alfaiataria ficava exatamente onde hoje é o café.' },
    'soube:familia-cartas:claire': { de: 'Die Enkelin von Liesel Baumann war in Freiburg? Bringen Sie sie doch mal zu mir!', pt: 'A neta da Liesel Baumann esteve em Freiburg? Traga ela aqui em casa um dia!' },
    'famc-lied': { de: 'Ich summe seit Tagen das Lied der Brasilianerin. Siebzig Jahre, und ich kann es noch!', pt: 'Faz dias que eu cantarolo a música da brasileira. Setenta anos, e eu ainda sei!' },
  },
  'dr-lenz': {
    'famc-archiv': { de: 'Zur Familie Baumann habe ich noch ein Foto der Schneiderei gefunden, um 1955. Kommen Sie vorbei!', pt: 'Sobre a família Baumann, achei mais uma foto da alfaiataria, de 1955 mais ou menos. Passe aqui!' },
  },
  'claire-roux': {
    'famc-treffen': { de: 'Je repasse à Freiburg au printemps. On ira voir la Gerberau ensemble ?', pt: 'Volto a Freiburg na primavera. Vamos ver a Gerberau juntos?' },
    'famc-album': { de: 'Ma fille a vu l’album. Elle veut apprendre le portugais !', pt: 'Minha filha viu o álbum. Ela quer aprender português!' },
    'famc-tradutor': { de: 'Le téléphone traduisait n’importe quoi, mais on a bien ri. La prochaine fois, je viens avec un dictionnaire !', pt: 'O celular traduzia qualquer coisa, mas a gente riu muito. Da próxima vez eu venho com um dicionário!' },
  },
}

export const CARTAS_FATOS: Record<string, string> = {
  'famc-gerberau': 'descobrir onde a Liesel morava',
  'famc-strassburg': 'descobrir para onde a Liesel foi',
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]
const de = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'de', modalidade, alvo })
const fr = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'fr', modalidade, alvo })
function comAjuda<T extends { id: string; texto: string }>(e: T, texto: string): [T, T & { assistida: true }] {
  return [e, { ...e, id: `${e.id}-ajuda`, texto, assistida: true }]
}
const lembra = (npc: string, fato: string) => ({ npc, fato })
const R = 'de-altstadt'

export function cartasQuests(): QuestDef[] {
  return [
    {
      id: 'famc-briefe', version: 1, titulo: 'A caixa da mãe', casa: R, inicio: 'paket', fins: ['fim'],
      nos: [
        {
          id: 'paket', regiao: R, lugar: 'sua casa', objetivo: 'Chegou uma caixa do Brasil. Sua mãe, no telefone: "são as cartas da bisa Helena, em alemão; quem era essa tal de Liesel?"',
          ajuda: H('Abra a caixa.', 'Ela está na mesa da sala.', 'Dentro há cartas, fotos e envelopes.', '"Briefe" = cartas.', 'Abra a caixa.'),
          saidas: [{ id: 'aufmachen', acao: 'pegar', texto: 'Abrir a caixa', para: 'brief', op: 'famc-caixa', dar: { 'famc-briefe': 1 } }],
        },
        {
          id: 'brief', regiao: R, lugar: 'sua casa', checkpoint: true, objetivo: 'Ler a carta mais antiga e descobrir quem era a Liesel.',
          ajuda: H('A carta conta onde a Liesel morava e quem era a família dela.', 'É a carta de cima, com o selo alemão.', 'Procure o endereço e "meine Tochter".', '"Wir wohnen in der Gerberau" = moramos na Gerberau; "meine Tochter" = minha filha.', 'Leia com glosas, ou olhe só o envelope.'),
          saidas: [
            ...comAjuda({ id: 'famc-brief1', acao: 'ler' as const, texto: 'Ler a carta de 1954', para: 'spur', marca: ['famc-gerberau'], desafio: de('ler', 'entender uma carta pessoal antiga') }, 'Ler a carta com glosas'),
            { id: 'umschlag', acao: 'examinar', texto: 'Olhar só o envelope: carimbo de Freiburg, 1954, remetente "L. Baumann, Gerberau 7"', para: 'spur', marca: ['famc-gerberau'] },
          ],
        },
        {
          id: 'spur', regiao: R, lugar: 'Gerberau', checkpoint: true, objetivo: 'Descobrir o que aconteceu com a família Baumann da Gerberau 7.',
          ajuda: H('Alguém da rua, ou um registro antigo, pode saber.', 'A Frau Keller mora aqui há décadas; o Dr. Lenz cuida do arquivo; na Weinstube há fotos antigas na parede.', 'Procure para onde a Liesel foi.', '"ist nach Straßburg gezogen" = mudou-se para Estrasburgo; "verzogen" = mudou-se.', 'Pergunte à Frau Keller e ouça com legenda.'),
          saidas: [
            ...comAjuda({ id: 'famc-keller', acao: 'ouvir' as const, texto: 'Mostrar a foto à Frau Keller', npc: 'frau-keller', para: 'schreiben', marca: ['famc-strassburg'], lembra: lembra('frau-keller', 'famc-baumann'), desafio: de('ouvir', 'entender o que aconteceu com uma família') }, 'Mostrar a foto à Frau Keller, com legenda'),
            ...comAjuda({ id: 'famc-adressbuch', acao: 'ler' as const, texto: 'Procurar os Baumann no catálogo de endereços de 1958, no arquivo', npc: 'dr-lenz', para: 'schreiben', marca: ['famc-strassburg'], lembra: lembra('dr-lenz', 'famc-archiv'), treina: ['investigacao'], desafio: de('ler', 'ler um registro antigo') }, 'Ler o registro com glosas'),
            { id: 'weinstube', acao: 'examinar', texto: 'Mostrar a foto na Weinstube: um senhor aponta outra foto na parede, "Hochzeit Baumann–Roux, Straßburg 1958"', para: 'schreiben', marca: ['famc-strassburg'] },
          ],
        },
        {
          id: 'schreiben', regiao: R, linguas: ['fr'], lugar: 'sua casa', checkpoint: true, objetivo: 'Escrever à família Roux, em Estrasburgo. O padre da paróquia promete fazer a carta chegar.',
          ajuda: H('A carta é em francês: a família agora é francesa.', 'Papel e caneta estão na mesa.', 'Diga de onde escreve e quem procura.', '"Je viens de" = eu venho de; "je cherche" = eu procuro.', 'Escolha a frase com "Je viens de Freiburg".'),
          saidas: [
            ...comAjuda({ id: 'famc-lettre', acao: 'anotar' as const, texto: 'Escrever a carta em francês', para: 'fim', desafio: fr('falar', 'apresentar-se por carta e pedir resposta') }, 'Escrever a carta, com frase-modelo'),
            { id: 'pfarrer-schreibt', acao: 'entregar', texto: 'Pedir ao padre que escreva ele mesmo, em francês', para: 'fim' },
          ],
        },
        { id: 'fim', regiao: R, lugar: 'sua casa', objetivo: 'A carta foi para Estrasburgo. Sua mãe: "me conta assim que responderem".', saidas: [] },
      ],
    },
    {
      id: 'famc-claire', version: 1, titulo: 'A resposta da Claire', casa: R, inicio: 'post', fins: ['fim'],
      nos: [
        {
          id: 'post', regiao: R, lugar: 'sua caixa de correio', objetivo: 'Ler a carta que veio de Estrasburgo.',
          ajuda: H('Quem responde é da família da Liesel.', 'A carta está na sua caixa de correio.', 'Procure quem escreve, onde e quando ela vem.', '"la petite-fille" = a neta; "samedi" = sábado; "au marché" = na feira.', 'Leia com glosas.'),
          saidas: comAjuda({ id: 'famc-reponse', acao: 'ler' as const, texto: 'Ler a carta em francês', para: 'markt', desafio: fr('ler', 'entender quem escreve, onde e quando encontrá-la') }, 'Ler a carta com glosas'),
        },
        {
          id: 'markt', regiao: R, linguas: ['fr'], lugar: 'Münsterplatz, sábado de manhã', checkpoint: true, objetivo: 'Achar a Claire na feira lotada.',
          ajuda: H('Ela disse como reconhecê-la.', 'Ela está perto de uma das fontes da praça.', 'Ela liga para você.', '"à côté de la fontaine" = ao lado da fonte; "foulard rouge" = lenço vermelho.', 'Atenda e ouça com legenda, ou erga um cartaz com o nome dela.'),
          saidas: [
            ...comAjuda({ id: 'famc-telefone', acao: 'ouvir' as const, texto: 'Atender a ligação da Claire', npc: 'claire-roux', para: 'treffen', desafio: fr('ouvir', 'achar alguém pela descrição do lugar') }, 'Atender a Claire, com legenda'),
            { id: 'schild', acao: 'examinar', texto: 'Erguer um cartaz escrito à mão: "CLAIRE ROUX"', para: 'treffen' },
          ],
        },
        {
          id: 'treffen', regiao: R, linguas: ['fr'], lugar: 'Fischbrunnen, Münsterplatz', checkpoint: true, objetivo: 'Conhecer a Claire.',
          ajuda: H('Ela trouxe uma caixa antiga.', 'Ela está na sua frente, sorrindo.', 'Cumprimente e diga quem você é.', '"de la part de" = da parte de; "les lettres" = as cartas.', 'Escolha a frase com a frase-modelo.'),
          saidas: [
            ...comAjuda({ id: 'famc-bonjour', acao: 'perguntar' as const, texto: 'Apresentar-se à Claire', npc: 'claire-roux', para: 'fim', op: 'famc-foto', dar: { 'famc-foto-1953': 1 }, lembra: lembra('claire-roux', 'famc-treffen'), desafio: fr('falar', 'apresentar-se e dizer o que trouxe') }, 'Apresentar-se, com frase-modelo'),
            { id: 'fotos-zeigen', acao: 'entregar', texto: 'Só abrir a caixa e mostrar as cartas, sorrindo', npc: 'claire-roux', para: 'fim', op: 'famc-foto', dar: { 'famc-foto-1953': 1 }, lembra: lembra('claire-roux', 'famc-treffen') },
            { id: 'zettel-claire', acao: 'entregar', texto: 'Ela teve que ir; deixou um envelope com a sua foto na banca de flores', para: 'fim', op: 'famc-foto', dar: { 'famc-foto-1953': 1 } },
          ],
        },
        { id: 'fim', regiao: R, lugar: 'Münsterplatz', objetivo: 'A Claire trouxe uma cópia de uma foto: Helena e Liesel no Martinstor, 1953. Sua mãe pediu para ver tudo por vídeo.', saidas: [] },
      ],
    },
    {
      id: 'famc-kueche', version: 1, titulo: 'Duas famílias na cozinha', casa: R, inicio: 'kueche', fins: ['fim'],
      nos: [
        {
          id: 'kueche', regiao: R, linguas: ['fr'], lugar: 'cozinha da Frau Keller', objetivo: 'A Claire conta uma história da avó. Sua mãe, no vídeo, quer saber o que ela disse.',
          ajuda: H('É sobre o que Helena e Liesel faziam juntas.', 'A Claire fala, sua mãe espera na tela.', 'Ouça o que elas faziam e quem fez o quê.', '"cousaient ensemble" = costuravam juntas; "robe de mariée" = vestido de noiva.', 'Ouça com legenda, ou ligue o tradutor do celular.'),
          saidas: [
            ...comAjuda({ id: 'famc-claire-erzaehlt', acao: 'ouvir' as const, texto: 'Ouvir a Claire e contar à sua mãe', npc: 'claire-roux', para: 'keller', desafio: fr('ouvir', 'entender uma história para recontar') }, 'Ouvir a Claire, com legenda'),
            { id: 'tradutor-1', acao: 'examinar', texto: 'Ligar o tradutor do celular', para: 'keller', marca: ['famc-tradutor'] },
          ],
        },
        {
          id: 'keller', regiao: R, lugar: 'cozinha da Frau Keller', checkpoint: true, objetivo: 'A Frau Keller também lembra da brasileira.',
          ajuda: H('Ela era criança naquela época.', 'Ela fala olhando a foto de 1953.', 'Ouça o que a Helena fazia com as crianças.', '"damals" = naquela época; "geschenkt" = deu de presente; "gesungen" = cantou.', 'Ouça com legenda, ou use o tradutor.'),
          saidas: [
            ...comAjuda({ id: 'famc-keller-erinnert', acao: 'ouvir' as const, texto: 'Ouvir a Frau Keller', npc: 'frau-keller', para: 'mae', lembra: lembra('frau-keller', 'famc-lied'), desafio: de('ouvir', 'entender uma lembrança de infância') }, 'Ouvir a Frau Keller, com legenda'),
            { id: 'tradutor-2', acao: 'examinar', texto: 'Usar o tradutor do celular', para: 'mae', marca: ['famc-tradutor'] },
          ],
        },
        {
          id: 'mae', regiao: R, linguas: ['fr'], lugar: 'cozinha da Frau Keller', checkpoint: true, objetivo: 'Sua mãe faz um pedido. Leve a pergunta à Claire, em francês.',
          ajuda: H('Sua mãe quer uma foto.', 'A Claire está do seu lado.', 'Pergunte se a Liesel guardou uma foto das duas.', '"ma mère" = minha mãe; "a gardé" = guardou.', 'Escolha a pergunta com "ma mère".'),
          saidas: [
            ...comAjuda({ id: 'famc-mae-pergunta', acao: 'perguntar' as const, texto: 'Traduzir o pedido da sua mãe', npc: 'claire-roux', para: 'fim', op: 'famc-album', dar: { 'famc-album': 1 }, lembra: lembra('claire-roux', 'famc-album'), desafio: fr('falar', 'interpretar um pedido para outra pessoa') }, 'Traduzir, com frase-modelo'),
            { id: 'tradutor-3', acao: 'examinar', texto: 'Falar no tradutor do celular e mostrar a tela', para: 'fim', op: 'famc-album', dar: { 'famc-album': 1 }, lembra: lembra('claire-roux', 'famc-tradutor') },
          ],
        },
        { id: 'fim', regiao: R, lugar: 'cozinha da Frau Keller', objetivo: 'A Claire vai mandar a foto do casamento para o Brasil. Vocês montaram um álbum das duas famílias.', saidas: [] },
      ],
    },
  ]
}

export const cartasQuest = (id: string) => cartasQuests().find(q => q.id === id)

const V = (x: PilotLine['nivel']['A0']) => x

export const CARTAS_LINES: PilotLine[] = [
  {
    id: 'famc-brief1', lingua: 'de', modalidade: 'ler', cena: 'carta à mão, tinta azul desbotada, papel fino de correio aéreo',
    nivel: {
      A0: V({ fala: 'Liebe Helena! Wir wohnen jetzt in der Gerberau 7. Meine Tochter Marianne ist ein Jahr alt. Deine Liesel', glosa: 'Querida Helena! Agora a gente mora na Gerberau 7. Minha filha Marianne tem um ano. Sua Liesel', ensina: ['de.A1.datas', 'de.A1.historia'], pergunta: 'O que a carta conta?',
        opcoes: ['A Liesel mora na Gerberau 7 e tem uma filha de um ano, Marianne', 'A Liesel mora na Gerberau 7 e tem uma irmã de um ano, Marianne', 'A Liesel mora na Gerberau 7 e a filha, Marianne, tem sete anos'], certa: 0,
        porque: ['Isso: "Wir wohnen jetzt in der Gerberau 7" e "Meine Tochter Marianne ist ein Jahr alt".', '"Tochter" = filha; irmã seria "Schwester".', 'O 7 é o número da casa; a Marianne tem "ein Jahr" = um ano.'] }),
      B1: V({ fala: 'Freiburg, im Mai 1954. Liebe Helena, seit Deiner Abreise nach Brasilien ist es in der Gerberau so still. Mutter näht wieder Brautkleider, und meine Tochter Marianne läuft schon durch die Werkstatt. Schreib mir bald! Deine Liesel', glosa: 'Freiburg, maio de 1954. Querida Helena, desde que você partiu para o Brasil, a Gerberau ficou tão quieta. Minha mãe voltou a costurar vestidos de noiva, e minha filha Marianne já anda pela oficina. Escreva logo! Sua Liesel', ensina: ['de.A1.datas', 'de.A1.historia'], pergunta: 'Onde estava a Helena, e o que a família da Liesel fazia?',
        opcoes: ['A Helena tinha partido para o Brasil; a mãe da Liesel costurava vestidos de noiva', 'A Helena tinha chegado do Brasil; a mãe da Liesel costurava vestidos de noiva', 'A Helena tinha partido para o Brasil; a mãe da Liesel vendia vestidos de noiva prontos'], certa: 0,
        porque: ['Isso: "seit Deiner Abreise nach Brasilien" e "Mutter näht wieder Brautkleider".', '"Abreise nach Brasilien" = partida para o Brasil, não chegada.', '"näht" = costura: ela fazia os vestidos, não revendia.'] }),
    },
  },
  {
    id: 'famc-keller', npc: 'frau-keller', lingua: 'de', modalidade: 'ouvir', cena: 'surpresa, segurando a foto antiga perto dos óculos',
    nivel: {
      A0: V({ fala: 'Baumann? Ja! Die Schneiderei hier in der Gerberau. Liesel hat einen Franzosen geheiratet und ist nach Straßburg gezogen.', glosa: 'Baumann? Sim! A alfaiataria aqui na Gerberau. A Liesel casou com um francês e se mudou para Estrasburgo.', ensina: ['de.A1.mudanca'], pergunta: 'O que aconteceu com a Liesel?',
        opcoes: ['Casou com um francês e se mudou para Estrasburgo', 'Casou com um francês e se mudou para Paris', 'Casou em Estrasburgo e voltou para a Gerberau'], certa: 0,
        porque: ['Isso: "einen Franzosen geheiratet" e "ist nach Straßburg gezogen".', 'Ela diz "nach Straßburg" = para Estrasburgo.', '"ist nach Straßburg gezogen" = mudou-se para lá; ela não voltou.'] }),
      B1: V({ fala: 'Die Baumanns? Natürlich! Die alte Frau Baumann hat damals mein Konfirmationskleid genäht. Die Tochter, Liesel, hat in den Fünfzigern einen Franzosen geheiratet und ist nach Straßburg gezogen. Ihre Enkelin hat, glaube ich, noch Kontakt zum Pfarrer hier.', glosa: 'Os Baumann? Claro! A velha Frau Baumann costurou meu vestido de crisma naquela época. A filha, Liesel, casou com um francês nos anos 50 e se mudou para Estrasburgo. A neta dela, acho, ainda tem contato com o padre daqui.', ensina: ['de.A1.mudanca'], pergunta: 'O que ela lembra, e quem ainda pode ter contato?',
        opcoes: ['A mãe da Liesel costurou um vestido dela; a neta da Liesel ainda fala com o padre daqui', 'A Liesel costurou um vestido dela; a neta da Liesel ainda fala com o padre daqui', 'A mãe da Liesel costurou um vestido dela; a filha da Frau Keller ainda fala com o padre daqui'], certa: 0,
        porque: ['Isso: "Die alte Frau Baumann hat … genäht" e "Ihre Enkelin hat … Kontakt zum Pfarrer".', 'Quem costurou foi a velha Frau Baumann, a mãe; a Liesel era a filha ("Die Tochter").', '"Ihre Enkelin" = a neta dela, da Liesel.'] }),
    },
  },
  {
    id: 'famc-adressbuch', npc: 'dr-lenz', lingua: 'de', modalidade: 'ler', cena: 'livro grosso de capa de pano, letra miúda, o Dr. Lenz segurando a lupa',
    nivel: {
      A0: V({ fala: 'Adressbuch 1958: Baumann, Elisabeth (Liesel), Gerberau 7 – verzogen nach Straßburg.', glosa: 'Catálogo de endereços de 1958: Baumann, Elisabeth (Liesel), Gerberau 7 – mudou-se para Estrasburgo.', ensina: ['de.A1.mudanca'], pergunta: 'O que diz o registro?',
        opcoes: ['A Liesel saiu da Gerberau 7 e foi para Estrasburgo', 'A Liesel chegou de Estrasburgo à Gerberau 7', 'A Liesel morava em Estrasburgo e tinha uma loja na Gerberau 7'], certa: 0,
        porque: ['Isso: "verzogen nach Straßburg" = mudou-se para Estrasburgo.', '"nach" = para; vinda de lá seria "aus Straßburg".', 'O endereço dela era a Gerberau 7; Estrasburgo é para onde foi.'] }),
      B1: V({ fala: 'Adressbuch der Stadt Freiburg, Ausgabe 1958: Baumann, Anna, Schneidermeisterin, Gerberau 7. – Baumann, Elisabeth, Näherin, ebenda; verzogen nach Straßburg (Elsass), verheiratet mit Roux, Pierre.', glosa: 'Catálogo de endereços de Freiburg, edição de 1958: Baumann, Anna, mestre costureira, Gerberau 7. – Baumann, Elisabeth, costureira, no mesmo endereço; mudou-se para Estrasburgo (Alsácia), casada com Roux, Pierre.', ensina: ['de.A1.mudanca'], pergunta: 'Quem era quem, e com quem a Liesel casou?',
        opcoes: ['Anna era a mestre costureira; Liesel, costureira, casou com Pierre Roux e foi para Estrasburgo', 'Anna era a mestre costureira; Liesel, costureira, casou com Pierre Roux e ficou na Gerberau', 'Liesel era a mestre costureira; Anna casou com Pierre Roux e foi para Estrasburgo'], certa: 0,
        porque: ['Isso: Anna é "Schneidermeisterin"; Elisabeth (Liesel) "verzogen nach Straßburg, verheiratet mit Roux, Pierre".', '"verzogen" = mudou-se: ela não ficou.', 'A mestre era Anna; quem casou e mudou foi Elisabeth, a Liesel.'] }),
    },
  },
  {
    id: 'famc-lettre', lingua: 'fr', modalidade: 'falar', cena: 'você na mesa, caneta na mão, o dicionário aberto',
    nivel: {
      A0: V({ fala: 'Une lettre pour la famille Roux, à Strasbourg.', glosa: 'Uma carta para a família Roux, em Estrasburgo.', ensina: ['fr.A0.origem', 'fr.A1.familia'], pergunta: 'Comece a carta: diga de onde escreve e quem procura.',
        opcoes: ['Bonjour ! Je viens de Freiburg. Je cherche la famille de Liesel Baumann.', 'Bonjour ! Je viens à Freiburg. Je cherche la famille de Liesel Baumann.', 'Merci ! Je viens de Freiburg. Je cherche la famille de Liesel Baumann.'], certa: 0,
        porque: ['Isso: cumprimento, "Je viens de Freiburg" (venho de Freiburg) e "Je cherche" (procuro).', '"Je viens à Freiburg" = estou indo a Freiburg; você escreve de lá: "de".', 'Carta começa com cumprimento ("Bonjour"), não com agradecimento ("Merci").'],
        opcoesGlosa: ['Olá! Eu venho de Freiburg. Procuro a família de Liesel Baumann.', 'Olá! Estou indo a Freiburg. Procuro a família de Liesel Baumann.', 'Obrigado! Eu venho de Freiburg. Procuro a família de Liesel Baumann.'] }),
      B1: V({ fala: 'Une lettre pour la famille Roux, à Strasbourg. Le curé de Freiburg promet de la faire suivre.', glosa: 'Uma carta para a família Roux, em Estrasburgo. O padre de Freiburg promete encaminhá-la.', ensina: ['fr.A2.bilhete', 'fr.A1.familia'], pergunta: 'Apresente-se, explique a ligação e peça uma resposta, com educação.',
        opcoes: ['Je vous écris de Freiburg : mon arrière-grand-mère Helena était l’amie de Liesel, et ma mère a gardé les lettres. Pourriez-vous me répondre, si possible ?', 'Je vous écris de Freiburg : mon arrière-grand-mère Helena était l’amie de Liesel, et ma mère a gardé les lettres. Pourriez-vous me répondre, si possible ? Bises !', 'Je vous écris de Freiburg : mon arrière-grand-mère Helena était l’amie de Liesel, et ma mère a gardé les lettres. Répondez-moi tout de suite.'], certa: 0,
        porque: ['Isso: diz quem é, a ligação ("était l’amie de Liesel") e pede com "Pourriez-vous … si possible ?".', '"Bises" (beijos) é para quem você já conhece: para desconhecidos, fica íntimo demais.', '"Répondez-moi tout de suite" = me respondam já: soa como ordem.'],
        opcoesGlosa: ['Escrevo de Freiburg: minha bisavó Helena era amiga da Liesel, e minha mãe guardou as cartas. Poderiam me responder, se possível?', 'Escrevo de Freiburg: minha bisavó Helena era amiga da Liesel, e minha mãe guardou as cartas. Poderiam me responder, se possível? Beijos!', 'Escrevo de Freiburg: minha bisavó Helena era amiga da Liesel, e minha mãe guardou as cartas. Respondam-me já.'] }),
    },
  },
  {
    id: 'famc-reponse', lingua: 'fr', modalidade: 'ler', cena: 'carta em papel azul-claro, letra redonda e animada',
    nivel: {
      A0: V({ fala: 'Bonjour ! Je suis Claire, la petite-fille de Liesel. Ma grand-mère a gardé les lettres d’Helena ! Je viens à Freiburg samedi, au marché.', glosa: 'Olá! Sou a Claire, neta da Liesel. Minha avó guardou as cartas da Helena! Vou a Freiburg no sábado, à feira.', ensina: ['fr.A1.familia', 'fr.A0.lugares'], pergunta: 'Quem escreve, e o que ela propõe?',
        opcoes: ['A neta da Liesel; ela vem a Freiburg no sábado, à feira', 'A filha da Liesel; ela vem a Freiburg no sábado, à feira', 'A neta da Liesel; ela convida você a Estrasburgo no sábado'], certa: 0,
        porque: ['Isso: "la petite-fille de Liesel" e "Je viens à Freiburg samedi, au marché".', '"petite-fille" = neta; filha seria "fille".', '"Je viens à Freiburg" = eu vou a Freiburg: é ela quem vem.'] }),
      B1: V({ fala: 'Quelle surprise ! Je suis Claire Roux, la petite-fille de Liesel. Ma grand-mère nous a quittés en 2009, mais elle a gardé toutes les lettres d’Helena dans une boîte à chaussures. Je serai au marché de la place de la cathédrale samedi, jusqu’à midi. Je porterai un foulard rouge. Bises, Claire', glosa: 'Que surpresa! Sou a Claire Roux, neta da Liesel. Minha avó nos deixou em 2009, mas guardou todas as cartas da Helena numa caixa de sapatos. Vou estar na feira da praça da catedral no sábado, até o meio-dia. Vou usar um lenço vermelho. Beijos, Claire', ensina: ['fr.A1.familia', 'fr.B1.tempo', 'fr.A1.descricao'], pergunta: 'Onde e até quando encontrar a Claire, e como reconhecê-la?',
        opcoes: ['Na feira da praça da catedral, sábado até o meio-dia, de lenço vermelho', 'Na feira da praça da catedral, sábado a partir do meio-dia, de lenço vermelho', 'Na feira da praça da catedral, sábado até o meio-dia, de chapéu vermelho'], certa: 0,
        porque: ['Isso: "au marché de la place de la cathédrale samedi, jusqu’à midi" e "un foulard rouge".', '"jusqu’à midi" = até o meio-dia, não a partir dele.', '"foulard" = lenço; chapéu seria "chapeau".'] }),
    },
  },
  {
    id: 'famc-telefone', npc: 'claire-roux', lingua: 'fr', modalidade: 'ouvir', cena: 'animada, com barulho de feira atrás',
    nivel: {
      A0: V({ fala: 'Allô ? C’est Claire ! Je suis à côté de la fontaine. Je porte un foulard rouge.', glosa: 'Alô? É a Claire! Estou ao lado da fonte. Estou de lenço vermelho.', ensina: ['fr.A1.descricao'], pergunta: 'Onde ela está?',
        opcoes: ['Ao lado da fonte, de lenço vermelho', 'Atrás da fonte, de lenço vermelho', 'Ao lado da catedral, de lenço vermelho'], certa: 0,
        porque: ['Isso: "à côté de la fontaine" = ao lado da fonte.', '"à côté de" = ao lado de; atrás seria "derrière".', 'Ela diz "la fontaine" = a fonte, não a catedral.'] }),
      B1: V({ fala: 'Allô ? C’est Claire. Il y a un monde fou ! Je suis à côté de la fontaine, devant le stand de fleurs, et je porte un foulard rouge. Vous me voyez ?', glosa: 'Alô? É a Claire. Tem um mundo de gente! Estou ao lado da fonte, em frente à banca de flores, e estou de lenço vermelho. Está me vendo?', ensina: ['fr.A1.descricao'], pergunta: 'Onde exatamente ela está?',
        opcoes: ['Ao lado da fonte, em frente à banca de flores', 'Ao lado da fonte, atrás da banca de flores', 'Ao lado da banca de flores, em frente à catedral'], certa: 0,
        porque: ['Isso: "à côté de la fontaine, devant le stand de fleurs".', '"devant" = em frente; atrás seria "derrière".', 'Ela está ao lado da fonte ("la fontaine"); a catedral não aparece.'] }),
    },
  },
  {
    id: 'famc-bonjour', npc: 'claire-roux', lingua: 'fr', modalidade: 'falar', cena: 'emocionada, segurando uma caixa de sapatos velha',
    nivel: {
      A0: V({ fala: 'Claire sourit et ouvre une vieille boîte.', glosa: 'A Claire sorri e abre uma caixa velha.', ensina: ['fr.A0.saudar', 'fr.A1.familia'], pergunta: 'Cumprimente e diga o que você trouxe.',
        opcoes: ['Bonjour, Claire ! Voilà les lettres de Liesel.', 'Au revoir, Claire ! Voilà les lettres de Liesel.', 'Bonjour, Claire ! Voilà les lettres de Claire.'], certa: 0,
        porque: ['Isso: "Bonjour" e "Voilà les lettres de Liesel" = aqui estão as cartas da Liesel.', '"Au revoir" = tchau: vocês acabaram de se encontrar.', 'As cartas são da Liesel, a avó dela, não da Claire.'],
        opcoesGlosa: ['Olá, Claire! Aqui estão as cartas da Liesel.', 'Tchau, Claire! Aqui estão as cartas da Liesel.', 'Olá, Claire! Aqui estão as cartas da Claire.'] }),
      B1: V({ fala: 'Claire vous serre la main, émue : « Alors c’est vous ! Ma grand-mère parlait tellement d’Helena… »', glosa: 'A Claire aperta sua mão, emocionada: "Então é você! Minha avó falava tanto da Helena…"', ensina: ['fr.A0.origem', 'fr.A1.familia'], pergunta: 'Apresente-se e conte o que você trouxe.',
        opcoes: ['Oui, c’est moi ! Je viens de la part de ma mère, au Brésil. J’ai apporté les lettres de Liesel.', 'Oui, c’est moi ! Je viens de la part de ma mère, au Brésil. J’ai oublié les lettres de Liesel.', 'Oui, c’est moi ! Je viens pour la carte de ma mère, au Brésil. J’ai apporté les lettres de Liesel.'], certa: 0,
        porque: ['Isso: "de la part de ma mère" = da parte da minha mãe, e "J’ai apporté" = eu trouxe.', '"J’ai oublié" = esqueci: você trouxe as cartas.', '"pour la carte" = por causa do mapa: frase de outra história; aqui é "de la part de".'],
        opcoesGlosa: ['Sim, sou eu! Venho da parte da minha mãe, no Brasil. Trouxe as cartas da Liesel.', 'Sim, sou eu! Venho da parte da minha mãe, no Brasil. Esqueci as cartas da Liesel.', 'Sim, sou eu! Venho por causa do mapa da minha mãe, no Brasil. Trouxe as cartas da Liesel.'] }),
    },
  },
  {
    id: 'famc-claire-erzaehlt', npc: 'claire-roux', lingua: 'fr', modalidade: 'ouvir', cena: 'contando devagar, com carinho, mexendo o café',
    nivel: {
      A0: V({ fala: 'Liesel et Helena cousaient ensemble le soir. Helena a fait sa robe de mariée ici, à Freiburg !', glosa: 'Liesel e Helena costuravam juntas à noite. A Helena fez o vestido de noiva dela aqui, em Freiburg!', ensina: ['fr.A1.familia'], pergunta: 'O que você conta à sua mãe?',
        opcoes: ['Que as duas costuravam juntas à noite, e a Helena fez o próprio vestido de noiva em Freiburg', 'Que as duas cozinhavam juntas à noite, e a Helena fez o próprio vestido de noiva em Freiburg', 'Que as duas costuravam juntas à noite, e a Liesel fez o vestido de noiva da Helena no Brasil'], certa: 0,
        porque: ['Isso: "cousaient ensemble le soir" e "Helena a fait sa robe de mariée ici".', '"cousaient" = costuravam; cozinhar seria "cuisinaient".', 'Quem fez foi a Helena, e "ici, à Freiburg" = aqui, em Freiburg.'] }),
      B1: V({ fala: 'Ma grand-mère racontait que le soir, après la boutique, elles cousaient ensemble dans l’atelier de la Gerberau. Helena a cousu sa propre robe de mariée là-bas, avec un tissu que Liesel lui avait offert.', glosa: 'Minha avó contava que à noite, depois da loja, elas costuravam juntas no ateliê da Gerberau. A Helena costurou o próprio vestido de noiva lá, com um tecido que a Liesel tinha dado de presente.', ensina: ['fr.A1.familia'], pergunta: 'O que você conta à sua mãe?',
        opcoes: ['A Helena costurou o próprio vestido de noiva no ateliê, com um tecido que a Liesel deu', 'A Helena costurou o próprio vestido de noiva no ateliê, com um tecido que ela comprou na loja', 'A Liesel costurou o vestido de noiva da Helena no ateliê, com um tecido que a Helena deu'], certa: 0,
        porque: ['Isso: "Helena a cousu sa propre robe" e "un tissu que Liesel lui avait offert".', '"offert" = deu de presente; ela não comprou.', '"sa propre robe" = o próprio vestido: quem costurou foi a Helena.'] }),
    },
  },
  {
    id: 'famc-keller-erinnert', npc: 'frau-keller', lingua: 'de', modalidade: 'ouvir', cena: 'nostálgica, rindo de si mesma, olhando a foto de 1953',
    nivel: {
      A0: V({ fala: 'Ich war damals ein Kind. Die Brasilianerin bei den Baumanns! Sie hat uns Bonbons geschenkt und gesungen.', glosa: 'Eu era criança naquela época. A brasileira dos Baumann! Ela dava balas para a gente e cantava.', ensina: ['de.A1.mudanca'], pergunta: 'O que a Frau Keller lembra?',
        opcoes: ['Era criança; a brasileira dava balas e cantava', 'Era criança; a brasileira dava vestidos e cantava', 'Era adulta; a brasileira dava balas e cantava'], certa: 0,
        porque: ['Isso: "Ich war damals ein Kind" e "Bonbons geschenkt und gesungen".', '"Bonbons" = balas, não vestidos.', '"ein Kind" = uma criança.'] }),
      B1: V({ fala: 'Wissen Sie, ich war damals vielleicht sechs. Die junge Brasilianerin bei den Baumanns hat uns Kindern immer Bonbons geschenkt und dabei auf Portugiesisch gesungen. Das Lied habe ich nie vergessen.', glosa: 'Sabe, eu tinha uns seis anos naquela época. A jovem brasileira dos Baumann sempre dava balas para nós, crianças, e cantava em português. Nunca esqueci a música.', ensina: ['de.A1.mudanca'], pergunta: 'O que ela lembra da Helena?',
        opcoes: ['Dava balas às crianças e cantava em português; ela nunca esqueceu a música', 'Dava balas às crianças e ensinava português; ela nunca esqueceu as aulas', 'Vendia balas às crianças e cantava em português; ela nunca esqueceu a música'], certa: 0,
        porque: ['Isso: "Bonbons geschenkt", "auf Portugiesisch gesungen" e "Das Lied habe ich nie vergessen".', '"gesungen" = cantou; ela não dava aula.', '"geschenkt" = deu de presente, não vendeu.'] }),
    },
  },
  {
    id: 'famc-mae-pergunta', npc: 'claire-roux', lingua: 'fr', modalidade: 'falar', cena: 'na tela, sua mãe fala rápido em português; a Claire espera, curiosa',
    nivel: {
      A0: V({ fala: 'Votre mère parle en portugais. Claire attend.', glosa: 'Sua mãe fala em português. A Claire espera.', ensina: ['fr.A1.familia'], pergunta: 'Sua mãe quer saber se a Liesel guardou uma foto das duas. Pergunte à Claire.',
        opcoes: ['Claire, ma mère demande : Liesel a gardé une photo d’elles deux ?', 'Claire, ma mère demande : Liesel a perdu une photo d’elles deux ?', 'Claire, ma grand-mère demande : Liesel a gardé une photo d’elles deux ?'], certa: 0,
        porque: ['Isso: "ma mère demande" e "a gardé" = guardou.', '"a perdu" = perdeu: sua mãe quer saber se guardou.', '"ma grand-mère" = minha avó; quem pergunta é a sua mãe, "ma mère".'],
        opcoesGlosa: ['Claire, minha mãe pergunta: a Liesel guardou uma foto das duas?', 'Claire, minha mãe pergunta: a Liesel perdeu uma foto das duas?', 'Claire, minha avó pergunta: a Liesel guardou uma foto das duas?'] }),
      B1: V({ fala: 'Sur l’écran, votre mère parle vite, en portugais. Claire attend, curieuse, sa tasse à la main.', glosa: 'Na tela, sua mãe fala rápido, em português. A Claire espera, curiosa, com a xícara na mão.', ensina: ['fr.A1.familia'], pergunta: 'Sua mãe pede: "pergunta se a Liesel guardou alguma foto das duas, e se a Claire mandaria uma cópia". Traduza.',
        opcoes: ['Ma mère voudrait savoir si Liesel a gardé une photo d’elles deux, et si vous pourriez lui en envoyer une copie.', 'Ma mère voudrait savoir si Liesel a gardé une photo d’elles deux, et si vous pourriez lui en vendre une copie.', 'Ma mère voudrait savoir si Helena a gardé une photo d’elles deux, et si vous pourriez lui en envoyer une copie.'], certa: 0,
        porque: ['Isso: o pedido inteiro, com "voudrait savoir si" e "envoyer une copie".', '"vendre" = vender: sua mãe pediu que ela mandasse.', 'A pergunta é sobre a Liesel, que ficou com a foto; a Helena mandou as cartas.'],
        opcoesGlosa: ['Minha mãe queria saber se a Liesel guardou uma foto das duas, e se você poderia mandar uma cópia para ela.', 'Minha mãe queria saber se a Liesel guardou uma foto das duas, e se você poderia vender uma cópia para ela.', 'Minha mãe queria saber se a Helena guardou uma foto das duas, e se você poderia mandar uma cópia para ela.'] }),
    },
  },
]

export const cartasLineFor = (edgeId: string): PilotLine | undefined => CARTAS_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))

const FIM: Record<string, string> = {
  briefe: 'Sua mãe ficou esperando a resposta de Estrasburgo. A Frau Keller e o Dr. Lenz também vão querer saber.',
  claire: 'A foto de 1953 fica na sua Casa. A Frau Keller vai querer conhecer a Claire.',
  kueche: 'O álbum das duas famílias fica na sua Casa. A Claire e a Frau Keller vão lembrar desta tarde.',
}

export const CARTAS_PACK: StoryPack = {
  id: 'familia-cartas', items: CARTAS_ITEMS, npcs: CARTAS_NPCS, bonds: [CARTAS_BOND],
  saudacoes: { [CARTAS_BOND.id]: CARTAS_GREETINGS }, fatos: CARTAS_FATOS, memoria: CARTAS_MEMORIA,
  story: id => {
    const ch = CARTAS_BOND.capitulos.find(c => c.quest === id)
    const def = ch && cartasQuest(ch.quest)
    return ch && def ? { id, def, lineFor: cartasLineFor, fim: FIM[ch.id], vinculo: { bond: CARTAS_BOND, capitulo: ch.id } } : null
  },
}
