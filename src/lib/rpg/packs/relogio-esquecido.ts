// #333 / #317 — ficção contemporânea, distinta de "O relógio cuco" e "O primeiro trem (1845)".
// Freiburg, sua Münsterplatz e os calendários das duas feiras são reais (fontes em calendar.ts).
// Oficina, antiquário, sala de leitura, pessoas, documentos de 1987, Saint-Claire e linha de trem
// são ficção/estilização. A Haltestelle condensa a chegada à cidade; não é guia ferroviário real.
import type { ItemDef } from '../items'
import type { Edge, QuestDef } from '../quest'
import type { BondDef, Greeting } from '../bonds'
import type { Fala, StoryPack } from '../stories'
import { CANHOTO, esquecidoLineFor } from './relogio-esquecido-falas'

export const ESQUECIDO_ID = 'relogio-esquecido'
export const ESQUECIDO_POSTAL_ID = 'relogio-esquecido-postal'
export const ESQUECIDO_TITULO = 'O relógio que ninguém buscou'

export const RE_ITEM = {
  canhoto: 're-canhoto-47',
  relogio: 're-taschenuhr-47',
  registro: 're-registro-47',
  carta: 're-lettre-elise',
  foto: 're-photo-quai',
  bilhete: 're-fahrkarte',
  postal: 're-carte-postale',
} as const
export const RE_FATO = {
  anuncio: 're-anuncio-ouvido',
  gravura: 're-gravura-lida',
  pista: 're-saint-claire',
  segredo: 're-minuto-nosso',
  carta: 're-carta-lida',
  vitrine: 're-emprestimo-vitrine',
  familia: 're-devolucao-familia',
  reencontro: 're-reencontro',
} as const
const I = RE_ITEM, F = RE_FATO
export const ESQUECIDO_ITEMS: ItemDef[] = [
  { id: I.canhoto, kind: 'documento', nome: 'Abholschein Nr. 47', glosa: 'canhoto de retirada de um relógio, 1987', origem: 'haltestelle', usos: [ESQUECIDO_ID], raridade: 'incomum', protegido: true, unico: true },
  { id: I.relogio, kind: 'objeto', nome: 'Élises Taschenuhr', glosa: 'relógio de bolso de Élise, com a inscrição « Une minute encore »', origem: 'werkstatt', usos: [ESQUECIDO_ID], raridade: 'raro', protegido: true, unico: true },
  { id: I.registro, kind: 'documento', nome: 'Abschrift: Reparaturbuch 1987', glosa: 'cópia do registro de conserto nº 47', origem: 'antiquariat', usos: [ESQUECIDO_ID], raridade: 'incomum', unico: true },
  { id: I.bilhete, kind: 'documento', nome: 'Hin- und Rückfahrkarte · Saint-Claire', glosa: 'passagem de ida e volta para Saint-Claire, oferecida por Sommer', origem: 'haltestelle', usos: [ESQUECIDO_ID], raridade: 'comum', protegido: true, unico: true },
  { id: I.foto, kind: 'lembranca', nome: 'Photo du quai, 1987', glosa: 'cópia da foto de Hanna e Élise, no banco da estação', origem: 'fr-bibliotheque', usos: [], raridade: 'raro', unico: true },
  { id: I.carta, kind: 'documento', nome: 'Lettre d’Élise', glosa: 'carta de Élise à família Sommer, confiada por Lucie', origem: 'fr-boulangerie', usos: [ESQUECIDO_ID], raridade: 'incomum', protegido: true, unico: true },
  { id: I.postal, kind: 'lembranca', nome: 'Carte postale de Lucie', glosa: 'postal de Lucie: pão quente e uma xícara à sua espera', origem: 'werkstatt', usos: [], raridade: 'incomum', unico: true },
]

// Apenas moradores já existentes na planta francesa, com os mesmos ids; Sommer/Brandt vêm de outros packs.
export const ESQUECIDO_NPCS = {
  nadia: { nome: 'Nadia', papel: 'arquivista de Saint-Claire', lingua: 'fr' },
  ines: { nome: 'Inès', papel: 'bibliotecária de Saint-Claire', lingua: 'fr' },
  lucie: { nome: 'Lucie', papel: 'padeira de Saint-Claire', lingua: 'fr' },
}

