# #381 · Evidências do trem e ato francês

## O que foi jogado

Aplicação real no Mundo (beta), sem janela Aventura/Diário para avançar a história e sem salto pelo atlas. Chromium 390 × 844 emulado, toque real, 05/12/2026 às 11h locais, caderno alemão A1 e perfil francês B1; serviços externos bloqueados. O script só fixa perfis/relógio/preferência de vista; os itens, Run e coordenadas são produzidos pela UI, colisões, portas e motor. As retomadas usam storageStates **reais**, locais a /tmp, nunca fixtures de progresso. Os JSONs commitados extraem apenas os checkpoints/relatórios da partida.

### Percurso principal (empréstimo)

1. [Segmento de ida](segmento-ida/jornada.txt), [checkpoints](segmento-ida/checkpoints.json): canhoto, oficina de Sommer, consulta externa, pista → painel → vagão → reload do vagão (interação selecionada e anúncio já lido) → desembarque (-2;18,4) → consulta do atlas sem viajar por ele → reload na Gare → entrada na biblioteca, **toque no álbum real**, descoberta da cópia.
2. [Segmento de arquivo](celular-vitrine-ato-frances-jornada.json): entrou nas Archives, caminhou até Nadia, fechou o painel e recarregou em (2,224369; -0,439548), além do spawn da sala; posição e pilha de retorno idênticas. Conversou com Nadia e chegou à padaria. Um toque de automação no botão de ajuda não foi recebido após a fala nativa falhar, mas a UI continuou textual; [log e captura do teste interrompido](segmento-ato-frances/). Retomada a partir **do save da própria partida** no balcão.
3. [Padaria, autorização, escolha](celular-vitrine-padaria-jornada.json): Lucie permite ler a carta; leitura assistida, duas propostas e empréstimo, Run retour. [Comparação de documentos](isolamento-segmentos.json): os perfis de/fr, quests do caderno e o documento de dia (300 s de Campanha de) são iguais entre reload no arquivo e escolha na padaria; eventos do ato francês só em l-fr, caderno francês não recebe checkpoint, idioma ativo de.
4. [Volta](segmento-volta/jornada.txt) e [checkpoints](segmento-volta/checkpoints.json): painel Départs, anúncio francês, skip em um toque, despedida e Haltestelle (-26;9,5), passagem consumida pelo Run reencontro. Retomada do checkpoint real antes da vitrine para concluir a entrega após a interrupção do executor: [reunião confirmada](celular-vitrine-reuniao-jornada.json), fim-vitrine, sem relógio/carta/passagem na Bolsa; cópia única e registro preservados.
5. [Memória](celular-vitrine-memoria-jornada.json) e [jornada final](celular-vitrine-final-jornada.json): saudação nova de Sommer após reload, saída à mesma calçada da oficina. Na primeira aferição o teste comparou com o snapshot anterior em localStorage, e o pagehide descarregou o ponto seguro **mais recente**, como D-106 prevê ([log](segmento-memoria/jornada.txt)). Corrigida a asserção para comparar o checkpoint em memória que será salvo no pagehide; nova recarga comprovou o ponto (-28,5; -10,3256), Run/inventário idênticos, fim-vitrine/terminada e zero erros de página. As imagens de antes/depois são do mesmo jogo, sem criar flags de arte.

Os segmentos não alegam um cronômetro humano nem uma execução única sem interrupções. A primeira passagem do fluxo foi retomada quando o compositor/executor limitou o ensaio de software. Repetições partem do último checkpoint realmente produzido (inclusive a bifurcação da carta), não editam o conteúdo da aventura.

### Complementos

**Viagem livre, caderno francês, sem Run:** partida de Saint-Claire, vagão com passageiro e anúncio, reload com estado idêntico, chegada a Freiburg (-26;9,5), 16 s de visita sem contar tempo nem mudar documentos do caderno, volta em um toque e reload durante o desembarque, chegada à Gare (-2;18,4). Sem quest, item, evento, acesso de gravação ao checkpoint alemão ou erro de página. A estação de estudo original nas Archives abriu Cards no caderno francês. [Jornada](livre-fr-celular-jornada.json).

**Segundo desfecho completo:** retomada do checkpoint real da carta, escolha de devolução à família, relógio visível na padaria francesa; nova jornada de retorno desde a escolha (canvas menor no ensaio auxiliar, toque), skip, Haltestelle, entrega da carta e saudação de Sommer sobre o retrato de Hanna, Run `fim-familia`/terminada, flags exclusivas de devolução e reencontro, apenas registro/foto na Bolsa. Reload preservou Run, inventário e local seguro (-28,5; -10,34); documentos de estudo iguais na visita, zero erros de página. [Jornada](celular-familia-escolha-jornada.json) e [relógio](celular-familia-05-relogio-familia.jpg), [retorno/final](celular-familia-retorno-jornada.json) e [log](celular-familia-retorno.txt); ambos os desfechos e suas arestas/projeções também têm testes da ponte.

