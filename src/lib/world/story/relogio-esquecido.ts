// Roteiro de encenação, não implementação do Mundo (beta). Mantém as passagens, opções e efeitos do
// StoryPack de #333. O relógio é um único objeto: quando muda de custódia, não há réplica recolhível.
// Freiburg é estilizada, Saint-Claire/linha de trem/sala de leitura são ficção.
// IDs de região/lote franceses conferidos em SAINT_CLAIRE; ver README para conciliar #327/#328.
import { ESQUECIDO_BOND, ESQUECIDO_ID, ESQUECIDO_MEMORIA, ESQUECIDO_POSTAL_ID, RE_FATO, RE_ITEM } from '../../rpg/packs/relogio-esquecido'
import { CANHOTO, ENVELOPE_CARTA, FOTO, INSCRICAO, POSTAL, REGISTRO, esquecidoLineFor } from '../../rpg/packs/relogio-esquecido-falas'
import type { StageAmbient, StageInteraction, StagePlace, StageText, StoryStagePlan } from './types'

const DE = 'de-altstadt', FR = 'fr-saint-claire'
const F = RE_FATO
const de = (texto: string, glosa: string): StageText => ({ lingua: 'de', texto, glosa })
const fr = (texto: string, glosa: string): StageText => ({ lingua: 'fr', texto, glosa })
const falaDe = (npc: string, fato: string) => ESQUECIDO_MEMORIA[npc][fato]
const memoria = (npc: string, fato: string, lingua: StageText['lingua']) => {
  const f = falaDe(npc, fato)
  return { lingua, texto: f.de, glosa: f.pt }
}
const variante = (id: string, nivel: 'A0' | 'B1' = 'B1'): StageText => {
  const l = esquecidoLineFor(id)!
  return { lingua: l.lingua, texto: l.nivel[nivel].fala, glosa: l.nivel[nivel].glosa }
}
const dupla = (id: string) => [id, id + '-ajuda'] as const
const op = (id: string) => 'quest:' + ESQUECIDO_ID + '@1:' + id

// A tabela é a ponte entre LUGARES (paradeiro) e a geometria (região, lote/prop, interior).
// Se #327/#328 já tiverem um id físico diferente, ajustar APENAS a âncora/interior aqui na integração.
export const RELOGIO_LOCAIS = {
  haltestelle: { regiao: DE, lugar: 'haltestelle', ancora: { tipo: 'prop', id: 'haltestelle' }, planta: 'existente' },
  'sommer-porta': { regiao: DE, lugar: 'werkstatt', ancora: { tipo: 'lote', id: 'werkstatt' }, planta: 'existente' },
  werkstatt: { regiao: DE, lugar: 'werkstatt', ancora: { tipo: 'lote', id: 'werkstatt' }, interior: 'werkstatt', planta: 'existente' },
  'brandt-rua': { regiao: DE, lugar: 'antiquariat', ancora: { tipo: 'lote', id: 'antiquariat' }, planta: 'existente' },
  antiquariat: { regiao: DE, lugar: 'antiquariat', ancora: { tipo: 'lote', id: 'antiquariat' }, interior: 'antiquariat', planta: 'existente' },
  'brandt-leseraum': { regiao: DE, lugar: 'antiquariat', ancora: { tipo: 'lote', id: 'antiquariat-archiv' }, interior: 'antiquariat-archiv', planta: 'existente' },
  muensterplatz: { regiao: DE, lugar: 'muensterplatz', ancora: { tipo: 'area', id: 'muensterplatz' }, planta: 'existente' },
  baechle: { regiao: DE, lugar: 'gerberau', ancora: { tipo: 'prop', id: 'baechle' }, planta: 'existente' },
  'cafe-de': { regiao: DE, lugar: 'cafe', ancora: { tipo: 'prop', id: 'weinstube-tisch' }, planta: 'existente' },
  gare: { regiao: FR, lugar: 'fr-gare', ancora: { tipo: 'prop', id: 'gare-saint-claire' }, planta: 'existente' },
  'archives-porta': { regiao: FR, lugar: 'fr-archives', ancora: { tipo: 'lote', id: 'archives' }, planta: 'existente' },
  archives: { regiao: FR, lugar: 'fr-archives', ancora: { tipo: 'lote', id: 'archives' }, interior: 'fr-archives', planta: 'existente' },
  bibliotheque: { regiao: FR, lugar: 'fr-bibliotheque', ancora: { tipo: 'lote', id: 'bibliotheque' }, interior: 'fr-bibliotheque', planta: 'existente' },
  'boulangerie-porta': { regiao: FR, lugar: 'fr-boulangerie', ancora: { tipo: 'lote', id: 'boulangerie' }, planta: 'existente' },
  boulangerie: { regiao: FR, lugar: 'fr-boulangerie', ancora: { tipo: 'lote', id: 'boulangerie' }, interior: 'fr-boulangerie', planta: 'existente' },
  'place-fr': { regiao: FR, lugar: 'fr-place', ancora: { tipo: 'prop', id: 'kiosque' }, planta: 'existente' },
  fontaine: { regiao: FR, lugar: 'fr-place', ancora: { tipo: 'prop', id: 'fontaine' }, planta: 'existente' },
  'cafe-fr': { regiao: FR, lugar: 'fr-cafe', ancora: { tipo: 'lote', id: 'cafe' }, planta: 'existente' },
} as const satisfies Record<string, StagePlace>