export const ESQUECIDO_MEMORIA: NonNullable<StoryPack['memoria']> = {
  'herr-brandt': {
    're-encontrou-canhoto': { de: 'Seit Sie meinen Abholschein gefunden haben, binde ich meine Mappe zu. Man lernt nie aus.', pt: 'Desde que você achou meu canhoto, amarro minha pasta. Nunca se para de aprender.' },
  },
  nadia: {
    're-nome': { de: 'Le numéro 47 ! Revenez quand vous voulez. J’ai d’autres photos de voyageurs, avec des histoires au dos.', pt: 'O número 47! Volte quando quiser. Tenho outras fotos de viajantes, com histórias no verso.' },
  },
  ines: {
    're-foto': { de: 'Vous avez regardé le dos de la photo. Peu de gens y pensent ! Il reste de la place près de la fenêtre.', pt: 'Você olhou o verso da foto. Pouca gente pensa nisso! Ainda há lugar perto da janela.' },
  },
  lucie: {
    [F.familia]: { de: 'La montre est ici, derrière le comptoir, près du pétrin. À six heures, je pense à ma grand-mère. Vous prendrez un café ?', pt: 'O relógio está aqui, atrás do balcão, perto da masseira. Às seis penso na minha avó. Vai tomar um café?' },
    [F.vitrine]: { de: 'La montre repart pour Freiburg, chez Mme Sommer. Grand-mère est contente. La prochaine fois, racontez-moi comment elle est dans la vitrine.', pt: 'O relógio volta a Freiburg, com a senhora Sommer. A vovó está contente. Da próxima vez, me conte como ele está na vitrine.' },
  },
  'frau-sommer': {
    [F.vitrine]: { de: 'Hören Sie? Das ist Élises Uhr im Schaufenster. Manche Leute bleiben stehen, um den Spruch zu lesen. Setzen Sie sich doch, der Kaffee ist fertig.', pt: 'Está ouvindo? É o relógio de Élise na vitrine. Algumas pessoas param para ler a inscrição. Sente-se, o café está pronto.' },
    [F.familia]: { de: 'Der Platz in der Schublade ist frei. Im Fenster steht jetzt Hannas Bild. Schön, dass Sie wieder da sind. Kaffee?', pt: 'O lugar na gaveta está livre. Na janela está agora a foto de Hanna. Que bom que voltou. Café?' },
  },
}

export const ESQUECIDO_BOND: BondDef = {
  id: 'frau-sommer', npc: 'frau-sommer', nome: 'Frau Sommer · a relojoeira', tipo: 'amigo', lingua: 'de',
  gosta: ['relógios que ainda são usados', 'café sem pressa', 'histórias dos objetos'],
  limites: ['vender objetos dos clientes', 'expor correspondência privada'],
  capitulos: [
    { id: 're-encontro', quest: ESQUECIDO_ID, titulo: ESQUECIDO_TITULO, convite: 'Há um canhoto antigo que apareceu na Haltestelle.', iniciativa: 'jogador' },
    { id: 're-postal-chegou', quest: ESQUECIDO_POSTAL_ID, titulo: 'Uma xícara do outro lado', convite: 'Chegou um postal de Saint-Claire, e a Frau Sommer o deixou separado para você. Passe pela oficina quando quiser.', requer: ['re-encontro'], depoisDe: 2, iniciativa: 'npc' },
  ],
}

export const ESQUECIDO_SAUDACOES: Record<Greeting, Fala> = {
  primeira: { de: 'Guten Tag. Stellen Sie die Uhr ruhig hierher. Ich habe Zeit.', pt: 'Bom dia. Pode colocar o relógio aqui. Tenho tempo.' },
  rotina: { de: 'Ah, da sind Sie. Minkas Kissen liegt noch auf dem Stuhl.', pt: 'Ah, você chegou. A almofada da Minka ainda está na cadeira.' },
  reencontro: { de: 'Schön, Sie wiederzusehen. Der zweite Stuhl ist frei.', pt: 'Que bom rever você. A segunda cadeira está livre.' },
  'depois-recusa': { de: 'Ein andermal, natürlich. Nichts eilt.', pt: 'Em outra hora, claro. Nada é urgente.' },
  'depois-capitulo': { de: 'Wissen Sie was? Wir machen jetzt eine kleine Pause. Der Kaffee ist fertig.', pt: 'Quer saber? Vamos fazer uma pequena pausa agora. O café está pronto.' },
}

