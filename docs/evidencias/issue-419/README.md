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

Comparei os pares de câmera equivalente entregues na #401 com novos frames da base integrada sem alterar a geometria. A praça anterior à missão era uma sequência de casas semelhantes com grande telhado no centro. Hoje, a silhueta do Münster em arenito, a empena escalonada, o Kaufhaus vermelho, os toldos e as frentes das lojas permitem reconhecer o lugar. O Bächle e o mercado ocupam a praça, em vez de ampliar a região. O enquadramento inicial de jogo, especialmente no celular, ainda deixa algumas placas pequenas; os rótulos nos prompts próximos e nas interações são legíveis. O nome do estabelecimento e o idioma local são os mesmos na ida e na volta. Saint-Claire usa praça de pedra clara, telhados de ardósia e a gare como referência, não reusa a fachada dominante de Freiburg; o vagão tem uma leitura simples de origem/destino, mudança do anúncio e passageiro. As salas recortadas são distintas pelos móveis e objetivos, sem espaço interno excessivo.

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

## Jogada independente · celular (toque)

Partida limpa em 390×844 CSS, DPR 1, touchscreen real emulado e joystick por eventos de toque. O início usa domingo 10/01/2027 às 22h (sem as duas feiras); depois da pista, segunda-feira 11/01 às 11h para visitar os NPCs em expediente. Sem mudar o nível, inventário, Run ou posição por código. A redução de movimento foi habilitada nos dois perfis.

[Log de interação](celular/execucao.txt) · [asserts de região, ponto, checkpoint e save](celular/celular-revisao.json) · 28 imagens próprias.

1. [Rua](celular/celular-rua-inicial.jpg), [embarque livre](celular/celular-painel-ida-livre.jpg), [recarga no vagão](celular/celular-reload-vagao.jpg), [chegada sem pista](celular/celular-gare-livre.jpg). Entrei no [arquivo francês e recarreguei dentro](celular/celular-reload-arquivo-visita.jpg), depois «Voltar ao meu caderno» restaurou exatamente `(-28,7; 8,5)`, o ponto de embarque alemão, sem criar Run, passagem ou item.
2. Canhoto encontrado normalmente; [Bolsa da Aventura](celular/celular-diario-mesmo-canhoto.jpg) confirma o mesmo item. [Oficina vazia pela rotina](celular/celular-oficina-entrada.jpg), [recarga após o joystick](celular/celular-reload-oficina.jpg), [saída](celular/celular-oficina-calcada.jpg) na calçada correta e campainha. Inscrição lida no Diário e [relida no 3D](celular/celular-gravura-compartilhada.jpg).
3. [Porta](celular/celular-porta-feira.jpg) → [aviso fechado e link para a caixa](celular/celular-feira-fechada-aviso.jpg) (domingo fora do evento). A tentativa não mudou região nem Run. A caixa forneceu apenas uma cópia, consumiu o canhoto e abriu a pista sem esperar.
4. [Partida narrativa](celular/celular-painel-ida-historia.jpg), [vagão](celular/celular-vagao-ida-historia.jpg), [chegada orientada](celular/celular-gare-historia.jpg), [reload](celular/celular-reload-saint-claire.jpg). Saí do álbum opcional sem revelar a foto e prossegui normalmente para [Nadia](celular/celular-arquivo.jpg), [Lucie](celular/celular-padaria.jpg) e carta. Os documentos, evidências e perfil alemães permaneceram iguais durante toda a visita narrativa (incluindo 16 s de espera). Nenhuma escrita no checkpoint do caderno fr.
5. [Escolha de empréstimo](celular/celular-escolha.jpg), [volta](celular/celular-vagao-volta-historia.jpg), [reencontro](celular/celular-reencontro-vitrine.jpg) e [vitrine após reload](celular/celular-reload-vitrine.jpg). Mesmo spawn da Haltestelle `(-26; 9,5)`, mesma calçada da oficina, inventário sem relógio/carta/passagem, final exclusivo `fim-vitrine`. Teste de rotina do café repetido; memória gravada quando Sommer estava presente. Zero erros de página.

| Vitrine antes da viagem | Vitrine após reencontro empréstimo |
|---|---|
| ![Vitrine vazia](celular/celular-vitrine-antes.jpg) | ![Relógio na vitrine](celular/celular-vitrine-depois.jpg) |

## Reproduzir

