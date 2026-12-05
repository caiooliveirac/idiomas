// Arquiteto das falas (pedido do Caio em 2026-12-04: falas úteis, encadeadas e crescendo como num
// Duolingo/Busuu). Cada fala de NPC ensina unidades "eu consigo…" de uma língua: uma função comunicativa
// real (pedir, perguntar preço, propor troca, entender recado), com expressões-alvo e um ponto de gramática.
// As unidades formam uma espiral: cada uma tem pré-requisitos, aparece mais de uma vez, e a mesma situação
// sobe de faixa quando o jogador domina a anterior. Regras de escrita em docs/rpg-arquiteto-falas.md.
// O domínio sai do log W01 (eventos roleplay_turn do RPG com meta.unidades), por língua.
import type { LearningEvent } from '../events'

export type Band = 'A0' | 'A1' | 'A2' | 'B1'
export const BANDS: Band[] = ['A0', 'A1', 'A2', 'B1']

export interface Chunk { t: string; pt: string }

export interface Unit {
  id: string // <lingua>.<faixa>.<nome>
  lingua: 'de' | 'fr'
  faixa: Band
  consigo: string // "Eu consigo …", em português, como o Busuu mostra
  chunks: Chunk[] // expressões-alvo, na forma em que aparecem nas falas
  gramatica?: string // um ponto só, explicado em uma frase
  requer: string[] // unidades que precisam vir antes
}

// mesmo formato do Gloss do WordSheet, sem importar a view
export interface ChunkGloss { w: string; pt?: string; gloss?: string }

