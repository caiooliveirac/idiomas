// Mistério em capítulos: "O pão que encolheu" (frente de mistérios e histórias da cidade).
// Atividade que diverte até quem já fala alemão: uma acusação na feira da Münsterplatz, pistas que se
// cruzam (peso, saco de papel, placa, mosaico, receita), a decisão de como defender alguém, e um objeto
// antigo que liga a confusão de hoje às medidas de pão gravadas no Münster há 700 anos.
//   1. O pão que encolheu: o Herr Gruber acusa a padeira Frau Hug de vender pão leve; o Marktmeister
//      ameaça uma advertência. Pesar, ler o saco, ouvir a padeira, ver as medidas do Münster, decidir.
//   2. O saco da Gerberau: quem ainda usa os sacos da padaria fechada? A pista leva ao jovem Jonas Kern,
//      que pesa a massa crua e não o pão assado. Explicar o erro e decidir o que fazer com ele.
//   3. A forma de 1317: no inventário da padaria velha há uma forma de madeira entalhada. Comparar com a
//      pedra do Münster, ouvir a historiadora e decidir para onde vai a forma.
// Escolhas viram memória dos NPCs (aba Pessoas) e itens que abrem rotas a mais no capítulo seguinte;
// nenhuma é exigida (o validador explora cada capítulo com o inventário vazio).
// Fatos reais: as medidas de pão no contraforte noroeste da torre do Münster (datas 1270, 1317 e 1320),
// os mosaicos de seixos do Reno nas calçadas diante das lojas, o Münstermarkt diário, a Gerberau e o
// Augustinermuseum. Ficção: as pessoas, a padaria Hug, a forma de 1911 e as datas da família.
// Falas pelas regras de docs/rpg-arquiteto-falas.md (A0 e B1, unidades do currículo, porquê por opção).
import type { ItemDef } from '../items'
import type { QuestDef } from '../quest'
import type { PilotLine } from '../pilotLines'
import type { ArcDef } from '../arcos'
import type { StoryPack } from '../stories'

export const PAO_ARC: ArcDef = {
  id: 'pao', titulo: 'O pão que encolheu', tipo: 'misterio', lugar: 'Münstermarkt',
  capitulos: [
    { quest: 'pao-1', titulo: 'A acusação' },
    { quest: 'pao-2', titulo: 'O saco da Gerberau', gancho: 'Quem ainda usa os sacos da padaria Hug, fechada há dez anos?', depoisDe: 1 },
    { quest: 'pao-3', titulo: 'A forma de 1317', gancho: 'O Jonas achou uma forma de madeira com "1317" entalhado: o mesmo ano de uma das medidas de pão gravadas no Münster.', depoisDe: 1 },
  ],
}

export const PAO_NPCS: Record<string, { nome: string; papel: string; lingua: string }> = {
  'frau-hug': { nome: 'Frau Hug', papel: 'padeira, banca de pão no Münstermarkt', lingua: 'de' },
  'herr-gruber': { nome: 'Herr Gruber', papel: 'aposentado, freguês de toda manhã', lingua: 'de' },
  'herr-albiez': { nome: 'Herr Albiez', papel: 'Marktmeister, fiscal da feira', lingua: 'de' },
  'jonas-kern': { nome: 'Jonas Kern', papel: 'padeiro novo, banca de pão de fermentação natural', lingua: 'de' },
}

export const PAO_ITEMS: ItemDef[] = [
  { id: 'pao-tuete', kind: 'documento', nome: 'die alte Tüte', glosa: 'saco de papel velho da Bäckerei Hug, Gerberau 12', origem: 'herr-gruber', usos: ['pao-2'], raridade: 'comum', unico: true },
  { id: 'pao-brezel', kind: 'lembranca', nome: 'Brezel-Marke von Frau Hug', glosa: 'ficha da Frau Hug: uma Brezel por semana, de agradecimento', origem: 'frau-hug', usos: ['pao-2'], raridade: 'incomum', unico: true },
  { id: 'pao-form', kind: 'objeto', nome: 'die Brotform von 1911', glosa: 'forma de pão de madeira, cópia da medida de 1317 do Münster', origem: 'jonas-kern', usos: ['pao-3'], raridade: 'raro', protegido: true, unico: true },
  { id: 'pao-museum', kind: 'lembranca', nome: 'Dankesbrief vom Augustinermuseum', glosa: 'carta de agradecimento do Augustinermuseum pela forma', origem: 'dr-lenz', usos: [], raridade: 'incomum', unico: true },
  { id: 'pao-foto', kind: 'lembranca', nome: 'Foto: Eröffnung der Bäckerei Hug, 1911', glosa: 'foto da inauguração da padaria Hug em 1911, presente da Frau Hug', origem: 'frau-hug', usos: [], raridade: 'raro', unico: true },
  { id: 'pao-brot', kind: 'lembranca', nome: 'Ein Sauerteigbrot von Jonas', glosa: 'pão de fermentação natural do Jonas, 500 g depois de assado', origem: 'jonas-kern', usos: [], raridade: 'comum', unico: true },
]

export const PAO_FATOS: Record<string, string> = {
  'pao-klage': 'entender a acusação', 'pao-leicht': 'pesar o pão', 'pao-tuete': 'examinar o saco de papel',
  'pao-hug': 'ouvir a Frau Hug', 'pao-nicht-hug': 'provar que o pão não é da Frau Hug', 'pao-brotmass': 'ver as medidas de pão do Münster',
  'pao-kern': 'descobrir quem tem os sacos velhos', 'pao-teig': 'entender como o Jonas pesa', 'pao-erklaert': 'explicar o erro ao Jonas',
  'pao-form': 'pegar a forma', 'pao-1911': 'ler o entalhe da forma', 'pao-geschichte': 'ouvir a Dr. Lenz sobre as medidas', 'pao-passt': 'comparar a forma com a pedra',
}

type Fala = { de: string; pt: string }
export const PAO_MEMORIA: Record<string, Record<string, Fala>> = {
  'frau-hug': {
    'pao-defendeu': { de: 'Da sind Sie ja! Ihre Brezel liegt schon bereit. Herr Albiez grüßt mich jetzt wieder freundlich.', pt: 'Aí está você! Sua Brezel já está separada. O Herr Albiez voltou a me cumprimentar com simpatia.' },
    'pao-advertencia': { de: 'Die Abmahnung hängt noch an meinem Stand. Aber irgendwann kommt die Wahrheit raus, da bin ich sicher.', pt: 'A advertência ainda está pendurada na minha banca. Mas uma hora a verdade aparece, tenho certeza.' },
    'pao-jonas': { de: 'Jonas backt jetzt früh morgens mit mir. Seine Brote wiegen 510 Gramm, ich habe selbst nachgewogen!', pt: 'O Jonas agora assa comigo de madrugada. Os pães dele pesam 510 gramas, eu mesma conferi!' },
    'pao-forma': { de: 'Mein Urgroßvater wäre stolz. Das Foto von 1911 soll bei Ihnen bleiben, Sie haben es verdient.', pt: 'Meu bisavô teria orgulho. A foto de 1911 deve ficar com você, você mereceu.' },
  },
  'herr-albiez': {
    'pao-publico': { de: 'Seit dem öffentlichen Wiegen kommen mehr Leute zum Markt. Alle wollen sehen, ob ihr Brot stimmt.', pt: 'Desde a pesagem pública, vem mais gente à feira. Todo mundo quer ver se o seu pão está certo.' },
    'pao-jonas': { de: 'Gut, dass Sie mit dem jungen Kern zu mir gekommen sind. So ein Fehler passiert, wenn man neu ist.', pt: 'Ainda bem que você veio comigo com o jovem Kern. Esse tipo de erro acontece quando a gente é novo.' },
  },
  'jonas-kern': {
    'pao-segredo': { de: 'Niemand weiß es, nur wir zwei. Meine Brote wiegen jetzt 505 Gramm. Danke!', pt: 'Ninguém sabe, só nós dois. Meus pães agora pesam 505 gramas. Obrigado!' },
    'pao-placa': { de: 'Die Form hängt jetzt an meinem Stand. Die Kunden fragen mich jeden Tag nach der Geschichte.', pt: 'A forma agora está pendurada na minha banca. Os fregueses me perguntam a história todo dia.' },
    'pao-guardou': { de: 'Steht die Form noch bei Ihnen im Regal? Passen Sie gut auf sie auf!', pt: 'A forma ainda está na sua estante? Cuide bem dela!' },
  },
  'dr-lenz': {
    'pao-museu': { de: 'Die Brotform ist jetzt im Augustinermuseum, mit dem Namen Karl Hug. Schauen Sie mal vorbei!', pt: 'A forma de pão agora está no Augustinermuseum, com o nome de Karl Hug. Passe lá para ver!' },
  },
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]
const desafio = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'de', modalidade, alvo })
function comAjuda<T extends { id: string; texto: string }>(e: T, texto: string): [T, T & { assistida: true }] {
  return [e, { ...e, id: `${e.id}-ajuda`, texto, assistida: true }]
}
const R = 'de-altstadt'

