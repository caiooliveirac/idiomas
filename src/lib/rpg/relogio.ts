// A feira das descobertas (vertical slice, direção criativa §23): o relógio cuco do Herr Brandt.
// Atividade que diverte até quem já fala alemão: descobrir de onde vem um objeto antigo cruzando pistas,
// escolher como conseguir a peça que falta (cada rota custa e rende coisas diferentes), restaurar numa
// oficina e decidir o destino do objeto (vender, emprestar à exposição ou guardar), com consequência real:
// dinheiro, plaqueta, objeto na estante e o que as pessoas lembram depois.
// A língua participa onde a atividade pede: ler a marca e a etiqueta, ouvir a historiadora e a relojoeira,
// negociar na banca, contar ao entalhador quem fez o relógio. Skills e o Weihnachtsmarkt abrem rotas a
// mais, nunca a única (validate.ts). Fatos: Furtwangen e o entalhe de cucos da Floresta Negra são reais;
// Johann Wehrle, a oficina e a carta são ficção.
import type { ItemDef } from './items'
import type { QuestDef } from './quest'
import type { PilotLine } from './pilotLines'

export const RELOGIO_NPCS: Record<string, { nome: string; papel: string; lingua: string }> = {
  'frau-sommer': { nome: 'Frau Sommer', papel: 'relojoeira, oficina na Konviktstraße', lingua: 'de' },
  'toni-wehrle': { nome: 'Toni Wehrle', papel: 'entalhador da Floresta Negra, banca no Weihnachtsmarkt', lingua: 'de' },
  'dr-lenz': { nome: 'Dr. Lenz', papel: 'historiadora do arquivo da cidade', lingua: 'de' },
}

// Quem só aparece com o evento ativo (visitante): o mundo e a Aventura o tiram de cena fora dele.
export const VISITANTES: Record<string, string> = { 'toni-wehrle': 'weihnachtsmarkt' }

export const RELOGIO_ITEMS: ItemDef[] = [
  { id: 'uhr-defekt', kind: 'objeto', nome: 'die alte Kuckucksuhr', glosa: 'o relógio cuco antigo, sem o cuco', origem: 'herr-brandt', usos: ['feira-relogio'], raridade: 'incomum', protegido: true, unico: true },
  { id: 'kuckuck-original', kind: 'objeto', nome: 'der Original-Kuckuck', glosa: 'o cuco original de 1887, achado numa caixa de peças', origem: 'herr-brandt', usos: ['feira-relogio'], raridade: 'raro', protegido: true, unico: true },
  { id: 'kuckuck-wehrle', kind: 'objeto', nome: 'ein Kuckuck nach Wehrle-Art', glosa: 'cuco entalhado pelo bisneto do relojoeiro, fiel ao original', origem: 'toni-wehrle', usos: ['feira-relogio'], raridade: 'incomum', protegido: true, unico: true },
  { id: 'kuckuck-neu', kind: 'objeto', nome: 'ein neuer Kuckuck', glosa: 'cuco novo, comprado na banca', origem: 'toni-wehrle', usos: ['feira-relogio'], raridade: 'comum', protegido: true, unico: true },
  { id: 'kuckuck-alt', kind: 'objeto', nome: 'ein alter Kuckuck', glosa: 'cuco antigo de outra fábrica, da caixa do pai da Frau Keller', origem: 'frau-keller', usos: ['feira-relogio'], raridade: 'comum', protegido: true, unico: true },
  { id: 'kuckuck-werkstatt', kind: 'objeto', nome: 'ein einfacher Werkstatt-Kuckuck', glosa: 'cuco simples de reposição, da gaveta da oficina', origem: 'frau-sommer', usos: ['feira-relogio'], raridade: 'comum', protegido: true, unico: true },
  { id: 'kuckucksuhr', kind: 'objeto', nome: 'die Kuckucksuhr von 1887', glosa: 'o relógio cuco restaurado, funcionando', origem: 'frau-sommer', usos: ['casa'], raridade: 'raro', unico: true },
  { id: 'plakette', kind: 'lembranca', nome: 'Plakette: Leihgabe zur Uhrenausstellung', glosa: 'plaqueta de quem emprestou o relógio para a exposição', origem: 'herr-brandt', usos: [], raridade: 'incomum', unico: true },
  { id: 'tasse', kind: 'lembranca', nome: 'Tasse vom Weihnachtsmarkt', glosa: 'caneca do mercado de Natal (você ficou com ela em vez de devolver o Pfand)', origem: 'toni-wehrle', usos: [], raridade: 'comum', unico: true },
]

// Como cada fato aparece quando falta (motivo de uma passagem fechada), em português.
export const FATOS: Record<string, string> = {
  'spur-marke': 'examinar a marca do relógio', 'spur-etikett': 'decifrar a etiqueta', 'spur-carta': 'ouvir a carta no arquivo',
  'oficina-wehrle': 'descobrir quem fez o relógio', anleitung: 'entender as instruções da oficina', auftrag: 'falar com o Herr Brandt',
  'q-original': 'só com o cuco original de 1887', 'q-replica': 'só com uma réplica fiel', 'tem-cuco': 'você já tem um cuco',
  'endereco-laurent': 'ler o bilhete em francês', 'recado-brandt': 'ler o aviso da porta', 'pedido-mapa': 'ouvir o pedido da feirante',
}

