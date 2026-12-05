// Ficção: em vez de dinheiro, a pequena feira de gravuras aceita materiais para novas tiragens.
import type { ItemDef } from '../../items'
import type { PilotLine } from '../../pilotLines'
import type { QuestDef } from '../../quest'
import type { Npc } from '../../stories'
import { FREIBURG, H, comAjuda, type MissaoDef } from './tipos'

const id = 'ms-troca'
const nome = 'De banca em banca'
const { lingua, regiao } = FREIBURG
const npcs: Record<string, Npc> = {
  'ms-troca-mara': { nome: 'Mara Schill', papel: 'costureira e artesã de feira', lingua },
  'ms-troca-benno': { nome: 'Benno Zeh', papel: 'gravurista do Bächle', lingua },
}
const items: ItemDef[] = [
  { id: 'ms-troca-bobina', kind: 'objeto', nome: 'Garnrolle', glosa: 'bobina de linha do cesto de trocas', origem: 'muensterplatz', usos: [id], raridade: 'comum', protegido: true, unico: true },
  { id: 'ms-troca-tecido', kind: 'materia', nome: 'Baumwollstoff', glosa: 'retalho de algodão para limpar as matrizes', origem: 'ms-troca-mara', usos: [id], raridade: 'comum', protegido: true, unico: true },
  { id: 'ms-troca-gravura', kind: 'lembranca', nome: 'Nummerierter Bächle-Druck', glosa: 'gravura numerada do Bächle', origem: 'ms-troca-benno', usos: [], raridade: 'raro', unico: true },
  { id: 'ms-troca-prova', kind: 'lembranca', nome: 'Bächle-Probedruck', glosa: 'prova de impressão do Bächle, com anotações de Benno', origem: 'ms-troca-benno', usos: [], raridade: 'incomum', unico: true },
]
const lines: PilotLine[] = [
  {
    id: 'ms-troca-retalho', npc: 'ms-troca-mara', lingua, modalidade: 'falar', cena: 'costureira separa os retalhos, precisa de linha',
    nivel: {
      A0: { fala: 'Hallo! Mir fehlt Garn. Ich habe Stoff übrig.', glosa: 'Olá! Está faltando linha para mim. Tenho tecido sobrando.', ensina: ['de.A1.falta', 'de.A1.pedir'],
        pergunta: 'Ofereça sua bobina em troca de um retalho.',
        opcoes: ['Ich habe Garn. Haben Sie vielleicht Stoff für mich?', 'Ich habe Stoff. Haben Sie vielleicht Garn für mich?', 'Ich suche Garn. Haben Sie Garn übrig?'], certa: 0,
        opcoesGlosa: ['Tenho linha. A senhora teria tecido para mim?', 'Tenho tecido. A senhora teria linha para mim?', 'Procuro linha. A senhora tem linha sobrando?'],
        porque: ['„Ich habe Garn“ oferece a linha e o pedido é de tecido („Stoff“).', 'Os materiais estão invertidos: é Mara quem tem tecido.', 'Você procura o que Mara precisa, não o que ela oferece.'] },
      B1: { fala: 'Mir ist beim Nähen das Garn ausgegangen. Ich hätte ein Stück Baumwollstoff übrig, das Benno für seine Druckplatten gut gebrauchen kann.', glosa: 'A linha acabou enquanto costurava. Eu teria um pedaço de algodão sobrando, que Benno pode aproveitar para as matrizes de impressão.', ensina: ['de.A1.pedir', 'de.A2.propor'],
        pergunta: 'Proponha a troca da bobina pelo algodão.',
        opcoes: ['Würden Sie den Baumwollstoff gegen meine Garnrolle tauschen?', 'Würden Sie mir Ihre Garnrolle gegen meinen Baumwollstoff geben?', 'Würden Sie den Baumwollstoff für mich aufbewahren?'], certa: 0,
        opcoesGlosa: ['A senhora trocaria o algodão pela minha bobina?', 'A senhora me daria a sua bobina pelo meu algodão?', 'A senhora guardaria o algodão para mim?'],
        porque: ['„gegen meine Garnrolle tauschen“ oferece exatamente o seu item em troca.', '„Ihre Garnrolle“ atribui a bobina a Mara, que não tem linha.', '„aufbewahren“ é guardar; não fecha a troca.'] },
    },
  },
  {
    id: 'ms-troca-oferta', npc: 'ms-troca-benno', lingua, modalidade: 'falar', cena: 'gravurista precisa de ajuda mas aceita outra forma de acordo',
    nivel: {
      A0: { fala: 'Kein Stoff? Schade. Ich brauche auch Hilfe mit den Probedrucken.', glosa: 'Sem tecido? Pena. Preciso também de ajuda com as provas de impressão.', ensina: ['de.A0.saudar'],
        pergunta: 'Ofereça ajuda para ganhar uma prova de impressão, sem pedir de graça.',
        opcoes: ['Kann ich Ihnen helfen? Bekomme ich dafür einen Probedruck, bitte?', 'Kann ich Ihnen helfen? Bekomme ich dafür den Stoff, bitte?', 'Einen Probedruck, bitte. Ich kann nicht helfen.'], certa: 0,
        opcoesGlosa: ['Posso ajudar? Recebo em troca uma prova de impressão, por favor?', 'Posso ajudar? Recebo em troca o tecido, por favor?', 'Uma prova de impressão, por favor. Não posso ajudar.'],
        porque: ['Você oferece ajuda e pede uma prova em troca („dafür“).', 'Você pede tecido, mas veio buscar uma impressão.', '„nicht helfen“ recusa o trabalho que torna o acordo possível.'] },
      B1: { fala: 'Ohne Baumwollstoff kann ich Ihnen keinen nummerierten Druck geben. Allerdings müssten die Probedrucke noch nach Datum sortiert werden. Hätten Sie eine Viertelstunde Zeit?', glosa: 'Sem algodão não posso lhe dar uma gravura numerada. Mas as provas ainda precisam ser separadas por data. Teria um quarto de hora?', ensina: ['de.A2.propor', 'de.B1.negociar'],
        pergunta: 'Feche um acordo por uma prova em vez da edição numerada.',
        opcoes: ['Würden Sie mir dafür einen Probedruck überlassen, wenn ich die Blätter sortiere? Wären Sie einverstanden?', 'Sagen wir, ich nehme den nummerierten Druck und sortiere die Blätter ein anderes Mal.', 'Einverstanden, Sie sortieren die Blätter und ich bringe Ihnen einen Probedruck.'], certa: 0,
        opcoesGlosa: ['O senhor me cederia uma prova em troca se eu organizar as folhas? O senhor estaria de acordo?', 'Digamos que eu leve a gravura numerada e separe as folhas outra hora.', 'Combinado, o senhor separa as folhas e eu lhe trago uma prova.'],
        porque: ['„dafür“ liga a ajuda à prova, e „Wären Sie einverstanden?“ confirma a negociação com cortesia.', 'A edição numerada exige tecido; o trabalho combinado é agora.', 'Você inverte quem faz o trabalho e quem recebe a prova.'] },
    },
  },
  {
    id: 'ms-troca-aviso', lingua, modalidade: 'ler', cena: 'cartaz de acordos da banca de gravuras quando o gravurista está ocupado',
    nivel: {
      A0: { fala: 'Probedrucke: erst sortieren, dann ein Blatt nehmen. Danke!', glosa: 'Provas de impressão: primeiro organizar, depois levar uma folha. Obrigado!', ensina: ['de.A1.instrucoes'],
        pergunta: 'O que fazer para receber uma prova?',
        opcoes: ['Organizar as folhas, depois levar uma', 'Levar uma folha antes de organizar', 'Organizar tudo, mas não levar nenhuma folha'], certa: 0,
        porque: ['„erst … dann“ estabelece a ordem: primeiro organizar, depois pegar.', 'Você inverte „erst“ e „dann“.', '„ein Blatt nehmen“ autoriza levar uma folha.'] },
      B1: { fala: 'Wer die Probedrucke nach dem Datum unten rechts sortiert, darf sich anschließend ein Blatt aussuchen. Die nummerierten Exemplare sind dagegen nur gegen Baumwollstoff zu haben.', glosa: 'Quem ordenar as provas pela data embaixo à direita poderá depois escolher uma folha. Já os exemplares numerados só podem ser obtidos em troca de algodão.', ensina: ['de.A2.propor', 'de.A0.direcoes'],
        pergunta: 'Qual acordo escrito permite obter uma gravura sem tecido?',
        opcoes: ['Ordenar provas pela data e escolher uma prova', 'Ordenar provas pela numeração e levar uma gravura numerada', 'Levar a gravura numerada e deixar um aviso'], certa: 0,
        porque: ['„nach dem Datum“ é pela data e „ein Blatt aussuchen“ permite escolher uma prova.', 'A instrução é pela data, e as edições numeradas exigem algodão.', '„nur gegen Baumwollstoff“ limita a edição numerada à troca por tecido.'] },
    },
  },
  {
    id: 'ms-troca-cesto', lingua, modalidade: 'ler', cena: 'plaquinha no cesto de trocas da banca de costura quando Mara atende',
    nivel: {
      A0: { fala: 'Tauschkorb: Erst eine Garnrolle hineinlegen, dann ein Stück Baumwollstoff nehmen. Danke!', glosa: 'Cesto de trocas: primeiro colocar uma bobina de linha dentro, depois pegar um retalho de algodão. Obrigada!', ensina: ['de.A1.instrucoes'],
        pergunta: 'O que o aviso do cesto pede para fazer na troca?',
        opcoes: ['Deixar uma bobina de linha e retirar um retalho de algodão', 'Deixar um retalho de algodão e retirar uma bobina de linha', 'Levar o algodão primeiro e trazer a bobina amanhã'], certa: 0,
        porque: ['„Erst eine Garnrolle hineinlegen, dann ein Stück Baumwollstoff nehmen“ define a troca exata.', 'A ordem dos itens está invertida: você deixa a bobina („Garnrolle“) e leva o algodão („Baumwollstoff“).', '„erst … dann“ pede deixar a bobina antes de retirar o retalho.'] },
      B1: { fala: 'Selbstbedienung am Tauschkorb: Wenn ich gerade Kunden bediene, dürfen Sie gern selbst tauschen. Erst eine volle Garnrolle in den Korb legen, dann genau ein Stück Baumwollstoff gegen die Rolle mitnehmen.', glosa: 'Autoatendimento no cesto de trocas: se eu estiver atendendo clientes, pode trocar por conta própria. Primeiro colocar uma bobina cheia no cesto, depois levar exatamente um retalho de algodão em troca da bobina.', ensina: ['de.A2.propor', 'de.A1.instrucoes'],
        pergunta: 'Em que condição você pode fazer a troca sozinho no cesto?',
        opcoes: ['Deixar uma bobina cheia no cesto e levar exatamente um retalho de algodão', 'Levar dois retalhos de algodão e deixar um recado para Mara', 'Só é permitido trocar quando Mara não estiver atendendo ninguém'], certa: 0,
        porque: ['„eine volle Garnrolle“ e „genau ein Stück Baumwollstoff gegen die Rolle“ fixam a troca de um por um.', 'O aviso autoriza apenas um retalho („genau ein Stück“) mediante a bobina.', '„Wenn ich gerade Kunden bediene“ libera o autoatendimento justamente quando ela está ocupada.'] },
    },
  },
]
const cadeia = 'ms-troca-cadeia'
const def: QuestDef = {
  id, version: 1, titulo: nome, casa: regiao, inicio: 'ms-troca-inicio', fins: ['ms-troca-fim-cadeia', 'ms-troca-fim-acordo'],
  nos: [
    { id: 'ms-troca-inicio', regiao, lugar: 'muensterplatz', checkpoint: true,
      objetivo: 'Na pequena feira de artesanato, Benno expõe gravuras do Bächle que não vende por dinheiro. O cesto de trocas da praça tem uma bobina de linha que se pode usar no circuito.',
      ajuda: H('Consiga uma gravura por troca ou acordo.', 'Comece no cesto da praça ou vá à Gerberau.', 'Mara aceita linha; Benno precisa de tecido.', 'Garn = linha; Stoff = tecido.', 'Pegue a bobina para começar a cadeia, ou negocie sem material.'),
      saidas: [
        { id: 'ms-troca-bobina-pegar', acao: 'pegar', texto: 'Recolher a bobina do cesto e procurar Mara', para: 'ms-troca-costura', dar: { 'ms-troca-bobina': 1 }, marca: [cadeia] },
        { id: 'ms-troca-sem-material', acao: 'viajar', texto: 'Ir direto a Benno sem material de troca', para: 'ms-troca-falha', sem: [cadeia] },
      ],
    },
    { id: 'ms-troca-costura', regiao, lugar: 'muensterplatz', checkpoint: true,
      objetivo: 'Mara precisa de linha e deixa retalhos disponíveis em troca. Se estiver atendendo, o cesto marcado da banca também aceita a bobina por um retalho.',
      ajuda: H('Troque a bobina por tecido.', 'A banca de costura fica na praça.', 'O algodão serve para limpar as matrizes das gravuras.', 'Garnrolle = bobina de linha; Baumwolle = algodão.', 'Ofereça a bobina a Mara ou use o cesto de trocas sinalizado.'),
      saidas: [
        ...comAjuda({ acao: 'trocar', texto: 'Propor a Mara a troca de linha por algodão', para: 'ms-troca-gravuras', op: 'ms-troca-obter-tecido', tomar: { 'ms-troca-bobina': 1 }, dar: { 'ms-troca-tecido': 1 } }, lines[0], 'propor troca de materiais'),
        ...comAjuda({ acao: 'trocar', texto: 'Ler a placa do cesto sinalizado e trocar a bobina pelo retalho', para: 'ms-troca-gravuras', op: 'ms-troca-obter-tecido', tomar: { 'ms-troca-bobina': 1 }, dar: { 'ms-troca-tecido': 1 } }, lines[3], 'seguir instrução escrita do cesto de trocas'),
      ],
    },
    { id: 'ms-troca-gravuras', regiao, lugar: 'gerberau',
      objetivo: 'Benno usa retalhos limpos para limpar as matrizes. Na banca, há uma gaveta de trocas: um retalho por uma gravura numerada.',
      ajuda: H('Complete a segunda troca.', 'A banca fica na Gerberau, junto ao Bächle.', 'O retalho da costura é o material aceito.', 'Druck = impressão; gegen = em troca de.', 'Entregue o algodão na gaveta e retire a gravura numerada.'),
      saidas: [{ id: 'ms-troca-segunda', acao: 'trocar', texto: 'Trocar o retalho pela gravura numerada do Bächle', para: 'ms-troca-fim-cadeia', op: 'ms-troca-fecho', tomar: { 'ms-troca-tecido': 1 }, dar: { 'ms-troca-gravura': 1 }, lembra: { npc: 'ms-troca-benno', fato: 'ms-troca-druck' } }],
    },
    { id: 'ms-troca-falha', regiao, lugar: 'gerberau',
      objetivo: 'Sem algodão, Benno recusa a troca pela gravura numerada. Mas está atrasado na organização das provas de impressão. Talvez aceite um acordo sem material.',
      ajuda: H('A recusa não custa nada.', 'Negocie com Benno ou leia o cartaz da banca.', 'Ele aceita ajuda para separar as provas, não para a edição numerada.', 'Probedruck = prova de impressão.', 'Ofereça organizar as provas em troca de uma delas, ou aceite o acordo escrito.'),
      saidas: [
        ...comAjuda({ acao: 'perguntar', texto: 'Negociar um favor em vez de entregar tecido', para: 'ms-troca-acordo' }, lines[1], 'negociar alternativa sem item'),
        ...comAjuda({ acao: 'ler', texto: 'Ler o acordo de ajuda no cartaz da banca', para: 'ms-troca-acordo' }, lines[2], 'entender acordo por escrito'),
        { id: 'ms-troca-voltar-cesto', acao: 'viajar', texto: 'Voltar à praça para começar a cadeia de trocas', para: 'ms-troca-inicio', marca: ['ms-troca-recusa'] },
      ],
    },
    { id: 'ms-troca-acordo', regiao, lugar: 'gerberau',
      objetivo: 'O acordo ficou claro: organize as folhas de prova pela data impressa no canto inferior direito. Em troca, poderá escolher uma prova anotada.',
      ajuda: H('Cumpra o favor combinado.', 'As provas estão na mesa de Benno.', 'Ordene pela data, não pelo número da edição.', 'Datum = data; unten rechts = embaixo à direita.', 'Separe as folhas por data e escolha uma prova de impressão.'),
      saidas: [{ id: 'ms-troca-ordenar', acao: 'trabalhar', texto: 'Ordenar as folhas de prova por data e recolher uma', para: 'ms-troca-fim-acordo', op: 'ms-troca-fecho', dar: { 'ms-troca-prova': 1 }, lembra: { npc: 'ms-troca-benno', fato: 'ms-troca-hilfe' } }],
    },
    { id: 'ms-troca-fim-cadeia', regiao, lugar: 'gerberau', objetivo: 'Uma bobina virou algodão; o algodão virou uma gravura numerada. Os dois artesãos receberam algo útil.', saidas: [] },
    { id: 'ms-troca-fim-acordo', regiao, lugar: 'gerberau', objetivo: 'As provas estão em ordem e você leva uma com marcas do processo de impressão. Benno agradece por ter encontrado outra solução.', saidas: [] },
  ],
}

