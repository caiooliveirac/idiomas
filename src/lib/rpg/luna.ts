// Primeiro vínculo do jogo (RPG-23): a vizinha Frau Keller e a cachorra Luna, em Freiburg.
// Três capítulos em dias jogados diferentes, cada um uma QuestDef validada (validate.ts):
//   1. Gassi gehen: passear com a Luna e dar comandos curtos (A0/A1, efeito imediato);
//   2. A pata da Luna: ela se machuca no passeio; a veterinária é sempre imediata e sem enigma (backlog),
//      e a missão opcional é entender os cuidados e conseguir um cobertor macio (pedir, comprar ou levar o seu);
//   3. Schlossberg: a Frau Keller conta como a Luna entrou na vida dela; depois disso a Luna pode
//      acompanhar o jogador no mundo, se ele quiser.
// Nenhum cuidado é tratamento real: são orientações genéricas e fictícias de descanso (regra do backlog).
// As falas seguem docs/rpg-arquiteto-falas.md (mesmo formato das falas da missão-piloto, A0 e B1).
import type { ItemDef } from './items'
import type { QuestDef } from './quest'
import type { BondDef, Greeting } from './bonds'
import type { PilotLine } from './pilotLines'

export const LUNA_NPCS: Record<string, { nome: string; papel: string; lingua: string }> = {
  'frau-keller': { nome: 'Frau Keller', papel: 'sua vizinha, dona da Luna', lingua: 'de' },
  'dr-aydin': { nome: 'Dr. Aydin', papel: 'veterinária do bairro', lingua: 'de' },
}

export const LUNA_ITEMS: ItemDef[] = [
  { id: 'leine-luna', kind: 'objeto', nome: 'die Leine', glosa: 'a guia da Luna (emprestada)', origem: 'frau-keller', usos: ['luna-gassi'], raridade: 'comum', protegido: true, unico: true },
  { id: 'decke', kind: 'objeto', nome: 'die Decke', glosa: 'um cobertor macio para a Luna', origem: 'mercado', usos: ['luna-pfote'], raridade: 'comum', protegido: true, unico: true },
  { id: 'foto-stadtgarten', kind: 'lembranca', nome: 'Foto: Luna im Stadtgarten', glosa: 'foto: a Luna no Stadtgarten, depois dos patos', origem: 'frau-keller', usos: [], raridade: 'comum', unico: true },
  { id: 'foto-schlossberg', kind: 'lembranca', nome: 'Foto: wir drei am Schlossberg', glosa: 'foto: vocês três no Schlossberg, com a catedral ao fundo', origem: 'frau-keller', usos: [], raridade: 'incomum', unico: true },
]

export const LUNA_BOND: BondDef = {
  id: 'luna',
  npc: 'frau-keller',
  nome: 'Frau Keller e Luna',
  tipo: 'animal',
  responsavel: 'frau-keller',
  lingua: 'de',
  gosta: ['passear no Stadtgarten', 'olhar os patos', 'cobertores macios'],
  limites: ['não come doce', 'tem medo do bonde', 'a Frau Keller decide sobre a Luna; o jogador ajuda'],
  conhecidos: ['mia-hoffmann'],
  companhia: 'a Luna',
  capitulos: [
    { id: 'gassi', quest: 'luna-gassi', titulo: 'Passear com a Luna', convite: 'A Frau Keller está com o joelho ruim e pergunta se você leva a Luna para passear.', iniciativa: 'npc' },
    { id: 'pfote', quest: 'luna-pfote', titulo: 'A pata da Luna', convite: 'A Frau Keller vem correndo: a Luna se machucou e ela pede ajuda.', requer: ['gassi'], depoisDe: 1, iniciativa: 'npc' },
    { id: 'schlossberg', quest: 'luna-schlossberg', titulo: 'Subir o Schlossberg', convite: 'A Luna já está boa. A Frau Keller quer mostrar o caminho preferido dela no Schlossberg.', requer: ['pfote'], depoisDe: 2, iniciativa: 'npc', companheiro: true },
  ],
}

// A Frau Keller recebe o jogador pelo que lembra (bonds.saudacao). Reencontro sem culpa.
export const LUNA_GREETINGS: Record<Greeting, { de: string; pt: string }> = {
  primeira: { de: 'Hallo! Ich bin Frau Keller, Ihre Nachbarin. Und das hier ist Luna.', pt: 'Olá! Eu sou a Frau Keller, sua vizinha. E esta aqui é a Luna.' },
  reencontro: { de: 'Ach, schön, Sie wiederzusehen! Luna hat Sie sofort erkannt.', pt: 'Ah, que bom te ver de novo! A Luna te reconheceu na hora.' },
  'depois-recusa': { de: 'Kein Problem! Ein andermal vielleicht.', pt: 'Sem problema! Quem sabe outra hora.' },
  'depois-capitulo': { de: 'Danke noch mal für heute! Luna schläft schon.', pt: 'Obrigada de novo por hoje! A Luna já está dormindo.' },
  rotina: { de: 'Hallo! Luna freut sich, Sie zu sehen.', pt: 'Olá! A Luna fica feliz em te ver.' },
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]
const desafio = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'de', modalidade, alvo })

// A mesma passagem, com ajuda: avança igual, mas a evidência sai como assistida.
function comAjuda<T extends { id: string; texto: string }>(e: T, texto: string): [T, T & { assistida: true }] {
  return [e, { ...e, id: `${e.id}-ajuda`, texto, assistida: true }]
}