export function paoQuest1(): QuestDef {
  const obrigado = { op: 'pao-brezel', dar: { 'pao-brezel': 1 } }
  return {
    id: 'pao-1', version: 1, titulo: 'O pão que encolheu · A acusação', casa: R, inicio: 'stand', fins: ['fim'],
    nos: [
      {
        id: 'stand', regiao: R, lugar: 'banca da Frau Hug, Münstermarkt', objetivo: 'Entender a confusão na banca de pão.',
        ajuda: H('Um freguês está bravo com a padeira.', 'Ouça o Herr Gruber, ou leia o aviso preso na banca.', 'Preste atenção em "zu leicht" e "Gramm".', '"zu leicht" = leve demais; "Abmahnung" = advertência.', 'Ouça com legenda: ele diz que o pão pesa menos do que a etiqueta.'),
        saidas: [
          ...comAjuda({ id: 'pao-gruber', acao: 'ouvir' as const, texto: 'Ouvir o Herr Gruber', npc: 'herr-gruber', para: 'ermitteln', marca: ['pao-klage'], desafio: desafio('ouvir', 'entender a reclamação') }, 'Ouvir o Herr Gruber, com legenda'),
          ...comAjuda({ id: 'pao-aviso', acao: 'ler' as const, texto: 'Ler o aviso do Marktmeister na banca', para: 'ermitteln', marca: ['pao-klage'], desafio: desafio('ler', 'entender o aviso e a ameaça') }, 'Ler o aviso com glosas'),
        ],
      },
      {
        id: 'ermitteln', regiao: R, lugar: 'banca da Frau Hug, Münstermarkt', checkpoint: true, objetivo: 'Descobrir se a Frau Hug vende mesmo pão leve, antes de o Marktmeister decidir.',
        ajuda: H('Peso, embalagem e testemunhas: junte pistas.', 'A banca tem balança; o Herr Gruber ainda está com o saco do pão; a Frau Hug pode explicar.', 'Compare o saco do Herr Gruber com os sacos da banca de hoje.', '"Tüte" = saco de papel; "seit" = desde.', 'Pese o pão, examine o saco e ouça a Frau Hug; depois ligue as pistas.'),
        saidas: [
          ...comAjuda({ id: 'pao-wiegen', acao: 'examinar' as const, texto: 'Pesar o pão do Herr Gruber na balança da banca', para: 'ermitteln', marca: ['pao-leicht'], sem: ['pao-leicht'], treina: ['investigacao'], desafio: desafio('ler', 'ler o peso da etiqueta e da balança') }, 'Pesar o pão, com glosas'),
          ...comAjuda({ id: 'pao-tuete', acao: 'examinar' as const, texto: 'Examinar o saco de papel do Herr Gruber', npc: 'herr-gruber', para: 'ermitteln', op: 'pao-tuete', dar: { 'pao-tuete': 1 }, marca: ['pao-tuete'], sem: ['pao-tuete'], treina: ['investigacao'], desafio: desafio('ler', 'ler o carimbo do saco') }, 'Examinar o saco, com glosas'),
          ...comAjuda({ id: 'pao-hug', acao: 'ouvir' as const, texto: 'Ouvir a Frau Hug', npc: 'frau-hug', para: 'ermitteln', marca: ['pao-hug'], sem: ['pao-hug'], desafio: desafio('ouvir', 'entender a defesa da padeira') }, 'Ouvir a Frau Hug, com legenda'),
          { id: 'pao-deduzir', acao: 'examinar', texto: 'Ligar o saco e o que a Frau Hug disse: de quem é esse pão?', flags: ['pao-tuete', 'pao-hug'], para: 'ermitteln', marca: ['pao-nicht-hug'], sem: ['pao-nicht-hug'], treina: ['investigacao'] },
          { id: 'pao-deduzir-rapido', acao: 'examinar', texto: 'Pelo saco amarelado e pelo peso, você já percebe que o pão não é da banca (Investigação 1)', flags: ['pao-tuete', 'pao-leicht'], skill: { id: 'investigacao', nivel: 1 }, para: 'ermitteln', marca: ['pao-nicht-hug'], sem: ['pao-nicht-hug'] },
          { id: 'pao-zum-muenster', acao: 'examinar', texto: 'Ir ao pé da torre do Münster, do outro lado da praça', para: 'muenster' },
          { id: 'pao-zu-albiez', acao: 'examinar', texto: 'Falar com o Herr Albiez, o Marktmeister', para: 'albiez' },
        ],
      },
      {
        id: 'muenster', regiao: R, lugar: 'torre do Münster, contraforte noroeste', objetivo: 'Ver as medidas de pão gravadas na pedra.',
        ajuda: H('Na Idade Média, a feira tinha regras para o tamanho do pão.', 'A Dr. Lenz está guiando um grupo ao pé da torre.', 'Repare nas formas e nos anos gravados.', '"im Mittelalter" = na Idade Média; "mussten" = tinham que.', 'Ouça com legenda: as formas mostravam o tamanho mínimo do pão.'),
        saidas: [
          ...comAjuda({ id: 'pao-lenz', acao: 'ouvir' as const, texto: 'Ouvir a Dr. Lenz explicar as formas na pedra', npc: 'dr-lenz', para: 'ermitteln', marca: ['pao-brotmass'], sem: ['pao-brotmass'], desafio: desafio('ouvir', 'entender para que serviam as medidas') }, 'Ouvir a Dr. Lenz, com legenda'),
          { id: 'pao-muenster-zurueck', acao: 'examinar', texto: 'Voltar à banca', para: 'ermitteln' },
        ],
      },
      {
        id: 'albiez', regiao: R, lugar: 'Münstermarkt, mesa do Marktmeister', checkpoint: true, objetivo: 'O Herr Albiez quer dar uma advertência à Frau Hug. O que você faz?',
        ajuda: H('Você pode defender a Frau Hug, propor outra saída ou deixar o Marktmeister decidir.', 'Para defender, ajuda ter provado de quem é o pão.', 'O saco velho e o que a Frau Hug contou mostram que o pão não é dela.', '"weil" = porque, com o verbo no fim.', 'Qualquer escolha termina o capítulo; cada uma é lembrada.'),
        saidas: [
          ...comAjuda({ id: 'pao-defender', acao: 'perguntar' as const, texto: 'Defender a Frau Hug com as provas', npc: 'herr-albiez', flags: ['pao-nicht-hug'], para: 'fim', ...obrigado, lembra: { npc: 'frau-hug', fato: 'pao-defendeu' }, desafio: desafio('falar', 'discordar com educação e dar o motivo') }, 'Defender a Frau Hug, com frase-modelo'),
          { id: 'pao-publico', acao: 'perguntar', texto: 'Propor pesar em público todos os pães da feira, como no tempo das medidas do Münster', npc: 'herr-albiez', flags: ['pao-brotmass'], para: 'fim', ...obrigado, lembra: { npc: 'herr-albiez', fato: 'pao-publico' } },
          { id: 'pao-deixar', acao: 'examinar', texto: 'Deixar o Marktmeister decidir sozinho', para: 'fim', lembra: { npc: 'frau-hug', fato: 'pao-advertencia' } },
          { id: 'pao-albiez-zurueck', acao: 'examinar', texto: 'Voltar à banca para investigar mais', para: 'ermitteln' },
        ],
      },
      { id: 'fim', regiao: R, lugar: 'Münstermarkt', objetivo: 'A confusão passou, mas o saco velho continua sem explicação: a padaria da Gerberau fechou há dez anos. Quem ainda usa esses sacos?', saidas: [] },
    ],
  }
}

