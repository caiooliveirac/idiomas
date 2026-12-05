// Dados autorais dos moradores de Freiburg (região piloto 'de-altstadt', idioma 'de').
// Pessoas fictícias e texto original; fatos locais restritos aos já usados no repositório
// (Münstermarkt, Münsterplatz, Bächle, Lange Rote, Kaiserstuhl, Schauinsland, Dreisam, Bobbele, Stammtisch).
//
// Os 11 âncoras e 6 residentes existentes têm nome, profissão/papel, rotina (e falas dos residentes)
// reaproveitados por import em src/lib/rpg/npc/elenco.ts; aqui moram os complementos deles e as
// 7 fichas completas dos novos moradores (total: 24 NPCs em Freiburg).
import type { ComplementoAncora, ComplementoResidente, Morador } from '../../../lib/rpg/npc/types'

export const FREIBURG_LANG = 'de'
export const FREIBURG_REGIAO = 'de-altstadt'

const TODOS = [0, 1, 2, 3, 4, 5, 6]
const UTEIS = [1, 2, 3, 4, 5]
const SEG_SAB = [1, 2, 3, 4, 5, 6]

/** Complementos dos 11 âncoras vindos de ROTINAS + WORLD_NPCS. */
export const ANCORAS_FREIBURG: readonly ComplementoAncora[] = [
  {
    id: 'frau-yilmaz',
    tratamento: 'Sie',
    personalidade: ['calorosa', 'prática', 'enérgica'],
    objetivos: [
      'escolher frutas frescas da região toda madrugada para a banca',
      'guardar uma tarde de quarta-feira para tomar café com as amigas da feira',
      'ensinar receitas simples de compota de ameixa aos clientes curiosos',
    ],
    relacoes: [
      { com: 'herr-meier', tipo: 'colega', nota: 'colega de banca vizinha na Münsterplatz' },
      { com: 'martina-seidel', tipo: 'cliente', nota: 'compra ervas e frutas da banca para a Weinstube' },
      { com: 'cidade-res-maurer', tipo: 'amigo', nota: 'toma café nas quartas depois da feira' },
    ],
    falas: [
      { de: 'Schauen Sie mal hier — die Äpfel kommen heute ganz frisch aus der Region!', pt: 'Olhe aqui — as maçãs chegaram hoje bem frescas da região!' },
      { de: 'An Markttagen stehe ich schon um halb fünf auf. Aber ich liebe diese Luft am Morgen.', pt: 'Em dia de feira eu levanto já às quatro e meia. Mas amo esse ar da manhã.' },
      { de: 'Nehmen Sie noch zwei Birnen mit. Sie sind heute besonders süß!', pt: 'Leve mais duas peras, hoje elas estão docinhas!' },
      { de: 'Auf dem Weihnachtsmarkt riecht die ganze Altstadt nach Zimt, gell?', pt: 'No mercado de Natal a cidade velha inteira cheira a canela, não é?', evento: 'weihnachtsmarkt' },
    ],
    preferencias: ['chá turco', 'ervas frescas', 'receitas de bolo'],
  },
  {
    id: 'herr-meier',
    tratamento: 'Sie',
    personalidade: ['tranquilo', 'irônico', 'leal'],
    objetivos: [
      'manter a clientela fiel da banca de queijos e embutidos',
      'não perder nenhum Stammtisch de quinta-feira na Weinstube',
      'debater cada rodada do SC Freiburg com os amigos',
    ],
    relacoes: [
      { com: 'frau-yilmaz', tipo: 'colega', nota: 'colega de banca vizinha na Münsterplatz' },
      { com: 'herr-brandt', tipo: 'amigo', nota: 'companheiro fixo do Stammtisch das quintas' },
      { com: 'martina-seidel', tipo: 'rival', nota: 'rival amigável nas apostas de futebol na Weinstube' },
    ],
    falas: [
      { de: 'Also, na ja — das Wetter wird heute besser, als der Wetterbericht sagt.', pt: 'Então, pois é — o tempo hoje vai ficar melhor do que a previsão diz.' },
      { de: 'Donnerstagabend sitzen wir wieder in der Weinstube. Kommen Sie gern vorbei.', pt: 'Quinta à noite estaremos de novo na Weinstube. Apareça por lá.' },
      { de: 'Dieser Bergkäse passt gut zu dunklem Brot. Wollen Sie probieren?', pt: 'Este queijo da montanha combina bem com pão escuro. Quer provar?' },
      { de: 'Am Samstag spielt der SC Freiburg. Ich drücke schon jetzt die Daumen.', pt: 'No sábado joga o SC Freiburg. Já estou torcendo desde agora.' },
    ],
    preferencias: ['pão rústico', 'mostarda picante', 'ingresso de futebol'],
  },
  {
    id: 'herr-brandt',
    tratamento: 'Sie',
    personalidade: ['educado', 'preciso', 'vaidoso com datas'],
    objetivos: [
      'catalogar uma caixa de gravuras antigas de Freiburg encontradas num sótão',
      'organizar a vitrine do antiquário sem perder nenhuma peça rara',
      'ouvir o órgão do meio-dia no Münster aos sábados',
    ],
    relacoes: [
      { com: 'herr-meier', tipo: 'amigo', nota: 'companheiro do Stammtisch das quintas' },
      { com: 'frau-sommer', tipo: 'parceiro', nota: 'leva relógios antigos do antiquário para a oficina dela' },
      { com: 'karin-engel', tipo: 'colega', nota: 'troca edições antigas e recomendações de livros' },
      { com: 'hannah-becker', tipo: 'cliente', nota: 'procura partituras antigas nas estantes do antiquário' },
      { com: 'toni-wehrle', tipo: 'conhecido', nota: 'conversa sobre relógios cuco da Floresta Negra' },
      { com: 'martina-seidel', tipo: 'conhecido', nota: 'conversa sobre casas antigas na Weinstube' },
    ],
    falas: [
      { de: 'Jedes alte Stück hat eine Geschichte: wer, wann und wo.', pt: 'Cada peça antiga tem uma história: quem, quando e onde.' },
      { de: 'Montags ist mein Laden geschlossen, da suche ich selbst auf dem Markt.', pt: 'Às segundas minha loja fecha, aí eu mesmo garimpo na feira.' },
      { de: 'Samstags um Viertel nach elf höre ich gern die Orgel im Münster.', pt: 'Aos sábados às onze e quinze eu gosto de ouvir o órgão no Münster.' },
      { de: 'Einen niedrigen Preis nenne ich nie zuerst — verhandeln gehört dazu!', pt: 'Eu nunca digo o preço mais baixo primeiro — negociar faz parte!' },
    ],
    preferencias: ['cartões-postais antigos', 'biscoitos Springerle', 'mapas ilustrados'],
  },
  {
    id: 'frau-sommer',
    tratamento: 'Sie',
    personalidade: ['precisa', 'econômica nas palavras', 'generosa com quem tem cuidado'],
    objetivos: [
      'restaurar um relógio de pêndulo trazido do antiquário',
      'almoçar uma Lange Rote em paz na feira nos dias úteis',
      'garantir que a gata Minka não fuja para a Konviktstraße',
    ],
    relacoes: [
      { com: 'herr-brandt', tipo: 'parceiro', nota: 'conserta relógios antigos vindos do antiquário' },
      { com: 'lukas-baier', tipo: 'colega', nota: 'troca dicas sobre ferramentas de precisão' },
      { com: 'toni-wehrle', tipo: 'colega', nota: 'recebe peças entalhadas de madeira para consertos' },
    ],
    falas: [
      { de: 'Eine gute Uhr braucht Ruhe, Geduld und saubere Hände.', pt: 'Um bom relógio precisa de calma, paciência e mãos limpas.' },
      { de: 'Hören Sie genau hin: das Pendel schwingt wieder ganz ruhig.', pt: 'Ouça bem: o pêndulo está andando bem tranquilo de novo.' },
      { de: 'Mittags hole ich mir kurz eine Lange Rote auf dem Münsterplatz.', pt: 'Ao meio-dia eu pego rapidinho uma Lange Rote na Münsterplatz.' },
      { de: 'Nicht drängeln, bitte. Mechanik mag keine Eile.', pt: 'Sem pressa, por favor. Mecânica não gosta de correria.' },
    ],
    preferencias: ['chá preto', 'biscoitos de especiarias', 'óleo fino de oficina'],
  },
  {
    id: 'dr-lenz',
    tratamento: 'Sie',
    personalidade: ['concentrada', 'rigorosa com fontes', 'amigável'],
    objetivos: [
      'revisar documentos sobre as medidas antigas gravadas no Münster',
      'caminhar no Schlossberg aos domingos para clarear as ideias',
      'publicar um livreto acessível sobre a história da Altstadt com a Karin Engel',
    ],
    relacoes: [
      { com: 'karin-engel', tipo: 'parceiro', nota: 'prepara um livreto histórico sobre Freiburg com ela' },
      { com: 'cidade-res-ruf', tipo: 'colega', nota: 'fornece fontes históricas para os passeios do guarda-noturno' },
      { com: 'cidade-res-kuhn', tipo: 'conhecido', nota: 'anota relatos orais da Freiburg do pós-guerra' },
    ],
    falas: [
      { de: 'Belegt ist das Jahr 1120 — alles andere ist eine schöne Legende.', pt: 'O ano de 1120 é comprovado — todo o resto é uma bela lenda.' },
      { de: 'Im Stadtarchiv haben wir alte Briefe, Karten und Stadtpläne.', pt: 'No arquivo da cidade temos cartas antigas, mapas e plantas da cidade.' },
      { de: 'Sonntags gehe ich auf den Schlossberg. Dort sieht man die ganze Stadt.', pt: 'Aos domingos eu subo o Schlossberg. De lá se vê a cidade inteira.' },
      { de: 'Gute Fragen freuen mich immer. Fragen Sie ruhig weiter!', pt: 'Boas perguntas sempre me alegram. Pode continuar perguntando!' },
    ],
    preferencias: ['café coado', 'cadernos de notas', 'cartas antigas'],
  },
  {
    id: 'frau-keller',
    tratamento: 'Sie',
    personalidade: ['afetuosa', 'curiosa', 'conversadora'],
    objetivos: [
      'levar a cadela Luna para passear no Stadtgarten às 7h e às 18h todo dia',
      'ajudar novos vizinhos a se sentirem em casa no prédio',
      'fazer a feira de sábado cedo antes que acabem os pães favoritos',
    ],
    relacoes: [
      { com: 'mia-hoffmann', tipo: 'vizinho', nota: 'vizinha do andar de cima que adora fazer carinho na Luna' },
      { com: 'jonas-hoffmann', tipo: 'vizinho', nota: 'vizinho do 3º andar, às vezes guarda correspondência para ele' },
      { com: 'dr-aydin', tipo: 'conhecido', nota: 'veterinária de confiança da Luna' },
      { com: 'clara-vogel', tipo: 'vizinho', nota: 'recebe chá de camomila da botica nos dias frios' },
      { com: 'nico-brugger', tipo: 'ex-aluno', nota: 'ex-aluno da escola primária que já desenhava bicicletas no caderno' },
    ],
    falas: [
      { de: 'Luna freut sich schon! Morgens um sieben gehen wir immer in den Stadtgarten.', pt: 'A Luna já está animada! De manhã às sete sempre vamos ao Stadtgarten.' },
      { de: 'Früher war ich Grundschullehrerin, deshalb spreche ich gern deutlich.', pt: 'Antes eu era professora primária, por isso gosto de falar bem claro.' },
      { de: 'Wenn Sie etwas im Haus brauchen, klingeln Sie einfach nebenan.', pt: 'Se você precisar de algo no prédio, basta tocar a campainha ao lado.' },
      { de: 'Samstags kaufe ich auf dem Münstermarkt frisches Brot und Blumen.', pt: 'Aos sábados compro pão fresco e flores no Münstermarkt.' },
    ],
    preferencias: ['chá de camomila', 'biscoitos para cães', 'flores amarelas'],
  },
  {
    id: 'dr-aydin',
    tratamento: 'Sie',
    personalidade: ['serena', 'clara', 'senso de humor seco'],
    objetivos: [
      'atender consultas de rotina e urgências com calma na clínica',
      'ensinar donos de animais a observar sinais simples de bem-estar',
      'trocar referências de ervas seguras para pets com a Clara Vogel',
    ],
    relacoes: [
      { com: 'frau-keller', tipo: 'cliente', nota: 'cuida da saúde da cadela Luna' },
      { com: 'clara-vogel', tipo: 'colega', nota: 'troca experiências sobre cuidados naturais seguros' },
      { com: 'cidade-res-selin', tipo: 'amigo', nota: 'toma café da manhã rápido no café antes do plantão' },
    ],
    falas: [
      { de: 'Keine Sorge, wir schauen uns das Schritt für Schritt in Ruhe an.', pt: 'Sem preocupação, vamos olhar isso passo a passo com calma.' },
      { de: 'Viele Hunde mögen die Praxis nicht — bis sie das Leckerli sehen.', pt: 'Muitos cães não gostam da clínica — até verem o petisco.' },
      { de: 'Am Samstag bin ich vormittags hier, danach habe ich Bereitschaft.', pt: 'No sábado fico aqui de manhã, depois fico de plantão.' },
      { de: 'Ein Spaziergang an der Dreisam tut jedem Hund gut.', pt: 'Um passeio perto da Dreisam faz bem a todo cachorro.' },
    ],
    preferencias: ['café forte', 'chá verde', 'mel local'],
  },
  {
    id: 'nico-brugger',
    tratamento: 'du',
    personalidade: ['espontâneo', 'entusiasmado', 'barulhento'],
    objetivos: [
      'juntar dinheiro com entregas de bicicleta para montar um Kaffeerad',
      'desenhar o projeto do carrinho de café com ajuda do Lukas Baier',
      'provar todas as torras de café da cidade',
    ],
    relacoes: [
      { com: 'lukas-baier', tipo: 'amigo', nota: 'ajuda a adaptar o quadro da bicicleta para o Kaffeerad' },
      { com: 'jonas-hoffmann', tipo: 'vizinho', nota: 'compra Brezel na banca do Jonas antes das entregas' },
      { com: 'cidade-res-selin', tipo: 'colega', nota: 'pega dicas de preparo de espresso no café' },
      { com: 'frau-keller', tipo: 'ex-aluno', nota: 'ex-professora primária que ainda torce pelas ideias dele' },
    ],
    falas: [
      { de: 'Eines Tages fahre ich mit meinem eigenen Kaffeerad durch Freiburg!', pt: 'Um dia eu vou rodar por Freiburg com minha própria bicicleta de café!' },
      { de: 'Auf dem Dreisamuferweg bin ich schneller als jedes Auto.', pt: 'Na ciclovia da Dreisam eu sou mais rápido que qualquer carro.' },
      { de: 'Nach den Lieferungen brauche ich erst mal einen starken Kaffee.', pt: 'Depois das entregas eu preciso primeiro de um café forte.' },
      { de: 'Hast du kurz Zeit? Ich habe eine neue Skizze auf dieser Serviette!', pt: 'Você tem um minutinho? Fiz um rascunho novo neste guardanapo!' },
    ],
    preferencias: ['café forte', 'Brezel', 'caderno de desenho'],
  },
  {
    id: 'jonas-hoffmann',
    tratamento: 'Sie',
    personalidade: ['caloroso', 'honesto', 'dedicado à família'],
    objetivos: [
      'assar fornadas quentinhas de Brezel para a feira de seg a sáb',
      'buscar a filha Mia na escola pontualmente às 13h',
      'pedalar no Seepark com a Mia todo domingo de manhã',
    ],
    relacoes: [
      { com: 'mia-hoffmann', tipo: 'familia', nota: 'filha de 8 anos, mora com ele no 3º andar' },
      { com: 'frau-keller', tipo: 'vizinho', nota: 'vizinha do prédio que ajuda a olhar a Mia quando precisa' },
      { com: 'nico-brugger', tipo: 'vizinho', nota: 'freguês matinal de Brezel e amigo do bairro' },
      { com: 'clara-vogel', tipo: 'cliente', nota: 'compra Brezel na feira e indica chás para a família' },
    ],
    falas: [
      { de: 'Frische Brezeln! Noch warm aus dem Ofen.', pt: 'Brezel fresquinhos! Ainda quentinhos do forno.' },
      { de: 'Um ein Uhr hole ich Mia von der Schule ab — dann ist Feierabend am Stand.', pt: 'À uma hora eu busco a Mia na escola — aí encerro na banca.' },
      { de: 'Sonntags fahren Mia und ich mit dem Fahrrad zum Seepark.', pt: 'Aos domingos a Mia e eu vamos de bicicleta até o Seepark.' },
      { de: 'Nicht so viel Schokolade vor dem Abendessen, Mia!', pt: 'Nada de tanto chocolate antes do jantar, Mia!' },
    ],
    preferencias: ['café da manhã quente', 'chá de ervas', 'maçã vermelha'],
  },
  {
    id: 'mia-hoffmann',
    tratamento: 'du',
    personalidade: ['curiosa', 'falante', 'imaginativa'],
    objetivos: [
      'fazer o barquinho de madeira navegar bem longe no Bächle da Gerberau',
      'aprender o nome de mais estrelas e planetas com o pai',
      'ajudar o pai a embrulhar Brezel no sábado de manhã',
    ],
    relacoes: [
      { com: 'jonas-hoffmann', tipo: 'familia', nota: 'pai da Mia, padeiro da Münsterplatz' },
      { com: 'frau-keller', tipo: 'vizinho', nota: 'vizinha que deixa a Mia brincar com a cadela Luna' },
      { com: 'cidade-res-schaefer', tipo: 'conhecido', nota: 'dá oi quando ela solta barquinhos no Bächle' },
    ],
    falas: [
      { de: 'Schau mal! Mein kleines Boot schwimmt ganz schnell im Bächle!', pt: 'Olha! Meu barquinho está nadando bem rápido no Bächle!' },
      { de: 'Warum leuchten die Sterne eigentlich erst am Abend?', pt: 'Por que as estrelas só brilham à noite?' },
      { de: 'Am Samstag helfe ich Papa am Brezelstand auf dem Platz.', pt: 'No sábado eu ajudo o papai na banca de Brezel na praça.' },
      { de: 'Hast du heute Luna gesehen? Sie hat ganz weiche Ohren!', pt: 'Você viu a Luna hoje? Ela tem orelhas bem macias!' },
    ],
    preferencias: ['maçã vermelha', 'desenhos de estrelas', 'barquinho de papel'],
  },
  {
    id: 'toni-wehrle',
    tratamento: 'du',
    personalidade: ['bem-humorado', 'habilidoso', 'conversador'],
    objetivos: [
      'entalhar pequenos pássaros de madeira para a banca do mercado de Natal',
      'trocar histórias de oficina com a Frau Sommer e o Herr Brandt',
      'aproveitar o clima do Rathausplatz antes de voltar para a Floresta Negra',
    ],
    relacoes: [
      { com: 'herr-brandt', tipo: 'conhecido', nota: 'conversa sobre relógios cuco da Floresta Negra' },
      { com: 'frau-sommer', tipo: 'colega', nota: 'fornece pequenas peças de madeira para a oficina dela' },
    ],
    falas: [
      { de: 'Jo, schau mal — das Holz riecht richtig nach Schwarzwald, gell?', pt: 'Pois é, olha só — a madeira tem cheiro mesmo de Floresta Negra, não é?' },
      { de: 'Auf dem Weihnachtsmarkt schnitze ich den ganzen Nachmittag weiter.', pt: 'No mercado de Natal eu continuo entalhando a tarde inteira.' },
      { de: 'Ein kleiner Holzvogel braucht viel Geduld und ein scharfes Messer.', pt: 'Um passarinho de madeira precisa de muita paciência e uma faca afiada.' },
      { de: 'Zum Aufwärmen trinke ich gern einen heißen Kinderpunsch.', pt: 'Para aquecer eu gosto de tomar um Kinderpunsch quente.', evento: 'weihnachtsmarkt' },
    ],
    preferencias: ['Kinderpunsch', 'biscoitos de mel', 'madeira de tília'],
  },
]

