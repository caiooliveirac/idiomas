// Profissão como universo (direção criativa §6): guia da cidade por uma tarde, porque a guia perdeu a voz.
// A profissão chega pelo que se faz nela: reunir o grupo no Bertoldsbrunnen, ler as fichas da guia,
// responder às perguntas no Münster, salvar o turista que pisou no Bächle com a lenda certa, explicar a
// placa discreta do McDonald's no Martinstor e, no fim, decidir o que fazer com as gorjetas.
// A Frau Burkart fica junto, rouca, e ajuda por gestos e bilhetes: sempre há rota sem falar (ler a ficha em
// voz alta, mostrar no celular, seguir em frente), e nenhuma exige skill, evento ou dinheiro.
// Fatos reais: Bertoldsbrunnen (o de hoje é de 1965; o antigo foi destruído em 1944); torre do Münster com
// 116 m; Martinstor citado em 1238 como "Porta Sancti Martini", elevado a 60 m em 1901, com uma entrada de
// McDonald's no arco e a placa em cores neutras por exigência da câmara; a lenda de que quem pisa sem
// querer num Bächle casa com alguém de Freiburg. Ficção: as pessoas e o grupo.
import type { ItemDef } from '../items'
import type { QuestDef } from '../quest'
import type { PilotLine } from '../pilotLines'
import type { Fala, Npc, StoryPack } from '../stories'

export const GUIA_ID = 'gui-tour'

export const GUIA_NPCS: Record<string, Npc> = {
  'gui-burkart': { nome: 'Frau Burkart', papel: 'guia da cidade, hoje sem voz', lingua: 'de' },
  'gui-herr-kowalski': { nome: 'Herr Kowalski', papel: 'turista de Hamburgo, pé molhado', lingua: 'de' },
}

export const GUIA_ITEMS: ItemDef[] = [
  { id: 'gui-karten', kind: 'documento', nome: 'Frau Burkarts Stichwortkarten', glosa: 'as fichas da guia, com os fatos de cada parada', origem: 'gui-burkart', usos: [GUIA_ID], raridade: 'comum', protegido: true, unico: true },
  { id: 'gui-ausweis', kind: 'documento', nome: 'Ausweis: Vertretung Stadtführung', glosa: 'crachá de guia substituto: você pode conduzir passeios', origem: 'gui-burkart', usos: [], raridade: 'raro', unico: true },
  { id: 'gui-postkarte', kind: 'lembranca', nome: 'alte Postkarte vom Martinstor', glosa: 'cartão-postal antigo do Martinstor, de antes de 1901, presente da Frau Burkart', origem: 'gui-burkart', usos: [], raridade: 'incomum', unico: true },
]

export const GUIA_FATOS: Record<string, string> = {
  'gui-auftrag': 'saber o que a Frau Burkart precisa', 'gui-turm': 'responder sobre a torre do Münster',
  'gui-baechle': 'resolver o pé molhado no Bächle', 'gui-tor': 'explicar a placa do Martinstor',
}

export const GUIA_MEMORIA: Record<string, Record<string, Fala>> = {
  'gui-burkart': {
    'gui-vertretung': { de: 'Meine Stimme ist zurück, aber die Gruppe am Samstag will Sie! Ich bin fast eifersüchtig.', pt: 'Minha voz voltou, mas o grupo de sábado quer você! Quase tenho ciúme.' },
    'gui-trinkgeld': { de: 'Der Honigtee hat geholfen. Danke! Hier, die Postkarte gehört jetzt Ihnen.', pt: 'O chá de mel ajudou. Obrigada! Tome, o postal agora é seu.' },
    'gui-danke': { de: 'Schön, Sie zu sehen! Die Gruppe hat noch lange vom Bächle geredet.', pt: 'Que bom te ver! O grupo falou do Bächle por muito tempo.' },
  },
  'gui-herr-kowalski': {
    'gui-legende': { de: 'Postkarte aus Hamburg: „Nasser Fuß, aber noch nicht verheiratet. Ich komme wieder!“', pt: 'Postal de Hamburgo: "Pé molhado, mas ainda não casei. Eu volto!"' },
  },
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]
const desafio = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'de', modalidade, alvo })
function comAjuda<T extends { id: string; texto: string }>(e: T, texto: string): [T, T & { assistida: true }] {
  return [e, { ...e, id: `${e.id}-ajuda`, texto, assistida: true }]
}
const feito = (f: string) => ({ marca: [f], sem: [f] })
const recebeKarten = { op: 'gui-karten', dar: { 'gui-karten': 1 }, marca: ['gui-auftrag'] }