type Local = keyof typeof RELOGIO_LOCAIS
const desafio = (id: string, local: Local, alvo: string, tipo: StageInteraction['tipo'], porRotina?: string, resposta?: StageText): StageInteraction =>
  ({ id, local, alvo, tipo, arestas: dupla(id), fala: id, porRotina, resposta })
const gesto = (id: string, local: Local, alvo: string, tipo: StageInteraction['tipo'], texto: StageText, resposta?: StageText): StageInteraction =>
  ({ id, local, alvo, tipo, arestas: [id], texto, resposta })
const pessoa = (npc: string, localTrabalho: Local) => ({ npc, localTrabalho, resolve: 'ondeEsta' as const })
const fechado = de('Leseraum geschlossen. Kopien: Kasten vor der Tür.', 'Sala de leitura fechada. Cópias: caixa à frente da porta.')
const aberto = de('Leseraum geöffnet. Bitte die Bücher hier lassen.', 'Sala de leitura aberta. Por favor, deixe os livros aqui.')
const familia = fr('Elle reste ici.', 'Ele fica aqui.')
const vitrine = fr('On la prête.', 'Vamos emprestá-lo.')
const recadoSommer = de('Für den Finder von Nr. 47: Hier ist die Uhr, sie läuft. Bitte suchen Sie Élise Martin. Das Reparaturbuch hat Brandt. Die Fahrt bezahle ich. — Sommer',
  'Para quem achou o nº 47: aqui está o relógio, funciona. Por favor, procure Élise Martin. O livro de consertos está com Brandt. Pago a viagem. — Sommer')
const recadoLucie = fr('Pour le messager de Freiburg : vous pouvez lire la lettre. Puis, décidons ensemble où garder la montre, ici ou chez Mme Sommer.',
  'Para o mensageiro de Freiburg: pode ler a carta. Depois, vamos decidir juntos onde guardar o relógio, aqui ou com a senhora Sommer.')
const fichaNadia = fr('Élise Martin — contact autorisé : Lucie (petite-fille), boulangerie de la place.',
  'Élise Martin — contato autorizado: Lucie (neta), padaria da praça.')
const postalChegou = { capituloFeitoHa: { bond: ESQUECIDO_BOND.id, capitulo: 're-encontro', dias: 2 } }

const ambiente = (id: string, local: Local, alvo: string, tipo: StageAmbient['tipo'], direcao: string, ...textos: StageText[]): StageAmbient =>
  ({ id, local, alvo, tipo, direcao, textos })