export function lunaQuests(): QuestDef[] {
  return [
    {
      id: 'luna-gassi', version: 1, titulo: 'Passear com a Luna', casa: 'de-altstadt', inicio: 'tuer', fins: ['fim'],
      nos: [
        {
          id: 'tuer', regiao: 'de-altstadt', lugar: 'porta da Frau Keller', objetivo: 'Falar com a Frau Keller e pegar a guia da Luna.',
          ajuda: H('A vizinha quer ajuda com a cachorra.', 'Ela está na porta; se não estiver, há um bilhete na porta.', 'Preste atenção em "Luna", "Park" e "bitte".', '"Gehen Sie mit Luna in den Park?" = você vai com a Luna ao parque?', 'Escolha a opção com ajuda: ela pede um passeio no parque.'),
          saidas: [
            ...comAjuda({ id: 'keller-bitte', acao: 'ouvir' as const, texto: 'Ouvir a Frau Keller', npc: 'frau-keller', para: 'strasse', op: 'leine', dar: { 'leine-luna': 1 }, desafio: desafio('ouvir', 'entender o pedido de passeio') }, 'Ouvir a Frau Keller, com legenda'),
            ...comAjuda({ id: 'keller-zettel', acao: 'ler' as const, texto: 'Ler o bilhete na porta', para: 'strasse', op: 'leine', dar: { 'leine-luna': 1 }, desafio: desafio('ler', 'achar no bilhete onde está a guia') }, 'Ler o bilhete com glosas'),
          ],
        },
        {
          id: 'strasse', regiao: 'de-altstadt', lugar: 'rua do bonde', checkpoint: true, objetivo: 'Atravessar a rua com a Luna em segurança.',
          ajuda: H('A Luna precisa esperar antes de atravessar.', 'Você está na calçada, perto dos trilhos do bonde.', 'O comando para sentar é curto, uma palavra.', '"Sitz!" = senta; "Platz!" = deita; "Komm!" = vem.', 'Diga "Luna, sitz!".'),
          saidas: comAjuda({ id: 'sitz', acao: 'perguntar' as const, texto: 'Mandar a Luna sentar e esperar', para: 'teich', desafio: desafio('falar', 'dar o comando de sentar e esperar') }, 'Mandar a Luna sentar, com frase-modelo'),
        },
        {
          id: 'teich', regiao: 'de-altstadt', lugar: 'lago do Stadtgarten', objetivo: 'Chamar a Luna de volta: ela correu atrás dos patos.',
          ajuda: H('A Luna se distraiu com os patos.', 'Ela está na beira do lago, a poucos metros.', 'O comando para chamar de volta também é uma palavra.', '"Komm!" = vem; "Bleib!" = fica.', 'Diga "Luna, komm!".'),
          saidas: comAjuda({ id: 'komm', acao: 'perguntar' as const, texto: 'Chamar a Luna', para: 'zurueck', desafio: desafio('falar', 'chamar o cachorro de volta') }, 'Chamar a Luna, com frase-modelo'),
        },
        {
          id: 'zurueck', regiao: 'de-altstadt', lugar: 'porta da Frau Keller', checkpoint: true, objetivo: 'Devolver a Luna e a guia.',
          ajuda: H('O passeio acabou.', 'A porta da Frau Keller fica no fim da rua.', 'Ela vai agradecer e perguntar uma coisa.', '"Kommen Sie morgen wieder mit?" = você vem junto de novo amanhã?', 'Ouça com legenda, ou pendure a guia na porta.'),
          saidas: [
            ...comAjuda({ id: 'keller-dank', acao: 'entregar' as const, texto: 'Devolver a Luna à Frau Keller', npc: 'frau-keller', para: 'fim', op: 'gassi-fim', tomar: { 'leine-luna': 1 }, dar: { 'foto-stadtgarten': 1 }, desafio: desafio('ouvir', 'entender o agradecimento e o convite') }, 'Devolver a Luna, com legenda'),
            { id: 'leine-haken', acao: 'entregar', texto: 'Pendurar a guia na porta e deixar a Luna no quintal', para: 'fim', op: 'gassi-fim', tomar: { 'leine-luna': 1 }, dar: { 'foto-stadtgarten': 1 } },
          ],
        },
        { id: 'fim', regiao: 'de-altstadt', lugar: 'porta da Frau Keller', objetivo: 'A Luna dormiu feliz. A Frau Keller mandou uma foto do passeio.', saidas: [] },
      ],
    },
    {
      id: 'luna-pfote', version: 1, titulo: 'A pata da Luna', casa: 'de-altstadt', inicio: 'ruf', fins: ['fim'],
      nos: [
        {
          id: 'ruf', regiao: 'de-altstadt', lugar: 'beira do rio Dreisam', objetivo: 'Levar a Luna à veterinária.',
          ajuda: H('A Luna se machucou: o atendimento vem primeiro.', 'A clínica da Dr. Aydin fica na esquina.', 'Você pode ir direto, sem entender tudo.', '"verletzt" = machucada; "Pfote" = pata; "sofort" = já.', 'Toque em levar a Luna à clínica agora.'),
          saidas: [
            // atendimento sempre imediato e sem enigma: ir à clínica não depende de entender a fala
            { id: 'direto-praxis', acao: 'examinar', texto: 'Levar a Luna à clínica agora', para: 'praxis' },
            ...comAjuda({ id: 'keller-sorge', acao: 'ouvir' as const, texto: 'Ouvir o que a Frau Keller conta, a caminho da clínica', npc: 'frau-keller', para: 'praxis', marca: ['sabe-o-que-houve'], desafio: desafio('ouvir', 'entender o que aconteceu e aonde ir') }, 'Ouvir a Frau Keller, com legenda'),
          ],
        },
        {
          id: 'praxis', regiao: 'de-altstadt', lugar: 'clínica veterinária Dr. Aydin', checkpoint: true, objetivo: 'A Luna já foi atendida. Entender os cuidados para os próximos dias.',
          ajuda: H('A Luna está bem; a veterinária vai explicar os cuidados.', 'A Dr. Aydin está no consultório; o folheto fica no balcão.', 'São três cuidados e uma data.', '"Ruhe" = descanso; "nicht nass" = não molhar; "in drei Tagen" = daqui a três dias.', 'Ouça com legenda ou pegue o folheto no balcão.'),
          saidas: [
            ...comAjuda({ id: 'tieraerztin', acao: 'ouvir' as const, texto: 'Ouvir a Dr. Aydin', npc: 'dr-aydin', para: 'pflege', marca: ['cuidados'], desafio: desafio('ouvir', 'entender os cuidados e a data de volta') }, 'Ouvir a Dr. Aydin, com legenda'),
            { id: 'merkblatt', acao: 'pegar', texto: 'Pegar o folheto de cuidados no balcão', para: 'pflege', marca: ['cuidados'] },
          ],
        },
        {
          id: 'pflege', regiao: 'de-altstadt', lugar: 'mercado da praça', checkpoint: true, objetivo: 'Conseguir um cobertor macio para a Luna descansar.',
          ajuda: H('A Luna precisa de um lugar macio para descansar.', 'Na feira, a Frau Yilmaz usa cobertores nas caixas; o Herr Meier vende alguns.', 'Pedir é de graça; comprar custa 5 €; você também tem um em casa.', '"Haben Sie vielleicht eine alte Decke?" = a senhora teria um cobertor velho?', 'Peça à Frau Yilmaz com a frase-modelo.'),
          saidas: [
            ...comAjuda({ id: 'decke-fragen', acao: 'perguntar' as const, texto: 'Pedir um cobertor velho à Frau Yilmaz', npc: 'frau-yilmaz', para: 'bringen', op: 'decke', dar: { decke: 1 }, desafio: desafio('falar', 'pedir com educação e dizer para quê') }, 'Pedir o cobertor, com frase-modelo'),
            ...comAjuda({ id: 'decke-kaufen', acao: 'comprar' as const, texto: 'Comprar um cobertor do Herr Meier (5 €)', npc: 'herr-meier', para: 'bringen', op: 'decke', tomar: { euro: 5 }, dar: { decke: 1 }, desafio: desafio('falar', 'escolher e pagar o preço certo') }, 'Comprar o cobertor, com frase-modelo (5 €)'),
            { id: 'decke-eigene', acao: 'pegar', texto: 'Levar um cobertor seu, de casa', para: 'bringen', op: 'decke', dar: { decke: 1 } },
          ],
        },
        {
          id: 'bringen', regiao: 'de-altstadt', lugar: 'casa da Frau Keller', objetivo: 'Levar o cobertor para a Luna.',
          ajuda: H('A Luna está em casa, descansando.', 'A casa da Frau Keller é a porta ao lado da sua.', 'Se ela não atender, dá para deixar na porta.', '"Für Luna" = para a Luna.', 'Entregue o cobertor.'),
          saidas: [
            { id: 'decke-bringen', acao: 'entregar', texto: 'Entregar o cobertor', npc: 'frau-keller', para: 'fim', op: 'decke-entregue', tomar: { decke: 1 } },
            { id: 'decke-tuer', acao: 'entregar', texto: 'Deixar o cobertor na porta, com um bilhete', para: 'fim', op: 'decke-entregue', tomar: { decke: 1 } },
          ],
        },
        { id: 'fim', regiao: 'de-altstadt', lugar: 'casa da Frau Keller', objetivo: 'A Luna dorme no cobertor novo. Em poucos dias ela vai estar pronta para passear de novo.', saidas: [] },
      ],
    },
    {
      id: 'luna-schlossberg', version: 1, titulo: 'Subir o Schlossberg', casa: 'de-altstadt', inicio: 'treffpunkt', fins: ['fim'],
      nos: [
        {
          id: 'treffpunkt', regiao: 'de-altstadt', lugar: 'começo da trilha do Schlossberg', objetivo: 'Subir o Schlossberg com a Frau Keller e a Luna.',
          ajuda: H('É um passeio sem pressa; ela quer conversar.', 'A trilha começa perto do Schwabentor.', 'Ela vai contar de onde a Luna veio.', '"aus dem Tierheim" = do abrigo de animais.', 'Ouça com legenda ou comece a subir.'),
          saidas: [
            ...comAjuda({ id: 'keller-tierheim', acao: 'ouvir' as const, texto: 'Ouvir a história da Luna', npc: 'frau-keller', para: 'weg', marca: ['historia-luna'], desafio: desafio('ouvir', 'entender uma história pessoal') }, 'Ouvir a história, com legenda'),
            { id: 'losgehen', acao: 'examinar', texto: 'Começar a subir', para: 'weg' },
          ],
        },
        {
          id: 'weg', regiao: 'de-altstadt', lugar: 'trilha do Schlossberg', checkpoint: true, objetivo: 'Ler a placa antes de soltar a Luna.',
          ajuda: H('Há regras para cães na trilha.', 'A placa está na bifurcação.', 'Procure "Leine" e um horário.', '"an die Leine" = na guia; "erlaubt" = permitido.', 'Leia com glosas.'),
          saidas: comAjuda({ id: 'schild', acao: 'ler' as const, texto: 'Ler a placa', para: 'wiese', marca: ['regras-schlossberg'], desafio: desafio('ler', 'entender onde e quando o cão pode ficar solto') }, 'Ler a placa com glosas'),
        },
        {
          id: 'wiese', regiao: 'de-altstadt', lugar: 'mirante do Kanonenplatz', checkpoint: true, objetivo: 'Tirar uma foto de vocês três com a catedral ao fundo.',
          ajuda: H('A Luna precisa ficar parada para a foto.', 'Vocês estão no mirante.', 'Primeiro ela senta, depois fica.', '"Sitz!" = senta; "Bleib!" = fica; "brav!" = muito bem.', 'Diga "Luna, sitz! Bleib!".'),
          saidas: comAjuda({ id: 'bleib', acao: 'perguntar' as const, texto: 'Fazer a Luna posar', para: 'fim', op: 'foto-schlossberg', dar: { 'foto-schlossberg': 1 }, desafio: desafio('falar', 'encadear comandos e elogiar') }, 'Fazer a Luna posar, com frase-modelo'),
        },
        { id: 'fim', regiao: 'de-altstadt', lugar: 'mirante do Kanonenplatz', objetivo: 'A Frau Keller diz que a Luna pode passear com você quando quiser.', saidas: [] },
      ],
    },
  ]
}

