// Consertos da oficina da Frau Sommer (oficina.ts). Clientes fictícios; os defeitos e os passos são de
// manutenção comum de objetos mecânicos e elétricos simples, sem nada perigoso (nada de rede elétrica:
// só pilha e dínamo). A causa certa sempre aparece no bilhete; as erradas são plausíveis para quem lê mal.
import type { Conserto } from './oficina'

export const CONSERTOS: Conserto[] = [
  {
    id: 'wecker', cliente: 'Herr Albrecht', paga: 12,
    objeto: { de: 'ein alter Wecker', pt: 'um despertador antigo' },
    bilhete: { de: 'Der Wecker tickt, aber er klingelt nicht mehr. Die Zeiger gehen richtig.', pt: 'O despertador faz tique-taque, mas não toca mais. Os ponteiros andam certo.' },
    causas: [
      { de: 'die Feder vom Läutwerk ist kaputt', pt: 'a mola do alarme quebrou', certa: true },
      { de: 'die Batterie ist leer', pt: 'a pilha acabou' },
      { de: 'die Zeiger sind locker', pt: 'os ponteiros estão soltos' },
    ],
    peca: { de: 'eine Läutwerkfeder', pt: 'mola de alarme', preco: 3 },
    passos: [
      { de: 'Zuerst die Rückwand abschrauben.', pt: 'Primeiro, desparafusar a tampa de trás.' },
      { de: 'Dann die alte Feder herausnehmen.', pt: 'Depois, tirar a mola velha.' },
      { de: 'Die neue Feder einsetzen und leicht ölen.', pt: 'Colocar a mola nova e lubrificar de leve.' },
      { de: 'Zum Schluss den Wecker stellen und testen.', pt: 'Por fim, programar o despertador e testar.' },
    ],
    porque: 'Ele "faz tique-taque" e "os ponteiros andam certo": a máquina das horas funciona. Só o alarme ("klingelt nicht") falha: é a mola do alarme. Um despertador de corda nem tem pilha.',
  },
  {
    id: 'fahrradlampe', cliente: 'Lukas, estudante', paga: 8,
    objeto: { de: 'eine Fahrradlampe mit Dynamo', pt: 'um farol de bicicleta com dínamo' },
    bilhete: { de: 'Das Licht geht nur, wenn ich schnell fahre, und auch dann flackert es. Das Kabel hängt lose am Dynamo.', pt: 'A luz só acende quando eu ando rápido, e mesmo assim pisca. O fio está solto no dínamo.' },
    causas: [
      { de: 'das Kabel hat keinen Kontakt', pt: 'o fio está sem contato', certa: true },
      { de: 'die Glühbirne ist durchgebrannt', pt: 'a lâmpada queimou' },
      { de: 'der Dynamo ist zu klein', pt: 'o dínamo é pequeno demais' },
    ],
    peca: { de: 'ein neuer Kabelschuh', pt: 'terminal de fio novo', preco: 2 },
    passos: [
      { de: 'Zuerst das alte Kabelende abschneiden.', pt: 'Primeiro, cortar a ponta velha do fio.' },
      { de: 'Dann das Kabel abisolieren.', pt: 'Depois, descascar o fio.' },
      { de: 'Den Kabelschuh aufstecken und festdrücken.', pt: 'Encaixar o terminal e apertar.' },
      { de: 'Zum Schluss am Dynamo anschließen und das Rad drehen.', pt: 'Por fim, ligar no dínamo e girar a roda.' },
    ],
    porque: 'Lâmpada queimada não acende nunca; aqui ela acende e pisca. "Das Kabel hängt lose" (o fio está solto) é o contato ruim.',
  },
  {
    id: 'spieluhr', cliente: 'Frau Keller', paga: 15,
    objeto: { de: 'eine Spieluhr', pt: 'uma caixinha de música' },
    bilhete: { de: 'Die Spieluhr war von meiner Mutter. Man kann sie aufziehen, aber die Walze dreht sich nicht. Ich glaube, es ist Staub drin.', pt: 'A caixinha era da minha mãe. Dá para dar corda, mas o cilindro não gira. Acho que tem poeira dentro.' },
    causas: [
      { de: 'Staub und altes Öl blockieren die Walze', pt: 'poeira e óleo velho travam o cilindro', certa: true },
      { de: 'die Feder ist gebrochen', pt: 'a mola está quebrada' },
      { de: 'es fehlen Zähne am Kamm', pt: 'faltam dentes no pente' },
    ],
    peca: { de: 'Uhrmacheröl und ein Pinsel', pt: 'óleo de relojoeiro e um pincel', preco: 2 },
    passos: [
      { de: 'Zuerst den Boden öffnen.', pt: 'Primeiro, abrir o fundo.' },
      { de: 'Dann den Staub mit dem Pinsel entfernen.', pt: 'Depois, tirar a poeira com o pincel.' },
      { de: 'Die Achse mit einem Tropfen Öl schmieren.', pt: 'Lubrificar o eixo com uma gota de óleo.' },
      { de: 'Zum Schluss aufziehen und zuhören.', pt: 'Por fim, dar corda e escutar.' },
    ],
    porque: '"Man kann sie aufziehen" (dá para dar corda): a mola está inteira. Com dentes faltando ela tocaria com falhas, mas tocaria. Travada por poeira, o cilindro nem gira.',
  },
  {
    id: 'kaffeemuehle', cliente: 'Herr Demir', paga: 10,
    objeto: { de: 'eine Kaffeemühle', pt: 'um moedor de café' },
    bilhete: { de: 'Die Kurbel dreht sich ganz leicht, aber es kommt kein Kaffee raus. Innen klappert etwas.', pt: 'A manivela gira bem leve, mas não sai café. Dentro, alguma coisa chacoalha.' },
    causas: [
      { de: 'die Mutter am Mahlwerk ist lose', pt: 'a porca do mecanismo de moer está solta', certa: true },
      { de: 'die Bohnen sind zu hart', pt: 'os grãos são duros demais' },
      { de: 'die Schublade klemmt', pt: 'a gaveta está emperrada' },
    ],
    peca: { de: 'eine neue Mutter', pt: 'uma porca nova', preco: 1 },
    passos: [
      { de: 'Zuerst die Bohnen ausleeren.', pt: 'Primeiro, esvaziar os grãos.' },
      { de: 'Dann das Mahlwerk herausnehmen.', pt: 'Depois, tirar o mecanismo de moer.' },
      { de: 'Die neue Mutter festziehen.', pt: 'Apertar a porca nova.' },
      { de: 'Zum Schluss den Mahlgrad einstellen und probieren.', pt: 'Por fim, ajustar a moagem e provar.' },
    ],
    porque: 'Manivela "ganz leicht" (leve demais) e algo que "klappert" (chacoalha): a peça que aperta o moedor se soltou. Grão duro deixaria a manivela pesada.',
  },
  {
    id: 'radio', cliente: 'Frau Huber', paga: 9,
    objeto: { de: 'ein kleines Batterieradio', pt: 'um radinho de pilha' },
    bilhete: { de: 'Das Radio rauscht nur. Die Antenne ist abgebrochen, ich habe sie im Garten gefunden.', pt: 'O rádio só chia. A antena quebrou, eu achei ela no jardim.' },
    causas: [
      { de: 'die Antenne ist ab', pt: 'a antena está quebrada', certa: true },
      { de: 'der Lautsprecher ist kaputt', pt: 'o alto-falante estragou' },
      { de: 'die Batterien sind leer', pt: 'as pilhas acabaram' },
    ],
    peca: { de: 'eine Teleskopantenne', pt: 'uma antena telescópica', preco: 4 },
    passos: [
      { de: 'Zuerst die Batterien herausnehmen.', pt: 'Primeiro, tirar as pilhas.' },
      { de: 'Dann den Rest der alten Antenne abschrauben.', pt: 'Depois, desparafusar o resto da antena velha.' },
      { de: 'Die neue Antenne anschrauben.', pt: 'Parafusar a antena nova.' },
      { de: 'Zum Schluss die Batterien einlegen und einen Sender suchen.', pt: 'Por fim, colocar as pilhas e procurar uma estação.' },
    ],
    porque: 'Se ele "rauscht" (chia), tem som e tem pilha: o alto-falante e as pilhas funcionam. Falta captar a estação, e a antena está quebrada.',
  },
  {
    id: 'pendel', cliente: 'Herr Brandt', paga: 14,
    objeto: { de: 'eine Pendeluhr', pt: 'um relógio de pêndulo' },
    bilhete: { de: 'Die Uhr geht jeden Tag zehn Minuten nach. Sonst läuft sie gut. Ich habe sie umgestellt, vom Laden in die Küche.', pt: 'O relógio atrasa dez minutos por dia. Fora isso funciona bem. Eu mudei ele de lugar, da loja para a cozinha.' },
    causas: [
      { de: 'das Pendel ist zu lang eingestellt', pt: 'o pêndulo está regulado comprido demais', certa: true },
      { de: 'das Zifferblatt ist falsch', pt: 'o mostrador está errado' },
      { de: 'die Uhr braucht eine neue Feder', pt: 'o relógio precisa de uma mola nova' },
    ],
    peca: { de: 'eine neue Regulierschraube', pt: 'um parafuso de regulagem novo', preco: 2 },
    passos: [
      { de: 'Zuerst die Uhr gerade an die Wand hängen.', pt: 'Primeiro, pendurar o relógio reto na parede.' },
      { de: 'Dann das Pendel anhalten.', pt: 'Depois, parar o pêndulo.' },
      { de: 'Die Pendellinse ein wenig nach oben drehen.', pt: 'Girar o peso do pêndulo um pouco para cima.' },
      { de: 'Zum Schluss einen Tag warten und vergleichen.', pt: 'Por fim, esperar um dia e comparar.' },
    ],
    porque: 'Relógio que "geht nach" (atrasa) mas funciona tem o pêndulo comprido demais: sobe-se o peso e ele bate mais rápido. Mola fraca faria parar, não atrasar sempre igual.',
  },
]
