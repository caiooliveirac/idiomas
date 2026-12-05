// Frente "coleções, loot e economia", fatia 4: o Trödelstand (banca de quinquilharias) no Stühlinger Kirchplatz.
// As regras ficam em ../economia.ts (trodelDoDia, pechinchar, comprarTroedel).
//
// A atividade, antes da língua: um senhor de boné vende uma coisa velha por dia, com preço de turista. Comprar
// pelo preço pedido sempre dá; quem pechincha paga menos e revende ao antiquário com lucro. A língua é a
// ferramenta: abrir a conversa com educação, achar o defeito no que ele mesmo diz, e oferecer um número que ele
// aceita. Cada passo acertado de primeira baixa o preço; errar não trava nada, só deixa o preço mais alto.
// O Trödler não tem nome de propósito (não é NPC do elenco): é o tipo de vendedor de qualquer feira alemã.
import type { ItemDef } from '../items'
import type { LootFala } from './loot'

export interface Troedel {
  item: string
  preco: number // o que ele pede
  alvo: number // o que ele aceita quando os três passos saem de primeira
  passos: [LootFala, LootFala, LootFala] // abrir, achar o defeito, oferecer
}

const passo = (fala: string, glosa: string, pergunta: string, opcoes: string[], porque: string[]): LootFala =>
  ({ fala, glosa, pergunta, opcoes, certa: 0, porque })
const ABRIR = 'Como você começa?'
const DEFEITO = 'O que você diz agora?'
const OFERTA = 'Qual oferta faz sentido?'

export const TROEDEL_ITEMS: ItemDef[] = [
  { id: 'loot-troedel-kaffeemuehle', kind: 'objeto', nome: 'Alte Kaffeemühle', glosa: 'moedor de café de manivela, de madeira', origem: 'troedel', usos: ['casa'], raridade: 'comum' },
  { id: 'loot-troedel-schallplatte', kind: 'objeto', nome: 'Schallplatte „Schwarzwaldpolka“', glosa: 'disco de vinil de uma banda de sopros da Floresta Negra', origem: 'troedel', usos: ['casa'], raridade: 'comum' },
  { id: 'loot-troedel-zinnfigur', kind: 'objeto', nome: 'Zinnfigur Münsterturm', glosa: 'torre do Münster em estanho, do tamanho de uma mão', origem: 'troedel', usos: ['casa'], raridade: 'incomum' },
  { id: 'loot-troedel-spieldose', kind: 'objeto', nome: 'Spieldose', glosa: 'caixinha de música que toca "Stille Nacht"', origem: 'troedel', usos: ['casa'], raridade: 'incomum' },
  { id: 'loot-troedel-taschenuhr', kind: 'lembranca', nome: 'Taschenuhr „Für Paul“', glosa: 'relógio de bolso com a gravação "Für Paul · G. · 1960"', origem: 'troedel', usos: ['casa'], raridade: 'raro', unico: true },
]