// O que cada pessoa diz depois, pelo que lembra da aventura (bonds.lembrar com o id do NPC).
export const MEMORIA_FALAS: Record<string, Record<string, { de: string; pt: string }>> = {
  'herr-brandt': {
    'vendeu-original': { de: 'Ihre Uhr hat einen Sammler aus Basel glücklich gemacht. Er fragt, ob Sie noch mehr finden.', pt: 'O seu relógio deixou feliz um colecionador de Basileia. Ele pergunta se você acha mais.' },
    vendeu: { de: 'Die Uhr ist schon weg, ein Tourist hat sie gekauft. Danke für die Arbeit!', pt: 'O relógio já foi, um turista comprou. Obrigado pelo trabalho!' },
    emprestou: { de: 'Alle bleiben vor Ihrer Uhr stehen! Und um zwölf ruft der Kuckuck. Die Kinder lieben das.', pt: 'Todo mundo para na frente do seu relógio! E ao meio-dia o cuco canta. As crianças adoram.' },
    guardou: { de: 'Und? Ruft der Kuckuck noch pünktlich? Schade für die Ausstellung, aber bei Ihnen ist sie gut aufgehoben.', pt: 'E aí? O cuco ainda canta na hora certa? Pena para a exposição, mas com você ele está em boas mãos.' },
  },
  'toni-wehrle': {
    bisneto: { de: 'Ich habe meiner Mutter von der Uhr erzählt. Sie hat geweint. Nächstes Jahr bringe ich alte Fotos mit.', pt: 'Contei à minha mãe sobre o relógio. Ela chorou. Ano que vem eu trago fotos antigas.' },
  },
  'frau-sommer': {
    restaurou: { de: 'Die Wehrle-Uhr? So ein schönes Werk hatte ich lange nicht auf dem Tisch.', pt: 'O relógio do Wehrle? Fazia tempo que não tinha um mecanismo tão bonito na bancada.' },
  },
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]
const desafio = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'de', modalidade, alvo })
function comAjuda<T extends { id: string; texto: string }>(e: T, texto: string): [T, T & { assistida: true }] {
  return [e, { ...e, id: `${e.id}-ajuda`, texto, assistida: true }]
}
const brandt = (fato: string) => ({ npc: 'herr-brandt', fato })

