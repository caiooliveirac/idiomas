// As falas desta aventura são ficção. A0 encurta a frase, nunca muda o fato ou a escolha.
// O texto da inscrição, os números e os destinos são os mesmos nas duas faixas.
import type { LineVariant, PilotLine } from '../pilotLines'

export const INSCRICAO = { fr: 'Une minute encore', pt: 'Mais um minuto' } as const
export const CANHOTO = { de: 'Abholschein · Uhrenwerkstatt Sommer · Nr. 47 · 1987 · Abholung: offen', pt: 'Canhoto · Oficina Sommer · nº 47 · 1987 · Retirada: pendente' } as const
export const REGISTRO = { de: 'Nr. 47 · Élise Martin · Taschenuhr · Wohnort: Saint-Claire, Frankreich', pt: 'Nº 47 · Élise Martin · relógio de bolso · residência: Saint-Claire, França' } as const

// A carta foi escrita para a família, não para a vitrine; Lucie consentiu em mostrá-la ao mensageiro.
export const ENVELOPE_CARTA = 'Für die Familie Sommer' // envelope alemão, carta francesa
export const CARTA = {
  fr: 'Pour la famille Sommer. Hanna et moi, nous prenions un café avant mon train. « Une minute encore ! » Je n’ai pas oublié. Lucie peut garder la montre ou la prêter à votre atelier. Je ne veux plus la savoir au fond d’un tiroir. — Élise',
  pt: 'Para a família Sommer. Hanna e eu tomávamos um café antes do meu trem. “Mais um minuto!” Não esqueci. Lucie pode ficar com o relógio ou emprestá-lo à sua oficina. Não quero mais saber dele no fundo de uma gaveta. — Élise',
} as const
export const FOTO = {
  fr: 'Hanna et Élise, 1987. Ce jour-là, nous avons laissé partir le train. Pour une fois, le temps était à nous.',
  pt: 'Hanna e Élise, 1987. Naquele dia, deixamos o trem partir. Por uma vez, o tempo era nosso.',
} as const
export const POSTAL = {
  fr: 'Le pain est encore chaud à six heures. Il y aura une tasse pour vous. À bientôt ! — Lucie',
  pt: 'O pão ainda está quente às seis. Vai ter uma xícara para você. Até logo! — Lucie',
} as const

type Faixa = Pick<LineVariant, 'fala' | 'glosa' | 'ensina'>
const v = (fala: string, glosa: string, ...ensina: string[]): Faixa => ({ fala, glosa, ensina })
type Respostas = Pick<LineVariant, 'pergunta' | 'opcoes' | 'porque' | 'opcoesGlosa'>
const respostas = (pergunta: string, opcoes: string[], porque: string[], opcoesGlosa?: string[]): Respostas => ({ pergunta, opcoes, porque, opcoesGlosa })
function fala(id: string, lingua: PilotLine['lingua'], modalidade: PilotLine['modalidade'], cena: string,
  a0: Faixa, b1: Faixa, a: Respostas, npc?: string, b: Respostas = a): PilotLine {
  return { id, lingua, modalidade, cena, npc, nivel: { A0: { ...a0, ...a, certa: 0 }, B1: { ...b1, ...b, certa: 0 } } }
}

const livro = (id: string) => fala(id, 'de', 'ler', 'a tinta quase sumiu, mas o número 47 ainda está legível',
  v(REGISTRO.de, REGISTRO.pt, 'de.A1.relogio'),
  v('Reparaturbuch 1987. Nr. 47: Taschenuhr, Élise Martin. Seit Herbst wohnhaft in Saint-Claire (Frankreich). Abholung weiterhin offen.',
    'Livro de consertos de 1987. Nº 47: relógio de bolso, Élise Martin. Desde o outono residente em Saint-Claire (França). Retirada ainda pendente.', 'de.A1.relogio', 'de.A2.registro'),
  respostas('Para onde a página aponta?', ['Saint-Claire, na França', 'Freiburg, na Alemanha', 'A oficina de outro relojoeiro, em Saint-Claire'],
    ['É o lugar de residência: "Wohnort" / "wohnhaft".', 'O livro é de Freiburg; a cliente mora na França.', 'O registro fala da residência de Élise, não de outra oficina.']))