const DE = 'de-altstadt', FR = 'fr-saint-claire'
const H = (...x: [string, string, string, string, string]) => x
const lembra = (npc: string, fato: string) => ({ npc, fato })
type Falada = Omit<Edge, 'desafio' | 'assistida'>
// As alternativas assistidas são a MESMA ação, com as MESMAS consequências e idempotência.
function comFala(e: Falada, alvo: string): Edge[] {
  const l = esquecidoLineFor(e.id)!
  const desafio = { lingua: l.lingua, modalidade: l.modalidade, alvo }
  const op = e.op || e.id
  return [{ ...e, op, desafio }, { ...e, op, id: e.id + '-ajuda', desafio, assistida: true }]
}

export function esquecidoQuest(): QuestDef {
  const registro = { para: 'trem', op: 're-registro', tomar: { [I.canhoto]: 1 }, dar: { [I.registro]: 1 }, marca: [F.pista] }
  const relogio = { para: 'porta', op: 're-recebe-relogio', dar: { [I.relogio]: 1 } }
  const carta = { para: 'carta', op: 're-recebe-carta', dar: { [I.carta]: 1 } }
  // A escolha é irreversível só dentro da história: o jogador pode sair e retomá-la sem duplicar a
  // peça ou mudar de decisão ao usar "Recomeçar". O consumo só ocorre na devolução efetiva.
  const fim = (destino: typeof F.vitrine | typeof F.familia) => ({
    flags: [destino], para: destino === F.vitrine ? 'fim-vitrine' : 'fim-familia',
    op: 're-entrega-sommer', tomar: destino === F.vitrine ? { [I.carta]: 1, [I.relogio]: 1 } : { [I.carta]: 1 },
    marca: [F.reencontro], lembra: lembra('frau-sommer', destino),
  })
  return {
    id: ESQUECIDO_ID, version: 1, titulo: ESQUECIDO_TITULO, casa: DE, inicio: 'chegada', fins: ['fim-vitrine', 'fim-familia'],
    nos: [
      // Cena 1 — chegada. O anúncio é uma ação além de recolher o achado: nenhuma proficiência é pedágio.
      { id: 'chegada', regiao: DE, lugar: 'Haltestelle · chegada a Freiburg', checkpoint: true,
        objetivo: 'As portas se abrem. Cheiro de pão e ar frio da rua. O último passageiro sumiu na praça. Preso entre o banco e o vidro ficou um papel amarelado, com uma dobra recente. De quem será?',
        ajuda: H('Olhe o banco antes de ir embora.', 'O papel tem o nome de um estabelecimento.', 'Ele tem o número 47 e o ano 1987.', CANHOTO.pt, 'Leia o canhoto com tradução para seguir à oficina Sommer.'),
        saidas: [
          ...comFala({ id: 're-anuncio', acao: 'ouvir', texto: 'Escutar o anúncio de chegada', para: 'chegada', marca: [F.anuncio], sem: [F.anuncio] }, 'entender um anúncio de chegada'),
          ...comFala({ id: 're-canhoto', acao: 'ler', texto: 'Pegar e ler o canhoto no banco', para: 'oficina', op: 're-canhoto', dar: { [I.canhoto]: 1 } }, 'reconhecer o destino pelo nome da oficina'),
        ],
      },
      // Cena 2 — a mão da artesã.
      { id: 'oficina', regiao: DE, lugar: 'Uhrenwerkstatt Sommer', checkpoint: true,
        objetivo: 'Há relógios demais para contar e uma cadeira de cliente gasta. Frau Sommer olha o nº 47, tira a lupa e abre uma gaveta que tem uma marca redonda na madeira. Lá dentro: um relógio de bolso, marcando a hora. Alguém continuou dando corda por décadas.',
        ajuda: H('Mostre o canhoto, não ofereça dinheiro.', 'Sommer conhece o nome da cliente.', 'Ela sabe onde foi parar o livro de registros.', '"niemand hat sie abgeholt" = ninguém veio buscar o relógio.', 'Ouça a história com legenda. Fora do expediente, toque a campainha dos fundos.'),
        saidas: [
          ...comFala({ id: 're-sommer', acao: 'perguntar', texto: 'Perguntar à Frau Sommer por que o relógio ficou aqui', npc: 'frau-sommer', ...relogio }, 'entender por que uma peça nunca foi retirada'),
          { id: 're-campainha', acao: 'perguntar', texto: 'Se não estiver na bancada: tocar a campainha. Receber o embrulho com um recado de Sommer para procurar Élise e o livro no Brandt.', ...relogio },
        ],
      },
      // Cena 3 — a porta. A exposição do antiquário é ficcional; os horários são os do calendário real do jogo.
      { id: 'porta', regiao: DE, lugar: 'Antiquariat Brandt · porta da sala de leitura', checkpoint: true, linguas: ['fr'],
        objetivo: 'Dentro do embrulho, sob a tampa: « Une minute encore ». No antiquário, uma portinha dá para a sala da exposição de livros dos artesãos. Abre somente durante o Münstermarkt ou o Weihnachtsmarkt. Há uma caixa de consultas ao lado: nem todo mundo pode vir à feira.',
        ajuda: H('Você procura o registro nº 47, não a chave da porta.', 'Durante a feira, leia o livro dentro da sala; senão, Brandt preparou uma cópia.', 'A caixa de consultas externas tem um envelope marcado 47.', '"Wohnort" = residência; "Kopie" = cópia.', 'A cópia aponta para Élise Martin, em Saint-Claire. A porta pode continuar fechada.'),
        saidas: [
          ...comFala({ id: 're-gravura', acao: 'examinar', texto: 'Abrir a tampa do relógio e decifrar a inscrição francesa', para: 'porta', sem: [F.gravura], marca: [F.gravura] }, 'entender uma breve dedicatória em francês'),
          ...comFala({ id: 're-livro-muenster', acao: 'ler', texto: 'Entrar na sala durante o Münstermarkt e abrir o livro de 1987', evento: 'aberto:muenstermarkt', ...registro }, 'ler um registro de residência'),
          ...comFala({ id: 're-livro-natal', acao: 'ler', texto: 'Entrar na sala durante o Weihnachtsmarkt e abrir o livro de 1987', evento: 'aberto:weihnachtsmarkt', ...registro }, 'ler um registro de residência'),
          ...comFala({ id: 're-brandt', acao: 'perguntar', texto: 'Mostrar o canhoto ao Herr Brandt e pedir a cópia que ele fez', npc: 'herr-brandt', ...registro, lembra: lembra('herr-brandt', 're-encontrou-canhoto') }, 'entender uma alternativa para consultar um documento'),
          ...comFala({ id: 're-copia', acao: 'ler', texto: 'Usar a caixa de consultas externas: ler o envelope 47', ...registro }, 'localizar a cliente na cópia do registro'),
        ],
      },
      // Cena 4 — o trem é uma passagem real da quest. Viagem custeada por Sommer, sem economia paralela.
      { id: 'trem', regiao: DE, lugar: 'Haltestelle · plataforma para Saint-Claire', checkpoint: true,
        objetivo: 'Élise Martin, Saint-Claire, França. A cópia dá uma cidade, não uma rua. Você deixou o canhoto com os registros: era de Brandt, que o perdeu ao levar livros para a exposição. No embrulho do relógio havia um vale de ida e volta oferecido por Sommer. No painel de partidas, duas plataformas. Atravessar a fronteira significa mudar também de língua.',
        ajuda: H('Procure o destino, não o horário do relógio.', 'O vale já está pago; consulte o painel da estação.', 'Procure Saint-Claire na coluna dos destinos.', '"Gleis" = plataforma; "Rückfahrt" = viagem de volta.', 'O trem de Saint-Claire sai do Gleis 2.'),
        saidas: comFala({ id: 're-trem', acao: 'viajar', texto: 'Ler as partidas, trocar o vale e embarcar para Saint-Claire', para: 'archives', flags: [F.pista], dar: { [I.bilhete]: 1 }, viagem: { de: DE, para: FR } }, 'encontrar o trem pelo destino e plataforma'),
      },
      // Cena 5 — duas portas de Saint-Claire: o arquivo indica a padaria, a biblioteca guarda o detalhe opcional.
      { id: 'archives', regiao: FR, lugar: 'Archives · Quartier Saint-Claire', checkpoint: true,
        objetivo: 'As placas agora dizem « Bonjour », « Archives », « Boulangerie ». O sino da porta do arquivo soa diferente dos relógios de Sommer. Nadia confere o nome Élise Martin. Pela janela se vê a biblioteca, com um álbum antigo sobre uma mesa.',
        ajuda: H('O número 47 e a inscrição bastam para começar.', 'Nadia conhece a coleção de fotos do bairro.', 'Procure o parentesco entre Élise e Lucie.', '"grand-mère" = avó; "petite-fille" = neta.', 'A pista leva à padaria da praça. O álbum da biblioteca é opcional.'),
        saidas: [
          ...comFala({ id: 're-nadia', acao: 'perguntar', texto: 'Mostrar o relógio a Nadia e perguntar por Élise', npc: 'nadia', para: 'boulangerie', lembra: lembra('nadia', 're-nome') }, 'entender a relação de família e onde encontrar alguém'),
          { id: 're-index', acao: 'ler', texto: 'Consultar a ficha pública de contato: « Élise Martin — Lucie (petite-fille), boulangerie de la place » (neta, padaria da praça)', para: 'boulangerie' },
          { id: 're-bibliotheque', acao: 'examinar', texto: 'Atravessar para a biblioteca e folhear o álbum de fotografias', para: 'album', sem: [F.segredo] },
        ],
      },
      { id: 'album', regiao: FR, lugar: 'Bibliothèque · mesa de Inès',
        objetivo: 'A bibliotecária Inès reservou um canto para os álbuns do arquivo, com cópias que podem ser consultadas. Uma foto mostra duas mulheres rindo, no banco de uma estação. Na borda do banco está o relógio. O que há no verso?',
        ajuda: H('Ninguém precisa ler essa foto para chegar à padaria.', 'Vire a fotografia sobre a mesa.', 'Procure a anotação sobre o trem.', '"exprès" = de propósito; "laisser partir" = deixar partir.', 'Você pode ler o verso com tradução, ou voltar ao arquivo.'),
        saidas: [
          ...comFala({ id: 're-album', acao: 'ler', texto: 'Virar a foto e ler a anotação de Élise; levar uma cópia oferecida aos visitantes', para: 'archives', sem: [F.segredo], marca: [F.segredo], dar: { [I.foto]: 1 }, lembra: lembra('ines', 're-foto') }, 'descobrir uma lembrança no verso de uma foto'),
          { id: 're-album-voltar', acao: 'examinar', texto: 'Fechar o álbum com cuidado e voltar ao arquivo', para: 'archives' },
        ],
      },
      // Cena 6 — a dona pode decidir; não é uma venda ou um exame de língua.
      { id: 'boulangerie', regiao: FR, lugar: 'Boulangerie · praça de Saint-Claire', checkpoint: true,
        objetivo: 'Lucie bate farinha do avental e reconhece um risco na caixa do relógio. A avó, Élise, não viaja mais: confiou a Lucie uma carta para a família Sommer. Há uma xícara extra no balcão.',
        ajuda: H('Mostre a peça ou sua descrição no registro.', 'Lucie recebeu uma carta da avó para a família Sommer.', 'Ela pode autorizar você a ler a carta.', '"ma grand-mère" = minha avó; "une lettre" = uma carta.', 'Peça ou leia a correspondência que Lucie deixou no balcão.'),
        saidas: [
          ...comFala({ id: 're-lucie', acao: 'perguntar', texto: 'Pedir a Lucie licença para ler a carta', npc: 'lucie', ...carta }, 'entender o que a neta autoriza'),
          { id: 're-lettre-balcao', acao: 'pegar', texto: 'Se Lucie estiver ocupada no forno, recolher o envelope que ela separou para o mensageiro: « Vous pouvez lire la lettre » (pode ler a carta)', ...carta },
        ],
      },
      { id: 'carta', regiao: FR, lugar: 'Boulangerie · mesa perto da janela', checkpoint: true,
        objetivo: 'O envelope diz « Für die Familie Sommer » — para a família Sommer. Lucie autorizou a leitura, e se senta com você. Este relógio marcou a hora de muitas despedidas. O que Élise quer que se faça dele agora?',
        ajuda: H('As duas possibilidades vêm da dona, por carta.', 'Leia o pedido de Élise antes de decidir com Lucie.', 'Procure "garder" e "prêter".', '"garder" = ficar com; "prêter" = emprestar; "tiroir" = gaveta.', 'Élise aceita que Lucie fique com o relógio ou o empreste à oficina. Nenhuma resposta é moralmente errada.'),
        saidas: [
          ...comFala({ id: 're-carta', acao: 'ler', texto: 'Abrir a carta com a permissão de Lucie', para: 'carta', sem: [F.carta], marca: [F.carta] }, 'entender as duas escolhas consentidas numa carta pessoal'),
          { id: 're-escolha-familia', acao: 'entregar', texto: '« La montre reste ici. » (O relógio fica aqui.) Devolvê-lo a Lucie para a família; levar só a carta a Sommer.', para: 'retour', flags: [F.carta], sem: [F.vitrine], marca: [F.familia], op: 're-entrega-lucie', tomar: { [I.relogio]: 1 }, lembra: lembra('lucie', F.familia) },
          { id: 're-escolha-vitrine', acao: 'entregar', texto: '« On la prête à Mme Sommer. » (Vamos emprestá-lo à senhora Sommer.) Voltar com a carta e o relógio, em empréstimo autorizado por Lucie.', para: 'retour', flags: [F.carta], sem: [F.familia], marca: [F.vitrine], lembra: lembra('lucie', F.vitrine) },
        ],
      },
      // Cena 7 — volta pelo mesmo fio; o reencontro fecha a escolha com uma consequência no lugar.
      { id: 'retour', regiao: FR, lugar: 'Gare de Saint-Claire', checkpoint: true,
        objetivo: 'Na estação, Lucie se despede com a mão ainda branca de farinha. Guarde a carta. Ela é para Sommer, não para a exposição. O anúncio em francês chama para o caminho de volta.',
        ajuda: H('Volte a Freiburg com a carta.', 'A passagem já inclui a volta.', 'Escute o nome do destino.', '"à destination de" = com destino a.', 'Embarque no trem para Freiburg, com tradução se precisar.'),
        saidas: comFala({ id: 're-retour', acao: 'viajar', texto: 'Escutar o anúncio e pegar o trem de volta', para: 'reencontro', tomar: { [I.bilhete]: 1 }, viagem: { de: FR, para: DE } }, 'reconhecer o destino de volta num anúncio'),
      },
      { id: 'reencontro', regiao: DE, lugar: 'Uhrenwerkstatt Sommer · a mesma gaveta', checkpoint: true,
        objetivo: 'A porta tem o mesmo rangido. A cadeira continua ali. Sommer deixa a pinça sobre a bancada ao ver o envelope. Sente-se: é hora de contar o que a França devolveu.',
        ajuda: H('Entregue a carta à família Sommer.', 'A dona decidiu com Lucie; você já escolheu o destino do relógio.', 'A oficina pode mostrar a peça emprestada ou a foto de Hanna.', '"Schublade" = gaveta; "Schaufenster" = vitrine.', 'Entregue a carta, com o relógio somente se ele veio emprestado. Fora do horário há a caixa de recados.'),
        saidas: [
          ...comFala({ id: 're-sommer-familia', acao: 'entregar', texto: 'Entregar a carta e contar que o relógio voltou à família de Élise', npc: 'frau-sommer', ...fim(F.familia) }, 'entender o que muda quando uma peça volta à família'),
          ...comFala({ id: 're-sommer-vitrine', acao: 'entregar', texto: 'Entregar a carta e o relógio emprestado por Lucie', npc: 'frau-sommer', ...fim(F.vitrine) }, 'entender o destino da peça em empréstimo'),
          { id: 're-caixa-familia', acao: 'entregar', texto: 'Se Sommer não estiver: deixar a carta e o relato na caixa de recados. Ela confirma: a foto de Hanna vai para a vitrine.', ...fim(F.familia) },
          { id: 're-caixa-vitrine', acao: 'entregar', texto: 'Se Sommer não estiver: entregar carta e relógio pela campainha dos fundos. Ela confirma: a peça vai para a vitrine.', ...fim(F.vitrine) },
        ],
      },
      { id: 'fim-familia', regiao: DE, lugar: 'Uhrenwerkstatt Sommer', objetivo: 'A gaveta finalmente ficou vazia. Na vitrine, a foto de Hanna; na padaria de Lucie, uma pequena batida marca o tempo perto da masseira. Frau Sommer puxa a segunda cadeira. O relógio encontrou a família, e você encontrou dois lugares aonde voltar.', saidas: [] },
      { id: 'fim-vitrine', regiao: DE, lugar: 'Uhrenwerkstatt Sommer', objetivo: 'O tiquetaque chegou à rua. Na vitrine, o relógio emprestado por Lucie está aberto em « Une minute encore ». A carta fica com a família Sommer. A relojoeira puxa a segunda cadeira. Em Saint-Claire, Lucie espera suas notícias da vitrine, não o pagamento de uma dívida.', saidas: [] },
    ],
  }
}