// Rotação fixa: um por dia, os cinco em cinco dias.
export const TROEDEL: Troedel[] = [
  { item: 'loot-troedel-kaffeemuehle', preco: 12, alvo: 7, passos: [
    passo('Die Kaffeemühle? Ein Schmuckstück! Zwölf Euro.', 'O moedor de café? Uma joia! Doze euros.', ABRIR,
      ['Guten Tag! Darf ich sie mal ausprobieren?', 'Zwölf Euro? Sind Sie verrückt?', 'Gut, ich nehme sie für zwölf.'],
      ['Isso: cumprimentar e pedir para testar ("ausprobieren") abre a conversa sem ofender.', '"Sind Sie verrückt?" é "o senhor ficou louco?": ele se fecha e não baixa nada.', 'Assim você aceita o preço pedido: não há pechincha.']),
    passo('Bitte sehr. Na ja, die Kurbel ist ein bisschen locker, aber sie mahlt noch gut.', 'Por favor. Bem, a manivela está um pouco solta, mas ainda mói bem.', DEFEITO,
      ['Die Kurbel ist locker. Geht es ein bisschen billiger?', 'Die Kurbel ist ganz neu, oder?', 'Sie mahlt nicht mehr. Die ist kaputt.'],
      ['Isso: ele mesmo disse que a manivela está solta ("locker"), e você pede um pouco mais barato ("billiger").', 'Ao contrário: ele disse que a manivela está solta, não nova.', 'Ele disse que ainda mói bem ("mahlt noch gut"): exagerar o defeito irrita.']),
    passo('Hm. Was bieten Sie mir?', 'Hum. O que você me oferece?', OFERTA,
      ['Würden Sie sieben Euro nehmen?', 'Zwei Euro, mehr nicht.', 'Ich biete zwanzig Euro.'],
      ['Isso: sete euros, educado ("Würden Sie… nehmen?"), é uma oferta que ele pode aceitar.', 'Dois euros por algo de doze é ofensa: ele não aceita.', 'Vinte é mais do que ele pediu (zwölf = doze).']),
  ] },
  { item: 'loot-troedel-schallplatte', preco: 6, alvo: 3, passos: [
    passo('Echte Schwarzwaldmusik! Die Platte kostet sechs Euro.', 'Música de verdade da Floresta Negra! O disco custa seis euros.', ABRIR,
      ['Hallo! Kann ich mir die Hülle mal ansehen?', 'Sechs Euro für so alte Musik?', 'Haben Sie auch Rockmusik?'],
      ['Isso: cumprimentar e pedir para ver a capa ("Hülle") antes de falar de preço.', 'Desdenhar da música do homem logo de cara não ajuda.', 'Mudar de assunto não negocia o disco que está ali.']),
    passo('Klar. Die Hülle hat einen Riss, aber die Platte selbst ist sauber.', 'Claro. A capa tem um rasgo, mas o disco em si está limpo.', DEFEITO,
      ['Die Hülle hat einen Riss. Machen Sie mir einen besseren Preis?', 'Die Platte hat einen Riss.', 'Die Hülle ist perfekt.'],
      ['Isso: o rasgo ("Riss") é na capa, e você pede um preço melhor.', 'Ele disse que o disco está limpo ("sauber"); o rasgo é na capa ("Hülle").', 'Ele mesmo disse que a capa tem um rasgo.']),
    passo('Na gut. Wie viel?', 'Está bem. Quanto?', OFERTA,
      ['Drei Euro, ist das okay?', 'Dreißig Euro, ist das okay?', 'Gar nichts, sie ist kaputt.'],
      ['Isso: três euros ("drei") pela metade do preço, com a capa rasgada, é justo.', '"Dreißig" é trinta, não três.', '"Gar nichts" é nada: ele não dá o disco de graça.']),
  ] },
  { item: 'loot-troedel-zinnfigur', preco: 8, alvo: 5, passos: [
    passo('Der Münsterturm aus Zinn, Handarbeit! Acht Euro.', 'A torre do Münster em estanho, feita à mão! Oito euros.', ABRIR,
      ['Guten Morgen! Die ist hübsch. Woher kommt sie?', 'Das ist doch Plastik.', 'Acht Euro, sofort.'],
      ['Isso: elogiar e perguntar de onde vem ("Woher kommt sie?") faz ele contar a história e abre a conversa.', 'É estanho ("Zinn"), não plástico: chamar de plástico ofende.', 'Pagar na hora é aceitar o preço pedido.']),
    passo('Von einem Sammler aus der Wiehre. Oben fehlt leider die kleine Spitze.', 'De um colecionador do bairro Wiehre. Em cima, infelizmente, falta a pontinha.', DEFEITO,
      ['Oben fehlt die Spitze. Geht da noch was am Preis?', 'Unten fehlt der Sockel.', 'Der Sammler wohnt in Basel?'],
      ['Isso: falta a ponta lá em cima ("oben fehlt die Spitze"), e "Geht da noch was am Preis?" pede desconto com jeito.', 'Ele disse "oben" (em cima), não "unten" (embaixo), e falou da ponta, não da base.', 'Ele disse Wiehre, um bairro de Freiburg, e isso não muda o preço.']),
    passo('Ja, ja. Was ist Ihr Angebot?', 'Sim, sim. Qual é a sua oferta?', OFERTA,
      ['Fünf Euro, weil die Spitze fehlt.', 'Fünfzig Euro, weil die Spitze fehlt.', 'Ein Euro, das ist genug.'],
      ['Isso: cinco euros, com o motivo ("weil die Spitze fehlt"), é razoável.', '"Fünfzig" é cinquenta: mais que o preço pedido.', 'Um euro por algo de oito é ofensa.']),
  ] },
  { item: 'loot-troedel-spieldose', preco: 15, alvo: 9, passos: [
    passo('Hören Sie mal: „Stille Nacht“! Die Spieldose kostet fünfzehn Euro.', 'Escute: "Noite Feliz"! A caixinha de música custa quinze euros.', ABRIR,
      ['Wie schön! Darf ich sie aufziehen?', 'Fünfzig Euro? Viel zu teuer!', 'Ich mag keine Weihnachtslieder.'],
      ['Isso: elogiar e pedir para dar corda ("aufziehen") é o jeito de testar a caixinha.', 'Ele disse "fünfzehn" (quinze), não "fünfzig" (cinquenta).', 'Desdenhar da música não faz o preço baixar.']),
    passo('Natürlich. Sie spielt nur die erste Hälfte, dann bleibt sie hängen.', 'Claro. Ela só toca a primeira metade, depois trava.', DEFEITO,
      ['Sie bleibt in der Mitte hängen. Das muss man reparieren.', 'Sie spielt das ganze Lied, wunderbar.', 'Sie spielt gar nicht.'],
      ['Isso: ela trava na metade ("bleibt hängen"), e quem conserta tem custo: é o seu argumento.', 'Ele disse que ela só toca a primeira metade ("nur die erste Hälfte").', 'Ela toca, sim, a primeira metade: exagerar não convence.']),
    passo('Stimmt. Und? Was zahlen Sie?', 'É verdade. E aí? Quanto você paga?', OFERTA,
      ['Neun Euro, dann lasse ich sie reparieren.', 'Neunzehn Euro, dann lasse ich sie reparieren.', 'Ich zahle nichts, sie ist kaputt.'],
      ['Isso: nove euros ("neun"), e você mesmo manda consertar.', '"Neunzehn" é dezenove: mais do que ele pediu.', 'Ela toca a primeira metade; pedir de graça encerra a conversa.']),
  ] },
  { item: 'loot-troedel-taschenuhr', preco: 20, alvo: 12, passos: [
    passo('Eine Taschenuhr, echt alt! Zwanzig Euro, und das ist ein Freundschaftspreis.', 'Um relógio de bolso, antigo de verdade! Vinte euros, e é preço de amigo.', ABRIR,
      ['Guten Tag! Darf ich den Deckel aufmachen?', 'Zwanzig Euro für ein kaputtes Ding?', 'Ist das Gold?'],
      ['Isso: pedir para abrir a tampa ("Deckel") é o que um avaliador faz antes de falar de preço.', 'Você ainda nem viu se está quebrado: acusar antes ofende.', 'Perguntar se é ouro só faz o preço subir na cabeça dele.']),
    passo('Bitte. Innen steht etwas: „Für Paul“. Sie läuft, aber sie geht jeden Tag zehn Minuten nach.', 'Por favor. Dentro está escrito algo: "Für Paul". Funciona, mas atrasa dez minutos por dia.', DEFEITO,
      ['Sie geht zehn Minuten nach. Das kostet beim Uhrmacher.', 'Sie geht zehn Minuten vor.', 'Sie läuft nicht mehr.'],
      ['Isso: "nachgehen" é atrasar; dez minutos por dia exige relojoeiro ("Uhrmacher"), e isso tem custo.', '"nach" é atrasar; adiantar seria "vorgehen".', 'Ele disse que funciona ("Sie läuft").']),
    passo('Na, Sie kennen sich aus. Was bieten Sie?', 'Ora, você entende do assunto. O que você oferece?', OFERTA,
      ['Zwölf Euro, und ich bringe sie zum Uhrmacher.', 'Zwei Euro, und ich bringe sie zum Uhrmacher.', 'Zweihundert Euro, das ist fair.'],
      ['Isso: doze euros ("zwölf") e o conserto por sua conta.', '"Zwei" é dois: oferta que ofende.', '"Zweihundert" é duzentos: dez vezes o preço pedido.']),
  ] },
]

// O que o Trödler diz no fim, conforme os passos que saíram de primeira.
export const TROEDEL_FECHA = {
  todos: (p: number) => ({ de: `Abgemacht, ${p} Euro!`, pt: `Fechado, ${p} euros!` }),
  meio: (p: number) => ({ de: `So wenig? Treffen wir uns in der Mitte: ${p} Euro.`, pt: `Tão pouco? Vamos ficar no meio: ${p} euros.` }),
  nada: (p: number) => ({ de: `Nein, nein. ${p} Euro, das ist mein Preis.`, pt: `Não, não. ${p} euros, esse é o meu preço.` }),
  barganha: { de: 'Und noch einen Euro weniger, weil Sie so freundlich fragen.', pt: 'E mais um euro a menos, porque você pede com tanta educação.' },
}

// Quanto o Herr Brandt paga: acima do alvo só com Avaliação (paga 50% a mais); o relógio é a peça rara.
export const TROEDEL_VENDA: Record<string, number> = {
  'loot-troedel-kaffeemuehle': 8, 'loot-troedel-schallplatte': 3, 'loot-troedel-zinnfigur': 5, 'loot-troedel-spieldose': 10, 'loot-troedel-taschenuhr': 14,
}
