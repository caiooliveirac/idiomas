# Freiburg viva · mapa de execução do RPG

O PR #254 reúne a restauração B 17, a investigação fotográfica e o acesso ao relógio pela banca. No Chromium, a visita a Herr Brandt pelo mapa e a entrega do objeto mudaram a vitrine 3D. O percurso em 390 × 844 passou pela troca de vidro, erro recuperável, ajuda, recarga, bancada offline e segunda visita. Os registros observados foram de leitura assistida em alemão. [PR de integração](https://github.com/caiooliveirac/idiomas/pull/254) · [Praça após a exposição](evidencias/feira-b17/praca.png) · [Bancada](evidencias/feira-b17/oficina-mobile.png) · [Percurso reproduzível](../scripts/world/feira-e2e.mjs)

Auditoria de 4 de dezembro de 2026. O catálogo permanece com 25 idiomas. A cidade-piloto é Freiburg. O próximo destino serve para testar ida e volta com dois perfis linguísticos. O backlog conserva o escopo completo e os critérios de cada ID. A tabela registra o que o jogador consegue fazer, onde foi implementado e qual demonstração ainda falta. [Backlog de produto](rpg-visao-backlog.md) · [Estado do programa](program-state.json)

## O que chega ao jogador

| Versão observada | Experiência | Limite observado |
|---|---|---|
| `main` com #205, #208, #212, #218, #225 e #242 | Em Jogar, Aventura abre o diário. Frau Yilmaz pede um mapa. Dá para comprar, trocar, fazer um favor ou ler o aviso de Brandt, obter fragmentos em alemão e francês, montar o mapa, consultar a bolsa e pedir ajuda. As falas têm versões A0/B1 e áudio. | A mudança de região acontece no diário. O fim anuncia o mapa na parede, mas a casa mobiliável e a rota seguinte ainda precisam existir no mundo. Vários interiores apenas abrem atividades de estudo. |
| `main` com #239 | Na aba Vizinhos, Frau Keller convida para passear com Luna. Recusar, voltar em outro dia jogado e lembrar do encontro têm efeitos no arco. | O corpo do cachorro e os figurantes do W21 são uma frente diferente. Uma agenda completa da vizinhança continua pendente. |
| Branch `rpg/feira-jogavel`, #243–#247 | Duas bancas e personagens fixos na praça. O estojo da bússola B 17 chega com um broche. Comprar o visor custa euros, trocar consome o broche, investigar conserva os dois. Ficha e caderno revelam medida e formato. A oficina combina as peças. Vender, expor e guardar mudam a posse e o reencontro. No arquivo, distinguir a foto anterior ao reparo da cópia invertida reusa o mesmo grafo. | A bússola, seus documentos, a feira e as falas são ficção autoral. A bancada funciona na janela 2D sobre a praça. A qualidade do passeio, da conversa e das escolhas exige observação humana. |
| `main` com #250 | Na Aventura, Brandt quer restaurar um relógio cuco. O original, a réplica e a peça simples permitem destinos diferentes. A estante mostra procedência, quatro habilidades abrem opções e o Weihnachtsmarkt oferece reprise. | A ligação física da banca ao seletor e à encomenda da bússola pertence à integração atual. Verificar a leitura dos saves de ambas as versões. |
| `main` com #249 e #251 | O mundo oferece conversa livre com personas via URL assinada. A Aventura reúne os capítulos num registro de pacotes e mantém abas independentes. | O teste editorial de #249 usa simulação. A fala da B 17 e a conta comercial precisam de verificação em telefone. [Conversa e avaliação](voz-conversa.md) |
| Branch `mission/122`, PR #237 | Streaming, portais e região francesa em revisão. | A transição física entre dois países ainda depende dessa integração. |

**Duas falhas encontradas na base** afetam o resultado que o jogador leva consigo. Aventura registrava seleção por botão como fala ou escrita conforme o verbo do roteiro. Também salvava bolsa e passo em documentos separados com atraso. A branch da bússola classifica a ação observada, mantém ajuda e tentativa no desafio e grava bolsa, procedência e diários juntos em `rpg/aventura`. Os registros antigos são lidos na migração. Verificar resposta errada, tradução, recarga, falha de gravação e ação concorrente antes do merge. [Aventura](../src/views/rpg/Adventure.tsx) · [Persistência](../src/lib/rpg/save.ts) · [Testes de retomada](../src/lib/rpg/save.test.ts)