export function relogioQuest(): QuestDef {
  const recebeUhr = { op: 'uhr', dar: { 'uhr-defekt': 1 }, marca: ['auftrag'] }
  const einbauen = (id: string, bird: string, q: string, texto: string) => ({
    id, acao: 'combinar' as const, texto, para: 'entscheidung', op: 'restauro', flags: ['anleitung'],
    tomar: { 'uhr-defekt': 1, [bird]: 1 }, dar: { kuckucksuhr: 1 }, marca: [q], treina: ['fabricacao'],
    lembra: { npc: 'frau-sommer', fato: 'restaurou' },
  })
  return {
    id: 'feira-relogio', version: 1, titulo: 'O relógio cuco do Herr Brandt', casa: 'de-altstadt', inicio: 'laden', fins: ['fim'],
    nos: [
      {
        id: 'laden', regiao: 'de-altstadt', lugar: 'Antiquariat Brandt', objetivo: 'Ver o que o Herr Brandt quer mostrar.',
        ajuda: H('O antiquário achou um relógio antigo.', 'Ele está no balcão; se não estiver, deixou um bilhete.', 'Preste atenção em "Kuckuck" e "fehlt".', '"Der Kuckuck fehlt" = falta o cuco.', 'Ouça com legenda: falta o cuco e é para a exposição.'),
        saidas: [
          ...comAjuda({ id: 'brandt-uhr', acao: 'ouvir' as const, texto: 'Ouvir o Herr Brandt', npc: 'herr-brandt', para: 'spuren', ...recebeUhr, desafio: desafio('ouvir', 'entender o pedido e o trato') }, 'Ouvir o Herr Brandt, com legenda'),
          ...comAjuda({ id: 'brandt-zettel', acao: 'ler' as const, texto: 'Ler o bilhete no balcão', para: 'spuren', ...recebeUhr, desafio: desafio('ler', 'entender o recado e onde está o relógio') }, 'Ler o bilhete com glosas'),
        ],
      },
      {
        id: 'spuren', regiao: 'de-altstadt', lugar: 'Antiquariat Brandt', checkpoint: true, objetivo: 'Descobrir de onde vem o relógio e conseguir um cuco para ele.',
        ajuda: H('Falta o cuco. Saber quem fez o relógio ajuda a achar um cuco à altura.', 'Há uma marca no verso e uma etiqueta rasgada; o arquivo da cidade lê cartas antigas.', 'Marca e etiqueta juntas dizem quem fez; o mercado de Natal tem um entalhador.', '"Uhrmacher" = relojoeiro; "handgeschnitzt" = entalhado à mão.', 'Examine a marca e a etiqueta, depois ligue as pistas.'),
        saidas: [
          ...comAjuda({ id: 'marke', acao: 'examinar' as const, texto: 'Examinar a marca no verso do relógio', para: 'spuren', marca: ['spur-marke'], sem: ['spur-marke'], treina: ['avaliacao'], desafio: desafio('ler', 'ler quem fez, onde e quando') }, 'Examinar a marca, com glosas'),
          ...comAjuda({ id: 'etikett', acao: 'ler' as const, texto: 'Decifrar a etiqueta rasgada', para: 'spuren', marca: ['spur-etikett'], sem: ['spur-etikett'], treina: ['investigacao'], desafio: desafio('ler', 'completar uma etiqueta incompleta') }, 'Decifrar a etiqueta, com glosas'),
          { id: 'deduzir', acao: 'examinar', texto: 'Ligar a marca e a etiqueta: quem fez o relógio?', flags: ['spur-marke', 'spur-etikett'], para: 'spuren', marca: ['oficina-wehrle'], sem: ['oficina-wehrle'], treina: ['investigacao'] },
          { id: 'deduzir-carta', acao: 'examinar', texto: 'Ligar a marca e a carta: quem fez o relógio?', flags: ['spur-marke', 'spur-carta'], para: 'spuren', marca: ['oficina-wehrle'], sem: ['oficina-wehrle'], treina: ['investigacao'] },
          { id: 'deduzir-rapido', acao: 'examinar', texto: 'Só pela marca, você já sabe de que oficina é (Investigação 1)', flags: ['spur-marke'], skill: { id: 'investigacao', nivel: 1 }, para: 'spuren', marca: ['oficina-wehrle'], sem: ['oficina-wehrle'] },
          { id: 'hinterzimmer', acao: 'examinar', texto: 'Revirar a caixa de peças dos fundos e reconhecer o cuco original (Avaliação 1)', skill: { id: 'avaliacao', nivel: 1 }, para: 'spuren', op: 'kuckuck-original', dar: { 'kuckuck-original': 1 }, marca: ['achou-original', 'tem-cuco'], sem: ['tem-cuco'], treina: ['avaliacao'] },
          ...comAjuda({ id: 'keller-kiste', acao: 'perguntar' as const, texto: 'Perguntar à Frau Keller pelas peças do pai dela', npc: 'frau-keller', para: 'spuren', op: 'kuckuck-alt', dar: { 'kuckuck-alt': 1 }, marca: ['tem-cuco'], sem: ['tem-cuco'], desafio: desafio('falar', 'pedir um favor e dizer para quê') }, 'Perguntar à Frau Keller, com frase-modelo'),
          { id: 'zum-archiv', acao: 'examinar', texto: 'Ir ao arquivo da cidade', para: 'archiv' },
          { id: 'zum-markt', acao: 'examinar', texto: 'Ir ao mercado de Natal', para: 'stand' },
          { id: 'zur-werkstatt', acao: 'examinar', texto: 'Levar o relógio à oficina da Frau Sommer', para: 'werkstatt' },
        ],
      },
      {
        id: 'archiv', regiao: 'de-altstadt', lugar: 'arquivo da cidade', objetivo: 'Ver se há algum papel sobre o relojoeiro.',
        ajuda: H('Arquivos guardam cartas de comerciantes e artesãos.', 'A Dr. Lenz conhece o acervo.', 'Ela vai ler uma carta em letra antiga.', '"aus Nussbaum" = de nogueira; "sein Sohn" = o filho dele.', 'Ouça com legenda.'),
        saidas: [
          ...comAjuda({ id: 'lenz-brief', acao: 'ouvir' as const, texto: 'Ouvir a Dr. Lenz ler uma carta de 1890', npc: 'dr-lenz', para: 'spuren', marca: ['spur-carta'], sem: ['spur-carta'], treina: ['investigacao'], desafio: desafio('ouvir', 'entender o que a carta revela') }, 'Ouvir a Dr. Lenz, com legenda'),
          { id: 'archiv-zurueck', acao: 'examinar', texto: 'Voltar ao antiquário', para: 'spuren' },
        ],
      },
      {
        id: 'stand', regiao: 'de-altstadt', lugar: 'banca de entalhes no Weihnachtsmarkt', objetivo: 'Conseguir um cuco na banca do Toni Wehrle.',
        ajuda: H('O entalhador vende cucos prontos.', 'A banca fica no Rathausplatz, entre as luzes.', 'Se você descobriu quem fez o relógio, repare no nome da banca.', '"Sagen wir…" = digamos…, para propor um preço.', 'Compre um cuco ou conte a ele de quem é o relógio.'),
        saidas: [
          ...comAjuda({ id: 'toni-preis', acao: 'comprar' as const, texto: 'Comprar um cuco (12 €)', npc: 'toni-wehrle', evento: 'weihnachtsmarkt', para: 'spuren', op: 'kuckuck-neu', tomar: { euro: 12 }, dar: { 'kuckuck-neu': 1 }, marca: ['tem-cuco'], sem: ['tem-cuco'], desafio: desafio('falar', 'escolher o cuco certo e pagar') }, 'Comprar um cuco, com frase-modelo (12 €)'),
          ...comAjuda({ id: 'toni-feilschen', acao: 'comprar' as const, texto: 'Pechinchar o cuco (8 €, Barganha 1)', npc: 'toni-wehrle', evento: 'weihnachtsmarkt', skill: { id: 'barganha', nivel: 1 }, para: 'spuren', op: 'kuckuck-neu', tomar: { euro: 8 }, dar: { 'kuckuck-neu': 1 }, marca: ['tem-cuco'], sem: ['tem-cuco'], desafio: desafio('falar', 'propor um preço sem ofender') }, 'Pechinchar, com frase-modelo (8 €)'),
          ...comAjuda({ id: 'toni-ahne', acao: 'perguntar' as const, texto: 'Contar ao Toni quem fez o relógio', npc: 'toni-wehrle', evento: 'weihnachtsmarkt', flags: ['oficina-wehrle'], para: 'spuren', op: 'kuckuck-wehrle', dar: { 'kuckuck-wehrle': 1 }, marca: ['amigo-toni', 'tem-cuco'], sem: ['tem-cuco'], lembra: { npc: 'toni-wehrle', fato: 'bisneto' }, desafio: desafio('falar', 'contar de onde vem o relógio e perguntar pela família') }, 'Contar ao Toni, com frase-modelo'),
          { id: 'punsch', acao: 'comprar', texto: 'Tomar um Kinderpunsch e ficar com a caneca (3 €)', npc: 'toni-wehrle', evento: 'weihnachtsmarkt', para: 'stand', op: 'tasse', tomar: { euro: 3 }, dar: { tasse: 1 } },
          { id: 'stand-zurueck', acao: 'examinar', texto: 'Voltar ao antiquário', para: 'spuren' },
        ],
      },
      {
        id: 'werkstatt', regiao: 'de-altstadt', lugar: 'oficina da Frau Sommer', checkpoint: true, objetivo: 'Restaurar o relógio com a Frau Sommer.',
        ajuda: H('Para restaurar, primeiro é preciso entender o passo a passo.', 'A Frau Sommer explica; o manual da oficina está na prateleira.', 'A ordem importa: limpar, lubrificar, e o cuco por último.', '"Erst … dann" = primeiro… depois.', 'Ouça com legenda e depois monte o relógio com o cuco que tiver.'),
        saidas: [
          ...comAjuda({ id: 'sommer-anleitung', acao: 'ouvir' as const, texto: 'Ouvir as instruções da Frau Sommer', npc: 'frau-sommer', para: 'werkstatt', marca: ['anleitung'], sem: ['anleitung'], treina: ['fabricacao'], desafio: desafio('ouvir', 'entender a ordem dos passos e o porquê') }, 'Ouvir a Frau Sommer, com legenda'),
          { id: 'handbuch', acao: 'examinar', texto: 'Seguir o manual ilustrado da oficina, com calma', para: 'werkstatt', marca: ['anleitung'], sem: ['anleitung'] },
          einbauen('einbauen-original', 'kuckuck-original', 'q-original', 'Montar com o cuco original de 1887'),
          einbauen('einbauen-wehrle', 'kuckuck-wehrle', 'q-replica', 'Montar com o cuco entalhado pelo Toni'),
          einbauen('einbauen-alt', 'kuckuck-alt', 'q-alt', 'Montar com o cuco antigo da Frau Keller'),
          einbauen('einbauen-neu', 'kuckuck-neu', 'q-neu', 'Montar com o cuco novo da banca'),
          { id: 'werkstatt-kuckuck', acao: 'perguntar', texto: 'Pedir à Frau Sommer um cuco simples da gaveta da oficina', npc: 'frau-sommer', para: 'werkstatt', op: 'kuckuck-werkstatt', dar: { 'kuckuck-werkstatt': 1 }, marca: ['tem-cuco'], sem: ['tem-cuco'] },
          einbauen('einbauen-werkstatt', 'kuckuck-werkstatt', 'q-simples', 'Montar com o cuco simples da oficina'),
          { id: 'werkstatt-zurueck', acao: 'examinar', texto: 'Voltar ao antiquário (ainda sem cuco)', para: 'spuren' },
        ],
      },
      {
        id: 'entscheidung', regiao: 'de-altstadt', lugar: 'Antiquariat Brandt', checkpoint: true,
        objetivo: 'O relógio funciona. Vender, emprestar à exposição ou guardar? A exposição só aceita peça de época ou réplica fiel.',
        ajuda: H('O relógio é seu: você decide.', 'O Herr Brandt compra; a exposição empresta; a sua estante guarda.', 'Um relógio com o cuco original vale bem mais.', '"Leihgabe" = empréstimo para exposição.', 'Qualquer escolha termina a história; cada uma deixa uma lembrança diferente.'),
        saidas: [
          { id: 'verkaufen-original', acao: 'trocar', texto: 'Vender ao Herr Brandt como peça completa de época (45 €)', npc: 'herr-brandt', flags: ['q-original'], para: 'fim', op: 'destino', tomar: { kuckucksuhr: 1 }, dar: { euro: 45 }, lembra: brandt('vendeu-original') },
          { id: 'verkaufen-avaliado', acao: 'trocar', texto: 'Mostrar que conhece o valor e vender por 30 € (Avaliação 1)', npc: 'herr-brandt', skill: { id: 'avaliacao', nivel: 1 }, para: 'fim', op: 'destino', tomar: { kuckucksuhr: 1 }, dar: { euro: 30 }, lembra: brandt('vendeu') },
          { id: 'verkaufen', acao: 'trocar', texto: 'Vender ao Herr Brandt (20 €)', npc: 'herr-brandt', para: 'fim', op: 'destino', tomar: { kuckucksuhr: 1 }, dar: { euro: 20 }, lembra: brandt('vendeu') },
          { id: 'ausstellen-original', acao: 'entregar', texto: 'Emprestar à exposição do Kaufhaus (peça de época)', flags: ['q-original'], para: 'fim', op: 'destino', tomar: { kuckucksuhr: 1 }, dar: { plakette: 1 }, lembra: brandt('emprestou') },
          { id: 'ausstellen-replica', acao: 'entregar', texto: 'Emprestar à exposição do Kaufhaus (com a réplica fiel do Toni)', flags: ['q-replica'], para: 'fim', op: 'destino', tomar: { kuckucksuhr: 1 }, dar: { plakette: 1 }, lembra: brandt('emprestou') },
          { id: 'behalten', acao: 'examinar', texto: 'Guardar o relógio na estante de casa', para: 'fim', op: 'destino', lembra: brandt('guardou') },
        ],
      },
      { id: 'fim', regiao: 'de-altstadt', lugar: 'Antiquariat Brandt', objetivo: 'O cuco voltou a cantar. Volte outro dia: as pessoas vão lembrar.', saidas: [] },
    ],
  }
}