export const TROCA: MissaoDef = {
  id, nome, tipo: 'Troca', grupo: 'Afazeres e ofícios', ...FREIBURG, def, items, npcs, lines,
  finais: { 'ms-troca-fim-cadeia': 'Trocar linha por algodão e algodão por gravura', 'ms-troca-fim-acordo': 'Negociar um favor em troca de uma prova' },
  recompensas: 'Gravura numerada ou prova de impressão anotada, além da gratidão de Benno.',
  falhas: { 'ms-troca-falha': { aconteceu: 'Benno só troca a gravura numerada por algodão. Ele não aceita a troca sem esse material.', reparo: 'Negocie a organização das provas, leia o acordo escrito ou volte à praça para buscar a bobina.' } },
  fatos: { [cadeia]: 'a cadeia de trocas foi iniciada', 'ms-troca-recusa': 'a edição numerada exige algodão' },
  memoria: { 'ms-troca-benno': {
    'ms-troca-druck': { de: 'Mit Ihrem Stoff sind meine Druckplatten wieder sauber!', pt: 'Com seu tecido as minhas matrizes estão limpas de novo!' },
    'ms-troca-hilfe': { de: 'Die Probedrucke sind jetzt wunderbar sortiert. Danke!', pt: 'Agora as provas estão muito bem organizadas. Obrigado!' },
  } },
  fim: 'Uma gravura do Bächle ficou com você. Ela está na Bolsa; ao expô-la na Casa, você verá a procedência.',
}