/** Complementos dos 6 residentes vindos de RESIDENTES (falas, nome, papel e rotina vêm por import). */
export const RESIDENTES_FREIBURG: readonly ComplementoResidente[] = [
  {
    id: 'cidade-res-maurer',
    tratamento: 'Sie',
    personalidade: ['alegre', 'comunicativa', 'atenta às estações'],
    objetivos: [
      'montar buquês com as flores de cada estação no lado norte da praça',
      'recomendar a melhor barraca de Lange Rote para quem visita a feira',
      'tomar café nas quartas-feiras com a amiga Frau Yilmaz',
    ],
    relacoes: [
      { com: 'frau-yilmaz', tipo: 'amigo', nota: 'colega da feira e companhia de café às quartas' },
      { com: 'stefan-koch', tipo: 'colega', nota: 'divide o lado norte da Münsterplatz em dia de feira' },
    ],
    preferencias: ['sementes de flores', 'fitas de tecido', 'café com leite'],
  },
  {
    id: 'cidade-res-schaefer',
    tratamento: 'Sie',
    personalidade: ['orgulhoso do trabalho', 'bem-humorado', 'madrugador'],
    objetivos: [
      'manter os Bächle da Gerberau limpos de folhas toda manhã',
      'avisar turistas distraídos para não pisarem dentro da água',
      'contar memórias do bairro para a reportagem do Amir Farahani',
    ],
    relacoes: [
      { com: 'amir-farahani', tipo: 'conhecido', nota: 'entrevistado e fotografado pelo cronista local' },
      { com: 'mia-hoffmann', tipo: 'conhecido', nota: 'vê a menina soltar barquinhos no Bächle à tarde' },
    ],
    preferencias: ['café quente', 'luvas de trabalho', 'pão com queijo'],
  },
  {
    id: 'cidade-res-vogt',
    tratamento: 'du',
    personalidade: ['esforçada', 'sociável', 'um pouco atrasada'],
    objetivos: [
      'passar na próxima prova da universidade sem virar a noite',
      'subir o Schlossberg no sábado com amigos para ver os Vosges',
      'encontrar um cantinho silencioso no café para revisar anotações',
    ],
    relacoes: [
      { com: 'hannah-becker', tipo: 'amigo', nota: 'colega de república estudantil (WG)' },
      { com: 'cidade-res-selin', tipo: 'amigo', nota: 'freguesa diária do café da Augustinerplatz' },
    ],
    preferencias: ['café grande', 'rolinho de canela', 'canetas coloridas'],
  },
  {
    id: 'cidade-res-selin',
    tratamento: 'du',
    personalidade: ['ágil', 'simpática', 'criativa no balcão'],
    objetivos: [
      'tirar a fornada de rolinhos de canela quentinhos toda manhã',
      'testar bebidas sazonais novas como o latte de Lebkuchen no inverno',
      'trocar receitas de extração de café com o Nico Brugger',
    ],
    relacoes: [
      { com: 'cidade-res-vogt', tipo: 'amigo', nota: 'prepara o café grande da Lena toda manhã útil' },
      { com: 'amir-farahani', tipo: 'amigo', nota: 'conversa com ele quando edita fotos no café à noite' },
      { com: 'nico-brugger', tipo: 'colega', nota: 'dá dicas de espresso para o plano do Kaffeerad' },
      { com: 'dr-aydin', tipo: 'amigo', nota: 'atende a veterinária antes do expediente' },
    ],
    preferencias: ['especiarias de canela', 'grãos de café', 'xícaras bonitas'],
    falasPorEvento: {
      weihnachtsmarkt: { de: 'Wir haben jetzt auch Lebkuchen-Latte. Probier mal!', pt: 'Agora também temos café com leite e sabor de Lebkuchen. Experimente!', evento: 'weihnachtsmarkt' },
    },
  },
  {
    id: 'cidade-res-ruf',
    tratamento: 'Sie',
    personalidade: ['teatral', 'orgulhoso da história', 'gentil'],
    objetivos: [
      'guiar grupos com lanterna pela Münsterplatz sem deixar ninguém para trás',
      'mostrar as antigas medidas de pão e tecido na parede do Münster',
      'conferir datas históricas novas com a Dra. Lenz e a Karin Engel',
    ],
    relacoes: [
      { com: 'dr-lenz', tipo: 'colega', nota: 'consulta a historiadora para enriquecer seus passeios' },
      { com: 'karin-engel', tipo: 'amigo', nota: 'revisa histórias antigas da cidade com a livreira' },
    ],
    preferencias: ['chá quente', 'velas de cera', 'livros de lendas locais'],
  },
  {
    id: 'cidade-res-kuhn',
    tratamento: 'Sie',
    personalidade: ['tradicional', 'observador', 'nostálgico'],
    objetivos: [
      'ler o jornal todo dia na mesa da janela do café',
      'alimentar os pombos do Stadtgarten pontualmente às 14h',
      'compartilhar histórias de um verdadeiro Bobbele com quem pergunta',
    ],
    relacoes: [
      { com: 'dr-lenz', tipo: 'conhecido', nota: 'conta lembranças de Freiburg para os registros do arquivo' },
      { com: 'amir-farahani', tipo: 'conhecido', nota: 'conversa com o fotógrafo sobre a Freiburg antiga' },
      { com: 'stefan-koch', tipo: 'conhecido', nota: 'comenta o tempo nos morros e a colheita das uvas' },
    ],
    preferencias: ['jornal do dia', 'bolo de ameixa', 'suco de uva'],
  },
]