## Missões, contratos e convergência

- **#168** encerra pesquisa em `mission/168` pelo #248. O inventário contou 20 partes integradas. A reorganização retirou 34 partes obsoletas da fila. Seis partes antigas já estavam em execução além do fechamento. O material preserva fontes, exemplos de conteúdo e fixtures. O código jogável parte de `main`. Repetir a bíblia ou a matriz de contratos ocuparia a mesma frente. [Missão #168](https://github.com/caiooliveirac/idiomas/issues/168) · [Fechamento #248](https://github.com/caiooliveirac/idiomas/issues/248)
- **#137** compara a proposta de Codex no #139 à de Gemini no #140, com síntese posterior. **#122** cuida de regiões em `mission/122`, PR #237. **#141** compara corpos e animações às cegas. A oficina e o enigma aceitam o kit já disponível enquanto essas avaliações avançam. [#137](https://github.com/caiooliveirac/idiomas/issues/137) · [#237](https://github.com/caiooliveirac/idiomas/pull/237) · [#141](https://github.com/caiooliveirac/idiomas/issues/141)
- **Os contratos executáveis** já são `QuestDef`, `QNode`, `Edge`, `Run`, `Inventory`, `CollectionDef`, o identificador do NPC/região e `LearningEvent`. Conteúdo fornece fatos descobertos, alternativas e efeitos. O motor testa pré-condições, consome itens, aplica a chave de operação e só então confirma o estado. A interface lê esse estado. A feira só emite evidência após confirmar a ação. O registro de `StoryPack` do #251 reúne os capítulos e mantém as abas de Aventura independentes. O teste de registro verifica IDs, elenco e alcançabilidade. Os contratos de diretor, perfil de residente e episódio histórico na #168 são propostas. [Motor](../src/lib/rpg/quest.ts) · [Validador](../src/lib/rpg/validate.ts) · [Contratos de referência #235](https://github.com/caiooliveirac/idiomas/pull/235) · [StoryPack #251](https://github.com/caiooliveirac/idiomas/pull/251)
- **Convergência das implementações.** O #250, já na main, acrescentou estados e efeitos a `quest.ts`, `validate.ts`, `save.ts` e à janela Aventura. O seletor Aventura preserva o relógio e a banca oferece a B 17. As duas encomendas devem compartilhar migração, ledger e testes de recarga. A conversa livre do #249 parte do balão de um NPC âncora. Dentro da feira, a conversa sobre o acervo lê o desfecho e marca a ajuda sobre a pista no save. A voz usa o mesmo ID de Brandt. O orçamento financeiro e a memória entre as duas conversas ainda precisam de verificação conjunta. O texto autoral já funciona offline. D-90 contabiliza caracteres de TTS novo, o Scribe da bússola reserva segundos de áudio recebido e o #249 reserva minutos de sessão ConvAI. Cada provedor e unidade devem ser medidos separadamente antes de estabelecer um teto financeiro do conjunto. [Relógio #250](https://github.com/caiooliveirac/idiomas/pull/250) · [Voz #249](https://github.com/caiooliveirac/idiomas/pull/249)

## Requisitos e responsáveis

Os números sem prefixo na primeira coluna são IDs **RPG**. A numeração canônica de 16 a 21 segue o #216. AD-16 continua em 16/17, AD-17 em 18/19/21, AD-18 em 19, AD-19 em 16/17/20 e AD-20 em 20. Permanecem os critérios herdados por aquisição, recuperação de item, pistas, travessia interrompida, fabricação e utilidade das habilidades. [Concordância de todos os critérios, #216](https://github.com/caiooliveirac/idiomas/pull/216)