// Coda opcional via vínculo, em dias JOGADOS. Não é condição para terminar a aventura nem tem prazo.
export function esquecidoPostalQuest(): QuestDef {
  return {
    id: ESQUECIDO_POSTAL_ID, version: 1, titulo: 'Uma xícara do outro lado', casa: DE, inicio: 'postal', fins: ['postal-fim'],
    nos: [
      { id: 'postal', regiao: DE, lugar: 'Uhrenwerkstatt Sommer', checkpoint: true, linguas: ['fr'],
        objetivo: 'Sommer colocou um cartão de Saint-Claire sobre a segunda cadeira. Lucie escreveu seu nome no verso, bem ao lado de uma manchinha de farinha. Não há correio mais urgente que este: leia quando quiser.',
        ajuda: H('O cartão chegou depois da sua viagem.', 'Leia o verso.', 'Procure "pain" e "tasse".', '"encore chaud" = ainda quente; "une tasse" = uma xícara.', 'Lucie convida você para pão e café numa próxima visita.'),
        saidas: comFala({ id: 're-postal', acao: 'ler', texto: 'Ler e guardar o postal que Lucie enviou', para: 'postal-fim', dar: { [I.postal]: 1 } }, 'entender um convite pessoal em francês'),
      },
      { id: 'postal-fim', regiao: DE, lugar: 'Uhrenwerkstatt Sommer', objetivo: 'Sommer sorri: « Die zweite Tasse » — a segunda xícara. Agora há uma em cada cidade. Na próxima viagem, você já tem a quem dizer bonjour.', saidas: [] },
    ],
  }
}

