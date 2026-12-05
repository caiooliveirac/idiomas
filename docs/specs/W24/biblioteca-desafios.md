# W24 · Desafios linguísticos na ação

**RPG-24 · #232, r5r5t4 da #168.** Proposta para curadoria do Caio. Títulos, falas e nomes ficcionais são provisórios. A implementação espera a revisão de design.

## Como usar as fichas

Comece pelo que muda na cena. Escreva o que o jogador precisa descobrir ou comunicar para tomar aquela decisão. O corretor devolve a ação ou intenção reconhecida. A passagem do grafo confere condições e aplica o efeito. Cada ficha indica um `Challenge.kind`, um tipo de `check` e a forma local que conserva a decisão. Um erro pede nova tentativa ou ajuda, sem debitar recursos. Uma falha técnica oferece o texto sem registrar erro de língua. [Contratos de desafio e evidência da r5r5t3](contratos-multirrota-vinculos.md) · [Inventário dos formatos existentes](inventario-desafios-evidencia.md)

As tabelas de exemplos usam alemão em Freiburg, francês no sebo de Mme Laurent (ou Théo) e turco no de Selim Bey (ou Elif). São pequenas situações adicionais nos lugares da [cadeia-piloto](cadeia-piloto-complemento.md). As faixas são propostas de autoria. Em turco, A0 é o perfil de iniciante absoluto, com instrução em português, falas curtas, áudio lento repetível, poucas opções com ícone e uma saída sem falar. A autoria consulta o léxico conhecido e limita a novidade ao trecho que ajuda a decidir. A1 já pede que o jogador use uma expressão simples para agir. B1 admite conectivos, exceções e pedidos com as próprias palavras. As opções aparecem junto ao objeto ou lugar referido. As glosas em português da tabela ficam disponíveis até A2. Em B1, a cena fica no idioma-alvo, com explicação simples no próprio idioma se pedida.

- **Perfil e evidência.** Consultar `LanguageProfileV1` pela língua da interação e pela habilidade que a forma disponível exige. Se um áudio B1 cai em leitura A1, servir a variante compatível em leitura e gravar a faixa usada. Fixar língua, versão, forma, faixa e apoios no checkpoint. Os apoios ativos, inclusive os de A0, contam por LE-2 e AE-2. Uma decisão avaliada sem apoio que altere a medição é independente. Decisão avaliada com apoio é assistida. Ação mecânica, gabarito seguido e tarefa pulada ficam com recibo de mundo e zero evidência avaliada. Legenda que fornece a resposta da escuta gera, quando ainda há decisão a avaliar, leitura assistida. Acerto do piloto projeta `roleplay_turn` com `done`, inclusive quando independente.
- **Três degraus na interface.** (1) Relembrar objetivo e indicar diário, pessoa ou material (`HelpLevel` 1–2). (2) Após uma tentativa, destacar um trecho ou explicar uma palavra sob demanda (3 se o destaque não revela a resposta, 4 para glosa, tradução ou legenda). (3) Mostrar exemplo ou solução guiada (5–6 após duas tentativas ou pedido explícito, D-35). Cada revelação grava seu nível real e se mostrou o alvo. Voltar à cena, trocar de canal ou recarregar conserva o que já foi revelado.
- **Revisão.** Os alvos abaixo servem a uma nova ação em outra ocasião. No mesmo idioma, oferecer o card correspondente se ele já existir e estiver vencido (`review.rule: oferecer_quando_due`, CH-4). Só a confirmação do aluno no fluxo normal grava a revisão FSRS. Sem card, o diretor pode oferecer a próxima cena como prática; o jogo não cria card nem converte êxito narrativo em nota.
- **Direitos.** Textos, traduções e roteiros abaixo foram escritos para o jogo. Para mídia, aprovar por peça e faixa (`ChallengeMedia`, CH-3 e D-78). Registrar origem, título, autoria, licença ou autorização, data de verificação, adaptações, crédito e hash dos bytes se houver cópia local. Conferir redistribuição, uso pretendido e condições de edição. Embed autorizado, se houver, é só para o site online. Licença pendente, faixa inacessível ou uso sem permissão seleciona a forma local. Os exemplos já podem ser lidos como texto e os roteiros aguardam autorização e produção.

## 1. Ler bilhete · `leitura`