export function paoQuest2(): QuestDef {
  const fim = (id: string, texto: string, extra: object) => ({ id, acao: 'combinar' as const, texto, para: 'fim', op: 'pao-form', dar: { 'pao-form': 1 }, ...extra })
  return {
    id: 'pao-2', version: 1, titulo: 'O pão que encolheu · O saco da Gerberau', casa: R, inicio: 'markt', fins: ['fim'],
    nos: [
      {
        id: 'markt', regiao: R, lugar: 'Münstermarkt', objetivo: 'Descobrir quem ainda usa os sacos velhos da padaria Hug.',
        ajuda: H('O saco veio de algum lugar.', 'O Herr Gruber lembra onde comprou; a padaria velha fica na Gerberau.', 'A porta da padaria velha tem uma placa.', '"Stand" = banca; "neben" = ao lado de.', 'Ouça o Herr Gruber ou vá à Gerberau ler a placa.'),
        saidas: [
          ...comAjuda({ id: 'pao-gruber-wo', acao: 'ouvir' as const, texto: 'Perguntar ao Herr Gruber onde comprou aquele pão', npc: 'herr-gruber', para: 'markt', marca: ['pao-kern'], sem: ['pao-kern'], desafio: desafio('ouvir', 'entender onde ele comprou') }, 'Ouvir o Herr Gruber, com legenda'),
          { id: 'pao-zur-gerberau', acao: 'examinar', texto: 'Ir à Gerberau 12, a padaria velha', para: 'gerberau' },
          { id: 'pao-zum-kern', acao: 'examinar', texto: 'Ir à banca do lado norte do Münster', flags: ['pao-kern'], para: 'kern' },
        ],
      },
      {
        id: 'gerberau', regiao: R, lugar: 'Gerberau 12, a padaria fechada', objetivo: 'Ver o que sobrou da padaria velha.',
        ajuda: H('A loja está fechada, mas alguém ficou com o que havia nela.', 'Leia a placa na porta.', 'O nome e o número da banca estão na placa.', '"Inventar" = o que havia na loja; "übernommen" = assumiu, ficou com.', 'Leia com glosas: o Jonas Kern ficou com tudo e vende na feira.'),
        saidas: [
          { id: 'pao-mosaik', acao: 'examinar', texto: 'Olhar o mosaico de seixos na calçada: um pretzel e "1911"', para: 'gerberau', marca: ['pao-mosaik'], sem: ['pao-mosaik'] },
          ...comAjuda({ id: 'pao-schild', acao: 'ler' as const, texto: 'Ler a placa na porta', para: 'gerberau', marca: ['pao-kern'], sem: ['pao-kern'], desafio: desafio('ler', 'entender quem ficou com a padaria e onde ele está') }, 'Ler a placa com glosas'),
          { id: 'pao-gerberau-kern', acao: 'examinar', texto: 'Ir à banca do Jonas Kern', flags: ['pao-kern'], para: 'kern' },
          { id: 'pao-gerberau-zurueck', acao: 'examinar', texto: 'Voltar ao Münstermarkt', para: 'markt' },
        ],
      },
      {
        id: 'kern', regiao: R, lugar: 'banca do Jonas Kern, lado norte do Münster', checkpoint: true, objetivo: 'Entender por que o pão do Jonas sai leve.',
        ajuda: H('O Jonas jura que pesa tudo.', 'Ouça como ele trabalha, ou leia o caderno de receitas na banca.', 'A ordem importa: quando ele pesa?', '"erst … dann" = primeiro… depois; "Teig" = massa.', 'Ele pesa a massa crua; no forno o pão perde água. Explique isso a ele.'),
        saidas: [
          ...comAjuda({ id: 'pao-kern-hoeren', acao: 'ouvir' as const, texto: 'Ouvir o Jonas', npc: 'jonas-kern', para: 'kern', marca: ['pao-teig'], sem: ['pao-teig'], treina: ['fabricacao'], desafio: desafio('ouvir', 'entender quando ele pesa') }, 'Ouvir o Jonas, com legenda'),
          ...comAjuda({ id: 'pao-rezept', acao: 'ler' as const, texto: 'Ler o caderno de receitas na banca', para: 'kern', marca: ['pao-teig'], sem: ['pao-teig'], treina: ['fabricacao'], desafio: desafio('ler', 'entender a receita e o que ela pesa') }, 'Ler a receita com glosas'),
          ...comAjuda({ id: 'pao-erklaeren', acao: 'perguntar' as const, texto: 'Explicar ao Jonas o que está errado', npc: 'jonas-kern', flags: ['pao-teig'], para: 'rat', op: 'pao-erklaert', marca: ['pao-erklaert'], desafio: desafio('falar', 'explicar o erro e dizer o que fazer') }, 'Explicar ao Jonas, com frase-modelo'),
          { id: 'pao-zettel', acao: 'anotar', texto: 'Deixar um bilhete na banca: "pese mais massa, o pão perde água no forno"', flags: ['pao-teig'], para: 'rat', op: 'pao-erklaert', marca: ['pao-erklaert'] },
          { id: 'pao-kern-zurueck', acao: 'examinar', texto: 'Voltar ao Münstermarkt', para: 'markt' },
        ],
      },
      {
        id: 'rat', regiao: R, lugar: 'banca do Jonas Kern', checkpoint: true, objetivo: 'O Jonas entendeu, mas tem medo da conferência do Marktmeister. E agora?',
        ajuda: H('Você pode juntar o Jonas com quem sabe, levar o caso ao Marktmeister ou guardar segredo.', 'A Frau Hug só confia em quem a ajudou no capítulo anterior.', 'Cada escolha muda o que as pessoas lembram.', '"zusammen" = juntos.', 'Qualquer escolha termina o capítulo.'),
        saidas: [
          fim('pao-juntar', 'Apresentar o Jonas à Frau Hug: ela confia em você e pode ensiná-lo (ficha da Brezel)', { npc: 'frau-hug', requer: { 'pao-brezel': 1 }, lembra: { npc: 'frau-hug', fato: 'pao-jonas' } }),
          fim('pao-marktmeister', 'Ir com o Jonas ao Herr Albiez e explicar o erro antes da conferência', { npc: 'herr-albiez', lembra: { npc: 'herr-albiez', fato: 'pao-jonas' } }),
          fim('pao-segredo', 'Deixar o Jonas corrigir sozinho, sem contar a ninguém', { lembra: { npc: 'jonas-kern', fato: 'pao-segredo' } }),
        ],
      },
      { id: 'fim', regiao: R, lugar: 'banca do Jonas Kern', objetivo: 'Arrumando a caixa da padaria velha, o Jonas te entrega uma forma de madeira com "1317" entalhado. O mesmo ano de uma das medidas de pão do Münster…', saidas: [] },
    ],
  }
}