const V = (x: PilotLine['nivel']['A0']) => x

export const RELOGIO_LINES: PilotLine[] = [
  {
    id: 'brandt-uhr', npc: 'herr-brandt', lingua: 'de', modalidade: 'ouvir', cena: 'animado, girando o relógio nas mãos',
    nivel: {
      A0: V({ fala: 'Schauen Sie! Eine Kuckucksuhr, sehr alt. Aber der Kuckuck fehlt. Sie ist für die Ausstellung.', glosa: 'Olhe! Um relógio cuco, muito antigo. Mas falta o cuco. É para a exposição.', ensina: ['de.A1.falta'], pergunta: 'O que há com o relógio, e para que é?',
        opcoes: ['Falta o cuco; é para a exposição', 'Falta o pêndulo; é para a exposição', 'Falta o cuco; é para vender amanhã'], certa: 0,
        porque: ['Isso: "der Kuckuck fehlt" e "für die Ausstellung".', '"Kuckuck" é o passarinho que canta; pêndulo seria "Pendel".', '"Ausstellung" = exposição; ele não fala de vender.'] }),
      B1: V({ fala: 'Die hier habe ich letzte Woche auf einem Dachboden in Herdern gefunden. Schwarzwald, schätze ich, über hundert Jahre alt. Leider fehlt der Kuckuck, und das Etikett ist kaum lesbar. Wenn Sie sie bis zur Ausstellung im Kaufhaus zum Laufen bringen, gehört sie Ihnen.', glosa: 'Este aqui eu achei semana passada num sótão em Herdern. Floresta Negra, eu acho, mais de cem anos. Infelizmente falta o cuco, e a etiqueta mal dá para ler. Se você fizer ele funcionar até a exposição no Kaufhaus, ele é seu.', ensina: ['de.B1.relato', 'de.A1.falta'], pergunta: 'Qual é o trato?',
        opcoes: ['Se o relógio funcionar até a exposição, ele fica com você', 'Se o relógio funcionar até a exposição, ele paga a restauração', 'Se você achar o cuco até a exposição, ele vende barato'], certa: 0,
        porque: ['Isso: "Wenn Sie sie … zum Laufen bringen, gehört sie Ihnen" = se fizer funcionar, é seu.', '"gehört sie Ihnen" = pertence a você; ele não fala em pagar.', 'Ele pede o relógio funcionando ("zum Laufen bringen"), e o prêmio é o próprio relógio.'] }),
    },
  },
  {
    id: 'brandt-zettel', lingua: 'de', modalidade: 'ler', cena: 'bilhete preso no relógio, letra apressada',
    nivel: {
      A0: V({ fala: 'Die Uhr ist für Sie! Der Kuckuck fehlt. Bitte reparieren. Danke! – Brandt', glosa: 'O relógio é para você! Falta o cuco. Por favor, consertar. Obrigado! – Brandt', ensina: ['de.A1.falta', 'de.A0.saudar'], pergunta: 'O que o bilhete pede?',
        opcoes: ['Consertar o relógio, que está sem o cuco', 'Devolver o relógio, que está sem o cuco', 'Comprar um cuco para o Herr Brandt'], certa: 0,
        porque: ['Isso: "Der Kuckuck fehlt. Bitte reparieren."', '"Die Uhr ist für Sie" = o relógio é para você; não é para devolver.', 'Ele pede o conserto ("reparieren"), não uma compra ("kaufen").'] }),
      B1: V({ fala: 'Bin gleich zurück, nur kurz bei der Bank. Die Kuckucksuhr ist für Sie: Wenn Sie sie bis zur Ausstellung zum Laufen bringen, gehört sie Ihnen. Der Kuckuck fehlt leider. – Brandt', glosa: 'Volto já, só fui rapidinho ao banco. O relógio cuco é para você: se fizer funcionar até a exposição, é seu. O cuco infelizmente está faltando. – Brandt', ensina: ['de.A2.recado', 'de.A1.falta'], pergunta: 'O que o bilhete diz?',
        opcoes: ['Ele volta já; o relógio é seu se funcionar até a exposição', 'Ele volta amanhã; o relógio é seu se funcionar até a exposição', 'Ele volta já; o relógio vai para a exposição sem conserto'], certa: 0,
        porque: ['Isso: "Bin gleich zurück" e "gehört sie Ihnen".', '"gleich zurück" = volto já.', 'Ele quer o relógio funcionando ("zum Laufen bringen").'] }),
    },
  },
  {
    id: 'marke', lingua: 'de', modalidade: 'ler', cena: 'marca a fogo na madeira, no verso do relógio',
    nivel: {
      A0: V({ fala: 'Uhrmacher J. Wehrle · Furtwangen im Schwarzwald · 1887', glosa: 'Relojoeiro J. Wehrle · Furtwangen, na Floresta Negra · 1887', ensina: ['de.A1.procedencia'], pergunta: 'Onde e quando o relógio foi feito?',
        opcoes: ['Em Furtwangen, em 1887', 'Em Freiburg, em 1887', 'Em Furtwangen, em 1878'], certa: 0,
        porque: ['Isso: "Furtwangen im Schwarzwald · 1887".', 'A marca diz Furtwangen, não Freiburg.', 'Leia de novo o ano: 1887.'] }),
      B1: V({ fala: 'Gebaut von Johann Wehrle, Uhrmacher in Furtwangen, im Jahre 1887. Gehäuse aus Tannenholz, Kuckuck handgeschnitzt aus Nussbaum.', glosa: 'Feito por Johann Wehrle, relojoeiro em Furtwangen, no ano de 1887. Caixa de pinho, cuco entalhado à mão em nogueira.', ensina: ['de.A1.procedencia'], pergunta: 'De que madeira era o cuco original?',
        opcoes: ['Nogueira, entalhado à mão', 'Pinho, entalhado à mão', 'Nogueira, feito em fábrica'], certa: 0,
        porque: ['Isso: "Kuckuck handgeschnitzt aus Nussbaum".', 'Pinho ("Tannenholz") é a caixa, não o cuco.', '"handgeschnitzt" = entalhado à mão.'] }),
    },
  },
  {
    id: 'etikett', lingua: 'de', modalidade: 'ler', cena: 'etiqueta de papel rasgada, metade ilegível',
    nivel: {
      A0: V({ fala: '… Wehrle … Schwarzw… · Kuckuck handgeschnitzt · …', glosa: '… Wehrle … Floresta Ne… · Cuco entalhado à mão · …', ensina: ['de.A1.procedencia'], pergunta: 'O que dá para ler na etiqueta?',
        opcoes: ['O nome Wehrle e que o cuco era entalhado à mão', 'O nome Wehrle e que o cuco era de fábrica', 'Só a palavra Floresta Negra'], certa: 0,
        porque: ['Isso: "Wehrle" e "Kuckuck handgeschnitzt".', '"handgeschnitzt" = entalhado à mão, o contrário de fábrica.', 'Dá para ler mais: o nome Wehrle e o cuco entalhado.'] }),
      B1: V({ fala: 'Uhrenfabri… Wehrle & Sohn · Furtw… · Ersatzteile nur vom Hersteller. Original-Kuckuck bitte in der Werkst… nachbestellen.', glosa: 'Fábrica de relógi… Wehrle & Filho · Furtw… · Peças de reposição só do fabricante. Cuco original: favor encomendar de novo na ofici…', ensina: ['de.A1.procedencia'], pergunta: 'O que a etiqueta recomenda se faltar o cuco?',
        opcoes: ['Encomendar um cuco original na oficina Wehrle', 'Comprar um cuco em qualquer loja', 'Mandar o relógio inteiro de volta a Furtwangen'], certa: 0,
        porque: ['Isso: "Original-Kuckuck bitte in der Werkst[att] nachbestellen".', '"nur vom Hersteller" = só do fabricante.', 'A etiqueta fala em encomendar a peça ("nachbestellen"), não em devolver o relógio.'] }),
    },
  },
  {
    id: 'lenz-brief', npc: 'dr-lenz', lingua: 'de', modalidade: 'ouvir', cena: 'concentrada, lendo devagar uma letra antiga',
    nivel: {
      A0: V({ fala: 'Der Brief ist von 1890. Johann Wehrle schreibt: Der Kuckuck ist aus Nussbaum. Die Werkstatt bekommt sein Sohn Anton.', glosa: 'A carta é de 1890. Johann Wehrle escreve: o cuco é de nogueira. A oficina fica com o filho dele, Anton.', ensina: ['de.A1.procedencia', 'de.A1.historia'], pergunta: 'O que a carta conta?',
        opcoes: ['O cuco é de nogueira; o filho Anton fica com a oficina', 'O cuco é de nogueira; o filho Anton vende a oficina', 'O cuco é de pinho; o filho Anton fica com a oficina'], certa: 0,
        porque: ['Isso: "aus Nussbaum" e "Die Werkstatt bekommt sein Sohn Anton".', '"bekommt" = recebe, fica com; não vende.', '"Nussbaum" = nogueira.'] }),
      B1: V({ fala: 'Das ist Kurrentschrift, die kann heute kaum noch jemand lesen. Johann Wehrle schreibt 1890 an einen Kunden in Freiburg: Den Kuckuck schnitze er immer selbst, aus Nussbaum, mit roten Flügelspitzen. Und die Werkstatt übernimmt bald sein Sohn Anton.', glosa: 'Isto é letra Kurrent, quase ninguém sabe ler hoje. Johann Wehrle escreve em 1890 a um cliente em Freiburg: o cuco ele sempre entalha pessoalmente, em nogueira, com as pontas das asas vermelhas. E logo o filho, Anton, vai assumir a oficina.', ensina: ['de.A1.procedencia', 'de.A1.historia'], pergunta: 'O que a carta revela?',
        opcoes: ['O cuco era de nogueira com pontas das asas vermelhas; o filho Anton assumiria a oficina', 'O cuco era de nogueira com pontas das asas vermelhas; o filho Anton fecharia a oficina', 'O cuco era vermelho por inteiro; o filho Anton assumiria a oficina'], certa: 0,
        porque: ['Isso: "aus Nussbaum, mit roten Flügelspitzen" e "übernimmt bald sein Sohn Anton".', '"übernimmt" = assume, continua; não fecha.', 'Só as pontas das asas ("Flügelspitzen") são vermelhas.'] }),
    },
  },
  {
    id: 'keller-kiste', npc: 'frau-keller', lingua: 'de', modalidade: 'falar', cena: 'na porta, com a Luna farejando o relógio',
    nivel: {
      A0: V({ fala: 'Der Vater von Frau Keller hatte viele alte Uhren.', glosa: 'O pai da Frau Keller tinha muitos relógios antigos.', ensina: ['de.A1.pedir'], pergunta: 'Peça um cuco velho à Frau Keller.',
        opcoes: ['Haben Sie vielleicht einen alten Kuckuck?', 'Haben Sie vielleicht einen alten Kuchen?', 'Sie haben vielleicht einen alten Kuckuck.'], certa: 0,
        porque: ['Isso: pergunta pelo verbo, com "vielleicht" para ser gentil.', '"Kuchen" = bolo! O passarinho é "Kuckuck".', 'Com o verbo em 2º lugar vira afirmação, não pedido.'],
        opcoesGlosa: ['A senhora teria, por acaso, um cuco velho?', 'A senhora teria, por acaso, um bolo velho?', 'A senhora talvez tenha um cuco velho.'] }),
      B1: V({ fala: 'Frau Keller erzählt oft von ihrem Vater, der in seiner Freizeit alte Uhren repariert hat. Im Keller steht noch seine Kiste.', glosa: 'A Frau Keller sempre conta do pai, que consertava relógios antigos nas horas vagas. No porão ainda está a caixa dele.', ensina: ['de.A1.pedir', 'de.A1.falta'], pergunta: 'Explique o que falta e peça com cuidado.',
        opcoes: ['Haben Sie vielleicht noch Teile von Ihrem Vater? Mir fehlt ein Kuckuck für eine alte Uhr.', 'Haben Sie vielleicht noch Teile von Ihrem Vater? Mir fehlt eine Uhr für einen alten Kuckuck.', 'Geben Sie mir die Teile von Ihrem Vater. Mir fehlt ein Kuckuck.'], certa: 0,
        porque: ['Isso: pedido gentil e o que falta ("Mir fehlt ein Kuckuck").', 'Ficou invertido: falta o cuco para o relógio, não o relógio para o cuco.', 'É sobre as coisas do pai dela: uma ordem ("Geben Sie mir") soa dura.'],
        opcoesGlosa: ['A senhora ainda teria peças do seu pai? Me falta um cuco para um relógio antigo.', 'A senhora ainda teria peças do seu pai? Me falta um relógio para um cuco antigo.', 'Me dê as peças do seu pai. Me falta um cuco.'] }),
    },
  },
  {
    id: 'toni-preis', npc: 'toni-wehrle', lingua: 'de', modalidade: 'falar', cena: 'simpático, mãos cheias de lascas de madeira',
    nivel: {
      A0: V({ fala: 'Toni: „Ein Kuckuck? Zwölf Euro.“', glosa: 'Toni: "Um cuco? Doze euros."', ensina: ['de.A0.preco'], pergunta: 'Compre o cuco.',
        opcoes: ['Einen Kuckuck, bitte. Hier, zwölf Euro.', 'Einen Kuckuck, bitte. Hier, zwanzig Euro.', 'Zwei Kuckucke, bitte. Hier, zwölf Euro.'], certa: 0,
        porque: ['Isso: um cuco, doze euros ("zwölf").', '"zwanzig" = vinte; o preço é "zwölf" = doze.', '"Zwei" = dois, e você paga por um só.'],
        opcoesGlosa: ['Um cuco, por favor. Aqui, doze euros.', 'Um cuco, por favor. Aqui, vinte euros.', 'Dois cucos, por favor. Aqui, doze euros.'] }),
      B1: V({ fala: 'Toni: „Die großen kosten fünfzehn, die kleinen zwölf. Alles handgeschnitzt, hier am Stand. Für Ihre Uhr passt nur ein kleiner.“', glosa: 'Toni: "Os grandes custam quinze, os pequenos doze. Tudo entalhado à mão, aqui na banca. Para o seu relógio, só serve um pequeno."', ensina: ['de.A0.preco', 'de.A1.procedencia'], pergunta: 'Leve o que serve no relógio e pague.',
        opcoes: ['Dann nehme ich einen kleinen. Zwölf Euro, bitte.', 'Dann nehme ich einen großen. Zwölf Euro, bitte.', 'Dann nehme ich einen kleinen. Fünfzehn Euro, bitte.'], certa: 0,
        porque: ['Isso: o pequeno serve ("passt nur ein kleiner") e custa doze.', 'O grande não cabe no relógio, e custa quinze.', 'Quinze é o preço do grande; o pequeno custa doze.'],
        opcoesGlosa: ['Então levo um pequeno. Doze euros, por favor.', 'Então levo um grande. Doze euros, por favor.', 'Então levo um pequeno. Quinze euros, por favor.'] }),
    },
  },
  {
    id: 'toni-feilschen', npc: 'toni-wehrle', lingua: 'de', modalidade: 'falar', cena: 'divertido, gosta de uma boa conversa de preço',
    nivel: {
      A0: V({ fala: 'Toni: „Zwölf Euro.“ Sie haben nicht viel Geld.', glosa: 'Toni: "Doze euros." Você não tem muito dinheiro.', ensina: ['de.A0.preco'], pergunta: 'Proponha oito euros, com educação.',
        opcoes: ['Geht es auch für acht Euro?', 'Geht es auch für achtzehn Euro?', 'Es geht für acht Euro.'], certa: 0,
        porque: ['Isso: "Geht es auch für…?" = dá para fazer por…?', '"achtzehn" = dezoito, mais caro que doze.', 'Sem o verbo no começo é afirmação, não pergunta.'],
        opcoesGlosa: ['Dá para fazer por oito euros?', 'Dá para fazer por dezoito euros?', 'Dá por oito euros.'] }),
      B1: V({ fala: 'Toni hält den Kuckuck hoch: „Zwölf Euro, und das ist schon ein Freundschaftspreis.“', glosa: 'Toni levanta o cuco: "Doze euros, e isso já é preço de amigo."', ensina: ['de.B1.negociar'], pergunta: 'Proponha oito euros e ofereça algo em troca.',
        opcoes: ['Sagen wir acht Euro? Dafür erzähle ich am ganzen Markt von Ihrem Stand.', 'Sagen wir acht Euro? Sonst kaufe ich nie wieder bei Ihnen.', 'Acht Euro. Mehr ist das nicht wert.'], certa: 0,
        porque: ['Isso: "Sagen wir…" propõe, e você oferece algo em troca.', 'Ameaçar ("sonst…") estraga a conversa e a relação.', 'Desvalorizar o trabalho dele ("nicht wert") ofende o artesão.'],
        opcoesGlosa: ['Digamos oito euros? Em troca, falo da sua banca no mercado inteiro.', 'Digamos oito euros? Senão nunca mais compro com você.', 'Oito euros. Não vale mais que isso.'] }),
    },
  },
  {
    id: 'toni-ahne', npc: 'toni-wehrle', lingua: 'de', modalidade: 'falar', cena: 'surpreso, depois emocionado',
    nivel: {
      A0: V({ fala: 'Am Stand steht: „Holzschnitzerei Wehrle“.', glosa: 'Na banca está escrito: "Entalhes Wehrle".', ensina: ['de.A1.procedencia'], pergunta: 'Conte a ele quem fez o relógio.',
        opcoes: ['Diese Uhr ist von Johann Wehrle. Ist das Ihre Familie?', 'Diese Uhr ist für Johann Wehrle. Ist das Ihre Familie?', 'Diese Uhr ist von Johann Wehrle. Sind Sie Johann?'], certa: 0,
        porque: ['Isso: "ist von" = é de, foi feito por.', '"für" = para; quem fez vai com "von".', 'O Johann fez o relógio em 1887: o Toni pode ser da família, não ele mesmo.'],
        opcoesGlosa: ['Este relógio é do Johann Wehrle. É a sua família?', 'Este relógio é para o Johann Wehrle. É a sua família?', 'Este relógio é do Johann Wehrle. O senhor é o Johann?'] }),
      B1: V({ fala: 'Am Stand hängt ein altes Schild: „Holzschnitzerei Wehrle, seit 1862“.', glosa: 'Na banca há uma placa antiga: "Entalhes Wehrle, desde 1862".', ensina: ['de.A1.procedencia'], pergunta: 'Diga quem fez o relógio, onde e quando, e pergunte pela família.',
        opcoes: ['Diese Uhr hat Johann Wehrle 1887 in Furtwangen gebaut. Gehört er zu Ihrer Familie?', 'Diese Uhr hat Johann Wehrle 1887 in Freiburg gebaut. Gehört er zu Ihrer Familie?', 'Diese Uhr hat Johann Wehrle 1887 in Furtwangen gekauft. Gehört er zu Ihrer Familie?'], certa: 0,
        porque: ['Isso: quem ("Johann Wehrle"), quando ("1887"), onde ("Furtwangen") e "gebaut".', 'A marca diz Furtwangen, não Freiburg.', '"gekauft" = comprou; ele construiu ("gebaut").'],
        opcoesGlosa: ['Este relógio foi feito por Johann Wehrle em 1887, em Furtwangen. Ele é da sua família?', 'Este relógio foi feito por Johann Wehrle em 1887, em Freiburg. Ele é da sua família?', 'Este relógio foi comprado por Johann Wehrle em 1887, em Furtwangen. Ele é da sua família?'] }),
    },
  },
  {
    id: 'sommer-anleitung', npc: 'frau-sommer', lingua: 'de', modalidade: 'ouvir', cena: 'precisa e paciente, lupa na testa',
    nivel: {
      A0: V({ fala: 'Erst putzen, dann ölen. Dann den Kuckuck einsetzen. Vorsichtig, bitte!', glosa: 'Primeiro limpar, depois lubrificar. Depois colocar o cuco. Com cuidado, por favor!', ensina: ['de.A1.instrucoes'], pergunta: 'Qual é a ordem?',
        opcoes: ['Limpar, lubrificar, colocar o cuco', 'Lubrificar, limpar, colocar o cuco', 'Colocar o cuco, limpar, lubrificar'], certa: 0,
        porque: ['Isso: "Erst putzen, dann ölen. Dann den Kuckuck…"', '"Erst" vem antes: primeiro limpar ("putzen").', 'O cuco entra por último ("Dann den Kuckuck einsetzen").'] }),
      B1: V({ fala: 'Zuerst reinigen wir das Werk, aber ohne Wasser. Dann kommt ein Tropfen Öl an jede Achse, wirklich nur einer. Erst wenn das Pendel gleichmäßig schwingt, setzen Sie den Kuckuck ein, sonst verbiegt sich der Draht.', glosa: 'Primeiro limpamos o mecanismo, mas sem água. Depois vai uma gota de óleo em cada eixo, só uma mesmo. Só quando o pêndulo balançar regular, você coloca o cuco; senão o arame entorta.', ensina: ['de.A1.instrucoes'], pergunta: 'Quando colocar o cuco, e por quê?',
        opcoes: ['Só quando o pêndulo balançar regular; senão o arame entorta', 'Antes de lubrificar; senão o arame entorta', 'Só quando o pêndulo balançar regular; senão o óleo escorre'], certa: 0,
        porque: ['Isso: "Erst wenn das Pendel gleichmäßig schwingt" e "sonst verbiegt sich der Draht".', 'O cuco é o último passo; o óleo vem antes ("Dann kommt ein Tropfen Öl").', 'O risco é o arame ("Draht") entortar, não o óleo.'] }),
    },
  },
]

export const relogioLineFor = (edgeId: string): PilotLine | undefined => RELOGIO_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))
