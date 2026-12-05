# #233 · Conferência dos arcos de Freiburg

Conferência editorial e estrutural do design em [Um banco na praça](../../specs/W24/historia-cao-vizinho.md) e [Três histórias na mesma praça](../../specs/W24/arcos-variedade.md). As transições abaixo foram percorridas no papel. Os fixtures são entradas e expectativas para a simulação da r5r5t6.

| Percurso conferido | Resultado no desenho |
|---|---|
| Pausar no convite da manta e voltar após 1, 7 ou 60 dias. Repetir com o encontro já aceito. | O ponto salvo e o relógio pausado são os mesmos nos três intervalos. O diário mostra o próximo passo. Flocke e Meier ficam em segurança e o pedido conserva o estado. |
| Abrir a ocorrência com saldo zero, sem itens, desafio, idioma, vínculo, Meier presente, conexão ou avanço do relógio. Pular a cena ou recarregar antes ou depois da confirmação. | A entrada direta leva a `in_care` antes de qualquer escolha. A mesma chave confirma o atendimento uma vez. Nenhum débito ou evento de aprendizagem é exigido ou gerado. |
| Escolher compra, troca, descoberta de fornecedor ou pedido de ajuda. Recarregar depois de pagar, antes de levar a manta. Repetir sem recursos ou dispensar a manta. | O checkpoint conserva uma aquisição e um recibo. Cada rota tem procedência e efeito próprios. Há retirada gratuita guiada e saída direta para o reencontro. A volta segura precede todas as rotas. |
| Jogador recusa o convite, Meier recusa o banco ou Flocke se recolhe. Desligar os vínculos durante uma volta. | A recusa preserva as alternativas indicadas. Revogar encerra convites e acompanhamento em segurança e conserva acesso público, memória e fechamento pelo diário. |
| Aceitar o passeio, intercalar a marca e o painel, e tentar ofertar uma nova versão do mistério que troca apenas nomes. | Retomar mantém capítulo e versão sem consumir oferta nova. A repetição ainda cai no mesmo `templateId`. Os finais deixam um combinado, uma legenda e um quadro funcional. |

A checagem local em Python confirmou cinco IDs de capítulo únicos, três arcos com tema, mecânica, objetivo e efeito distintos, quatro rotas de conforto, 13 casos de design adicionais nos dois JSONs e 12 links relativos com destinos existentes. Conferiu também a relação do cão com Meier, a referência compartilhada ao arco, o checkpoint da manta e os campos dos exemplos existentes da r5r5t3. `git diff mission/168 --check` passou.

A primeira passada ligou os capítulos à rotina e aos locais da cadeia-piloto. A revisão distinguiu o checkpoint do atendimento da volta para casa, conferiu que o cartão da investigação continua acessível depois do reparo, e manteve os cenários curtos da r5r5t3 junto às novas expectativas. A localização do Münstermarkt e os Bächle foram conferidos nas fontes oficiais citadas nos arcos.

`VITEST_MAX_WORKERS=2 npm run check && npm run build` passou. A suíte retornou 78 arquivos aprovados, com 971 testes aprovados e 3 ignorados. O build gerou `dist/artifact.html` localmente com 7.615 kB.