```sh
npm run dev -- --host 127.0.0.1 --port 5419 --strictPort
# outro terminal
export NODE_PATH=/usr/lib/node_modules/playwright/node_modules
export CHROMIUM_PATH=/opt/pw-browsers/chromium-1255/chrome-linux64/chrome
PROFILE=desktop REVIEW_DPR=.7 node scripts/world/revisao-419.mjs http://127.0.0.1:5419 docs/evidencias/issue-419/desktop
PROFILE=celular REVIEW_DPR=1 node scripts/world/revisao-419.mjs http://127.0.0.1:5419 docs/evidencias/issue-419/celular
# Regra da ajuda isolada (no mesmo navegador, não simula o save)
PROFILE=celular REPRO=ajuda node scripts/world/revisao-419.mjs http://127.0.0.1:5419 /tmp/repro-ajuda
```

Os ensaios foram feitos pelo agente operando a UI via Playwright, não um playtest humano. Os testes usam somente perfil, níveis e calendário controlados. O diagnóstico lê coordenadas/render do motor (e focaliza somente os closes declarados), sem chamar a API de mover/avançar quest. As capturas e os logs de falas indicam indisponibilidade da voz nativa (`synthesis-failed`) no Chromium headless; as rotas assistidas funcionaram. DPR menor no desktop é uma condição do teste por software, não a configuração proposta para um aparelho físico.

## Verificação final e jornada de regressão da #401

- [Check inicial](verificacao-base.txt): 130 arquivos, 1.552 aprovados, 3 pulados.
- [Check + build finais](verificacao.txt): **exit 0**, 130 arquivos, **1.555 aprovados, 3 pulados** (1.558); TypeScript/oxlint verdes. Site 3.529.705 bytes, Artifact local 9.096.830 bytes (<16 MB).
- Executado o roteiro original com os dois finais e acréscimos t6 (inclui caderno, segredo do Weihnachtsmarkt, comentários da vizinhança, café e postal após dois dias jogados, com reload e releitura na Bolsa). A primeira execução da base em DPR 1 foi interrompida pelo encerramento do processo da ferramenta (143) depois de completar o final celular e chegar à etapa de retorno alemão desktop. Não a contabilizei como aprovação. A execução integral final, em processo destacado, terminou com **JORNADA-317 OK! / exit 0**, sem erros de página. [Log](jornada-regressao/execucao.txt) · [dados brutos e transições](jornada-regressao/jornada-317.json) · 19 capturas na mesma pasta. A única alteração de roteiro funcional foi o rótulo corrigido do segredo; DPR/timeout são opções do ensaio, não do motor.

```sh
JOURNEY_DESKTOP_DPR=.7 JOURNEY_TIMEOUT_MS=240000 node scripts/world/jornada-317.mjs http://127.0.0.1:5419 docs/evidencias/issue-419/jornada-regressao
npm run check && npm run build
```

Medidas do roteiro final em Chromium 159, **SwiftShader software**, Leve, celular DPR 1 e desktop DPR 0,7 (não comparar FPS absoluto com T6 DPR 1 ou certificar 30 FPS físicos). O heap é de JS, não memória GPU.

| Perfil / local | FPS médio | Draws máx. | Triângulos máx. | Heap JS usado/total MB |
|---|---:|---:|---:|---:|
| Celular · Freiburg | 6,80 | 56 | 48.089 | 62,4 / 77,6 |
| Celular · Saint-Claire | 13,83 | 49 | 38.640 | 84,6 / 128,4 |
| Desktop · Freiburg | 4,53 | 76 | 54.619 | 61,4 / 78,3 |
| Desktop · Saint-Claire | 4,89 | 58 | 42.804 | 76,9 / 96,6 |

O pico amostrado fica abaixo de 80 draws/60 mil triângulos em Leve. Nas jogadas independentes, os checkpoints Leve também ficaram abaixo dos orçamentos (pico exterior 77 draws e 48.655 triângulos no desktop alemão; 71/47.225 no celular alemão). Montagem de interiores no script: 0,507–1,629 s; saída: 3,131–4,991 s; desembarque: 1,627–4,331 s; boot: 5,687–8,298 s (incluem render em software). Não são garantias de latência em hardware físico.

[Postal relido na Bolsa](jornada-regressao/15-celular-postal-relido-bolsa.jpg) · [Reencontro família pela rota noturna](jornada-regressao/16-desktop-familia-reencontro.jpg)

Nenhum merge, push, PR ou publicação/deploy foi feito. O trabalho continua na branch da issue para o orquestrador.
