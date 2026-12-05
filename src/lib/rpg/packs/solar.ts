// Profissão como universo (direção criativa §6): um dia de ajudante no laboratório solar da universidade.
// A profissão chega pelo que se faz nela: um módulo do campo de testes no telhado rende menos que os
// vizinhos; ler os valores, olhar o módulo, ouvir o que aconteceu na semana, achar a causa, limpar do
// jeito certo, medir de novo e explicar a um visitante se energia solar vale a pena. No fim, a Dr. Hartmann
// oferece a vaga de ajudante (Hiwi), o módulo velho de testes para a sua varanda, ou só um obrigado.
// Cada passo tem mais de uma rota (ouvir ou ler, duas pistas que se cruzam, Investigação como atalho,
// instruções ou manual) e nenhuma exige skill, evento ou dinheiro.
// Fatos reais: Freiburg é cidade de pesquisa em energia solar; o bairro Vauban tem a Solarsiedlung e o
// Heliotrop, casa que gira atrás do sol; "Balkonkraftwerk" é o módulo de varanda comum na Alemanha;
// módulo sujo se limpa com água e escova macia, sem detergente, de manhã cedo (vidro frio).
// Ficção: a Dr. Hartmann, o laboratório e os números do módulo B7.
import type { ItemDef } from '../items'
import type { QuestDef } from '../quest'
import type { PilotLine } from '../pilotLines'
import type { Fala, Npc, StoryPack } from '../stories'

export const SOLAR_ID = 'sol-labor'

export const SOLAR_NPCS: Record<string, Npc> = {
  'sol-hartmann': { nome: 'Dr. Hartmann', papel: 'pesquisadora de energia solar da universidade', lingua: 'de' },
}

export const SOLAR_ITEMS: ItemDef[] = [
  { id: 'sol-messprotokoll', kind: 'documento', nome: 'Messprotokoll B7', glosa: 'a folha de medição do módulo B7, antes e depois da limpeza', origem: 'sol-hartmann', usos: [], raridade: 'comum', unico: true },
  { id: 'sol-ausweis', kind: 'documento', nome: 'Hiwi-Ausweis', glosa: 'o crachá de ajudante do laboratório solar', origem: 'sol-hartmann', usos: [], raridade: 'raro', unico: true },
  { id: 'sol-balkonmodul', kind: 'objeto', nome: 'ein Balkonkraftwerk', glosa: 'o módulo velho de testes, agora para a sua varanda', origem: 'sol-hartmann', usos: ['casa'], raridade: 'raro', unico: true },
]

export const SOLAR_FATOS: Record<string, string> = {
  'sol-auftrag': 'saber o que a Dr. Hartmann quer', 'sol-werte': 'comparar os valores dos módulos', 'sol-blick': 'olhar o módulo de perto',
  'sol-sturm': 'saber o que aconteceu na semana', 'sol-ursache': 'achar a causa', 'sol-anleitung': 'saber como limpar sem estragar',
  'sol-sauber': 'limpar o módulo', 'sol-gemessen': 'medir de novo',
}

export const SOLAR_MEMORIA: Record<string, Record<string, Fala>> = {
  'sol-hartmann': {
    'sol-hiwi': { de: 'Montag um acht ist Messrunde. Ihr Ausweis funktioniert jetzt auch an der Dachtür.', pt: 'Segunda às oito tem ronda de medição. O seu crachá agora abre também a porta do telhado.' },
    'sol-balkon': { de: 'Und, wie viel Watt macht Ihr Balkon? Schicken Sie mir mal ein Foto!', pt: 'E aí, quantos watts a sua varanda faz? Me manda uma foto!' },
    'sol-danke': { de: 'Schön, Sie zu sehen! B7 läuft seitdem wie neu.', pt: 'Que bom te ver! O B7 está funcionando como novo desde então.' },
    'sol-erklaert': { de: 'Der Besucher vom Tag der offenen Tür hat sich gemeldet. Er plant jetzt Module auf seinem Dach.', pt: 'O visitante do dia de portas abertas deu notícia. Agora ele está planejando módulos no telhado dele.' },
  },
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]
const desafio = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'de', modalidade, alvo })
function comAjuda<T extends { id: string; texto: string }>(e: T, texto: string): [T, T & { assistida: true }] {
  return [e, { ...e, id: `${e.id}-ajuda`, texto, assistida: true }]
}
const feito = (f: string) => ({ marca: [f], sem: [f] })
const causa = { marca: ['sol-ursache'], sem: ['sol-ursache'], treina: ['investigacao'] }

