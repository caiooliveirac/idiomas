// Frente "casa, imóveis e patrimônio" (DC-12): o primeiro negócio do jogador. Depois de se mudar, você
// continua com o contrato do quarto na WG de Herdern e pode sublocá-lo (Zwischenmiete, coisa muito de
// Freiburg, cidade de estudantes). Atividade que vale para quem já fala alemão: escrever um bom anúncio,
// separar candidato confiável de festeiro e de golpista, e viver com a escolha.
// - Paula (estudante de medicina, tranquila) paga menos, mas todo dia;
// - Timo (DJ, paga em dinheiro) paga mais, mas esquece um dia em cada três;
// - "Mr. Smith" faz o golpe do pagamento a mais: quem devolve a "diferença" perde 10 € de verdade.
// A renda (casa.ts, aluguelDoDia) só entra nos dias em que você joga e só enquanto você mora em outro lugar.
import type { ItemDef } from '../items'
import type { QuestDef } from '../quest'
import type { PilotLine } from '../pilotLines'
import type { Npc, StoryPack } from '../stories'

export const UNTERMIETE_ID = 'casa-untermiete'

export const UNTERMIETE_NPCS: Record<string, Npc> = {
  'casa-paula': { nome: 'Paula', papel: 'estudante de medicina, candidata ao seu quarto', lingua: 'de' },
  'casa-timo': { nome: 'Timo', papel: 'DJ, candidato ao seu quarto', lingua: 'de' },
}

export const UNTERMIETE_ITEMS: ItemDef[] = [
  { id: 'casa-vertrag-paula', kind: 'documento', nome: 'Untermietvertrag mit Paula', glosa: 'contrato de sublocação com a Paula', origem: 'casa-paula', usos: ['casa'], raridade: 'comum', protegido: true, unico: true },
  { id: 'casa-vertrag-timo', kind: 'documento', nome: 'Untermietvertrag mit Timo', glosa: 'contrato de sublocação com o Timo', origem: 'casa-timo', usos: ['casa'], raridade: 'comum', protegido: true, unico: true },
]

export const UNTERMIETE_FATOS: Record<string, string> = {
  'casa-inserat': 'pôr o anúncio do quarto', 'casa-leu-paula': 'ler a mensagem da Paula', 'casa-leu-timo': 'ler a mensagem do Timo',
  'casa-leu-smith': 'ler a mensagem do "Mr. Smith"', 'casa-smith-visto': 'você já sabe que é golpe',
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]
const desafio = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'de', modalidade, alvo })
function comAjuda<T extends { id: string; texto: string }>(e: T, texto: string): [T, T & { assistida: true }] {
  return [e, { ...e, id: `${e.id}-ajuda`, texto, assistida: true }]
}
const R = 'de-altstadt'
const voltar = (id: string) => ({ id, acao: 'anotar' as const, texto: 'Voltar às mensagens', para: 'postfach' })