| ID | Estado e efeito atual | Frente responsável e próximo aceite |
|---|---|---|
| 01 | Em desenvolvimento. O grafo, inventário, evidência W01 e persistência já executam as duas encomendas. | Integração, #243/#244/#247. Confirmar a migração dos saves dos PRs concorrentes. |
| 02 | Em desenvolvimento. Altstadt tem navegação e colisões. Bancas, Bächle e silhueta do Münster entram na praça da branch. | Mundo 3D, W21/#246 e #122. Reconhecer os marcos sem legenda, alcançar oficinas e medir aparelho físico. |
| 03 | Em desenvolvimento. Brandt e Meier têm pontos de retorno. W06 guarda relação e #239 lembra encontros. | Simulação, W06/W21/#246. Mudar hora e voltar à oficina, encontrar o profissional ou sua alternativa. |
| 04 | Em desenvolvimento. Banca de peças negocia e a oficina restaura. | Economia e UI, #244/#246. Demonstrar também mecânicas diferentes em farmácia e restaurante. |
| 05 | Em desenvolvimento. TTS D-90, microfone e texto com Brandt. Scribe testado com tráfego simulado. A conversa livre D-93 usa o SDK no site e cinco personas. | Voz, #245/#249. Medir do fim da fala ao primeiro som, custo real, interrupção, repetição e sotaque em celular. |
| 06 | Em desenvolvimento. Euro, compra, troca e operação idempotente D-91. A rota gratuita funciona sem saldo. | Economia, #205/#244. Demonstrar encomenda e gasto útil em outra sessão. |
| 07 | Em desenvolvimento. W08 mostra Base/Job e atributos. A bancada de #253 permite examinar, negociar, guardar e revender achados. Avaliação, Investigação e Barganha mudam informação ou preço. | Progressão, W08/#250/#253. Observar o efeito do equipamento e dos três modelos de ofício com um jogador. |
| 08 | Em desenvolvimento. Há missões W06/W08, o piloto do mapa e o relógio na main, mais dois grafos da feira na branch. | Quests, #244. Jogar os três grafos pelo mundo, com desfecho observável e retorno. |
| 09 | Em desenvolvimento. Ajuda, erro e seleção têm registro separado na branch. W01/FSRS/CEFR permanecem autoridades por idioma. | Pedagogia, #247. Revisar eventos após recarga e recuperar o conteúdo posteriormente em outro contexto. |
| 10 | Pendente. W09 escolhe estudo, W06 dirige cenários. #193 estudou provedores e limites. | Diretor, W09/#193. Gerar duas propostas por interesse, validá-las e oferecer caminho offline. |
| 11 | Em desenvolvimento. A feira altera bancas, atividades e a exposição no mundo. | Calendário e cidade, #246/#250. Demonstrar troca de rotinas, mercadoria e visitantes no mesmo mapa. |
| 12 | Adiada até validar o ciclo de compra e restauração. A aba Casa de #250 oferece estante, ainda sem gestão imobiliária. | Economia e patrimônio, #168/#250. Comparar dois negócios antes de escolher o primeiro imóvel administrável. |
| 13 | Em desenvolvimento. Falas autorais A0/B1 e exemplos por profissão. #249 tem avaliação automatizada. | Editorial e voz, #218/#245/#249. Ouvir repetição, intenção, pronúncia e fatos com falante competente. |
| 14 | Pendente em C3. A automação percorre interfaces e falhas. | QA e Caio, #168. Observar fluente e aprendiz, no telefone real, escolhendo e justificando rotas. |
| 15 | Em desenvolvimento. `mission/122` oferece catálogo, manifesto de região e portais. | Viagens, #122/#237. Plugar outra encomenda regional por dados e voltar com o mesmo inventário em C4. |
| 16 | Em desenvolvimento. Catálogo, bolsa e ledger reais. A bússola registra a primeira aquisição por ID, o relógio já expõe lembranças na estante. | Inventário, #244/#250. Testar procedência de várias unidades, seleção na estante e recuperação de item crítico. |
| 17 | Em desenvolvimento. O mapa monta fragmentos. A restauração combina corpo e vidro por receita atômica. | Itens e fabricação, #201/#244. Completar conjunto local de três peças e coleção de duas regiões, com pistas das lacunas. |
| 18 | Em desenvolvimento. Validador explora estados, ausências e perda. Diário tem ajuda e checkpoints. | Quests e persistência, #190/#244. Reabrir após falha escrita/rede e verificar recuperação sem segundo pagamento. |
| 19 | Em desenvolvimento. Piloto passa DE → FR → DE no diário com perfil por língua. | Viagens, #205/#237. Transferir a posição ao portal físico e interromper o retorno sem perder nem cobrar item. |
| 20 | Em desenvolvimento. Escolha de material, dedução por foto e encomenda. #236 já pesquisou padrões de exploração. | Conteúdo e economia, #236/#244. Comparar os três modelos de ofício de #253 em jogo antes de fechar classes. Coleções e negócios seguem em validação. |
| 21 | Em desenvolvimento. Variantes A0/B1 preservam o mesmo problema. O gerador de histórias ainda é proposta. | Diretor e pedagogia, #193/#247. Rejeitar proposta inválida e repetir a aventura com dois perfis linguísticos diferentes. |
| 22 | Em desenvolvimento. Compra, broche e investigação deixam saldos diferentes. Vender, expor e guardar deixam memórias diferentes. | Quests, #244/#250. Confirmar cada desfecho ao reencontrar o NPC, inclusive com ajuda ou sem dinheiro. |
| 23 | Em desenvolvimento. O arco jogável Frau Keller/Luna inclui convite, recusa e retorno. | Relacionamentos, #239. Ver companhia no mundo e continuidade sem penalidade por ausência. Família e romance aguardam playtest do arco. |
| 24 | Em desenvolvimento. Piloto traz 11 desafios DE/FR, a feira acrescenta leitura de evidências visuais. | Pedagogia, #209/#218/#247. Mostrar o que houve de escuta, leitura, seleção ou produção em cada registro. |
| 25 | Em desenvolvimento. O mistério do pão em #256 abre três capítulos em dias jogados. O diário mostra os fios soltos e a escolha de cada capítulo afeta as rotas seguintes. Luna, mapa e bússola oferecem outras motivações. | Narrativa e diretor, #239/#244/#256/#193. Testar variedade e continuidade em três sessões. |
| 26 | Em desenvolvimento. A branch ativa a feira local. #250 já implementa janela e reprise do Weihnachtsmarkt no diário. | Calendário, #207/#250. Abrir, encerrar e repetir dois eventos por dados, inclusive uma interrupção recuperável. |
| 27 | Em desenvolvimento. O mistério do pão usa as marcas históricas do Münster em uma investigação contemporânea. #203 curou fontes de 1120 e 1845. | Conteúdo histórico, #203/#256. O capítulo ferroviário ainda exige linha do tempo própria e volta à cidade atual. |
| 28 | Em desenvolvimento. Keller convida e lembra da recusa. Brandt lembra o destino do objeto. | Simulação e vínculos, #239/#244. Dois NPCs precisam negociar um compromisso com recusa e reparação possíveis. |
| 29 | Em desenvolvimento. IDs, pontos fixos e voz de Brandt/Meier. W21 oferece variação visual. | Simulação, #222/#246 e arte #141. Testar residente persistente e visitante temporário com fallback se a agenda mudar. |
| 30 | Em desenvolvimento. Brandt responde pelo assunto e pelo objeto. #249 traz personas e avaliação. | Profissões e voz, #219/#245/#249. Validar duas especialidades com ações distintas, fontes datadas e revisão de diálogos. |
| 31 | Em desenvolvimento. #204 levantou tradições. #250 implementa Natal e lembrança com procedência. | Calendário e editorial, #204/#250. Reabrir festa arquivada e recuperar a lembrança após recarga. |