- **Verbo e decisão.** Ler o aviso na porta e abrir a caixa de retiradas. A de devoluções é parecida. O aviso e os rótulos indicam funções diferentes. O papel já contém toda a informação (`check: choice`).
- **Efeito e feedback.** A caixa certa entrega o pacote endereçado ao jogador e grava a retirada. Na outra, há apenas itens a devolver. O diário mantém as duas etiquetas e permite conferir de novo.
- **Pistas.** 1 Ver o aviso na porta. 2 Realçar o trecho que descreve as duas caixas ou glossar o rótulo sob demanda. 3 A indicação aponta a caixa e o jogador recolhe o pacote.
- **Texto offline.** Aviso e etiquetas impressos na cena, selecionáveis em painel de texto mesmo sem imagem, voz ou IA. Uma tentativa de leitura permanece `read`. Tocar a caixa depois de ela ser apontada conclui sem evidência.
- **Revisão e direitos.** Recuperar *Abholung*, *à retirer* ou *paket* ao recolher outro pacote com rótulo diferente. Usar tipografia da cena e texto próprio; fotografia de placa, captura ou iconografia externa exige autorização e crédito compatíveis com a distribuição.

| Variante | Aviso e rótulos | Ação aceita |
|---|---|---|
| de A1 | „Pakete hier abholen. Bücher dort zurückgeben.“ (*Retire os pacotes aqui. Devolva os livros ali.*) Rótulos `Pakete` / `Bücher` (*pacotes* / *livros*). | Abrir a caixa `Pakete`. |
| de B1 | „Wer ein Paket abholt, schaut bitte in die Kiste mit den Namenszetteln. Die andere ist für Rückgaben.“ | Escolher a caixa com nomes, em vez da caixa `Rückgaben`. |
| fr A1 | « Les colis sont ici. Les retours sont là. » (*Os pacotes estão aqui. As devoluções estão ali.*) Rótulos `Colis` / `Retours` (*pacotes* / *devoluções*). | Abrir `Colis`. |
| fr B1 | « Les colis à retirer sont dans la caisse où figurent les noms. L’autre sert aux retours. » | Escolher a caixa com nomes, em vez de `Retours`. |
| tr A0 | « Paket burada. » (*O pacote está aqui.*) `Paket` com ícone de pacote e `İade` com ícone de devolução; a instrução em português pede para buscar seu pacote. | Associar `Paket` ao rótulo e tocar na caixa. Se a pessoa seguir só a indicação do ícone, registrar o gesto. |
| tr A1 | « Paketler bu kutuda. İade kutusu kapının yanında. » (*Os pacotes estão nesta caixa. A caixa de devoluções está ao lado da porta.*) Rótulos `Paket` / `İade` (*pacote* / *devolução*). | Abrir `Paket`. |
| tr B1 | « Paketinizi almaya geldiyseniz üzerinde isimlerin yazılı olduğu kutuya bakın. Öteki kutu iadeler için. » | Escolher a caixa com nomes, em vez de `İade`. |

## 2. Ouvir recado · `audio`

- **Verbo e decisão.** Levar um bilhete ao balcão certo no sebo. Ao entrar, dois balcões parecem servir. A fala indica qual recebe o bilhete (`check: choice`). Pode chegar por qualquer percurso.
- **Efeito e feedback.** O balcão certo recebe o bilhete e libera a consulta à pasta de encomendas. No outro, o bilhete fica com o jogador e o atendente sugere ouvir a indicação outra vez.
- **Pistas.** 1 Lembrar que alguém precisa receber o bilhete. 2 Repetir o trecho da direção, com opção de texto e glosa da palavra de posição. 3 Mostrar a indicação no painel do sebo e seguir até o balcão.
- **Texto offline.** Transcrição local em formato de recado com a mesma direção e os mesmos balcões. Se a pessoa decidir pela transcrição sem ter visto a resposta, a prova disponível é `read`. Se usou legenda na tentativa de escuta ou apoio que revelou parte do alvo, registrar `read` assistida quando ainda houver interpretação. Chegar só seguindo alguém não mede escuta.
- **Revisão e direitos.** Usar *rechts*, *à droite* ou *sağa* numa orientação a outro ponto da mesma rua. Gravação original precisa de autorização do falante e do roteiro. Velocidade reduzida, transcrição e recorte entram na autorização pertinente. Se houver voz sintética, conferir direitos da voz e dos arquivos entregues.