export function solarQuest(): QuestDef {
  return {
    id: SOLAR_ID, version: 1, titulo: 'Um dia no laboratório solar', casa: 'de-altstadt', inicio: 'labor', fins: ['fim'],
    nos: [
      {
        id: 'labor', regiao: 'de-altstadt', lugar: 'laboratório solar da universidade', objetivo: 'Descobrir o que a Dr. Hartmann precisa hoje.',
        ajuda: H('A pesquisadora precisa de ajuda no telhado.', 'Ela está no laboratório; se não estiver, deixou um bilhete.', 'Preste atenção em "B7" e "weniger".', '"Modul" = módulo, painel; "weniger" = menos.', 'Ouça com legenda: o módulo B7 rende menos e ela quer saber por quê.'),
        saidas: [
          ...comAjuda({ id: 'hartmann-auftrag', acao: 'ouvir' as const, texto: 'Ouvir a Dr. Hartmann', npc: 'sol-hartmann', para: 'dach', marca: ['sol-auftrag'], desafio: desafio('ouvir', 'entender o problema e a tarefa') }, 'Ouvir a Dr. Hartmann, com legenda'),
          ...comAjuda({ id: 'labor-zettel', acao: 'ler' as const, texto: 'Ler o bilhete na porta do laboratório', para: 'dach', marca: ['sol-auftrag'], desafio: desafio('ler', 'entender o recado: o quê, onde e quando') }, 'Ler o bilhete com glosas'),
        ],
      },
      {
        id: 'dach', regiao: 'de-altstadt', lugar: 'campo de testes no telhado', checkpoint: true,
        objetivo: 'Achar por que o módulo B7 rende menos e deixá-lo como os outros.',
        ajuda: H('Compare o B7 com os vizinhos e descubra a causa.', 'O display mostra os valores; o módulo está ali; a Dr. Hartmann sabe o que houve na semana.', 'Os números contam quanto falta; o módulo e a semana contam por quê.', '"Watt" é a potência; "Laub" = folhas caídas; "Sturm" = tempestade.', 'Leia o display, olhe o módulo de perto e ligue as duas pistas.'),
        saidas: [
          ...comAjuda({ id: 'display', acao: 'ler' as const, texto: 'Ler os valores no display do campo de testes', para: 'dach', ...feito('sol-werte'), treina: ['avaliacao'], desafio: desafio('ler', 'comparar valores e dizer quanto falta') }, 'Ler o display com glosas'),
          { id: 'modul-ansehen', acao: 'examinar', texto: 'Olhar o B7 de perto', para: 'dach', ...feito('sol-blick') },
          ...comAjuda({ id: 'hartmann-woche', acao: 'ouvir' as const, texto: 'Perguntar à Dr. Hartmann o que aconteceu nesta semana', npc: 'sol-hartmann', para: 'dach', ...feito('sol-sturm'), desafio: desafio('ouvir', 'entender o que aconteceu e quando') }, 'Ouvir a Dr. Hartmann, com legenda'),
          { id: 'ursache-blick', acao: 'examinar', texto: 'Ligar os valores ao que você viu no módulo: qual é a causa?', flags: ['sol-werte', 'sol-blick'], para: 'dach', ...causa },
          { id: 'ursache-sturm', acao: 'examinar', texto: 'Ligar os valores à tempestade da semana: qual é a causa?', flags: ['sol-werte', 'sol-sturm'], para: 'dach', ...causa },
          { id: 'ursache-schnell', acao: 'examinar', texto: 'Só pelos números você já vê que é sujeira (Investigação 1)', flags: ['sol-werte'], skill: { id: 'investigacao', nivel: 1 }, para: 'dach', marca: ['sol-ursache'], sem: ['sol-ursache'] },
          ...comAjuda({ id: 'putz-anleitung', acao: 'ouvir' as const, texto: 'Ouvir como limpar sem estragar o módulo', npc: 'sol-hartmann', flags: ['sol-ursache'], para: 'dach', ...feito('sol-anleitung'), desafio: desafio('ouvir', 'entender o que usar, o que evitar e quando') }, 'Ouvir as instruções, com legenda'),
          { id: 'wartungsheft', acao: 'examinar', texto: 'Seguir o manual de manutenção com figuras', flags: ['sol-ursache'], para: 'dach', ...feito('sol-anleitung') },
          { id: 'reinigen', acao: 'trabalhar', texto: 'Limpar o B7 com água e escova macia', flags: ['sol-anleitung'], para: 'dach', ...feito('sol-sauber'), treina: ['fabricacao'] },
          { id: 'reinigen-schnell', acao: 'trabalhar', texto: 'Limpar de primeira, sem manual, mão leve (Fabricação 1)', flags: ['sol-ursache'], skill: { id: 'fabricacao', nivel: 1 }, para: 'dach', ...feito('sol-sauber') },
          { id: 'nachmessen', acao: 'anotar', texto: 'Medir de novo e anotar na folha', flags: ['sol-sauber'], para: 'dach', ...feito('sol-gemessen'), op: 'sol-protokoll', dar: { 'sol-messprotokoll': 1 }, treina: ['investigacao'] },
          { id: 'zur-fuehrung', acao: 'examinar', texto: 'Descer para o dia de portas abertas', flags: ['sol-gemessen'], para: 'tuer' },
        ],
      },
      {
        id: 'tuer', regiao: 'de-altstadt', lugar: 'saguão do laboratório, dia de portas abertas', checkpoint: true,
        objetivo: 'Um visitante pergunta se energia solar vale a pena. Responder, ou deixar com a Dr. Hartmann.',
        ajuda: H('Você acabou de ver os números do B7.', 'O visitante quer uma resposta curta e honesta.', 'Use o que mediu: sujeira rouba energia, limpar devolve.', '"lohnt sich" = vale a pena; "wegen" = por causa de.', 'Responda com a frase-modelo, ou passe a pergunta adiante.'),
        saidas: [
          ...comAjuda({ id: 'besucher', acao: 'perguntar' as const, texto: 'Responder ao visitante', para: 'ende', lembra: { npc: 'sol-hartmann', fato: 'sol-erklaert' }, treina: ['barganha'], desafio: desafio('falar', 'explicar com um número e uma causa') }, 'Responder, com frase-modelo'),
          { id: 'besucher-weiter', acao: 'examinar', texto: 'Chamar a Dr. Hartmann para responder', npc: 'sol-hartmann', para: 'ende' },
          { id: 'besucher-flyer', acao: 'entregar', texto: 'Entregar o folheto do laboratório e sorrir', para: 'ende' },
        ],
      },
      {
        id: 'ende', regiao: 'de-altstadt', lugar: 'laboratório solar', checkpoint: true,
        objetivo: 'A Dr. Hartmann precisa de um ajudante. Aceitar a vaga, levar o módulo velho ou só agradecer?',
        ajuda: H('O dia deu certo.', 'A vaga de ajudante tem crachá e pagamento; o módulo velho vai para a sua varanda.', 'Ninguém cobra depois.', '"Hiwi" = assistente estudantil; "Balkonkraftwerk" = módulo de varanda.', 'Qualquer escolha termina a história.'),
        saidas: [
          { id: 'hiwi', acao: 'pegar', texto: 'Aceitar o crachá de ajudante (15 € por hoje)', npc: 'sol-hartmann', para: 'fim', op: 'sol-destino', dar: { 'sol-ausweis': 1, euro: 15 }, lembra: { npc: 'sol-hartmann', fato: 'sol-hiwi' } },
          { id: 'balkon', acao: 'pegar', texto: 'Levar o módulo velho de testes para a sua varanda', npc: 'sol-hartmann', para: 'fim', op: 'sol-destino', dar: { 'sol-balkonmodul': 1 }, lembra: { npc: 'sol-hartmann', fato: 'sol-balkon' } },
          { id: 'danke-sol', acao: 'examinar', texto: 'Agradecer e voltar para casa', npc: 'sol-hartmann', para: 'fim', op: 'sol-destino', lembra: { npc: 'sol-hartmann', fato: 'sol-danke' } },
          { id: 'zettel-sol', acao: 'anotar', texto: 'Deixar um bilhete de obrigado na bancada', para: 'fim', op: 'sol-destino' },
        ],
      },
      { id: 'fim', regiao: 'de-altstadt', lugar: 'laboratório solar', objetivo: 'O B7 voltou a render como os vizinhos. O sol de Freiburg agradece.', saidas: [] },
    ],
  }
}