export function paoQuest3(): QuestDef {
  const destino = (id: string, texto: string, extra: object) => ({ id, acao: 'entregar' as const, texto, para: 'fim', op: 'pao-destino', tomar: { 'pao-form': 1 }, ...extra })
  return {
    id: 'pao-3', version: 1, titulo: 'O pão que encolheu · A forma de 1317', casa: R, inicio: 'start', fins: ['fim'],
    nos: [
      {
        id: 'start', regiao: R, lugar: 'banca do Jonas Kern', objetivo: 'Pegar a forma de madeira e descobrir o que ela é.',
        ajuda: H('A forma estava no inventário da padaria velha.', 'O Jonas está com ela; se ele não estiver, a Frau Hug guardou.', 'Se a forma já está na sua bolsa, é só examinar.', '"Brotform" = forma de pão.', 'Pegue a forma com quem estiver na feira.'),
        saidas: [
          { id: 'pao-mit-form', acao: 'examinar', texto: 'Tirar a forma da bolsa', requer: { 'pao-form': 1 }, para: 'untersuchen', marca: ['pao-form'] },
          { id: 'pao-form-jonas', acao: 'pegar', texto: 'Pegar a forma com o Jonas', npc: 'jonas-kern', para: 'untersuchen', op: 'pao-form3', dar: { 'pao-form': 1 }, marca: ['pao-form'] },
          { id: 'pao-form-hug', acao: 'pegar', texto: 'Pegar a forma com a Frau Hug, que guardou para você', npc: 'frau-hug', para: 'untersuchen', op: 'pao-form3', dar: { 'pao-form': 1 }, marca: ['pao-form'] },
        ],
      },
      {
        id: 'untersuchen', regiao: R, lugar: 'Münstermarkt', checkpoint: true, objetivo: 'Descobrir de onde vem a forma e se ela bate com a medida do Münster.',
        ajuda: H('Toda forma entalhada conta quem a fez.', 'Leia o entalhe no fundo da forma e leve-a até a torre.', 'Compare a forma com a pedra de 1317.', '"nachgeschnitzt" = entalhado como cópia.', 'Leia o entalhe, compare na pedra e ouça a Dr. Lenz; depois decida.'),
        saidas: [
          ...comAjuda({ id: 'pao-form-lesen', acao: 'ler' as const, texto: 'Ler o entalhe no fundo da forma', para: 'untersuchen', marca: ['pao-1911'], sem: ['pao-1911'], treina: ['avaliacao'], desafio: desafio('ler', 'ler quem fez, quando e por quê') }, 'Ler o entalhe com glosas'),
          { id: 'pao-zum-muenster3', acao: 'examinar', texto: 'Levar a forma até a torre do Münster', para: 'muenster' },
          { id: 'pao-entscheiden', acao: 'examinar', texto: 'Decidir o que fazer com a forma', para: 'entscheidung' },
        ],
      },
      {
        id: 'muenster', regiao: R, lugar: 'torre do Münster, contraforte noroeste', objetivo: 'Comparar a forma com as medidas na pedra.',
        ajuda: H('Na pedra há pães de 1270, 1317 e 1320.', 'Encoste a forma na pedra; a Dr. Lenz está por perto.', 'Procure o pão redondo de 1317.', '"Das passt" = encaixa, bate.', 'Compare e ouça a Dr. Lenz com legenda.'),
        saidas: [
          { id: 'pao-vergleichen', acao: 'examinar', texto: 'Encostar a forma no pão redondo de 1317 gravado na pedra', para: 'muenster', marca: ['pao-passt'], sem: ['pao-passt'], treina: ['avaliacao'] },
          ...comAjuda({ id: 'pao-lenz3', acao: 'ouvir' as const, texto: 'Ouvir a Dr. Lenz', npc: 'dr-lenz', para: 'muenster', marca: ['pao-geschichte'], sem: ['pao-geschichte'], desafio: desafio('ouvir', 'entender para que serviam as medidas') }, 'Ouvir a Dr. Lenz, com legenda'),
          { id: 'pao-muenster3-zurueck', acao: 'examinar', texto: 'Voltar à praça', para: 'untersuchen' },
        ],
      },
      {
        id: 'entscheidung', regiao: R, lugar: 'Münstermarkt', checkpoint: true, objetivo: 'A forma é sua. Museu, família Hug, banca do Jonas ou estante de casa?',
        ajuda: H('Cada destino deixa uma lembrança diferente.', 'O museu quer a história completa; a Frau Hug, saber de quem era; o Jonas, uma prova de pão honesto.', 'O que você descobriu abre os destinos.', '"Urgroßvater" = bisavô.', 'Qualquer escolha termina o mistério.'),
        saidas: [
          ...comAjuda(destino('pao-museum', 'Oferecer a forma ao Augustinermuseum, pela Dr. Lenz', { npc: 'dr-lenz', flags: ['pao-1911', 'pao-geschichte'], dar: { 'pao-museum': 1 }, lembra: { npc: 'dr-lenz', fato: 'pao-museu' }, desafio: desafio('falar', 'aceitar e dar o motivo') }), 'Oferecer ao museu, com frase-modelo'),
          destino('pao-zur-familie', 'Devolver a forma à Frau Hug: era do bisavô dela', { npc: 'frau-hug', flags: ['pao-1911'], dar: { 'pao-foto': 1 }, lembra: { npc: 'frau-hug', fato: 'pao-forma' } }),
          destino('pao-an-den-stand', 'Sugerir ao Jonas pendurar a forma na banca, como prova de pão do tamanho certo', { npc: 'jonas-kern', flags: ['pao-passt'], dar: { 'pao-brot': 1 }, lembra: { npc: 'jonas-kern', fato: 'pao-placa' } }),
          { id: 'pao-behalten', acao: 'examinar', texto: 'Guardar a forma na estante de casa', para: 'fim', lembra: { npc: 'jonas-kern', fato: 'pao-guardou' } },
          { id: 'pao-entscheidung-zurueck', acao: 'examinar', texto: 'Investigar mais antes de decidir', para: 'untersuchen' },
        ],
      },
      { id: 'fim', regiao: R, lugar: 'Münstermarkt', objetivo: 'O pão da Münsterplatz voltou a ter o tamanho certo, e a forma de 1911 tem destino. As pessoas da feira vão lembrar de você.', saidas: [] },
    ],
  }
}

const V = (x: PilotLine['nivel']['A0']) => x