**Artifact local offline:** com o HTML construído (9.078.983 bytes) hospedado em documento UTF-8/viewport, Chromium repetiu a viagem livre, reload no vagão, dois spawns exatos e skip na volta, sem Run, sem alterar o checkpoint do outro idioma e sem erros de página. Bloqueadas todas as requisições externas; zero pedidos a /world/, /src/ ou /assets/. O primeiro ensaio abriu incorretamente o fragmento sem charset do hospedeiro; o ajuste foi apenas no harness, não em código do jogo (`npm run lint` novamente verde). [Resultado](artifact-offline.json), [log](artifact-offline.txt) e [primeira tentativa](artifact-ciclo1/). Não publicado.

## Galeria

| Etapa | Captura |
|---|---|
| Partidas na Haltestelle | ![Abfahrten](celular-vitrine-01-painel-partidas.jpg) |
| Vagão: janela, passageiro, anúncio | ![Vagão](celular-vitrine-02-vagao.jpg) |
| Desembarque na Gare | ![Chegada](celular-vitrine-03-chegada-saint-claire.jpg) |
| Atlas com linha e local | ![Atlas](celular-vitrine-03-atlas.jpg) |
| Gare 3D | ![Gare](celular-vitrine-03-gare-canvas.jpg) |
| Archives | ![Sala de consulta](celular-vitrine-04-interior-archives.jpg) |
| Nadia | ![Fala de Nadia](celular-vitrine-04-nadia.jpg) |
| Bibliothèque e álbum | ![Bibliothèque](celular-vitrine-04a-bibliotheque.jpg) |
| Relógio na padaria (família) | ![Família](celular-familia-05-relogio-familia.jpg) |
| Boulangerie | ![Padaria](celular-vitrine-05-padaria-hud.jpg) |
| Escolha (ramo família, mesma carta) | ![Duas propostas](celular-familia-05-escolha.jpg) |
| Painel de volta | ![Départs](celular-vitrine-06-painel-volta.jpg) |
| Chegada a Freiburg | ![Haltestelle](celular-vitrine-06-chegada-freiburg.jpg) |
| Reencontro | ![Saudação](celular-vitrine-07-saudacao-reencontro.jpg) |

| Vitrine antes da entrega | Após o reencontro | Após reload |
|---|---|---|
| ![Antes](celular-vitrine-07-vitrine-antes.jpg) | ![Depois](celular-vitrine-07-vitrine-depois.jpg) | ![Reload](celular-vitrine-07-vitrine-depois-reload.jpg) |

**Ramo família:** ![Retrato de Hanna na vitrine após reload](celular-familia-07-vitrine-depois-reload.jpg)

As imagens de canvas sem HUD são capturas frias do próprio render a partir dos saves e enquadramentos do percurso (apenas câmera fixada para o close, não posição/quest/inventário). Nenhuma imagem de mockup. As demais são screenshots de página. JPEGs pequenos, todos abaixo de 500 KB.

## Dois ciclos de crítica/refino

- [Primeiro ciclo, viagem livre](ciclo1/): ida e volta chegaram aos spawns, reload de vagão e desembarque; a última captura do compositor falhou após o retorno. A crítica da captura mobile levou a fixar o rodapé do vagão, reduzir competição com a ficha do objetivo e reforçar a leitura da plataforma (via e placa Voie 2).
- O ato francês revelou o contador genérico de tempo no caderno ativo. D-107 preserva aquele contador durante a visita e usa a evidência explícita do idioma da fala. Os novos props de memória podem alterar qual alvo está mais perto: ao tocar o prompt, o motor usa agora o alvo que foi exibido, revalidando a proximidade. O teste da escolha revelou texto comprido cortado: ações quebram linha dentro do botão. O anúncio não desloca os controles sob o dedo. A automação verifica hit real do toque e estabiliza o anúncio antes de testar as interações. Novas provas acima.

## Reproduzir