export const ESQUECIDO_LINES: readonly PilotLine[] = [
  fala('re-anuncio', 'de', 'ouvir', 'alto-falante do veículo, o ruído das portas diminui',
    v('Freiburg. Bitte hier aussteigen. Vergessen Sie Ihr Gepäck nicht.', 'Freiburg. Por favor, desçam aqui. Não esqueçam sua bagagem.', 'de.A1.trem'),
    v('Wir haben Freiburg erreicht. Bitte steigen Sie hier aus und achten Sie beim Verlassen des Zuges auf Ihr Gepäck.', 'Chegamos a Freiburg. Desçam aqui, por favor, e prestem atenção à bagagem ao sair do trem.', 'de.A2.fahrt'),
    respostas('O que o aviso pede?', ['Descer e não esquecer a bagagem', 'Ficar no trem com a bagagem', 'Deixar as malas no banco'],
      ['"aussteigen" = descer; "Gepäck" = bagagem.', 'O trem chegou: é para descer.', 'O aviso pede justamente que ninguém deixe a bagagem.'])),
  fala('re-canhoto', 'de', 'ler', 'um papel amarelo sob o assento; há uma dobra nova no papel antigo',
    v(CANHOTO.de, CANHOTO.pt, 'de.A1.relogio'),
    v('Abholschein Nr. 47, ausgestellt 1987 von der Uhrenwerkstatt Sommer. Taschenuhr zur Reparatur angenommen. Noch nicht abgeholt.',
      'Canhoto de retirada nº 47, emitido em 1987 pela oficina Sommer. Relógio de bolso recebido para conserto. Ainda não retirado.', 'de.A1.relogio', 'de.A2.registro'),
    respostas('Onde alguém talvez saiba de quem é esse papel?', ['Na oficina Sommer', 'No arquivo da prefeitura', 'Na estação de trem'],
      ['O nome escrito no canhoto é Uhrenwerkstatt Sommer.', 'Não é um documento municipal.', 'Foi encontrado no banco, mas é um papel da relojoaria.'])),
  fala('re-sommer', 'de', 'ouvir', 'tira a lupa da testa, então abre uma gaveta; a última frase sai mais baixa',
    v('Nummer 47! Meine Mutter kannte Élise. Hier ist ihre Uhr. Sie läuft. Aber niemand kam zurück. Bitte suchen Sie Élise. Das Buch ist bei Brandt.',
      'Número 47! Minha mãe conhecia Élise. Aqui está o relógio dela. Funciona. Mas ninguém voltou. Por favor, procure Élise. O livro está com Brandt.', 'de.A1.relogio'),
    v('Nummer 47 … meine Mutter Hanna hat diese Taschenuhr repariert. Élise musste damals nach Frankreich zurück. Die alte Adresse stimmt nicht mehr. Ich ziehe die Uhr jeden Morgen auf; hören Sie? Sie läuft noch. Finden Sie Élise für mich? Brandt hat das alte Reparaturbuch.',
      'Número 47… minha mãe Hanna consertou este relógio de bolso. Élise precisou voltar à França naquela época. O endereço antigo não vale mais. Dou corda no relógio toda manhã; ouça! Ainda funciona. Você procura Élise por mim? Brandt tem o antigo livro de consertos.', 'de.B1.erinnerung', 'de.A1.relogio'),
    respostas('O que ela lhe confia?', ['O relógio, para reencontrar Élise; Brandt tem o livro', 'O relógio, para vender no antiquário', 'O livro, para procurar uma relojoeira na França'],
      ['A peça está pronta, mas a dona nunca veio. O livro pode indicar seu paradeiro.', 'Ela pede para procurar Élise ("suchen"/"finden"), não para vender.', 'O livro está com Brandt, não na oficina.']), 'frau-sommer'),
  fala('re-gravura', 'fr', 'ler', 'sob a tampa: três palavras, gastas pelo polegar',
    v(INSCRICAO.fr, INSCRICAO.pt, 'fr.A1.montre'),
    v('Sous le couvercle, on lit ces trois mots : « Une minute encore ».', 'Sob a tampa, leem-se estas três palavras: “Mais um minuto”.', 'fr.A1.montre'),
    respostas('O que alguém quis guardar no metal?', ['Mais um minuto', 'A primeira hora', 'Um minuto atrás'],
      ['"encore" = mais, ainda. A dedicatória pede um pouco mais de tempo.', '"première heure" seria a primeira hora.', 'Para dizer um minuto atrás: "il y a une minute".'])),
  livro('re-livro'),
  fala('re-brandt', 'de', 'ouvir', 'com um lápis atrás da orelha, ajeita o papel antes de confessar',
    v('Ach, der Abholschein! Der ist mir an der Haltestelle aus der Mappe gefallen. Hier ist eine Kopie aus dem Buch: Élise Martin, Saint-Claire, Frankreich.',
      'Ah, o canhoto! Caiu da minha pasta na parada. Aqui está uma cópia do livro: Élise Martin, Saint-Claire, França.', 'de.A1.relogio'),
    v('Da ist ja der Abholschein! Den habe ich an der Haltestelle verloren, als ich die Bücher zur Ausstellung brachte. Die Tür zum Leseraum bleibt außerhalb der Marktzeiten zu. Ich habe aber eine Kopie für Sommer gemacht: Élise Martin ist nach Saint-Claire in Frankreich gezogen.',
      'Olha só o canhoto! Perdi na parada quando levava os livros para a exposição. A porta da sala de leitura fica fechada fora dos horários das feiras. Mas fiz uma cópia para Sommer: Élise Martin mudou-se para Saint-Claire, na França.', 'de.B1.erinnerung', 'de.A2.registro'),
    respostas('De que serve a cópia?', ['Ela indica onde procurar Élise, em Saint-Claire', 'É um novo canhoto para consertar o relógio', 'É um ingresso para a exposição na feira'],
      ['O nome e a cidade da cliente aparecem no registro.', 'A cópia é de uma página antiga; a peça já funciona.', 'Ela serve à busca, não é um ingresso.']), 'herr-brandt'),
  livro('re-copia'),
  fala('re-trem', 'de', 'ler', 'painel de partidas da linha fictícia, o letreiro muda',
    v('Saint-Claire · Gleis 2 · Nächster Zug\nFreiburg Nord · Gleis 1', 'Saint-Claire · plataforma 2 · próximo trem\nFreiburg Norte · plataforma 1', 'de.A1.trem'),
    v('Gleis 1: Zug Richtung Freiburg Nord.\nGleis 2: Nächster Zug nach Saint-Claire. Die Fahrkarte gilt auch für die Rückfahrt.',
      'Plataforma 1: trem rumo a Freiburg Norte.\nPlataforma 2: próximo trem a Saint-Claire. A passagem vale também para a volta.', 'de.A2.fahrt'),
    respostas('Onde embarcar com o relógio?', ['Plataforma 2, para Saint-Claire', 'Plataforma 1, para Saint-Claire', 'Plataforma 1, para Freiburg Norte'],
      ['"Gleis 2" está ao lado do destino Saint-Claire.', 'A plataforma 1 vai a outro destino.', 'A busca leva à França, não ao norte de Freiburg.'])),
  fala('re-nadia', 'fr', 'ouvir', 'bate de leve no vidro do relógio, como quem reconhece uma letra conhecida',
    v('« Une minute encore » ! Je connais cette phrase. Élise Martin, c’est la grand-mère de Lucie. Lucie est à la boulangerie.',
      '“Mais um minuto”! Conheço essa frase. Élise Martin é a avó de Lucie. Lucie está na padaria.', 'fr.A1.montre', 'fr.A0.lugares'),
    v('Oh, cette inscription ! Élise Martin me l’a déjà montrée. Elle m’a laissé une photo pour les archives. Elle ne voyage plus. Sa petite-fille Lucie tient la boulangerie sur la place. Demandez-lui la lettre qu’Élise a laissée pour la famille Sommer.',
      'Ah, essa inscrição! Élise Martin já me mostrou essa inscrição. Ela me deixou uma foto para o arquivo. Não viaja mais. A neta dela, Lucie, cuida da padaria na praça. Peça a carta que Élise deixou para a família Sommer.', 'fr.A1.familia', 'fr.B1.tempo'),
    respostas('Quem pode continuar a história?', ['Lucie, neta de Élise, na padaria', 'Nadia, filha de Élise, no arquivo', 'Élise, na estação'],
      ['"Grand-mère" é avó; "petite-fille" é neta. Lucie está na padaria.', 'Nadia conhece os documentos, não é a filha.', 'Élise não está esperando na estação.']), 'nadia'),
  fala('re-album', 'fr', 'ler', 'Inès deixou uma lupa e um álbum aberto perto da janela; o verso da foto tem letra miúda',
    v('Hanna et Élise, 1987. Nous avons raté le train … exprès !', 'Hanna e Élise, 1987. Perdemos o trem… de propósito!', 'fr.A1.lettre'),
    v(FOTO.fr, FOTO.pt, 'fr.A2.lettre'),
    respostas('Por que elas não pegaram aquele trem?', ['Escolheram ficar mais um pouco juntas', 'O trem foi cancelado', 'Não sabiam o horário de partida'],
      ['"exprès" = de propósito; "nous avons laissé partir le train" = deixamos o trem partir.', 'Nada indica cancelamento.', 'Foi uma decisão, não um erro de horário.'])),
  fala('re-lucie', 'fr', 'falar', 'pousa o pão, limpa as mãos no avental e segura o relógio com as duas mãos',
    v('C’est la montre de ma grand-mère ! Elle a laissé une lettre pour Mme Sommer. La voici.',
      'É o relógio da minha avó! Ela deixou uma carta para a senhora Sommer. Aqui está ela.', 'fr.A1.familia', 'fr.A1.montre'),
    v('Je reconnais la petite rayure à côté du bouton. Ma grand-mère m’en parlait quand on faisait le pain ensemble. Elle a laissé cette lettre pour la famille Sommer.',
      'Reconheço o risquinho ao lado do botão. Minha avó me falava dele quando fazíamos pão juntas. Ela deixou esta carta para a família Sommer.', 'fr.A1.montre', 'fr.A2.lettre'),
    respostas('Antes de abrir a carta, como pedir licença?',
      ['Merci. Je peux lire la lettre, s’il vous plaît ?', 'Merci. Je peux garder la montre, s’il vous plaît ?', 'Merci. Je peux ouvrir la boutique, s’il vous plaît ?'],
      ['Pede licença para ler ("lire la lettre").', 'Você pede para ficar com o relógio, não para ler a carta.', 'Você pede para abrir a loja ("la boutique"), não a carta.'],
      ['Obrigada(o). Posso ler a carta, por favor?', 'Obrigada(o). Posso ficar com o relógio, por favor?', 'Obrigada(o). Posso abrir a loja, por favor?']), 'lucie',
    respostas('Peça licença para ler a carta aqui, antes de entregá-la a Sommer.',
      ['Merci. Puis-je la lire ici avant de la remettre à Mme Sommer ?', 'Merci. Puis-je la garder au lieu de la remettre à Mme Sommer ?', 'Merci. Je vais la lire à tous les clients.'],
      ['Você pede permissão e mantém a promessa de entregar a carta.', 'Isso pede para ficar com a carta em vez de entregá-la.', 'Você pretende ler a carta pessoal a todos os fregueses, sem pedir licença.'],
      ['Obrigada(o). Posso lê-la aqui antes de entregá-la à senhora Sommer?', 'Obrigada(o). Posso ficar com ela em vez de entregá-la à senhora Sommer?', 'Obrigada(o). Vou lê-la para todos os fregueses.'])),
  fala('re-carta', 'fr', 'ler', 'o envelope diz « Für die Familie Sommer »; não é uma carta para exposição',
    v('Pour la famille Sommer. Hanna et moi : un café avant le train. Une minute encore ! Lucie peut garder ma montre ou la prêter à votre atelier. Pas de tiroir, s’il vous plaît. — Élise',
      'Para a família Sommer. Hanna e eu: um café antes do trem. Mais um minuto! Lucie pode ficar com meu relógio ou emprestá-lo à sua oficina. Nada de gaveta, por favor. — Élise', 'fr.A1.montre', 'fr.A1.lettre'),
    v(CARTA.fr, CARTA.pt, 'fr.A1.montre', 'fr.A2.lettre'),
    respostas('Que pedido há por trás da carta?', ['Que o relógio tenha vida novamente, com Lucie ou na oficina', 'Que o relógio seja vendido e o dinheiro enviado a Élise', 'Que Sommer guarde o relógio numa gaveta'],
      ['Élise dá duas possibilidades e pede que a peça não volte ao fundo da gaveta.', 'Ela fala em guardar ou emprestar ("prêter"), não vender.', 'Ela pede justamente que não volte à gaveta ("tiroir").'])),
  fala('re-retour', 'fr', 'ouvir', 'anúncio na plataforma; o sino do trem interrompe o murmúrio',
    v('Le train pour Freiburg est en gare. Gardez votre billet, s’il vous plaît.', 'O trem para Freiburg está na estação. Guarde sua passagem, por favor.', 'fr.A1.train'),
    v('Le train à destination de Freiburg est à quai. Nous vous rappelons que votre billet aller-retour est valable pour ce trajet.', 'O trem com destino a Freiburg está na plataforma. Lembramos que sua passagem de ida e volta vale para este percurso.', 'fr.A2.train'),
    respostas('Para onde vai este trem?', ['De volta a Freiburg', 'Para a padaria em Saint-Claire', 'Para outro destino na França'],
      ['"pour"/"à destination de Freiburg" indica Freiburg.', 'A padaria fica no bairro, não é o destino do trem.', 'O anúncio nomeia Freiburg.'])),
  fala('re-sommer-vitrine', 'de', 'ouvir', 'lê a carta até o fim, depois gira a tampa para a rua',
    v('Hanna und Élise … Danke. Die Uhr bleibt nicht in der Schublade. Sie kommt ins Schaufenster. Jeden Morgen ziehe ich sie auf.',
      'Hanna e Élise… obrigada. O relógio não fica na gaveta. Vai para a vitrine. Toda manhã dou corda nele.', 'de.A1.relogio'),
    v('Meine Mutter hat mir von diesem Kaffee erzählt. Jetzt verstehe ich die Worte auf dem Deckel. Lucie leiht uns die Uhr? Dann stelle ich sie ins Schaufenster, offen, damit jeder den Spruch lesen kann. Der Brief bleibt bei uns.',
      'Minha mãe me contou daquele café. Agora entendo as palavras na tampa. Lucie nos empresta o relógio? Então vou pô-lo na vitrine, aberto, para que todos possam ler a frase. A carta fica conosco.', 'de.B1.erinnerung', 'de.A1.relogio'),
    respostas('O que muda na oficina?', ['O relógio fica à vista na vitrine, funcionando', 'O relógio vai voltar à gaveta', 'A carta pessoal fica exposta para todos lerem'],
      ['"ins Schaufenster" = para a vitrine.', 'Ela acabou de resolver tirar a peça da gaveta.', 'A inscrição fica visível, não a correspondência.']), 'frau-sommer'),
  fala('re-sommer-familia', 'de', 'ouvir', 'vê a marca redonda na madeira da gaveta; fecha-a, sem pressa',
    v('Die Uhr ist bei Lucie? Gut. Jetzt ist sie zu Hause. Das Foto von Hanna kommt ins Schaufenster. Kommen Sie wieder!',
      'O relógio está com Lucie? Ótimo. Agora ele está em casa. A foto de Hanna vai para a vitrine. Volte sempre!', 'de.A1.relogio'),
    v('Die Uhr ist also wieder bei der Familie. Gut so. Ich habe den Platz in der Schublade all die Jahre freigehalten. Jetzt brauche ich ihn nicht mehr. Statt der Uhr stelle ich ein Bild meiner Mutter ins Fenster. Und für Sie gibt es hier immer einen Kaffee.',
      'Então o relógio voltou à família. Que bom. Deixei aquele lugar da gaveta livre todos esses anos. Agora não preciso mais dele. Em vez do relógio vou colocar uma foto da minha mãe na janela. E para você sempre vai ter um café aqui.', 'de.B1.erinnerung', 'de.A1.relogio'),
    respostas('O que Sommer fará no lugar de guardar o relógio?', ['Colocar uma foto de Hanna na vitrine', 'Pedir que Lucie devolva o relógio à oficina', 'Fechar a oficina para sempre'],
      ['"ein Bild meiner Mutter" = uma foto/imagem da minha mãe.', 'Ela fica contente com o retorno à família.', 'A oficina segue aberta; ela convida você a voltar.']), 'frau-sommer'),
  fala('re-postal', 'fr', 'ler', 'um postal de Saint-Claire, dobrado no livro de consertos; há farinha no canto',
    v('Le pain est chaud à six heures. Un café pour vous ! À bientôt ! — Lucie',
      'O pão está quente às seis. Um café para você! Até logo! — Lucie', 'fr.A1.lettre'),
    v(POSTAL.fr, POSTAL.pt, 'fr.A2.lettre'),
    respostas('Que convite chegou da França?', ['Voltar para pão e café', 'Comprar uma passagem para Élise', 'Devolver a carta'],
      ['O convite é para uma próxima visita, com pão e uma xícara.', 'Não tem pedido de passagem.', 'O postal é um novo recado, não pede a carta.'])),
]

export const esquecidoLineFor = (edgeId: string): PilotLine | undefined => ESQUECIDO_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))
