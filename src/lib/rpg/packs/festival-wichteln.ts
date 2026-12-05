// Festival jogável (frente "calendário, festivais e cidade viva"): Wichteln no mercado de Natal.
// Amigo secreto da vizinhança, costume alemão comum no Advento (limite de preço, presente anônimo,
// troca numa noite). A Frau Keller organiza; você tira o Herr Brandt, o homem que "já tem tudo".
// A graça é descobrir o que ele quer de verdade (pela relojoeira, pela vitrine, pela memória da mãe dele)
// e escolher: um presente genérico resolve, o certo emociona e fica na memória dele. Springerle
// (biscoito de anis estampado com forma de madeira entalhada) são tradição real de Baden e da Floresta
// Negra; quem coleciona formas antigas e nunca assou com elas é ficção nossa.
// No fim você abre o seu presente e adivinha quem foi o seu Wichtel pelo cartão.
// Sem dinheiro, sem a Frau Keller ou sem o mercado aberto, sempre há rota (estrela de palha, porta dele).
import type { ItemDef } from '../items'
import type { QuestDef } from '../quest'
import type { PilotLine } from '../pilotLines'
import type { StoryPack } from '../stories'

export const WICHTEL_ID = 'festival-wichteln'

export const WICHTEL_ITEMS: ItemDef[] = [
  { id: 'festival-wichtelzettel', kind: 'documento', nome: 'Wichtelzettel: Herr Brandt', glosa: 'o papelzinho do sorteio: você é o amigo secreto do Herr Brandt', origem: 'frau-keller', usos: [WICHTEL_ID], raridade: 'comum', protegido: true, unico: true },
  { id: 'festival-springerle', kind: 'objeto', nome: 'Springerle in der Blechdose', glosa: 'biscoitos Springerle numa lata, estampados com forma antiga', origem: 'weihnachtsmarkt', usos: [WICHTEL_ID], raridade: 'incomum', protegido: true, unico: true },
  { id: 'festival-lebkuchenherz', kind: 'objeto', nome: 'ein Lebkuchenherz', glosa: 'um coração de pão de mel escrito "Frohe Weihnachten"', origem: 'weihnachtsmarkt', usos: [WICHTEL_ID], raridade: 'comum', protegido: true, unico: true },
  { id: 'festival-strohstern', kind: 'objeto', nome: 'ein Strohstern', glosa: 'uma estrela de palha que você mesmo trançou', origem: 'casa', usos: [WICHTEL_ID], raridade: 'comum', protegido: true, unico: true },
  { id: 'festival-zahnrad-keks', kind: 'lembranca', nome: 'Keks mit Zahnrad', glosa: 'biscoito em forma de engrenagem, com um gata desenhada em glacê: o seu presente de Wichtel', origem: 'frau-sommer', usos: [], raridade: 'comum', unico: true },
]

export const WICHTEL_FATOS: Record<string, string> = {
  'festival-regeln': 'entender as regras do Wichteln',
  'festival-weiss-model': 'descobrir do que o Herr Brandt gosta',
  'festival-hat-geschenk': 'você já tem um presente',
  'festival-karte': 'escrever o cartão',
}

export const WICHTEL_MEMORIA: Record<string, Record<string, { de: string; pt: string }>> = {
  'herr-brandt': {
    'festival-wichtel-springerle': { de: 'Springerle, mit einem alten Model … Wie bei meiner Mutter. Ich weiß bis heute nicht, wer mein Wichtel war. Aber ich habe da so eine Ahnung.', pt: 'Springerle, de forma antiga… Como os da minha mãe. Até hoje não sei quem foi o meu Wichtel. Mas tenho um palpite.' },
  },
  'frau-sommer': {
    'festival-wichtel-erraten': { de: 'Sie haben mich erraten! Die Katze auf dem Keks war wohl zu deutlich, was?', pt: 'Você me descobriu! A gata no biscoito foi óbvia demais, né?' },
  },
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]
const desafio = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'de', modalidade, alvo })
function comAjuda<T extends { id: string; texto: string }>(e: T, texto: string): [T, T & { assistida: true }] {
  return [e, { ...e, id: `${e.id}-ajuda`, texto, assistida: true }]
}