Os 26 pontos da direção criativa também permanecem rastreáveis. As referências DC abaixo usam o estado e a evidência dos RPG-IDs acima.

| Direção | Requisitos que a verificam |
|---|---|
| DC-1 visão, DC-2 pesquisa, DC-3 atividade antes da skill | RPG-07/08/13/14/20/22 e decisões de reuso abaixo |
| DC-4 mundo, DC-5 NPC, DC-6 profissões, DC-7 voz | RPG-02/03/04/05/13/29/30 |
| DC-8 atividades sem combate, DC-9 rotas, DC-10 idiomas, DC-11 coleções | RPG-08/15/16/17/18/19/20/22/24 |
| DC-12 negócios, DC-13 progressão, DC-14 relações, DC-15 eventos | RPG-06/07/11/12/23/25/26/28/31 |
| DC-16 história, DC-17 acontecimentos, DC-18 diretor, DC-19 aprendizagem, DC-20 retomada | RPG-09/10/18/21/24/25/26/27/28 |
| DC-21 equipes, DC-22 reaproveitamento, DC-23 slice, DC-24 verificação, DC-25 continuidade, DC-26 auditoria | RPG-01/02/04/05/08/14/16/17/18/22 e checkpoints desta integração |

### Fronteiras das 15 frentes de trabalho