const V = (x: PilotLine['nivel']['A0']) => x

export const SOLAR_LINES: PilotLine[] = [
  {
    id: 'hartmann-auftrag', npc: 'sol-hartmann', lingua: 'de', modalidade: 'ouvir', cena: 'de jaleco e boné, apontando para o telhado, prática',
    nivel: {
      A0: V({ fala: 'Hallo! Oben auf dem Dach ist ein Modul, B7. Es macht weniger Strom. Warum? Bitte helfen Sie mir.', glosa: 'Olá! Lá em cima no telhado tem um módulo, o B7. Ele faz menos eletricidade. Por quê? Por favor, me ajude.', ensina: ['de.A1.energia', 'de.A0.saudar'], pergunta: 'Qual é o problema?',
        opcoes: ['O módulo B7 faz menos eletricidade e ela quer saber por quê', 'O módulo B7 faz mais eletricidade e ela quer saber por quê', 'O módulo B7 sumiu do telhado'], certa: 0,
        porque: ['Isso: "Es macht weniger Strom. Warum?"', '"weniger" = menos; mais seria "mehr".', 'O módulo está lá ("Oben auf dem Dach ist ein Modul").'] }),
      B1: V({ fala: 'Gut, dass Sie da sind! Seit Mittwoch liefert B7 deutlich weniger als die Module daneben, und heute Nachmittag kommen Besucher zum Tag der offenen Tür. Schauen Sie sich das bitte oben an, bevor ich jemandem erklären muss, warum unser bestes Modul schwächelt.', glosa: 'Que bom que você veio! Desde quarta o B7 entrega bem menos que os módulos do lado, e hoje à tarde vêm visitantes para o dia de portas abertas. Dá uma olhada lá em cima, por favor, antes que eu tenha que explicar a alguém por que o nosso melhor módulo está fraquejando.', ensina: ['de.A1.energia', 'de.A1.quando'], pergunta: 'Desde quando, e por que há pressa?',
        opcoes: ['Desde quarta; à tarde vêm visitantes', 'Desde quarta; à tarde chega um módulo novo', 'Desde segunda; à tarde vêm visitantes'], certa: 0,
        porque: ['Isso: "Seit Mittwoch" e "heute Nachmittag kommen Besucher".', '"Besucher" = visitantes, não um módulo novo.', '"Mittwoch" = quarta; segunda é "Montag".'] }),
    },
  },
  {
    id: 'labor-zettel', lingua: 'de', modalidade: 'ler', cena: 'post-it amarelo na porta do laboratório, letra rápida',
    nivel: {
      A0: V({ fala: 'Bin auf dem Dach! Modul B7: weniger Strom. Bitte kommen. – Hartmann', glosa: 'Estou no telhado! Módulo B7: menos eletricidade. Por favor, venha. – Hartmann', ensina: ['de.A2.recado', 'de.A1.energia'], pergunta: 'Onde ela está, e qual é o problema?',
        opcoes: ['No telhado; o B7 faz menos eletricidade', 'No porão; o B7 faz menos eletricidade', 'No telhado; o B7 faz mais eletricidade'], certa: 0,
        porque: ['Isso: "Bin auf dem Dach" e "weniger Strom".', '"Dach" = telhado; porão seria "Keller".', '"weniger" = menos.'] }),
      B1: V({ fala: 'Bin oben im Testfeld. B7 schwächelt seit Mittwoch, um fast ein Drittel. Messgerät und Wartungsheft liegen auf dem Tisch, bitte mitbringen! Um 15 Uhr ist Tag der offenen Tür. – S. Hartmann', glosa: 'Estou lá em cima no campo de testes. O B7 está fraco desde quarta, quase um terço a menos. O medidor e o manual de manutenção estão na mesa, traga, por favor! Às 15 h é o dia de portas abertas. – S. Hartmann', ensina: ['de.A2.recado', 'de.A1.energia'], pergunta: 'Quanto o B7 perdeu, e o que levar?',
        opcoes: ['Quase um terço; levar o medidor e o manual', 'Quase a metade; levar o medidor e o manual', 'Quase um terço; levar uma escada'], certa: 0,
        porque: ['Isso: "um fast ein Drittel" e "Messgerät und Wartungsheft … mitbringen".', '"ein Drittel" = um terço; metade é "die Hälfte".', 'Ela pede o medidor ("Messgerät") e o manual ("Wartungsheft").'] }),
    },
  },
  {
    id: 'display', lingua: 'de', modalidade: 'ler', cena: 'display cinza com números verdes, no poste do campo de testes',
    nivel: {
      A0: V({ fala: 'Modul B6: 300 Watt · Modul B7: 200 Watt · Modul B8: 300 Watt', glosa: 'Módulo B6: 300 watts · Módulo B7: 200 watts · Módulo B8: 300 watts', ensina: ['de.A1.energia', 'de.A2.comparar'], pergunta: 'Quanto o B7 faz a menos que os vizinhos?',
        opcoes: ['100 watts a menos', '200 watts a menos', '100 watts a mais'], certa: 0,
        porque: ['Isso: 300 − 200 = 100.', '200 é o que o B7 faz, não a diferença.', 'O B7 faz menos ("weniger"), não mais.'] }),
      B1: V({ fala: 'Testfeld Süd, 12:00 Uhr · B6: 298 W · B7: 205 W · B8: 301 W · Einstrahlung gleich · Modultemperatur B7: 3 °C höher als B6', glosa: 'Campo de testes Sul, 12 h · B6: 298 W · B7: 205 W · B8: 301 W · Irradiação igual · Temperatura do módulo B7: 3 °C mais alta que a do B6', ensina: ['de.A1.energia', 'de.A2.comparar'], pergunta: 'O que os números mostram?',
        opcoes: ['Com o mesmo sol, o B7 faz uns 95 W a menos e está mais quente', 'Com o mesmo sol, o B7 faz uns 95 W a mais e está mais quente', 'O B7 recebe menos sol e por isso faz menos'], certa: 0,
        porque: ['Isso: "Einstrahlung gleich", 205 contra ~300, e "3 °C höher".', '205 é menos que 298; "höher" fala da temperatura.', '"Einstrahlung gleich" = a irradiação é igual: o sol é o mesmo.'] }),
    },
  },
  {
    id: 'hartmann-woche', npc: 'sol-hartmann', lingua: 'de', modalidade: 'ouvir', cena: 'lembrando a semana, meio rindo',
    nivel: {
      A0: V({ fala: 'Am Dienstag war Sturm. Viel Wind, viele Blätter. Auch auf dem Dach!', glosa: 'Na terça teve tempestade. Muito vento, muitas folhas. No telhado também!', ensina: ['de.A1.quando', 'de.A2.causa'], pergunta: 'O que aconteceu?',
        opcoes: ['Na terça, tempestade com muitas folhas no telhado', 'Na terça, neve no telhado', 'Na quinta, tempestade com muitas folhas no telhado'], certa: 0,
        porque: ['Isso: "Am Dienstag war Sturm" e "viele Blätter".', '"Blätter" = folhas; neve seria "Schnee".', '"Dienstag" = terça; quinta é "Donnerstag".'] }),
      B1: V({ fala: 'Am Dienstagabend hatten wir diesen Sturm, Sie erinnern sich? Seitdem kleben Blätter und Staub überall, und die Tauben sitzen am liebsten genau auf der Kante von B7. Die anderen Module hat der Regen am Mittwoch halbwegs sauber gewaschen.', glosa: 'Na terça à noite teve aquela tempestade, lembra? Desde então tem folha e poeira grudadas em tudo, e os pombos adoram sentar justo na borda do B7. Os outros módulos a chuva de quarta lavou mais ou menos.', ensina: ['de.A2.causa', 'de.A1.quando'], pergunta: 'Por que o B7 ficou pior que os outros?',
        opcoes: ['Folhas, poeira e pombos na borda; a chuva lavou os outros', 'A tempestade quebrou o vidro do B7', 'Folhas e poeira; a chuva não caiu em nenhum'], certa: 0,
        porque: ['Isso: "Blätter und Staub", "die Tauben … auf der Kante von B7" e "Die anderen … sauber gewaschen".', 'Ela não fala de vidro quebrado ("kaputt").', 'Choveu na quarta ("Regen am Mittwoch") e lavou os outros.'] }),
    },
  },
  {
    id: 'putz-anleitung', npc: 'sol-hartmann', lingua: 'de', modalidade: 'ouvir', cena: 'séria por um momento, com a escova na mão',
    nivel: {
      A0: V({ fala: 'Nur Wasser und eine weiche Bürste. Kein Spülmittel! Und vorsichtig, bitte.', glosa: 'Só água e uma escova macia. Nada de detergente! E com cuidado, por favor.', ensina: ['de.A1.instrucoes', 'de.A1.energia'], pergunta: 'Com o que limpar?',
        opcoes: ['Só água e escova macia, sem detergente', 'Água com detergente e escova macia', 'Só água e escova dura'], certa: 0,
        porque: ['Isso: "Nur Wasser und eine weiche Bürste. Kein Spülmittel!"', '"Kein Spülmittel" = nada de detergente.', '"weich" = macia; dura seria "hart".'] }),
      B1: V({ fala: 'Erst mit klarem Wasser einweichen, dann mit der weichen Bürste von oben nach unten. Kein Spülmittel, das hinterlässt einen Film, und bloß kein Hochdruckreiniger, sonst geht die Dichtung kaputt. Am besten jetzt am Vormittag, solange das Glas noch kühl ist.', glosa: 'Primeiro amolecer com água limpa, depois a escova macia de cima para baixo. Nada de detergente, que deixa uma película, e jamais lavadora de alta pressão, senão a vedação estraga. O melhor é agora de manhã, enquanto o vidro ainda está frio.', ensina: ['de.A1.instrucoes', 'de.A2.causa'], pergunta: 'O que evitar, e por que limpar agora?',
        opcoes: ['Detergente e alta pressão; agora o vidro ainda está frio', 'Água limpa e escova; agora o vidro ainda está frio', 'Detergente e alta pressão; agora o sol está mais forte'], certa: 0,
        porque: ['Isso: "Kein Spülmittel", "kein Hochdruckreiniger" e "solange das Glas noch kühl ist".', 'Água limpa e escova macia são o que ela manda usar.', 'O motivo é o vidro frio ("kühl"), não o sol forte.'] }),
    },
  },
  {
    id: 'besucher', lingua: 'de', modalidade: 'falar', cena: 'senhor de bicicleta, capacete na mão, desconfiado mas curioso',
    nivel: {
      A0: V({ fala: 'Ein Besucher fragt: „Lohnt sich Solar?“', glosa: 'Um visitante pergunta: "Solar vale a pena?"', ensina: ['de.A2.causa', 'de.A1.energia'], pergunta: 'Responda com o que você viu hoje.',
        opcoes: ['Ja! Aber sauber halten: schmutzig macht es weniger Strom.', 'Nein! Es macht immer weniger Strom.', 'Ja! Schmutzig macht es mehr Strom.'], certa: 0,
        porque: ['Isso: sim, e o B7 mostrou que sujeira rouba energia.', 'Os módulos limpos rendem bem: "nunca" não é verdade.', 'Ao contrário: sujo rende menos ("weniger").'],
        opcoesGlosa: ['Sim! Mas mantenha limpo: sujo faz menos eletricidade.', 'Não! Faz sempre menos eletricidade.', 'Sim! Sujo faz mais eletricidade.'] }),
      B1: V({ fala: 'Der Besucher: „Ich überlege, Module aufs Dach zu machen. Aber lohnt sich das wirklich, hier, mit dem ganzen Laub im Herbst?“', glosa: 'O visitante: "Estou pensando em pôr módulos no telhado. Mas vale mesmo a pena, aqui, com toda a folha no outono?"', ensina: ['de.A2.causa', 'de.A2.explicar'], pergunta: 'Responda com o número de hoje e a causa.',
        opcoes: ['Ja, aber wegen Laub und Staub verliert ein Modul schnell ein Drittel. Nach dem Putzen lief unser B7 wieder wie die anderen.', 'Nein, wegen Laub und Staub lohnt es sich in Freiburg nie.', 'Ja, Laub ist sogar gut, weil es die Module kühlt.'], certa: 0,
        porque: ['Isso: um número ("ein Drittel"), a causa ("wegen Laub und Staub") e o que resolveu.', 'Exagero: depois de limpo o B7 voltou ao normal.', 'Folha tapa a luz; ela não "esfria" o módulo de um jeito útil.'],
        opcoesGlosa: ['Sim, mas por causa de folhas e poeira um módulo perde rápido um terço. Depois da limpeza o nosso B7 voltou a render como os outros.', 'Não, por causa de folhas e poeira não vale nunca em Freiburg.', 'Sim, folha até é bom, porque esfria os módulos.'] }),
    },
  },
]

export const solarLineFor = (edgeId: string): PilotLine | undefined => SOLAR_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))

export const SOLAR_PACK: StoryPack = {
  id: 'solar', items: SOLAR_ITEMS, npcs: SOLAR_NPCS,
  diario: [{ id: SOLAR_ID, nome: 'Laboratório solar' }],
  fatos: SOLAR_FATOS, memoria: SOLAR_MEMORIA,
  story: id => id === SOLAR_ID ? { id, def: solarQuest(), lineFor: solarLineFor, fim: 'A folha de medição, o crachá ou o módulo de varanda ficam com você. Com o crachá, você é ajudante do laboratório: volte numa segunda.' } : null,
}