export const UNITS: Unit[] = [
  // alemão
  { id: 'de.A0.saudar', lingua: 'de', faixa: 'A0', consigo: 'cumprimentar, agradecer e pedir ajuda', chunks: [{ t: 'Hallo', pt: 'olá' }, { t: 'Guten Tag', pt: 'bom dia / boa tarde' }, { t: 'bitte', pt: 'por favor' }, { t: 'danke', pt: 'obrigado(a)' }, { t: 'Helfen Sie mir', pt: 'o(a) senhor(a) me ajuda' }, { t: 'Entschuldigung', pt: 'desculpe, com licença' }], requer: [] },
  { id: 'de.A0.preco', lingua: 'de', faixa: 'A0', consigo: 'entender um preço e pagar', chunks: [{ t: 'Euro', pt: 'euro' }, { t: 'hier', pt: 'aqui' }, { t: 'fünf', pt: 'cinco' }, { t: 'sechs', pt: 'seis' }, { t: 'acht', pt: 'oito' }, { t: 'Ich nehme', pt: 'eu levo' }], gramatica: 'Preço sem verbo também vale: "Sechs Euro." = custa seis euros.', requer: ['de.A0.saudar'] },
  { id: 'de.A1.falta', lingua: 'de', faixa: 'A1', consigo: 'dizer o que falta e o que procuro', chunks: [{ t: 'fehlt', pt: 'falta' }, { t: 'Ich suche', pt: 'eu procuro' }, { t: 'Stück', pt: 'pedaço' }, { t: 'Karte', pt: 'mapa' }], gramatica: '"Mir fehlt X": quem sente a falta vai no dativo (mir = a mim).', requer: ['de.A0.saudar'] },
  { id: 'de.A1.onde', lingua: 'de', faixa: 'A1', consigo: 'entender onde uma coisa está', chunks: [{ t: 'in der Kiste', pt: 'na caixa' }, { t: 'an der Tür', pt: 'junto à porta' }, { t: 'neben der Tür', pt: 'ao lado da porta' }, { t: 'liegt', pt: 'está (deitado/largado)' }], gramatica: 'Lugar parado pede dativo: in der Kiste, neben der Tür.', requer: ['de.A1.falta'] },
  { id: 'de.A1.instrucoes', lingua: 'de', faixa: 'A1', consigo: 'seguir instruções de trabalho', chunks: [{ t: 'Die Kisten', pt: 'as caixas' }, { t: 'hinten', pt: 'lá atrás' }, { t: 'vorsichtig', pt: 'com cuidado' }, { t: 'in die rote Tasche', pt: 'para dentro da bolsa vermelha' }, { t: 'erst', pt: 'primeiro, só então' }, { t: 'dann', pt: 'depois' }], gramatica: 'Movimento para dentro pede acusativo: in die Tasche (para a bolsa) × in der Tasche (na bolsa).', requer: ['de.A1.onde'] },
  { id: 'de.A2.propor', lingua: 'de', faixa: 'A2', consigo: 'propor uma troca com cortesia', chunks: [{ t: 'Würden Sie', pt: 'o(a) senhor(a) poderia / aceitaria' }, { t: 'tauschen', pt: 'trocar' }, { t: 'gegen', pt: 'em troca de' }], gramatica: '"Würden Sie …?" é o pedido educado; o verbo principal vai para o fim: … gegen Erdbeeren tauschen?', requer: ['de.A1.falta'] },
  { id: 'de.A2.recado', lingua: 'de', faixa: 'A2', consigo: 'entender um recado ou aviso curto', chunks: [{ t: 'Bin gleich zurück', pt: 'volto já' }, { t: 'Geschlossen', pt: 'fechado' }, { t: 'für Frau Yilmaz', pt: 'para a Frau Yilmaz' }], gramatica: 'Bilhete corta o sujeito: "Bin gleich zurück" = (Ich) bin gleich zurück.', requer: ['de.A1.onde'] },
  { id: 'de.A1.datas', lingua: 'de', faixa: 'A1', consigo: 'ler datas e dedicatórias', chunks: [{ t: 'Für', pt: 'para' }, { t: 'Von', pt: 'de (quem manda)' }, { t: 'im Mai', pt: 'em maio' }, { t: 'Dein', pt: 'seu (de quem assina)' }, { t: 'zum Abschied', pt: 'na despedida' }], gramatica: 'Mês com "im": im Mai, im Juni.', requer: ['de.A0.saudar'] },
  { id: 'de.B1.relato', lingua: 'de', faixa: 'B1', consigo: 'entender o que aconteceu (passado)', chunks: [{ t: 'hat sie gezeichnet', pt: 'desenhou (o mapa)' }, { t: 'ist … gefahren', pt: 'foi (de carro/transporte)' }, { t: 'hat … dagelassen', pt: 'deixou (aqui)' }, { t: 'ist … getreten', pt: 'pisou (em algo)' }, { t: 'habe ich … gefunden', pt: 'eu encontrei' }, { t: 'gezogen ist', pt: 'se mudou (depois de "als", o verbo vai para o fim)' }], gramatica: 'Perfekt: haben/sein + particípio no fim. Verbos de deslocamento usam sein: ist gefahren.', requer: ['de.A1.falta'] },
  { id: 'de.B1.negociar', lingua: 'de', faixa: 'B1', consigo: 'negociar e fechar um acordo', chunks: [{ t: 'sagen wir', pt: 'digamos' }, { t: 'einverstanden', pt: 'combinado, de acordo' }, { t: 'selten', pt: 'raro' }], requer: ['de.A0.preco', 'de.A2.propor'] },
  // alemão: vizinha e a cachorra Luna (vínculos, RPG-23)
  { id: 'de.A0.comandos', lingua: 'de', faixa: 'A0', consigo: 'dar ordens curtas a um cachorro (ou a alguém bem próximo)', chunks: [{ t: 'Sitz', pt: 'senta' }, { t: 'Platz', pt: 'deita' }, { t: 'komm', pt: 'vem' }, { t: 'bleib', pt: 'fica' }, { t: 'Fuß', pt: 'junto (ao lado do pé)' }, { t: 'brav', pt: 'muito bem, bonzinho' }], gramatica: 'Ordem para "du": o verbo sem a terminação, no começo: komm!, bleib! (de kommen, bleiben).', requer: ['de.A0.saudar'] },
  { id: 'de.A1.convite', lingua: 'de', faixa: 'A1', consigo: 'entender e responder a um convite', chunks: [{ t: 'Kommen Sie … mit', pt: 'vem junto?' }, { t: 'Gern', pt: 'com prazer' }, { t: 'leider nicht', pt: 'infelizmente não' }, { t: 'Hätten Sie Lust', pt: 'teria vontade de…?' }, { t: 'Lust haben', pt: 'ter vontade' }, { t: 'morgen', pt: 'amanhã' }], gramatica: 'Verbo separável: "mitkommen" se parte, e o "mit" vai para o fim: Kommen Sie morgen mit?', requer: ['de.A0.saudar'] },
  { id: 'de.A1.acidente', lingua: 'de', faixa: 'A1', consigo: 'dizer que alguém se machucou e pedir socorro', chunks: [{ t: 'verletzt', pt: 'machucado(a)' }, { t: 'Pfote', pt: 'pata' }, { t: 'sofort', pt: 'imediatamente' }, { t: 'Hilfe', pt: 'socorro, ajuda' }, { t: 'Tierärztin', pt: 'veterinária' }], requer: ['de.A0.saudar'] },
  { id: 'de.A1.cuidados', lingua: 'de', faixa: 'A1', consigo: 'entender cuidados simples (descanso, não molhar, voltar)', chunks: [{ t: 'Ruhe', pt: 'descanso, sossego' }, { t: 'nicht nass', pt: 'não molhar' }, { t: 'in drei Tagen', pt: 'daqui a três dias' }, { t: 'nur kurz', pt: 'só um pouquinho' }], gramatica: '"In drei Tagen" olha para a frente (daqui a três dias); "vor drei Tagen" olha para trás (há três dias).', requer: ['de.A1.acidente'] },
  { id: 'de.A1.pedir', lingua: 'de', faixa: 'A1', consigo: 'pedir uma coisa emprestada ou de presente, com educação', chunks: [{ t: 'Haben Sie vielleicht', pt: 'o(a) senhor(a) teria, por acaso' }, { t: 'eine alte Decke', pt: 'um cobertor velho' }, { t: 'übrig', pt: 'sobrando' }, { t: 'für Luna', pt: 'para a Luna' }], gramatica: 'Pergunta de sim/não começa pelo verbo: Haben Sie …? O "vielleicht" deixa o pedido mais suave.', requer: ['de.A0.saudar'] },
  { id: 'de.A1.placas', lingua: 'de', faixa: 'A1', consigo: 'entender placas com regras', chunks: [{ t: 'an die Leine', pt: 'na guia (coleira)' }, { t: 'verboten', pt: 'proibido' }, { t: 'erlaubt', pt: 'permitido' }, { t: 'zwischen', pt: 'entre' }], requer: ['de.A1.onde'] },
  { id: 'de.A1.historia', lingua: 'de', faixa: 'A1', consigo: 'entender quem é da família de alguém e de onde veio', chunks: [{ t: 'aus dem Tierheim', pt: 'do abrigo de animais' }, { t: 'hatte Angst', pt: 'tinha medo' }, { t: 'meine Familie', pt: 'minha família' }, { t: 'meine Tochter', pt: 'minha filha' }, { t: 'sein Sohn', pt: 'o filho dele' }, { t: 'Seitdem', pt: 'desde então' }], gramatica: '"hatte" é o passado simples de "haben": ich hatte, sie hatte (eu tinha, ela tinha).', requer: ['de.A0.saudar'] },
  { id: 'de.A2.conselhos', lingua: 'de', faixa: 'A2', consigo: 'entender orientações e conselhos', chunks: [{ t: 'sollte', pt: 'deveria' }, { t: 'darf … nicht', pt: 'não pode' }, { t: 'lieber', pt: 'melhor, de preferência' }, { t: 'zur Kontrolle', pt: 'para revisão' }], gramatica: 'Modal no 2º lugar, infinitivo no fim: Der Verband sollte trocken bleiben.', requer: ['de.A1.cuidados'] },
  // alemão: a feira das descobertas (relógio cuco)
  { id: 'de.A1.procedencia', lingua: 'de', faixa: 'A1', consigo: 'ler de onde vem um objeto: quem fez, onde, quando e de quê', chunks: [{ t: 'Uhrmacher', pt: 'relojoeiro' }, { t: 'gebaut', pt: 'construído, feito' }, { t: 'handgeschnitzt', pt: 'entalhado à mão' }, { t: 'aus Nussbaum', pt: 'de nogueira' }, { t: 'ist von', pt: 'é de (feito por)' }, { t: 'nachbestellen', pt: 'encomendar de novo' }], gramatica: '"von" diz quem fez (von Johann Wehrle); "für" diz para quem é (für den Kunden).', requer: ['de.A1.falta'] },
  // francês
  { id: 'fr.A0.saudar', lingua: 'fr', faixa: 'A0', consigo: 'cumprimentar e agradecer', chunks: [{ t: 'Bonjour', pt: 'bom dia' }, { t: 'merci', pt: 'obrigado(a)' }, { t: 'madame', pt: 'senhora' }], requer: [] },
  { id: 'fr.A0.origem', lingua: 'fr', faixa: 'A0', consigo: 'dizer de onde venho e por quê', chunks: [{ t: 'Je viens de', pt: 'eu venho de' }, { t: 'pour la carte', pt: 'por causa do mapa' }, { t: 'de la part de', pt: 'da parte de' }], requer: ['fr.A0.saudar'] },
  { id: 'fr.A0.lugares', lingua: 'fr', faixa: 'A0', consigo: 'reconhecer lugares da cidade', chunks: [{ t: 'boulangerie', pt: 'padaria' }, { t: 'place', pt: 'praça' }, { t: 'marché', pt: 'feira, mercado' }], requer: [] },
  { id: 'fr.A1.onde', lingua: 'fr', faixa: 'A1', consigo: 'entender onde alguém está', chunks: [{ t: 'est au marché', pt: 'está na feira' }, { t: 'Voilà', pt: 'aqui está' }], gramatica: 'à + le vira au: au marché (na feira).', requer: ['fr.A0.lugares'] },
  { id: 'fr.A1.receita', lingua: 'fr', faixa: 'A1', consigo: 'ler quantidades numa receita', chunks: [{ t: 'farine', pt: 'farinha' }, { t: 'œufs', pt: 'ovos' }, { t: 'lait', pt: 'leite' }, { t: '500 g', pt: '500 gramas' }], requer: [] },
  { id: 'fr.A2.servir', lingua: 'fr', faixa: 'A2', consigo: 'responder ao "o que vai ser?" de uma loja', chunks: [{ t: 'Qu’est-ce que je vous sers', pt: 'o que vai ser? (o que lhe sirvo?)' }, { t: 'Je voudrais', pt: 'eu queria' }], requer: ['fr.A0.saudar'] },
  { id: 'fr.A2.bilhete', lingua: 'fr', faixa: 'A2', consigo: 'entender um bilhete pessoal', chunks: [{ t: 't’attend', pt: 'te espera' }, { t: 'Envoie-moi', pt: 'me manda' }, { t: 'si possible', pt: 'se possível' }, { t: 'Bises', pt: 'beijos' }], gramatica: 'Imperativo com pronome: envoie-moi (manda-me), o pronome vem depois com hífen.', requer: ['fr.A0.lugares'] },
  { id: 'fr.B1.tempo', lingua: 'fr', faixa: 'B1', consigo: 'entender horários e o que alguém deixou combinado', chunks: [{ t: 'jusqu’à midi', pt: 'até o meio-dia' }, { t: 'elle m’a laissé', pt: 'ela me deixou' }, { t: 'pour vous', pt: 'para você' }], gramatica: 'Passé composé: avoir + particípio (a laissé); o pronome vem antes: m’a laissé.', requer: ['fr.A1.onde'] },
  { id: 'fr.B1.processo', lingua: 'fr', faixa: 'B1', consigo: 'seguir os passos de um processo', chunks: [{ t: 'Laisser lever', pt: 'deixar crescer' }, { t: 'deux heures', pt: 'duas horas' }, { t: 'près du four', pt: 'perto do forno' }, { t: 'tiède', pt: 'morno' }], gramatica: 'Receita usa infinitivo como ordem: "Laisser lever" = deixe crescer.', requer: ['fr.A1.receita'] },
  // alemão: profissão de astrônomo (packs/astronomo.ts)
  { id: 'de.A1.ceu', lingua: 'de', faixa: 'A1', consigo: 'falar do céu à noite: Lua, estrelas, planetas e telescópio', chunks: [{ t: 'der Mond', pt: 'a Lua' }, { t: 'Stern', pt: 'estrela' }, { t: 'Sternkarte', pt: 'carta celeste' }, { t: 'Fernrohr', pt: 'telescópio, luneta' }, { t: 'Sucher', pt: 'buscador (lunetinha do telescópio)' }, { t: 'Heute Nacht', pt: 'hoje à noite' }, { t: 'Monde', pt: 'luas' }, { t: 'Sterne', pt: 'estrelas' }, { t: 'Himmel', pt: 'céu' }, { t: 'Fernglas', pt: 'binóculo' }, { t: 'Ringe', pt: 'anéis' }, { t: 'aus Eis', pt: 'de gelo' }, { t: 'Saturn', pt: 'Saturno' }], gramatica: 'Os gêneros não seguem o português: der Mond (a Lua é masculina), die Sonne (o Sol é feminino).', requer: ['de.A0.saudar'] },
  { id: 'de.A1.emprestar', lingua: 'de', faixa: 'A1', consigo: 'pedir algo emprestado e dizer quando devolvo', chunks: [{ t: 'ausleihen', pt: 'pegar emprestado' }, { t: 'Kann ich', pt: 'posso' }, { t: 'Könnte ich', pt: 'eu poderia' }, { t: 'zurück', pt: 'de volta' }, { t: 'morgen früh', pt: 'amanhã cedo' }], gramatica: 'Verbo separável: "Ich bringe sie morgen zurück" (zurückbringen), e no fim junto com o modal: "Kann ich sie ausleihen?"', requer: ['de.A1.pedir'] },
  { id: 'de.A2.explicar', lingua: 'de', faixa: 'A2', consigo: 'explicar uma coisa simples a uma criança, com o porquê', chunks: [{ t: 'Das ist', pt: 'isso é' }, { t: 'Schau mal', pt: 'olha só' }, { t: 'weil', pt: 'porque' }, { t: 'so breit wie', pt: 'tão largo quanto' }, { t: 'weit weg', pt: 'longe' }, { t: 'Krater', pt: 'cratera' }], gramatica: 'Depois de "weil" o verbo vai para o fim: …, weil er weit weg ist.', requer: ['de.A1.ceu'] },
  // alemão: mistério "O pão que encolheu" (frente de mistérios e histórias, packs/misterio-pao.ts)
  { id: 'de.A1.peso', lingua: 'de', faixa: 'A1', consigo: 'entender peso e medida (e dizer que algo está leve ou pequeno demais)', chunks: [{ t: 'Gramm', pt: 'gramas' }, { t: 'wiegt', pt: 'pesa' }, { t: 'Waage', pt: 'balança' }, { t: 'zu leicht', pt: 'leve demais' }, { t: 'zu klein', pt: 'pequeno demais' }], gramatica: '"zu" antes do adjetivo quer dizer "demais": zu leicht, zu klein.', requer: ['de.A0.preco'] },
  { id: 'de.A1.lojas', lingua: 'de', faixa: 'A1', consigo: 'ler placa de loja e banca: o que é, onde fica, desde quando', chunks: [{ t: 'Bäckerei', pt: 'padaria' }, { t: 'Stand', pt: 'banca' }, { t: 'seit', pt: 'desde, há (e continua)' }, { t: 'Nordseite', pt: 'lado norte' }], gramatica: '"seit" é para o que começou e continua: seit 1911, seit zehn Jahren.', requer: ['de.A1.onde'] },
  { id: 'de.A1.antigamente', lingua: 'de', faixa: 'A1', consigo: 'entender como era antigamente', chunks: [{ t: 'früher', pt: 'antigamente' }, { t: 'damals', pt: 'naquela época' }, { t: 'im Mittelalter', pt: 'na Idade Média' }, { t: 'mussten', pt: 'tinham que' }], gramatica: '"mussten" é o passado de "müssen": die Bäcker mussten … = os padeiros tinham que…', requer: ['de.A1.historia'] },
  { id: 'de.A2.argumentar', lingua: 'de', faixa: 'A2', consigo: 'discordar com educação e dar o motivo', chunks: [{ t: 'Das stimmt nicht', pt: 'isso não está certo' }, { t: 'weil', pt: 'porque' }, { t: 'Ich glaube, dass', pt: 'eu acho que' }], gramatica: '"weil" e "dass" mandam o verbo para o fim: …, weil die Tüte alt ist.', requer: ['de.A1.falta'] },
  // alemão: cidade viva (a gata da Frau Sommer, rotinas da cidade)
  { id: 'de.A1.aparencia', lingua: 'de', faixa: 'A1', consigo: 'reconhecer um animal ou alguém pela descrição', chunks: [{ t: 'Katze', pt: 'gata, gato' }, { t: 'grau', pt: 'cinza' }, { t: 'getigert', pt: 'rajado(a)' }, { t: 'weiß', pt: 'branco(a)' }, { t: 'Ohr', pt: 'orelha' }, { t: 'scheu', pt: 'arisco(a), tímido(a)' }], gramatica: 'O adjetivo antes do nome ganha terminação: ein weißes Ohr, die graue Katze; depois do verbo, não: sie ist grau.', requer: ['de.A0.saudar'] },
  { id: 'de.A1.quando', lingua: 'de', faixa: 'A1', consigo: 'entender quando algo acontece no dia', chunks: [{ t: 'jeden Morgen', pt: 'toda manhã' }, { t: 'jeden Abend', pt: 'toda noite' }, { t: 'morgens', pt: 'de manhã (sempre)' }, { t: 'abends', pt: 'à noite (sempre)' }, { t: 'heute früh', pt: 'hoje cedo' }, { t: 'immer', pt: 'sempre' }], gramatica: 'Com -s no fim, o momento vira hábito: morgens = toda manhã; am Morgen = numa manhã.', requer: ['de.A0.saudar'] },
  // alemão: a família do andar de cima, Mia e Jonas (vínculos, frente "vínculos, família e vizinhos")
  { id: 'de.A0.cores', lingua: 'de', faixa: 'A0', consigo: 'dizer e entender cores', chunks: [{ t: 'rot', pt: 'vermelho' }, { t: 'blau', pt: 'azul' }, { t: 'gelb', pt: 'amarelo' }, { t: 'grün', pt: 'verde' }, { t: 'Ich sehe was', pt: 'eu vejo uma coisa (brincadeira de adivinhar)' }], gramatica: 'Antes do substantivo a cor ganha terminação: der blaue Ball, die rote Tür.', requer: ['de.A0.saudar'] },
  { id: 'de.A0.direcoes', lingua: 'de', faixa: 'A0', consigo: 'seguir direções simples', chunks: [{ t: 'links', pt: 'à esquerda' }, { t: 'rechts', pt: 'à direita' }, { t: 'geradeaus', pt: 'reto, em frente' }, { t: 'da vorne', pt: 'lá na frente' }, { t: 'schnell', pt: 'rápido' }, { t: 'bei der roten Tür', pt: 'na porta vermelha' }], requer: ['de.A0.saudar'] },
  { id: 'de.A0.du', lingua: 'de', faixa: 'A0', consigo: 'falar com criança e amigo (du)', chunks: [{ t: 'du', pt: 'você (íntimo)' }, { t: 'Kannst du', pt: 'você pode / consegue?' }, { t: 'dir', pt: 'a você, para você' }, { t: 'Schau mal', pt: 'olha só' }, { t: 'Lass uns', pt: 'vamos (fazer algo)' }, { t: 'dein', pt: 'seu, teu' }], gramatica: 'Criança, família e amigo: "du". Adulto que você não conhece: "Sie". A criança fala "du" com você; o pai dela, "Sie".', requer: ['de.A0.saudar'] },
  { id: 'de.A0.apresentar', lingua: 'de', faixa: 'A0', consigo: 'dizer quem sou e onde moro', chunks: [{ t: 'Ich bin', pt: 'eu sou' }, { t: 'wir wohnen', pt: 'a gente mora' }, { t: 'oben', pt: 'em cima' }, { t: 'über Ihnen', pt: 'acima do(a) senhor(a)' }, { t: 'nebenan', pt: 'ao lado' }, { t: 'im dritten Stock', pt: 'no terceiro andar' }], requer: ['de.A0.saudar'] },
  { id: 'de.A1.porque', lingua: 'de', faixa: 'A1', consigo: 'perguntar e explicar o porquê', chunks: [{ t: 'Warum', pt: 'por quê' }, { t: 'weil', pt: 'porque' }, { t: 'früher', pt: 'antigamente' }, { t: 'Feuer', pt: 'fogo' }], gramatica: 'Depois de "weil" o verbo conjugado vai para o fim: …, weil man Feuer gelöscht hat.', requer: ['de.A0.du'] },
  { id: 'de.A1.favor', lingua: 'de', faixa: 'A1', consigo: 'pedir e entender um favor', chunks: [{ t: 'Bringen Sie', pt: 'o(a) senhor(a) leva / traz' }, { t: 'könnten Sie', pt: 'o(a) senhor(a) poderia' }, { t: 'einen Gefallen', pt: 'um favor' }, { t: 'um zehn', pt: 'às dez' }, { t: 'gegen zehn', pt: 'lá pelas dez' }], gramatica: '"um zehn" é hora exata; "gegen zehn" é por volta das dez.', requer: ['de.A0.saudar'] },
  { id: 'de.A1.desculpa', lingua: 'de', faixa: 'A1', consigo: 'pedir desculpa e consertar um mal-entendido', chunks: [{ t: 'Tut mir leid', pt: 'sinto muito' }, { t: 'nächstes Mal', pt: 'da próxima vez' }, { t: 'meine Schuld', pt: 'culpa minha' }, { t: 'Nein gesagt', pt: 'disse não' }], requer: ['de.A0.saudar'] },
  { id: 'de.A2.planejar', lingua: 'de', faixa: 'A2', consigo: 'combinar um plano (dia, hora, tempo)', chunks: [{ t: 'Wollen wir', pt: 'vamos…? (proposta)' }, { t: 'abends', pt: 'à noite' }, { t: 'am Freitag', pt: 'na sexta' }, { t: 'Der Wetterbericht', pt: 'a previsão do tempo' }], gramatica: '"Wollen wir …?" propõe algo junto; o infinitivo vai para o fim, ou some quando o lugar basta: Wollen wir auf den Schlossberg?', requer: ['de.A1.convite'] },
  { id: 'de.A2.comparar', lingua: 'de', faixa: 'A2', consigo: 'comparar tamanhos', chunks: [{ t: 'größer', pt: 'maior' }, { t: 'kleiner', pt: 'menor' }, { t: 'so breit wie', pt: 'tão largo quanto' }, { t: 'zwanzigmal', pt: 'vinte vezes' }], gramatica: 'Comparativo com -er (größer als); igualdade com "so … wie".', requer: ['de.A0.saudar'] },
  // alemão: casa e moradia (procurar apartamento em Freiburg, patrimônio)
  { id: 'de.A1.moradia', lingua: 'de', faixa: 'A1', consigo: 'entender o básico de um apartamento: cômodos, aluguel e quando vaga', chunks: [{ t: 'Wohnung', pt: 'apartamento' }, { t: 'Zimmer', pt: 'cômodo, quarto' }, { t: 'Küche', pt: 'cozinha' }, { t: 'Miete', pt: 'aluguel' }, { t: 'warm', pt: 'com aquecimento e despesas incluídas' }, { t: 'pro Monat', pt: 'por mês' }, { t: 'einziehen', pt: 'mudar-se para' }], gramatica: '"2-Zimmer-Wohnung" conta os cômodos sem cozinha e banheiro: sala e quarto.', requer: ['de.A1.falta'] },
  { id: 'de.A2.anuncio', lingua: 'de', faixa: 'A2', consigo: 'decifrar anúncio e papelada de aluguel (e desconfiar de golpe)', chunks: [{ t: 'Kaution', pt: 'caução' }, { t: 'Nebenkosten', pt: 'despesas (condomínio, água, aquecimento)' }, { t: 'Altbau', pt: 'prédio antigo' }, { t: 'Aufzug', pt: 'elevador' }, { t: 'Besichtigung', pt: 'visita ao imóvel' }, { t: 'Vorkasse', pt: 'pagamento adiantado' }, { t: 'Unterlagen', pt: 'documentos' }, { t: 'Fahrradkeller', pt: 'bicicletário no porão' }], gramatica: 'Anúncio abrevia: Zi. = Zimmer, KM = aluguel frio (Kaltmiete), NK = despesas, OG = andar, EBK = cozinha montada.', requer: ['de.A1.moradia'] },
  { id: 'de.A2.besichtigung', lingua: 'de', faixa: 'A2', consigo: 'perguntar com educação numa visita ou a um vizinho', chunks: [{ t: 'Darf ich fragen', pt: 'posso perguntar' }, { t: 'wie hoch', pt: 'quanto (valor)' }, { t: 'Wissen Sie vielleicht', pt: 'o(a) senhor(a) por acaso sabe' }, { t: 'frei wird', pt: 'vai vagar' }], gramatica: 'Pergunta indireta joga o verbo para o fim: Darf ich fragen, wie hoch die Nebenkosten sind?', requer: ['de.A1.moradia'] },
  // alemão: Fasnet nas Beizen (frente cidade viva, packs/festival-fasnet.ts)
  { id: 'de.A1.fasnet', lingua: 'de', faixa: 'A1', consigo: 'entrar na brincadeira da Fasnet e reconhecer quem fala pelo que conta', chunks: [{ t: 'Narri', pt: 'grito da Fasnet (o Narr chama)' }, { t: 'Narro', pt: 'resposta ao "Narri"' }, { t: 'Larve', pt: 'máscara de madeira da Fasnet' }, { t: 'Wecker', pt: 'despertador' }, { t: 'zu', pt: 'fechado(a)' }, { t: 'bellt', pt: 'late' }], gramatica: '"Narri – Narro" é o grito da Fasnet alemânica; "Helau" e "Alaaf" são de outros carnavais (Mainz, Colônia).', requer: ['de.A0.saudar'] },
  // alemão: sublocar o quarto da WG (frente casa e patrimônio, packs/casa-untermiete.ts)
  { id: 'de.B1.sublocar', lingua: 'de', faixa: 'B1', consigo: 'sublocar: escrever o anúncio, avaliar candidatos e não cair em golpe', chunks: [{ t: 'Zwischenmiete', pt: 'sublocação temporária' }, { t: 'befristet', pt: 'com prazo' }, { t: 'inkl.', pt: 'incluído (inklusive)' }, { t: 'zzgl.', pt: 'mais, à parte (zuzüglich)' }, { t: 'Bürgschaft', pt: 'fiança' }, { t: 'statt', pt: 'em vez de' }, { t: 'Differenz', pt: 'diferença' }, { t: 'bar', pt: 'em dinheiro vivo' }], gramatica: '"statt" pede genitivo na escrita formal, mas com números fica sem artigo: 400 € statt 350 €.', requer: ['de.A2.anuncio'] },
  // família do jogador: cartas da bisavó (Freiburg e Estrasburgo)
  { id: 'de.A1.mudanca', lingua: 'de', faixa: 'A1', consigo: 'entender quem se mudou, casou ou morava onde, numa carta ou registro antigo', chunks: [{ t: 'ist … gezogen', pt: 'mudou-se' }, { t: 'geheiratet', pt: 'casou' }, { t: 'damals', pt: 'naquela época' }, { t: 'verzogen nach', pt: 'mudou-se para (em registros)' }, { t: 'verheiratet mit', pt: 'casado(a) com' }, { t: 'wohnen jetzt', pt: 'moram agora' }], gramatica: 'Perfekt de mudança vem com "sein": sie ist nach Straßburg gezogen. Casar vem com "haben": sie hat geheiratet.', requer: ['de.A0.saudar'] },
  { id: 'fr.A1.familia', lingua: 'fr', faixa: 'A1', consigo: 'falar da família e de quem procuro', chunks: [{ t: 'ma grand-mère', pt: 'minha avó' }, { t: 'petite-fille', pt: 'neta' }, { t: 'les lettres', pt: 'as cartas' }, { t: 'la famille de', pt: 'a família de' }, { t: 'je cherche', pt: 'eu procuro' }, { t: 'ensemble', pt: 'juntos, juntas' }, { t: 'ma mère', pt: 'minha mãe' }], gramatica: 'Possessivo concorda com a coisa possuída: ma mère, mon père, mes lettres.', requer: ['fr.A0.saudar'] },
  { id: 'fr.A1.descricao', lingua: 'fr', faixa: 'A1', consigo: 'achar alguém pela roupa e pelo lugar', chunks: [{ t: 'foulard rouge', pt: 'lenço vermelho' }, { t: 'à côté de', pt: 'ao lado de' }, { t: 'fontaine', pt: 'fonte' }, { t: 'je porte', pt: 'estou usando (roupa)' }, { t: 'devant', pt: 'em frente a' }], gramatica: 'Adjetivo de cor vem depois do nome: un foulard rouge.', requer: ['fr.A0.lugares'] },
  // alemão: o jardim arrendado (frente casa e patrimônio, packs/casa-kleingarten.ts e imoveis.ts)
  { id: 'de.A1.garten', lingua: 'de', faixa: 'A1', consigo: 'falar do jardim: o que tem, o que fica, o que plantar', chunks: [{ t: 'Garten', pt: 'jardim' }, { t: 'Laube', pt: 'casinha de jardim' }, { t: 'Werkzeug', pt: 'ferramentas' }, { t: 'Gemüse', pt: 'verdura, legumes' }, { t: 'bleibt', pt: 'fica' }, { t: 'Gießkanne', pt: 'regador' }, { t: 'morsch', pt: 'podre (madeira)' }], gramatica: '"bleiben" (ficar) não é "sein": "Das Werkzeug bleibt hier" = as ferramentas continuam aqui.', requer: ['de.A1.moradia'] },
  { id: 'de.B1.kleingarten', lingua: 'de', faixa: 'B1', consigo: 'assumir um Kleingarten: regulamento, repasse e acordo com o antigo arrendatário', chunks: [{ t: 'Ablöse', pt: 'repasse pago ao antigo arrendatário' }, { t: 'Gartenordnung', pt: 'regulamento do jardim' }, { t: 'Drittel', pt: 'terço' }, { t: 'übernachten', pt: 'pernoitar' }, { t: 'Gemeinschaftsarbeit', pt: 'trabalho comunitário' }, { t: 'statt', pt: 'em vez de' }, { t: 'übernehmen', pt: 'assumir' }], gramatica: '"Statt der Ablöse": "statt" pede genitivo (der Ablöse = do repasse).', requer: ['de.A1.garten'] },
  // alemão: profissão de padeiro (packs/padaria.ts)
  { id: 'de.A1.receita', lingua: 'de', faixa: 'A1', consigo: 'seguir uma receita: quantidades, ingredientes e passos', chunks: [{ t: 'Mehl', pt: 'farinha' }, { t: 'Salz', pt: 'sal' }, { t: 'Hefe', pt: 'fermento' }, { t: 'kneten', pt: 'sovar' }, { t: 'Lauge', pt: 'solução de soda (da Brezel)' }, { t: 'ruhen lassen', pt: 'deixar descansar' }], gramatica: 'Receita usa infinitivo no lugar de ordem: "Hefe im Wasser auflösen" = dissolver o fermento na água.', requer: ['de.A1.instrucoes'] },
  { id: 'de.A1.telefone', lingua: 'de', faixa: 'A1', consigo: 'anotar uma encomenda por telefone: quantos, o quê, quando', chunks: [{ t: 'Hier ist', pt: 'aqui é (ao telefone)' }, { t: 'Ich möchte', pt: 'eu queria' }, { t: 'bestellen', pt: 'encomendar' }, { t: 'bräuchten', pt: 'precisaríamos' }, { t: 'abholen', pt: 'buscar' }, { t: 'Für Freitag', pt: 'para sexta' }], gramatica: 'Ao telefone a pessoa se apresenta com "Hier ist …" ou só pelo sobrenome: "Ziegler vom Kinderhaus".', requer: ['de.A0.saudar'] },
  // alemão: profissão de pesquisadora solar (packs/solar.ts)
  { id: 'de.A1.energia', lingua: 'de', faixa: 'A1', consigo: 'falar de eletricidade e de medições simples', chunks: [{ t: 'Strom', pt: 'eletricidade, corrente' }, { t: 'Watt', pt: 'watt' }, { t: 'Modul', pt: 'módulo, painel' }, { t: 'weniger', pt: 'menos' }, { t: 'Einstrahlung', pt: 'irradiação (do sol)' }, { t: 'Messgerät', pt: 'medidor' }], gramatica: '"weniger als" compara quantidades: B7 macht weniger Strom als B6.', requer: ['de.A0.saudar'] },
  { id: 'de.A2.causa', lingua: 'de', faixa: 'A2', consigo: 'dizer a causa de um problema', chunks: [{ t: 'wegen', pt: 'por causa de' }, { t: 'seitdem', pt: 'desde então' }, { t: 'Sturm', pt: 'tempestade' }, { t: 'sonst', pt: 'senão' }, { t: 'Lohnt sich', pt: 'vale a pena' }], gramatica: '"wegen" pede o substantivo logo depois (wegen Laub und Staub); "weil" pede uma frase com o verbo no fim.', requer: ['de.A1.porque'] },
  // alemão: profissão de guia da cidade (packs/guia.ts)
  { id: 'de.A1.guia', lingua: 'de', faixa: 'A1', consigo: 'conduzir um grupo e responder perguntas de turista', chunks: [{ t: 'Führung', pt: 'visita guiada' }, { t: 'führen', pt: 'conduzir, guiar' }, { t: 'Stimme', pt: 'voz' }, { t: 'Gruppe', pt: 'grupo' }, { t: 'hoch', pt: 'alto' }, { t: 'Meter', pt: 'metros' }, { t: 'Legende', pt: 'lenda' }], gramatica: 'Altura com "hoch": "Der Turm ist 116 Meter hoch" (o número vem antes do adjetivo).', requer: ['de.A0.saudar'] },
  // alemão: episódio histórico "O primeiro trem (1845)" (frente de mistérios e histórias, packs/historia-trem.ts)
  { id: 'de.A1.horas', lingua: 'de', faixa: 'A1', consigo: 'ler e entender datas e horas exatas', chunks: [{ t: 'Uhr', pt: 'hora (e relógio)' }, { t: 'um zwölf Uhr', pt: 'ao meio-dia em ponto' }, { t: 'vierzig', pt: 'quarenta' }, { t: 'Juli', pt: 'julho' }, { t: 'Mittwoch', pt: 'quarta-feira' }], gramatica: '"um" antes da hora diz quando: um zwölf Uhr = ao meio-dia; "12.40 Uhr" se lê "zwölf Uhr vierzig".', requer: ['de.A0.preco'] },
  // alemão: Wichteln no Advento (frente cidade viva, packs/festival-wichteln.ts)
  { id: 'de.A1.presente', lingua: 'de', faixa: 'A1', consigo: 'combinar um amigo secreto e escrever o cartão do presente', chunks: [{ t: 'Wichtel', pt: 'amigo secreto (o duende que dá o presente)' }, { t: 'höchstens', pt: 'no máximo' }, { t: 'geheim', pt: 'secreto, em segredo' }, { t: 'Model', pt: 'forma de madeira para Springerle' }, { t: 'Lieber', pt: 'Querido (no começo de carta, para homem)' }, { t: 'Frohe Weihnachten', pt: 'Feliz Natal' }], gramatica: 'No cartão: "Lieber Herr…" para homem, "Liebe Frau…" para mulher; o -r concorda com o gênero.', requer: ['de.A0.saudar'] },
  // alemão: Nikolaus, a bota da Mia (frente cidade viva, packs/festival-nikolaus.ts)
  { id: 'de.A1.nikolaus', lingua: 'de', faixa: 'A1', consigo: 'entender e participar do costume do Nikolaus (bota, desejo, verso)', chunks: [{ t: 'Nikolaus', pt: 'São Nicolau, que vem no dia 6/12' }, { t: 'Stiefel', pt: 'bota' }, { t: 'vor der Tür', pt: 'na frente da porta' }, { t: 'Ich wünsche mir', pt: 'eu desejo, eu queria ganhar' }, { t: 'Mandarinen', pt: 'tangerinas' }, { t: 'Nüsse', pt: 'nozes' }, { t: 'bring', pt: 'traga (pedido a quem se trata por du)' }], gramatica: 'Ao Nikolaus a criança diz "du": "Lieber Nikolaus, bring …" (imperativo de du: bringen → bring!).', requer: ['de.A0.saudar'] },
  // amizade: o Nico e o Kaffeerad (frente vínculos, packs/vizinhos-nico.ts)
  { id: 'de.A1.fahrrad', lingua: 'de', faixa: 'A1', consigo: 'resolver um pneu furado: pedir o que falta e seguir o conserto', chunks: [{ t: 'Platten', pt: 'pneu furado' }, { t: 'Reifen', pt: 'pneu' }, { t: 'Schlauch', pt: 'câmara de ar' }, { t: 'Flickzeug', pt: 'kit de remendo' }, { t: 'Luftpumpe', pt: 'bomba de ar' }, { t: 'Loch', pt: 'furo' }], gramatica: '"einen Platten haben" = estar com pneu furado (acusativo: einen).', requer: ['de.A0.saudar'] },
  { id: 'de.A2.idee', lingua: 'de', faixa: 'A2', consigo: 'ouvir uma proposta, opinar, aceitar ou recusar sem magoar', chunks: [{ t: 'Was hältst du davon', pt: 'o que você acha disso' }, { t: 'Ich bin dabei', pt: 'tô dentro' }, { t: 'Ich finde … gut, aber', pt: 'acho … bom, mas' }, { t: 'Genehmigung', pt: 'licença, autorização' }, { t: 'Lass mich … überlegen', pt: 'deixa eu pensar' }, { t: 'Bedenken', pt: 'preocupações, ressalvas' }], gramatica: '"Was hältst du davon?" pede opinião; responda com "Ich finde …" e, para discordar, "…, aber …".', requer: ['de.A1.convite'] },
]