export const PAO_LINES: PilotLine[] = [
  // capítulo 1
  {
    id: 'pao-gruber', npc: 'herr-gruber', lingua: 'de', modalidade: 'ouvir', cena: 'irritado, sacudindo o pão diante da banca',
    nivel: {
      A0: V({ fala: 'Das Brot ist zu klein! Fünfhundert Gramm? Nein, das ist zu leicht!', glosa: 'O pão está pequeno demais! Quinhentos gramas? Não, isto está leve demais!', ensina: ['de.A1.peso'], pergunta: 'Do que o Herr Gruber reclama?',
        opcoes: ['O pão está leve demais para 500 gramas', 'O pão está caro demais', 'O pão está duro demais'], certa: 0,
        porque: ['Isso: "zu klein", "zu leicht" e "Fünfhundert Gramm".', 'Ele não fala de preço ("teuer"); fala de peso ("Gramm", "leicht").', '"leicht" = leve; duro seria "hart".'] }),
      B1: V({ fala: 'Seit zwanzig Jahren kaufe ich hier jeden Morgen mein Bauernbrot. Fünfhundert Gramm, steht auf dem Schild. Das stimmt nicht: Zu Hause auf der Waage waren es nur vierhundertdreißig! Der Marktmeister soll sich das ansehen.', glosa: 'Há vinte anos compro aqui meu pão toda manhã. Quinhentos gramas, diz a placa. Não é verdade: em casa, na balança, deu só quatrocentos e trinta! O Marktmeister tem que ver isso.', ensina: ['de.A1.peso', 'de.A2.argumentar'], pergunta: 'O que o Herr Gruber diz que aconteceu?',
        opcoes: ['Pesou em casa e deu 430 g, não 500 g', 'Pesou na banca e deu 430 g, não 500 g', 'Pesou em casa e deu 530 g, mais do que a placa diz'], certa: 0,
        porque: ['Isso: "Zu Hause auf der Waage waren es nur vierhundertdreißig".', '"Zu Hause" = em casa, não na banca.', '"vierhundertdreißig" = 430; e "nur" = só, menos do que a placa.'] }),
    },
  },
  {
    id: 'pao-aviso', lingua: 'de', modalidade: 'ler', cena: 'aviso oficial preso com fita na banca',
    nivel: {
      A0: V({ fala: 'Marktamt Freiburg. Frau Hug: Brot zu leicht! Morgen um 10 Uhr: Kontrolle mit der Waage. – Albiez, Marktmeister', glosa: 'Fiscalização da feira de Freiburg. Frau Hug: pão leve demais! Amanhã às 10 horas: conferência com a balança. – Albiez, Marktmeister', ensina: ['de.A1.peso'], pergunta: 'O que diz o aviso?',
        opcoes: ['O pão está leve, e amanhã às 10 há conferência com balança', 'O pão está leve, e a banca fecha amanhã às 10', 'O pão está caro, e amanhã às 10 há conferência'], certa: 0,
        porque: ['Isso: "Brot zu leicht" e "Morgen um 10 Uhr: Kontrolle mit der Waage".', '"Kontrolle" = conferência; nada fala em fechar ("geschlossen").', '"leicht" = leve; o aviso não fala de preço.'] }),
      B1: V({ fala: 'Marktamt Freiburg. Gegen den Stand Hug gibt es eine Beschwerde: Das Bauernbrot sei zu leicht. Morgen um 10 Uhr komme ich zur Kontrolle mit der Waage. Ein Brot mit 500 Gramm auf dem Schild darf nicht weniger wiegen, sonst gibt es eine Abmahnung. – Albiez, Marktmeister', glosa: 'Fiscalização da feira de Freiburg. Há uma queixa contra a banca Hug: o pão estaria leve demais. Amanhã às 10 venho conferir com a balança. Um pão com 500 gramas na placa não pode pesar menos, senão há advertência. – Albiez, Marktmeister', ensina: ['de.A1.peso', 'de.A2.conselhos'], pergunta: 'O que acontece se o pão pesar menos que 500 g?',
        opcoes: ['A Frau Hug leva uma advertência', 'A Frau Hug tem que fechar a banca', 'O Herr Gruber recebe o dinheiro de volta'], certa: 0,
        porque: ['Isso: "sonst gibt es eine Abmahnung" = senão, há uma advertência.', 'O aviso fala de "Abmahnung" (advertência), não de fechar a banca.', 'O aviso não fala em devolver dinheiro; fala de advertência à banca.'] }),
    },
  },
  {
    id: 'pao-wiegen', lingua: 'de', modalidade: 'ler', cena: 'visor da balança ao lado da etiqueta do pão',
    nivel: {
      A0: V({ fala: 'Bauernbrot · 500 g · 4,20 €. Die Waage zeigt: 430 g.', glosa: 'Pão camponês · 500 g · 4,20 €. A balança mostra: 430 g.', ensina: ['de.A1.peso'], pergunta: 'O que a balança mostra?',
        opcoes: ['O pão tem 70 g a menos do que diz a etiqueta', 'O pão tem 70 g a mais do que diz a etiqueta', 'O pão custa 4,30 €'], certa: 0,
        porque: ['Isso: a etiqueta diz 500 g e a balança ("Waage") mostra 430 g.', '430 é menos que 500.', '4,20 € é o preço; 430 é o peso na balança, em gramas.'] }),
      B1: V({ fala: 'Etikett: Bauernbrot, Roggen und Weizen, 500 g, 4,20 €, heute früh gebacken. Die Waage zeigt 430 g. Ein zweites Brot, direkt aus der Kiste von Frau Hug, wiegt 512 Gramm.', glosa: 'Etiqueta: pão camponês, centeio e trigo, 500 g, 4,20 €, assado hoje cedo. A balança mostra 430 g. Um segundo pão, tirado direto da caixa da Frau Hug, pesa 512 gramas.', ensina: ['de.A1.peso'], pergunta: 'O que a pesagem mostra?',
        opcoes: ['O pão do Herr Gruber está leve, mas um pão tirado agora da caixa da Frau Hug tem o peso certo', 'Os dois pães estão leves demais', 'O pão do Herr Gruber tem o peso certo, e o da caixa está leve'], certa: 0,
        porque: ['Isso: 430 g × 512 g "direkt aus der Kiste von Frau Hug".', 'O segundo pão pesa 512 g ("wiegt 512 Gramm"), mais do que os 500 g da etiqueta.', 'Ao contrário: os 430 g são do pão do Herr Gruber.'] }),
    },
  },
  {
    id: 'pao-tuete', npc: 'herr-gruber', lingua: 'de', modalidade: 'ler', cena: 'saco de papel amassado, carimbo apagado',
    nivel: {
      A0: V({ fala: 'Bäckerei Hug · Gerberau 12 · seit 1911', glosa: 'Padaria Hug · Gerberau 12 · desde 1911', ensina: ['de.A1.lojas'], pergunta: 'O que o saco diz?',
        opcoes: ['Padaria Hug, na rua Gerberau 12, desde 1911', 'Padaria Hug, na feira da Münsterplatz, desde 1911', 'Padaria Hug, na rua Gerberau 12, até 1911'], certa: 0,
        porque: ['Isso: "Bäckerei Hug · Gerberau 12 · seit 1911".', 'O endereço do saco é a Gerberau 12, não a feira.', '"seit" = desde, não até.'] }),
      B1: V({ fala: 'Bäckerei Hug · Gerberau 12 · seit 1911 · Täglich frisch für Sie gebacken. Das Papier ist vergilbt, der Stempel verblasst: Diese Tüte ist sicher viele Jahre alt.', glosa: 'Padaria Hug · Gerberau 12 · desde 1911 · Assado fresquinho todo dia para você. O papel está amarelado, o carimbo desbotado: este saco certamente tem muitos anos.', ensina: ['de.A1.lojas'], pergunta: 'O que o saco revela?',
        opcoes: ['É um saco antigo da padaria Hug, de quando ela ficava na Gerberau', 'É um saco novo da banca da Frau Hug na feira', 'É um saco antigo de outra padaria da Gerberau'], certa: 0,
        porque: ['Isso: "vergilbt", "verblasst", "viele Jahre alt" e o endereço na Gerberau.', 'O papel está amarelado ("vergilbt"): não é novo.', 'O carimbo diz "Bäckerei Hug".'] }),
    },
  },
  {
    id: 'pao-hug', npc: 'frau-hug', lingua: 'de', modalidade: 'ouvir', cena: 'ofendida, mas calma, arrumando os pães',
    nivel: {
      A0: V({ fala: 'Mein Brot wiegt immer 500 Gramm. Und die Tüte? Die ist alt! Meine Bäckerei in der Gerberau ist seit zehn Jahren zu.', glosa: 'Meu pão sempre pesa 500 gramas. E o saco? É velho! Minha padaria na Gerberau está fechada há dez anos.', ensina: ['de.A1.peso', 'de.A1.lojas'], pergunta: 'O que a Frau Hug diz do saco?',
        opcoes: ['É velho: a padaria dela na Gerberau fechou há dez anos', 'É novo: ela abriu a padaria na Gerberau há dez anos', 'É velho, mas ela ainda usa esses sacos na banca'], certa: 0,
        porque: ['Isso: "Die ist alt!" e "seit zehn Jahren zu" = fechada há dez anos.', '"zu" = fechada; e ela diz "alt", velho.', 'Ela diz que a padaria está fechada; não fala em usar o saco.'] }),
      B1: V({ fala: 'Mein Bauernbrot wiegt immer etwas mehr als 500 Gramm, das können Sie gern nachwiegen. Aber diese Tüte … die habe ich nicht mehr, seit die Bäckerei vor zehn Jahren aus der Gerberau auf den Markt gezogen ist. Wer hat die denn noch?', glosa: 'Meu pão camponês sempre pesa um pouco mais de 500 gramas, pode pesar de novo. Mas este saco… eu não tenho mais, desde que a padaria se mudou da Gerberau para a feira, há dez anos. Quem ainda tem isso?', ensina: ['de.A1.peso', 'de.B1.relato'], pergunta: 'O que ela diz?',
        opcoes: ['Não usa mais esses sacos desde que se mudou da Gerberau para a feira, há dez anos', 'Ainda usa esses sacos, desde que se mudou da Gerberau para a feira', 'Mudou-se da feira para a Gerberau há dez anos'], certa: 0,
        porque: ['Isso: "die habe ich nicht mehr, seit … gezogen ist".', '"nicht mehr" = não… mais: ela não usa.', 'Ao contrário: "aus der Gerberau auf den Markt" = da Gerberau para a feira.'] }),
    },
  },
  {
    id: 'pao-lenz', npc: 'dr-lenz', lingua: 'de', modalidade: 'ouvir', cena: 'guiando um grupo ao pé da torre, apontando a pedra',
    nivel: {
      A0: V({ fala: 'Schauen Sie hier, am Turm: Brote aus Stein! 1270, 1317, 1320. Früher war ein Brot zu klein? Dann gab es Ärger.', glosa: 'Olhem aqui, na torre: pães de pedra! 1270, 1317, 1320. Antigamente, o pão estava pequeno demais? Aí dava problema.', ensina: ['de.A1.antigamente', 'de.A1.peso'], pergunta: 'O que são as formas na torre?',
        opcoes: ['Medidas de pão em pedra, de antigamente', 'Desenhos de pão feitos por turistas', 'Medidas de pão em pedra, de 1920'], certa: 0,
        porque: ['Isso: "Brote aus Stein", as datas e "früher" = antigamente.', 'As datas são de 700 anos atrás; não são de turistas.', 'Os anos são 1270, 1317 e 1320.'] }),
      B1: V({ fala: 'Hier am Turm sehen Sie die alten Brotmaße: 1270, 1317, 1320. Im Mittelalter mussten die Bäcker ihr Brot mindestens so groß backen wie diese Formen. Wenn das Getreide teuer war, blieb der Preis gleich, und das Brot wurde kleiner. Die Formen zeigten allen, wie groß ein Brot sein musste.', glosa: 'Aqui na torre vocês veem as antigas medidas de pão: 1270, 1317, 1320. Na Idade Média, os padeiros tinham que assar o pão pelo menos do tamanho destas formas. Quando o grão estava caro, o preço continuava igual e o pão ficava menor. As formas mostravam a todos o tamanho que um pão tinha que ter.', ensina: ['de.A1.antigamente'], pergunta: 'Como funcionava?',
        opcoes: ['O preço era fixo; com o grão caro o pão diminuía, e as formas mostravam o tamanho certo', 'O tamanho era fixo; com o grão caro o preço subia', 'Os padeiros escolhiam o tamanho, e as formas eram só decoração'], certa: 0,
        porque: ['Isso: "blieb der Preis gleich, und das Brot wurde kleiner" e "wie groß ein Brot sein musste".', 'Ao contrário: "der Preis blieb gleich" = o preço ficava igual.', '"mussten" = tinham que: as formas eram a regra, não enfeite.'] }),
    },
  },
  {
    id: 'pao-defender', npc: 'herr-albiez', lingua: 'de', modalidade: 'falar', cena: 'Marktmeister de prancheta, desconfiado mas justo',
    nivel: {
      A0: V({ fala: 'Herr Albiez: „Das Brot ist zu leicht. Frau Hug bekommt eine Abmahnung.“', glosa: 'Herr Albiez: "O pão está leve demais. A Frau Hug leva uma advertência."', ensina: ['de.A1.peso'], pergunta: 'Defenda a Frau Hug.',
        opcoes: ['Das Brot ist nicht von Frau Hug. Die Tüte ist alt.', 'Das Brot ist von Frau Hug. Die Tüte ist alt.', 'Das Brot ist nicht zu leicht. Die Waage ist alt.'], certa: 0,
        porque: ['Isso: o pão não é dela ("nicht von Frau Hug"), e o saco velho prova.', 'Sem o "nicht", você confirma a acusação.', 'A balança mostrou 430 g: o pão é leve, sim. A prova é o saco.'],
        opcoesGlosa: ['O pão não é da Frau Hug. O saco é velho.', 'O pão é da Frau Hug. O saco é velho.', 'O pão não está leve demais. A balança é velha.'] }),
      B1: V({ fala: 'Herr Albiez: „Vierhundertdreißig Gramm. Da ist nichts zu machen, Frau Hug bekommt eine Abmahnung.“', glosa: 'Herr Albiez: "Quatrocentos e trinta gramas. Não tem jeito, a Frau Hug leva uma advertência."', ensina: ['de.A2.argumentar', 'de.A1.peso'], pergunta: 'Discorde com educação e dê o motivo.',
        opcoes: ['Das stimmt nicht ganz. Das Brot ist nicht von Frau Hug, weil die Tüte zehn Jahre alt ist. Und ihr Brot aus der Kiste wiegt 512 Gramm.', 'Das stimmt nicht ganz. Das Brot ist nicht von Frau Hug, weil die Tüte ist zehn Jahre alt. Und ihr Brot aus der Kiste wiegt 512 Gramm.', 'Das stimmt nicht ganz. Das Brot ist nicht von Frau Hug, weil die Tüte zehn Jahre alt ist. Und ihr Brot aus der Kiste wiegt 430 Gramm.'], certa: 0,
        porque: ['Isso: "weil" manda o verbo para o fim ("alt ist"), e os 512 g provam que o pão dela está certo.', 'Quase: depois de "weil" o verbo vai para o fim: "weil die Tüte zehn Jahre alt ist".', '430 g é o pão do Herr Gruber; o da caixa dela pesou 512 g.'],
        opcoesGlosa: ['Não é bem assim. O pão não é da Frau Hug, porque o saco tem dez anos. E o pão dela, da caixa, pesa 512 gramas.', 'Não é bem assim. O pão não é da Frau Hug, porque o saco tem dez anos (ordem errada). E o pão dela pesa 512 gramas.', 'Não é bem assim. O pão não é da Frau Hug, porque o saco tem dez anos. E o pão dela, da caixa, pesa 430 gramas.'] }),
    },
  },
  // capítulo 2
  {
    id: 'pao-gruber-wo', npc: 'herr-gruber', lingua: 'de', modalidade: 'ouvir', cena: 'sem graça, lembrando',
    nivel: {
      A0: V({ fala: 'Oh … Das Brot ist nicht von Frau Hug. Es ist von einem Stand neben der Tür vom Münster. Ein junger Mann.', glosa: 'Ah… O pão não é da Frau Hug. É de uma banca ao lado da porta do Münster. Um rapaz.', ensina: ['de.A1.onde', 'de.A1.lojas'], pergunta: 'Onde o Herr Gruber comprou o pão?',
        opcoes: ['Numa banca ao lado da porta do Münster, de um rapaz', 'Na banca da Frau Hug, ao lado da porta do Münster', 'Numa banca dentro do Münster, de um rapaz'], certa: 0,
        porque: ['Isso: "neben der Tür vom Münster" e "ein junger Mann".', 'Ele mesmo diz: "nicht von Frau Hug".', '"neben" = ao lado de, não dentro ("in").'] }),
      B1: V({ fala: 'Ach, wie peinlich. An dem Morgen war bei Frau Hug so eine lange Schlange, da bin ich zum neuen Stand an der Nordseite gegangen, neben der Tür vom Münster. Ein junger Mann, Sauerteigbrot. Die Tüte sah aus wie immer, deshalb habe ich gar nicht nachgedacht.', glosa: 'Ai, que vergonha. Naquela manhã a fila na Frau Hug estava enorme, aí fui à banca nova do lado norte, ao lado da porta do Münster. Um rapaz, pão de fermentação natural. O saco parecia o de sempre, por isso nem pensei.', ensina: ['de.A1.onde', 'de.A1.lojas'], pergunta: 'Por que ele achou que o pão era da Frau Hug?',
        opcoes: ['Porque o saco parecia o de sempre', 'Porque o rapaz disse que era da Frau Hug', 'Porque a fila era na banca da Frau Hug'], certa: 0,
        porque: ['Isso: "Die Tüte sah aus wie immer".', 'Ele não conta nada do que o rapaz disse.', 'A fila foi o motivo de ir a outra banca, não da confusão.'] }),
    },
  },
  {
    id: 'pao-schild', lingua: 'de', modalidade: 'ler', cena: 'placa na porta de vidro empoeirada',
    nivel: {
      A0: V({ fala: 'Geschlossen. Die alten Sachen von der Bäckerei hat Jonas Kern. Sie finden ihn am Münstermarkt, Stand 14.', glosa: 'Fechado. As coisas velhas da padaria estão com o Jonas Kern. Você o encontra no Münstermarkt, banca 14.', ensina: ['de.A1.lojas'], pergunta: 'Onde está quem ficou com as coisas da padaria?',
        opcoes: ['Na feira do Münster, banca 14', 'Na feira do Münster, banca 40', 'Na Gerberau, na loja ao lado'], certa: 0,
        porque: ['Isso: "am Münstermarkt, Stand 14".', 'É "14" (vierzehn), não 40 (vierzig).', 'A loja está fechada ("Geschlossen"): ele está na feira.'] }),
      B1: V({ fala: 'Geschlossen – Laden zu vermieten. Das Inventar der alten Bäckerei Hug (Öfen, Regale, Tüten) hat Jonas Kern übernommen. Sie finden ihn seit Oktober mit seinem Sauerteigbrot am Münstermarkt, Nordseite, Stand 14.', glosa: 'Fechado – loja para alugar. O inventário da antiga padaria Hug (fornos, prateleiras, sacos) ficou com o Jonas Kern. Desde outubro você o encontra com o pão de fermentação natural no Münstermarkt, lado norte, banca 14.', ensina: ['de.A2.recado', 'de.A1.lojas'], pergunta: 'O que a placa conta?',
        opcoes: ['O Jonas Kern ficou com fornos, prateleiras e sacos, e vende pão na feira desde outubro', 'O Jonas Kern alugou a loja e reabre em outubro', 'A Frau Hug vendeu os sacos ao Jonas em outubro e voltou à Gerberau'], certa: 0,
        porque: ['Isso: "hat Jonas Kern übernommen" e "seit Oktober … am Münstermarkt".', 'A loja está para alugar ("zu vermieten"); o Jonas está na feira.', 'A placa não diz quando a Frau Hug vendeu, nem que ela voltou.'] }),
    },
  },
  {
    id: 'pao-kern-hoeren', npc: 'jonas-kern', lingua: 'de', modalidade: 'ouvir', cena: 'orgulhoso do pão, mãos cheias de farinha',
    nivel: {
      A0: V({ fala: 'Mein Teig wiegt genau 500 Gramm. Erst wiege ich den Teig, dann backe ich das Brot. Eine Stunde.', glosa: 'Minha massa pesa exatamente 500 gramas. Primeiro peso a massa, depois asso o pão. Uma hora.', ensina: ['de.A1.peso', 'de.A1.instrucoes'], pergunta: 'Quando o Jonas pesa?',
        opcoes: ['Antes de assar: pesa a massa crua', 'Depois de assar: pesa o pão pronto', 'Ele não pesa nada'], certa: 0,
        porque: ['Isso: "Erst wiege ich den Teig, dann backe ich".', '"Erst … dann" = primeiro… depois: a pesagem vem antes.', '"wiege" é do verbo wiegen, pesar: ele pesa, sim.'] }),
      B1: V({ fala: 'Ich mache alles genau so, wie es im Rezept steht: Erst wiege ich jeden Teig ab, exakt 500 Gramm, dann kommt er eine Stunde in den Ofen. Ich verstehe einfach nicht, warum die Kunden sagen, das Brot sei zu leicht.', glosa: 'Faço tudo exatamente como está na receita: primeiro peso cada massa, 500 gramas certinho, depois ela vai uma hora ao forno. Simplesmente não entendo por que os fregueses dizem que o pão está leve demais.', ensina: ['de.A1.instrucoes', 'de.A1.peso'], pergunta: 'Onde está o erro do Jonas?',
        opcoes: ['Ele pesa 500 g de massa crua, e o pão perde peso no forno', 'Ele deixa o pão duas horas no forno', 'Ele pesa o pão depois de assar e corta um pedaço'], certa: 0,
        porque: ['Isso: "Erst wiege ich jeden Teig ab … dann … in den Ofen": no forno a massa perde água.', '"eine Stunde" = uma hora.', 'Ele pesa antes ("erst"), não depois.'] }),
    },
  },
  {
    id: 'pao-rezept', lingua: 'de', modalidade: 'ler', cena: 'caderno de receitas do avô do Jonas, letra caprichada',
    nivel: {
      A0: V({ fala: 'Bauernbrot: 500 g Teig. Erst 60 Minuten ruhen, dann 60 Minuten backen. Fertig!', glosa: 'Pão camponês: 500 g de massa. Primeiro 60 minutos de descanso, depois 60 minutos de forno. Pronto!', ensina: ['de.A1.instrucoes'], pergunta: 'O que a receita manda pesar?',
        opcoes: ['A massa: 500 g antes de assar', 'O pão pronto: 500 g depois de assar', 'A farinha: 500 g'], certa: 0,
        porque: ['Isso: "500 g Teig", e "Teig" é a massa crua.', 'A receita fala em "Teig" (massa), não em pão pronto.', 'O que pesa 500 g é a massa ("Teig"), não a farinha ("Mehl").'] }),
      B1: V({ fala: 'Rezept von Opa Kern: Für ein Brot 500 g Teig abwiegen. Erst eine Stunde ruhen lassen, dann bei 230 Grad eine Stunde backen. Wichtig: Beim Backen verliert das Brot Wasser!', glosa: 'Receita do vovô Kern: para um pão, pesar 500 g de massa. Primeiro deixar descansar uma hora, depois assar a 230 graus por uma hora. Importante: ao assar, o pão perde água!', ensina: ['de.A1.instrucoes'], pergunta: 'O que o Jonas não percebeu na receita?',
        opcoes: ['Que o pão perde água no forno e sai mais leve que a massa', 'Que o pão tem que assar a 320 graus', 'Que a massa precisa descansar duas horas'], certa: 0,
        porque: ['Isso: "Beim Backen verliert das Brot Wasser!".', '"230 Grad" = 230 graus.', '"eine Stunde ruhen" = descansar uma hora.'] }),
    },
  },
  {
    id: 'pao-erklaeren', npc: 'jonas-kern', lingua: 'de', modalidade: 'falar', cena: 'preocupado, esperando você explicar',
    nivel: {
      A0: V({ fala: 'Jonas: „500 Gramm Teig … und das Brot ist zu leicht? Warum?“', glosa: 'Jonas: "500 gramas de massa… e o pão está leve demais? Por quê?"', ensina: ['de.A1.peso'], pergunta: 'Explique o erro ao Jonas.',
        opcoes: ['Das Brot verliert Wasser im Ofen. Nehmen Sie mehr Teig.', 'Das Brot verliert Wasser im Ofen. Nehmen Sie weniger Teig.', 'Das Brot bekommt Wasser im Ofen. Nehmen Sie mehr Teig.'], certa: 0,
        porque: ['Isso: no forno o pão perde água ("verliert Wasser"); então precisa de mais massa.', 'Com menos massa o pão fica ainda mais leve.', 'No forno o pão perde água, não ganha ("bekommt").'],
        opcoesGlosa: ['O pão perde água no forno. Use mais massa.', 'O pão perde água no forno. Use menos massa.', 'O pão ganha água no forno. Use mais massa.'] }),
      B1: V({ fala: 'Jonas: „Ich wiege doch jeden Teig ganz genau ab, so wie es im Rezept steht! Was mache ich falsch?“', glosa: 'Jonas: "Mas eu peso cada massa certinho, como está na receita! O que estou fazendo de errado?"', ensina: ['de.A2.argumentar', 'de.A1.instrucoes'], pergunta: 'Explique o erro e diga o que fazer.',
        opcoes: ['Ich glaube, dass das Brot im Ofen Wasser verliert. Wiegen Sie erst mehr Teig ab, ungefähr 570 Gramm, dann wiegt das Brot 500.', 'Ich glaube, dass das Brot im Ofen Wasser verliert. Wiegen Sie erst weniger Teig ab, ungefähr 430 Gramm, dann wiegt das Brot 500.', 'Ich glaube, dass verliert das Brot im Ofen Wasser. Wiegen Sie erst mehr Teig ab, ungefähr 570 Gramm, dann wiegt das Brot 500.'], certa: 0,
        porque: ['Isso: "dass" manda o verbo para o fim, e mais massa compensa a água que sai no forno.', 'Com menos massa o pão sai ainda mais leve.', 'Depois de "dass" o verbo vai para o fim: "dass das Brot im Ofen Wasser verliert".'],
        opcoesGlosa: ['Acho que o pão perde água no forno. Pese primeiro mais massa, uns 570 gramas, aí o pão fica com 500.', 'Acho que o pão perde água no forno. Pese primeiro menos massa, uns 430 gramas, aí o pão fica com 500.', 'Acho que o pão perde água no forno (ordem errada). Pese primeiro mais massa, uns 570 gramas.'] }),
    },
  },
  // capítulo 3
  {
    id: 'pao-form-lesen', lingua: 'de', modalidade: 'ler', cena: 'entalhe no fundo da forma, meio gasto',
    nivel: {
      A0: V({ fala: 'Diese Form ist von Karl Hug, 1911. Kopie: Brotmaß von 1317 am Münster. Bäckerei Hug, Gerberau.', glosa: 'Esta forma é de Karl Hug, 1911. Cópia: medida de pão de 1317 no Münster. Padaria Hug, Gerberau.', ensina: ['de.A1.procedencia', 'de.A1.lojas'], pergunta: 'O que é a forma?',
        opcoes: ['Uma cópia de 1911, feita por Karl Hug, da medida de 1317 do Münster', 'Uma forma original de 1317, feita por Karl Hug', 'Uma cópia de 1317 de uma forma de 1911'], certa: 0,
        porque: ['Isso: "ist von Karl Hug, 1911" e "Brotmaß von 1317 am Münster".', 'Karl Hug fez em 1911; 1317 é o ano da medida que ele copiou.', 'Ao contrário: a medida é de 1317 e a cópia, de 1911.'] }),
      B1: V({ fala: 'Nachgeschnitzt im Jahre 1911 von Karl Hug, zur Eröffnung seiner Bäckerei in der Gerberau. Vorbild: das runde Brotmaß von 1317 am Freiburger Münster. Damit kein Kunde sagen kann, mein Brot sei zu klein.', glosa: 'Entalhada como cópia no ano de 1911 por Karl Hug, para a inauguração da padaria dele na Gerberau. Modelo: a medida redonda de pão de 1317 no Münster de Freiburg. Para que nenhum freguês possa dizer que meu pão é pequeno demais.', ensina: ['de.A1.lojas', 'de.A1.peso'], pergunta: 'Por que Karl Hug fez a forma?',
        opcoes: ['Para provar aos fregueses que o pão dele tinha o tamanho certo', 'Para vender formas na inauguração da padaria', 'Para substituir a medida de pedra do Münster'], certa: 0,
        porque: ['Isso: "Damit kein Kunde sagen kann, mein Brot sei zu klein".', 'Ele fez para a padaria dele ("zur Eröffnung seiner Bäckerei"), não para vender.', 'A pedra do Münster foi o modelo ("Vorbild"), não algo a substituir.'] }),
    },
  },
  {
    id: 'pao-lenz3', npc: 'dr-lenz', lingua: 'de', modalidade: 'ouvir', cena: 'entusiasmada, segurando a forma junto da pedra',
    nivel: {
      A0: V({ fala: 'Ja, das passt! Das runde Brot von 1317. Früher war das die Regel für alle Bäcker hier am Markt.', glosa: 'Sim, encaixa! O pão redondo de 1317. Antigamente, essa era a regra para todos os padeiros aqui da feira.', ensina: ['de.A1.antigamente'], pergunta: 'O que a Dr. Lenz diz?',
        opcoes: ['A forma bate com o pão redondo de 1317, que antigamente era a regra dos padeiros', 'A forma bate com o pão comprido de 1270', 'A forma não bate com nenhuma medida'], certa: 0,
        porque: ['Isso: "Das passt! Das runde Brot von 1317" e "Früher war das die Regel".', '"rund" = redondo; e o ano é 1317.', '"Das passt" = encaixa, bate.'] }),
      B1: V({ fala: 'Unglaublich, das passt genau! Damals hat die Stadt die Maße am Münster angebracht, damit jeder auf dem Markt nachprüfen konnte. Und Ihr Karl Hug hat das 1911 kopiert, damit niemand sagen kann, er backe zu kleine Brote.', glosa: 'Incrível, encaixa direitinho! Naquela época a cidade colocou as medidas no Münster para que qualquer um na feira pudesse conferir. E o seu Karl Hug copiou isso em 1911, para que ninguém pudesse dizer que ele assava pães pequenos demais.', ensina: ['de.A1.antigamente', 'de.A1.peso'], pergunta: 'Para que serviam as medidas no Münster?',
        opcoes: ['Para qualquer pessoa na feira poder conferir o tamanho do pão', 'Para os padeiros enfeitarem a igreja', 'Para marcar o preço do pão de cada ano'], certa: 0,
        porque: ['Isso: "damit jeder auf dem Markt nachprüfen konnte".', 'Eram medidas ("Maße") para conferir, não enfeite.', 'Marcavam o tamanho ("Maße"), não o preço.'] }),
    },
  },
  {
    id: 'pao-museum', npc: 'dr-lenz', lingua: 'de', modalidade: 'falar', cena: 'com a forma nas mãos, esperançosa',
    nivel: {
      A0: V({ fala: 'Dr. Lenz: „Das Augustinermuseum möchte die Form gern zeigen. Und Sie?“', glosa: 'Dr. Lenz: "O Augustinermuseum gostaria de expor a forma. E você?"', ensina: ['de.A1.convite'], pergunta: 'Aceite e peça que o nome de quem fez a forma apareça.',
        opcoes: ['Gern! Aber bitte mit dem Namen von Karl Hug.', 'Leider nicht. Aber bitte mit dem Namen von Karl Hug.', 'Gern! Aber bitte mit dem Namen von Jonas Kern.'], certa: 0,
        porque: ['Isso: "Gern" aceita, e o nome de quem fez a forma vai junto.', '"Leider nicht" = infelizmente não: assim você recusa.', 'Quem fez a forma foi Karl Hug, em 1911; o Jonas só achou.'],
        opcoesGlosa: ['Com prazer! Mas, por favor, com o nome de Karl Hug.', 'Infelizmente não. Mas, por favor, com o nome de Karl Hug.', 'Com prazer! Mas, por favor, com o nome de Jonas Kern.'] }),
      B1: V({ fala: 'Dr. Lenz: „Das Augustinermuseum würde die Form gern in der Ausstellung über den Münstermarkt zeigen. Was meinen Sie?“', glosa: 'Dr. Lenz: "O Augustinermuseum gostaria de mostrar a forma na exposição sobre o Münstermarkt. O que você acha?"', ensina: ['de.A2.argumentar', 'de.A1.convite'], pergunta: 'Aceite e dê um motivo.',
        opcoes: ['Gern, weil die Geschichte allen gehört. Ich glaube, dass Frau Hug sich freut, wenn der Name ihres Urgroßvaters dabei steht.', 'Gern, weil die Geschichte allen gehört. Ich glaube, dass Frau Hug sich freut, wenn der Name ihres Urenkels dabei steht.', 'Gern, weil gehört die Geschichte allen. Ich glaube, dass Frau Hug sich freut, wenn der Name ihres Urgroßvaters dabei steht.'], certa: 0,
        porque: ['Isso: aceita com um motivo ("weil … gehört") e lembra quem fez a forma.', '"Urenkel" = bisneto; Karl Hug é o bisavô ("Urgroßvater") dela.', 'Depois de "weil" o verbo vai para o fim: "weil die Geschichte allen gehört".'],
        opcoesGlosa: ['Com prazer, porque a história é de todos. Acho que a Frau Hug vai ficar feliz se o nome do bisavô dela estiver junto.', 'Com prazer, porque a história é de todos. Acho que a Frau Hug vai ficar feliz se o nome do bisneto dela estiver junto.', 'Com prazer, porque a história é de todos (ordem errada). Acho que a Frau Hug vai ficar feliz com o nome do bisavô.'] }),
    },
  },
]

export const paoLineFor = (edgeId: string): PilotLine | undefined => PAO_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))

const QUESTS: Record<string, () => QuestDef> = { 'pao-1': paoQuest1, 'pao-2': paoQuest2, 'pao-3': paoQuest3 }
const FIM: Record<string, string> = {
  'pao-1': 'Capítulo 1 de 3. O saco velho continua sem explicação: o próximo capítulo abre no próximo dia em que você jogar.',
  'pao-2': 'Capítulo 2 de 3. A forma de 1911 está com você: o último capítulo abre no próximo dia em que você jogar.',
  'pao-3': 'Mistério resolvido. Veja em Pessoas quem lembra de você, e a estante na aba Casa.',
}

export const MISTERIO_PAO: StoryPack = {
  id: 'misterio-pao', items: PAO_ITEMS, npcs: PAO_NPCS, fatos: PAO_FATOS, memoria: PAO_MEMORIA, arcos: [PAO_ARC],
  story: id => QUESTS[id] ? { id, def: QUESTS[id](), lineFor: paoLineFor, fim: FIM[id], arco: { arc: PAO_ARC, capitulo: id } } : null,
}