export function wichtelQuest(): QuestDef {
  const R = 'de-altstadt'
  const temGeschenk = { marca: ['festival-hat-geschenk'], sem: ['festival-hat-geschenk'] }
  const dar = (id: string, item: string, texto: string, q: string, extra: object = {}) => ({
    id, acao: 'entregar' as const, texto, para: 'auspacken', op: 'festival-schenken', flags: ['festival-karte'], tomar: { [item]: 1 }, marca: [q], ...extra,
  })
  return {
    id: WICHTEL_ID, version: 1, titulo: 'Wichteln no Advento', casa: R, inicio: 'ziehen', fins: ['fim'],
    nos: [
      {
        id: 'ziehen', regiao: R, lugar: 'porta da Frau Keller', objetivo: 'A Frau Keller está sorteando o amigo secreto do prédio. Entender as regras e tirar um nome.',
        ajuda: H('É um amigo secreto: cada um presenteia alguém sem dizer quem é.', 'As regras estão no bilhete da Frau Keller, ou ela explica.', 'Preste atenção no preço máximo e no dia.', '"höchstens zehn Euro" = no máximo dez euros; "geheim" = segredo.', 'Ouça ou leia: até 10 €, segredo, troca no sábado na casa dela.'),
        saidas: [
          ...comAjuda({ id: 'festival-regeln', acao: 'ouvir' as const, texto: 'Ouvir a Frau Keller explicar e tirar um papelzinho do pote', npc: 'frau-keller', para: 'suche', op: 'festival-zettel', dar: { 'festival-wichtelzettel': 1 }, marca: ['festival-regeln'], desafio: desafio('ouvir', 'entender o limite de preço, o segredo e quando é a troca') }, 'Ouvir a Frau Keller, com legenda'),
          ...comAjuda({ id: 'festival-aushang', acao: 'ler' as const, texto: 'Ler o aviso na escada e pegar um papelzinho do pote ao lado', para: 'suche', op: 'festival-zettel', dar: { 'festival-wichtelzettel': 1 }, marca: ['festival-regeln'], desafio: desafio('ler', 'entender o limite de preço, o segredo e quando é a troca') }, 'Ler o aviso com glosas'),
        ],
      },
      {
        id: 'suche', regiao: R, lugar: 'Altstadt', checkpoint: true,
        objetivo: 'Você tirou o Herr Brandt, o homem que "já tem tudo". O que daria alegria a ele, por até 10 €?',
        ajuda: H('Quem coleciona coisas velhas nem sempre usa o que coleciona.', 'A Frau Sommer conhece o Brandt há anos; a vitrine do antiquário diz o que ele compra.', 'Formas de madeira para biscoito… e biscoito assado com elas.', '"Model" = forma de madeira entalhada; "backen" = assar.', 'Descubra a pista, depois consiga Springerle: no mercado de Natal ou assando com a Frau Keller.'),
        saidas: [
          ...comAjuda({ id: 'festival-tipp-sommer', acao: 'perguntar' as const, texto: 'Perguntar à Frau Sommer do que o Herr Brandt gosta', npc: 'frau-sommer', para: 'suche', marca: ['festival-weiss-model'], sem: ['festival-weiss-model'], treina: ['investigacao'], desafio: desafio('ouvir', 'entender o que ele coleciona e o que nunca fez') }, 'Perguntar à Frau Sommer, com legenda'),
          ...comAjuda({ id: 'festival-schaufenster', acao: 'ler' as const, texto: 'Ler o cartaz na vitrine do antiquário', para: 'suche', marca: ['festival-weiss-model'], sem: ['festival-weiss-model'], treina: ['investigacao'], desafio: desafio('ler', 'descobrir o que o antiquário procura') }, 'Ler o cartaz com glosas'),
          { id: 'festival-springerle-kaufen', acao: 'comprar', texto: 'Comprar uma lata de Springerle na banca da confeitaria (8 €)', evento: 'weihnachtsmarkt', flags: ['festival-weiss-model'], para: 'karte', op: 'festival-geschenk', tomar: { euro: 8 }, dar: { 'festival-springerle': 1 }, ...temGeschenk },
          { id: 'festival-springerle-feilschen', acao: 'comprar', texto: 'Pechinchar a lata no fim da tarde (5 €, Barganha 1)', evento: 'weihnachtsmarkt', skill: { id: 'barganha', nivel: 1 }, flags: ['festival-weiss-model'], para: 'karte', op: 'festival-geschenk', tomar: { euro: 5 }, dar: { 'festival-springerle': 1 }, treina: ['barganha'], ...temGeschenk },
          ...comAjuda({ id: 'festival-backen', acao: 'perguntar' as const, texto: 'Pedir à Frau Keller a forma antiga dela e assar Springerle juntos', npc: 'frau-keller', flags: ['festival-weiss-model'], para: 'karte', op: 'festival-geschenk', dar: { 'festival-springerle': 1 }, treina: ['fabricacao'], ...temGeschenk, desafio: desafio('falar', 'pedir a forma emprestada e dizer para quê, sem estragar o segredo') }, 'Pedir à Frau Keller, com frase-modelo'),
          { id: 'festival-herz', acao: 'comprar', texto: 'Comprar um coração de pão de mel (4 €)', evento: 'weihnachtsmarkt', para: 'karte', op: 'festival-geschenk', tomar: { euro: 4 }, dar: { 'festival-lebkuchenherz': 1 }, ...temGeschenk },
          { id: 'festival-zum-paket', acao: 'examinar', texto: 'Você já tem o presente: ir embrulhar', flags: ['festival-hat-geschenk'], para: 'karte' },
          { id: 'festival-stern', acao: 'combinar', texto: 'Trançar uma estrela de palha em casa (de graça, leva uma noite)', para: 'karte', op: 'festival-geschenk', dar: { 'festival-strohstern': 1 }, treina: ['fabricacao'], ...temGeschenk },
        ],
      },
      {
        id: 'karte', regiao: R, lugar: 'sua casa', checkpoint: true, objetivo: 'Embrulhar o presente e escrever o cartão, sem assinar o seu nome.',
        ajuda: H('No Wichteln, o cartão não revela quem deu.', 'Comece com "Lieber Herr Brandt" e assine como Wichtel.', '"Lieber" para homem, "Liebe" para mulher.', '"Dein Wichtel" ou "Ihr Wichtel" = seu amigo secreto.', 'Escolha o cartão que cumprimenta certo e guarda o segredo.'),
        saidas: [
          ...comAjuda({ id: 'festival-karte', acao: 'anotar' as const, texto: 'Escrever o cartão', para: 'bescherung', marca: ['festival-karte'], desafio: desafio('falar', 'escrever um cartão de Natal certo e anônimo') }, 'Escrever o cartão com modelo'),
          { id: 'festival-karte-kurz', acao: 'anotar', texto: 'Colar só uma etiqueta: "Für Herrn Brandt"', para: 'bescherung', marca: ['festival-karte'] },
        ],
      },
      {
        id: 'bescherung', regiao: R, lugar: 'sala da Frau Keller, noite do Wichteln', checkpoint: true, objetivo: 'Todo mundo põe o presente embaixo da árvore. Entregar o seu.',
        ajuda: H('É só deixar o presente.', 'Se não puder ir, dá para deixar na porta do antiquário.', 'O Herr Brandt vai reagir conforme o presente.', '"Bescherung" = hora de abrir os presentes.', 'Entregue.'),
        saidas: [
          dar('festival-schenken-springerle', 'festival-springerle', 'Pôr a lata de Springerle embaixo da árvore', 'festival-q-springerle', { lembra: { npc: 'herr-brandt', fato: 'festival-wichtel-springerle' } }),
          dar('festival-schenken-herz', 'festival-lebkuchenherz', 'Pôr o coração de pão de mel embaixo da árvore', 'festival-q-herz'),
          dar('festival-schenken-stern', 'festival-strohstern', 'Pôr a estrela de palha embaixo da árvore', 'festival-q-stern'),
        ],
      },
      {
        id: 'auspacken', regiao: R, lugar: 'sala da Frau Keller, noite do Wichteln', checkpoint: true,
        objetivo: 'Agora é a sua vez: um pacotinho com o seu nome. Quem será o seu Wichtel?',
        ajuda: H('O presente e o cartão dizem muito de quem deu.', 'Engrenagem, gata… quem na cidade tem as duas coisas?', 'A relojoeira tem uma gata, a Minka.', '"Zahnrad" = engrenagem; "Katze" = gata.', 'Leia o cartão e diga quem foi.'),
        saidas: [
          ...comAjuda({ id: 'festival-raten', acao: 'ler' as const, texto: 'Ler o cartão do seu presente e adivinhar quem deu', para: 'fim', op: 'festival-mein-geschenk', dar: { 'festival-zahnrad-keks': 1 }, lembra: { npc: 'frau-sommer', fato: 'festival-wichtel-erraten' }, desafio: desafio('ler', 'deduzir pelo cartão quem é o seu amigo secreto') }, 'Ler o cartão com glosas'),
          { id: 'festival-danken', acao: 'examinar', texto: 'Só agradecer à sala inteira e comer o biscoito', para: 'fim', op: 'festival-mein-geschenk', dar: { 'festival-zahnrad-keks': 1 } },
        ],
      },
      { id: 'fim', regiao: R, lugar: 'sala da Frau Keller', objetivo: 'Noite de Wichteln encerrada. O que você deu e o que adivinhou fica na memória de quem estava lá.', saidas: [] },
    ],
  }
}

