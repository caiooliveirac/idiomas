# W24 · Um banco na praça

**RPG-23 · Ficção ambientada em Freiburg.** Proposta para curadoria do Caio. Título, nomes, falas e ritmo são provisórios. A implementação espera a revisão do design.

Quando a feira começa a guardar as caixas, a cadela de Herr Meier para no mesmo banco. Meier costuma dizer que a volta termina ali. Um dia ele chega sem a cadela e deixa o lugar ao lado livre. Quando voltam a sair juntos, é o jogador quem pode propor onde a volta termina.

A história usa a Münsterplatz, a banca de Frau Yilmaz, a banca vizinha de Herr Meier, o quadro de recados e a moradia simples do recorte. As bancas vêm da [cadeia-piloto](cadeia-piloto-complemento.md#6-npcs-da-cadeia), e o quadro vem do [exemplo multirrota](contratos-multirrota-vinculos.md). A proposta dá a Meier, já vizinho de banca, o papel de vizinho do jogador e responsável pelo cão. A ligação com a bíblia de conteúdo fica para a integração quando ela estiver disponível. O atendimento acontece numa passagem textual na própria cena. O mercado na Münsterplatz e os Bächle têm lastro local. O banco, a casa, os recados, os personagens e seus acontecimentos pertencem à ficção. [Münstermarkt](https://visit.freiburg.de/muenstermarkt) · [Bächle de Freiburg](https://visit.freiburg.de/freiburger-baechle)

## Quem mora aqui

| | Flocke, a cadela (`cao-fixture`) | Herr Meier, o vizinho (`vizinho-fixture`) |
|---|---|---|
| Rotina | Descansa em casa durante o movimento da feira. Quando Meier fecha a banca, costuma dar uma volta curta com ele pela borda da praça. | Abre a banca ao lado de Frau Yilmaz. Guarda encomendas dela quando combina, fecha a sua e faz a volta com Flocke. Fora da feira, deixa recados no quadro para resolver entregas. |
| Preferências e objetivos próprios | Gosta do canto sossegado do banco e de parar para farejar. Diante do movimento das bancas, procura espaço. Sua iniciativa é escolher onde parar e quando voltar para casa. | Gosta de combinar lugar e hora com clareza. Quer fechar a banca a tempo de dar a volta com calma e deixar as retiradas encaminhadas para a próxima abertura. Organiza isso mesmo quando o jogador passa direto. |
| Consentimento, recusa e proposta | Para acompanhar, precisa do aceite do jogador, do acordo de Meier e de se aproximar por vontade própria naquela cena. Voltar para o canto ou deitar encerra a tentativa. Andar até o banco e olhar para trás propõe uma pausa. | Oferece a primeira volta quando termina o turno. Aceita companhia em cada saída. Recusa quando precisa ficar com a banca e propõe o banco para outro momento. Pode oferecer um recado em vez de uma visita. Um limite definitivo encerra o pedido sem reapresentação automática. |
| Memória limitada | Lembra o banco em que parou com o jogador, a manta que usou e o primeiro reencontro de que participou. Mostra isso voltando ao lugar ou se acomodando na manta. | Lembra a primeira volta (ou conversa no banco), a forma de combinar o reencontro e o combinado final. Se teve de recusar um horário, pode lembrar o motivo enquanto for relevante para remarcar. |

Os vínculos começam desligados. Cada lado pode rever o aceite. Convite, acompanhamento e visita têm escolhas próprias. Comprar um item ou dar um presente registra o que aconteceu com o objeto. A relação guarda experiências e combinados. A memória curta da fixture tem teto provisório e deduplica cada lembrança pelo evento de origem. Quando uma lembrança sai por capacidade, o diário conserva fatos do arco e o estado dos pedidos. Conversas, gravações e acertos em alemão ficam fora da memória relacional. [Contratos B-1 a B-4](contratos-multirrota-vinculos.md#4-bond-companion-e-memoryevent--rpg-23-p1)

## Cinco capítulos

Cada capítulo cabe numa sessão e pode parar no meio. Abrir o próximo exige escolher continuar no diário ou na praça. O relógio só avança com ações explícitas de jogo. As falas de exemplo são para A1–A2, com glosa em português. Em A0, a decisão tem ícones e gestos suficientes para o mesmo resultado. Texto local cobre voz ou IA indisponível. O feedback aparece na ação (lugar conferido, recado recebido, encontro marcado). O registro em `de` distingue compreensão, produção e apoio realmente usado. Aceitar uma opção traduzida registra apoio quando houve tentativa. Usar a indicação que já entrega a solução, só comprar ou pular a cena registra apenas o avanço narrativo.

### 1. A volta da banca · `volta-da-banca`

- **Gatilho.** Na primeira conversa com Meier ao fechar a banca, ele pergunta „Kommen Sie mit?“ (*Você vem junto?*). O diário permite abrir a história depois, por iniciativa do jogador, se ele preferir passar direto.
- **Escolha e rotas.** Dar a volta pelo Bächle com os dois, se todos estiverem de acordo, ou encontrar Meier direto no banco. Se Flocke voltar para casa, Meier aponta o banco e faz a conversa ali. Se o jogador preferir só conhecer a praça, o quadro indica o mesmo banco sem ativar companhia.
- **Língua em uso.** „Die Bank ist am Bächle.“ (*O banco fica junto ao canal.*) Identificar o banco entre os lugares de parada orienta o encontro. O gesto de Flocke ou o desenho no quadro também indicam o lugar. Uma escolha errada permite conferir a indicação de novo.
- **O que fica.** O diário registra volta acompanhada ou banco descoberto por conta própria. Meier só comenta a volta se esteve nela. Na próxima abertura voluntária deste arco, o diário leva ao recado de Meier.

### 2. O recado de Meier · `atendimento-imediato`

- **Gatilho.** Numa volta de rotina da cadela com Meier, depois da primeira passagem do jogador pelo banco, Flocke machuca a pata. Ao abrir a cena, o jogador vê o atendimento começar. A ocorrência faz parte do roteiro e independe da rota anterior.
- **Invariante. O atendimento veterinário fictício começa no mesmo passo em que o ferimento aparece.** A transição para `in_care` tem entrada direta, gratuita e local. Nenhuma dependência direta ou indireta de enigma, resposta, idioma, saldo, item, habilidade, consentimento, vínculo, Meier presente, horário, conexão ou relógio rodando. Se o jogador pular o trecho ou sair naquele instante, o mesmo encaminhamento acontece. Ao recarregar antes da confirmação, repetir a transição pela mesma chave. Após a confirmação, abrir com Flocke já em atendimento. A ficção só guarda estados seguros. A transição de cuidado não emite evidência linguística.
- **Escolha e rotas, já com Flocke atendida.** Ouvir Meier na praça ou escolher receber só o recado no diário. Também se pode fechar a cena e seguir o dia. Sem Meier por perto, o diário tem a passagem textual completa.
- **Língua em uso.** O recado de Meier „Ich bin später an der Bank.“ (*Mais tarde estarei no banco.*) serve para localizar Meier, caso o jogador queira conversar. Há texto, glosa e botão para marcar o banco. Nenhum deles aciona o atendimento.
- **O que fica.** O diário guarda o atendimento confirmado uma vez e, se escolhido, o canal do reencontro. Quando o jogador retoma, a passagem de cena informa que Flocke já voltou para casa, acompanhada por Meier. Isso também vale se o jogador encerrar a história aqui. A próxima oferta é só de companhia e conforto.

### 3. Uma manta para a porta · `manta-opcional`

- **Gatilho.** Flocke já está em casa. Meier propõe uma manta para o canto em que ela gosta de deitar quando ele abre a porta. A manta é um objeto de conforto não medicinal. A recuperação segue o roteiro seguro com ou sem a manta. O capítulo usa ficção linguística e nenhum preparo, fórmula, efeito terapêutico ou instrução clínica. Se um conteúdo futuro trouxer fórmula, será identificada como fantasia e usará somente ingredientes inventados.
- **Escolha.** Aceitar, adiar pelo diário ou dispensar a manta e ir ao reencontro. Se escolher buscar, as quatro rotas convergem para a mesma colocação da manta. Todas registram procedência. Cada rota tem mais um efeito concreto.

| Rota | Ação e efeito persistente | Quando a rota falha |
|---|---|---|
| Comprar | Pegar uma manta lisa na banca de Frau Yilmaz. O saldo e o recibo registram uma única compra. | Sem saldo ou banca fechada, consultar a indicação no quadro ou dispensar. |
| Trocar | Oferecer a Frau Yilmaz um postal repetido, se houver um disponível para troca. O postal sai do inventário e a manta de quadrados vem da caixa de trocas. Peças protegidas do mapa ficam fora da troca. | Sem postal ou com recusa, usar a indicação no quadro ou dispensar. |
| Descobrir fornecedor | Ler no quadro que Frau Yilmaz deixou uma manta de amostra na caixa de retiradas da própria banca. Descobrir o ponto de retirada salva o fornecedor no diário. A amostra tem uma faixa azul. A reserva fica acessível com a banca fechada. | Com dificuldade de leitura ou áudio, o diário aponta a caixa livre de custo e dá a indicação completa. |
| Pedir ajuda | Pedir a Meier a manta de casa. Se ele aceitar, ela aparece dobrada na soleira e o combinado de empréstimo fica no diário. A devolução pode ser combinada livremente. | Se Meier recusar, estiver ocupado ou o vínculo estiver desligado, a retirada indicada no quadro e a dispensa continuam disponíveis. |

- **Língua em uso.** „Die Decke liegt in der Abholkiste.“ (*A manta está na caixa de retiradas.*) Ler a indicação distingue as duas caixas. Se pedir ajuda, „Kann ich die Decke ausleihen?“ (*Posso pegar a manta emprestada?*) comunica a Meier que o jogador quer devolvê-la depois. Dá para apontar para a manta e selecionar “Pedir emprestada”, ou usar a indicação completa no diário para seguir pela retirada.
- **O que fica.** O diário conserva a rota e a manta aparece na soleira, ou o capítulo fecha sem manta se o jogador dispensou. O checkpoint de aquisição confirma item, pagamento ou troca e recibo juntos. Flocke volta a descansar perto da porta em qualquer rota. Meier pode então propor um reencontro.

### 4. Onde a gente senta? · `combinar-reencontro`

- **Gatilho.** Ao retornar à praça, pelo diário ou a pé, o jogador pode tratar do plano de reencontro com Meier. Se Flocke estiver em disposição de sair, ela segue até a porta. Se preferir deitar, o lugar da visita muda.
- **Escolha e rotas.** Propor o banco ou propor falar com Meier à porta. Se ele estiver trabalhando, recusa o banco por ora e oferece a porta depois do fechamento. Se o jogador recusar, pode passar pelo banco sozinho, remarcar pelo diário ou ir direto ao encerramento. Se Flocke recusar, vale conversar com Meier ou adiar o passeio.
- **Língua em uso.** „An der Bank oder vor der Tür?“ (*No banco ou na frente da porta?*) A resposta, falada, escrita ou por escolha de lugar, preenche o combinado que os dois veem. Se houver mal-entendido, Meier repete os dois lugares e espera a confirmação, com glosa e marcações à disposição.
- **O que fica.** O diário distingue lugar aceito, proposta remarcada e recusa. Aceite circunstancial nunca autoriza saída futura. O último capítulo abre pelo lugar combinado ou pelo resumo de encerramento, sem janela obrigatória.

### 5. Da próxima vez · `fechar-volta`

- **Gatilho.** Chegar ao encontro escolhido, ou abrir o fechamento pelo diário após recusa ou desativação. Se houver encontro, Meier lembra um detalhe que aconteceu de fato naquele percurso. Flocke pode voltar ao banco ou permanecer em casa por escolha dela.
- **Escolha e rotas.** Se os dois quiserem, combinar que o jogador pode chamar para uma volta curta a partir do banco. Ou deixar o encontro eventual e só se cumprimentar na praça. Quem fechou pelo diário fica com o fim discreto e o ponto da praça conhecido. Se a cadela estiver em casa, a decisão sobre convites futuros cabe à conversa com Meier à porta, com novo assentimento de Flocke a cada saída.
- **Língua em uso.** „Kommen Sie beim nächsten Mal mit?“ (*Você vem junto na próxima vez?*) O jogador pode entender e aceitar, dizer „Lieber spontan.“ (*Prefiro sem combinar.*) ou usar a escolha em português. A resposta define se convites podem aparecer de novo, respeitando as preferências dos dois.
- **O que fica.** O arco termina com convite retomável ou com o banco conhecido e sem novo compromisso. A lembrança da conversa só aparece se ela aconteceu. O próximo gancho, quando houver novo convite autorizado, é uma volta comum, no ritmo da praça. O capítulo ferido acontece uma única vez por arco.

## Ausência, recusa e recarga

O ponto de comparação é o último estado confirmado. Depois de 1, 7 ou 60 dias reais, o mesmo ponto guarda o relógio pausado, o cão e Meier em segurança, capítulo, inventário, memórias, aceites e pedidos. Nenhum estado permite que a ausência real cause morte, sumiço, doença, ferimento ou perda de afeto. O diário oferece um resumo de uma frase e uma ação pelo estado salvo. Os exemplos abaixo usam a mesma pausa após o atendimento, antes da escolha da manta. Uma preferência de horário só pode passar por avanço explícito em sessão. Nesse caso, o pedido oferece remarcação ou alternativa acessível. A retomada não usa cobrança nem contagem regressiva.

| Situação | Estado e retomada esperados |
|---|---|
| 1 dia sem jogar | Mesmo relógio pausado e mesmo checkpoint. Nada se perde. „Flocke ist wieder zu Hause.“ (*Flocke já está em casa.*) Próximo passo no diário: ver ou dispensar a ideia da manta. |
| 7 dias sem jogar | Mesmo relógio pausado, fatos, memórias, itens, convite e resumo do caso de 1 dia. Nenhum prazo vence. |
| 60 dias sem jogar | Mesmo relógio pausado e mesmo resumo. Nada envelhece por data real. O jogador escolhe retomar desse ponto, adiar ou encerrar. |
| Jogador recusa convite | O pedido fica recusado. O aceite geral conserva seu valor até o jogador decidir revogá-lo. Praça, cuidado e caminho pelo diário disponíveis. Um “nunca mais” encerra a proposta e impede novo convite automático equivalente. |
| Recarrega no meio do capítulo | Retomar na versão e no último checkpoint, com o próximo passo concreto. Por exemplo, com a compra gravada e antes da colocação, o diário diz para levar a manta à soleira. Antes de gravar, a compra pode ser refeita. Depois de gravar, o recibo impede novo débito, item ou avanço duplicado. A transição do atendimento segue a regra do capítulo 2. |
| Vínculo desligado nas preferências | Revogar fecha convites e combinados que dependem do aceite e encerra o acompanhamento em segurança, com Flocke em casa ou com Meier. Um atendimento em curso segue até a volta segura prevista. O diário mantém fatos e escolhas, permite consultar o resumo e fechar o arco. A rota pública pelo quadro continua acessível. Reativar pede novo aceite, inclusive de Meier e de Flocke para companhia. |

## Expansões preservadas

| Expansão | Gatilho para voltar ao design | Salvaguardas a preservar |
|---|---|---|
| Romance adulto | Após a revisão do piloto de vizinhança demonstrar convite, recusa e retomada em sessões distintas, com aprovação do Caio. | Somente entre adultos, com trilha própria, aceite explícito de ambos, recusa e revogação a qualquer momento. Amizade e presentes não disparam romance. |
| Família | Após validar retomada longa e cancelamento de combinados no piloto, com revisão do Caio sobre as preferências de convivência. | Adesão separada e reversível. Acordos entre adultos são explícitos, sem punição por ausência ou cobrança afetiva. |
| Filhos | Após revisão específica do Caio sobre representação, proteção e controle de preferências, com garantia de segurança de dependentes em todas as transições. | Adesão separada do jogador, agência e limites apropriados à idade, adulto responsável presente conforme as regras do mundo. Nenhum dano, abandono ou perda por ausência. |

Os três tipos continuam reservados no contrato. Os casos de pausa, recusa e emergência da história estão nos fixtures [do cão](fixtures/bond-cao.exemplo.json) e [do vizinho](fixtures/bond-vizinho.exemplo.json). A simulação da r5r5t6 verifica as transições. Nomes, cadência e naturalidade das falas aguardam curadoria e playtest.