export function untermieteQuest(): QuestDef {
  return {
    id: UNTERMIETE_ID, version: 1, titulo: 'Sublocar o quarto da WG', casa: R, inicio: 'inserat', fins: ['fim-paula', 'fim-timo'],
    nos: [
      {
        id: 'inserat', regiao: R, lugar: 'seu quarto na WG de Herdern',
        objetivo: 'Você continua com o contrato do quarto. Escreva o anúncio para sublocá-lo enquanto mora no apartamento novo.',
        ajuda: H('Um anúncio curto: o que é, tamanho, preço, desde quando.', 'O quadro de avisos da universidade e o site de WGs.', 'Você oferece o quarto: "frei", não "gesucht".', '"Zwischenmiete" = sublocação por um tempo; "inkl." = incluído.', 'Use a frase-modelo.'),
        saidas: comAjuda({ id: 'inserat-schreiben', acao: 'anotar' as const, texto: 'Escrever o anúncio', para: 'postfach', marca: ['casa-inserat'], desafio: desafio('falar', 'escrever um anúncio que diz o que você oferece') }, 'Escrever o anúncio, com frase-modelo'),
      },
      {
        id: 'postfach', regiao: R, lugar: 'sua caixa de mensagens', checkpoint: true,
        objetivo: 'Chegaram três respostas. Leia, escolha quem visita o quarto, e cuidado com quem parece bom demais.',
        ajuda: H('Três candidatos; cada um tem um porém.', 'As mensagens estão na caixa de entrada.', 'Veja quem paga como, quando está em casa e quem pede dinheiro de volta.', '"ruhig" = tranquila; "bar" = em dinheiro; "zurück" = de volta.', 'Leia a Paula com glosas e convide-a.'),
        saidas: [
          ...comAjuda({ id: 'mail-paula', acao: 'ler' as const, texto: 'Ler a mensagem da Paula', para: 'postfach', sem: ['casa-leu-paula'], marca: ['casa-leu-paula'], desafio: desafio('ler', 'entender quem é e o que oferece') }, 'Ler a Paula, com glosas'),
          ...comAjuda({ id: 'mail-timo', acao: 'ler' as const, texto: 'Ler a mensagem do Timo', para: 'postfach', sem: ['casa-leu-timo'], marca: ['casa-leu-timo'], desafio: desafio('ler', 'perceber o estilo de vida e como paga') }, 'Ler o Timo, com glosas'),
          ...comAjuda({ id: 'mail-smith', acao: 'ler' as const, texto: 'Ler a mensagem do "Mr. Smith"', para: 'postfach', sem: ['casa-leu-smith'], marca: ['casa-leu-smith'], treina: ['investigacao'], desafio: desafio('ler', 'achar o que não fecha') }, 'Ler o "Mr. Smith", com glosas'),
          { id: 'paula-einladen', acao: 'perguntar', texto: 'Convidar a Paula para ver o quarto', para: 'paula', flags: ['casa-leu-paula'] },
          { id: 'timo-einladen', acao: 'perguntar', texto: 'Convidar o Timo para ver o quarto', para: 'timo', flags: ['casa-leu-timo'] },
          { id: 'smith-antworten', acao: 'perguntar', texto: 'Aceitar o "Mr. Smith", que já mandou o dinheiro', para: 'smith', flags: ['casa-leu-smith'], sem: ['casa-smith-visto'] },
        ],
      },
      {
        id: 'smith', regiao: R, lugar: 'seu extrato do banco',
        objetivo: 'O "Mr. Smith" diz que mandou dinheiro a mais e pede a diferença de volta, logo.',
        ajuda: H('Antes de mandar qualquer coisa, veja se o dinheiro dele chegou de verdade.', 'Está tudo no e-mail e no extrato.', 'Ele tem pressa e quer a devolução por um serviço de remessa.', '"bevor" = antes que; "noch nicht" = ainda não.', 'Leia com glosas: o dinheiro não chegou. É golpe.'),
        saidas: [
          ...comAjuda({ id: 'smith-pruefen', acao: 'ler' as const, texto: 'Conferir o e-mail e o extrato', para: 'postfach', marca: ['casa-smith-visto'], treina: ['investigacao'], desafio: desafio('ler', 'reconhecer o golpe do pagamento a mais') }, 'Conferir, com glosas'),
          { id: 'smith-zahlen', acao: 'entregar', texto: 'Mandar logo os 10 € da "diferença"', para: 'postfach', op: 'casa-smith', tomar: { euro: 10 }, marca: ['casa-smith-visto', 'casa-caiu-smith'], treina: [] },
        ],
      },
      {
        id: 'paula', regiao: R, lugar: 'seu quarto na WG de Herdern',
        objetivo: 'A Paula veio ver o quarto. Entender o que ela propõe.',
        ajuda: H('Ela gostou; preste atenção em como ela quer pagar a caução.', 'Ela está na porta do quarto.', 'Ela fala de duas parcelas.', '"in zwei Raten" = em duas parcelas; "Monatsende" = fim do mês.', 'Ouça com legenda e feche o contrato.'),
        saidas: [
          ...comAjuda({ id: 'paula-besuch', acao: 'ouvir' as const, texto: 'Ouvir a Paula e fechar o contrato', npc: 'casa-paula', para: 'fim-paula', op: 'casa-untermieter-paula', dar: { 'casa-vertrag-paula': 1 }, desafio: desafio('ouvir', 'entender a proposta de pagamento') }, 'Ouvir a Paula, com legenda'),
          voltar('paula-zurueck'),
        ],
      },
      {
        id: 'timo', regiao: R, lugar: 'seu quarto na WG de Herdern',
        objetivo: 'O Timo veio ver o quarto. Entender o que ele oferece e o que vem junto.',
        ajuda: H('Ele oferece mais dinheiro; veja o que vem junto.', 'Ele está na porta, com fones no pescoço.', 'Ele fala de dinheiro em espécie e de horários.', '"bar" = em dinheiro vivo; "erst morgens" = só de manhã.', 'Ouça com legenda e decida.'),
        saidas: [
          ...comAjuda({ id: 'timo-besuch', acao: 'ouvir' as const, texto: 'Ouvir o Timo e fechar o contrato', npc: 'casa-timo', para: 'fim-timo', op: 'casa-untermieter-timo', dar: { 'casa-vertrag-timo': 1 }, desafio: desafio('ouvir', 'entender a oferta e o que vem junto') }, 'Ouvir o Timo, com legenda'),
          voltar('timo-zurueck'),
        ],
      },
      { id: 'fim-paula', regiao: R, lugar: 'seu quarto na WG', objetivo: 'A Paula se mudou. Ela paga pouco, mas todo dia: receba na aba Casa.', saidas: [] },
      { id: 'fim-timo', regiao: R, lugar: 'seu quarto na WG', objetivo: 'O Timo se mudou. Paga bem, quando lembra: receba na aba Casa.', saidas: [] },
    ],
  }
}