| Variante | Fala ou recado local | Ação aceita |
|---|---|---|
| de A1 | „Gleich rechts ist ein Tresen. Geben Sie dort den Zettel ab.“ (*Logo à direita há um balcão. Entregue o bilhete lá.*) | Entregar no balcão à direita de quem entra. |
| de B1 | „Den Zettel geben Sie am Tresen rechts vom Eingang ab. Links können Sie nur bezahlen.“ | Entregar à direita, mesmo se passar antes pelo caixa. |
| fr A1 | « Entrez. Laissez le mot au comptoir à droite. » (*Entre. Deixe o bilhete no balcão à direita.*) | Entregar à direita de quem entra. |
| fr B1 | « Pour déposer le mot, adressez-vous au comptoir à droite en entrant. Celui de gauche, c’est la caisse. » | Entregar à direita, mesmo se passar antes pelo caixa. |
| tr A0 | « İçeri girin. Sağa dönün. » (*Entrem. Virem à direita.*) Áudio lento e dois ícones de direção; o diário explica em português o que entregar. | Levar o bilhete ao balcão à direita. Se só seguir o gesto do atendente, houve orientação, sem prova de escuta. |
| tr A1 | « İçeri girin. Notu sağdaki tezgâha bırakın. » (*Entrem. Deixem o bilhete no balcão à direita.*) | Entregar à direita de quem entra. |
| tr B1 | « Notu bırakmak için içeri girince sağdaki tezgâha gidin. Soldaki sadece ödeme için. » | Entregar à direita, mesmo se passar antes pelo caixa. |

## 3. Ver e conferir · `video_curto`

- **Verbo e decisão.** Comparar o aviso da manhã de Frau Yilmaz, „Abholung am Tisch.“ (*Retirada na mesa.*), com um clipe posterior na banca. No clipe, Herr Meier tira a bandeja de envelopes da mesa e a leva para seu balcão. Diz „Ab jetzt bei mir.“ (*A partir de agora, comigo.*) A hora de jogo no cabeçalho indica qual aviso vale. Mesa e balcão seguem visíveis e consultáveis (`check: choice`).
- **Efeito e feedback.** Confirmar o balcão altera o ponto de retirada no diário e permite recolher o envelope. Na mesa só ficou o aviso antigo e a marca da bandeja. A bandeja no balcão confirma a informação.
- **Pistas.** 1 Ver quando cada recado foi deixado. 2 Repetir o final ou explicar *ab jetzt*. 3 Meio de retirar indicado no diário, com o destino já marcado.
- **Texto offline.** Registro com dois trechos na ordem original: aviso da manhã e, depois, descrição da bandeja saindo da mesa para o balcão, com a fala de Meier transcrita. O jogador ainda escolhe qual indicação vale. A descrição local e a comparação com o aviso medem `read`. Na forma em vídeo, só há `listen` se a fala de vigência for necessária e compreendida, por exemplo quando o mesmo movimento visual também pode ser preparação para o dia seguinte. Escolher só pelo movimento conclui o ato mecânico. Legenda com o alvo muda a forma e a qualificação.
- **Revisão e direitos.** Reencontrar *ab jetzt* num aviso que muda a fila depois de uma pausa. O exemplo é um roteiro próprio. Vídeo futuro só com autorização de imagem, voz e trilhas; corte, legenda e sincronização verificados por peça. O roteiro local continua disponível se uma faixa ficar de fora.

## 4. Pedir em voz · `dialogo_voz`

- **Verbo e decisão.** Pedir que o livreiro reserve um postal específico até amanhã. O jogador escolhe qual exemplar e confirma o prazo com a pessoa. O corretor determinístico procura pedido de reserva, referência ao postal apontado ou nomeado e prazo. Registra paráfrases curadas no `check: phrase`. Aceitar elipse quando um turno anterior já fixa o referente. Se a intenção for ambígua, a pessoa pergunta pelo que falta antes de gravar o combinado.
- **Efeito e feedback.** O postal escolhido sai da oferta geral e aparece separado no balcão, com a janela no diário. A remarcação ou liberação é explícita, sem penalidade por ausência. No alemão, Brandt confirma „Bis morgen, ist gut.“ (*Até amanhã, combinado.*) Se faltar o prazo, pergunta „Bis wann?“ (*Até quando?*)
- **Pistas.** 1 Lembrar qual postal pedir e para quando. 2 Repetir a pergunta do NPC ou glossar a expressão de prazo. 3 Oferecer frase-modelo ou apontar o postal e escolher a janela no balcão.
- **Texto offline.** Perguntas do NPC e caixa para digitar, com as mesmas intenções, frase ou elipse conforme a variante. Se o reconhecedor falhar, mostrar a transcrição editável. Uma resposta completada ou refeita por digitação é `write` com `modalityPlanned: speak`. Negar microfone ou editar a transcrição não dá nota de pronúncia. Escolher postal e prazo por gesto é uma reserva sem evento avaliado.
- **Revisão e direitos.** Pedir que guardem outro objeto numa nova visita, recuperando *zurücklegen*, *mettre de côté* ou *ayırmak*. Voz de NPC precisa de autorização por voz e uso. Gravação da fala do aluno é entrada consentida do turno, fora do catálogo de mídia e da memória do NPC.