```sh
export NODE_PATH=/usr/lib/node_modules/playwright/node_modules
export CHROMIUM_PATH=/opt/pw-browsers/chromium-1255/chrome-linux64/chrome
npm run dev -- --host 127.0.0.1 --port 5381 --strictPort
# em outro shell, mesmo env
export PROFILE=celular STATE_DIR=/tmp/381-states
OUT=docs/evidencias/issue-381
URL=http://127.0.0.1:5381
STOP_AT=segredo-descoberto REPORT_SUFFIX=ida node scripts/world/story-381-e2e.mjs "$URL" "$OUT"
RESUME_STATE="$STATE_DIR/celular-vitrine-segredo-descoberto.json" STOP_AT=reload-interior-frances REPORT_SUFFIX=arquivo node scripts/world/story-381-e2e.mjs "$URL" "$OUT"
RESUME_STATE="$STATE_DIR/celular-vitrine-reload-interior-frances.json" STOP_AT=escolha-francesa REPORT_SUFFIX=padaria node scripts/world/story-381-e2e.mjs "$URL" "$OUT"
RESUME_STATE="$STATE_DIR/celular-vitrine-escolha-francesa.json" STOP_AT=haltestelle-retorno REPORT_SUFFIX=volta RETURN_SHOT=1 node scripts/world/story-381-e2e.mjs "$URL" "$OUT"
RESUME_STATE="$STATE_DIR/celular-vitrine-haltestelle-retorno.json" STOP_AT=reuniao-confirmada REPORT_SUFFIX=reuniao node scripts/world/story-381-e2e.mjs "$URL" "$OUT"
RESUME_STATE="$STATE_DIR/celular-vitrine-reuniao-confirmada.json" REPORT_SUFFIX=final node scripts/world/story-381-e2e.mjs "$URL" "$OUT"
# Ramo família a partir da autorização real da carta:
ENDING=familia RESUME_STATE="$STATE_DIR/celular-vitrine-carta-autorizada.json" STOP_AT=escolha-francesa REPORT_SUFFIX=escolha node scripts/world/story-381-e2e.mjs "$URL" "$OUT"
ENDING=familia SHOTS=0 COMPACT=1 RESUME_STATE="$STATE_DIR/celular-familia-escolha-francesa.json" REPORT_SUFFIX=retorno node scripts/world/story-381-e2e.mjs "$URL" "$OUT"
# Viagem livre em caderno francês, sem capturas (canvas menor só no ensaio auxiliar):
FREE=1 NOTEBOOK=fr SHOTS=0 COMPACT=1 CHECK_STUDY=1 node scripts/world/story-381-e2e.mjs "$URL" "$OUT"
# Capturas frias do mundo (camera real da jornada), por subconjunto:
MEASURE=1 node scripts/world/story-381-capture.mjs "$URL" "$STATE_DIR" "$OUT" celular-vitrine-capture-03-gare celular-vitrine-capture-04-interior
node scripts/world/story-381-capture.mjs "$URL" "$STATE_DIR" "$OUT" celular-vitrine-capture-07-vitrine celular-familia-capture-07-vitrine-depois
# Verificação e build local, NÃO publicar:
npm run check && npm run build
python3 -m http.server 5382 --bind 127.0.0.1 --directory dist
# outro shell, mesmo env; rede bloqueada exceto HTML local:
node scripts/world/rail-381-artifact.mjs http://127.0.0.1:5382/artifact.html "$OUT"
```

Sem STOP_AT, o roteiro segue uma sessão contínua; no SwiftShader recomenda-se segmentar. Os checkpoints são gravados ao fim das etapas; RESUME_STATE usa o arquivo gerado (não criar JSON de quest). COMPACT=1 só muda dimensão de canvas quando SHOTS=0, no ensaio de comportamento por software.

## Medidas e limites

**Desempenho em software (SwiftShader, Leve, DPR 1):** amostra fria de 3 s por vista, Gare 59 draws/38.878 triângulos, 66 geometrias/34 texturas, 8,69 FPS, p95 153 ms; Archives 37/20.832, 36/26, 11,46 FPS, p95 174 ms. Bibliothèque 37/25.880, Boulangerie 42/24.996 (quadros, não amostra longa). Vitrine no mesmo enquadramento: 28/20.137 antes → 33/20.477 depois e após reload. As vistas francesas amostradas ficam abaixo de 80 draws/60 mil triângulos; no ensaio de volta a Freiburg houve um quadro Leve com 88 draws/48.865 triângulos, acima do teto de draws da W22 — orçamento integrado, memória em dez viagens e FPS físico seguem para r2t6/7. Os números não certificam desempenho em aparelho real. [Medidas brutas](capturas-render.json).

**`npm run check && npm run build` verde (exit 0).** TypeScript, oxlint, Vitest: **130 arquivos, 1.551 testes aprovados, 3 pulados** (1.554 total). Site 3.511.857 bytes; Artifact local 9.078.983 bytes, abaixo de 16 MB. [Log](verificacao.txt).

Sem GPU física e sem voz nativa no Chromium headless; as escutas usaram texto/glosa e evidências assistidas. Nenhuma chamada a serviço de produção. Não certifica 30 FPS em Android médio, áudio nativo, duração/diversão de uma sessão humana ou dez viagens consecutivas em hardware real. A linha e a gare são ficção; nenhum itinerário/horário real é afirmado. r2t6/7 seguem com a direção, revisão e medidas físicas.
