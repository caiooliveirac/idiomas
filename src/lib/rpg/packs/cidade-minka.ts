// Cidade viva (DC-15/17, frente "calendário, festivais e cidade viva"): "A gata da Frau Sommer".
// Um acontecimento do mural da praça, não uma missão de NPC: a Minka sumiu, e quem conhece a rotina da
// cidade acha ela mais rápido. A gata tem rotina como os moradores (routines.ts): de manhã espera restos
// debaixo da banca de peixe enquanto o Münstermarkt está aberto; à noite bebe água no Bächle da Gerberau.
// Saber disso (pela placa do peixeiro, pela feirante, pela vizinha ou pelas pegadas) abre o atalho
// na hora certa; a qualquer hora, juntar as duas pistas também resolve (nunca preso, DC-20).
import type { ItemDef } from '../items'
import type { QuestDef } from '../quest'
import type { PilotLine } from '../pilotLines'
import type { StoryPack } from '../stories'

export const MINKA_ID = 'cidade-minka'

export const MINKA_ITEMS: ItemDef[] = [
  { id: 'cidade-minka-colo', kind: 'objeto', nome: 'Minka', glosa: 'a Minka no seu colo, ainda desconfiada', origem: 'gerberau', usos: [MINKA_ID], raridade: 'comum', protegido: true, unico: true },
  { id: 'cidade-gutschein', kind: 'documento', nome: 'Gutschein: eine Uhrreparatur', glosa: 'vale da Frau Sommer: um conserto de relógio de graça', origem: 'frau-sommer', usos: [], raridade: 'incomum', unico: true },
  { id: 'cidade-foto-minka', kind: 'lembranca', nome: 'Foto: Minka auf der Werkbank', glosa: 'foto: a Minka dormindo na bancada da oficina, entre engrenagens', origem: 'frau-sommer', usos: [], raridade: 'comum', unico: true },
]

export const MINKA_FATOS: Record<string, string> = {
  'cidade-pista-fisch': 'saber onde a Minka fica de manhã',
  'cidade-pista-baechle': 'saber onde a Minka vai à noite',
}

export const MINKA_MEMORIA: Record<string, Record<string, { de: string; pt: string }>> = {
  'frau-sommer': {
    'cidade-minka': { de: 'Minka schläft wieder jeden Tag auf der Werkbank. Abends bleibt sie jetzt drinnen – meistens.', pt: 'A Minka voltou a dormir todo dia na bancada. À noite ela agora fica dentro de casa (quase sempre).' },
  },
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]
const desafio = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'de', modalidade, alvo })
function comAjuda<T extends { id: string; texto: string }>(e: T, texto: string): [T, T & { assistida: true }] {
  return [e, { ...e, id: `${e.id}-ajuda`, texto, assistida: true }]
}