export const ESQUECIDO_PACK: StoryPack = {
  id: ESQUECIDO_ID, items: ESQUECIDO_ITEMS, npcs: ESQUECIDO_NPCS,
  diario: [{ id: ESQUECIDO_ID, nome: ESQUECIDO_TITULO }],
  bonds: [ESQUECIDO_BOND], memoria: ESQUECIDO_MEMORIA, saudacoes: { [ESQUECIDO_BOND.id]: ESQUECIDO_SAUDACOES },
  fatos: {
    [F.anuncio]: 'ouviu o anúncio de chegada',
    [F.gravura]: 'leu a inscrição do relógio',
    [F.pista]: 'descobriu o nome e a residência de Élise',
    [F.segredo]: 'descobriu que as amigas deixaram o trem partir de propósito',
    [F.carta]: 'ler a carta de Élise com a permissão de Lucie',
    [F.vitrine]: 'Lucie autorizou o empréstimo à oficina',
    [F.familia]: 'o relógio voltou à família de Élise',
    [F.reencontro]: 'a carta chegou a Sommer, e a oficina mudou',
  },
  story: id => {
    if (id === ESQUECIDO_ID) return { id, def: esquecidoQuest(), lineFor: esquecidoLineFor, vinculo: { bond: ESQUECIDO_BOND, capitulo: 're-encontro' }, fim: 'Em Pessoas, Lucie e Frau Sommer guardam sua decisão. Volte à oficina para o café e, em dois dias jogados, para um postal; na padaria, peça notícias de Élise. Sem prazo.' }
    if (id === ESQUECIDO_POSTAL_ID) return { id, def: esquecidoPostalQuest(), lineFor: esquecidoLineFor, vinculo: { bond: ESQUECIDO_BOND, capitulo: 're-postal-chegou' }, fim: 'O cartão fica na sua Bolsa, com a procedência da oficina. Saint-Claire está sempre a uma viagem de distância.' }
    return null
  },
}