| Responsável técnico | Arquivos, branch ou PR de referência | Dependência para integrar |
|---|---|---|
| Mundo 3D e assets | W21, `src/lib/world`, `src/views/world3d`, #122/#141/#246 | IDs de estação e orçamento de cena. A arte final pode chegar depois. |
| Simulação e NPCs | W06/W21, `scenario/memory.ts`, `world/fair.ts`, #222/#246 | ID persistente, local e ausência no contexto de quest. |
| Voz e qualidade | W19, `server/tts.mjs`, `server/fairVoice.mjs`, `FairConversation.tsx`, #245/#249 | Persona e estado já gravado. Texto precisa funcionar sem serviço. |
| Inventário e fabricação | Núcleo W24, `rpg/items.ts`, `collections.ts`, #244 | Catálogo e chave estável por aquisição e receita. |
| Economia e patrimônio | W24, operações de `rpg/items.ts`, #205/#244/#250 | Ledger compartilhado e um negócio que justifique o gasto. |
| Quests e investigação | Núcleo W24, `rpg/quest.ts`, `validate.ts`, `fair.ts`, #244 | Conteúdo declarativo executável com ausências e saldo zero. |
| Níveis e reputação | W08, `game/levels.ts`, `skills.ts` no #250 | Duas rotas que demonstrem a utilidade de cada habilidade. |
| Pedagogia adaptativa | W01/W09/W13, `events.ts`, `rpg/curriculum.ts`, #247 | Modalidade realmente observada, perfil por língua e histórico de ajuda. |
| Relacionamentos e projetos | W24, `rpg/bonds.ts`, `luna.ts`, #239 | Dia jogado, consentimento e reencontro no mapa. |
| Calendário e overlays | W21/W24, `world/fair.ts`, `fairScenery.ts`, calendário do #250 | Calendário alimenta a cena e o motor, com reprise. |
| Conteúdo cultural, histórico e profissional | Curadoria W24, `rpg/fair.ts`, personas do #249, #203/#204 | Verificar fontes antes de usar fato real. Texto de ficção identificado. |
| Diretor de missões | W06/W09, `lib/director.ts`, `scenario/director.ts`, #193 | Quest validável, faixa de custo do provedor e fallback autoral. |
| Viagens e idiomas | W21, `world/atlas.ts` e `world/regions` em `mission/122`, #237 | Integrar via adaptador de região após revisão do motor. |
| Interface e mobile | W23, `World3D.tsx`, `views/rpg`, HUD, #242/#246 | Receber opções válidas do motor, controlar foco e toque e retomar a janela. |
| QA, observabilidade e integração | W24, `rpg/*.test.ts`, `server/*.test.ts`, #243/#248 | Revisão independente, C2 no navegador e C3 físico antes da publicação. |

### Distribuição dos arquivos no sandbox

As sete equipes já abertas no #251 mantêm estas áreas de autoria dentro das 15 frentes acima. O núcleo coordena mudanças no grafo e na interface comum.