export function guiaQuest(): QuestDef {
  return {
    id: GUIA_ID, version: 1, titulo: 'Guia por uma tarde', casa: 'de-altstadt', inicio: 'treff', fins: ['fim'],
    nos: [
      {
        id: 'treff', regiao: 'de-altstadt', lugar: 'Bertoldsbrunnen, ponto de encontro', objetivo: 'Descobrir por que a guia está acenando para você.',
        ajuda: H('A guia da cidade precisa de ajuda com o grupo.', 'Ela está no chafariz; a voz quase não sai, mas ela tem fichas.', 'Preste atenção em "Stimme" e "führen".', '"Stimme" = voz; "führen" = conduzir, guiar.', 'Ouça com legenda: ela perdeu a voz e quer que você conduza o grupo.'),
        saidas: [
          ...comAjuda({ id: 'burkart-stimme', acao: 'ouvir' as const, texto: 'Ouvir a Frau Burkart, que quase não tem voz', npc: 'gui-burkart', para: 'muenster', ...recebeKarten, desafio: desafio('ouvir', 'entender um pedido sussurrado') }, 'Ouvir a Frau Burkart, com legenda'),
          ...comAjuda({ id: 'karten-lesen', acao: 'ler' as const, texto: 'Ler o bilhete que ela escreve no caderno', para: 'muenster', ...recebeKarten, desafio: desafio('ler', 'entender o pedido e o roteiro') }, 'Ler o bilhete com glosas'),
        ],
      },
      {
        id: 'muenster', regiao: 'de-altstadt', lugar: 'Münsterplatz, diante da torre', checkpoint: true,
        objetivo: 'O grupo quer saber da torre. Responder, ou ler a ficha em voz alta.',
        ajuda: H('Primeira parada: o Münster.', 'A ficha da Frau Burkart tem o número.', 'A pergunta é sobre altura: procure "Meter".', '"hoch" = alto; "Aussichtsplattform" = mirante.', 'Responda com a frase-modelo, ou leia a ficha.'),
        saidas: [
          ...comAjuda({ id: 'turm-frage', acao: 'perguntar' as const, texto: 'Responder ao grupo sobre a torre', para: 'muenster', ...feito('gui-turm'), treina: ['investigacao'], desafio: desafio('falar', 'dar um número e um detalhe') }, 'Responder, com frase-modelo'),
          { id: 'karte-vorlesen', acao: 'ler', texto: 'Ler a ficha em voz alta, devagar', flags: ['gui-auftrag'], para: 'muenster', ...feito('gui-turm') },
          { id: 'zum-baechle', acao: 'examinar', texto: 'Seguir pela Kaiser-Joseph-Straße', flags: ['gui-turm'], para: 'baechle' },
        ],
      },
      {
        id: 'baechle', regiao: 'de-altstadt', lugar: 'Kaiser-Joseph-Straße, junto a um Bächle', checkpoint: true,
        objetivo: 'O Herr Kowalski pisou no Bächle e está bravo. Salvar o humor do grupo.',
        ajuda: H('Todo guia de Freiburg conhece este momento.', 'A ficha da Frau Burkart tem uma lenda sobre o Bächle.', 'A lenda fala de casamento.', '"heiraten" = casar; "aus Versehen" = sem querer.', 'Conte a lenda com a frase-modelo, ou ofereça um lenço e siga.'),
        saidas: [
          ...comAjuda({ id: 'legende', acao: 'perguntar' as const, texto: 'Contar a lenda do Bächle ao Herr Kowalski', npc: 'gui-herr-kowalski', para: 'baechle', ...feito('gui-baechle'), lembra: { npc: 'gui-herr-kowalski', fato: 'gui-legende' }, desafio: desafio('falar', 'contar uma lenda curta com humor') }, 'Contar a lenda, com frase-modelo'),
          { id: 'taschentuch', acao: 'entregar', texto: 'Oferecer um lenço e seguir em frente', para: 'baechle', ...feito('gui-baechle') },
          { id: 'zum-tor', acao: 'examinar', texto: 'Seguir até o Martinstor', flags: ['gui-baechle'], para: 'tor' },
        ],
      },
      {
        id: 'tor', regiao: 'de-altstadt', lugar: 'Martinstor', checkpoint: true,
        objetivo: 'Um turista aponta a placa do McDonald\'s no portão medieval. Explicar.',
        ajuda: H('Última parada: o portão mais antigo que sobrou.', 'Há uma placa histórica no arco; a Frau Burkart também pode mostrar no celular.', 'A placa conta quando o portão aparece e o que mudou em 1901.', '"erwähnt" = mencionado; "aufgestockt" = elevado, ganhou andares.', 'Leia a placa com glosas, ou deixe a Frau Burkart mostrar.'),
        saidas: [
          ...comAjuda({ id: 'tor-schild', acao: 'ler' as const, texto: 'Ler a placa histórica no arco', para: 'tor', ...feito('gui-tor'), treina: ['investigacao'], desafio: desafio('ler', 'ler datas e o que mudou') }, 'Ler a placa com glosas'),
          { id: 'burkart-handy', acao: 'examinar', texto: 'Deixar a Frau Burkart mostrar a foto antiga no celular', npc: 'gui-burkart', para: 'tor', ...feito('gui-tor') },
          { id: 'tor-weiter', acao: 'examinar', texto: 'Dizer "boa pergunta!" e encerrar o passeio', para: 'tor', ...feito('gui-tor') },
          { id: 'tour-ende', acao: 'examinar', texto: 'Fim do passeio: o grupo aplaude', flags: ['gui-tor'], para: 'abschied' },
        ],
      },
      {
        id: 'abschied', regiao: 'de-altstadt', lugar: 'Martinstor', checkpoint: true,
        objetivo: 'O grupo deixou gorjetas. A Frau Burkart sussurra: "Gostaria de me substituir de novo?"',
        ajuda: H('O passeio deu certo.', 'Aceitar o crachá deixa você guiar outras vezes; as gorjetas podem ficar com você ou ir para ela.', 'Ninguém cobra depois.', '"Trinkgeld" = gorjeta; "Vertretung" = substituição.', 'Qualquer escolha termina a história.'),
        saidas: [
          { id: 'vertretung', acao: 'pegar', texto: 'Aceitar o crachá de guia substituto e ficar com as gorjetas (18 €)', npc: 'gui-burkart', para: 'fim', op: 'gui-destino', dar: { 'gui-ausweis': 1, euro: 18 }, lembra: { npc: 'gui-burkart', fato: 'gui-vertretung' } },
          { id: 'trinkgeld-geben', acao: 'entregar', texto: 'Dar as gorjetas à Frau Burkart para o chá de mel', npc: 'gui-burkart', para: 'fim', op: 'gui-destino', dar: { 'gui-postkarte': 1 }, lembra: { npc: 'gui-burkart', fato: 'gui-trinkgeld' } },
          { id: 'tschuess-gruppe', acao: 'examinar', texto: 'Despedir-se do grupo e ir embora', npc: 'gui-burkart', para: 'fim', op: 'gui-destino', lembra: { npc: 'gui-burkart', fato: 'gui-danke' } },
          { id: 'zettel-gui', acao: 'anotar', texto: 'Deixar um bilhete de melhoras para a Frau Burkart', para: 'fim', op: 'gui-destino' },
        ],
      },
      { id: 'fim', regiao: 'de-altstadt', lugar: 'Altstadt de Freiburg', objetivo: 'Vinte pessoas vão contar em casa o que você mostrou.', saidas: [] },
    ],
  }
}

