# W24 · Dez missões autorais de Freiburg (#391)

RPG-08/17/22 · Ficção contemporânea em lugares de Freiburg, alemão como piloto. Base: [motor de quest multirrota](missao-multirrota-exemplo.md), [simulação anti-softlock](simulacao-anti-softlock.md) e [backlog RPG](../../rpg-visao-backlog.md). Sem pesquisa adicional nesta implementação.

- [x] Entrega — Os programas do coreto (`ms-entrega`)
- [x] Investigação — A placa das aves (`ms-investigacao`)
- [x] Encomenda — Um peso para as folhas (`ms-encomenda`)
- [x] Troca — De banca em banca (`ms-troca`)
- [x] Emprego de um dia — O turno dos guarda-chuvas (`ms-emprego`)
- [x] Ajudar vizinho — Um canto para os vasos (`ms-vizinho`)
- [x] Mal-entendido de idioma — Xícara ou bolsa? (`ms-malentendido`)
- [x] Perdido na cidade — A torre certa (`ms-perdido`)
- [x] Festa — Um lugar no Hoffest (`ms-festa`)
- [x] Segredo de família — As raposas de papel (`ms-segredo`)

## Handoff t1 → t2

- Uma missão por arquivo em `src/lib/rpg/packs/missoes/`, exportando um `MissaoDef` de `tipos.ts`. Importe e acrescente **uma entrada** em `CONTEUDO` do `index.ts`; `MISSOES`, `MISSOES_PACK`, cartões e testes surgem daí. A lista `finais` associa id do nó terminal ao rótulo em português; `falhas` associa nó de erro a `aconteceu` e `reparo`. O Diário usa esses dados, não deduz a rota pelo texto da fala.
- Use `FREIBURG` (língua/região nos dados), lugares de `LUGARES`, ids `ms-…` únicos, cinco níveis de ajuda (`H`); `comAjuda(edge, line, alvo)` gera a gêmea `-ajuda` com mesmos efeitos/op. Cada desafio tem `PilotLine` A0/B1, glosa e unidades presentes no texto. Fatos de `marca` entram em `fatos`; `lembra` tem fala em `memoria`. Itens críticos protegidos; recompensas finais pela operação idempotente já existente. Evite `requer` de um item que a própria operação já consumiu (reenvio); `tomar` já verifica saldo.
- `caminhos.ts` percorre estados lógicos simples (nó, checkpoint, flags, itens e ops), não apenas nós: ciclos sem progresso são cortados, convergências mantêm cada sequência. Testa contextos estáveis de skill/evento/companhia; `validate` continua cobrindo todas as recuperações e desaparecimento de recursos/NPCs. `missoes.test.ts` e `Missoes.test.ts` são orientados pela lista.
- Saves existentes `rpg/quest-<id>`, `rpg/inv`, `rpg/bonds`, `rpg/prov`. O nó final identifica a rota sem migração; a evidência só vem de desafio, sem XP por clique. A tela de missão usa o motor atual; a #342 continua dona exclusivamente do gerador procedural em `diretor/`.
- O handoff está concluído em t2 (#409): cinco arquivos, registro pela lista, capturas e revisão dos cartões. O Diretor de Mundo continua fora do escopo.

### Ciclo 1 — conteúdo
Crítica: a recuperação com inventário/flags preservados não pode depender do NPC nem consumir o mesmo item novamente. Refinamento: recipientes/avisos autorizados, item crítico protegido, aquisição com op compartilhada e retomada na entrega; testes exercitam todos os estados/rotas.

### Ciclo 2 — Diário e navegador
Crítica: o player não deve receber mais cinco botões soltos, perder o estado ao alternar ou precisar rolar horizontalmente para ler a reparação. Refinamento: cartões recolhíveis, cache de Runs por id, save imediato das escolhas, texto de contratempo e botões com quebra de linha. Roteiros reais em [issue-392](../../evidencias/issue-392/).

## t2 — Gente e conversa (#409)

| Missão | Caminhos de natureza distinta / desfechos | Contratempo jogável |
|---|---|---|
| Vizinho | Ler o favor e levar os vasinhos (muda de hortelã); negociar a divisão (Oskar lembra do trabalho a dois); emprestar o carrinho da Bolsa, devolvido ao armário (placa de barro). | Vaso atrapalha a porta; afastar os vasos e voltar ao recado. Mesmo se perder o carrinho, o favor tem solução sem objeto. |
| Mal-entendido | Confirmar com Lea que `die Tasse` é xícara, não `die Tasche` (bolsa), ou comparar os cartões/objetos pelo lugar onde estão. Porta-copo ou cartão ilustrado; memórias distintas. | Oferecer a bolsa é parte da história; esclarecer a palavra é a ação de reparo em ambos os caminhos. Nenhuma evidência antes da correção. |
| Perdido | Pedir orientação a um morador e caminhar junto (gratidão de Sana) ou ler o mapa e ajudar Sana a guiar a caminhada pelo Schwabentor (mapa de bolso). | Chegada à Augustinerplatz em vez da Münsterplatz; voltar a pé à Gerberau e confirmar a direção. |
| Festa | Ler a solicitação e levar copos do armário à mesa (Dina e seu copo pintado); combinar uma roda de adivinhas depois do trabalho (Milo e seu livrinho). | Música alta incomoda quem ainda trabalha; baixar o volume e escolher como preparar a festa. Nenhum evento ou hora real como requisito. |
| Segredo | Contar a Ida em particular com autorização de Elke; guardar uma raposinha oferecida e manter a autoria em segredo; devolver a caixa fechada e deixar a conversa com Elke. Cada final tem um fato lembrado distinto. | Começar a abrir a caixa em público; fechar antes de expor o conteúdo, pedir desculpa e sair da roda. |

### Ciclo 1 (t2) — conteúdo
Crítica: a rota de empréstimo precisa usar um objeto real do inventário sem virar requisito geral; a terceira escolha da família precisa respeitar a autoria mesmo se o jogador mudar de ideia após conversar. Refinamento: carrinho opcional com consumo no empréstimo e volta ao recado se ausente; caixa protegida, devolvida em todos os finais, permissão privada declarada por fato e recado reservado autorizado. O engano Tasse/Tasche precede os desafios por construção. Ensino A0/B1 usa unidades já existentes, sem novos contratos.

### Ciclo 2 (t2) — Diário, linguagem e consequências
Crítica: dez cartões em lista única exigem muita rolagem no celular, e a etiqueta de unidade praticada precisa corresponder à função linguística, não só a uma palavra encontrada na fala. Refinamento: grupos "Afazeres e ofícios" / "Gente e conversa", filtro com contagem global e por grupo, microcopy dos dez cartões e reparos. Ajustes nas falas e glosas para vincular favor, devolução, desculpa, localização, direção, hora e acordo às unidades do currículo. Os testes também verificam as três memórias exclusivas, a caixa devolvida, a diferença entre as duas palavras, a contribuição da festa e a volta da praça errada. Reaproveitado o save de Run, Bolsa, procedência e Pessoas. O check integral encontrou sobrenome reservado à moradora gerada; Marlene passou a Hager, sem alterar o ID nem as rotas da personagem, e o teste de moradores passou.

**Evidências locais:** [dez contratempos](../../evidencias/issue-391/README.md) e [roteiros, enumeração e capturas complementares da t2](../../evidencias/issue-409/README.md). As cinco primeiras missões foram reexecutadas na UI junto das novas missões para verificar os dez cartões após o agrupamento e atualizar a microcopy das capturas.

**Próxima ação / pendências:** t3 (#415) concluída: as dez missões foram jogadas em 25 rotas no navegador (A0/B1, celular/desktop, com recargas e reparos), com correções de evidência assistida, desafios linguísticos obrigatórios em troca/investigação/encomenda, alemão/glosas, botão Fechar móvel, testes e recaptura das 10 telas em [issue-391](../../evidencias/issue-391/README.md) e [issue-415](../../evidencias/issue-415/README.md). A publicação/integração é do orquestrador; aprendizagem humana, revisão de falante nativo, áudio online e FPS em aparelho físico continuam não comprovados. O lote #391 é intencionalmente alemão/Freiburg; os outros cadernos não recebem essas dez missões.


## Saint-Claire — #424 t2 / #426 (RPG-08, RPG-17, RPG-18)

Cinco histórias originais contemporâneas, no mesmo motor e validador. As identidades e lugares acordados com #425 são usados sem criar fichas ou horários concorrentes; o relógio, a carta, o álbum e a história de Élise não entram nestes enredos. Tratamento em francês: **vous** com moradores e visitantes no primeiro encontro, glosas e explicações em PT.

- [x] Entrega — Douze petits pains (`ms-fr-entrega`): Lucie, Marcel e Colette; quantidade/prazo e entrega em mãos ou depósito no bistrô.
- [x] Investigação — Le livre sous la pluie (`ms-fr-investigacao`): Inès, Nadia e Gaspard; ficha ou testemunho, devolução pessoal ou malote autorizado.
- [x] Troca — Les pots d’Odile (`ms-fr-troca`): Colette e Odile; troca por lavanda ou serviço na banca por mel.
- [x] Rádio — On change de lieu (`ms-fr-radio`): Yasmine e Théo; aviso lido e lacuna escrita para locução ou boletim, com modelo assistido.
- [x] Direções — Par ici, la sortie ! (`ms-fr-perdido`): Bastien e Gaspard; orientar a viajante ou acompanhá-la ao quiosque.
- [x] Cada missão: dois finais com recompensa idempotente e memória, contratempos reparáveis; A0/A1 com glosa visível, cinco degraus, B1 com auxílio sob demanda; testes de todo o grafo e de todos os caminhos da lista de quinze.
- [x] Diário do caderno francês (cinco cartões nova/em andamento/concluída); alemão conserva dez. Runs locais novos em `l-fr/rpg/quests/`, eventos em `l-fr/events/`; bolsa, procedência e vínculos globais. Nome de região derivado dos metadados. Nenhum XP por passar nó, escolher resposta ou abrir texto.

### Ciclo 1 — conteúdo e motor
Crítica: cada NPC pode estar ausente e a ajuda não deve dar outro prêmio; nenhum item de entrega/devolução pode sumir da Bolsa. Refinamento: rotas de comprovante, ficha e caixa funcionam sem atendimento, voltas declaradas para a escolha, itens críticos protegidos e uma op de desfecho por missão; mesma gêmea assistida, fatos e memórias da rota. Cinco unidades de função linguística com chunks da própria fala. A investigação de livro não usa nenhum objeto do relógio.

### Ciclo 2 — Diário e aprendizagem
Crítica: distinguir a identificação de uma fala de produção oral/escrita; glosa e erro precisam sobreviver ao fechar/retomar o desafio. Refinamento: cartas compactas de Saint-Claire, glosa inicial A0 marcada assistida, ajuda H acessível dentro do desafio, persistência de pistas/erros, prática escrita de lacunas da rádio com feedback e modelo de recuperação. A conclusão registra o favor narrativo, sem XP; com fichas #425 presentes, o Diário também registra o favor no save do morador em francês. O inventário global da D-91 permanece.

**Prova local:** [roteiro #426](../../evidencias/issue-426/README.md) (capturas espelhadas em [issue-424/missoes](../../evidencias/issue-424/missoes/)): celular 390×844 em Chromium, duas rotas por missão, cinco reparos, retorno ao Diário, recarga no meio do pedido, comparação A0/B1, gravação francesa e filtro alemão. A revisão de falante nativo, voz online, uso no dispositivo físico e a jornada 3D integrada com #425/#427 são da t4 (e validação humana posterior).

- [x] Check e build locais verdes: 175 arquivos de teste, 2.211 testes passaram, 3 ignorados; Artifact local abaixo de 16 MB, sem publicar. [Log](../../evidencias/issue-426/check-build.txt).

**Revisão do PR #426:** o Mundo (beta) suspende interações de moradores ao abrir o Diário completo e relê a memória ao voltar; a história encenada conserva marcas de tradução/transcrição e erros por aresta enquanto o painel está aberto, mesmo após Voltar e reabrir o desafio. [Regressões de UI e save](../../evidencias/issue-426/README.md#regressão-da-revisão-automática-do-pr).

**Revisão de presença (#426):** as representações fixas de Frau Sommer e Herr Brandt na Münsterplatz têm precedência sobre a população dinâmica durante suas visitas à feira, preservando a interação da história do relógio. Os testes cobrem as três janelas de visita, seus limites e a elegibilidade das vagas nos demais lugares, sem alterar fichas ou rotinas.
