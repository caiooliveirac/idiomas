// Homenagem: o instante em que uma regra que já se sabe faz a paisagem parecer diferente.
// O segredo é um correio anônimo de versos em placas removíveis, invenção dos moradores;
// não copiamos uma senha, ruína, mecanismo, mapa ou sequência de puzzle de outro jogo.
import type { Familia } from '../types'
import { acao, desafio, desfecho, fala, falaCena, loc, memoria, moradorNpc, no, origemDa, regiao, retrato, variante } from './cotidiano-barquinho'

const SELIN = 'cidade-res-selin', BRANDT = 'herr-brandt'
const pessoas = [
  { id: SELIN, nome: 'Selin', motivacao: 'Gosta de inventar atividades para os intervalos do café, desde que não virem um serviço que ela tenha de organizar.' },
  { id: BRANDT, nome: 'Herr Brandt', motivacao: 'Quer guardar versos de gente que nunca publicou um livro. O receio é que transformem versos em objeto raro de colecionador.' },
]
const desenhos = [
  { id: 'parede', nome: 'duas setas ao lado de uma parede desenhada', pista: 'uma seta se afasta da parede, a outra se dirige para ela',
    correta: 'A seta que se afasta da parede', errada: 'A seta que aponta para a parede', outra: 'A seta mais grossa',
    de: 'Von der Wand weg.', pt: 'Para longe da parede.', longa: 'Folge der Spur, die das Wasser von der Wand wegführt, und lies das Wort an ihrem Ende.', longaPt: 'Siga o rastro que conduz a água para longe da parede e leia a palavra em seu fim.',
    chave: 'weiter', chavePt: 'adiante', lacuna: 'Wer geht weiter, ohne etwas mitzunehmen?', lacunaPt: 'Quem segue adiante sem levar nada?' },
  { id: 'gota', nome: 'uma gota e duas curvas desenhadas', pista: 'uma curva termina na gota, outra parte dela rumo à margem',
    correta: 'A curva que sai da gota em direção à margem', errada: 'A curva que termina na gota', outra: 'O círculo da gota',
    de: 'Von der Tropfenmarke zum Rand.', pt: 'Da marca da gota até a margem.', longa: 'Nicht zurück zum Tropfen, sondern mit der Spur bis zum Rand; dort steht das Wort.', longaPt: 'Não de volta à gota, mas com o rastro até a margem; ali está a palavra.',
    chave: 'Platz', chavePt: 'lugar/espaço', lacuna: 'Platz für einen Gast, auch wenn er nichts sagt.', lacunaPt: 'Lugar para uma visita, mesmo que ela nada diga.' },
  { id: 'linha', nome: 'três marcas numa linha de água desenhada', pista: 'as marcas ficam menores na direção da ponta da seta, como uma trilha que se afasta',
    correta: 'Seguir as marcas menores até a ponta da seta', errada: 'Voltar pelas marcas maiores', outra: 'Parar na primeira mancha',
    de: 'Bis zur Spitze des Pfeils.', pt: 'Até a ponta da seta.', longa: 'Die Markierungen werden kleiner, bis die Spur an der Pfeilspitze endet. Lies dort, nicht am Anfang.', longaPt: 'As marcas ficam menores até o rastro acabar na ponta da seta. Leia ali, não no começo.',
    chave: 'leise', chavePt: 'baixinho', lacuna: 'Leise Worte brauchen manchmal den größten Platz.', lacunaPt: 'Palavras baixas às vezes precisam do maior espaço.' },
]
const familia: Familia = {
  id: 'dir-vestigios', versao: 1, lingua: 'de', regiao, natureza: 'encontro', tom: 'misterio', modalidade: 'observacao', intensidade: 1,
  duracao: 'capitulos', minutos: 4, cooldownDias: 1, ofertaDias: 2, origem: { padroes: [], fatos: [] },
  requer: { horas: { de: 7, ate: 23 }, fatos: [{ chave: 'conhecimento:linha-da-agua', valor: true }] },
  npcs: { [SELIN]: moradorNpc(SELIN) },
  slots: {
    incidentes: [
      { id: 'linha', nome: 'O que passa despercebido', necessidade: 'Uma prancheta comunitária de desenho tem algo escrito só na ponta de uma das linhas.' },
      { id: 'verso', nome: 'O verso que não se leva', necessidade: 'A linha desenhada reapareceu no verso de um caderno aberto aos vizinhos.', tom: 'nostalgia', modalidade: 'producao' },
    ],
    pessoas, lugares: [loc('gerberau'), loc('muensterplatz'), loc('cafe'), loc('antiquariat')], objetos: desenhos.map(({ id, nome, pista }) => ({ id, nome, pista })),
  },
  compor(s, c, g) {
    const p = s.pessoa, o = desenhos.find(x => x.id === s.objeto.id)!, lugar = s.lugar.nome
    const segundo = s.incidente.id === 'verso', key = 'dir-vestigios:' + p.id
    const conhecimento = c.fatos['conhecimento:linha-da-agua']
    if (conhecimento?.valor !== true) return null // nenhuma chave física, nem euro, nem skill substitui este olhar
    const ant = c.fatos[key]?.valor
    const lugarInicial = p.id === SELIN ? 'gerberau' : 'muensterplatz', destino = p.id === SELIN ? 'cafe' : 'antiquariat'
    if (segundo) {
      if (!g || g.prontoEm > c.dia || g.incidente !== 'verso' || !ant || ant === 'fim' || s.lugar.id !== destino || c.fatos[key + ':objeto']?.valor !== o.id) return null
    } else if (g || ant || s.lugar.id !== lugarInicial) return null
    if (c.hora < 7 || c.hora >= 23) return null
    const origem = origemDa(this, s, c, { modalidade: segundo ? ['producao', 'conversa'] : ['observacao', 'investigacao', 'conversa'],
      tags: segundo ? ['segredo', 'comunidade', 'memoria', 'nostalgia'] : ['ambiente', 'segredo', 'curiosidade', 'objeto'] })
    const gancho = { familia: this.id, pessoa: p.id, objeto: o.id, incidente: 'verso', lugar: destino, esperaDias: 2, texto: `${p.nome} vai guardar o desenho junto do primeiro caderno coletivo. O convite continua mesmo que você só queira ler.` }
    const marcar = (valor: string) => [{ chave: key, valor }, { chave: key + ':objeto', valor: o.id }]
    const mem = (valor: string) => memoria(p.id, 'dir-vestigios-' + valor)
    const ler = fala('ler-linha', 'ler', 'só uma frase escrita ao lado do desenho, não uma placa histórica',
      variante(o.de, o.pt, ['de.A0.direcoes', 'de.A1.onde'], 'Qual linha vale seguir?', [o.correta, o.errada, o.outra], ['O recado indica essa direção.', 'A frase indica o outro sentido.', 'O tamanho não é a indicação.']),
      variante(o.longa, o.longaPt, ['de.A1.instrucoes', 'de.A1.onde'], 'Onde se encontra a palavra que falta?', [o.correta, o.errada, o.outra], ['A instrução determina o sentido e o ponto de leitura.', 'A instrução descarta esse sentido.', 'O recado não pede selecionar apenas uma marca.']))
    if (!segundo) {
      const resumo = `Você passa por ${lugar}. Num quadro removível emprestado pelos vizinhos há ${o.nome}. As outras pessoas veem um rabisco; você reconhece a ideia da linha da água aprendida antes. ${retrato(p)} Está recolhendo a prancheta, sem chamar ninguém. É uma brincadeira de moradores criada para o jogo; nenhuma inscrição histórica, grade ou prédio precisa ser tocado.`
      return { origem,
        titulo: 'Uma linha a mais no desenho', resumo, objetivos: ['Seguir o desenho usando o que aprendeu sobre a direção da água.', 'Ou interpretar a pequena legenda em alemão e testar outra leitura.'],
        inicio: 'quadro', alternativas: ['descobriu', 'leu'], falas: [ler],
        nos: [
          no('quadro', lugar, resumo, [acao('ler-ambiente', 'examinar', 'Olhar com calma onde cada linha começa e termina', 'linhas'),
            desafio(ler, 'Ler a frase miúda no canto (pista redundante)', 'leu', 'entender direção'),
            acao('marcar-palpite', 'anotar', 'Ler a palavra junto da primeira marca, sem seguir o rastro', 'enganou')]),
          no('linhas', lugar, `No desenho, ${o.pista}. Duas palavras foram escritas bem pequenas nas pontas: ${o.chave} (${o.chavePt}) e «zurück» (de volta). Você já aprendeu a seguir a linha em vez de escolher pela aparência.`,
            [acao('direcao', 'examinar', o.correta, 'descobriu'), acao('sentido-contrario', 'examinar', o.errada, 'enganou'), acao('outra-linha', 'examinar', o.outra, 'enganou')]),
          desfecho('descobriu', lugar, 'A palavra fazia parte de um convite.'), desfecho('leu', lugar, 'A pequena legenda não estava ali por acaso.'), desfecho('enganou', lugar, 'A palavra que parecia senha é só metade da brincadeira.'),
        ],
        desfechos: {
          descobriu: { estado: 'concluida', texto: `Na ponta está „${o.chave}“ (${o.chavePt}). ${p.nome} percebeu que você acompanhou a linha com o olhar. O verso está num caderno, não num cofre. Você aprende onde procurar pela continuação sem levar nada.`,
            recompensa: { conhecimentos: ['sentido-do-rastro'], acessos: ['caderno-de-versos'] }, fatos: marcar('viu'), memorias: mem('viu'), gancho },
          leu: { estado: 'concluida', texto: `A frase aponta para „${o.chave}“ (${o.chavePt}). ${p.nome} não dá uma senha secreta: conta que a linha indica um convite para ler ou deixar pequenos versos, sem assinatura obrigatória.`, recompensa: { conhecimentos: ['sentido-do-rastro'], skills: ['investigacao'] }, fatos: marcar('leu'), memorias: mem('leu'), gancho },
          enganou: { estado: 'falhou', texto: 'A palavra era «zurück» (de volta); do outro lado da linha não havia a continuação esperada. O morador não corrige como professor: promete mostrar as duas pontas juntas no caderno. Você ainda pode seguir o sentido correto depois.', fatos: marcar('enganou'), memorias: mem('enganou'), gancho },
        },
        recusa: { texto: 'O morador recolhe a prancheta sem perguntar por que você não quis olhar. O caderno continua aberto à leitura.', fatos: marcar('recusa'), memorias: mem('recusa'), gancho },
        abandono: { texto: 'A foto mental do rabisco basta para retomar a leitura pelo Diário.' },
        expiracao: { texto: 'A prancheta foi recolhida. O desenho reaparecerá no caderno coletivo; era uma atividade voluntária.', fatos: marcar('cidade'), gancho },
      }
    }
    const volta = ant === 'recusa' ? falaCena(c, ['Heute nur lesen?', 'Hoje só ler?'], ['Letztes Mal hast du einfach weitergehen wollen. Hier ist ein Platz für Leser, nicht nur für Mitspieler.', 'Da outra vez você preferiu seguir caminho. Aqui há lugar para leitores, não só para participantes.']) :
      ant === 'enganou' ? falaCena(c, ['Zwei Enden, ein Strich.', 'Duas pontas, um traço.'], ['Beim letzten Mal war die andere Seite interessant. Jetzt habe ich beide Enden eingezeichnet.', 'Da outra vez o outro lado ficou interessante. Agora desenhei as duas pontas.']) :
      ant === 'viu' ? falaCena(c, ['Du hast die Spur gesehen!', 'Você viu o rastro!'], ['Du hast die Spur bemerkt, noch bevor du die Schrift gelesen hast. Im Heft gibt es mehr davon.', 'Você percebeu o rastro antes de ler a escrita. Há mais no caderno.']) :
      ant === 'leu' ? falaCena(c, ['Du hast das kleine Wort gelesen.', 'Você leu a palavrinha.'], ['Du hast die kleine Anleitung gelesen. Diesmal gibt es ein ganzes Blatt zum Lesen.', 'Você leu a pequena instrução. Desta vez há uma folha inteira para ler.']) :
      falaCena(c, ['Hier ist das Heft.', 'Aqui está o caderno.'], ['Die Zeichnung ist jetzt im Heft, wo jeder sie sich in Ruhe ansehen kann.', 'O desenho está agora no caderno, onde qualquer pessoa pode vê-lo com calma.'])
    const sabe = c.fatos['conhecimento:sentido-do-rastro']?.valor === true
    const resumo = `${p.nome} deixou a prancheta e agora tem um caderno. ${volta} Ao abrir na página de ${o.nome}, ${sabe ? 'você reconhece a palavra sem precisar consultar a legenda' : 'as duas pontas da linha estão juntas, com as legendas para quem passou sem olhar'}. Aparece o verso escrito por um vizinho fictício: „${o.lacuna}“ (${o.lacunaPt}). O caderno é de todos, com versos voluntários; não há prêmio por descobrir a pessoa que escreveu.`
    return { origem,
      titulo: 'A correspondência que ninguém precisa assinar', resumo, objetivos: ['Completar a página com um verso de resposta, sem nome obrigatório.', 'Ou preservar uma pergunta na página e deixar o caderno aberto aos próximos leitores.'],
      inicio: 'caderno', alternativas: ['resposta', 'leitura'], falas: [],
      nos: [
        no('caderno', lugar, resumo, [acao('responder', 'anotar', 'Escolher um verso de resposta para escrever no caderno', 'versos'),
          acao('preservar', 'examinar', 'Deixar a página aberta e explicar o desenho a quem chegar', 'leitura'),
          acao('catalogar', 'anotar', 'Numerar autores para saber quem escreveu cada verso', 'privado')]),
        no('versos', lugar, 'Não há resposta certa num poema. A: „Hier ist noch Platz.“ (Aqui ainda há espaço.) B: „Ich habe deine Worte gelesen.“ (Li as suas palavras.) Escolha o que quer deixar na página.',
          [acao('deixar-espaco', 'anotar', 'Escrever o verso A', 'resposta'),
            acao('ouvir', 'anotar', 'Escrever o verso B', 'resposta'),
            acao('assinar-outro', 'anotar', 'Atribuir o verso a alguém sem perguntar', 'privado')]),
        desfecho('resposta', lugar, 'A página deixa espaço em branco para uma visita futura.'), desfecho('leitura', lugar, 'Quem chega pode ler, sem ser obrigado a deixar um verso.'), desfecho('privado', lugar, 'A proposta precisa preservar o anonimato voluntário.'),
      ],
      desfechos: {
        resposta: { estado: 'concluida', texto: 'O morador coloca o verso novo na outra ponta da linha. Você recebe acesso à página dos recados anônimos. O segredo vale agora pelo que o próximo leitor poderá inventar; não por algo que você pôs na bolsa.',
          recompensa: { acessos: ['mural-de-vizinhos'], conhecimentos: ['versos-de-caminho'] }, fatos: marcar('fim'), memorias: mem('resposta') },
        leitura: { estado: 'concluida', texto: 'Uma pessoa que nunca tinha visto o primeiro desenho entende a linha graças a você. Ela pode só ler. Você conhece agora ambas as pontas da brincadeira, sem levar nada nem precisar provar que entendeu cada verso.', recompensa: { conhecimentos: ['sentido-do-rastro', 'versos-de-caminho'], acessos: ['caderno-de-versos'] }, fatos: marcar('fim'), memorias: mem('leitura') },
        privado: { estado: 'falhou', texto: 'O morador fecha a página para preservar quem escreveu sem nome. Prefere fazer um convite que diga explicitamente que assinar é opcional. A próxima conversa poderá ser sobre esse recado, não sobre identidade.', fatos: marcar('fim'), memorias: mem('privado'),
          gancho: { familia: 'dir-mural', incidente: 'convite', objeto: 'versos', esperaDias: 2, texto: 'O caderno comunitário precisa de um convite que não exija assinatura.' } },
      },
      recusa: { texto: 'O caderno fica aberto a quem só lê. Você pode passar por ele sem deixar nada.', fatos: marcar('fim'), memorias: mem('recusa') },
      abandono: { texto: 'A página continua aberta, sem autoria atribuída. Sua resposta nunca foi obrigatória.' },
      expiracao: { texto: 'O caderno ganhou versos de outros moradores. A prancheta voltou a circular. Não faltou nada na sua bolsa.', fatos: marcar('fim') },
    }
  },
  memoria: Object.fromEntries(pessoas.map(p => [p.id, {
    'dir-vestigios-viu': { de: 'Du hast die Spur im Bild gesehen.', pt: 'Você viu o rastro no desenho.' },
    'dir-vestigios-leu': { de: 'Du hast das kleine Wort gefunden.', pt: 'Você encontrou a palavrinha.' },
    'dir-vestigios-recusa': { de: 'Nur lesen ist auch schön.', pt: 'Só ler também é bom.' },
    'dir-vestigios-enganou': { de: 'Auch das andere Ende gehört zur Linie.', pt: 'A outra ponta também faz parte da linha.' },
    'dir-vestigios-resposta': { de: 'Auf der Seite ist noch Platz.', pt: 'Ainda há espaço na página.' },
    'dir-vestigios-leitura': { de: 'Das Heft gehört allen Lesern.', pt: 'O caderno pertence a todos os leitores.' },
    'dir-vestigios-privado': { de: 'Nicht jeder Vers braucht einen Namen.', pt: 'Nem todo verso precisa de um nome.' },
  }])),
}
export default familia
