# W24 · Postais na banca

**RPG-22 · #232, r5r5t4 da #168.** Missão fictícia em Freiburg. Título, nomes de jogo, falas e adereços são provisórios para curadoria do Caio. A implementação espera a revisão de design. [Fixture da missão](fixtures/postais-na-banca.exemplo.json) · [Contrato da r5r5t3](contratos-multirrota-vinculos.md)

## O varal

Na banca de Frau Yilmaz, no lado sul do Münstermarkt, há um varal baixo de postais. Dá para mostrar a frente ou o verso de cada cartão. Uma das travas da vareta sumiu na desmontagem. Quando alguém vira o primeiro postal, a ponta sobe e os demais escorregam para um lado.

Yilmaz segura a ponta com a mão. „Halten Sie mal kurz. Die Klammer fehlt.“ (*Segure um instante. Está faltando o prendedor.*) Vira um dos cartões com a outra mão. „Die Rückseite soll man auch lesen können.“ (*Tem que dar para ler o verso também.*)

O diário abre em **Prender a vareta do varal**. Mostra as três opções, o que cada uma pede e o que fica depois. Os postais da mostra são de Yilmaz e já estão na banca. O mapa e a coleção do jogador não entram como requisito. Se Yilmaz não estiver, o aviso na banca traz as opções e o jogador vê a ponta solta ao testar o suporte. Herr Meier, quando está ao lado, aponta os avisos: „Die Liste hängt hier.“ (*A lista está aqui.*) O aviso funciona sozinho, inclusive com as bancas fechadas. [Elenco e lugares da cadeia-piloto](cadeia-piloto-complemento.md#6-npcs-da-cadeia)

**Estado inicial.** Vareta solta. Dois lados do postal na interface de inspeção, mas o giro do varal ainda não funciona. O diário indica a prateleira das caixas, o preço de balcão e a oferta de troca.

**Estado final.** Nó `varal-pronto` com o fato `postais-a-vista`. A regra de instalação ocupa o encaixe com o exemplar obtido e habilita virar os cartões no varal. O teste de cena vira um postal e confere que a vareta permanece presa e o verso fica legível. O mesmo resultado aparece ao recarregar. O diário mostra de onde veio a peça e o que o jogador pode fazer depois.

## 1. Comprar na banca

Yilmaz tira um prendedor da gaveta e mostra no encaixe sem fixar. „Die hier passt. Eine Hülle für den Regen gibt’s dazu.“ (*Este aqui serve. Vai com uma capa para a chuva.*) O preço em euro do jogo fica ao lado da peça. A confirmação debita o preço, entrega a peça e libera a capa removível da mostra. A capa fica dobrada na ponta do varal e pode ser baixada numa visita de garoa para continuar vendo os cartões.

É possível comprar direto pelo painel de balcão. A fala situa a oferta, e a confirmação serve para autorizar a transação. Sem saldo, sem Yilmaz ou se o jogador voltar atrás antes da confirmação, a caixa de reserva segue indicada no diário. A oferta pode reaparecer no próximo turno da banca. Nenhum débito ocorre antes da aceitação.

## 2. Trocar no sebo

Na porta do sebo de Herr Brandt, a oferta especifica papelão limpo. Brandt usa o papelão como fundo firme para os postais que cataloga. Ao ver o recorte que o jogador trouxe, diz „Die Pappe nehme ich. Die Klammer können Sie mitnehmen.“ (*Fico com o papelão. Pode levar o prendedor.*) Na tela, o recorte aparece de um lado e a peça do outro. Confirmar transfere o papelão e entrega a peça. Brandt libera a pasta de fichas no sebo: „Die Mappe liegt für Sie bereit.“ (*A pasta está separada para você.*) O jogador pode voltar para consultar a ficha que separou para o primeiro postal exposto e acrescentar uma legenda de procedência ao varal.

A troca no sebo exige Brandt e o papelão sobressalente. Sem ele, ou se ele fechar antes da confirmação, o diário aponta de volta para as caixas da banca. A troca também pode acontecer pela **caixa de retiradas** do sebo, no caminho combinado abaixo. A descoberta chega ao mesmo final enquanto o sebo está fechado.

## 3. Achar a reserva

Na prateleira da própria banca, Meier pendurou uma folha de inventário com duas entradas, uma por caixa. Ao lado, um bilhete de Yilmaz diz junto de que material ela guardou a peça de reserva. Examinar a prateleira guarda os dois textos no diário. As caixas podem ser distinguidas na cena ou no seletor textual por **caixa listrada** e **caixa lisa**. A escolha acontece ali, abrindo a caixa, com a opção de reler as pistas.

| Material | Texto para A1 | Texto para B1 |
|---|---|---|
| Bilhete | „Die Klammer ist bei den Postkarten.“ (*O prendedor está junto dos postais.*) | „Die Klammer für den Stab liegt bei den Postkarten. Die für die Tischdecke bleibt bei den Tassen.“ |
| Inventário | „Kiste mit Streifen: Postkarten. Kiste ohne Streifen: Tassen.“ (*Caixa com listras: postais. Caixa sem listras: xícaras.*) | „In die Kiste mit Streifen habe ich die Postkarten gelegt. In der anderen sind die Tassen.“ |

A forma A0 usa „Klammer bei den Karten.“ (*Prendedor junto dos cartões.*) e uma linha por caixa, „Streifen: Karten.“ (*Listras: cartões.*) e „Ohne Streifen: Tassen.“ (*Sem listras: xícaras.*) A instrução em português pede que separe o prendedor do varal. Glosas ajudam a reconhecer os materiais. A pergunta continua sendo qual caixa abrir. A forma impressa e o seletor textual são locais em todas as faixas.

A escolha da caixa listrada (inclusive por equivalente, como “a dos postais” após cruzar as pistas) entrega o prendedor, registra procedência da reserva e marca a prateleira no diário. A listrada fica sem o prendedor. Em outra visita, usar o marcador leva à ficha de reposição, onde a banca aceita registrar outro material em falta. A caixa lisa mostra xícaras e a trava da toalha, se houver aquela linha no bilhete. A trava fica lá. O personagem pode fechar, reler e experimentar outra decisão. Esvaziar a caixa errada ou tentar encaixar outra trava não é uma transição válida. [Ficha de dedução](biblioteca-desafios.md#6-cruzar-pistas--deducao)

**Pistas.** Primeiro, lembrar que ela escreveu junto de que material guardou a peça. Após uma tentativa, destacar os trechos sobre onde os materiais foram guardados. Uma glosa de *bei* (*junto de*) deixa o jogador fazer o cruzamento. Se já tiver tentado duas vezes ou pedir a solução, o diário pode dizer “Abra a caixa listrada” e acionar o comando de retirada. A peça, a procedência, o acesso e o desfecho são os mesmos para os três modos de descoberta. Nenhum depende do relógio rodando.

## Rotas no diário

| Rota | Custo antes de confirmar | Consequência persistente além do varal pronto | Evidência da rota |
|---|---|---|---|
| Compra | Preço em euro de jogo, atendimento na própria banca | Saldo debitado e procedência da banca. Libera a capa removível. A reserva na caixa continua disponível para a banca. | Nenhuma na compra, motivo `desvio`. |
| Troca | Papelão sobressalente e ida ao sebo. Pelo caminho combinado, retirada na caixa dispensa o atendimento. | Papelão consumido e procedência do sebo. A pasta com a ficha do postal fica consultável e permite acrescentar a legenda. A reserva continua na caixa. | Nenhuma na entrega do papelão, motivo `mecanica`. A leitura da ficha depois é outra ação. |
| Descoberta | Examinar dois registros e ir às caixas da banca, sem pagamento ou entrega de item | Retirada esvazia a reserva de prendedor e a procedência aponta a caixa listrada. O marcador da ficha de reposição permanece. | Leitura em `de`, independente ou assistida conforme a tentativa. Indicação seguida após solução completa gera zero evento. |

Quem quer resolver no balcão e usar o varal na garoa tem motivo para comprar. Quem quer colocar a legenda de procedência pode ceder o papelão. Quem prefere manter os recursos pode buscar a reserva e descobrir onde a banca recebe pedidos de reposição. O diário antecipa essas diferenças. A montagem e a possibilidade de virar os postais são comuns.

## Combinar, fechar e retomar

- **Descoberta → troca.** Junto dos dois registros da prateleira, uma nota separada indica que Brandt deixou uma peça para troca na caixa de retiradas à porta do sebo. „Tausch auch in der Abholkiste. Ein Stück saubere Pappe genügt.“ (*Também dá para trocar na caixa de retiradas. Basta um pedaço de papelão limpo.*) A instrução fica disponível ao examinar as caixas, antes de tentar identificar a reserva. Com o papelão, o jogador pode sair dessa decisão e usar a caixa do sebo sem precisar que Brandt esteja presente. A confirmação deixa o papelão no compartimento de entrega e abre o compartimento da peça em uma operação. O diário conserva os registros consultados. O recibo é da troca, a reserva continua na caixa da banca e a mera inspeção das pistas fica sem evento avaliado.
- **Convergência.** Toda aquisição chega a `com-prendedor` pela chave `obter-prendedor`, com a procedência da passagem efetiva indicada em `acquisitionOrigins`. Na banca, o encaixe aparece marcado. A ação **Prender a vareta** consome a peça protegida pelo uso autorizado e grava `postais-a-vista` sob a chave `fixar-varal`. Yilmaz, se presente, vira um postal: „So hält’s. Drehen Sie mal eine Karte um.“ (*Assim segura. Vire para ver.*) Com a banca fechada, o jogador faz o mesmo teste. Instalação é ação mecânica.
- **Retomada.** Na falha de saldo, item, NPC ou horário, o diário volta a apontar as caixas e oferece a descoberta guiada mediante pedido. Recusar uma oferta não altera saldo nem estoque. O checkpoint preserva pistas, aquisição, ajuda e recibos. Quem abandona depois de obter a peça volta ao início com ela. Nesse estado, o diário encaminha diretamente à instalação ou à recuperação do exemplar. Se a peça protegida desaparecer por falha de gravação ou de projeção antes de ser usada, o diário a restaura pelo mesmo exemplar e origem no razão. Uma peça já instalada permanece instalada. Reenvio da aquisição ou da instalação devolve o recibo registrado e não muda custo, procedência, estoque, conclusão ou evidência.
- **Sem recursos.** Com euro e papelão zerados, os NPCs ausentes, o relógio pausado e a mídia e a IA desligadas, a sequência continua: abrir o aviso da banca → examinar os textos → escolher a caixa ou pedir indicação → pegar a peça → fixar a vareta. A reserva pertence a esta instância e os NPCs não a retiram enquanto a missão estiver aberta. Todos os pré-requisitos já estão nesse circuito.

## O que fica de aprendizagem

O jogador que leu e decidiu com as próprias pistas pode gerar `ActionEvidence` independente. Se glosou *bei* e ainda precisou cruzar os textos, a tentativa gera evidência assistida. O A0 usa apoio de base e registra a tentativa avaliada como assistida. Quem pediu “mostre a caixa” e só recolheu a peça tem `qualification: não produzida` e `reason: solucao_entregue`. O recibo de mundo é suficiente. Na projeção da r5r5t3, as tentativas avaliadas ficam em `l-de/events/…`, como `roleplay_turn` com `result: done` e o resultado linguístico em `meta.outcome`. As assistidas têm `mastery: false`. A instalação, a compra e a solução entregue não entram no log avaliado, e nenhuma opção dá XP no piloto.

Depois de uma compra, o diretor guarda que localizar um material lendo o aviso ficou **sem tentativa**. Noutra visita, se a situação estiver elegível, Yilmaz tem etiquetas para pôr no lado de dentro da banca. Um novo bilhete de Meier diz „Die Etiketten liegen bei den Umschlägen.“ (*As etiquetas estão junto dos envelopes.*) A pessoa pode buscar as etiquetas pela indicação ou ignorar a oferta. A nova cena troca a busca por uma peça pela preparação de um pedido, com outras caixas, um novo estímulo e o mesmo uso de *bei*. Há texto local. Se houver um card vencido de *bei* no caderno de alemão, pode aparecer a revisão normal, com aceite do jogador. A compra e a capa continuam valendo. A oferta pode esperar se houver outra atividade mais adequada na retomada, seguindo a variedade de RPG-25.

### Handoff

A fixture cobre compra, troca no sebo e pela caixa, descoberta independente por texto, descoberta com glosa e solução entregue, retomada após adquirir e falhas combinadas. Os valores inteiros da compra e do item no JSON são amostras de teste do contrato, para diferenciar casos de saldo e estoque, em curadoria. Para a r5r5t6, percorrer os `cases` e conferir os efeitos depois de recarregar. O playtest precisa observar se as três opções são entendidas antes da confirmação e se a capa, as legendas e a ficha de reposição motivam novas ações. [Biblioteca de desafios](biblioteca-desafios.md)
