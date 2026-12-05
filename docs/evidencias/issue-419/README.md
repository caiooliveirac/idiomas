# #419 · Revisão independente da aventura #317

Base examinada: `a4a43c7f` (r2t6 integrada em `mission/317`). A prova é do aplicativo local em Chromium, com os objetos e a posição obtidos na própria UI. Sem GPU física, serviços de voz externos, acesso à produção ou publicação.

## Achados da rodada

| Severidade | Achado | Resolução |
|---|---|---|
| Aprendizagem | Na escuta, **Ver o texto → Voltar → reabrir → acertar** apagava a ajuda e registrava `independente` no Run e no evento. O mesmo remontar existia no Diário. | Corrigido no desafio compartilhado: glosa, transcrição, consulta de palavra ou erro marcam a aresta por quest no dia da sessão, inclusive ao trocar de janela. Evidência e `hints` coerentes; não marca outra aresta. Sem persistir uma segunda estrutura de progresso. |
| Estado | Se o inventário confirma a entrega do relógio à família e a gravação do Run é interrompida, o empréstimo ainda estava disponível. O reencontro do empréstimo exigiria uma peça já entregue. | Nova condição negativa por operação material do próprio grafo, aplicada pelo mesmo motor no Diário e no 3D. Repetir a entrega à família conclui a decisão idempotentemente. Teste simula somente a interrupção entre os dois documentos do D-91. |
| Navegação / história | Sair pela porta da Bibliothèque sem virar a foto mantinha o objetivo no álbum, apesar de a exploração ser opcional. | Fechar o álbum fisicamente reutiliza `re-album-voltar`: volta a `archives` sem receber foto, sem flag do segredo; reentrar e folhear continua possível. A saída nunca depende da quest. |
| Rotina / história | Era possível registrar café com a relojoeira à noite, em uma oficina vazia, e registrar um momento de calendário mesmo após ficar indisponível. | Café e guia respeitam a presença de Sommer. A execução relê o snapshot/relógio e confere alvo e momento. Caderno continua legível sem NPC (anotação escrita). A placa do segredo corresponde ao período real do Weihnachtsmarkt, e a glosa de `Tannennadel` é agulha de abeto. |
| Continuidade | Na fala B1 do final família, Sommer dizia ter deixado livre por anos o espaço da gaveta em que o relógio ficou guardado. | Texto e glosa agora dizem que a peça esteve todos esses anos na gaveta e que o espaço finalmente está livre. |

## Regressão de aprendizagem — antes e depois

Antes: [log](antes/ajuda.txt), [Run e evento lidos do navegador](antes/ajuda.json). O teste falhou com `edge: re-anuncio`, `tipo: independente`, `hints: 0` após exibir a transcrição. Depois: [log da mesma interação, por teclado](depois/ajuda.txt), `edge: re-anuncio-ajuda`, `tipo: assistida`, `hints: 1`.

| Antes | Depois |
|---|---|
| ![Transcrição aberta na base](antes/transcricao.jpg) | ![Transcrição aberta após correção](depois/transcricao-desktop.jpg) |

## Leitura das fachadas e direção de arte

Comparei os pares de câmera equivalente entregues na #401 com novos frames da base integrada sem alterar a geometria. A praça anterior à missão era uma sequência de casas semelhantes com grande telhado no centro. Hoje, a silhueta do Münster em arenito, a empena escalonada, o Kaufhaus vermelho, as toldas e as frentes das lojas permitem reconhecer o lugar. O Bächle e o mercado ocupam a praça, em vez de ampliar a região. O enquadramento inicial de jogo, especialmente no celular, ainda deixa algumas placas pequenas; os rótulos nos prompts próximos e nas interações são legíveis. O nome do estabelecimento e o idioma local são os mesmos na ida e na volta. Saint-Claire usa praça de pedra clara, telhados de ardósia e a gare como referência, não reusa a fachada dominante de Freiburg; o vagão tem uma leitura simples de origem/destino, mudança do anúncio e passageiro. As salas recortadas são distintas pelos móveis e objetivos, sem espaço interno excessivo.