| Variante | Um pedido aceito | Outra forma aceita |
|---|---|---|
| de A1 | „Die Karte hier, bitte bis morgen.“ (*Este postal aqui, até amanhã, por favor.*) | Apontar e dizer „Können Sie die bis morgen zurücklegen?“ (*Pode guardar esta até amanhã?*) |
| de B1 | „Könnten Sie mir die Karte mit dem Münster bis morgen zurücklegen?“ | „Ich hole sie morgen ab. Können Sie sie mir so lange aufheben?“ com postal já identificado. |
| fr A1 | « Cette carte, s’il vous plaît. Jusqu’à demain. » (*Este postal, por favor. Até amanhã.*) | Confirmar o referente apontando. Se houver dúvida entre reserva e entrega, responder à pergunta sobre retirada. |
| fr B1 | « Vous pourriez me mettre cette carte de côté jusqu’à demain ? » | « Je repasse demain. Vous pouvez me la garder d’ici là ? » com postal já identificado. |
| tr A0 | « Bu kart, lütfen. » (*Este postal, por favor.*) À pergunta « Ne zamana kadar? » (*Até quando?*), « Yarına kadar. » (*Até amanhã.*) Apoio de frase e ícones. | Mostrar o postal e apontar o dia quando Elif confirmar o pedido. |
| tr A1 | « Bu kartı yarına kadar ayırır mısınız? » (*Pode separar este postal até amanhã?*) | Com o postal indicado, « Yarın alacağım. Ayırır mısınız? » (*Vou buscar amanhã. Pode separar?*) |
| tr B1 | « Bu kartı yarına kadar benim için ayırabilir misiniz? Yarın gelip alırım. » | Com referente já fixado, « Yarın uğrayacağım, o zamana kadar ayırabilir misiniz? » |

## 5. Remontar bilhete · `reconstrucao_frase`

- **Verbo e decisão.** Juntar uma instrução rasgada para saber onde deixar o envelope por dentro do sebo. As tiras têm fragmentos úteis; a bandeja da porta e a mesa oferecem lugares plausíveis. A bandeja fica do lado de dentro, ao lado da porta. O jogador pode completar a linha e seguir a instrução ou indicar o lugar identificável nela (`check: phrase` ou `choice` conforme a forma).
- **Efeito e feedback.** O envelope entra na bandeja de entrada e fica disponível ao atendente que volta. Na mesa, continua com o jogador; o diário diz “Ainda não foi entregue”. Nenhuma mudança no estoque antes de depositar.
- **Pistas.** 1 Lembrar para que serve o bilhete. 2 Separar o fragmento que indica lugar, ou explicar a expressão de posição. 3 Mostrar o bilhete montado e oferecer depositar na bandeja.
- **Texto offline.** Tiras em botões de texto e campo de digitação local. As duas ordens naturais que dão a mesma instrução valem quando os fragmentos permitem. Tocar no lugar após ler mede `read`. Escrever ou ordenar uma frase exige `write` apenas quando a forma pede reconstrução linguística efetiva; casar bordas ou copiar o bilhete montado não prova produção.
- **Revisão e direitos.** Voltar a usar *neben*, *à côté de* ou *yanında* noutra entrega com disposição diferente. Bilhete e tiras autorais. Se a interface usar digitalização, fonte manuscrita ou textura externa, conferir licença para recorte e inclusão no pacote.