/** 7 moradores novos e originais de Freiburg, com blocos de dia e de noite usando LUGARES. */
export const NOVOS_FREIBURG: readonly Morador[] = [
  {
    id: 'hannah-becker',
    nome: 'Hannah Becker',
    categoria: 'residente',
    lingua: FREIBURG_LANG,
    regiao: FREIBURG_REGIAO,
    profissao: 'violinista e estudante do conservatório',
    tratamento: 'du',
    rotina: {
      npc: 'hannah-becker',
      trabalho: 'muensterplatz',
      folga: { lugar: 'casa', faz: 'em casa, afinando o violino na república estudantil' },
      blocos: [
        { dias: UTEIS, de: '10:00', ate: '13:00', lugar: 'cafe', faz: 'estudando partituras num canto tranquilo do café' },
        { dias: SEG_SAB, de: '15:00', ate: '17:30', lugar: 'stadtgarten', faz: 'ensaiando violino perto do coreto' },
        { dias: TODOS, de: '19:30', ate: '22:00', lugar: 'muensterplatz', faz: 'tocando violino sob a luz dos postes da praça' },
      ],
    },
    personalidade: ['sonhadora', 'atenta aos sons', 'gentil'],
    objetivos: [
      'ensaiar uma peça de câmara para o concerto de verão',
      'juntar dinheiro tocando à noite na Münsterplatz para trocar o arco do violino',
      'encontrar partituras antigas no Antiquariat Brandt',
    ],
    relacoes: [
      { com: 'cidade-res-vogt', tipo: 'amigo', nota: 'colega de república estudantil (WG)' },
      { com: 'herr-brandt', tipo: 'conhecido', nota: 'antiquário onde procura partituras antigas' },
      { com: 'lukas-baier', tipo: 'colega', nota: 'divide o fim de noite na esquina da praça' },
    ],
    falas: [
      { de: 'Abends klingt die Geige auf dem Münsterplatz ganz besonders schön.', pt: 'À noite o violino soa muito bonito na Münsterplatz.', momento: 'noite' },
      { de: 'Ich übe jeden Tag zwei Stunden für das Konzert.', pt: 'Eu ensaio duas horas todo dia para o concerto.' },
      { de: 'Hast du ein Lieblingslied? Vielleicht kann ich es spielen.', pt: 'Você tem uma música favorita? Talvez eu consiga tocar.' },
      { de: 'Im Winter werden die Finger schnell kalt, aber die Lichter hier sind wunderbar.', pt: 'No inverno os dedos ficam frios rápido, mas as luzes aqui são maravilhosas.', evento: 'weihnachtsmarkt' },
    ],
    preferencias: ['chá de ervas', 'partituras antigas', 'bolo de maçã'],
  },
  {
    id: 'lukas-baier',
    nome: 'Lukas Baier',
    categoria: 'residente',
    lingua: FREIBURG_LANG,
    regiao: FREIBURG_REGIAO,
    profissao: 'mecânico de bicicletas na ciclovia da Dreisam',
    tratamento: 'du',
    rotina: {
      npc: 'lukas-baier',
      trabalho: 'dreisam',
      folga: { lugar: 'casa', faz: 'em casa, limpando correntes e ferramentas' },
      blocos: [
        { dias: SEG_SAB, de: '08:30', ate: '13:00', lugar: 'dreisam', faz: 'regulando freios e trocando pneus perto da ciclovia' },
        { dias: UTEIS, de: '14:00', ate: '17:30', lugar: 'dreisam', faz: 'consertando bicicletas de estudantes' },
        { dias: SEG_SAB, de: '19:30', ate: '21:45', lugar: 'muensterplatz', faz: 'tomando suco de maçã e conversando na praça depois do expediente' },
        { dias: [0], de: '09:30', ate: '13:00', lugar: 'seepark', faz: 'pedalando em volta do lago do Seepark' },
      ],
    },
    personalidade: ['prestativo', 'direto', 'animado'],
    objetivos: [
      'montar uma oficina comunitária de bicicletas perto da Dreisam',
      'ajudar o Nico Brugger a construir o carrinho de café dele',
      'pedalar até o alto do Schauinsland antes do fim do verão',
    ],
    relacoes: [
      { com: 'nico-brugger', tipo: 'amigo', nota: 'ajuda o Nico nos planos da bicicleta de café' },
      { com: 'hannah-becker', tipo: 'colega', nota: 'ouve o violino da Hannah à noite na praça' },
      { com: 'frau-sommer', tipo: 'colega', nota: 'troca dicas sobre ferramentas de precisão com a relojoeira' },
    ],
    falas: [
      { de: 'In Freiburg fährt fast jeder Fahrrad — auch im Regen!', pt: 'Em Freiburg quase todo mundo anda de bicicleta — até na chuva!' },
      { de: 'Die Bremse quietscht? Komm vorbei, das dauert nur fünf Minuten.', pt: 'O freio está chiando? Passe lá, leva só cinco minutos.' },
      { de: 'Nach der Arbeit sitze ich gern auf dem Münsterplatz und schaue den Leuten zu.', pt: 'Depois do trabalho gosto de sentar na Münsterplatz e observar as pessoas.', momento: 'noite' },
      { de: 'Nico hat wieder eine neue Idee für sein Kaffeerad. Diesmal klappt es bestimmt!', pt: 'O Nico teve mais uma ideia nova para a bicicleta de café dele. Desta vez com certeza dá certo!' },
    ],
    preferencias: ['café forte', 'suco de maçã', 'ferramentas antigas'],
  },
  {
    id: 'martina-seidel',
    nome: 'Martina Seidel',
    categoria: 'residente',
    lingua: FREIBURG_LANG,
    regiao: FREIBURG_REGIAO,
    profissao: 'dona da Weinstube am Bächle',
    tratamento: 'Sie',
    rotina: {
      npc: 'martina-seidel',
      trabalho: 'weinstube',
      folga: { lugar: 'casa', faz: 'em casa, testando receitas novas para o cardápio' },
      blocos: [
        { dias: SEG_SAB, de: '08:00', ate: '10:30', lugar: 'muensterplatz', faz: 'escolhendo legumes e ervas frescas na feira para a cozinha', evento: 'muenstermarkt' },
        { dias: SEG_SAB, de: '16:00', ate: '18:00', lugar: 'weinstube', faz: 'arrumando as mesas e preparando a cozinha da Weinstube' },
        { dias: SEG_SAB, de: '18:00', ate: '23:00', lugar: 'weinstube', faz: 'recebendo os fregueses no salão da Weinstube' },
        { dias: [0], de: '11:30', ate: '16:00', lugar: 'weinstube', faz: 'servindo o almoço de domingo' },
      ],
    },
    personalidade: ['acolhedora', 'organizada', 'bom humor'],
    objetivos: [
      'manter viva a tradição do Stammtisch das quintas-feiras',
      'ampliar a carta de sucos de uva e vinhos locais de Baden',
      'organizar um jantar sazonal com produtores do Münstermarkt',
    ],
    relacoes: [
      { com: 'herr-meier', tipo: 'rival', nota: 'rival amigável nas apostas de futebol no Stammtisch' },
      { com: 'herr-brandt', tipo: 'conhecido', nota: 'ouve as histórias das casas antigas na Weinstube' },
      { com: 'frau-yilmaz', tipo: 'fornecedor', nota: 'compra frutas e ervas na banca da Frau Yilmaz' },
      { com: 'stefan-koch', tipo: 'parceiro', nota: 'recebe entregas de sucos e vinhos do Kaiserstuhl' },
    ],
    falas: [
      { de: 'Kommen Sie rein! Am Donnerstag ist wieder Stammtisch bei uns.', pt: 'Entre! Na quinta-feira tem Stammtisch de novo lá na casa.', momento: 'noite' },
      { de: 'Wir haben guten Traubensaft aus Baden — auch ohne Alkohol schmeckt er wunderbar.', pt: 'Temos um ótimo suco de uva de Baden — sem álcool também é maravilhoso.' },
      { de: 'Morgens kaufe ich auf dem Münstermarkt ein, abends koche ich für die ganze Straße.', pt: 'De manhã eu faço compras no Münstermarkt, à noite cozinho para a rua inteira.' },
      { de: 'Beim Weinfest treffen wir uns alle draußen am Münster.', pt: 'Na Festa do Vinho todos nós nos encontramos lá fora no Münster.', evento: 'weinfest' },
    ],
    preferencias: ['ervas frescas', 'uvas de Baden', 'receitas antigas'],
  },
  {
    id: 'stefan-koch',
    nome: 'Stefan Koch',
    categoria: 'residente',
    lingua: FREIBURG_LANG,
    regiao: FREIBURG_REGIAO,
    profissao: 'produtor de suco de uva e vinhos do Kaiserstuhl',
    tratamento: 'Sie',
    rotina: {
      npc: 'stefan-koch',
      trabalho: 'muensterplatz',
      folga: { lugar: 'casa', faz: 'nos vinhedos fora da cidade, cuidando das parreiras' },
      blocos: [
        { dias: [3, 5, 6], de: '07:30', ate: '13:30', lugar: 'muensterplatz', faz: 'vendendo suco de uva fresco e garrafas do Kaiserstuhl na feira', evento: 'muenstermarkt' },
        { dias: [1, 2, 4], de: '10:00', ate: '14:00', lugar: 'gerberau', faz: 'fazendo entregas de caixas para restaurantes perto do Bächle' },
        { dias: [2, 4, 6], de: '19:00', ate: '22:00', lugar: 'weinstube', faz: 'conversando com amigos e provando a safra na Weinstube' },
        { dias: [1, 3, 5], de: '20:00', ate: '21:30', lugar: 'muensterplatz', faz: 'caminhando pela praça à noite para ver o movimento calmo' },
      ],
    },
    personalidade: ['paciente', 'orgulhoso da região', 'observador'],
    objetivos: [
      'apresentar a colheita deste ano na Festa do Vinho de Freiburg',
      'ensinar aprendizes a cuidar das videiras sem agrotóxicos',
      'entregar caixas frescas toda semana na Weinstube am Bächle',
    ],
    relacoes: [
      { com: 'martina-seidel', tipo: 'parceiro', nota: 'fornece suco de uva e vinhos para a Weinstube' },
      { com: 'cidade-res-maurer', tipo: 'colega', nota: 'divide o lado norte da feira com a florista' },
      { com: 'cidade-res-kuhn', tipo: 'conhecido', nota: 'conversa sobre o clima dos morros ao redor de Freiburg' },
    ],
    falas: [
      { de: 'Probieren Sie mal diesen Traubensaft — die Trauben wachsen ganz nah, am Kaiserstuhl.', pt: 'Prove este suco de uva — as uvas crescem bem perto, no Kaiserstuhl.' },
      { de: 'Freiburg hat viele Sonnenstunden. Das ist gut für den Wein und für die Laune.', pt: 'Freiburg tem muitas horas de sol. Isso é bom para o vinho e para o humor.' },
      { de: 'Abends ist der Münsterplatz so ruhig. Ganz anders als am Morgen!', pt: 'À noite a Münsterplatz fica tão tranquila. Bem diferente de manhã!', momento: 'noite' },
      { de: 'Im Juli beim Weinfest stehen wir sechs Abende lang direkt vor dem Münster.', pt: 'Em julho na Festa do Vinho ficamos seis noites seguidas bem em frente ao Münster.', evento: 'weinfest' },
    ],
    preferencias: ['queijo curado', 'pão rústico', 'livros sobre a região'],
  },
  {
    id: 'karin-engel',
    nome: 'Karin Engel',
    categoria: 'residente',
    lingua: FREIBURG_LANG,
    regiao: FREIBURG_REGIAO,
    profissao: 'livreira e editora da pequena livraria da Altstadt',
    tratamento: 'Sie',
    rotina: {
      npc: 'karin-engel',
      trabalho: 'antiquariat',
      folga: { lugar: 'casa', faz: 'em casa, cercada de pilhas de livros' },
      blocos: [
        { dias: [2, 3, 4, 5, 6], de: '09:30', ate: '14:00', lugar: 'antiquariat', faz: 'trocando recomendações e caixas de livros usados perto do Antiquariat' },
        { dias: UTEIS, de: '15:00', ate: '18:00', lugar: 'archiv', faz: 'pesquisando crônicas antigas de Freiburg no arquivo' },
        { dias: UTEIS, de: '19:30', ate: '21:30', lugar: 'muensterplatz', faz: 'lendo num banco iluminado da praça e cumprimentando vizinhos' },
        { dias: [0], de: '14:00', ate: '17:00', lugar: 'cafe', faz: 'tomando chá e revisando provas de livros no café' },
      ],
    },
    personalidade: ['curiosa', 'calma', 'irônica na medida'],
    objetivos: [
      'montar uma vitrine só com histórias que se passam na Floresta Negra',
      'promover noites de leitura no café da Augustinerplatz',
      'organizar com a Dra. Lenz um livreto sobre as antigas medidas do Münster',
    ],
    relacoes: [
      { com: 'dr-lenz', tipo: 'parceiro', nota: 'prepara um livreto histórico de Freiburg com a arquivista' },
      { com: 'herr-brandt', tipo: 'colega', nota: 'troca livros raros e histórias de edição com o antiquário' },
      { com: 'cidade-res-ruf', tipo: 'amigo', nota: 'ajuda o guarda-noturno a checar datas dos passeios' },
    ],
    falas: [
      { de: 'Ein gutes Buch ist wie ein kleiner Spaziergang in eine andere Welt.', pt: 'Um bom livro é como um pequeno passeio para outro mundo.' },
      { de: 'Ich lese abends gern auf dem Münsterplatz, wenn die Stände weg sind.', pt: 'Eu gosto de ler à noite na Münsterplatz, quando as barracas já saíram.', momento: 'noite' },
      { de: 'Suchen Sie etwas Leichtes auf Deutsch? Ich habe ein paar kurze Geschichten.', pt: 'Você procura algo leve em alemão? Eu tenho algumas histórias curtas.' },
      { de: 'Dr. Lenz kennt jede alte Urkunde im Archiv — sie hilft mir sehr.', pt: 'A Dr. Lenz conhece cada documento antigo no arquivo — ela me ajuda muito.' },
    ],
    preferencias: ['chá preto', 'marcadores de página', 'cartões-postais antigos'],
  },
  {
    id: 'amir-farahani',
    nome: 'Amir Farahani',
    categoria: 'residente',
    lingua: FREIBURG_LANG,
    regiao: FREIBURG_REGIAO,
    profissao: 'fotógrafo e cronista do jornal local',
    tratamento: 'du',
    rotina: {
      npc: 'amir-farahani',
      trabalho: 'muensterplatz',
      folga: { lugar: 'casa', faz: 'em casa, organizando arquivos de fotos' },
      blocos: [
        { dias: SEG_SAB, de: '07:30', ate: '10:30', lugar: 'muensterplatz', faz: 'fotografando o movimento da feira pela manhã', evento: 'muenstermarkt' },
        { dias: UTEIS, de: '11:00', ate: '13:30', lugar: 'gerberau', faz: 'anotando histórias dos moradores perto do Bächle' },
        { dias: UTEIS, de: '15:00', ate: '17:30', lugar: 'schlossberg', faz: 'tirando fotos da vista da cidade no Schlossberg' },
        { dias: TODOS, de: '20:00', ate: '22:00', lugar: 'cafe', faz: 'editando fotos e tomando chá no café da Augustinerplatz' },
        { dias: [0], de: '08:30', ate: '11:30', lugar: 'stadtgarten', faz: 'fotografando a luz da manhã no Stadtgarten' },
      ],
    },
    personalidade: ['curioso', 'comunicativo', 'atento aos detalhes'],
    objetivos: [
      'fazer uma série de fotos da Münsterplatz de manhã e à noite',
      'entrevistar moradores antigos sobre as memórias do Bächle',
      'publicar um guia ilustrado das trilhas do Schlossberg',
    ],
    relacoes: [
      { com: 'cidade-res-schaefer', tipo: 'conhecido', nota: 'fotografa o trabalho do Paul Schäfer nos Bächle' },
      { com: 'cidade-res-selin', tipo: 'amigo', nota: 'edita fotos à noite no café onde a Selin trabalha' },
      { com: 'cidade-res-kuhn', tipo: 'conhecido', nota: 'ouve memórias da Freiburg antiga com o Herr Kuhn' },
    ],
    falas: [
      { de: 'Morgens ist der Platz voll und laut, abends ganz anders. Ich fotografiere beides.', pt: 'De manhã a praça é cheia e barulhenta, à noite bem diferente. Eu fotografo os dois.' },
      { de: 'Schau mal das Licht auf dem Münster! In zehn Minuten ist es wieder weg.', pt: 'Olha a luz no Münster! Em dez minutos ela já vai embora.' },
      { de: 'Ich sammle kleine Geschichten aus der Stadt für die Zeitung.', pt: 'Eu coleciono pequenas histórias da cidade para o jornal.' },
      { de: 'Herr Kuhn kennt Freiburg besser als jeder Reiseführer.', pt: 'O Herr Kuhn conhece Freiburg melhor do que qualquer guia de viagem.' },
    ],
    preferencias: ['chá de menta', 'fotos antigas', 'café expresso'],
  },
  {
    id: 'clara-vogel',
    nome: 'Clara Vogel',
    categoria: 'residente',
    lingua: FREIBURG_LANG,
    regiao: FREIBURG_REGIAO,
    profissao: 'herbalista da botica de chás da Gerberau',
    tratamento: 'Sie',
    rotina: {
      npc: 'clara-vogel',
      trabalho: 'gerberau',
      folga: { lugar: 'casa', faz: 'em casa, secando ramos de lavanda e camomila' },
      blocos: [
        { dias: UTEIS, de: '08:30', ate: '13:00', lugar: 'gerberau', faz: 'preparando misturas de chás e atendendo na botica da Gerberau' },
        { dias: UTEIS, de: '14:30', ate: '17:30', lugar: 'gerberau', faz: 'pesando ervas secas e rotulando frascos na botica' },
        { dias: [6], de: '09:00', ate: '12:30', lugar: 'muensterplatz', faz: 'escolhendo ervas frescas e mel na feira', evento: 'muenstermarkt' },
        { dias: [1, 3, 5], de: '18:30', ate: '20:00', lugar: 'stadtgarten', faz: 'caminhando no fim do dia pelo Stadtgarten' },
        { dias: [2, 4], de: '19:30', ate: '21:00', lugar: 'muensterplatz', faz: 'tomando ar fresco e cumprimentando vizinhos na praça à noite' },
      ],
    },
    personalidade: ['cuidadosa', 'serena', 'metódica'],
    objetivos: [
      'preparar uma mistura sazonal de chá de tília e camomila para o inverno',
      'cultivar ervas aromáticas frescas para a botica',
      'trocar ideias de bem-estar seguro para animais com a Dra. Aydin',
    ],
    relacoes: [
      { com: 'dr-aydin', tipo: 'colega', nota: 'troca experiências de cuidado e ervas seguras com a veterinária' },
      { com: 'frau-keller', tipo: 'vizinho', nota: 'leva chá de camomila para a Frau Keller nos dias frios' },
      { com: 'jonas-hoffmann', tipo: 'fornecedor', nota: 'padeiro da Münsterplatz onde compra Brezel de manhã' },
    ],
    falas: [
      { de: 'An kalten Tagen trinke ich gern heißen Lindenblütentee mit Honig.', pt: 'Nos dias frios gosto de tomar chá quente de flor de tília com mel.' },
      { de: 'Riechen Sie mal — das ist frische Kamille aus der Region.', pt: 'Sinta o cheiro — é camomila fresca da região.' },
      { de: 'Frau Keller trinkt abends gern Kamillentee, während Luna schläft.', pt: 'A Frau Keller gosta de tomar chá de camomila à noite, enquanto a Luna dorme.' },
      { de: 'In der Gerberau plätschert das Bächle direkt vor dem Fenster.', pt: 'Na Gerberau o Bächle corre fazendo barulhinho bem em frente à janela.' },
    ],
    preferencias: ['mel da Floresta Negra', 'lavanda', 'xícaras artesanais'],
  },
]