| Frente (thread) | Aspecto e itens | Arquivos que são dela |
|---|---|---|
| Executar propostas do GPT para o jogo | condução do programa, **profissões** (DC-6, astrônomo primeiro), núcleo compartilhado | `quest.ts`, `validate.ts`, `save.ts`, `stories.ts`, `pilotLines.ts`, `pilot.ts`, `views/rpg/Adventure.tsx`, `packs/astronomo.ts` (e próximas profissões) |
| Criar skills e classes que mudam o mundo | DC-3, DC-13 (skills), RPG de classes | `skills.ts`, `classes.ts` (novo), `views/rpg/tabs/Skills.tsx` |
| Criar vínculos, família e vizinhos | DC-14, RPG-23/28, reputação como memória | `bonds.ts`, `luna.ts`, `packs/familia*.ts`, `packs/vizinhos*.ts`, `views/rpg/tabs/Neighbors.tsx` |
| Criar casa, imóveis e patrimônio | DC-11 (estante), DC-12 | `provenance.ts`, `casa.ts`, `imoveis.ts` (novos), `views/rpg/tabs/Home.tsx` |
| Criar calendário, festivais e cidade viva | DC-15, DC-17 | `calendar.ts`, `acontecimentos.ts` (novo), `packs/festival-*.ts` |
| Criar coleções, loot e economia | DC-8, D-91, RPG-16a/16b | `items.ts`, `collections.ts`, `economia.ts` (novo), `views/rpg/tabs/Bag.tsx` |
| Criar mistérios e histórias da cidade | DC-9, DC-16 (1120/1845), DC-18 depois | `relogio.ts`, `packs/misterio-*.ts`, `packs/historia-*.ts` |

Cada novo capítulo registrado em `PACKS` fornece seus próprios itens, elenco, fatos e dados do diário. Os testes de `stories.test.ts` verificam colisões de IDs. Prefixar os novos IDs por frente e acrescentar unidades curriculares ao fim da lista mantém os saves legíveis. Estado privativo de uma frente pode ficar em `rpg/<frente>/…`. Uma ação que mexa na carteira, no inventário ou em uma missão compartilhada precisa usar a mesma transação de `rpg/aventura`. A equipe do mundo recebe os eventos de HUD e companheiros. A equipe de voz usa o texto exato para localizar as gravações. [Registro](../src/lib/rpg/stories.ts) · [Abas de Aventura](../src/views/rpg/tabs) · [Decisões D-84, D-91 e D-93](../DECISIONS.md)

## Pesquisa que mudou a implementação