export const lunaQuest = (id: string) => lunaQuests().find(q => q.id === id)

const V = (x: PilotLine['nivel']['A0']) => x

export const LUNA_LINES: PilotLine[] = [
  {
    id: 'keller-bitte', npc: 'frau-keller', lingua: 'de', modalidade: 'ouvir', cena: 'simpática, apoiada na porta, com o joelho dolorido',
    nivel: {
      A0: V({ fala: 'Hallo! Das ist Luna. Mein Knie tut heute weh. Gehen Sie mit Luna in den Park? Bitte!', glosa: 'Olá! Esta é a Luna. Meu joelho está doendo hoje. Você vai com a Luna ao parque? Por favor!', ensina: ['de.A0.saudar'], pergunta: 'O que a vizinha pede?',
        opcoes: ['Que você leve a Luna ao parque', 'Que você a leve ao médico por causa do joelho', 'Que você fique com a Luna em casa hoje'], certa: 0,
        porque: ['Isso: "Gehen Sie mit Luna in den Park?" = você vai com a Luna ao parque?', 'Ela fala do joelho ("Mein Knie tut weh"), mas pede o passeio da Luna, não um médico.', 'Ela fala de parque ("in den Park"), não de ficar em casa.'] }),
      B1: V({ fala: 'Ach, wie schön, dass Sie vorbeikommen! Mein Knie macht heute wieder Ärger, und Luna wartet schon seit dem Frühstück auf ihren Spaziergang. Hätten Sie Lust, mit ihr eine Runde durch den Stadtgarten zu drehen? Die Leine hängt an der Tür.', glosa: 'Ah, que bom que você passou! Meu joelho está incomodando de novo, e a Luna espera o passeio desde o café da manhã. Teria vontade de dar uma volta com ela pelo Stadtgarten? A guia está pendurada na porta.', ensina: ['de.A1.convite', 'de.A1.onde'], pergunta: 'O que ela propõe, e onde está a guia?',
        opcoes: ['Uma volta com a Luna no Stadtgarten; a guia está na porta', 'Uma volta com a Luna amanhã depois do café; a guia está na porta', 'Uma volta com a Luna no Stadtgarten; a guia está com ela'], certa: 0,
        porque: ['Isso: "eine Runde durch den Stadtgarten" e "Die Leine hängt an der Tür".', '"seit dem Frühstück" diz desde quando a Luna espera, não quando passear: o convite é para agora.', '"hängt an der Tür" = está pendurada na porta, não com ela.'] }),
    },
  },
  {
    id: 'keller-zettel', lingua: 'de', modalidade: 'ler', cena: 'bilhete escrito à mão, preso na porta',
    nivel: {
      A0: V({ fala: 'Hallo! Die Leine ist an der Tür. Luna will in den Park. Danke! – E. Keller', glosa: 'Olá! A guia está na porta. A Luna quer ir ao parque. Obrigada! – E. Keller', ensina: ['de.A1.onde', 'de.A0.saudar'], pergunta: 'Onde está a guia?',
        opcoes: ['Na porta', 'No parque', 'Com a Luna'], certa: 0,
        porque: ['Isso: "an der Tür" = na porta.', 'O parque é aonde a Luna quer ir ("will in den Park").', 'O bilhete diz onde está a guia: "an der Tür".'] }),
      B1: V({ fala: 'Bin gleich zurück, nur kurz beim Bäcker. Die Leine hängt an der Tür, Luna kennt den Weg zum Stadtgarten. Vielen Dank! – E. Keller', glosa: 'Volto já, só fui rapidinho à padaria. A guia está pendurada na porta, a Luna conhece o caminho até o Stadtgarten. Muito obrigada! – E. Keller', ensina: ['de.A2.recado', 'de.A1.onde'], pergunta: 'O que o bilhete diz?',
        opcoes: ['Ela foi à padaria e volta já; a guia está na porta', 'Ela foi à padaria e volta amanhã; a guia está na porta', 'Ela foi ao Stadtgarten com a Luna; a guia está na porta'], certa: 0,
        porque: ['Isso: "Bin gleich zurück, nur kurz beim Bäcker" e "an der Tür".', '"gleich zurück" = volto já, não amanhã ("morgen").', 'A Luna "kennt den Weg" (conhece o caminho); a Frau Keller está na padaria.'] }),
    },
  },
  {
    id: 'sitz', lingua: 'de', modalidade: 'falar', cena: 'você na calçada, o bonde se aproximando',
    nivel: {
      A0: V({ fala: 'Ein Fahrrad kommt! Luna soll warten.', glosa: 'Vem uma bicicleta! A Luna deve esperar.', ensina: ['de.A0.comandos'], pergunta: 'A Luna precisa sentar e esperar na calçada. O que você diz?',
        opcoes: ['Luna, sitz!', 'Luna, komm!', 'Luna, Platz!'], certa: 0,
        porque: ['Isso: "Sitz!" = senta. Ela senta e espera.', '"Komm!" = vem: ela viria na sua direção, e a bicicleta está passando.', '"Platz!" = deita. Na calçada, para esperar um instante, o comando é sentar.'],
        opcoesGlosa: ['Luna, senta!', 'Luna, vem!', 'Luna, deita!'] }),
      B1: V({ fala: 'An der Ampel zieht Luna an der Leine, und gleich kommt die Straßenbahn.', glosa: 'No semáforo a Luna puxa a guia, e o bonde já vem vindo.', ensina: ['de.A0.comandos'], pergunta: 'Faça a Luna sentar e esperar até abrir o sinal.',
        opcoes: ['Luna, sitz! Und bleib, bis es grün ist.', 'Luna, sitz! Und lauf, bis es grün ist.', 'Luna, sitz! Und bleib, bis es rot ist.'], certa: 0,
        porque: ['Isso: "bleib" = fica; "bis es grün ist" = até ficar verde.', '"lauf" = corre: o contrário do que você quer no semáforo.', 'Para atravessar, espera-se o verde ("grün"), não o vermelho ("rot").'],
        opcoesGlosa: ['Luna, senta! E fica até abrir o verde.', 'Luna, senta! E corre até abrir o verde.', 'Luna, senta! E fica até ficar vermelho.'] }),
    },
  },
  {
    id: 'komm', lingua: 'de', modalidade: 'falar', cena: 'a Luna correndo atrás dos patos na beira do lago',
    nivel: {
      A0: V({ fala: 'Luna läuft zu den Enten!', glosa: 'A Luna corre para os patos!', ensina: ['de.A0.comandos'], pergunta: 'Chame a Luna de volta.',
        opcoes: ['Luna, komm!', 'Luna, bleib!', 'Luna, sitz!'], certa: 0,
        porque: ['Isso: "Komm!" = vem.', '"Bleib!" = fica: ela ficaria lá, com os patos.', '"Sitz!" = senta: ela sentaria longe de você, na beira do lago.'],
        opcoesGlosa: ['Luna, vem!', 'Luna, fica!', 'Luna, senta!'] }),
      B1: V({ fala: 'Luna hat die Enten am Teich entdeckt und rennt los. Ein Mann ruft: „Ist das Ihr Hund?“', glosa: 'A Luna viu os patos no lago e sai correndo. Um homem grita: "Esse cachorro é seu?"', ensina: ['de.A0.comandos', 'de.A0.saudar'], pergunta: 'Chame a Luna e responda ao homem.',
        opcoes: ['Entschuldigung, ich passe auf sie auf! Luna, komm! Fuß!', 'Entschuldigung, ich passe auf sie auf! Luna, geh! Fuß!', 'Bitte schön, ich passe auf sie auf! Luna, komm! Fuß!'], certa: 0,
        porque: ['Isso: pede desculpa, diz que está cuidando dela, e "Komm! Fuß!" = vem, junto.', '"Geh!" = vai: manda a Luna embora, para longe de você.', '"Bitte schön" é "de nada / aqui está"; para se desculpar com o homem, "Entschuldigung".'],
        opcoesGlosa: ['Desculpe, estou cuidando dela! Luna, vem! Junto!', 'Desculpe, estou cuidando dela! Luna, vai! Junto!', 'De nada, estou cuidando dela! Luna, vem! Junto!'] }),
    },
  },
  {
    id: 'keller-dank', npc: 'frau-keller', lingua: 'de', modalidade: 'ouvir', cena: 'contente, abrindo a porta, a Luna pulando',
    nivel: {
      A0: V({ fala: 'Danke schön! Luna ist so froh. Kommen Sie morgen wieder mit?', glosa: 'Muito obrigada! A Luna está tão feliz. Você vem junto de novo amanhã?', ensina: ['de.A1.convite', 'de.A0.saudar'], pergunta: 'O que ela pergunta no fim?',
        opcoes: ['Se você vem junto de novo amanhã', 'Se você vem tomar café amanhã', 'Se você pode ficar com a Luna amanhã'], certa: 0,
        porque: ['Isso: "Kommen Sie morgen wieder mit?" = vem junto de novo amanhã?', 'Ela não fala de café ("Kaffee"); fala de vir junto ("mitkommen").', '"mitkommen" é ir junto no passeio, não ficar com a Luna.'] }),
      B1: V({ fala: 'Danke Ihnen! So müde und zufrieden habe ich Luna lange nicht gesehen. Irgendwann zeige ich Ihnen ihren Lieblingsweg am Schlossberg – aber nur, wenn Sie Lust haben!', glosa: 'Obrigada! Fazia tempo que eu não via a Luna tão cansada e contente. Um dia eu te mostro o caminho preferido dela no Schlossberg, mas só se você tiver vontade!', ensina: ['de.A1.convite'], pergunta: 'O que ela propõe?',
        opcoes: ['Mostrar um dia o caminho preferido da Luna no Schlossberg, se você quiser', 'Passear amanhã cedo no Schlossberg, sem falta', 'Que você leve a Luna sozinho ao Schlossberg'], certa: 0,
        porque: ['Isso: "Irgendwann zeige ich Ihnen…" e "nur, wenn Sie Lust haben".', '"Irgendwann" = algum dia, e ela diz "só se você quiser": não é compromisso.', 'Ela diz "zeige ich Ihnen" = eu te mostro: vão juntos.'] }),
    },
  },
  {
    id: 'keller-sorge', npc: 'frau-keller', lingua: 'de', modalidade: 'ouvir', cena: 'aflita, mas firme, segurando a Luna no colo',
    nivel: {
      A0: V({ fala: 'Hilfe! Luna ist verletzt, die Pfote! Bitte, zur Tierärztin, sofort!', glosa: 'Socorro! A Luna se machucou, a pata! Por favor, para a veterinária, já!', ensina: ['de.A1.acidente'], pergunta: 'O que aconteceu, e o que ela pede?',
        opcoes: ['A Luna machucou a pata; ir já à veterinária', 'A Luna machucou a pata; ir amanhã à veterinária', 'A Luna fugiu; procurar já no parque'], certa: 0,
        porque: ['Isso: "verletzt, die Pfote" e "zur Tierärztin, sofort".', '"sofort" = imediatamente, não amanhã.', '"verletzt" = machucada; ela está ali, não fugiu.'] }),
      B1: V({ fala: 'Gut, dass Sie da sind! Luna ist an der Dreisam in eine Glasscherbe getreten, die Pfote blutet. Die Praxis von Dr. Aydin ist gleich um die Ecke. Kommen Sie mit? Ich bin ganz durcheinander.', glosa: 'Que bom que você está aqui! A Luna pisou num caco de vidro na beira do Dreisam, a pata está sangrando. A clínica da Dr. Aydin é logo ali na esquina. Você vem junto? Estou muito nervosa.', ensina: ['de.A1.acidente', 'de.B1.relato'], pergunta: 'O que aconteceu, e onde fica a clínica?',
        opcoes: ['Pisou num caco de vidro no Dreisam; a clínica é logo ali na esquina', 'Pisou num caco de vidro no Dreisam; a clínica fica do outro lado da cidade', 'Caiu no rio Dreisam; a clínica é logo ali na esquina'], certa: 0,
        porque: ['Isso: "in eine Glasscherbe getreten" e "gleich um die Ecke".', '"gleich um die Ecke" = logo ali, virando a esquina.', '"getreten" = pisou; ela pisou num caco ("Glasscherbe") na beira do rio, não caiu nele.'] }),
    },
  },
  {
    id: 'tieraerztin', npc: 'dr-aydin', lingua: 'de', modalidade: 'ouvir', cena: 'calma e tranquilizadora, falando devagar',
    nivel: {
      A0: V({ fala: 'Die Pfote ist okay. Luna braucht Ruhe. Die Pfote nicht nass machen! Und in drei Tagen wieder hier, bitte.', glosa: 'A pata está bem. A Luna precisa de descanso. Não molhe a pata! E volte aqui daqui a três dias, por favor.', ensina: ['de.A1.cuidados'], pergunta: 'O que a veterinária pede?',
        opcoes: ['Descanso, não molhar a pata e voltar em três dias', 'Descanso, um banho na pata e voltar em três dias', 'Descanso, não molhar a pata e voltar em três semanas'], certa: 0,
        porque: ['Isso: "Ruhe", "nicht nass machen" e "in drei Tagen".', '"nicht nass" = não molhar: nada de banho.', '"Tagen" = dias; semanas seria "Wochen".'] }),
      B1: V({ fala: 'Zum Glück nichts Schlimmes. Der Verband sollte trocken bleiben, also bei Regen lieber nur kurz raus. Toben darf sie ein paar Tage nicht. Kommen Sie bitte in drei Tagen zur Kontrolle.', glosa: 'Por sorte, nada grave. O curativo deveria ficar seco, então na chuva é melhor sair só um pouquinho. Correr e brincar ela não pode por uns dias. Voltem daqui a três dias para revisão, por favor.', ensina: ['de.A2.conselhos', 'de.A1.cuidados'], pergunta: 'Quais são os cuidados?',
        opcoes: ['Curativo seco, saídas curtas na chuva, nada de brincadeira agitada; revisão em três dias', 'Curativo seco, passeios longos para gastar energia; revisão em três dias', 'Trocar o curativo todo dia, nada de brincadeira agitada; revisão em três dias'], certa: 0,
        porque: ['Isso: "sollte trocken bleiben", "lieber nur kurz raus", "darf … nicht" toben e "in drei Tagen zur Kontrolle".', 'Ela diz "nur kurz" (só um pouquinho) e "Toben darf sie nicht": nada de gastar energia.', 'Ela não fala em trocar ("wechseln") o curativo; pede que fique seco ("trocken").'] }),
    },
  },
  {
    id: 'decke-fragen', npc: 'frau-yilmaz', lingua: 'de', modalidade: 'falar', cena: 'desmontando a banca, curiosa pela Luna',
    nivel: {
      A0: V({ fala: 'Frau Yilmaz hat viele Decken für die Kisten.', glosa: 'A Frau Yilmaz tem muitos cobertores para as caixas.', ensina: ['de.A1.pedir'], pergunta: 'Peça um cobertor velho à Frau Yilmaz.',
        opcoes: ['Haben Sie vielleicht eine alte Decke?', 'Haben Sie vielleicht einen alten Deckel?', 'Sie haben vielleicht eine alte Decke.'], certa: 0,
        porque: ['Isso: pergunta começando pelo verbo, com "vielleicht" para ser gentil.', '"Deckel" = tampa! Cobertor é "Decke".', 'Com o verbo no 2º lugar vira afirmação ("a senhora talvez tenha"), não pedido.'],
        opcoesGlosa: ['A senhora teria, por acaso, um cobertor velho?', 'A senhora teria, por acaso, uma tampa velha?', 'A senhora talvez tenha um cobertor velho.'] }),
      B1: V({ fala: 'Frau Yilmaz packt gerade ihren Stand ein. Für die Obstkisten benutzt sie alte Decken.', glosa: 'A Frau Yilmaz está desmontando a banca. Ela usa cobertores velhos nas caixas de frutas.', ensina: ['de.A1.pedir', 'de.A1.acidente'], pergunta: 'Explique para que é e peça com educação.',
        opcoes: ['Entschuldigung, haben Sie vielleicht eine alte Decke übrig? Luna hat sich an der Pfote verletzt und soll weich liegen.', 'Entschuldigung, haben Sie vielleicht eine alte Decke übrig? Luna hat sich an der Pfote verletzt und soll nass liegen.', 'Geben Sie mir eine alte Decke. Luna hat sich an der Pfote verletzt.'], certa: 0,
        porque: ['Isso: pedido gentil ("vielleicht… übrig?") e o motivo ("an der Pfote verletzt", "weich liegen").', '"nass" = molhada: justo o que a veterinária pediu para evitar.', '"Geben Sie mir" é uma ordem; para pedir um favor, pergunte com "Haben Sie vielleicht…?".'],
        opcoesGlosa: ['Com licença, a senhora teria um cobertor velho sobrando? A Luna machucou a pata e precisa deitar no macio.', 'Com licença, a senhora teria um cobertor velho sobrando? A Luna machucou a pata e precisa deitar molhada.', 'Me dê um cobertor velho. A Luna machucou a pata.'] }),
    },
  },
  {
    id: 'decke-kaufen', npc: 'herr-meier', lingua: 'de', modalidade: 'falar', cena: 'vendedor sem pressa, mostrando dois cobertores',
    nivel: {
      A0: V({ fala: 'Herr Meier: „Eine Decke? Fünf Euro.“', glosa: 'Herr Meier: "Um cobertor? Cinco euros."', ensina: ['de.A0.preco'], pergunta: 'Compre o cobertor.',
        opcoes: ['Eine Decke, bitte. Hier, fünf Euro.', 'Eine Decke, bitte. Hier, fünfzehn Euro.', 'Zwei Decken, bitte. Hier, fünf Euro.'], certa: 0,
        porque: ['Isso: um cobertor, cinco euros ("fünf").', '"fünfzehn" = quinze; o preço é "fünf" = cinco.', '"Zwei Decken" = dois cobertores, e você paga por um só.'],
        opcoesGlosa: ['Um cobertor, por favor. Aqui, cinco euros.', 'Um cobertor, por favor. Aqui, quinze euros.', 'Dois cobertores, por favor. Aqui, cinco euros.'] }),
      B1: V({ fala: 'Herr Meier: „Die karierte kostet fünf Euro, die mit dem Hundemuster sieben. Beide sind schön weich.“', glosa: 'Herr Meier: "O xadrez custa cinco euros, o de estampa de cachorro, sete. Os dois são bem macios."', ensina: ['de.A0.preco'], pergunta: 'Leve o mais barato e pague.',
        opcoes: ['Ich nehme die karierte, bitte. Fünf Euro, stimmt so.', 'Ich nehme die mit dem Hundemuster, bitte. Fünf Euro, stimmt so.', 'Ich nehme die karierte, bitte. Sieben Euro, stimmt so.'], certa: 0,
        porque: ['Isso: o xadrez ("die karierte") custa cinco ("fünf").', 'O de estampa de cachorro custa sete ("sieben"), não cinco.', 'Sete é o preço do outro; o xadrez custa cinco.'],
        opcoesGlosa: ['Vou levar o xadrez, por favor. Cinco euros, pode ficar com o troco.', 'Vou levar o de cachorrinhos, por favor. Cinco euros, pode ficar com o troco.', 'Vou levar o xadrez, por favor. Sete euros, pode ficar com o troco.'] }),
    },
  },
  {
    id: 'keller-tierheim', npc: 'frau-keller', lingua: 'de', modalidade: 'ouvir', cena: 'subindo devagar, nostálgica e carinhosa',
    nivel: {
      A0: V({ fala: 'Luna kommt aus dem Tierheim. Sie war klein und hatte Angst. Jetzt ist sie meine Familie.', glosa: 'A Luna veio do abrigo de animais. Ela era pequena e tinha medo. Agora ela é minha família.', ensina: ['de.A1.historia'], pergunta: 'De onde veio a Luna?',
        opcoes: ['De um abrigo de animais; ela tinha medo', 'De um abrigo de animais; ela era brava', 'Da família da Frau Keller; ela tinha medo'], certa: 0,
        porque: ['Isso: "aus dem Tierheim" e "hatte Angst".', '"hatte Angst" = tinha medo, não era brava.', '"meine Familie" é o que a Luna é agora; ela veio "aus dem Tierheim".'] }),
      B1: V({ fala: 'Wissen Sie, als meine Tochter nach Hamburg gezogen ist, war die Wohnung plötzlich so still. Da habe ich Luna aus dem Tierheim geholt. Sie hatte vor allem Angst, sogar vor der Straßenbahn. Seitdem gehen wir jeden Tag hier hoch.', glosa: 'Sabe, quando minha filha se mudou para Hamburgo, o apartamento de repente ficou tão quieto. Aí eu fui buscar a Luna no abrigo. Ela tinha medo de tudo, até do bonde. Desde então, a gente sobe aqui todo dia.', ensina: ['de.A1.historia', 'de.B1.relato'], pergunta: 'Por que ela foi buscar a Luna?',
        opcoes: ['A filha se mudou para Hamburgo e a casa ficou quieta', 'A filha se mudou para Hamburgo e deixou a Luna com ela', 'Ela se mudou de Hamburgo e queria companhia no caminho'], certa: 0,
        porque: ['Isso: "als meine Tochter nach Hamburg gezogen ist, war die Wohnung so still".', 'Ela buscou a Luna "aus dem Tierheim", no abrigo; a filha não deixou cachorro.', 'Quem se mudou foi a filha ("meine Tochter… gezogen"), e para Hamburgo ("nach"), não de lá.'] }),
    },
  },
  {
    id: 'schild', lingua: 'de', modalidade: 'ler', cena: 'placa de madeira na bifurcação da trilha',
    nivel: {
      A0: V({ fala: 'Schlossberg: Hunde bitte an die Leine!', glosa: 'Schlossberg: cães na guia, por favor!', ensina: ['de.A1.placas'], pergunta: 'O que a placa pede?',
        opcoes: ['Cães na guia', 'Cães proibidos', 'Cães soltos à vontade'], certa: 0,
        porque: ['Isso: "an die Leine" = na guia.', 'Proibido seria "verboten"; a placa só pede a guia.', 'A placa pede o contrário: "an die Leine".'] }),
      B1: V({ fala: 'Liebe Hundebesitzer: Auf den Wegen bitte Hunde an die Leine. Auf der Wiese am Kanonenplatz ist Freilauf erlaubt, aber nicht zwischen 11 und 15 Uhr.', glosa: 'Caros donos de cães: nos caminhos, cães na guia, por favor. No gramado do Kanonenplatz é permitido soltar, mas não entre 11h e 15h.', ensina: ['de.A1.placas'], pergunta: 'Onde e quando a Luna pode ficar solta?',
        opcoes: ['No gramado do Kanonenplatz, fora das 11h às 15h', 'No gramado do Kanonenplatz, só das 11h às 15h', 'Nos caminhos, fora das 11h às 15h'], certa: 0,
        porque: ['Isso: "Freilauf erlaubt" no gramado, "aber nicht zwischen 11 und 15 Uhr".', '"nicht zwischen" = não entre: nesse horário é justamente proibido.', 'Nos caminhos ("Auf den Wegen") é sempre na guia.'] }),
    },
  },
  {
    id: 'bleib', lingua: 'de', modalidade: 'falar', cena: 'a Frau Keller com o celular pronto, a catedral ao fundo',
    nivel: {
      A0: V({ fala: 'Foto! Luna soll still sitzen.', glosa: 'Foto! A Luna precisa ficar sentada quietinha.', ensina: ['de.A0.comandos'], pergunta: 'Faça a Luna sentar e ficar para a foto.',
        opcoes: ['Luna, sitz! Bleib!', 'Luna, sitz! Komm!', 'Luna, Platz! Lauf!'], certa: 0,
        porque: ['Isso: "Sitz!" e depois "Bleib!" = fica.', '"Komm!" faz ela levantar e vir até você, saindo da foto.', '"Lauf!" = corre: ela sai correndo.'],
        opcoesGlosa: ['Luna, senta! Fica!', 'Luna, senta! Vem!', 'Luna, deita! Corre!'] }),
      B1: V({ fala: 'Frau Keller will ein Foto von Ihnen beiden machen, mit dem Münster im Hintergrund. Luna zappelt.', glosa: 'A Frau Keller quer tirar uma foto de vocês dois, com a catedral ao fundo. A Luna não para quieta.', ensina: ['de.A0.comandos'], pergunta: 'Faça a Luna sentar e ficar, e elogie no fim.',
        opcoes: ['Luna, sitz! Bleib … bleib … Fein gemacht, brav!', 'Luna, sitz! Lauf … lauf … Fein gemacht, brav!', 'Luna, Platz! Bleib … bleib … Nein, böse!'], certa: 0,
        porque: ['Isso: senta, fica, e o elogio "brav!" no fim.', '"Lauf" = corre: ela sairia da foto.', 'Ela obedeceu: no fim vem o elogio ("brav!"), não bronca ("böse").'],
        opcoesGlosa: ['Luna, senta! Fica… fica… Muito bem, boazinha!', 'Luna, senta! Corre… corre… Muito bem, boazinha!', 'Luna, deita! Fica… fica… Não, feio!'] }),
    },
  },
]

export const lunaLineFor = (edgeId: string): PilotLine | undefined => LUNA_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))