const V = (x: PilotLine['nivel']['A0']) => x

export const UNTERMIETE_LINES: PilotLine[] = [
  {
    id: 'inserat-schreiben', lingua: 'de', modalidade: 'falar', cena: 'você escrevendo o anúncio no celular',
    nivel: {
      A0: V({ fala: 'Ihr Zimmer: 15 m², 350 Euro im Monat, alles inklusive. Es ist ab sofort frei.', glosa: 'Seu quarto: 15 m², 350 euros por mês, tudo incluído. Está livre já.', ensina: ['de.A1.moradia'], pergunta: 'Escolha o anúncio certo.',
        opcoes: ['Zimmer frei! 15 m², 350 Euro warm, ab sofort.', 'Zimmer gesucht! 15 m², 350 Euro warm, ab sofort.', 'Zimmer frei! 15 m², 350 Euro kalt, ab sofort.'], certa: 0,
        porque: ['Isso: "frei" = livre, você oferece; "warm" = tudo incluído.', '"gesucht" = procura-se: seria você procurando um quarto.', '"kalt" = sem as despesas, mas o seu preço inclui tudo ("warm").'],
        opcoesGlosa: ['Quarto livre! 15 m², 350 euros com tudo, já.', 'Procura-se quarto! 15 m², 350 euros com tudo, já.', 'Quarto livre! 15 m², 350 euros sem despesas, já.'] }),
      B1: V({ fala: 'Sie möchten Ihr Zimmer für sechs Monate untervermieten, mit Internet, und nur an Nichtraucher.', glosa: 'Você quer sublocar por seis meses, com internet incluída, e não quer fumante.', ensina: ['de.B1.sublocar'], pergunta: 'Qual anúncio diz exatamente isso?',
        opcoes: ['WG-Zimmer zur Zwischenmiete, 15 m², 350 € warm inkl. Internet, befristet auf 6 Monate. Nur an Nichtraucher.', 'WG-Zimmer zur Zwischenmiete, 15 m², 350 € warm zzgl. Internet, befristet auf 6 Monate. Nur an Nichtraucher.', 'WG-Zimmer zur Zwischenmiete, 15 m², 350 € warm inkl. Internet, unbefristet. Nur an Nichtraucher.'], certa: 0,
        porque: ['Isso: "inkl." = incluído; "befristet auf 6 Monate" = por seis meses.', '"zzgl." (zuzüglich) = mais, à parte: a internet seria cobrada por fora.', '"unbefristet" = sem prazo; você quer por seis meses ("befristet").'],
        opcoesGlosa: ['Quarto em WG para sublocação, 15 m², 350 € com tudo, internet incluída, por 6 meses. Só para não fumantes.', 'Quarto em WG para sublocação, 15 m², 350 € com tudo, internet à parte, por 6 meses. Só para não fumantes.', 'Quarto em WG para sublocação, 15 m², 350 € com tudo, internet incluída, sem prazo. Só para não fumantes.'] }),
    },
  },
  {
    id: 'mail-paula', lingua: 'de', modalidade: 'ler', cena: 'mensagem educada, com foto sorrindo',
    nivel: {
      A0: V({ fala: 'Hallo! Ich bin Paula, 23, ich studiere Medizin. Ich bin ruhig und rauche nicht. Kann ich das Zimmer am Samstag sehen?', glosa: 'Olá! Sou a Paula, 23 anos, estudo medicina. Sou tranquila e não fumo. Posso ver o quarto no sábado?', ensina: ['de.A0.saudar', 'de.A1.moradia'], pergunta: 'Quem é a Paula?',
        opcoes: ['Estudante de medicina, tranquila, não fuma, quer ver no sábado', 'Estudante de medicina, tranquila, fuma, quer ver no sábado', 'Médica formada, tranquila, quer ver no domingo'], certa: 0,
        porque: ['Isso: "studiere Medizin", "ruhig", "rauche nicht", "am Samstag".', '"rauche nicht" = não fumo.', '"ich studiere" = estudo, ainda não é médica; e "Samstag" = sábado.'] }),
      B1: V({ fala: 'Hallo, ich heiße Paula und mache gerade mein Praktisches Jahr an der Uniklinik. Ich bin viel im Dienst und brauche vor allem Ruhe. Meine Eltern würden eine Bürgschaft übernehmen. Hätten Sie am Samstag Zeit für eine Besichtigung?', glosa: 'Olá, meu nome é Paula e estou fazendo o internato no hospital universitário. Fico muito de plantão e preciso sobretudo de sossego. Meus pais assumiriam uma fiança. Você teria tempo no sábado para uma visita?', ensina: ['de.B1.sublocar'], pergunta: 'O que ela oferece como garantia?',
        opcoes: ['Os pais dela como fiadores', 'Três meses adiantados', 'Uma carta do hospital'], certa: 0,
        porque: ['Isso: "Meine Eltern würden eine Bürgschaft übernehmen" = os pais seriam fiadores.', 'Ela não fala em pagar adiantado.', 'O hospital ("Uniklinik") é onde ela trabalha, não a garantia.'] }),
    },
  },
  {
    id: 'mail-timo', lingua: 'de', modalidade: 'ler', cena: 'mensagem cheia de emojis',
    nivel: {
      A0: V({ fala: 'Hey! Ich bin Timo. Ich will das Zimmer! Ich zahle 400 Euro, bar. Am Wochenende mache ich gern Partys.', glosa: 'E aí! Sou o Timo. Quero o quarto! Pago 400 euros, em dinheiro. No fim de semana gosto de dar festas.', ensina: ['de.A1.moradia', 'de.A0.preco'], pergunta: 'O que o Timo oferece, e qual é o porém?',
        opcoes: ['Paga mais (400 €, em dinheiro), mas faz festa no fim de semana', 'Paga menos (40 €), e faz festa no fim de semana', 'Paga mais (400 €), e quer silêncio no fim de semana'], certa: 0,
        porque: ['Isso: "400 Euro, bar" e "Am Wochenende mache ich gern Partys".', '"vierhundert" = 400, mais que os 350 pedidos.', '"Partys" = festas, o contrário de silêncio.'] }),
      B1: V({ fala: 'Moin! Ich lege am Wochenende in Clubs auf und komme oft erst morgens um fünf nach Hause. Dafür zahle ich 400 € statt 350 €, bar auf die Hand. Manchmal vergesse ich ein Datum, aber das Geld kommt immer.', glosa: 'Oi! Toco em clubes no fim de semana e muitas vezes só chego em casa às cinco da manhã. Em troca pago 400 € em vez de 350 €, em dinheiro na mão. Às vezes esqueço uma data, mas o dinheiro sempre chega.', ensina: ['de.A1.moradia', 'de.B1.sublocar'], pergunta: 'Qual é o risco com o Timo?',
        opcoes: ['Ele paga mais, mas às vezes atrasa, e chega de madrugada', 'Ele paga mais e nunca atrasa', 'Ele paga menos, mas é pontual'], certa: 0,
        porque: ['Isso: "statt 350 €" e "Manchmal vergesse ich ein Datum", "erst morgens um fünf".', '"Manchmal vergesse ich ein Datum" = às vezes esqueço uma data.', '"400 € statt 350 €" = 400 em vez de 350: ele paga mais.'] }),
    },
  },
  {
    id: 'mail-smith', lingua: 'de', modalidade: 'ler', cena: 'mensagem formal demais, assinatura estrangeira',
    nivel: {
      A0: V({ fala: 'Hello! Ich bin in London. Ich nehme das Zimmer, ohne Besichtigung. Ich schicke heute 700 Euro.', glosa: 'Hello! Estou em Londres. Fico com o quarto, sem visita. Mando hoje 700 euros.', ensina: ['de.A0.preco'], pergunta: 'O que é estranho?',
        opcoes: ['Ele não quer ver o quarto e manda o dobro do preço', 'Ele quer ver o quarto amanhã', 'Ele manda menos que o preço'], certa: 0,
        porque: ['Isso: "ohne Besichtigung" (sem visita) e 700 € num quarto de 350 €.', 'Ele está em Londres e não quer visita ("ohne Besichtigung").', '700 é o dobro de 350, não menos.'] }),
      B1: V({ fala: 'Dear Sir or Madam, ich bin Ingenieur und arbeite noch in London. Das Zimmer nehme ich ohne Besichtigung. Mein Arbeitgeber überweist Ihnen heute die Miete; sollte es zu viel sein, senden Sie mir bitte die Differenz per Western Union zurück.', glosa: 'Prezados, sou engenheiro e ainda trabalho em Londres. Fico com o quarto sem visita. Meu empregador transfere hoje o aluguel; se for demais, por favor me mande a diferença de volta pela Western Union.', ensina: ['de.B1.sublocar', 'de.A2.anuncio'], pergunta: 'Por que desconfiar?',
        opcoes: ['Sem visita, "pagamento a mais" e devolução por remessa: o golpe clássico', 'Porque ele é engenheiro', 'Porque o empregador paga o aluguel'], certa: 0,
        porque: ['Isso: "ohne Besichtigung", "zu viel" e "die Differenz … zurück".', 'A profissão não é o problema.', 'Empresa pagar aluguel acontece; o golpe é pedir a diferença de volta.'] }),
    },
  },
  {
    id: 'smith-pruefen', lingua: 'de', modalidade: 'ler', cena: 'e-mail com pressa e o extrato do banco ao lado',
    nivel: {
      A0: V({ fala: 'E-Mail: „Ich habe 700 Euro geschickt. Bitte schicken Sie mir 350 Euro zurück. Schnell!“ Kontoauszug: 0 Euro.', glosa: 'E-mail: "Mandei 700 euros. Por favor, me mande 350 euros de volta. Rápido!" Extrato: 0 euro.', ensina: ['de.A0.preco'], pergunta: 'O que o extrato mostra?',
        opcoes: ['Que o dinheiro dele não chegou', 'Que chegaram 700 euros', 'Que chegaram 350 euros'], certa: 0,
        porque: ['Isso: "Kontoauszug: 0 Euro" = nada chegou. É golpe.', 'O extrato ("Kontoauszug") mostra 0.', 'Nada chegou: o extrato está em 0.'] }),
      B1: V({ fala: 'E-Mail: „Leider wurden versehentlich 700 € statt 350 € angewiesen. Bitte senden Sie mir die Differenz noch heute zurück, bevor die Bank die Überweisung storniert.“ Kontoauszug: Eingang ausstehend.', glosa: 'E-mail: "Infelizmente foram ordenados por engano 700 € em vez de 350 €. Por favor, me mande a diferença ainda hoje, antes que o banco estorne a transferência." Extrato: entrada pendente.', ensina: ['de.B1.sublocar'], pergunta: 'Por que não devolver nada?',
        opcoes: ['O dinheiro ainda não entrou e pode ser estornado; a "diferença" sairia do seu bolso', 'Porque o banco já estornou os 700 €', 'Porque ele pediu em libras'], certa: 0,
        porque: ['Isso: "Eingang ausstehend" = entrada pendente; "storniert" = estornada.', 'Ainda não houve estorno: a entrada está pendente ("ausstehend").', 'Ele pede euros ("700 €").'] }),
    },
  },
  {
    id: 'paula-besuch', npc: 'casa-paula', lingua: 'de', modalidade: 'ouvir', cena: 'animada, olhando pela janela, um pouco tímida para falar de dinheiro',
    nivel: {
      A0: V({ fala: 'Das Zimmer ist schön! Ich nehme es. Die Miete zahle ich jeden Monat am Ersten.', glosa: 'O quarto é bonito! Fico com ele. O aluguel eu pago todo mês no dia primeiro.', ensina: ['de.A1.moradia'], pergunta: 'Quando ela paga?',
        opcoes: ['Todo mês, no dia primeiro', 'Todo mês, no fim do mês', 'Só no primeiro mês'], certa: 0,
        porque: ['Isso: "jeden Monat am Ersten".', '"am Ersten" = no dia primeiro.', '"jeden Monat" = todo mês.'] }),
      B1: V({ fala: 'Mir gefällt das Zimmer sehr, vor allem das Licht. Die Kaution könnte ich in zwei Raten zahlen, wenn das für Sie in Ordnung ist – die erste sofort, die zweite am Monatsende.', glosa: 'Gostei muito do quarto, principalmente da luz. A caução eu poderia pagar em duas parcelas, se para você estiver tudo bem: a primeira já, a segunda no fim do mês.', ensina: ['de.A2.anuncio'], pergunta: 'O que ela propõe?',
        opcoes: ['Pagar a caução em duas parcelas: agora e no fim do mês', 'Pagar o aluguel em duas parcelas por mês', 'Não pagar caução'], certa: 0,
        porque: ['Isso: "Die Kaution … in zwei Raten", "sofort" e "am Monatsende".', 'É a caução ("Kaution"), não o aluguel.', 'Ela paga a caução, só que em duas vezes.'] }),
    },
  },
  {
    id: 'timo-besuch', npc: 'casa-timo', lingua: 'de', modalidade: 'ouvir', cena: 'despojado, simpático, já mexendo nas caixas de som',
    nivel: {
      A0: V({ fala: 'Cool! Ich nehme das Zimmer. Hier sind 400 Euro, bar. Meine Boxen sind groß, aber ich bin nett!', glosa: 'Legal! Fico com o quarto. Aqui estão 400 euros, em dinheiro. Minhas caixas de som são grandes, mas eu sou gente boa!', ensina: ['de.A0.preco', 'de.A1.moradia'], pergunta: 'O que vem junto com o Timo?',
        opcoes: ['Caixas de som grandes', 'Um cachorro grande', 'Uma bicicleta grande'], certa: 0,
        porque: ['Isso: "Meine Boxen sind groß".', 'Não fala de cachorro ("Hund").', 'Não fala de bicicleta ("Fahrrad").'] }),
      B1: V({ fala: 'Passt perfekt! Die Miete gebe ich Ihnen immer bar, meistens pünktlich – wenn ich auf Tour bin, kann es mal ein paar Tage später werden. Und keine Sorge, die Nachbarn mögen mich eigentlich.', glosa: 'Perfeito! O aluguel eu te dou sempre em dinheiro, quase sempre em dia; quando estou em turnê, pode atrasar uns dias. E fica tranquilo, os vizinhos até gostam de mim.', ensina: ['de.B1.sublocar'], pergunta: 'O que ele avisa?',
        opcoes: ['Quando está em turnê, o aluguel pode atrasar uns dias', 'Que nunca atrasa', 'Que os vizinhos já reclamaram'], certa: 0,
        porque: ['Isso: "wenn ich auf Tour bin, kann es mal ein paar Tage später werden".', '"meistens pünktlich" = quase sempre em dia, não sempre.', 'Ele diz o contrário: "die Nachbarn mögen mich".'] }),
    },
  },
]

export const untermieteLineFor = (edgeId: string): PilotLine | undefined => UNTERMIETE_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))

export const untermietePack: StoryPack = {
  id: 'casa-untermiete', items: UNTERMIETE_ITEMS, npcs: UNTERMIETE_NPCS,
  diario: [{ id: UNTERMIETE_ID, nome: 'Sublocar o quarto da WG' }],
  fatos: UNTERMIETE_FATOS,
  story: id => id === UNTERMIETE_ID ? { id, def: untermieteQuest(), lineFor: untermieteLineFor, fim: 'O contrato está na sua Bolsa. Enquanto você mora em outro lugar, receba o aluguel do quarto na aba Casa, um dia de cada vez.' } : null,
}