- **Identidade e permanência.** Ragnarok e o manual de rAthena distinguem a definição do NPC, o ponto no mapa e o estado do personagem. Brandt tem ID, banca e voz estáveis. Stardew Valley, Animal Crossing e The Sims orientam a visita seguinte por lembrança, convite e local previsível. A experiência com Luna usa dias jogados. Palia e Potion Craft orientam o ciclo de obter material, combinar, negociar e decidir o destino do objeto. [rAthena, comandos de NPC](https://github.com/rathena/rathena/blob/master/doc/script_commands.txt) · [Estudo de vínculos #195](https://github.com/caiooliveirac/idiomas/pull/195) · [Coleções e fabricação #236](https://github.com/caiooliveirac/idiomas/pull/236) · [Potion Craft](https://store.steampowered.com/app/1210320/PotionCraftAlchemistSimulator/)
- **Conhecimento como avanço.** Chants of Sennaar, Outer Wilds e Return of the Obra Dinn sugerem deixar o jogador verificar uma hipótese usando duas observações. Na oficina, a medida sozinha deixa dois vidros candidatos. No arquivo, a rachadura sozinha também serve para a cópia espelhada. Disco Elysium orienta o teste futuro de uma habilidade que abra uma fonte ou interpretação. Doran e Parberry descrevem motivações de NPC e ações compostas em mais de 750 quests de quatro MMORPGs. Aqui a pergunta de autoria é o que o profissional quer conservar e quais custos cada rota produz. [Doran e Parberry](https://www.pcgworkshop.com/archive/doran2011prototype.pdf) · [Outer Wilds](https://www.mobiusdigitalgames.com/outer-wilds.html) · [Obra Dinn](https://obradinn.com/media/prerelease.html) · [Disco Elysium](https://store.steampowered.com/app/632470/Disco_Elysium__The_Final_Cut/)
- **História e simulação.** Pentiment, Discovery Tour e Kingdom Come inspiram reencontrar os mesmos espaços em contextos históricos distintos, com profissões e fontes locais. Para a ferrovia, o ponto de partida já pesquisado é 1845. Os storylets de Emily Short separam condições, acontecimento e efeitos. Usar estados para agenda e compromisso, semente persistida para aparência e desempate de visitantes, e escolher por utilidade quando houver dois objetivos concorrentes. Uma árvore de comportamento só justifica o custo se o movimento exigir prioridades interrompíveis. O capítulo histórico e o diretor de acontecimentos continuam pendentes. [História #203](https://github.com/caiooliveirac/idiomas/pull/203) · [Discovery Tour](https://www.ubisoft.com/en-us/game/assassins-creed/discovery-tour) · [Storylets](https://emshort.blog/2019/11/29/storylets-you-want-them/) · [Simulação #217](https://github.com/caiooliveirac/idiomas/pull/217)
- **O que observar no playtest.** A teoria da autodeterminação associa autonomia e competência percebidas ao prazer de jogar. O fluente pode preferir gastar um objeto, gastar dinheiro ou investigar. Pedir que explique o que o levou a voltar ao arquivo e como descartou a foto errada. Ao iniciante, observar se a glosa permite a mesma dedução e se o diário distingue a ajuda. Testar recusa do convite e retorno depois da pausa. A resposta é qualitativa até haver sessões reais. [Ryan, Rigby e Przybylski](https://doi.org/10.1007/s11031-006-9051-8)

### Reuso e custo de integração

Verificação de licença, manutenção e ambiente em 04/12/2026. Os projetos abaixo estavam ativos ou com releases disponíveis. O custo de produção inclui integração, testes, tamanho e manutenção mesmo quando a biblioteca tem licença gratuita.

| Projeto | Compatibilidade, qualidade e decisão |
|---|---|
| Three.js, MIT, r187 | Já instalado e testado pelo W21. Mesclar as geometrias das bancas por material e reaproveitar o kit com autoria/licença. Medir o quadro no telefone antes de ampliar o bairro. [Projeto](https://github.com/mrdoob/three.js) |
| rAthena, GPL-3.0, C++ | Manual e scripts têm exemplos executáveis de NPC no mapa, estados de personagem e receitas. Um servidor de MMORPG aumentaria a infraestrutura e exigiria revisão de compatibilidade e licença. Reutilizar o padrão no motor TypeScript existente. [Repositório e licença](https://github.com/rathena/rathena) |
| OSM2World, MIT, Java | Candidato a conversão offline de um pequeno recorte. Acrescenta preparação de geometria, simplificação e controle do peso dos assets. Os dados OSM têm ODbL e exigem atribuição. Registrar fonte, recorte, versão e condições de redistribuição da base se usada. A praça desta branch usa geometria autoral. [OSM2World](https://github.com/tordanik/OSM2World) · [Licença OSM](https://www.openstreetmap.org/copyright) · [Medição e cidade #192](https://github.com/caiooliveirac/idiomas/pull/192) |
| inkjs, MIT, v2.4.0 | Runtime TypeScript para narrativa Ink em navegador. Útil se a autoria exigir texto ramificado mais extenso. Hoje duplicaria variáveis, salvamento e validação já exercitados pelo grafo. Medir esse custo em uma história antes de adotar. [Projeto](https://github.com/y-lohse/inkjs) |
| chess.js, BSD-2-Clause, v1.4.0 | Biblioteca TypeScript de regras, movimentos legais e finais. Adequada a um tabuleiro 2D com testes próprios. Interface, oponente e motivo narrativo ainda custariam trabalho. Adiada até um residente ou evento tornar uma partida desejável. [Projeto e licença](https://github.com/jhlywa/chess.js) |

**Próxima decisão depois de C2.** Levar uma pessoa fluente e uma iniciante à mesma banca, observar uma decisão concreta, uma interrupção e uma segunda visita. Verificar também toque e legibilidade em iPhone/Android físicos, orçamento de renderização, privacidade, custo e latência de voz na conta contratada. O teste de conversa da bússola usou transporte simulado e microfone sintético. O #249 guarda avaliações editoriais próprias em `docs/evidencias/voz-conversa/`. A leitura da assinatura retornou `401 missing_permissions`. A quitação de C3 exige experiência observada e um parecer editorial. Expansão territorial e experimentos de negócios retomam depois desse resultado. [Prática de voz](audio-elevenlabs.md) · [W21](specs/W21-mundo-3d.md) · [W23](specs/W23-hud-jogo.md)