| Variante | Tiras (a barra indica corte) | Solução de jogo |
|---|---|---|
| de A1 | „Den Umschlag / bitte / neben die Tür legen.“ (*Deixe o envelope ao lado da porta, por favor.*) | Remontar e depositar na bandeja. `Bitte den Umschlag neben die Tür legen` também vale. |
| de B1 | „Falls ich noch nicht da bin, / legen Sie den Umschlag neben die Tür. / Auf dem Tisch wird er leicht übersehen.“ | A observação sobre a mesa pode vir antes das duas tiras da instrução. |
| fr A1 | « Mettez / l’enveloppe / à côté de la porte. » (*Coloque o envelope ao lado da porta.*) | Remontar ou indicar a bandeja pelo trecho de posição. |
| fr B1 | « Si je suis déjà parti, / laissez l’enveloppe à côté de la porte. / Sur la table, je risque de ne pas la voir. » | A observação sobre a mesa pode preceder a instrução. Vale qualquer ordem que conserve o sentido e o depósito. |
| tr A0 | « Zarf / kapının yanına, / lütfen. » (*O envelope ao lado da porta, por favor.*) Ícones de envelope e porta e instrução de ação em português. | Encaixar as tiras ou tocar no destino interpretado com os apoios. |
| tr A1 | « Zarfı / kapının yanına / bırakın. » (*Deixem o envelope ao lado da porta.*) | `Kapının yanına zarfı bırakın` também vale. |
| tr B1 | « Ben dönmeden gelirseniz / zarfı kapının yanına bırakın. / Masanın üstünde kalırsa gözümden kaçabilir. » | Aceitar ordem que preserve o aviso e a referência. A bandeja ao lado da porta continua sendo o destino. |

## 6. Cruzar pistas · `deducao`

- **Verbo e decisão.** Formular e testar uma hipótese sobre qual caixa guarda a peça de reserva. Em [Postais na banca](missao-multirrota-exemplo.md), um bilhete diz com o que guardaram o prendedor e outro registro identifica o conteúdo de cada caixa. O jogador escolhe uma caixa ou revê a hipótese (`check: choice` com referências aos fatos da cena).
- **Efeito e feedback.** A reserva é retirada da caixa certa e a localização de reposição entra no diário. Na outra, a pessoa vê as xícaras e pode voltar às duas pistas. O comando continua disponível sem custo de tentativa.
- **Pistas.** 1 Rever o bilhete e as etiquetas. 2 Destacar o trecho sobre o conteúdo de cada caixa, com glosa a pedido. 3 Apontar a caixa certa e orientar a retirada.
- **Texto offline.** Ambas as pistas, inclusive os descritores das caixas, vêm em texto local. Resposta que depende da leitura gera `read`; se o lugar já foi indicado ou o jogador chegou só por tentativa mecânica, registrar conclusão sem evidência avaliada.
- **Revisão e direitos.** Cruzar o novo par aviso/etiqueta quando chegar outro tipo de material à banca. Reusar um alvo simples, como *bei* com valor de localização. Bilhetes inventados. Qualquer foto ou voz usada para portar uma pista precisa dos próprios direitos e de equivalente textual.

## 7. Escolher peça · `escolha_item`

- **Verbo e decisão.** Separar um envelope para devolver um postal no sebo de Brandt. O pedido é „Eine feste Hülle, bitte. Die Karte soll flach bleiben.“ (*Uma capa rígida, por favor. O postal precisa ficar plano.*) Dois modelos da mesma cor têm etiquetas `feste Pappe` e `weiches Papier` (*papelão firme* e *papel macio*). O painel permite comparar material e uso (`check: choice`).
- **Efeito e feedback.** O modelo firme protege o postal na bandeja e conclui a preparação. O outro dobra junto com o cartão no teste a seco. A simulação de encaixe precede qualquer consumo.
- **Pistas.** 1 Rever o que precisa ficar plano. 2 Comparar o material das etiquetas ou glossar *fest*. 3 O livreiro aponta a capa e o jogador acondiciona o postal.
- **Texto offline.** Pedido e descrições impressos, com seleção local por rótulo. A evidência dessa forma é `read`, independente ou assistida conforme os apoios. A confirmação depois de o modelo ser apontado apenas acondiciona o postal.
- **Revisão e direitos.** Reencontrar *fest* em uma escolha entre papel comum e uma base firme, com visual diferente. Rótulos e desenho de papelaria autorais. Imagem de produto externo precisa de direitos para uso, cópia e adaptações escolhidas.

## 8. Planejar compras · `planejamento`

- **Verbo e decisão.** Decidir o que comprar, de quem e em que ordem. Para embalar uma pequena mostra, buscar um envelope firme, uma etiqueta legível e algo que prenda sem furar. A compra sai de um adiantamento da encomenda, dentro de um limite visível. As bancas e o sebo são os mesmos do piloto. A agenda abaixo são janelas de retirada fictícias, sinalizadas no pedido (`check: plan`).
- **Material local.** Pedido „Eine feste Hülle, ein Schild und etwas zum Festklemmen. Bitte keine Nadeln.“ (*Uma capa rígida, uma etiqueta e algo para prender. Sem alfinetes, por favor.*) O diário guarda o teto, as etiquetas, a hora de jogo atual e o tempo de deslocamento.