| Antes da missão (captura histórica #401) | Base integrada (captura própria #419) |
|---|---|
| ![Praça anterior, desktop](../issue-401/00-antes-main-praca-desktop.jpg) | ![Praça atual, desktop](antes/00-depois-branch-praca-desktop.jpg) |
| ![Praça anterior, celular](../issue-401/00-antes-main-praca-celular.jpg) | ![Praça atual, celular](antes/00-depois-branch-praca-celular.jpg) |

### Pendências de baixo risco que não exigem nova rodada criativa

- Na câmera alta, a leitura de placas físicas e pequenos adereços fica dependente da aproximação/orientação; no celular o aviso de desempenho pode encobrir temporariamente o objetivo (dispensável). Algumas frentes e o entorno da parada ainda têm gramado/calçada pouco mobiliada. Sem expandir mapa nem refazer arte.
- O título «Voltar à praça» no Mundo (beta) troca para a vista anterior, enquanto «Voltar ao meu caderno» é o retorno espacial da visita. Funciona, mas vale refinar essa sinalização em futura rodada de navegação.
- Sem validação de voz nativa e GPU/Android/iPhone reais; os limites de W24 não estão encerrados por medições SwiftShader. Sem animação adicional de troca de lugar, interiores de todos os lotes, nova locomotiva ou transferência da coordenada entre dispositivos.

Créditos auditados no registro existente: [CREDITS](../../../public/world/CREDITS.md) e [kit.json](../../../src/lib/world/kit.json). Freiburg é estilização declarada, Saint-Claire e linha são ficção; [fio criativo](../../rpg-fio-317.md). Nenhum asset/binário de runtime novo nesta revisão.

## Jogada independente · desktop (teclado)

Partida limpa em 1280×800 CSS, DPR 0,7 para aliviar a rasterização por software. W percorreu a rua e o interior; F abriu/saiu pelas soleiras; Enter ativou os controles de caminho e diálogo focados. Os caminhos foram percorridos pela simulação normal (sem setar posição ou Run). As vistas sem diálogo são frames JPEG do próprio canvas DEV, devido ao compositor SwiftShader; os diálogos, o Diário e o vagão são capturas da página. Os dois closes da vitrine usam a mesma câmera diagnóstica, restaurada antes de jogar.

[Log de interação](desktop/execucao.txt) · [Run, coordenadas, checkpoints, eventos e asserções](desktop/desktop-revisao.json) · 26 imagens próprias.

1. [Rua e Münster](desktop/desktop-rua-inicial.jpg), [oficina](desktop/desktop-oficina-entrada.jpg), [recarga dentro, além do spawn](desktop/desktop-reload-oficina.jpg). A posição interna `(-0,159; 0,886)` e a pilha de retorno não mudaram. Saída para `(-28,5; -10,1)`, mesma calçada.
2. [O canhoto do 3D no Inventário do Diário](desktop/desktop-diario-mesmo-canhoto.jpg), [Sommer revista sem repetir recompensa](desktop/desktop-sommer-repetida.jpg), [inscrição lida no Diário reconhecida na Bolsa do 3D](desktop/desktop-gravura-compartilhada.jpg). A inscrição continuou assistida mesmo após voltar do desafio; a leitura do canhoto, feita sem ajuda, permaneceu independente.
3. [Soleira da feira](desktop/desktop-porta-feira.jpg), [sala de leitura aberta](desktop/desktop-sala-feira-aberta.jpg): calendário fixado em 05/12/2026 11h, depois 22h já dentro. Leitura e saída continuaram possíveis.
4. [Painel](desktop/desktop-painel-ida-historia.jpg), [vagão](desktop/desktop-vagao-ida-historia.jpg), [vagão recarregado](desktop/desktop-reload-vagao.jpg), [Gare](desktop/desktop-gare-historia.jpg) e [recarga em Saint-Claire](desktop/desktop-reload-saint-claire.jpg). A posição da plataforma francesa `(-2; 18,4)`, a viagem, item e nó sobreviveram à recarga. Saí do álbum sem virar a foto (retomou `archives`), depois voltei e descobri o verso.
5. [Archives](desktop/desktop-arquivo.jpg), [Boulangerie](desktop/desktop-padaria.jpg), [decisão](desktop/desktop-escolha.jpg), [volta ferroviária](desktop/desktop-vagao-volta-historia.jpg) e [reencontro família](desktop/desktop-reencontro-familia.jpg). Chegada alemã `(-26; 9,5)`. O relógio, a carta e a passagem saíram da Bolsa, final `fim-familia` exclusivo. Café indisponível às 22h e disponível às 11h. Reload conservou o retrato e a decisão.
6. Durante o ato francês, incluindo um intervalo real de 16 s, os documentos alemães `l-de/days` e `l-de/game/quests`, as evidências alemãs já gravadas, níveis CEFR, idioma atual e checkpoint francês ficaram iguais. As evidências novas de Nadia, foto, Lucie, carta e retorno pertencem ao namespace francês. Zero erros JavaScript de página.

| Vitrine antes da viagem | Vitrine após reencontro família |
|---|---|
| ![Vitrine vazia](desktop/desktop-vitrine-antes.jpg) | ![Hanna na vitrine](desktop/desktop-vitrine-depois.jpg) |

