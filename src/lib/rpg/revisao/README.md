# Encontros de revisão (#325, RPG-09/16)

## Interface com as outras partes da missão 318

- `encontrosPara(lang, queueFor(lang), agoraMs, { nivel, bonds, prov, inv, estado, historico })` só adapta a fila existente: devolve até seis encontros, naquela ordem, sem tocar no card. O chamador fornece os cards **da língua** (o tipo `Card` não contém código de idioma).
- Um encontro contém a chave `cardId:due`, identidade da revisão (vencimento, última revisão e reps), NPC, paradeiro, cena e razões da pontuação. `perfis.ts` é a curadoria de alemão; novas regiões acrescentam seus perfis e modelos de fala.
- Cards nascidos em `addCards(..., 'rpg', 'rpg:item:<id>', lang)` usam `rpg/prov` para recordar onde/quando/com quem o jogador obteve a peça. A posse atual vem de `rpg/inv`; não se presume que um item já consumido continua na bolsa. Também aceitamos cards de leitura, escuta, placas, falas etc.
- A interface em `src/views/rpg/revisao/runtime.ts` exporta `carregarRevisao`, `abrirEncontro`, `pedirPista`, `escolherReconhecimento`, `finalizarEncontro` e `fecharEncontro`. Use-as para encaixar o reencontro em outra história. Nunca crie uma nota ou atualize a agenda na quest: a conclusão chama `rateCard`.
- A memória do vínculo é uma ocorrência no mundo (`pedido-npc:atendido` ou `pedido-npc:reparado`); não contém lema, nota nem estado de memória. Sem novos itens, euros ou XP manual.

## Política pedagógica

| Tentativa | Nota |
|---|---|
| Recuperação lexical correta, sem pista | Good (3) |
| Correta com pista de contexto ou letra, ou reconhecimento correto | Hard (2) |
| Errada ou resposta explicitamente revelada antes de concluir | Again (1) |
| Sair / ouvir / ler / ver solução sem concluir | Sem nota |

Não há Easy automático, comparação por LLM, aproximação de grafias ou avaliação de frases livres. Artigo inicial/caso são opcionais nesta tarefa **lexical**. As formas aceitas são o lema, a forma observada no card (word e marcação única do front) e flexões explicitamente curadas. Caixa, pontuação externa, espaços, ä/ae, ö/oe, ü/ue, ß/ss são tolerados; não aceitamos a remoção arbitrária de acentos. O gabarito e as formas usadas ficam no meta da revisão. A cena se recusa a usar falas/glosas/pistas leves que contenham o alvo ou suas variantes; compostos com o termo dentro contam como vazamento. A única exceção voluntária é o modo de reconhecimento (alternativas só aparecem após opt-in, nunca prova produção; a decisão fica persistida).

`estagio` é uma leitura do log W01: apresentado → compreendido com recuperação assistida/reconhecimento → recuperado com Good independente → automatizado após três recuperações independentes, separadas por ≥24h e com ≥7 dias entre primeira e última. Um Again posterior reinicia essa sequência; nota direta sem prova do modo não certifica independência. Não é outro SRS e não altera nenhum intervalo.

## Limites e persistência

`l-<lang>/rpg/revisao` guarda só uma sessão aberta (cena, identidade, pistas e modo, ou seu recibo) e as chaves dos pedidos vistos no dia de estudo (virada às 4h, como FSRS). Até 3 por NPC por dia (mais restrito que por visita), até 6 no total. Encerrar sem responder registra a exposição à fala já exibida, não agenda. Uma pista com resposta ou alternativas gera exposição adicional às formas que aparecem. O alvo escondido não é contado como palavra vista.

Reentrada preserva fala, pistas e modo, mesmo em outro horário. A entrada digitada ainda não enviada é local ao formulário. O lock por idioma serializa cliques, com Web Locks quando disponível. Antes de concluir, consulta o histórico e o card atual em memória e no store; rejeita card apagado, suspenso, revisado direto ou com identidade alterada. O id do evento review é estável para idioma/card/due. Se o registro da revisão chegou ao log mas a sessão não recebeu o recibo, o feedback é restaurado a partir do evento sem uma segunda nota. O store atual é last-writer-wins, não tem transação entre diário/card/log; não há garantia distribuída contra dois dispositivos independentes offline ou interrupção física no meio das gravações do host. Não se reimplementa o agendamento para reparar esses casos.

As rotinas compartilhadas têm precedência. Hug, Albrecht e Brenner ainda não estão em `ROTINAS`; seus horários de convite locais são provisórios/fictícios e restritos aos lugares das histórias. Sem pessoa ou pista semântica segura, o card fica só em Cards. Idiomas sem curadoria também usam somente Cards. Nada bloqueia a fila direta.