export const unitById = (id: string) => UNITS.find(u => u.id === id)
const CEFR_IX: Record<string, number> = { A0: 0, A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 }
export const bandIx = (b: string | undefined) => CEFR_IX[(b || 'A0').slice(0, 2).toUpperCase()] ?? 0

const norm = (s: string) => s.toLowerCase().normalize('NFC').replace(/[’']/g, '’')

// O chunk está no texto? (sem diferenciar maiúsculas; "…" no chunk aceita qualquer trecho no meio)
export function hasChunk(text: string, chunk: string): boolean {
  const t = norm(text)
  const parts = norm(chunk).split('…').map(p => p.trim()).filter(Boolean)
  let at = 0
  for (const p of parts) {
    const i = t.indexOf(p, at)
    if (i < 0) return false
    at = i + p.length
  }
  return true
}

// Glosas prontas para o TapText: palavra que faz parte de uma expressão-alvo mostra a expressão inteira.
export function glossForLine(lingua: string, text: string, units: string[] = UNITS.filter(u => u.lingua === lingua).map(u => u.id)): (w: string) => ChunkGloss | undefined {
  const chunks = units.map(unitById).filter((u): u is Unit => !!u && u.lingua === lingua).flatMap(u => u.chunks.map(c => ({ c, u }))).filter(x => hasChunk(text, x.c.t))
  return (w: string) => {
    const k = norm(w)
    const hit = chunks.find(x => norm(x.c.t).split(/[\s…]+/).some(p => p.replace(/[.,!?;:]/g, '') === k))
    return hit ? { w, pt: hit.c.pt, gloss: `${hit.c.t} = ${hit.c.pt}${hit.u.gramatica ? `. ${hit.u.gramatica}` : ''}` } : undefined
  }
}

// ---------- domínio por unidade, a partir do log ----------

export type UnitState = 'nova' | 'apresentada' | 'praticada' | 'dominada'
export const STATE_NAME: Record<UnitState, string> = { nova: 'nova', apresentada: 'vista com ajuda', praticada: 'usada sem ajuda', dominada: 'dominada' }

// apresentada: só com ajuda; praticada: resolvida sem ajuda; dominada: sem ajuda em dois dias diferentes
// (recuperação espaçada, não repetição no mesmo minuto).
export function unitStates(events: readonly LearningEvent[]): Map<string, UnitState> {
  const seen = new Map<string, { help: boolean; days: Set<string> }>()
  for (const e of events) {
    if (e.kind !== 'roleplay_turn' || e.src !== 'rpg' || typeof e.meta?.unidades !== 'string') continue
    for (const id of e.meta.unidades.split(',').filter(Boolean)) {
      const s = seen.get(id) || { help: false, days: new Set<string>() }
      if (e.meta.tipo === 'independente') s.days.add(new Date(e.t).toISOString().slice(0, 10))
      else s.help = true
      seen.set(id, s)
    }
  }
  const out = new Map<string, UnitState>()
  for (const [id, s] of seen) out.set(id, s.days.size >= 2 ? 'dominada' : s.days.size === 1 ? 'praticada' : 'apresentada')
  return out
}

// Unidades prontas para entrar (i+1): pré-requisitos ao menos praticados, ela mesma ainda não dominada.
export function nextUnits(lingua: string, states: Map<string, UnitState>): Unit[] {
  const ok = (id: string) => ['praticada', 'dominada'].includes(states.get(id) || 'nova')
  return UNITS.filter(u => u.lingua === lingua && states.get(u.id) !== 'dominada' && u.requer.every(ok))
}
