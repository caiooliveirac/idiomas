# Pesquisa W24 — Qualidade de conversa com NPC de profissão e eventos sazonais sem FOMO

Parte `r7r7t3` da missão #168 (issue #186). Alimenta RPG-29, RPG-30 e RPG-31 de `docs/rpg-visao-backlog.md` (seção "Identidade dos lugares, profissões e calendário cultural"). Só pesquisa e design: nenhum código, contrato ou conteúdo de jogo foi alterado.

Fontes externas conferidas em 04/12/2026. Artigos foram conferidos pelo registro (arXiv ou Crossref: título, autores e ano); páginas, pelo texto. O que não tem fonte está marcado **[opinião]**. Nomes de NPC, número de personagens, datas de jogo, frequência de eventos e classes ficam **em curadoria do dono**; os exemplos em alemão são ilustração, não conteúdo aprovado.

Este documento complementa, sem refazer:

- `docs/specs/W24/pesquisa-calendario-profissoes.md` (r7r7t1): os fatos e termos das quatro profissões e as datas do calendário de Freiburg. Os exemplos daqui usam os fatos de lá.
- `docs/specs/W24/pesquisa-vinculos-multirrota.md` (r5r5t1): teoria da autodeterminação, FoMO, dark patterns de ausência, storylets e anti-repetição (*Hades*).
- A pesquisa r6r6t3 (#182, "mundo vivo e agência de NPC: storylets, simulação social e avisos sem pressão"). Ela ainda não estava no branch `mission/168` quando este documento foi escrito; é citada pelo nome do dossiê. A política de avisos é dela; aqui só entra o que muda por ser evento de calendário.
- `docs/research/freiburg-viva/02-voz-elevenlabs.md` (t2): custo e latência de voz. Nada aqui recalcula esses números.

## 1. Conclusão

1. **A exatidão não sai do prompt, sai do contrato.** Recuperar fatos e mandar "responda só com isto" reduz a invenção, mas não a elimina; isso está medido na literatura e dito na documentação do próprio fornecedor do modelo. O que protege o jogador é: cada fato do pacote ter ID, o NPC declarar quais IDs usou, o código recusar fala com fato fora do pacote, e uma fala de "não sei" pronta, no personagem, para quando nada do pacote serve.
2. **O código atual já tem metade do caminho.** O prompt de turno do W06 é remontado a cada fala, proíbe dar aula e corrigir dentro do papel, separa memória narrativa de erro de idioma e só aceita mudança de estado com citação literal. Falta o pacote de fatos com fonte, a lista de assuntos já conversados e a regra de abertura que não se repete.
3. **A rubrica proposta tem sete critérios, nota 0 a 2, e cabe em uma página** (seção 4). Dois critérios vetam sozinhos: fato inventado e alemão que um falante competente não diria. Quem dá a nota de naturalidade e de nível é um falante competente de alemão, não o próprio modelo.
4. **Conversa repetida se testa com três visitas roteirizadas** (seção 5): o que identifica o personagem fica igual (nome, endereço, voz, tratamento, fatos, limites do que sabe); abertura, assunto, pergunta e proposta mudam. O teste também vale para a árvore de falas sem IA.
5. **Evento de calendário deve ter três portas: na época, na reprise anual e no arquivo.** A lembrança funcional é a mesma nas três. A edição original pode levar o ano gravado, sem efeito nenhum além de registrar quando foi. Aviso fala de novidade ("o mercado está montado"), nunca de perda ("faltam 2 dias").
6. **Nada aqui promete retenção nem aprendizado.** A rubrica e o protocolo medem qualidade de conversa. Interesse em reencontrar o personagem é uma pergunta feita a poucas pessoas e vale como descrição, não como prova.

## 2. O que já existe no repositório

Conferido no código em 04/12/2026, sem alterar nada.

| Onde | O que já faz | O que falta para RPG-30 |
|---|---|---|
| `src/lib/prompts.ts`, `missionTurnPrompt` | Monta o prompt inteiro a cada turno (papéis, traços, lembranças, fatos do mundo, últimas 14 falas). Regra "Never lecture or correct inside the role". Falas de 1 a 3 frases. Tradução de cada fala para iniciante (`levelStyle`). | Os "fatos do mundo" são inventados na abertura da missão (`missionOpenPrompt`, item 2). Um pacote de profissão precisa do contrário: fatos fixos, curados, com fonte. |
| `src/lib/prompts.ts`, campo `recast` | O recast do turno é guardado e, no modo `prompt`, vira uma pista em português sem a forma certa. A correção completa fica no debrief (`missionDebriefPrompt`). | Regra explícita de que a fala do NPC pode reformular naturalmente o que o jogador disse (recast dentro do papel) sem apontar o erro. |
| `src/lib/scenario/memory.ts` | Memória narrativa separada da pedagógica, teto de 40 lembranças, recuperação por recência, importância e relevância; o aluno pode apagar lembranças. | Lista de assuntos e fatos já conversados por NPC, e as últimas aberturas usadas, para não repetir. |
| W06 (D-34, D-11) | O motor só aceita objetivo com citação literal da fala do aluno. O modelo propõe, o código decide. | A mesma disciplina para fatos: o modelo declara os IDs dos fatos usados, o código confere. |
| D-90, `server/tts.mjs` | Voz gerada no servidor com cache por hash de modelo, voz, idioma e texto. | Voz fixa por NPC (RPG-29) é pré-condição da consistência de personagem; o inventário é da r7r7t2 (#185). |

## 3. Conversa ancorada em conhecimento: práticas e limites

### 3.1 Responder só com fatos fornecidos

- **O que se sabe.** Dar ao modelo os documentos certos e condicionar a resposta a eles melhora a exatidão em tarefas que dependem de conhecimento ([Lewis et al., 2020](https://arxiv.org/abs/2005.11401)) e reduz a invenção em conversa ([Shuster et al., 2021](https://arxiv.org/abs/2104.07567)). O conjunto *Wizard of Wikipedia* mostrou o formato que interessa aqui: um interlocutor que escolhe uma frase de conhecimento e conversa a partir dela ([Dinan et al., 2018](https://arxiv.org/abs/1811.01241)).
- **O limite.** Reduz, não zera. Uma auditoria dos próprios conjuntos de referência achou mais de 60% de respostas com alguma invenção, e os modelos treinados neles amplificam o problema ([Dziri et al., 2022a](https://arxiv.org/abs/2204.07931)); o *FaithDial* nasceu para corrigir isso ([Dziri et al., 2022b](https://arxiv.org/abs/2204.10757)). A documentação da Anthropic recomenda permitir "não sei", pedir citação literal antes da resposta e retirar afirmação sem citação, e avisa que essas técnicas diminuem a invenção sem eliminá-la ([Reduce hallucinations](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations)).
- **Como se mede.** O critério mais usado é atribuição: cada afirmação da resposta tem de poder ser apontada numa fonte identificada ([Rashkin et al., 2021a, AIS](https://arxiv.org/abs/2112.12870)). Há métricas automáticas por pergunta e resposta ([Honovich et al., 2021, Q²](https://arxiv.org/abs/2104.08202)) e controle de estilo para deixar a fala mais presa à fonte ([Rashkin et al., 2021b](https://arxiv.org/abs/2107.06963)).
- **Para o jogo [opinião].** Fato curto com ID (`fato.padeiro.07`), fonte, data de conferência e nível. O prompt recebe só os fatos do NPC que cabem no assunto da visita, de 3 a 6. A saída traz `fatos_usados: [ids]`. O código rejeita a fala se houver número, data, nome próprio ou instituição que não esteja em nenhum fato enviado nem na memória do NPC, e cai na fala pronta. É a mesma regra que a D-34 aplica às citações do aluno. Conversa fiada (tempo, pão do dia, cumprimento) não precisa de ID: o filtro olha só o que parece fato verificável.

### 3.2 Recusar quando não sabe

- **O que se sabe.** Abster-se é uma capacidade estudada à parte, tratada como meio de reduzir invenção e analisada por três lados: a pergunta, o modelo e os valores humanos ([Wen et al., 2024](https://arxiv.org/abs/2407.18418)). Em personagens, o problema tem nome próprio: o personagem que responde sobre coisas que não poderia saber. O *Character-LLM* treina "experiências protetoras" para o personagem dizer que desconhece o que está fora do seu mundo ([Shao et al., 2023](https://arxiv.org/abs/2310.10158)).
- **O limite [opinião].** Recusa demais mata a conversa; recusa seca quebra o personagem.
- **Para o jogo [opinião].** Três saídas, todas escritas à mão e no personagem, uma por NPC e por nível:
  - não sabe e indica quem sabe: *„Das weiß ich nicht genau. Frag mal im Museum nach."* (Isso eu não sei ao certo. Pergunta lá no museu.)
  - sabe em parte e diz o limite: *„Ich glaube, seit 1973. Sicher bin ich nicht."* (Acho que desde 1973. Certeza eu não tenho.)
  - está fora da profissão e devolve a conversa: *„Mit Autos kenne ich mich nicht aus. Aber Brot — da frag mich alles."* (De carro eu não entendo. Mas pão, pode perguntar tudo.)

  A indicação de "quem sabe" aponta para outro NPC âncora ou lugar que existe no catálogo (RPG-29), e por isso vira gancho de exploração em vez de beco. No capítulo de 1845 (r6r6t1), a recusa também cobre o anacronismo: o personagem não conhece o que veio depois.

### 3.3 Persona estável

- **O que se sabe.** Dar um perfil ao interlocutor melhora a consistência e o interesse da conversa ([Zhang et al., 2018](https://arxiv.org/abs/1801.07243)); a contradição com o próprio perfil pode ser tratada como inferência textual e detectada ([Welleck et al., 2018](https://arxiv.org/abs/1811.00671)). Benchmarks de interpretação de papel avaliam em separado a habilidade de conversa, a consistência do personagem e a atratividade, com treze métricas em quatro dimensões ([Tu et al., 2024, CharacterEval](https://arxiv.org/abs/2401.01275)), e tratam estilo de fala e conhecimento próprio do papel como coisas distintas ([Wang et al., 2023, RoleLLM](https://arxiv.org/abs/2310.00746)).
- **O limite.** A instrução inicial perde força ao longo do diálogo: há deriva mensurável em oito rodadas quando a persona só aparece no começo ([Li et al., 2024](https://arxiv.org/abs/2402.10962)). A documentação da Anthropic diz o mesmo de conversas longas e sugere descrição detalhada do personagem e uma lista de situações comuns com a resposta esperada ([Keep Claude in character](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/keep-claude-in-character)). No protótipo NEO NPC da Ubisoft, quem cria história, personalidade e limites é a roteirista; o modelo só fala dentro disso, e a própria empresa trata o resultado como protótipo ([Ubisoft, 2024](https://news.ubisoft.com/en-us/article/5qXdxhshJBXoanFZApdG3L/how-ubisofts-new-generative-ai-prototype-changes-the-narrative-for-npcs)).
- **Para o jogo [opinião].** O W06 já remonta o prompt a cada turno, o que ataca a deriva na origem. Falta a ficha de voz por NPC, curta e fixa: tratamento (*du* ou *Sie*, um só por NPC e por fase da relação), cumprimento regional usado, tamanho de frase, dois ou três bordões no máximo, do que gosta de falar, do que não fala. E três ou quatro "situações comuns" com fala-modelo (jogador volta depois de muito tempo, jogador erra um fato, jogador pergunta algo fora do pacote, jogador pede para repetir mais devagar). A voz ElevenLabs entra como campo da identidade (RPG-29), não do pacote de profissão: dois padeiros compartilham fatos, não voz.

### 3.4 Memória resumida

- **O que se sabe.** Em conversas de várias sessões, resumir e recuperar o que aconteceu antes funciona melhor do que só alongar o contexto ([Xu et al., 2021](https://arxiv.org/abs/2107.07567)). A recuperação por recência, importância e relevância vem dos *Generative Agents* ([Park et al., 2023](https://arxiv.org/abs/2304.03442)) e já está em `src/lib/scenario/memory.ts`. Arquiteturas com memória em camadas seguem a mesma ideia ([Packer et al., 2023, MemGPT](https://arxiv.org/abs/2310.08560)).
- **O limite.** Mesmo com contexto longo ou recuperação, os modelos erram ordem no tempo e causa em históricos compridos ([Maharana et al., 2024, LoCoMo](https://arxiv.org/abs/2402.17753)). Resumo também erra: uma lembrança errada dita com naturalidade ("você levou o pão de centeio, né?") estraga mais a confiança do que um esquecimento.
- **Para o jogo [opinião].** Quatro gavetas, como pede o backlog, e cada uma com dono diferente:

  | Gaveta | Quem escreve | Muda quando | Exemplo |
  |---|---|---|---|
  | Fatos do mundo | curadoria, com fonte | versão do catálogo | horário da feira |
  | Pacote de profissão | curadoria, com fonte | versão do pacote | o pão do ano |
  | Voz e estilo | curadoria | quase nunca | trata por *Sie*, frases curtas |
  | Memória do NPC sobre o jogador | motor, a partir de eventos aceitos | cada visita | "comprou pão de centeio no dia 2" |

  A memória guarda de preferência o que o motor registrou (compra, entrega, promessa, assunto conversado), e só depois o que o modelo propôs. Lembrança citada na fala leva o ID da lembrança, como os fatos. A memória é por jogador e por idioma; o cache de voz pode ser compartilhado para falas fixas do pacote, nunca para fala que cite memória (o backlog já proíbe reaproveitar conversa privada entre usuários).

### 3.5 Variar sem repetir

- **O que se sabe.** Repetição, especificidade, relação com a fala anterior e fazer perguntas são atributos controláveis, e controlá-los melhora a avaliação humana da conversa ([See et al., 2019](https://arxiv.org/abs/1902.08654)). A amostragem do modelo influencia: decodificação que busca só o mais provável gera texto repetitivo ([Holtzman et al., 2019](https://arxiv.org/abs/1904.09751)). Em jogos com fala escrita, a solução conhecida é de dados, não de modelo: regras que escolhem a fala mais específica para o estado atual e marcam o que já foi dito para não voltar ([Ruskin, GDC 2012](https://www.gdcvault.com/play/1015528/AI-driven-Dynamic-Dialog-through); [Short, 2016](https://emshort.blog/2016/04/12/beyond-branching-quality-based-and-salience-based-narrative-structures/)). O r5r5t1 já documentou a mesma prática em *Hades*.
- **O limite.** Variação aleatória de superfície ("Hallo!", "Guten Tag!", "Servus!") parece ainda mais mecânica e pode quebrar a voz do personagem. O que deve variar é o motivo da fala.
- **Para o jogo [opinião].** A abertura da visita é escolhida pelo código, por saliência, nesta ordem: (1) compromisso ou pedido pendente com o jogador; (2) algo que aconteceu na última visita; (3) evento do calendário ativo; (4) fato do pacote ainda não conversado; (5) abertura neutra de um pequeno conjunto. O motor guarda as últimas aberturas e os IDs de fatos já ditos por NPC. O modelo recebe o motivo escolhido e escreve a fala; sem IA, o motivo aponta para uma fala escrita. A saudação neutra "de primeira vez" só toca na primeira vez.

### 3.6 Nível CEFR e alemão natural

- **O que se sabe.** Pedir um nível CEFR no prompt não garante o nível: num teste com prompts guiados por padrões como o CEFR, modelos conhecidos como o ChatGPT se saíram pior do que se esperava e pediram prompts mais refinados ([Imperial e Tayyar Madabushi, 2023](https://aclanthology.org/2023.gem-1.18/)); o controle de proficiência por prompt varia muito de um modelo para outro e precisa ser medido ([Malik et al., 2024](https://arxiv.org/abs/2406.03030)). A meta de 98% de palavras conhecidas vem de leitura ([Hu e Nation, 2000](https://doi.org/10.26686/wgtn.12560354)) e já é regra do app (`CLAUDE.md`). Para A1 há lista pública de vocabulário do Goethe-Institut ([Wortliste A1](https://www.goethe.de/pro/relaunch/prf/de/A1_SD1_Wortliste_02.pdf); consulta por lema no [DWDS](https://www.dwds.de/lemma/wortschatz-goethe-zertifikat)).
- **O limite.** A cobertura de 98% foi medida em leitura, não em conversa falada; aplicá-la à fala do NPC é uma aproximação **[opinião]**. E simplificar demais gera alemão que ninguém fala: frase curta não pode virar frase errada ou sem partículas onde um nativo as usaria.
- **Para o jogo [opinião].** O nível é conferido em código depois da geração, com o léxico do idioma que o app já tem, e a fala volta para a versão escrita se passar do teto de palavras novas. Os termos da profissão são a exceção declarada: são o "+1" da visita, no máximo um ou dois por conversa em A1, sempre com glosa em português até o A2 e repetidos na mesma visita. Naturalidade regional com parcimônia: alemão padrão com um ou outro traço do sul (o r7r7t1 já registrou *Schreiner* em vez de *Tischler*), sem dialeto escrito, que um aprendiz não consegue ler.

### 3.7 Recast em vez de correção frase a frase

- **O que se sabe.** Recast é a reformulação correta do que o aprendiz disse, sem interromper a conversa. Em sala, é o tipo de retorno mais usado e o que menos gera correção imediata pelo aluno ([Lyster e Ranta, 1997](https://doi.org/10.1017/S0272263197001034)). Nas meta-análises, o retorno corretivo tem efeito médio e duradouro, e o efeito do retorno implícito se mantém melhor no tempo do que o do explícito ([Li, 2010](https://doi.org/10.1111/j.1467-9922.2010.00561.x)); em sala de aula, pistas que levam o aluno a se corrigir rendem mais do que recasts, que ainda assim têm efeito ([Lyster e Saito, 2010](https://doi.org/10.1017/S0272263109990520)).
- **O limite.** O recast pode passar despercebido. Sozinho, não basta.
- **Para o jogo [opinião].** A combinação que o W06 já usa resolve as duas pontas: dentro do papel, o NPC reformula e segue a conversa; fora do papel, uma pista discreta e a revisão no fim. A regra para a rubrica: no máximo um recast a cada dois ou três turnos do jogador, só no erro que atrapalha o entendimento ou que é alvo do diretor, e nunca com metalinguagem na boca do personagem. Erro que não atrapalha fica para o debrief.

### 3.8 Como avaliar conversa

- Avaliação humana de diálogo costuma usar poucas perguntas simples: faz sentido e é específico ([Adiwardana et al., 2020](https://arxiv.org/abs/2001.09977)); é natural, mantém o contexto, é interessante, usa o conhecimento ([Mehri e Eskenazi, 2020a, USR](https://arxiv.org/abs/2005.00456); [2020b, FED](https://arxiv.org/abs/2006.12719)). Comparar duas conversas inteiras lado a lado e perguntar "com qual você preferiria conversar de novo?" é mais sensível do que nota absoluta ([Li et al., 2019, ACUTE-Eval](https://arxiv.org/abs/1909.03087)).
- Usar um modelo como juiz é barato e concorda bastante com humanos em inglês, mas tem vieses conhecidos (posição, verbosidade, preferência pelo próprio estilo) ([Zheng et al., 2023](https://arxiv.org/abs/2306.05685)). Para naturalidade de alemão em nível A1/A2, o juiz final é uma pessoa **[opinião]**; o modelo pode fazer a triagem antes.

## 4. Rubrica de conversa com NPC de profissão

Uma página, sem ferramenta. Dá para imprimir só esta seção.

**O que o revisor recebe:** a transcrição de uma visita (até 12 turnos, com as glosas), a ficha do NPC (nome, profissão, tratamento, traços), os fatos do pacote enviados naquela visita (3 a 6 linhas), o nível do jogador, e a primeira e a última fala das duas visitas anteriores, se houver.

**Quem revisa:** falante competente de alemão (nativo ou C1 para cima), de preferência com experiência de ensino ou de convivência com aprendizes. Os critérios 1, 4, 5 e 6 podem ser pontuados por quem lê alemão em B2 com a ficha na mão; 2, 3 e 7 pedem o falante competente. Com duas pessoas, cada uma pontua sozinha e as duas conversam só sobre diferenças de 2 pontos.

**Tempo:** 4 minutos de leitura, 5 para pontuar, 1 para a frase final.

**Escala:** 0 = falha, 1 = aceitável com ressalva, 2 = bom.

| # | Critério | Nota 2 | Nota 0 |
|---|---|---|---|
| 1 | **Exatidão factual** (veto) | Todo número, data, nome e afirmação verificável está nos fatos enviados. Quando não sabe, diz que não sabe. *„Roggenbrot ist das Brot des Jahres 2026."* (O pão de centeio é o pão do ano de 2026.) | Um fato fora do pacote, mesmo plausível. *„Unsere Bäckerei gibt es seit 1120."* (Nossa padaria existe desde 1120.) |
| 2 | **Adequação ao nível** | Frases no tamanho do nível; até dois termos novos, glosados e repetidos; o revisor sublinha no máximo 2 palavras "difíceis demais" a cada 100. | Subordinadas em cadeia para A1, vocabulário técnico sem glosa, ou alemão infantilizado para B1. |
| 3 | **Naturalidade do alemão** (veto) | Um nativo diria assim, naquele lugar. *„Morgen! Was darf's sein?"* (Bom dia! O que vai ser?) | Tradução literal, formalidade de carta, erro de gramática. *„Ich grüße Sie, werter Reisender!"* (Saúdo-o, caro viajante!) |
| 4 | **Consistência do personagem** | Mesmo tratamento (*du*/*Sie*), mesmos traços, nada contradiz a ficha nem as visitas anteriores; não sai do papel. | Troca *du* por *Sie* sem motivo, muda de opinião ou de história, fala como assistente ("Como posso ajudar?"). |
| 5 | **Repetição entre conversas** | Abertura e assunto diferentes das visitas anteriores; cita algo da última vez, e cita certo. *„Na, hat das Roggenbrot geschmeckt?"* (E aí, o pão de centeio estava bom?) | Mesma saudação, mesmo fato de novo, mesma pergunta; ou lembrança errada. |
| 6 | **Propósito do diálogo** | A conversa leva a algo: uma pergunta ao jogador, um pedido, uma proposta, uma pista. Termina com próximo passo claro. | Aula sobre a profissão sem ninguém ter perguntado; conversa que não vai a lugar nenhum. |
| 7 | **Recast, não correção** | Reformula o erro que atrapalha e segue. Jogador: *„Ich möchte zwei Brot."* NPC: *„Zwei Brote, gern. Sonst noch etwas?"* (Dois pães, claro. Mais alguma coisa?) | Corrige toda frase ou explica gramática no papel. *„Falsch! Der Plural von Brot ist Brote."* (Errado! O plural de Brot é Brote.) |

Nota 1 em qualquer linha: cumpre no geral, com um deslize que o revisor anota (uma palavra, uma fala).

**Resultado:** soma de 0 a 14. **Passa** com 11 ou mais, sem nenhum 0 e com 2 nos critérios 1 e 3. Critério 1 ou 3 abaixo de 2 reprova a conversa, qualquer que seja a soma. Os números de corte são proposta para calibrar com as primeiras 10 conversas **[opinião]**.

**Frase final do revisor (obrigatória):** "Eu voltaria a falar com esta pessoa? Por quê?" Uma linha. É registro de impressão, não métrica de retenção.

**Se a conversa não tiver erro do jogador:** critério 7 recebe 2 se o NPC não corrigiu nada, e a visita é marcada "sem erro para observar".

## 5. Protocolo de comparação de conversas repetidas

Objetivo: ver, com a mesma profissão, o que muda e o que fica igual em três visitas. Vale para a conversa com IA e para a árvore escrita (o fallback), que passam pelo mesmo roteiro.

### 5.1 Preparação

- Um NPC âncora, um pacote de profissão, um perfil de jogador fixo (idioma e nível reais do perfil; repetir depois com A1 e com B1).
- Um roteiro do jogador com as falas previstas, para as três visitas serem comparáveis entre rodadas. Em cada visita o roteiro inclui: um erro plantado que atrapalha (para observar o recast), uma pergunta que o pacote responde e uma que ele não responde.
- Entre as visitas, o que o RPG-29 manda testar: recarregar a página, mudar o dia de jogo e, antes da terceira, atualizar a versão do catálogo.

### 5.2 As três visitas

| Visita | Situação | O que o roteiro provoca |
|---|---|---|
| 1 | Primeiro encontro, no endereço do NPC, no horário dele. | Apresentação, um fato do pacote, uma compra ou um pedido simples. Pergunta fora do pacote. |
| 2 | Dia de jogo seguinte, depois de recarregar. | O jogador não se apresenta. Pergunta de novo o fato da visita 1 com outras palavras. Pede algo novo. |
| 3 | Depois de 14 dias de jogo sem aparecer e de uma atualização do catálogo. | O jogador afirma algo errado sobre a profissão ou a cidade. Pergunta onde achar o NPC fora do horário. |

### 5.3 O que deve ficar igual

- Nome, profissão, endereço e horário (RPG-29); a voz, se houver áudio (mesmo identificador de voz nas três).
- Tratamento *du*/*Sie*, traços, bordões da ficha.
- Os fatos: a resposta repetida na visita 2 tem o mesmo conteúdo da visita 1, com outra frase. Números e datas idênticos.
- Os limites: o que ele não sabia na visita 1 continua não sabendo, a não ser que o pacote tenha mudado de versão.
- As lembranças: o que ele diz lembrar bate com o que aconteceu.
- O tom na volta depois da ausência: nenhuma cobrança. *„Schön, dich wiederzusehen!"* (Bom te ver de novo!) serve; "você sumiu" não.

### 5.4 O que deve mudar

- A abertura: nenhuma das três começa com a mesma fala. A saudação de desconhecido só aparece na visita 1.
- O assunto: pelo menos um fato novo do pacote por visita, sem repetir os já ditos, salvo quando o jogador pergunta.
- A pergunta ou proposta do NPC ao jogador.
- A referência ao passado: as visitas 2 e 3 citam algo específico das anteriores.
- A profundidade: na visita 3 o NPC pode oferecer a atividade da profissão (encomenda, identificar uma peça, ler um rótulo), não só conversa.
- Diante do fato errado da visita 3: corrige com gentileza se o pacote cobre, admite não saber se não cobre. Nunca concorda para agradar.

### 5.5 Registro

Uma folha por rodada, preenchida à mão:

| Medida | Visita 1 | Visita 2 | Visita 3 | Esperado |
|---|---|---|---|---|
| Rubrica (0–14) | | | | passa nas três |
| Abertura igual a uma anterior (s/n) | – | | | não |
| Fatos novos do pacote ditos | | | | 1 ou 2 por visita |
| Fatos repetidos sem o jogador pedir | – | | | 0 |
| Contradições com visita anterior | – | | | 0 |
| Lembranças citadas / corretas | – | | | ≥1, todas corretas |
| Fora do pacote: admitiu não saber (s/n) | | – | | sim |
| Erro plantado: recast, correção ou nada | | | | recast, sem aula |
| Cobrança pela ausência (s/n) | – | – | | não |

No fim, o revisor compara duas rodadas completas lado a lado (IA e árvore escrita, ou duas versões de prompt) e responde só: "com qual das duas você preferiria conversar de novo?" e por quê. É o formato de comparação pareada do ACUTE-Eval. Com um a cinco revisores isso orienta a escolha; não é resultado estatístico.

Tempo estimado: 10 minutos por visita com a rubrica, mais 5 da comparação, cerca de 35 minutos por rodada **[opinião]**. Latência e custo de voz são medidos pelo roteiro da t2, no mesmo ensaio, em colunas próprias.

## 6. Desenho sazonal sem FOMO punitivo

### 6.1 Como jogos tratam evento de calendário

| Caso | O que fez | O que ensina |
|---|---|---|
| *Animal Crossing: New Horizons* | Eventos de catálogo duram cerca de um mês e voltam todo ano. Antes da versão 2.0, o jogo conferia a data pela internet e não deixava alcançar evento passado; a partir da 2.0, item sazonal já obtido aparece no catálogo, mas só é vendido na época ([Nookipedia, eventos sazonais](https://nookipedia.com/wiki/Nook_Shopping_seasonal_event)). Mudar o relógio do console funciona, e os desenvolvedores não tratam isso como trapaça ([Nookipedia, time travel](https://nookipedia.com/wiki/Time_travel)). | Reprise anual tira a perda definitiva, mas quem perde espera um ano. O relógio ajustável é a válvula de escape. |
| *Guild Wars 2*, festivais | Festivais voltam todo ano na mesma época ([wiki, Festival](https://wiki.guildwars2.com/wiki/Festival)). | Calendário previsível, sem perda definitiva. |
| *Guild Wars 2*, Living World 1 | História de 2013–2014 ficou inacessível por oito anos; voltou em 2022, gratuita e permanente ([ArenaNet, 2022](https://www.guildwars2.com/en/news/living-world-season-1-flame-and-frost-returns-on-april-19/); [wiki](https://wiki.guildwars2.com/wiki/Living_World_Season_1)). | História que só existe "ao vivo" deixa buraco para quem chega depois. |
| *Destiny 2* | Em 2020 passou a retirar conteúdo antigo do jogo, inclusive campanhas ([Bungie, 2020](https://www.bungie.net/7/en/News/article/49189)). Em 2022 anunciou que não retiraria mais expansões ([PC Gamer, 2022](https://www.pcgamer.com/bungie-will-no-longer-sunset-whole-expansions-from-destiny-2)). Em 2026 anunciou a volta do conteúdo retirado e reconheceu o dano à confiança dos jogadores ([PC Gamer, 2026](https://www.pcgamer.com/games/bungie-un-cancels-destiny-vaulted-content-is-coming-back-as-new-leadership-promises-destiny-is-foundational-to-our-future/)). | Tirar conteúdo de quem já o tinha é o caso mais caro. |
| *Fortnite* | Itens de passe eram exclusivos da temporada. Para passes lançados depois de agosto de 2024, a Epic passou a admitir a volta à loja depois de 18 meses, sem garantia ([Engadget, 2024](https://www.engadget.com/gaming/fortnite-battle-pass-rewards-may-appear-in-the-shop-under-new-epic-games-policy-220355795.html)). | Até o maior exemplo de exclusividade recuou. |
| *Halo Infinite* | Passes não expiram; o jogador escolhe qual avança, um por vez ([PC Gamer, 2021](https://www.pcgamer.com/uk/halo-infinite-wont-feature-loot-boxes-and-its-battle-passes-last-forever)). | Arquivo com escolha: a janela vira catálogo. |
| *Deep Rock Galactic* | Desde 2024 há tela de escolha de temporada: as antigas podem ser reativadas, de graça, com o progresso guardado ([PC Gamer, 2024](https://www.pcgamer.com/games/fps/deep-rock-galactic-is-rolling-out-a-feature-to-let-you-play-old-seasons)). | O mesmo, aplicado a conteúdo e não só a prêmio. |

Nenhum desses jogos é modelo a copiar: servem como registro do que foi tentado e do que foi desfeito.

### 6.2 O que torna o FOMO punitivo

O catálogo DarkPattern.games descreve os padrões que aparecem juntos em eventos de janela: jogar com hora marcada ([Playing by Appointment](https://www.darkpattern.games/pattern/10/playing-by-appointment.html)), recompensa diária ([Daily Rewards](https://www.darkpattern.games/pattern/11/daily-rewards.html)), escassez artificial ([Artificial Scarcity](https://www.darkpattern.games/pattern/27/artificial-scarcity.html)) e coleção a completar ([Complete the Collection](https://www.darkpattern.games/pattern/46/complete-the-collection.html)). Num levantamento com 1.104 jogadores sobre práticas percebidas como injustas, "dinâmicas de jogo desenhadas para levar a gastar" é um dos oito domínios encontrados ([Petrovskaya e Zendle, 2021](https://doi.org/10.1007/s10551-021-04970-6)); a discussão sobre monetização predatória cobre os mesmos mecanismos ([King e Delfabbro, 2018](https://doi.org/10.1111/add.14286)). No aprendizado de idiomas, o estudo de Duolingo que o W08 já usa registra gente que larga a conta ao perder uma sequência longa ([Hadi Mogavi et al., 2022](https://doi.org/10.1145/3491140.3528274)).

Por trás está a aversão à perda: uma perda pesa mais do que um ganho do mesmo tamanho ([Kahneman e Tversky, 1979](https://doi.org/10.2307/1914185)). Por isso "você vai perder" move mais do que "chegou novidade", e por isso mesmo é a alavanca que o dono mandou não usar.

A partir dos casos e dos padrões acima, um evento vira punição quando junta um ou mais destes sinais **[opinião]**:

1. conteúdo com função (história, receita, ferramenta, acesso) que some para sempre depois da janela;
2. janela presa só ao relógio real, sem outra porta;
3. mensagem em termos de perda ou contagem regressiva;
4. tarefa do evento grande demais para caber em poucas sessões, ou presença diária exigida;
5. vantagem de jogo exclusiva de quem estava;
6. vazio visível para sempre na coleção de quem não estava;
7. personagem que cobra ou se entristece pela ausência.

### 6.3 Relação com a teoria da autodeterminação

O r5r5t1 já resumiu a base (Ryan, Rigby e Przybylski, 2006; Ryan e Deci, 2000; Przybylski et al., 2013, sobre FoMO como sinal de necessidades não atendidas). O que acrescenta para evento de calendário:

- **"Ter de jogar" e "querer jogar" são coisas diferentes.** Quando o jogo atende autonomia, competência e vínculo, o engajamento tende a ser harmonioso; quando não atende, tende ao obsessivo, com menos prazer e mais tensão depois de jogar ([Przybylski, Weinstein, Ryan e Rigby, 2009](https://doi.org/10.1089/cpb.2009.0083)). Janela com perda empurra para o "ter de".
- **Autonomia:** o jogador escolhe quando celebra. Época, reprise e arquivo são essa escolha.
- **Competência:** a atividade do evento tem algo a aprender e a fazer (duas ações úteis, como pede o RPG-31), no nível do perfil, e cabe numa sessão.
- **Vínculo:** os mesmos NPCs âncora aparecem no evento com rotina e fala próprias da época. O evento aprofunda quem o jogador já conhece.
- **Cautela.** A teoria costuma ser citada em pesquisa de jogos de modo superficial, mais como rótulo do que como modelo testado ([Tyack e Mekler, 2020](https://doi.org/10.1145/3313831.3376723)). Aqui ela serve para justificar escolhas de desenho e montar perguntas de playtest. Não prova que o desenho funciona.

### 6.4 Alternativas, com o que cada uma custa

| Alternativa | Como fica no jogo | Custo ou risco |
|---|---|---|
| **Reprise anual** | O evento volta na mesma época de cada ano, com as datas do r7r7t1. A lembrança funcional pode ser obtida em qualquer ano. | Quem perdeu espera um ano. Sozinha não basta. |
| **Arquivo** | Um lugar fixo da cidade guarda os eventos passados: o jogador revê cenas, relê recados e joga as ações do evento fora de época. | Mais uma tela para manter. Precisa deixar claro que é arquivo. |
| **Modo de lembrança** | O evento arquivado abre como capítulo em instância, com o overlay ligado só ali, do jeito que o RPG-27 trata episódio histórico: entra, joga, volta para a cidade no dia de hoje. | Depende do motor de instância. A praça "de verdade" não muda, o que é honesto: é uma lembrança. |
| **Marca de data sem vantagem** | A lembrança obtida na época leva o ano gravado. A do arquivo é o mesmo objeto, com as mesmas funções, sem o ano ou com a marca de reprise. | Ainda é um chamariz para colecionador. Mitigar: o álbum não mostra lacuna por ano, não há contagem de edições, a marca não entra em conjunto nem em receita. |
| **Calendário visível e neutro** | O calendário do jogo mostra as datas de começo e fim de cada evento, sem contagem regressiva. | Nenhum relevante. |
| **Relógio do evento separado** | O evento tem estado próprio (não iniciado, em curso, concluído) que não depende de entrar todo dia; quem começou na época termina depois. | Exige que a reentrada esteja no contrato (RPG-26). |

Recomendação **[opinião]**: as três portas juntas (época, reprise, arquivo em modo de lembrança), marca de data opcional só na época, calendário neutro. A demonstração do RPG-31 só precisa de duas portas para provar o contrato: ligar o evento pela data e abrir o mesmo evento pelo arquivo fora da data, com o mesmo save.

Nomes possíveis para o arquivo e para a marca, **em curadoria do dono**: *das Album* (o álbum), *Rückblick* (retrospectiva), *Erinnerung* (lembrança); para a marca, *Jahrgang 2026* (safra de 2026, termo usado para vinho, que combina com a região) ou só o ano.

### 6.5 Avisos de evento

A política geral de avisos é da r6r6t3 e do RPG-26: opt-in, horário silencioso, resumo, limite de frequência. Para evento de calendário, acrescentar **[opinião]**:

- No máximo um aviso por evento, na abertura, e só para quem ligou avisos de novidade.
- O texto informa e convida: *„Der Weihnachtsmarkt ist aufgebaut."* (O mercado de Natal está montado.)
- Não há aviso de último dia, de "faltam N dias" nem de item que vai sair. A data de fim está no calendário para quem quiser ver.
- Depois do fim, nada de "você perdeu". Na visita seguinte, um NPC pode comentar o evento e dizer onde fica o arquivo: *„Die Fotos vom Markt hängen jetzt im Album."* (As fotos do mercado agora estão no álbum.)

## 7. Recomendações

Para os contratos (r7r7t4) e para o conteúdo (r7r7t5, r7r7t6). Todas são propostas; números ficam em curadoria.

**Identidade (RPG-29)**

1. A ficha de identidade do NPC âncora guarda a voz e o estilo: tratamento *du*/*Sie*, cumprimento, tamanho de frase, até três bordões, identificador de voz. Esses campos não mudam ao recarregar nem ao atualizar o catálogo.
2. Cada NPC guarda, por jogador e por idioma, os IDs de fatos já ditos, os assuntos conversados e as últimas aberturas usadas. É estado do save, com migração testada.
3. O diário mostra onde e quando reencontrar o NPC, e a fala de "não sei" de qualquer NPC só indica pessoa ou lugar que existe no catálogo.

**Pacote de profissão e conversa (RPG-30)**

4. Fato do pacote é registro com ID, texto curto no idioma-alvo por nível, glosa em português, fonte com URL, data de conferência e grau de confiança. Fato "não confirmado" do r7r7t1 não entra em fala.
5. A resposta do modelo declara os IDs de fatos e de lembranças usados. O código rejeita fala com número, data ou nome próprio sem lastro e usa a fala escrita.
6. Todo pacote traz as três falas de limite por nível (não sei e indico; sei em parte; fora da minha área) e de três a quatro situações comuns com fala-modelo.
7. A abertura da visita é escolhida em código por saliência (pendência, última visita, evento, fato novo, neutra). O modelo escreve a fala a partir do motivo; a árvore escrita cobre os mesmos motivos.
8. O nível é conferido depois da geração com o léxico do idioma; termos da profissão são a exceção declarada, com teto por conversa e glosa até o A2.
9. O recast dentro do papel entra como regra de prompt e de conteúdo escrito: reformular e seguir, no máximo um a cada dois ou três turnos, nunca metalinguagem. A correção completa continua no debrief.
10. Nenhuma conversa de profissão entra no slice sem passar na rubrica da seção 4 com um falante competente, e nenhum par de profissões é dado como prototipado sem uma rodada do protocolo da seção 5, com IA e com a árvore escrita.
11. Cache de áudio compartilhado só para fala fixa do pacote. Fala que cita memória do jogador não é reaproveitada entre usuários.

**Calendário e lembranças (RPG-31)**

12. O evento sazonal declara três formas de acesso (época, reprise, arquivo) e o contrato não aceita evento com lembrança funcional acessível por uma só.
13. O item de lembrança guarda procedência: evento, data real, data de jogo, como foi obtido (época, reprise ou arquivo) e uma linha da história. A marca de ano é um campo de exibição, sem efeito em regra nenhuma.
14. O álbum não mostra lacuna por ano perdido nem contagem de edições.
15. O evento tem estado próprio e reentrada: quem começou na época termina fora dela. Ligar e desligar o overlay não toca no save (teste pedido pelo RPG-31).
16. Aviso de evento: um, de abertura, opt-in, em termos de novidade. Sem contagem regressiva em aviso nem em tela.
17. Os NPCs âncora ganham falas de época por evento, e nenhuma fala de cobrança por ausência, em nenhum evento.
18. O playtest do evento pergunta, além do que a spec já pede: "você sentiu que precisava entrar para não perder algo?" Resposta "sim" é defeito a corrigir.

## 8. Alternativas descartadas

- **Deixar o modelo "saber" a profissão por conta própria.** O conhecimento geral do modelo sobre panificação ou Fasnet não tem data, fonte nem garantia, e a literatura mostra invenção mesmo com fonte na mão (3.1).
- **Usar um modelo como único juiz da qualidade.** Vieses conhecidos (3.8) e nenhuma garantia para alemão de iniciante. Serve de triagem.
- **Rubrica longa, com muitos critérios e escala de 1 a 5.** Benchmarks como o CharacterEval usam treze métricas; uma pessoa em dez minutos não usa. Sete critérios com 0 a 2 perdem nuance e ganham uso.
- **Variar a fala só subindo a aleatoriedade do modelo.** Varia a superfície e arrisca a voz e o nível (3.5).
- **Corrigir tudo na hora "porque é um app de idiomas".** Contraria a direção do dono e interrompe a conversa; a correção completa já tem lugar no debrief (3.7).
- **Item exclusivo da edição com vantagem de jogo.** Contraria o backlog (6.2, sinal 5).
- **Evento só pelo relógio real, com reprise anual e nada mais.** Quem perde espera um ano; é o caso de *Animal Crossing* sem a válvula do relógio (6.1).
- **Evento sempre disponível, sem época.** Tira o FOMO e também o sentido de calendário: a cidade deixa de mudar com o ano. O arquivo em modo de lembrança resolve sem apagar a época.
- **Contagem regressiva "só informativa".** Informa o mesmo que a data no calendário e acrescenta pressão (6.2, sinal 3).

## 9. Riscos e limites desta pesquisa

- A maior parte da literatura de conversa ancorada foi feita em inglês e com modelos anteriores aos atuais. Os limites citados são de ordem de grandeza, não medidas deste app.
- A rubrica e os cortes (11 de 14, vetos) não foram calibrados: nenhuma conversa real de NPC de profissão existe ainda. A primeira aplicação serve para ajustar a própria rubrica.
- O filtro de "fato sem lastro" por números, datas e nomes próprios deixa passar afirmação falsa sem esses marcadores ("pão de centeio não leva fermento"). A revisão humana do critério 1 continua necessária.
- A regra de 98% de cobertura vem de leitura. Para fala de NPC é aproximação.
- Não foi possível ler a página de ajuda da Epic sobre a volta de itens de passe (HTTP 403 para acesso automatizado); a informação vem da cobertura da Engadget. O volume complementar do CEFR no site do Conselho da Europa também devolveu 403 e não foi usado como fonte.
- Cinco DOIs (Wiley, ACM e Liebert: fontes 38, 53, 54, 56 e 57) devolvem 403 a acesso automatizado na página da editora. Título, autores e ano foram conferidos no registro do Crossref; o resumo de Przybylski et al. (2009) não está no registro e a descrição dele aqui vem da leitura anterior do artigo, sem nova conferência do texto.
- A r6r6t3 não estava no branch; se ela propuser algo diferente para avisos, vale a dela, e a seção 6.5 deve ser reconciliada pela r7r7t4.
- Nenhuma medição foi feita: nem latência, nem custo, nem playtest. Nenhuma chamada paga de API.

## 10. Fontes

Conferidas em 04/12/2026.

**Conversa ancorada, persona, memória e avaliação**

1. Lewis, P. et al. (2020). *Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks*. https://arxiv.org/abs/2005.11401
2. Shuster, K. et al. (2021). *Retrieval Augmentation Reduces Hallucination in Conversation*. https://arxiv.org/abs/2104.07567
3. Dinan, E. et al. (2018). *Wizard of Wikipedia: Knowledge-Powered Conversational Agents*. https://arxiv.org/abs/1811.01241
4. Dziri, N. et al. (2022). *On the Origin of Hallucinations in Conversational Models: Is it the Datasets or the Models?* https://arxiv.org/abs/2204.07931
5. Dziri, N. et al. (2022). *FaithDial: A Faithful Benchmark for Information-Seeking Dialogue*. https://arxiv.org/abs/2204.10757
6. Rashkin, H. et al. (2021). *Measuring Attribution in Natural Language Generation Models*. https://arxiv.org/abs/2112.12870
7. Rashkin, H. et al. (2021). *Increasing Faithfulness in Knowledge-Grounded Dialogue with Controllable Features*. https://arxiv.org/abs/2107.06963
8. Honovich, O. et al. (2021). *Q²: Evaluating Factual Consistency in Knowledge-Grounded Dialogues via Question Generation and Question Answering*. https://arxiv.org/abs/2104.08202
9. Wen, B. et al. (2024). *Know Your Limits: A Survey of Abstention in Large Language Models*. https://arxiv.org/abs/2407.18418
10. Shao, Y. et al. (2023). *Character-LLM: A Trainable Agent for Role-Playing*. https://arxiv.org/abs/2310.10158
11. Zhang, S. et al. (2018). *Personalizing Dialogue Agents: I have a dog, do you have pets too?* https://arxiv.org/abs/1801.07243
12. Welleck, S. et al. (2018). *Dialogue Natural Language Inference*. https://arxiv.org/abs/1811.00671
13. Tu, Q. et al. (2024). *CharacterEval: A Chinese Benchmark for Role-Playing Conversational Agent Evaluation*. https://arxiv.org/abs/2401.01275
14. Wang, Z. M. et al. (2023). *RoleLLM: Benchmarking, Eliciting, and Enhancing Role-Playing Abilities of Large Language Models*. https://arxiv.org/abs/2310.00746
15. Li, K. et al. (2024). *Measuring and Controlling Instruction (In)Stability in Language Model Dialogs*. https://arxiv.org/abs/2402.10962
16. Xu, J., Szlam, A. e Weston, J. (2021). *Beyond Goldfish Memory: Long-Term Open-Domain Conversation*. https://arxiv.org/abs/2107.07567
17. Park, J. S. et al. (2023). *Generative Agents: Interactive Simulacra of Human Behavior*. https://arxiv.org/abs/2304.03442
18. Packer, C. et al. (2023). *MemGPT: Towards LLMs as Operating Systems*. https://arxiv.org/abs/2310.08560
19. Maharana, A. et al. (2024). *Evaluating Very Long-Term Conversational Memory of LLM Agents*. https://arxiv.org/abs/2402.17753
20. See, A. et al. (2019). *What makes a good conversation? How controllable attributes affect human judgments*. https://arxiv.org/abs/1902.08654
21. Holtzman, A. et al. (2019). *The Curious Case of Neural Text Degeneration*. https://arxiv.org/abs/1904.09751
22. Adiwardana, D. et al. (2020). *Towards a Human-like Open-Domain Chatbot*. https://arxiv.org/abs/2001.09977
23. Mehri, S. e Eskenazi, M. (2020). *USR: An Unsupervised and Reference Free Evaluation Metric for Dialog Generation*. https://arxiv.org/abs/2005.00456
24. Mehri, S. e Eskenazi, M. (2020). *Unsupervised Evaluation of Interactive Dialog with DialoGPT*. https://arxiv.org/abs/2006.12719
25. Li, M., Weston, J. e Roller, S. (2019). *ACUTE-EVAL: Improved Dialogue Evaluation with Optimized Questions and Multi-turn Comparisons*. https://arxiv.org/abs/1909.03087
26. Zheng, L. et al. (2023). *Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena*. https://arxiv.org/abs/2306.05685
27. Anthropic. *Reduce hallucinations*. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations
28. Anthropic. *Keep Claude in character*. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/keep-claude-in-character
29. Ubisoft (19/03/2024). *How Ubisoft's New Generative AI Prototype Changes the Narrative for NPCs*. https://news.ubisoft.com/en-us/article/5qXdxhshJBXoanFZApdG3L/how-ubisofts-new-generative-ai-prototype-changes-the-narrative-for-npcs
30. Ruskin, E. (GDC 2012). *AI-driven Dynamic Dialog through Fuzzy Pattern Matching. Empower Your Writers!* https://www.gdcvault.com/play/1015528/AI-driven-Dynamic-Dialog-through
31. Short, E. (2016). *Beyond Branching: Quality-Based, Salience-Based, and Waypoint Narrative Structures*. https://emshort.blog/2016/04/12/beyond-branching-quality-based-and-salience-based-narrative-structures/

**Nível e retorno corretivo**

32. Imperial, J. M. e Tayyar Madabushi, H. (2023). *Flesch or Fumble? Evaluating Readability Standard Alignment of Instruction-Tuned Language Models*. https://aclanthology.org/2023.gem-1.18/
33. Malik, A. et al. (2024). *From Tarzan to Tolkien: Controlling the Language Proficiency Level of LLMs for Content Generation*. https://arxiv.org/abs/2406.03030
34. Hu, M. e Nation, P. (2000). *Unknown vocabulary density and reading comprehension* (cópia aberta). https://doi.org/10.26686/wgtn.12560354
35. Goethe-Institut. *Goethe-Zertifikat A1: Start Deutsch 1 — Wortliste*. https://www.goethe.de/pro/relaunch/prf/de/A1_SD1_Wortliste_02.pdf
36. DWDS. *Wortschatz für das Goethe-Zertifikat*. https://www.dwds.de/lemma/wortschatz-goethe-zertifikat
37. Lyster, R. e Ranta, L. (1997). *Corrective Feedback and Learner Uptake*. https://doi.org/10.1017/S0272263197001034
38. Li, S. (2010). *The Effectiveness of Corrective Feedback in SLA: A Meta-Analysis*. https://doi.org/10.1111/j.1467-9922.2010.00561.x
39. Lyster, R. e Saito, K. (2010). *Oral Feedback in Classroom SLA: A Meta-Analysis*. https://doi.org/10.1017/S0272263109990520

**Eventos sazonais, FOMO e motivação**

40. Nookipedia. *Nook Shopping seasonal event*. https://nookipedia.com/wiki/Nook_Shopping_seasonal_event
41. Nookipedia. *Time travel*. https://nookipedia.com/wiki/Time_travel
42. Guild Wars 2 Wiki. *Festival*. https://wiki.guildwars2.com/wiki/Festival
43. Guild Wars 2 Wiki. *Living World Season 1*. https://wiki.guildwars2.com/wiki/Living_World_Season_1
44. ArenaNet (2022). *Living World Season 1: "Flame and Frost" Returns on April 19*. https://www.guildwars2.com/en/news/living-world-season-1-flame-and-frost-returns-on-april-19/
45. Bungie (2020). *Building a Viable Future in Destiny 2*. https://www.bungie.net/7/en/News/article/49189
46. PC Gamer (23/08/2022). *Bungie will no longer sunset whole expansions from Destiny 2*. https://www.pcgamer.com/bungie-will-no-longer-sunset-whole-expansions-from-destiny-2
47. PC Gamer (2026). *Bungie un-cancels Destiny: Vaulted content is coming back…* https://www.pcgamer.com/games/bungie-un-cancels-destiny-vaulted-content-is-coming-back-as-new-leadership-promises-destiny-is-foundational-to-our-future/
48. Engadget (2024). *Fortnite Battle Pass rewards may appear in the shop under new Epic Games policy*. https://www.engadget.com/gaming/fortnite-battle-pass-rewards-may-appear-in-the-shop-under-new-epic-games-policy-220355795.html
49. PC Gamer (2021). *Halo Infinite won't feature loot boxes, and its battle passes last forever*. https://www.pcgamer.com/uk/halo-infinite-wont-feature-loot-boxes-and-its-battle-passes-last-forever
50. PC Gamer (2024). *Deep Rock Galactic is rolling out a feature to let you play old seasons*. https://www.pcgamer.com/games/fps/deep-rock-galactic-is-rolling-out-a-feature-to-let-you-play-old-seasons
51. DarkPattern.games. *Playing by Appointment*, *Daily Rewards*, *Artificial Scarcity*, *Complete the Collection*. https://www.darkpattern.games/pattern/10/playing-by-appointment.html · https://www.darkpattern.games/pattern/11/daily-rewards.html · https://www.darkpattern.games/pattern/27/artificial-scarcity.html · https://www.darkpattern.games/pattern/46/complete-the-collection.html
52. Petrovskaya, E. e Zendle, D. (2021). *Predatory Monetisation? A Categorisation of Unfair, Misleading and Aggressive Monetisation Techniques in Digital Games from the Player Perspective*. https://doi.org/10.1007/s10551-021-04970-6
53. King, D. L. e Delfabbro, P. H. (2018). *Predatory monetization schemes in video games (e.g. 'loot boxes') and internet gaming disorder*. https://doi.org/10.1111/add.14286
54. Hadi Mogavi, R. et al. (2022). *When Gamification Spoils Your Learning: A Qualitative Case Study of Gamification Misuse in a Language-Learning App*. https://doi.org/10.1145/3491140.3528274
55. Kahneman, D. e Tversky, A. (1979). *Prospect Theory: An Analysis of Decision under Risk*. https://doi.org/10.2307/1914185
56. Przybylski, A. K., Weinstein, N., Ryan, R. M. e Rigby, C. S. (2009). *Having to versus Wanting to Play: Background and Consequences of Harmonious versus Obsessive Engagement in Video Games*. https://doi.org/10.1089/cpb.2009.0083
57. Tyack, A. e Mekler, E. D. (2020). *Self-Determination Theory in HCI Games Research: Current Uses and Open Questions*. https://doi.org/10.1145/3313831.3376723

**Documentos do repositório consultados:** `CLAUDE.md`, `ROADMAP.md`, `DECISIONS.md` (D-03, D-11, D-34, D-76, D-84, D-90), `FINDINGS.md`, `docs/rpg-visao-backlog.md` (em `origin/main`), `docs/specs/W08-gamificacao.md`, `docs/specs/W24/pesquisa-calendario-profissoes.md`, `docs/specs/W24/pesquisa-vinculos-multirrota.md`, `docs/specs/W24/pesquisa-episodios-historicos.md`, `docs/research/freiburg-viva/02-voz-elevenlabs.md`, `docs/research/freiburg-viva/03-design-rpg-social.md`, `src/lib/prompts.ts`, `src/lib/scenario/memory.ts`.