| Fornecedor | Escolhas no painel | Janela deste pedido |
|---|---|---|
| Frau Yilmaz | `Schild` (*etiqueta*) ou `leeres Blatt` (*folha em branco*) | Até o fim do primeiro turno |
| Herr Meier | `Holzklammer` (*prendedor de madeira*), `Metallklammer` (*de metal*) ou `Nadeln` (*alfinetes*) | Antes da pausa, podendo remarcar |
| Herr Brandt | `feste Hülle` (*capa rígida*) ou `dünne Tüte` (*saquinho fino*) | Depois da pausa |

- **Regra e efeito.** Na amostra, as janelas de Meier e Yilmaz se sobrepõem e há tempo para as duas ordens de retirada. Brandt vem por último. Com o prendedor de madeira, o gasto fica abaixo do teto; com o de metal, cabe no limite e ele é reutilizável. O plano projeta preços e chegada de forma determinística. Só um plano válido confirmado reserva os itens no pedido. A retirada efetiva aplica o débito dentro do adiantamento. Cotações e janelas são dados de cenário para curadoria. Se faltar item ou a janela mudar, replanejar o que resta mantendo recibos dos itens já retirados. Sem possibilidade de seguir o plano original, o balcão da banca guarda o equivalente do pedido para retirada assistida.
- **Feedback.** Mostrar qual requisito falhou. Exemplo: “Os alfinetes furam o postal. Escolha outra forma de prender.” Fora da janela: “O sebo ainda não recebe este pedido. Pode deixar essa retirada por último.” Rever o plano sem débito novo.
- **Pistas.** 1 Consultar o pedido junto ao quadro. 2 Realçar a primeira janela que conflita ou glossar *festklemmen*. 3 Oferecer uma ordem praticável e confirmar a reserva com ajuda.
- **Texto offline.** Pedido, cotações, prazos e orçamento local, com lista ordenável e cálculo puro. Medir `read` se o plano depende da interpretação de texto; montar só pelos números é ação de planejamento, sem alegação de leitura. Confirmar plano pronto após a solução é conclusão.
- **Revisão e direitos.** Recuperar *bis* numa encomenda com ordem e estoque diferentes. Listas e preços são ficção autoral. Se o quadro usar material factual ou foto, registrar fonte, data e direitos da reprodução, além de escrever a alternativa local.

## Antipadrões rejeitados

| Antipadrão | Motivo e correção |
|---|---|
| Traduzir cinco palavras para abrir a caixa | A tradução funciona como senha arbitrária. A etiqueta serve para distinguir a caixa certa. |
| Perguntar o gênero de *Klammer* antes de vender a peça | O gênero não interfere na compra. Fecha-se a venda pelo item e preço apresentados; a língua pode servir para identificar uma peça sob encomenda. |
| Vídeo ornamental seguido de pergunta sobre detalhe | O clipe ocupa tempo e mídia sem orientar a ação. Use um relato que mudou e permita confrontar as duas informações. |
| Cobrar uma tentativa por microfone recusado ou erro de IA | A indisponibilidade do canal nada diz sobre a língua do jogador. Retomar por texto sem registrar falha de competência. |
| Somar XP por comprar, aceitar solução ou repetir resposta vista | Faz o recibo do mundo parecer prova de aprendizagem. Um estímulo novo pode testar recuperação em sessão futura. |
| Exigir a única frase do gabarito ou uma imagem impossível de distinguir em texto | Bloqueia paráfrases, acessibilidade e uso offline. Definir decisões aceitas e tornar todos os atributos relevantes legíveis. |
| Apontar a resposta automaticamente e contar o clique como compreensão | A ação ainda conclui a cena. A qualificação correta é solução entregue. |
| Empréstimo de mídia com licença “a confirmar” | O texto já tem a informação exigida. A mídia só entra depois da aprovação do uso e das faixas. |

### Handoff

Para a r5r5t6, ler a missão com as fichas 1 e 6 e percorrer os cenários do fixture. A curadoria ainda precisa ouvir a cadência de alemão, francês e turco, verificar a carga dos exemplos A0/A1 com quem começa do zero e aprovar direitos por peça antes de trocar texto por mídia. [Missão multirrota](missao-multirrota-exemplo.md)