const V = (x: PilotLine['nivel']['A0']) => x

export const WICHTEL_LINES: PilotLine[] = [
  {
    id: 'festival-regeln', npc: 'frau-keller', lingua: 'de', modalidade: 'ouvir', cena: 'animada, com um pote de papeizinhos e a Luna cheirando tudo',
    nivel: {
      A0: V({ fala: 'Wir machen Wichteln! Das Geschenk kostet höchstens zehn Euro. Es ist geheim. Am Samstag ist die Bescherung bei mir.', glosa: 'A gente vai fazer amigo secreto! O presente custa no máximo dez euros. É segredo. No sábado é a troca na minha casa.', ensina: ['de.A1.presente'], pergunta: 'Quais são as regras?',
        opcoes: ['Até 10 €, em segredo, troca no sábado na casa dela', 'Pelo menos 10 €, em segredo, troca no sábado na casa dela', 'Até 10 €, cada um diz para quem dá, troca no sábado'], certa: 0,
        porque: ['Isso: "höchstens zehn Euro" = no máximo dez; "geheim" = segredo; "am Samstag".', '"höchstens" = no máximo, não "pelo menos" ("mindestens").', '"Es ist geheim": ninguém diz para quem dá.'] }),
      B1: V({ fala: 'Wie jedes Jahr wichteln wir im Haus. Jeder zieht einen Namen und besorgt ein kleines Geschenk, höchstens zehn Euro, gern auch selbst gemacht. Verraten wird nichts! Bescherung ist am Samstag um sieben bei mir, Glühwein gibt es auch ohne Alkohol.', glosa: 'Como todo ano, vamos fazer amigo secreto no prédio. Cada um tira um nome e arruma um presentinho, no máximo dez euros, pode ser feito em casa. Ninguém revela nada! A troca é sábado às sete na minha casa; tem quentão sem álcool também.', ensina: ['de.A1.presente'], pergunta: 'O que vale e o que não vale?',
        opcoes: ['Até 10 €, pode ser feito em casa, ninguém revela quem tirou', 'Até 10 €, tem que ser comprado, ninguém revela quem tirou', 'Até 10 €, pode ser feito em casa, cada um conta quem tirou'], certa: 0,
        porque: ['Isso: "höchstens zehn Euro", "gern auch selbst gemacht" e "Verraten wird nichts".', '"gern auch selbst gemacht" = pode ser feito em casa.', '"Verraten wird nichts" = ninguém revela nada.'] }),
    },
  },
  {
    id: 'festival-aushang', lingua: 'de', modalidade: 'ler', cena: 'folha presa com fita na escada, com uma árvore desenhada',
    nivel: {
      A0: V({ fala: 'Wichteln im Haus! Geschenk: höchstens 10 Euro. Geheim! Bescherung: Samstag, 19 Uhr, bei Keller (1. Stock).', glosa: 'Amigo secreto no prédio! Presente: no máximo 10 euros. Segredo! Troca: sábado, 19h, na casa da Keller (1º andar).', ensina: ['de.A1.presente'], pergunta: 'O que diz o aviso?',
        opcoes: ['Até 10 €, em segredo, troca sábado às 19h na Frau Keller', 'Até 10 €, em segredo, troca sábado às 9h na Frau Keller', 'Até 19 €, em segredo, troca sábado na Frau Keller'], certa: 0,
        porque: ['Isso: "höchstens 10 Euro", "Geheim!" e "Samstag, 19 Uhr".', '"19 Uhr" = sete da noite.', 'O preço é "höchstens 10 Euro"; 19 é a hora.'] }),
      B1: V({ fala: 'Liebe Nachbarn, auch dieses Jahr wird gewichtelt! Bitte bis Mittwoch einen Zettel aus der Dose ziehen. Grenze: höchstens zehn Euro, Selbstgemachtes ist herzlich willkommen. Nicht verraten, wen ihr gezogen habt! Bescherung: Samstag, 19 Uhr, bei Keller.', glosa: 'Caros vizinhos, este ano também tem amigo secreto! Por favor, tirem um papel da lata até quarta. Limite: no máximo dez euros, coisa feita em casa é muito bem-vinda. Não contem quem vocês tiraram! Troca: sábado, 19h, na Keller.', ensina: ['de.A1.presente'], pergunta: 'O que fazer, e até quando?',
        opcoes: ['Tirar um papel até quarta; presente até 10 €, pode ser feito em casa; não contar quem tirou', 'Tirar um papel até sábado; presente até 10 €, pode ser feito em casa; não contar quem tirou', 'Tirar um papel até quarta; presente de pelo menos 10 €; não contar quem tirou'], certa: 0,
        porque: ['Isso: "bis Mittwoch", "höchstens zehn Euro", "Selbstgemachtes … willkommen" e "Nicht verraten".', 'Sábado é a troca; o papel é "bis Mittwoch".', '"höchstens" = no máximo.'] }),
    },
  },
  {
    id: 'festival-tipp-sommer', npc: 'frau-sommer', lingua: 'de', modalidade: 'ouvir', cena: 'baixando a voz, divertida por participar do segredo',
    nivel: {
      A0: V({ fala: 'Herr Brandt? Er sammelt alte Springerle-Model aus Holz. Aber er backt nie! Früher hat seine Mutter immer gebacken.', glosa: 'O Herr Brandt? Ele coleciona formas antigas de madeira para Springerle. Mas ele nunca assa! Antigamente a mãe dele sempre assava.', ensina: ['de.A1.presente', 'de.A1.quando'], pergunta: 'O que daria alegria a ele?',
        opcoes: ['Springerle de verdade, assados com forma antiga, como os da mãe', 'Mais uma forma de madeira para a coleção', 'Uma aula para aprender a assar pão'], certa: 0,
        porque: ['Isso: ele coleciona as formas ("Model"), mas nunca assa ("er backt nie"); a mãe assava.', 'Formas ele já tem muitas; o que falta é o biscoito.', 'É biscoito de forma, não pão, e ele não falou em aprender.'] }),
      B1: V({ fala: 'Der hat eine ganze Wand voller alter Springerle-Model, manche über hundert Jahre alt. Aber gebacken hat er damit noch nie. Früher hat das immer seine Mutter gemacht, und seit sie nicht mehr da ist, hängen die Dinger nur noch an der Wand.', glosa: 'Ele tem uma parede inteira de formas antigas de Springerle, algumas com mais de cem anos. Mas nunca assou com elas. Quem fazia era a mãe dele, e desde que ela se foi, as formas só ficam penduradas.', ensina: ['de.A1.presente', 'de.A1.antigamente'], pergunta: 'O que daria alegria a ele?',
        opcoes: ['Springerle de verdade, assados com forma antiga, como os da mãe', 'Mais uma forma centenária para a parede', 'Uma moldura para pendurar melhor as formas'], certa: 0,
        porque: ['Isso: as formas só ficam na parede desde que a mãe se foi; o que falta é o biscoito.', 'Formas ele tem "eine ganze Wand"; mais uma não muda nada.', 'O problema não é pendurar: é que ninguém mais assa com elas.'] }),
    },
  },
  {
    id: 'festival-schaufenster', lingua: 'de', modalidade: 'ler', cena: 'cartaz amarelado, escrito à mão, entre um globo e uma máquina de escrever',
    nivel: {
      A0: V({ fala: 'Ankauf: alte Springerle-Model aus Holz. Bitte im Laden fragen. Kein Gebäck – nur die Formen!', glosa: 'Compro: formas antigas de madeira para Springerle. Pergunte na loja. Biscoito não, só as formas!', ensina: ['de.A1.presente'], pergunta: 'O que o cartaz revela?',
        opcoes: ['Ele compra formas antigas de madeira para Springerle', 'Ele vende biscoitos Springerle na loja', 'Ele compra biscoitos antigos'], certa: 0,
        porque: ['Isso: "Ankauf" = compra; "Model aus Holz" = formas de madeira.', '"Ankauf" é comprar, não vender; e "Kein Gebäck" = biscoito não.', '"nur die Formen" = só as formas.'] }),
      B1: V({ fala: 'Ankauf von alten Springerle-Modeln aus Birnbaumholz, gern mit Gebrauchsspuren. Rezepte meiner Mutter sind leider verloren gegangen – wer noch eins hat, bekommt einen Kaffee.', glosa: 'Compro formas antigas de Springerle em madeira de pereira, de preferência com marcas de uso. As receitas da minha mãe infelizmente se perderam: quem tiver uma ganha um café.', ensina: ['de.A1.presente'], pergunta: 'O que o cartaz revela além do que ele compra?',
        opcoes: ['Ele perdeu as receitas da mãe: as formas estão lá, mas ninguém assa', 'Ele quer vender as receitas da mãe', 'Ele só compra formas novas, sem uso'], certa: 0,
        porque: ['Isso: "Rezepte meiner Mutter sind … verloren gegangen".', '"verloren gegangen" = se perderam; ele procura, não vende.', '"gern mit Gebrauchsspuren" = de preferência com marcas de uso.'] }),
    },
  },
  {
    id: 'festival-backen', npc: 'frau-keller', lingua: 'de', modalidade: 'falar', cena: 'na cozinha dela, farinha na bancada, a Luna esperando migalhas',
    nivel: {
      A0: V({ fala: 'Frau Keller hat ein altes Springerle-Model. Sie wissen: Es ist ein Geheimnis!', glosa: 'A Frau Keller tem uma forma antiga de Springerle. Você sabe: é segredo!', ensina: ['de.A1.pedir', 'de.A1.presente'], pergunta: 'Peça a forma sem dizer para quem é o presente.',
        opcoes: ['Haben Sie vielleicht ein altes Model? Ich möchte Springerle backen, für mein Wichtel-Geschenk.', 'Haben Sie vielleicht ein altes Model? Ich möchte Springerle backen, für Herrn Brandt.', 'Geben Sie mir Ihr Model. Ich backe Springerle.'], certa: 0,
        porque: ['Isso: pede com educação e diz que é para o Wichtel, sem revelar quem.', 'Dizer "für Herrn Brandt" estraga o segredo!', '"Geben Sie mir" é ordem: soa duro para pedir algo emprestado.'],
        opcoesGlosa: ['A senhora teria uma forma antiga? Quero assar Springerle para o meu presente de Wichtel.', 'A senhora teria uma forma antiga? Quero assar Springerle para o Herr Brandt.', 'Me dê a sua forma. Eu asso Springerle.'] }),
      B1: V({ fala: 'Frau Keller wischt sich das Mehl von den Händen: „Für wen backen Sie denn? Ach nein, nicht sagen!“', glosa: 'A Frau Keller limpa a farinha das mãos: "Para quem você está assando? Ah, não, não conta!"', ensina: ['de.A1.emprestar', 'de.A1.presente'], pergunta: 'Peça a forma emprestada, explique o motivo e guarde o segredo.',
        opcoes: ['Keine Sorge, ich verrate nichts! Könnte ich vielleicht Ihr altes Model ausleihen? Mein Wichtel freut sich bestimmt über selbst gebackene Springerle.', 'Keine Sorge, ich verrate nichts! Könnte ich vielleicht Ihr altes Model ausleihen? Herr Brandt freut sich bestimmt über selbst gebackene Springerle.', 'Ich verrate nichts. Ich brauche Ihr Model, und zwar sofort.'], certa: 0,
        porque: ['Isso: pede com "Könnte ich vielleicht…", diz o motivo e não revela o nome.', 'Você acabou de dizer o nome: o segredo foi embora.', '"und zwar sofort" soa impaciente para quem está emprestando algo.'],
        opcoesGlosa: ['Fique tranquila, não conto nada! Eu poderia pegar emprestada a sua forma antiga? Meu Wichtel com certeza vai gostar de Springerle feitos em casa.', 'Fique tranquila, não conto nada! Eu poderia pegar emprestada a sua forma antiga? O Herr Brandt com certeza vai gostar de Springerle feitos em casa.', 'Não conto nada. Preciso da sua forma, e já.'] }),
    },
  },
  {
    id: 'festival-karte', lingua: 'de', modalidade: 'falar', cena: 'cartão em branco, caneta na mão',
    nivel: {
      A0: V({ fala: 'Die Karte ist für Herrn Brandt. Ihr Name bleibt geheim.', glosa: 'O cartão é para o Herr Brandt. O seu nome fica em segredo.', ensina: ['de.A1.presente'], pergunta: 'Escreva o cartão.',
        opcoes: ['Lieber Herr Brandt, frohe Weihnachten! Ihr Wichtel', 'Liebe Herr Brandt, frohe Weihnachten! Ihr Wichtel', 'Lieber Herr Brandt, frohe Weihnachten! Von Ihrer Nachbarin aus dem 2. Stock'], certa: 0,
        porque: ['Isso: "Lieber" para homem e assinatura de Wichtel.', '"Liebe" é para mulher; para o Herr Brandt é "Lieber".', 'Assinar com o andar entrega quem você é!'],
        opcoesGlosa: ['Querido Herr Brandt, feliz Natal! Seu Wichtel', 'Querida Herr Brandt, feliz Natal! Seu Wichtel', 'Querido Herr Brandt, feliz Natal! Da sua vizinha do 2º andar'] }),
      B1: V({ fala: 'Die Karte soll persönlich klingen, aber nichts verraten.', glosa: 'O cartão deve soar pessoal, mas sem revelar nada.', ensina: ['de.A1.presente'], pergunta: 'Escreva um cartão pessoal e anônimo.',
        opcoes: ['Lieber Herr Brandt, die Model sollen nicht nur an der Wand hängen. Frohe Weihnachten! Ihr Wichtel', 'Liebe Herr Brandt, die Model sollen nicht nur an der Wand hängen. Frohe Weihnachten! Ihr Wichtel', 'Lieber Herr Brandt, die Model sollen nicht nur an der Wand hängen. Frohe Weihnachten! Ihre Nachbarin von nebenan'], certa: 0,
        porque: ['Isso: pessoal (as formas na parede), "Lieber" e anônimo.', '"Liebe" é feminino; para homem, "Lieber".', '"von nebenan" entrega quem escreveu.'],
        opcoesGlosa: ['Querido Herr Brandt, as formas não devem só ficar na parede. Feliz Natal! Seu Wichtel', 'Querida Herr Brandt, as formas não devem só ficar na parede. Feliz Natal! Seu Wichtel', 'Querido Herr Brandt, as formas não devem só ficar na parede. Feliz Natal! Sua vizinha do lado'] }),
    },
  },
  {
    id: 'festival-raten', lingua: 'de', modalidade: 'ler', cena: 'pacotinho de papel pardo, cartão com letra caprichada',
    nivel: {
      A0: V({ fala: 'Frohe Weihnachten! Der Keks ist ein Zahnrad, und die Katze darauf schläft gern auf meiner Werkbank. Dein Wichtel', glosa: 'Feliz Natal! O biscoito é uma engrenagem, e a gata em cima gosta de dormir na minha bancada. Seu Wichtel', ensina: ['de.A1.presente'], pergunta: 'Quem é o seu Wichtel?',
        opcoes: ['A Frau Sommer, a relojoeira', 'O Herr Brandt, o antiquário', 'A Frau Yilmaz, a feirante'], certa: 0,
        porque: ['Isso: engrenagem, bancada ("Werkbank") e uma gata que dorme nela: a Minka da relojoeira.', 'O Herr Brandt é quem você presenteou, e ele não tem gato.', 'A feirante tem banca de frutas, não bancada com engrenagens.'] }),
      B1: V({ fala: 'Frohe Weihnachten! Ein Zahnrad, weil bei mir den ganzen Tag alles tickt, und die Katze, weil jemand sie neulich nach Hause gebracht hat. Danke noch mal! Dein Wichtel', glosa: 'Feliz Natal! Uma engrenagem, porque aqui tudo faz tique-taque o dia inteiro, e a gata, porque alguém a trouxe de volta para casa outro dia. Obrigada de novo! Seu Wichtel', ensina: ['de.A1.presente'], pergunta: 'Quem é o seu Wichtel?',
        opcoes: ['A Frau Sommer, a relojoeira', 'A Frau Keller, a vizinha', 'O Herr Brandt, o antiquário'], certa: 0,
        porque: ['Isso: tudo faz tique-taque ("tickt") e alguém trouxe a gata de volta: a relojoeira.', 'A Frau Keller tem uma cachorra, e a casa dela não "tickt" o dia todo.', 'O Herr Brandt é quem você presenteou.'] }),
    },
  },
]

export const wichtelLineFor = (edgeId: string): PilotLine | undefined => WICHTEL_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))

export const FESTIVAL_WICHTELN: StoryPack = {
  id: 'festival-wichteln', items: WICHTEL_ITEMS, npcs: {},
  diario: [{ id: WICHTEL_ID, nome: 'Wichteln no Advento' }],
  fatos: WICHTEL_FATOS, memoria: WICHTEL_MEMORIA,
  story: id => id === WICHTEL_ID ? { id, def: wichtelQuest(), lineFor: wichtelLineFor, fim: 'O biscoito de engrenagem fica na sua Casa. Volte ao antiquário: o Herr Brandt pode comentar o presente.' } : null,
}