export function minkaQuest(): QuestDef {
  const R = 'de-altstadt'
  return {
    id: MINKA_ID, version: 1, titulo: 'A gata da Frau Sommer', casa: R, inicio: 'aushang', fins: ['fim'],
    nos: [
      {
        id: 'aushang', regiao: R, lugar: 'mural da Münsterplatz', objetivo: 'Tem um aviso novo no mural. Entender o que aconteceu.',
        ajuda: H('Alguém perdeu um bicho.', 'O aviso está no mural; a dona é a relojoeira da Konviktstraße.', 'Repare em "entlaufen" e na descrição.', '"entlaufen" = fugiu; "grau getigert" = cinza rajada.', 'Leia com glosas: a gata Minka fugiu, é arisca, e é para avisar a oficina.'),
        saidas: [
          ...comAjuda({ id: 'cidade-aushang', acao: 'ler' as const, texto: 'Ler o aviso do mural', para: 'suche', desafio: desafio('ler', 'entender a descrição e o que fazer') }, 'Ler o aviso com glosas'),
          ...comAjuda({ id: 'cidade-sommer-bitte', acao: 'ouvir' as const, texto: 'Ir à oficina e ouvir a Frau Sommer', npc: 'frau-sommer', para: 'suche', desafio: desafio('ouvir', 'entender o que aconteceu e como a gata é') }, 'Ouvir a Frau Sommer, com legenda'),
        ],
      },
      {
        id: 'suche', regiao: R, lugar: 'Altstadt', checkpoint: true,
        objetivo: 'Achar a Minka. Ela é arisca: correr atrás não adianta. Onde uma gata iria, e a que horas?',
        ajuda: H('Gato tem rotina: comida de manhã, água e caça à noite.', 'A feira tem banca de peixe; a Frau Keller passeia com a Luna à noite pela Gerberau.', 'Com uma pista, espere na hora certa; com as duas, dá para esperar no caminho a qualquer hora.', '"jeden Morgen" = toda manhã; "abends" = à noite.', 'Leia a placa do peixeiro e procure pegadas no Bächle; depois espere no caminho entre os dois.'),
        saidas: [
          ...comAjuda({ id: 'cidade-marktzettel', acao: 'ler' as const, texto: 'Ler a placa pendurada na banca de peixe', para: 'suche', marca: ['cidade-pista-fisch'], sem: ['cidade-pista-fisch'], treina: ['investigacao'], desafio: desafio('ler', 'achar quando e onde a gata aparece') }, 'Ler a placa com glosas'),
          ...comAjuda({ id: 'cidade-yilmaz', acao: 'perguntar' as const, texto: 'Perguntar à Frau Yilmaz se ela viu uma gata cinza', npc: 'frau-yilmaz', para: 'suche', marca: ['cidade-pista-fisch'], sem: ['cidade-pista-fisch'], desafio: desafio('ouvir', 'entender onde e quando ela viu a gata') }, 'Perguntar à Frau Yilmaz, com legenda'),
          ...comAjuda({ id: 'cidade-keller', acao: 'perguntar' as const, texto: 'Perguntar à Frau Keller (a Luna sente cheiro de gato longe)', npc: 'frau-keller', para: 'suche', marca: ['cidade-pista-baechle'], sem: ['cidade-pista-baechle'], desafio: desafio('ouvir', 'entender onde e quando a Luna late para a gata') }, 'Perguntar à Frau Keller, com legenda'),
          { id: 'cidade-pfoten', acao: 'examinar', texto: 'Procurar pegadas molhadas na beira dos Bächle', para: 'suche', marca: ['cidade-pista-baechle'], sem: ['cidade-pista-baechle'], treina: ['investigacao'] },
          { id: 'cidade-fischstand', acao: 'examinar', texto: 'Esperar perto da banca de peixe enquanto a feira está aberta', flags: ['cidade-pista-fisch'], evento: 'aberto:muenstermarkt', para: 'gefunden', marca: ['cidade-achou-feira'] },
          { id: 'cidade-abend', acao: 'examinar', texto: 'Esperar no Bächle da Gerberau ao anoitecer', flags: ['cidade-pista-baechle'], evento: 'noite', para: 'gefunden', marca: ['cidade-achou-baechle'] },
          { id: 'cidade-weg', acao: 'examinar', texto: 'Ligar as pistas: da feira ao Bächle ela passa pela Gerberau. Esperar no meio do caminho, com paciência', flags: ['cidade-pista-fisch', 'cidade-pista-baechle'], para: 'gefunden', marca: ['cidade-achou-weg'], treina: ['investigacao'] },
        ],
      },
      {
        id: 'gefunden', regiao: R, lugar: 'Gerberau', checkpoint: true, objetivo: 'É a Minka, encolhida debaixo de um banco. Como levá-la sem assustar?',
        ajuda: H('Gata arisca foge de quem corre e de quem grita.', 'Fale baixo, ou deixe que ela venha sozinha.', 'Chamar pelo nome, devagar, funciona; uma caixa também.', '"komm" = vem; "ganz ruhig" = calma, bem tranquilo.', 'Escolha a frase que chama com calma.'),
        saidas: [
          ...comAjuda({ id: 'cidade-locken', acao: 'pegar' as const, texto: 'Chamar a Minka baixinho', para: 'zurueck', op: 'cidade-minka-colo', dar: { 'cidade-minka-colo': 1 }, desafio: desafio('falar', 'chamar a gata com calma') }, 'Chamar a Minka, com frase-modelo'),
          { id: 'cidade-karton', acao: 'pegar', texto: 'Pôr uma caixa de papelão no chão e esperar ela entrar sozinha', para: 'zurueck', op: 'cidade-minka-colo', dar: { 'cidade-minka-colo': 1 } },
        ],
      },
      {
        id: 'zurueck', regiao: R, lugar: 'oficina da Frau Sommer', checkpoint: true, objetivo: 'Levar a Minka de volta para casa.',
        ajuda: H('A oficina fica na Konviktstraße.', 'Se a Frau Sommer não estiver, a porta tem campainha e caixa de correio.', 'Contar onde a gata andava ajuda a dona a evitar outra fuga.', '"morgens … abends" = de manhã… à noite (sempre).', 'Conte onde ela fica de manhã e à noite.'),
        saidas: [
          ...comAjuda({ id: 'cidade-erzaehlen', acao: 'entregar' as const, texto: 'Entregar a Minka e contar onde ela andava', npc: 'frau-sommer', para: 'fim', op: 'cidade-dank', tomar: { 'cidade-minka-colo': 1 }, dar: { 'cidade-gutschein': 1, 'cidade-foto-minka': 1 }, lembra: { npc: 'frau-sommer', fato: 'cidade-minka' }, desafio: desafio('falar', 'contar a rotina da gata e dar uma dica') }, 'Contar à Frau Sommer, com frase-modelo'),
          { id: 'cidade-zettel', acao: 'entregar', texto: 'Deixar a Minka pela portinhola da oficina, com um bilhete', para: 'fim', op: 'cidade-dank', tomar: { 'cidade-minka-colo': 1 }, dar: { 'cidade-foto-minka': 1 } },
        ],
      },
      { id: 'fim', regiao: R, lugar: 'oficina da Frau Sommer', objetivo: 'A Minka voltou para a bancada. A Frau Sommer não vai esquecer.', saidas: [] },
    ],
  }
}

