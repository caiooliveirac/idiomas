// Fatos reais (reaproveitados de packs/padaria.ts, packs/festival-nikolaus.ts e a ficha de padeiro
// em docs/specs/W24/pesquisa-calendario-profissoes.md, #168):
// Dambedei: boneco de massa doce do Nikolaustag (6/12) no sul de Baden.
// Weckle: nome regional para pãozinho em Baden. Lauge: solução alcalina que dá a casca típica da Brezel.
// O banho de Lauge fica só com a profissional; esta atividade NÃO ensina a manipular soda.
// Ficção: todos os pedidos, medidas da casa, etiquetas de controle, pagamento e falas abaixo.
// A encomenda do Kinderhaus retoma pad-bestellung (20, dois sem passas no B1).
// Nas duas faixas aqui a mesma restrição vale; um lote errado NUNCA é servido às crianças.
import type { Encomenda, TextoForno } from './forno'
import type { Fala } from './stories'

const fala = (de: string, pt: string): Fala => ({ de, pt })
const texto = (a0: string, pt0: string, b1: string, pt1: string): TextoForno => ({ A0: fala(a0, pt0), B1: fala(b1, pt1) })

export const ENCOMENDAS: readonly Encomenda[] = [
  {
    id: 'forno-dambedei', cliente: 'pad-ziegler', titulo: fala('Dambedei für das Kinderhaus', 'Dambedei para o Kinderhaus'),
    pedido: texto(
      '20 Dambedei, bitte. Zwei ohne Rosinen, mit Schokolade.',
      '20 Dambedei, por favor. Dois sem passas, com chocolate.',
      'Für unser Kinderhaus in Herdern brauchen wir zwanzig Dambedei. Zwei davon bitte ohne Rosinen, dafür mit Schokolade.',
      'Para nosso Kinderhaus em Herdern, precisamos de vinte Dambedei. Dois deles sem passas, por favor, no lugar delas com chocolate.'),
    instrucao: texto(
      '18 mit Rosinen. Zwei mit Schokolade. Erst die zwei ohne Rosinen verzieren.',
      '18 com passas. Dois com chocolate. Primeiro decorar os dois sem passas.',
      'Erst die beiden Figuren ohne Rosinen mit Schokolade verzieren und getrennt verpacken. Die übrigen achtzehn bekommen Rosinen.',
      'Primeiro decorar os dois bonecos sem passas com chocolate e embalá-los separadamente. Os dezoito restantes recebem passas.'),
    decisoes: [{
      pergunta: 'O que vai nos dois bonecos separados?',
      opcoes: [fala('Rosinen', 'passas'), fala('Schokolade', 'chocolate')],
      certa: 1,
      provas: [
        texto('20 mit Rosinen. 0 ohne Rosinen.', '20 com passas. 0 sem passas.', 'Auf dem Blech liegen zwanzig Dambedei mit Rosinen; keiner ist ohne Rosinen.', 'Na assadeira há vinte Dambedei com passas; nenhum é sem passas.'),
        texto('18 mit Rosinen. 2 mit Schokolade, ohne Rosinen.', '18 com passas. 2 com chocolate, sem passas.', 'Achtzehn Figuren haben Rosinenaugen; zwei liegen getrennt mit Schokolade statt Rosinen bereit.', 'Dezoito bonecos têm olhos de passas; dois estão separados com chocolate no lugar das passas.'),
      ],
      dica: 'Compare o grupo menor com a palavra que vem depois de “mit”.',
      porque: texto('Zwei mit Schokolade.', 'Dois com chocolate.', 'die beiden Figuren ohne Rosinen mit Schokolade verzieren', 'decorar os dois bonecos sem passas com chocolate'),
    }],
    recuperacao: texto('Frau Hug: „Hier ist noch Teig. Zwei neue Dambedei!“', 'Frau Hug: “Ainda tem massa aqui. Dois Dambedei novos!”',
      'Frau Hug nimmt die falschen Figuren aus der Bestellung und hilft Ihnen, zwei neue aus dem Vorrat zu backen und getrennt einzupacken.',
      'Frau Hug retira os bonecos errados da encomenda e ajuda a assar dois novos da reserva e a embalá-los separadamente.'),
    paga: 6, unidades: ['de.A1.instrucoes'],
    respostas: {
      certa: texto('Danke! Zwei ohne Rosinen, genau richtig.', 'Obrigada! Dois sem passas, exatamente como pedi.',
        'Wunderbar, die beiden ohne Rosinen sind extra eingepackt. So kann ich die Tüten gut verteilen.', 'Maravilha, os dois sem passas estão embalados à parte. Assim posso distribuir bem os sacos.'),
      'ruim-entregue': texto('Nein, bitte prüfen Sie die Bestellung. Ich nehme sie so nicht mit.', 'Não, por favor confira a encomenda. Assim não vou levá-la.',
        'Ohne eine passende, geprüfte Bestellung nehme ich das Gebäck nicht mit ins Kinderhaus. Die Frau Hug kümmert sich darum.', 'Sem uma encomenda certa e conferida, não levo os pães ao Kinderhaus. A Frau Hug vai cuidar disso.'),
      recuperada: texto('Jetzt stimmt es! Danke fürs Nachbacken.', 'Agora está certo! Obrigada por assar de novo.',
        'Die Ersatzstücke sind genau richtig. Danke, dass Sie noch einmal gebacken haben; ich konnte zum Glück warten.', 'As peças de reposição estão certinhas. Obrigada por assar de novo; ainda bem que pude esperar.'),
    },
  },
  {
    id: 'forno-brezeln', cliente: 'herr-gruber', titulo: fala('Brezeln für Herrn Gruber', 'Brezeln para o Herr Gruber'),
    pedido: texto('Zehn Brezeln, bitte. Nicht zu salzig.', 'Dez Brezeln, por favor. Não muito salgadas.',
      'Für meinen Besuch hätte ich gern zehn Brezeln. Letztes Mal waren sie mir etwas zu salzig; nehmen Sie bitte das normale Hausrezept.', 'Para minha visita eu gostaria de dez Brezeln. Da última vez estavam um pouco salgadas para mim; por favor use a receita normal da casa.'),
    instrucao: texto('Teig: 1 kg Mehl, 20 Gramm Salz. Erst Hefe ins Wasser geben, nicht aufs Salz. Frau Hug macht das Laugenbad.', 'Massa: 1 kg de farinha, 20 gramas de sal. Primeiro colocar o fermento na água, não sobre o sal. Frau Hug cuida da soda.',
      'Auf ein Kilo Mehl kommen zwanzig Gramm Salz. Erst die Hefe im Wasser auflösen, dann die restlichen Zutaten dazugeben. Nicht direkt aufs Salz geben. Die Arbeit mit der Lauge übernimmt Frau Hug.',
      'Para um quilo de farinha, entram vinte gramas de sal. Primeiro dissolver o fermento na água, depois acrescentar os ingredientes restantes. Não colocar diretamente sobre o sal. Frau Hug cuida da soda.'),
    decisoes: [
      {
        pergunta: 'Quanto sal vai na massa?',
        opcoes: [fala('20 g Salz', '20 g de sal'), fala('200 g Salz', '200 g de sal')],
        certa: 0,
        provas: [
          texto('Backzettel: 20 g Salz.', 'Ficha da fornada: 20 g de sal.', 'Auf dem Backzettel stehen zwanzig Gramm Salz pro Kilo Mehl.', 'Na ficha da fornada constam vinte gramas de sal por quilo de farinha.'),
          texto('Backzettel: 200 g Salz.', 'Ficha da fornada: 200 g de sal.', 'Auf dem Backzettel stehen zweihundert Gramm Salz pro Kilo Mehl.', 'Na ficha da fornada constam duzentos gramas de sal por quilo de farinha.'),
        ],
        dica: 'Compare o número antes de “Gramm”: atenção ao zero a mais.',
        porque: texto('20 Gramm Salz', '20 gramas de sal', 'zwanzig Gramm Salz', 'vinte gramas de sal'),
      },
      {
        pergunta: 'Onde colocar o fermento primeiro?',
        opcoes: [fala('Hefe direkt aufs Salz', 'fermento direto no sal'), fala('Hefe im Wasser auflösen', 'dissolver o fermento na água')],
        certa: 1,
        provas: [
          texto('Backzettel: Hefe zuerst aufs Salz.', 'Ficha da fornada: fermento primeiro no sal.', 'Laut Backzettel kam die Hefe direkt auf das Salz.', 'Segundo a ficha da fornada, o fermento foi colocado diretamente sobre o sal.'),
          texto('Backzettel: Hefe zuerst ins Wasser.', 'Ficha da fornada: fermento primeiro na água.', 'Laut Backzettel wurde die Hefe zuerst im Wasser aufgelöst.', 'Segundo a ficha da fornada, o fermento foi dissolvido primeiro na água.'),
        ],
        dica: '“Erst” sinaliza o que vem primeiro; procure também a negação.',
        porque: texto('Erst Hefe ins Wasser geben, nicht aufs Salz.', 'Primeiro colocar o fermento na água, não sobre o sal.', 'Erst die Hefe im Wasser auflösen', 'Primeiro dissolver o fermento na água'),
      },
    ],
    recuperacao: texto('Frau Hug: „Wir haben noch Brezelteig. Backen wir noch einmal!“', 'Frau Hug: “Ainda temos massa de Brezel. Vamos assar de novo!”',
      'Frau Hug legt die misslungene Charge beiseite und zeigt Ihnen den fertigen Teig aus dem Vorrat für die Ersatzbrezeln.',
      'Frau Hug separa a fornada que não deu certo e mostra a massa pronta da reserva para as Brezeln de reposição.'),
    paga: 5, unidades: ['de.A1.receita', 'de.A1.peso'],
    respostas: {
      certa: texto('Die sind richtig! Danke.', 'Estão certinhas! Obrigado.', 'So habe ich meine Brezeln gern. Meine Gäste werden sich freuen.', 'É assim que gosto das minhas Brezeln. Meus convidados vão ficar contentes.'),
      'ruim-entregue': texto('Nein, so nehme ich die Brezeln nicht.', 'Não, assim não levo as Brezeln.', 'Das ist keine geprüfte Lieferung nach dem Hausrezept. Fragen Sie bitte noch einmal bei Frau Hug nach.', 'Esta não é uma entrega conferida de acordo com a receita da casa. Por favor, fale mais uma vez com a Frau Hug.'),
      recuperada: texto('Jetzt sind sie richtig. Gut, dass Sie noch Zeit hatten!', 'Agora estão certas. Que bom que ainda houve tempo!', 'Vielen Dank für die neue Ladung; lieber warte ich ein bisschen, als dass ich die falschen Brezeln mitnehme.', 'Muito obrigado pela nova fornada; prefiro esperar um pouco a levar as Brezeln erradas.'),
    },
  },
  {
    id: 'forno-weckle', cliente: 'frau-keller', titulo: fala('Weckle zum Frühstück', 'Pãezinhos para o café da manhã'),
    pedido: texto('Sechs große Weckle, bitte. Für mein Frühstück.', 'Seis pãezinhos grandes, por favor. Para meu café da manhã.',
      'Meine Schwester kommt heute früh zum Frühstück. Geben Sie mir bitte sechs von den großen Weckle, die lassen sich besser belegen.', 'Minha irmã vem hoje cedo para o café da manhã. Por favor, dê-me seis dos pãezinhos grandes, são melhores para rechear.'),
    instrucao: texto('Große Weckle: 80 Gramm nach dem Backen. Kleine: 40 Gramm. Sechs große für Frau Keller.', 'Pãezinhos grandes: 80 gramas depois de assar. Pequenos: 40 gramas. Seis grandes para Frau Keller.',
      'Ein großes Weckle wiegt nach dem Backen achtzig Gramm, ein kleines nur vierzig. Für Frau Keller sind die großen vorgesehen.', 'Um pãozinho grande pesa oitenta gramas depois de assado, um pequeno apenas quarenta. Para Frau Keller estão previstos os grandes.'),
    decisoes: [{
      pergunta: 'Qual medida da casa corresponde ao tamanho pedido?',
      opcoes: [fala('40 g pro Weckle', '40 g por pãozinho'), fala('80 g pro Weckle', '80 g por pãozinho')],
      certa: 1,
      provas: [
        texto('6 Stück. Ein Weckle wiegt 40 Gramm.', '6 unidades. Um pãozinho pesa 40 gramas.', 'Die Waage zeigt vierzig Gramm pro Weckle; es sind sechs Stück.', 'A balança mostra quarenta gramas por pãozinho; são seis unidades.'),
        texto('6 Stück. Ein Weckle wiegt 80 Gramm.', '6 unidades. Um pãozinho pesa 80 gramas.', 'Die Waage zeigt achtzig Gramm pro Weckle; es sind sechs Stück.', 'A balança mostra oitenta gramas por pãozinho; são seis unidades.'),
      ],
      dica: 'Procure o peso depois de assar, para o tamanho “groß”.',
      porque: texto('Große Weckle: 80 Gramm nach dem Backen.', 'Pãezinhos grandes: 80 gramas depois de assar.', 'Ein großes Weckle wiegt nach dem Backen achtzig Gramm', 'Um pãozinho grande pesa oitenta gramas depois de assado'),
    }],
    recuperacao: texto('Frau Hug: „Die kleinen bleiben im Laden. Wir backen sechs große.“', 'Frau Hug: “Os pequenos ficam na loja. Vamos assar seis grandes.”',
      'Die kleinen Weckle gehen in den Laden. Für Frau Keller backen Sie mit Frau Hug sechs große aus dem Vorratsteig.', 'Os pãezinhos pequenos vão para a loja. Para Frau Keller você assa com Frau Hug seis grandes, com a massa reservada.'),
    paga: 4, unidades: ['de.A1.peso'],
    respostas: {
      certa: texto('Prima! Die sind schön groß.', 'Ótimo! Estão bem grandes.', 'Genau die richtige Größe für unser Frühstück. Danke für die schöne Tüte Weckle!', 'Exatamente o tamanho certo para nosso café. Obrigada pelo belo saco de pãezinhos!'),
      'ruim-entregue': texto('Ach, so passt die Bestellung nicht. Ich frage Frau Hug.', 'Ah, assim a encomenda não está certa. Vou perguntar à Frau Hug.', 'Ich möchte lieber bei Frau Hug nachfragen, bevor ich eine nicht richtig geprüfte Tüte mit nach Hause nehme.', 'Prefiro perguntar à Frau Hug antes de levar um saco que não foi devidamente conferido para casa.'),
      recuperada: texto('Jetzt habe ich die großen Weckle. Danke!', 'Agora tenho os pãezinhos grandes. Obrigada!', 'Danke fürs Nachbacken. Meine Schwester trinkt noch ihren Kaffee, es hat also gut geklappt.', 'Obrigada por assar de novo. Minha irmã ainda está tomando café, então deu tudo certo.'),
    },
  },
  {
    id: 'forno-roggenbrot', cliente: 'frau-yilmaz', titulo: fala('Brot für den Marktstand', 'Pão para a banca do mercado'),
    pedido: texto('Zwei Roggenbrote, bitte. Für meinen Stand.', 'Dois pães de centeio, por favor. Para minha banca.',
      'Für die Mittagspause am Stand brauche ich zwei Roggenbrote statt der üblichen Weizenbrote. Heute teile ich mit meiner Nachbarin.', 'Para o intervalo do almoço na banca, preciso de dois pães de centeio em vez dos habituais pães de trigo. Hoje divido com minha vizinha.'),
    instrucao: texto('Roggenbrot: Roggenmehl. Weizenbrot: Weizenmehl. Erst das Mehl wählen, dann kneten.', 'Pão de centeio: farinha de centeio. Pão de trigo: farinha de trigo. Primeiro escolher a farinha, depois sovar.',
      'Für das Brot am Marktstand verwenden wir heute Roggenmehl statt Weizenmehl. Auf dem Backzettel immer die verwendete Mehlsorte notieren.',
      'Para o pão na banca do mercado hoje usamos farinha de centeio em vez de farinha de trigo. Na ficha da fornada, anotar sempre o tipo de farinha usado.'),
    decisoes: [{
      pergunta: 'Qual farinha separar para o pedido da Frau Yilmaz?',
      opcoes: [fala('Roggenmehl', 'farinha de centeio'), fala('Weizenmehl', 'farinha de trigo')],
      certa: 0,
      provas: [
        texto('2 Brote. Backzettel: Roggenmehl.', '2 pães. Ficha: farinha de centeio.', 'Zwei Brote sind fertig; laut Backzettel wurde Roggenmehl verwendet.', 'Dois pães estão prontos; segundo a ficha foi usada farinha de centeio.'),
        texto('2 Brote. Backzettel: Weizenmehl.', '2 pães. Ficha: farinha de trigo.', 'Zwei Brote sind fertig; laut Backzettel wurde Weizenmehl verwendet.', 'Dois pães estão prontos; segundo a ficha foi usada farinha de trigo.'),
      ],
      dica: 'Compare a primeira parte do nome do pão com o nome da farinha.',
      porque: texto('Roggenbrot: Roggenmehl.', 'Pão de centeio: farinha de centeio.', 'Roggenmehl statt Weizenmehl', 'farinha de centeio em vez de farinha de trigo'),
    }],
    recuperacao: texto('Frau Hug: „Die anderen Brote bleiben hier. Noch zwei Roggenbrote aus unserem Vorrat!“', 'Frau Hug: “Os outros pães ficam aqui. Mais dois pães de centeio da nossa reserva!”',
      'Frau Hug behält die anderen Brote für den Verkauf und hilft Ihnen, aus dem vorbereiteten Roggenteig zwei neue Brote zu backen.',
      'Frau Hug guarda os outros pães para vender e ajuda a assar dois novos com a massa de centeio já preparada.'),
    paga: 5, unidades: ['de.A1.receita', 'de.A1.lojas'],
    respostas: {
      certa: texto('Genau, Roggenbrot! Danke für die Mühe.', 'Isso mesmo, pão de centeio! Obrigada pelo esforço.', 'Das richtige Brot für unsere Pause. Meine Nachbarin wird sich freuen.', 'O pão certo para nosso intervalo. Minha vizinha vai ficar contente.'),
      'ruim-entregue': texto('Nein, ich brauche eine geprüfte Bestellung.', 'Não, preciso de uma encomenda conferida.', 'So nehme ich die Brote nicht mit auf den Markt. Bitte prüfen Sie beim nächsten Mal den Backzettel.', 'Assim não levo os pães para o mercado. Por favor confira a ficha na próxima vez.'),
      recuperada: texto('Jetzt passt es. Danke fürs neue Brot!', 'Agora está certo. Obrigada pelo pão novo!', 'Gut, dass Frau Hug noch Teig hatte. Zur Mittagspause haben wir nun doch unser Roggenbrot.', 'Que bom que Frau Hug ainda tinha massa. Agora sim temos nosso pão de centeio para o intervalo do almoço.'),
    },
  },
]