const V = (x: PilotLine['nivel']['A0']) => x

export const GUIA_LINES: PilotLine[] = [
  {
    id: 'burkart-stimme', npc: 'gui-burkart', lingua: 'de', modalidade: 'ouvir', cena: 'rouca, sussurrando, com cachecol até o nariz, aflita mas rindo de si mesma',
    nivel: {
      A0: V({ fala: 'Hallo… keine Stimme. Bitte führen Sie die Gruppe! Hier sind meine Karten.', glosa: 'Olá… sem voz. Por favor, conduza o grupo! Aqui estão as minhas fichas.', ensina: ['de.A1.guia', 'de.A0.saudar'], pergunta: 'O que ela pede?',
        opcoes: ['Que você conduza o grupo com as fichas dela', 'Que você chame um médico para ela', 'Que você entre no grupo como turista'], certa: 0,
        porque: ['Isso: "keine Stimme" e "Bitte führen Sie die Gruppe".', 'Ela não pede médico ("Arzt"): pede que você guie.', '"führen" = conduzir: você vai na frente, não como turista.'] }),
      B1: V({ fala: 'Entschuldigung, ich bin total heiser, gestern noch beim Chor gesungen. Die Gruppe kommt gleich, zwanzig Leute aus Hamburg. Könnten Sie die Führung übernehmen? Auf den Karten steht alles, ich laufe mit und zeige, wo es langgeht.', glosa: 'Desculpe, estou totalmente rouca, ontem ainda cantei no coral. O grupo já vem, vinte pessoas de Hamburgo. Você poderia assumir o passeio? Nas fichas está tudo, eu vou junto e mostro o caminho.', ensina: ['de.A1.guia', 'de.B1.relato'], pergunta: 'O que aconteceu e como ela vai ajudar?',
        opcoes: ['Cantou no coral e ficou rouca; vai junto mostrando o caminho, com as fichas', 'Cantou no coral e ficou rouca; vai para casa e deixa as fichas', 'Ficou doente de gripe; vai junto mostrando o caminho, com as fichas'], certa: 0,
        porque: ['Isso: "beim Chor gesungen", "heiser" e "ich laufe mit und zeige, wo es langgeht".', '"ich laufe mit" = eu vou junto; ela não vai para casa.', 'Ela fala de coral ("Chor"), não de gripe.'] }),
    },
  },
  {
    id: 'karten-lesen', lingua: 'de', modalidade: 'ler', cena: 'letra grande no caderno, sublinhada duas vezes',
    nivel: {
      A0: V({ fala: 'Ich habe keine Stimme! Bitte: Führung machen. Münster, Bächle, Martinstor. Danke!!', glosa: 'Estou sem voz! Por favor: fazer o passeio. Münster, Bächle, Martinstor. Obrigada!!', ensina: ['de.A1.guia', 'de.A2.recado'], pergunta: 'O que ela pede e qual é o roteiro?',
        opcoes: ['Fazer o passeio: Münster, Bächle, Martinstor', 'Fazer o passeio: só o Münster', 'Cancelar o passeio'], certa: 0,
        porque: ['Isso: "Führung machen" e as três paradas.', 'São três paradas, não só o Münster.', 'Ela pede para fazer ("machen"), não cancelar.'] }),
      B1: V({ fala: 'Stimme weg (Chor!). Können Sie übernehmen? Route: Münster → Bächle in der Kaiser-Joseph-Straße → Martinstor. Ca. 60 Min. Alles Wichtige steht auf den Karten. Ich bleibe dabei.', glosa: 'Voz sumiu (coral!). Você pode assumir? Roteiro: Münster → Bächle na Kaiser-Joseph-Straße → Martinstor. Uns 60 min. Tudo o que importa está nas fichas. Eu fico junto.', ensina: ['de.A1.guia', 'de.A2.recado'], pergunta: 'Quanto tempo dura, e ela fica?',
        opcoes: ['Uns 60 minutos; ela fica junto', 'Uns 60 minutos; ela vai embora', 'Uns 16 minutos; ela fica junto'], certa: 0,
        porque: ['Isso: "Ca. 60 Min." e "Ich bleibe dabei".', '"Ich bleibe dabei" = eu fico junto.', '60, não 16 ("sechzehn").'] }),
    },
  },
  {
    id: 'turm-frage', lingua: 'de', modalidade: 'falar', cena: 'vinte pessoas olhando para cima, uma senhora com a mão sobre os olhos',
    nivel: {
      A0: V({ fala: 'Eine Frau fragt: „Wie hoch ist der Turm?“ Auf der Karte: 116 Meter.', glosa: 'Uma senhora pergunta: "Qual a altura da torre?" Na ficha: 116 metros.', ensina: ['de.A1.guia', 'de.A2.comparar'], pergunta: 'Responda.',
        opcoes: ['Der Turm ist 116 Meter hoch.', 'Der Turm ist 16 Meter hoch.', 'Der Turm ist 116 Meter alt.'], certa: 0,
        porque: ['Isso: "116 Meter hoch".', '16 seria uma casa, não uma torre de catedral.', 'Altura é "hoch"; "alt" é idade.'],
        opcoesGlosa: ['A torre tem 116 metros de altura.', 'A torre tem 16 metros de altura.', 'A torre tem 116 metros de idade.'] }),
      B1: V({ fala: 'Eine Dame aus der Gruppe: „Wie hoch ist der Turm eigentlich, und kann man rauf?“ Karte: 116 m · Aussichtsplattform auf ca. 80 m.', glosa: 'Uma senhora do grupo: "Qual a altura da torre, afinal, e dá para subir?" Ficha: 116 m · mirante a uns 80 m.', ensina: ['de.A1.guia', 'de.A2.comparar'], pergunta: 'Responda as duas perguntas.',
        opcoes: ['116 Meter. Und ja, man kann rauf: Die Aussichtsplattform ist auf etwa 80 Metern.', '116 Meter. Und ja, man kann rauf: Die Aussichtsplattform ist ganz oben, auf 116 Metern.', '80 Meter. Und ja, man kann rauf bis ganz oben.'], certa: 0,
        porque: ['Isso: a torre tem 116 m e o mirante fica a uns 80 m.', 'O mirante não é no topo: fica a uns 80 m.', '80 m é o mirante; a torre inteira tem 116.'],
        opcoesGlosa: ['116 metros. E sim, dá para subir: o mirante fica a uns 80 metros.', '116 metros. E sim, dá para subir: o mirante fica no topo, a 116 metros.', '80 metros. E sim, dá para subir até o topo.'] }),
    },
  },
  {
    id: 'legende', npc: 'gui-herr-kowalski', lingua: 'de', modalidade: 'falar', cena: 'pé encharcado, sapato na mão, entre bravo e envergonhado',
    nivel: {
      A0: V({ fala: 'Herr Kowalski: „Mein Fuß ist nass! Was ist das hier?!“', glosa: 'Herr Kowalski: "Meu pé está molhado! O que é isto aqui?!"', ensina: ['de.A1.guia', 'de.A1.antigamente'], pergunta: 'Conte a lenda, com bom humor.',
        opcoes: ['Das ist ein Bächle. Die Legende sagt: Sie heiraten jetzt einen Freiburger!', 'Das ist ein Bächle. Die Legende sagt: Sie müssen jetzt zahlen!', 'Das ist ein Bächle. Bitte nicht trinken!'], certa: 0,
        porque: ['Isso: a lenda diz que quem pisa no Bächle casa com alguém de Freiburg.', 'Não há multa na lenda: é sobre casamento.', 'Verdade que não se bebe, mas não salva o humor dele.'],
        opcoesGlosa: ['Isto é um Bächle. A lenda diz: agora o senhor vai casar com alguém de Freiburg!', 'Isto é um Bächle. A lenda diz: agora o senhor tem que pagar!', 'Isto é um Bächle. Por favor, não beba!'] }),
      B1: V({ fala: 'Herr Kowalski, den Schuh in der Hand: „Wer baut denn bitte Wasserrinnen mitten in die Fußgängerzone?!“ Die Gruppe lacht.', glosa: 'Herr Kowalski, com o sapato na mão: "Quem é que constrói canaletas de água no meio da rua de pedestres?!" O grupo ri.', ensina: ['de.A1.antigamente', 'de.A1.guia'], pergunta: 'Explique para que serviam e conte a lenda.',
        opcoes: ['Die Bächle gab es schon im Mittelalter, für Löschwasser. Und die Legende sagt: Wer aus Versehen hineintritt, heiratet einen Freiburger!', 'Die Bächle sind neu, für Touristen. Und die Legende sagt: Wer hineintritt, hat sieben Jahre Pech!', 'Die Bächle gab es schon im Mittelalter, für Löschwasser. Aber das ist Ihr Problem.'], certa: 0,
        porque: ['Isso: água para apagar incêndios na Idade Média ("Löschwasser") e a lenda do casamento.', 'Eles são medievais, e a lenda é de casamento, não de azar.', 'A informação está certa, mas o tom estraga o passeio.'],
        opcoesGlosa: ['Os Bächle já existiam na Idade Média, como água para apagar incêndios. E a lenda diz: quem pisa sem querer casa com alguém de Freiburg!', 'Os Bächle são novos, para turistas. E a lenda diz: quem pisa tem sete anos de azar!', 'Os Bächle já existiam na Idade Média, como água para apagar incêndios. Mas isso é problema seu.'] }),
    },
  },
  {
    id: 'tor-schild', lingua: 'de', modalidade: 'ler', cena: 'placa de bronze gasta, presa no arco, bem ao lado da placa discreta da lanchonete',
    nivel: {
      A0: V({ fala: 'Martinstor · erwähnt 1238 · 1901: höher gebaut, 60 Meter', glosa: 'Martinstor · mencionado em 1238 · 1901: construído mais alto, 60 metros', ensina: ['de.A1.antigamente', 'de.A1.guia'], pergunta: 'O que a placa diz?',
        opcoes: ['Aparece em 1238; em 1901 ficou mais alto, com 60 metros', 'Foi construído em 1901 com 60 metros', 'Aparece em 1238; em 1901 foi demolido'], certa: 0,
        porque: ['Isso: "erwähnt 1238" e "1901: höher gebaut, 60 Meter".', 'Em 1901 ele foi elevado ("höher gebaut"); já existia desde 1238.', '"höher gebaut" = construído mais alto, não demolido.'] }),
      B1: V({ fala: 'Martinstor. Erstmals 1238 als „Porta Sancti Martini“ urkundlich erwähnt. 1901 von 22 auf 60 Meter aufgestockt; dabei entstand der westliche Durchgang. Heute befindet sich dort ein Schnellrestaurant, dessen Schild auf Wunsch des Gemeinderats in gedeckten Farben gehalten ist.', glosa: 'Martinstor. Mencionado pela primeira vez em documento em 1238 como "Porta Sancti Martini". Em 1901 foi elevado de 22 para 60 metros; nessa obra surgiu a passagem oeste. Hoje fica ali uma lanchonete, cuja placa, a pedido da câmara municipal, tem cores discretas.', ensina: ['de.A1.antigamente', 'de.A1.guia'], pergunta: 'Por que a placa da lanchonete é tão discreta?',
        opcoes: ['A câmara municipal pediu cores discretas', 'A lanchonete quis economizar na placa', 'A placa é de 1238'], certa: 0,
        porque: ['Isso: "auf Wunsch des Gemeinderats in gedeckten Farben".', 'O motivo foi o pedido da câmara ("Gemeinderat").', '1238 é a primeira menção do portão, não a placa.'] }),
    },
  },
]

export const guiaLineFor = (edgeId: string): PilotLine | undefined => GUIA_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))

export const GUIA_PACK: StoryPack = {
  id: 'guia', items: GUIA_ITEMS, npcs: GUIA_NPCS,
  diario: [{ id: GUIA_ID, nome: 'Guia por uma tarde' }],
  fatos: GUIA_FATOS, memoria: GUIA_MEMORIA,
  story: id => id === GUIA_ID ? { id, def: guiaQuest(), lineFor: guiaLineFor, fim: 'O crachá, o postal ou só a lembrança ficam com você. Com o crachá, você pode guiar de novo: a Frau Burkart avisa.' } : null,
}