export const RELOGIO_ESQUECIDO_PALCO: StoryStagePlan = {
  quest: ESQUECIDO_ID,
  locais: RELOGIO_LOCAIS,
  cenas: [
    {
      id: '01-chegada', quest: ESQUECIDO_ID, titulo: 'O papel no banco',
      direcao: 'Chegada por bonde/trem condensada na parada. O mundo já está em curso. Deixe a câmera mostrar a praça antes de aproximar o banco. A dobra nova no canhoto contrasta com o papel amarelado. O anúncio contextualiza a chegada; o jogador pode parar para lê-lo/ouvi-lo.',
      presencas: [],
      momentos: [{ no: 'chegada', local: 'haltestelle', interacoes: [
        desafio('re-anuncio', 'haltestelle', 'alto-falante-chegada', 'fala', undefined, de('Auf der Bank liegt noch ein gelber Zettel.', 'No banco ainda há um papel amarelo.')),
        { ...desafio('re-canhoto', 'haltestelle', RE_ITEM.canhoto, 'objeto', undefined, de('Uhrenwerkstatt Sommer — am Nordrand des Münsterplatzes.', 'Oficina Sommer — na margem norte da Münsterplatz.')), retomada: { op: op('re-canhoto'), alvo: 'banco-parada', texto: de('Der Zettel ist schon gefunden. Weiter zur Werkstatt.', 'O papel já foi encontrado. Vamos à oficina.') } },
      ] }],
    },
    {
      id: '02-oficina', quest: ESQUECIDO_ID, titulo: 'A gaveta',
      direcao: 'Não fazer da Sommer uma caixa de diálogo na rua. Na oficina, muitas batidas desencontradas; uma cadeira de madeira está gasta de uso. A relojoeira tira a lupa, mostra a marca redonda e confia a peça embrulhada. Fora do horário, campainha dos fundos, sem esperar uma hora real.',
      presencas: [pessoa('frau-sommer', 'werkstatt')],
      momentos: [{ no: 'oficina', local: 'werkstatt', interacoes: [
        desafio('re-sommer', 'werkstatt', 'frau-sommer', 'fala', 'frau-sommer', de('Hier, auf dem Deckel steht etwas auf Französisch. Und nehmen Sie den Gutschein für die Fahrt.', 'Aqui, na tampa há algo escrito em francês. E leve o vale para a viagem.')),
        gesto('re-campainha', 'sommer-porta', 'campainha', 'objeto', recadoSommer),
      ] }],
    },
    {
      id: '03-porta', quest: ESQUECIDO_ID, titulo: 'O livro que só sai à feira',
      direcao: 'Uma sala pequena de exposição do antiquário, não a biblioteca municipal. A porta lateral tem um aviso reversível; ela dá diretamente para a sala, sem depender do horário do balcão. Se as feiras estiverem fechadas, a sala permanece fisicamente fechada: o jogador pode falar com Brandt onde estiver ou pegar a cópia do registro no escaninho exterior (devolvendo o canhoto). A inscrição pode ser examinada na Bolsa. Não abrir a porta por fora da condição. A condição vale só para a entrada: o visitante que já entrou pode ler e sair depois que o mercado fechar.',
      presencas: [pessoa('herr-brandt', 'antiquariat')],
      momentos: [{ no: 'porta', local: 'brandt-rua', interacoes: [
        desafio('re-gravura', 'brandt-rua', RE_ITEM.relogio, 'objeto', undefined, fr('« Une minute encore » — les lettres sont polies par le pouce.', '“Mais um minuto” — as letras ficaram lisas pelo polegar.')),
        gesto('re-entrar-muenster', 'brandt-rua', 'brandt-leseraum-porta', 'porta', aberto),
        gesto('re-entrar-natal', 'brandt-rua', 'brandt-leseraum-porta', 'porta', aberto),
        desafio('re-brandt', 'antiquariat', 'herr-brandt', 'fala', 'herr-brandt', de('Ein Stück Frankreich, ganz nah. Grüßen Sie Saint-Claire von mir.', 'Um pedaço da França, bem perto. Mande lembranças minhas a Saint-Claire.')),
        desafio('re-copia', 'brandt-rua', 'consulta-47', 'objeto', undefined, de('Saint-Claire, Frankreich. Der Gutschein wartet an der Haltestelle.', 'Saint-Claire, França. O vale espera na parada.')),
      ] }, { no: 'leseraum', local: 'brandt-leseraum', interacoes: [
        desafio('re-livro', 'brandt-leseraum', 'reparaturbuch-1987', 'objeto', undefined, de('Saint-Claire, Frankreich. Zurück zur Haltestelle, Gleis 2.', 'Saint-Claire, França. De volta à parada, plataforma 2.')),
        gesto('re-sair-sala', 'brandt-leseraum', 'saida-leseraum', 'porta', de('Ausgang. Die Tür lässt sich von innen immer öffnen.', 'Saída. A porta sempre pode ser aberta por dentro.')),
      ] }],
    },
    {
      id: '04-trem', quest: ESQUECIDO_ID, titulo: 'Dois lugares, duas línguas',
      direcao: 'Volte à parada familiar, agora com uma razão para tomar o próximo trem. Mostre as duas plataformas no letreiro. Após step ok, viagem curta perceptível: janela do trem, luz muda, paisagem passa. Chegar na gare francesa e deixar o jogador encontrar Archives a pé. Não cobrar euro nem apagar o idioma/caderno anterior.',
      presencas: [],
      momentos: [{ no: 'trem', local: 'haltestelle', interacoes: [desafio('re-trem', 'haltestelle', 'painel-partidas', 'viagem')] }],
    },
    {
      id: '05-arquivo', quest: ESQUECIDO_ID, titulo: 'Um nome e o verso de uma foto',
      direcao: 'Em Saint-Claire, mudar naturalmente para francês: placa de pedra do arquivo, sininho, Nadia reconhece a frase. Da entrada do arquivo se vê a biblioteca de Inès. O álbum não tem marcador de objetivo obrigatório: um canto convidativo para quem olha em volta. A foto do segredo é uma cópia autorizada; não arrancar o original.',
      presencas: [pessoa('nadia', 'archives'), pessoa('ines', 'bibliotheque')],
      momentos: [
        { no: 'archives', local: 'archives', interacoes: [
          desafio('re-nadia', 'archives', 'nadia', 'fala', 'nadia', fr('La boulangerie est juste en face, sur la place. Dites bonjour à Lucie !', 'A padaria fica logo em frente, na praça. Dê um oi a Lucie!')),
          gesto('re-index', 'archives-porta', 'ficha-contact', 'objeto', fichaNadia),
          gesto('re-bibliotheque', 'bibliotheque', 'album-fotos', 'objeto', fr('Photos du quartier — à feuilleter.', 'Fotos do bairro — para folhear.')),
        ] },
        { no: 'album', local: 'bibliotheque', interacoes: [
          desafio('re-album', 'bibliotheque', 'photo-quai-verso', 'objeto', undefined, fr('Vous pouvez emporter une copie, si vous voulez. Regardez aussi le dos.', 'Pode levar uma cópia, se quiser. Olhe também o verso.')),
          gesto('re-album-voltar', 'bibliotheque', 'album-fotos', 'objeto', fr('Merci de refermer l’album.', 'Por favor, feche o álbum.')),
        ] },
      ],
    },
    {
      id: '06-padaria', quest: ESQUECIDO_ID, titulo: 'Duas xícaras',
      direcao: 'Lucie está trabalhando, não esperando o protagonista. Pão, farinha, o relógio nas mãos limpas antes de abrir o envelope. A carta dá autorização expressa para as duas opções; escolha de destino, nunca prova linguística. Se a padeira se ausentar, a correspondência já separada e sua resposta escrita permitem seguir.',
      presencas: [pessoa('lucie', 'boulangerie')],
      momentos: [
        { no: 'boulangerie', local: 'boulangerie', interacoes: [
          desafio('re-lucie', 'boulangerie', 'lucie', 'fala', 'lucie', fr('Bien sûr ! Prenez votre temps. Grand-mère m’a laissée choisir avec vous.', 'Claro! Sem pressa. Minha avó me deixou escolher com você.')),
          { ...gesto('re-lettre-balcao', 'boulangerie', 'enveloppe-messager', 'objeto', recadoLucie), retomada: { op: op('re-recebe-carta'), alvo: 'caixa-recados', texto: fr('Vous avez déjà reçu la lettre. Elle est pour la famille Sommer.', 'Você já recebeu a carta. É para a família Sommer.') } },
        ] },
        { no: 'carta', local: 'boulangerie', interacoes: [
          desafio('re-carta', 'boulangerie', RE_ITEM.carta, 'objeto', undefined, fr('Deux tasses, deux chemins possibles. Lucie attend votre avis à la table.', 'Duas xícaras, dois caminhos possíveis. Lucie espera sua opinião à mesa.')),
          gesto('re-escolha-familia', 'boulangerie', 'entrega-relogio-lucie', 'escolha', familia, fr('Merci. Je vais la remonter chaque matin, pendant que le pain lève.', 'Obrigada. Vou dar corda nele toda manhã, enquanto o pão cresce.')),
          gesto('re-escolha-vitrine', 'boulangerie', 'emprestimo-relogio-sommer', 'escolha', vitrine, fr('D’accord. Alors, portez aussi la lettre. Je voudrais que Mme Sommer puisse la lire chez elle.', 'Combinado. Então leve também a carta. Quero que a senhora Sommer possa lê-la em casa.')),
        ] },
      ],
    },
    {
      id: '07-volta', quest: ESQUECIDO_ID, titulo: 'A segunda cadeira',
      direcao: 'Gare, bilhete da volta, anúncio francês. Desembarque na parada conhecida, o jogador reconhece a mesma calçada. Sommer lê a carta reservadamente. Dois reencontros, duas vitrines; a cadeira de visitante deixa de ser um lugar de espera. Nenhuma das escolhas fica tratada como fracasso.',
      presencas: [pessoa('frau-sommer', 'werkstatt')],
      momentos: [
        { no: 'retour', local: 'gare', interacoes: [desafio('re-retour', 'gare', 'alto-falante-volta', 'viagem')] },
        { no: 'reencontro', local: 'werkstatt', interacoes: [
          desafio('re-sommer-familia', 'werkstatt', 'frau-sommer', 'fala', 'frau-sommer', de('Die Schublade ist leer, und das ist gut so. Jetzt hängt Hannas Bild am Fenster. Setzen Sie sich, ich mache Kaffee.', 'A gaveta ficou vazia, e isso é bom. Agora a foto de Hanna está na janela. Sente-se, vou fazer café.')),
          desafio('re-sommer-vitrine', 'werkstatt', 'frau-sommer', 'fala', 'frau-sommer', de('Hören Sie? Die Uhr tickt wieder für die ganze Straße. Kommen Sie — der Kaffee wird sonst kalt.', 'Está ouvindo? O relógio voltou a bater para a rua inteira. Venha — senão o café esfria.')),
          gesto('re-caixa-familia', 'sommer-porta', 'caixa-recados', 'objeto', de('Danke für den Brief. Hannas Bild kommt ins Schaufenster.', 'Obrigada pela carta. A foto de Hanna vai para a vitrine.')),
          gesto('re-caixa-vitrine', 'sommer-porta', 'campainha', 'objeto', de('Danke für Uhr und Brief. Die Uhr kommt ins Schaufenster.', 'Obrigada pelo relógio e pela carta. O relógio vai para a vitrine.')),
        ] },
        { no: 'fim-familia', local: 'werkstatt', interacoes: [] },
        { no: 'fim-vitrine', local: 'werkstatt', interacoes: [] },
      ],
    },
  ],
  coda: {
    id: '08-postal', quest: ESQUECIDO_POSTAL_ID, titulo: 'Uma xícara do outro lado',
    direcao: 'Coda opcional, disponível pelo vínculo após dois dias jogados, sem urgência. O postal tem uma manchinha de farinha e fica reservado na segunda cadeira. O próximo café pode ser a visita a Saint-Claire por vontade própria.',
    presencas: [pessoa('frau-sommer', 'werkstatt')],
    momentos: [
      { no: 'postal', local: 'werkstatt', interacoes: [desafio('re-postal', 'werkstatt', RE_ITEM.postal, 'objeto', undefined, de('Die zweite Tasse wartet schon — hier und drüben in Saint-Claire.', 'A segunda xícara já espera — aqui e lá em Saint-Claire.'))] },
      { no: 'postal-fim', local: 'werkstatt', interacoes: [] },
    ],
  },
  portas: [{
    id: 'brandt-leseraum-porta', local: 'brandt-rua', interiorDestino: RELOGIO_LOCAIS['brandt-leseraum'].interior,
    algumEvento: ['aberto:muenstermarkt', 'aberto:weihnachtsmarkt'], aberta: aberto, fechada: fechado,
    arestasEntrada: ['re-entrar-muenster', 're-entrar-natal'], saidaSempreLivre: true,
    alternativas: [...dupla('re-brandt'), ...dupla('re-copia')],
  }],
  viagens: [
    {
      arestas: dupla('re-trem'), de: 'haltestelle', para: 'gare', chegadaSpawn: 'gare-saint-claire',
      painel: variante('re-trem'), embarque: de('Einsteigen, bitte. Nächster Halt: Saint-Claire.', 'Embarquem, por favor. Próxima parada: Saint-Claire.'),
      aBordo: de('Wir fahren jetzt nach Frankreich. Bitte behalten Sie Ihre Fahrkarte.', 'Agora seguimos para a França. Por favor, guardem a passagem.'),
      chegada: fr('Bienvenue à Saint-Claire ! Attention en descendant du train.', 'Bem-vindos a Saint-Claire! Cuidado ao descer do trem.'),
    },
    {
      arestas: dupla('re-retour'), de: 'gare', para: 'haltestelle', chegadaSpawn: 'haltestelle',
      painel: fr('Freiburg · voie 2 · retour', 'Freiburg · plataforma 2 · volta'),
      embarque: variante('re-retour'), aBordo: fr('Prochain arrêt : Freiburg. N’oubliez pas vos affaires.', 'Próxima parada: Freiburg. Não esqueçam seus pertences.'),
      chegada: de('Willkommen in Freiburg. Bitte aussteigen.', 'Bem-vindos a Freiburg. Por favor, desçam.'),
    },
  ],
  mudancas: [
    { id: 're-banco-vazio', quando: { ops: [op('re-canhoto')] }, local: 'haltestelle', alvo: RE_ITEM.canhoto, efeito: { tipo: 'visibilidade', mostrar: false } },
    { id: 're-relogio-sai-gaveta', quando: { ops: [op('re-recebe-relogio')] }, local: 'werkstatt', alvo: 'relogio-gaveta', efeito: { tipo: 'visibilidade', mostrar: false } },
    { id: 're-registro-consultado', quando: { ops: [op('re-registro')] }, local: 'brandt-rua', alvo: 'consulta-47', efeito: { tipo: 'prop', estado: 'consultado', descricao: 'O canhoto voltou ao envelope do registro; a cópia saiu. Nada mais para recolher.', legenda: de('Nr. 47 — nachgesehen. Danke!', 'Nº 47 — consultado. Obrigado!') } },
    { id: 're-foto-vista', quando: { quest: ESQUECIDO_ID, flags: [F.segredo] }, local: 'bibliotheque', alvo: 'album-fotos', efeito: { tipo: 'prop', estado: 'verso-conhecido', descricao: 'A foto continua no álbum; a cópia única oferecida já saiu. O verso segue legível.', legenda: fr(FOTO.fr, FOTO.pt) } },
    { id: 're-carta-separada', quando: { ops: [op('re-recebe-carta')] }, local: 'boulangerie', alvo: 'enveloppe-messager', efeito: { tipo: 'visibilidade', mostrar: false } },
    { id: 're-relogio-familia', quando: { quest: ESQUECIDO_ID, flags: [F.familia] }, local: 'boulangerie', alvo: 'relogio-perto-petrin', efeito: { tipo: 'prop', estado: 'relogio-funcionando', descricao: 'Relógio de Élise atrás do balcão, junto da masseira; não é item recolhível.', legenda: fr('La montre d’Élise — revenue chez nous.', 'O relógio de Élise — de volta à nossa casa.') } },
    { id: 're-lucie-familia', quando: { quest: ESQUECIDO_ID, flags: [F.familia] }, local: 'boulangerie', alvo: 'lucie', efeito: { tipo: 'saudacao', fala: memoria('lucie', F.familia, 'fr') } },
    { id: 're-lucie-vitrine', quando: { quest: ESQUECIDO_ID, flags: [F.vitrine] }, local: 'boulangerie', alvo: 'lucie', efeito: { tipo: 'saudacao', fala: memoria('lucie', F.vitrine, 'fr') } },
    { id: 're-vitrine-hanna', quando: { quest: ESQUECIDO_ID, flags: [F.familia, F.reencontro] }, local: 'sommer-porta', alvo: 'vitrine-sommer', efeito: { tipo: 'prop', estado: 'foto-hanna', descricao: 'Retrato da mãe, moldura pequena, caixinha de ferramentas ao lado. A peça viajou de volta à família francesa.', legenda: de('Hanna Sommer. Für die Zeit, die wir miteinander hatten.', 'Hanna Sommer. Pelo tempo que tivemos juntas.') } },
    { id: 're-vitrine-relogio', quando: { quest: ESQUECIDO_ID, flags: [F.vitrine, F.reencontro] }, local: 'sommer-porta', alvo: 'vitrine-sommer', efeito: { tipo: 'prop', estado: 'taschenuhr-47-andando', descricao: 'A peça emprestada, aberta sob um vidro, com ponteiro dos segundos andando; inscrição francesa visível, carta NÃO exposta.', legenda: fr(INSCRICAO.fr, INSCRICAO.pt) } },
    { id: 're-saudar-sommer-familia', quando: { quest: ESQUECIDO_ID, flags: [F.familia, F.reencontro] }, local: 'werkstatt', alvo: 'frau-sommer', efeito: { tipo: 'saudacao', fala: memoria('frau-sommer', F.familia, 'de') } },
    { id: 're-saudar-sommer-vitrine', quando: { quest: ESQUECIDO_ID, flags: [F.vitrine, F.reencontro] }, local: 'werkstatt', alvo: 'frau-sommer', efeito: { tipo: 'saudacao', fala: memoria('frau-sommer', F.vitrine, 'de') } },
    { id: 're-cadeira-livre', quando: { quest: ESQUECIDO_ID, flags: [F.reencontro] }, local: 'werkstatt', alvo: 'zweiter-stuhl', efeito: { tipo: 'prop', estado: 'convidado', descricao: 'A mesma cadeira agora voltada para Sommer, xícara extra sobre a bancada. Porta familiar, convite para sentar.', legenda: de('Für Besuch. Setzen Sie sich doch!', 'Para visitas. Sente-se!') } },
    { id: 're-postal-chegou', quando: { ...postalChegou, quest: ESQUECIDO_POSTAL_ID, terminada: false }, local: 'werkstatt', alvo: RE_ITEM.postal, efeito: { tipo: 'visibilidade', mostrar: true } },
    { id: 're-postal-guardado', quando: { quest: ESQUECIDO_POSTAL_ID, terminada: true }, local: 'werkstatt', alvo: RE_ITEM.postal, efeito: { tipo: 'visibilidade', mostrar: false } },
  ],
  textos: [
    ambiente('re-placa-haltestelle', 'haltestelle', 'placa-parada', 'placa', 'Parada composta da cidade, não reproduzir linha/horário real.', de('Haltestelle · Freiburg', 'Parada · Freiburg')),
    ambiente('re-anuncio-haltestelle', 'haltestelle', 'alto-falante-chegada', 'anuncio', 'No desembarque (tocar uma vez por chegada) e repetível pelo botão de escuta; usar a faixa do alemão.', variante('re-anuncio', 'A0'), variante('re-anuncio', 'B1')),
    ambiente('re-papel-47', 'haltestelle', RE_ITEM.canhoto, 'bilhete', 'Papel antigo, dobra recente, visível junto ao banco até pegar.', de(CANHOTO.de, CANHOTO.pt)),
    ambiente('re-placa-sommer', 'sommer-porta', 'placa-loja', 'placa', 'Letras discretas, uma pequena roda dentada pintada.', de('Uhrenwerkstatt Sommer · Reparaturen. Bitte klingeln.', 'Oficina Sommer · Consertos. Por favor, toque a campainha.')),
    ambiente('re-inscricao', 'werkstatt', RE_ITEM.relogio, 'objeto', 'Inscrição sob a tampa, examinável na Bolsa; não gravar um texto alemão no metal.', fr(INSCRICAO.fr, INSCRICAO.pt)),
    ambiente('re-placa-brandt', 'brandt-rua', 'placa-loja', 'placa', 'Fachada do antiquário, lombadas de livros na vitrine.', de('Antiquariat Brandt · Bücher und alte Dinge', 'Antiquário Brandt · Livros e coisas antigas')),
    ambiente('re-cartaz-feira', 'brandt-rua', 'cartaz-ausstellung', 'aviso', 'Exposição FICTÍCIA, calendário real do jogo. Indica a saída alternativa mesmo se tudo estiver fechado.', de('Alte Reparaturbücher. Leseraum nur während des Münstermarkts oder Weihnachtsmarkts geöffnet. Kopien im Kasten.', 'Livros antigos de consertos. Sala de leitura aberta somente durante a feira da catedral ou o mercado de Natal. Cópias na caixa.')),
    ambiente('re-aviso-porta', 'brandt-rua', 'brandt-leseraum-porta', 'placa', 'Exibir exatamente um estado conforme portas[0] (não as duas placas juntas).', aberto, fechado),
    ambiente('re-index-47', 'brandt-rua', 'consulta-47', 'bilhete', 'Escaninho acessível da rua, com envelope 47 e instrução de devolver o canhoto.', de('Nr. 47 — Kopie. Den Abholschein bitte hier lassen.', 'Nº 47 — cópia. Por favor, deixe o canhoto aqui.')),
    ambiente('re-livro-47', 'brandt-leseraum', 'reparaturbuch-1987', 'objeto', 'Página de 1987, marcador 47. A mesma linha está na cópia externa.', de(REGISTRO.de, REGISTRO.pt)),
    ambiente('re-placa-gare', 'gare', 'placa-gare', 'placa', 'A mudança de língua já na estação.', fr('Gare de Saint-Claire · Sortie vers la place', 'Estação de Saint-Claire · Saída para a praça')),
    ambiente('re-placa-archives', 'archives-porta', 'placa-archives', 'placa', 'Estabelecimento da planta francesa.', fr('Archives · Photographies et documents', 'Arquivo · Fotografias e documentos')),
    ambiente('re-ficha-nadia', 'archives-porta', 'ficha-contact', 'bilhete', 'Índice acessível mesmo fora de atendimento, contato autorizado.', fichaNadia),
    ambiente('re-placa-biblio', 'bibliotheque', 'album-fotos', 'aviso', 'Convite discreto de Inès para folhear cópias, não missão marcada.', fr('Les photos du quartier. Prenez votre temps.', 'As fotos do bairro. Sem pressa.')),
    { ...ambiente('re-legenda-photo', 'bibliotheque', 'photo-quai-verso', 'objeto', 'Verso legível depois de descobrir o segredo; antes, usar a interação com o álbum.', fr(FOTO.fr, FOTO.pt)), quando: { quest: ESQUECIDO_ID, flags: [F.segredo] } },
    ambiente('re-enveloppe', 'boulangerie', RE_ITEM.carta, 'bilhete', 'Envelope endereçado em alemão; a carta só é lida pela fala re-carta, depois da permissão.', de(ENVELOPE_CARTA, 'Para a família Sommer')),
    { ...ambiente('re-postal-texte', 'werkstatt', RE_ITEM.postal, 'bilhete', 'Só aparece quando o vínculo liberar o capítulo do postal.', fr(POSTAL.fr, POSTAL.pt)), quando: { ...postalChegou, quest: ESQUECIDO_POSTAL_ID, terminada: false } },
  ],
  vida: [
    ambiente('vida-cartaz-coro', 'muensterplatz', 'mural-coro', 'aviso', 'Cartaz independente da busca, esquina da praça; papel rasgado na borda.', de('Chorprobe am Donnerstag. Neue Stimmen willkommen!', 'Ensaio do coral na quinta. Novas vozes são bem-vindas!')),
    { ...ambiente('vida-vizinhos-feira', 'muensterplatz', 'bancas-frutas', 'conversa', 'Frau Yilmaz e Herr Meier trocam duas frases ao rearranjar as bancas, não falam do relógio.',
      de('Möchten Sie noch einen Apfel, Herr Meier?', 'Quer mais uma maçã, senhor Meier?'), de('Nachher, danke. Erst mal die Kisten!', 'Depois, obrigado. Primeiro as caixas!')), pessoas: ['frau-yilmaz', 'herr-meier'] },
    ambiente('vida-baechle', 'baechle', 'barquinho-papel', 'vida', 'Um barquinho de papel passa na água rasa. Sem item, recompensa ou marcador.', de('Schau, da schwimmt ein Schiffchen!', 'Olha, lá vai um barquinho!')),
    { ...ambiente('vida-minka', 'sommer-porta', 'minka-vitrine', 'vida', 'A gata dorme perto da vitrine; somente se já voltou na outra história (cidade-minka).', de('Minka schläft. Bitte nicht klopfen.', 'Minka está dormindo. Por favor, não bata no vidro.')), quando: { quest: 'cidade-minka', terminada: true } },
    ambiente('vida-cafe-de', 'cafe-de', 'kreidetafel', 'placa', 'Uma xícara a mais desenhada a giz, sem oferta transacional.', de('Heute: Apfelkuchen. Solange er reicht!', 'Hoje: bolo de maçã. Enquanto durar!')),
    ambiente('vida-fonte', 'fontaine', 'bord-fontaine', 'vida', 'Dois pardais pousam na borda da fonte; letreiro de cuidado ficcional no lugar.', fr('Merci de ne pas jeter de pain dans l’eau.', 'Por favor, não jogue pão na água.')),
    ambiente('vida-livres', 'place-fr', 'boite-livres', 'aviso', 'Junto ao quiosque, uma caixinha de troca de livros com dois volumes usados, sem loot.', fr('Un livre à prendre, un livre à laisser.', 'Um livro para levar, um livro para deixar.')),
    ambiente('vida-pain', 'boulangerie-porta', 'ardoise-pain', 'placa', 'Placa de giz, letras com pó de farinha.', fr('Pain de campagne — encore chaud.', 'Pão rústico — ainda quente.')),
    ambiente('vida-cafe-fr', 'cafe-fr', 'terrasse', 'conversa', 'Murmúrio de duas pessoas à mesa; independente de Lucie ou da viagem.', fr('On reste encore un peu ?', 'Ficamos mais um pouco?'), fr('Oui, il fait bon ici.', 'Sim, está agradável aqui.')),
  ],
  revisitas: [
    { id: 're-voltar-cafe-familia', local: 'werkstatt', quando: { quest: ESQUECIDO_ID, flags: [F.familia], terminada: true }, npc: 'frau-sommer', fala: memoria('frau-sommer', F.familia, 'de'), direcao: 'A cadeira e a foto de Hanna convidam para sentar. Sem recompensa repetível.' },
    { id: 're-voltar-cafe-vitrine', local: 'werkstatt', quando: { quest: ESQUECIDO_ID, flags: [F.vitrine], terminada: true }, npc: 'frau-sommer', fala: memoria('frau-sommer', F.vitrine, 'de'), direcao: 'Ver que o relógio ainda anda; Sommer oferece o café. Sem recompensa repetível.' },
    { id: 're-voltar-lucie-familia', local: 'boulangerie', quando: { quest: ESQUECIDO_ID, flags: [F.familia], terminada: true }, npc: 'lucie', fala: memoria('lucie', F.familia, 'fr'), direcao: 'Visitar o relógio de volta à família, agora sem trazer mensagem.' },
    { id: 're-voltar-lucie-vitrine', local: 'boulangerie', quando: { quest: ESQUECIDO_ID, flags: [F.vitrine], terminada: true }, npc: 'lucie', fala: memoria('lucie', F.vitrine, 'fr'), direcao: 'Contar a Lucie como a peça está na vitrine; o convite de café do postal também vale aqui.' },
    { id: 're-voltar-fotos', local: 'archives', quando: { quest: ESQUECIDO_ID, terminada: true }, npc: 'nadia', fala: memoria('nadia', 're-nome', 'fr'), direcao: 'Nadia tem mais fotos com verso escrito; não há segunda missão obrigatória.' },
    { id: 're-voltar-postal', local: 'werkstatt', quando: { ...postalChegou, quest: ESQUECIDO_POSTAL_ID, terminada: false }, npc: 'frau-sommer', fala: de('Ein Gruß aus Saint-Claire, für Sie. Er wartet auf dem zweiten Stuhl.', 'Uma saudação de Saint-Claire, para você. Está esperando na segunda cadeira.'), direcao: 'Usar convites/disponiveis/responder/concluir do vínculo, não temporizador novo.', quest: ESQUECIDO_POSTAL_ID },
  ],
}