const V = (x: PilotLine['nivel']['A0']) => x

export const MINKA_LINES: PilotLine[] = [
  {
    id: 'cidade-aushang', lingua: 'de', modalidade: 'ler', cena: 'aviso escrito à mão, com uma foto meio apagada',
    nivel: {
      A0: V({ fala: 'Katze entlaufen! Minka: grau getigert, ein weißes Ohr. Sie ist scheu. Bitte melden: Uhrenwerkstatt Sommer, Konviktstraße.', glosa: 'Gata fugiu! Minka: cinza rajada, uma orelha branca. Ela é arisca. Por favor, avise: oficina de relógios Sommer, Konviktstraße.', ensina: ['de.A1.aparencia'], pergunta: 'O que o aviso pede?',
        opcoes: ['Achar uma gata cinza rajada com uma orelha branca e avisar a oficina', 'Achar uma gata branca com uma orelha cinza e avisar a oficina', 'Adotar uma gata arisca que está na oficina'], certa: 0,
        porque: ['Isso: "grau getigert" = cinza rajada; "ein weißes Ohr" = uma orelha branca; "melden" = avisar.', 'Ao contrário: o corpo é cinza ("grau") e só a orelha é branca ("weißes Ohr").', '"entlaufen" = fugiu: a gata sumiu, não está para adoção.'] }),
      B1: V({ fala: 'Unsere Katze Minka ist seit Dienstag verschwunden. Sie ist grau getigert und hat ein weißes Ohr. Minka ist sehr scheu: Bitte nicht anfassen oder hinterherlaufen, sonst versteckt sie sich tagelang. Wer sie sieht, sagt bitte in der Uhrenwerkstatt Sommer Bescheid.', glosa: 'Nossa gata Minka sumiu desde terça. Ela é cinza rajada e tem uma orelha branca. A Minka é muito arisca: por favor, não toque nem corra atrás, senão ela se esconde por dias. Quem a vir, por favor avise na oficina de relógios Sommer.', ensina: ['de.A1.aparencia'], pergunta: 'O que fazer se você vir a Minka?',
        opcoes: ['Não tocar nem correr atrás; avisar a oficina da Frau Sommer', 'Pegar no colo na hora e levar à oficina da Frau Sommer', 'Correr atrás até ela cansar, depois avisar a oficina'], certa: 0,
        porque: ['Isso: "nicht anfassen oder hinterherlaufen" e "sagt … Bescheid" = avise.', '"nicht anfassen" = não tocar: pegar no colo a assusta.', '"hinterherlaufen" é justamente o que o aviso pede para não fazer.'] }),
    },
  },
  {
    id: 'cidade-sommer-bitte', npc: 'frau-sommer', lingua: 'de', modalidade: 'ouvir', cena: 'preocupada, tentando manter a calma, mexendo numa engrenagem sem olhar',
    nivel: {
      A0: V({ fala: 'Meine Katze Minka ist weg. Sie ist grau getigert. Abends kommt sie immer nach Hause. Jetzt nicht.', glosa: 'Minha gata Minka sumiu. Ela é cinza rajada. À noite ela sempre volta para casa. Agora não.', ensina: ['de.A1.aparencia', 'de.A1.quando'], pergunta: 'O que aconteceu?',
        opcoes: ['A gata dela sumiu; ela sempre voltava à noite', 'A gata dela sumiu; ela sempre voltava de manhã', 'A gata dela está doente em casa'], certa: 0,
        porque: ['Isso: "ist weg" = sumiu; "abends … immer" = sempre à noite.', '"abends" = à noite, não de manhã ("morgens").', '"ist weg" = sumiu; ninguém fala de doença.'] }),
      B1: V({ fala: 'Seit Dienstag ist Minka weg. Normalerweise schläft sie den ganzen Tag hier auf der Werkbank und geht erst abends raus. Aber jetzt kommt sie nicht mehr. Bitte jagen Sie sie nicht, sie ist scheu und versteckt sich dann nur.', glosa: 'A Minka sumiu desde terça. Normalmente ela dorme o dia todo aqui na bancada e só sai à noite. Mas agora não volta mais. Por favor, não corra atrás dela: ela é arisca e só se esconde.', ensina: ['de.A1.aparencia', 'de.A1.quando'], pergunta: 'O que você sabe da rotina da Minka, e o que não fazer?',
        opcoes: ['Dorme de dia na bancada e sai à noite; não correr atrás dela', 'Sai de manhã e dorme à noite na bancada; não correr atrás dela', 'Dorme de dia na bancada e sai à noite; chamá-la bem alto'], certa: 0,
        porque: ['Isso: "schläft den ganzen Tag", "erst abends raus" e "jagen Sie sie nicht".', 'Ao contrário: de dia ela dorme, e só sai à noite ("erst abends").', 'Ela pede para não assustar: "sie ist scheu".'] }),
    },
  },
  {
    id: 'cidade-marktzettel', lingua: 'de', modalidade: 'ler', cena: 'papel plastificado, preso com pregador na lona da banca',
    nivel: {
      A0: V({ fala: 'Bitte die graue Katze NICHT füttern! Sie kommt jeden Morgen.', glosa: 'Por favor, NÃO alimentem a gata cinza! Ela vem toda manhã.', ensina: ['de.A1.quando', 'de.A1.aparencia'], pergunta: 'O que diz a placa do peixeiro?',
        opcoes: ['Não dar comida à gata cinza; ela vem toda manhã', 'Dar comida à gata cinza toda manhã', 'A gata cinza não vem mais de manhã'], certa: 0,
        porque: ['Isso: "NICHT füttern" = não alimentar; "jeden Morgen" = toda manhã.', 'O "NICHT" muda tudo: é para não alimentar.', '"Sie kommt jeden Morgen" = ela vem toda manhã.'] }),
      B1: V({ fala: 'Liebe Kundschaft, bitte füttern Sie die graue Katze nicht! Sie sitzt jeden Morgen ab sieben unter dem Stand und wartet auf Reste. Wir haben schon genug Ärger mit den Möwen. Danke!', glosa: 'Prezados clientes, por favor não alimentem a gata cinza! Ela fica toda manhã, a partir das sete, debaixo da banca esperando restos. Já temos problema suficiente com as gaivotas. Obrigado!', ensina: ['de.A1.quando', 'de.A1.aparencia'], pergunta: 'Quando e onde dá para achar a gata?',
        opcoes: ['Toda manhã a partir das sete, debaixo da banca', 'Toda noite a partir das sete, debaixo da banca', 'Toda manhã a partir das sete, em cima do balcão'], certa: 0,
        porque: ['Isso: "jeden Morgen ab sieben unter dem Stand".', '"Morgen" aqui é manhã; noite seria "Abend".', '"unter dem Stand" = debaixo da banca.'] }),
    },
  },
  {
    id: 'cidade-yilmaz', npc: 'frau-yilmaz', lingua: 'de', modalidade: 'ouvir', cena: 'pesando maçãs, falando por cima do ombro',
    nivel: {
      A0: V({ fala: 'Eine graue Katze? Ja! Heute früh, beim Fischstand. Sie war klein und scheu.', glosa: 'Uma gata cinza? Sim! Hoje cedo, na banca de peixe. Era pequena e arisca.', ensina: ['de.A1.quando', 'de.A1.aparencia'], pergunta: 'Onde e quando ela viu a gata?',
        opcoes: ['Hoje cedo, na banca de peixe', 'Ontem à noite, na banca de peixe', 'Hoje cedo, na banca de frutas dela'], certa: 0,
        porque: ['Isso: "heute früh" = hoje cedo; "beim Fischstand" = na banca de peixe.', '"heute früh" = hoje cedo, não ontem à noite.', '"Fischstand" = banca de peixe, não a dela.'] }),
      B1: V({ fala: 'Die Graue mit dem weißen Ohr? Die sitzt fast jeden Morgen unter dem Fischstand und wartet, bis jemand etwas fallen lässt. Mittags, wenn wir abbauen, ist sie weg.', glosa: 'A cinza da orelha branca? Ela fica quase toda manhã debaixo da banca de peixe, esperando alguém deixar cair alguma coisa. Ao meio-dia, quando a gente desmonta, ela some.', ensina: ['de.A1.quando', 'de.A1.aparencia'], pergunta: 'Quando a gata fica na feira?',
        opcoes: ['De manhã, até desmontarem as bancas', 'Ao meio-dia, quando desmontam as bancas', 'O dia inteiro, debaixo da banca de frutas'], certa: 0,
        porque: ['Isso: "jeden Morgen" e "Mittags, wenn wir abbauen, ist sie weg".', 'Ao meio-dia ela já foi embora ("ist sie weg").', 'Ela fica debaixo da banca de peixe ("Fischstand"), e só de manhã.'] }),
    },
  },
  {
    id: 'cidade-keller', npc: 'frau-keller', lingua: 'de', modalidade: 'ouvir', cena: 'segurando a Luna, que puxa a guia na direção da Gerberau',
    nivel: {
      A0: V({ fala: 'Luna bellt jeden Abend. Da ist eine graue Katze. Am Bächle, in der Gerberau.', glosa: 'A Luna late toda noite. Tem uma gata cinza lá. No Bächle, na Gerberau.', ensina: ['de.A1.quando', 'de.A1.aparencia'], pergunta: 'O que a Frau Keller conta?',
        opcoes: ['Toda noite a Luna late para uma gata cinza no Bächle da Gerberau', 'Toda manhã a Luna late para uma gata cinza no Bächle da Gerberau', 'Toda noite a Luna late para um cachorro cinza no Bächle da Gerberau'], certa: 0,
        porque: ['Isso: "jeden Abend" = toda noite; "Katze" = gata; "am Bächle".', '"Abend" = noite; manhã seria "Morgen".', '"Katze" = gata; cachorro seria "Hund".'] }),
      B1: V({ fala: 'Seit ein paar Tagen bellt Luna jeden Abend wie verrückt, wenn wir durch die Gerberau gehen. Da trinkt eine graue Katze aus dem Bächle, und kaum kommen wir näher, ist sie weg.', glosa: 'Faz uns dias que a Luna late feito louca toda noite quando passamos pela Gerberau. Tem uma gata cinza bebendo água do Bächle, e mal a gente chega perto, ela some.', ensina: ['de.A1.quando', 'de.A1.aparencia'], pergunta: 'Onde e quando procurar?',
        opcoes: ['Na Gerberau, à noite, quando ela bebe água do Bächle', 'Na Gerberau, de manhã, quando ela bebe água do Bächle', 'No Stadtgarten, à noite, quando ela bebe água do lago'], certa: 0,
        porque: ['Isso: "jeden Abend", "durch die Gerberau" e "trinkt … aus dem Bächle".', '"jeden Abend" = toda noite.', 'É na Gerberau e no Bächle, não no lago do Stadtgarten.'] }),
    },
  },
  {
    id: 'cidade-locken', lingua: 'de', modalidade: 'falar', cena: 'a gata encolhida, orelhas para trás',
    nivel: {
      A0: V({ fala: 'Minka sitzt unter einer Bank. Sie ist scheu.', glosa: 'A Minka está debaixo de um banco. Ela é arisca.', ensina: ['de.A0.comandos', 'de.A1.aparencia'], pergunta: 'Chame a Minka com calma.',
        opcoes: ['Minka, komm … ganz ruhig.', 'Minka, bleib … ganz ruhig.', 'MINKA! KOMM SOFORT!'], certa: 0,
        porque: ['Isso: "komm" chama, e "ganz ruhig" acalma.', '"bleib" = fica: ela já está longe de você.', 'Gritar assusta uma gata arisca: ela some de novo.'],
        opcoesGlosa: ['Minka, vem… bem calminha.', 'Minka, fica… bem calminha.', 'MINKA! VEM JÁ!'] }),
      B1: V({ fala: 'Minka kauert unter einer Bank und faucht leise. Ein Kind will sie streicheln.', glosa: 'A Minka está encolhida debaixo de um banco e bufa baixinho. Uma criança quer fazer carinho nela.', ensina: ['de.A0.comandos', 'de.A1.aparencia'], pergunta: 'Peça à criança, com gentileza, para esperar, e chame a gata.',
        opcoes: ['Warte mal kurz, sie ist scheu. Minka, komm … ganz ruhig.', 'Warte mal kurz, sie ist müde. Minka, komm … ganz ruhig.', 'Weg da! Minka, komm sofort her!'], certa: 0,
        porque: ['Isso: explica por que esperar ("sie ist scheu") e chama com calma.', '"müde" = cansada: o problema é que ela é arisca ("scheu").', 'Enxotar a criança e mandar a gata vir "sofort" assusta as duas.'],
        opcoesGlosa: ['Espera um pouquinho, ela é arisca. Minka, vem… bem calminha.', 'Espera um pouquinho, ela está cansada. Minka, vem… bem calminha.', 'Sai daí! Minka, vem aqui já!'] }),
    },
  },
  {
    id: 'cidade-erzaehlen', npc: 'frau-sommer', lingua: 'de', modalidade: 'falar', cena: 'aliviada, com a gata no colo, quase chorando',
    nivel: {
      A0: V({ fala: 'Frau Sommer: „Minka! Wo war sie?“', glosa: 'Frau Sommer: "Minka! Onde ela estava?"', ensina: ['de.A1.quando'], pergunta: 'Conte onde a Minka anda de manhã e à noite.',
        opcoes: ['Morgens beim Fischstand, abends am Bächle.', 'Abends beim Fischstand, morgens am Bächle.', 'Morgens beim Fischstand, abends am Bahnhof.'], certa: 0,
        porque: ['Isso: de manhã na banca de peixe, à noite no Bächle.', 'Trocou: a feira é de manhã ("morgens"), o Bächle à noite ("abends").', 'À noite ela vai ao Bächle, não à estação ("Bahnhof").'],
        opcoesGlosa: ['De manhã na banca de peixe, à noite no Bächle.', 'À noite na banca de peixe, de manhã no Bächle.', 'De manhã na banca de peixe, à noite na estação.'] }),
      B1: V({ fala: 'Frau Sommer drückt Minka an sich: „Wo haben Sie sie gefunden? Ich habe überall gesucht!“', glosa: 'A Frau Sommer aperta a Minka contra o peito: "Onde você a achou? Eu procurei em todo lugar!"', ensina: ['de.A1.quando', 'de.A2.conselhos'], pergunta: 'Explique a rotina dela e dê uma dica, sem mandar.',
        opcoes: ['Morgens wartet sie unter dem Fischstand, abends trinkt sie am Bächle. Vielleicht sollte sie abends lieber drinnen bleiben?', 'Abends wartet sie unter dem Fischstand, morgens trinkt sie am Bächle. Vielleicht sollte sie abends lieber drinnen bleiben?', 'Morgens wartet sie unter dem Fischstand, abends trinkt sie am Bächle. Sie müssen sie abends einsperren!'], certa: 0,
        porque: ['Isso: a rotina certa e a dica com "sollte … lieber", sem ordem.', 'Trocou manhã ("morgens") e noite ("abends").', 'A rotina está certa, mas "Sie müssen … einsperren!" é ordem, e soa dura com quem acabou de se assustar.'],
        opcoesGlosa: ['De manhã ela espera debaixo da banca de peixe; à noite bebe água no Bächle. Talvez fosse melhor ela ficar dentro de casa à noite?', 'À noite ela espera debaixo da banca de peixe; de manhã bebe água no Bächle. Talvez fosse melhor ela ficar dentro de casa à noite?', 'De manhã ela espera debaixo da banca de peixe; à noite bebe água no Bächle. A senhora tem que trancá-la à noite!'] }),
    },
  },
]

export const minkaLineFor = (edgeId: string): PilotLine | undefined => MINKA_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))

export const MINKA_PACK: StoryPack = {
  id: 'cidade-minka', items: MINKA_ITEMS, npcs: {},
  diario: [{ id: MINKA_ID, nome: 'A gata da Frau Sommer' }],
  fatos: MINKA_FATOS, memoria: MINKA_MEMORIA,
  story: id => id === MINKA_ID ? { id, def: minkaQuest(), lineFor: minkaLineFor, fim: 'A Frau Sommer guardou a sua gentileza: o vale e a foto ficam na Bolsa e na Casa. E agora você sabe onde a Minka anda.' } : null,
}
