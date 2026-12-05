# #359 — Freiburg: palco do relógio

## Prova da jornada

- **Celular 390×844, toque real, 05/12/2026 às 22h locais:** do spawn, canhoto, oficina (Sommer em casa), saída, campainha com recado, porta fechada com aviso e cartaz, inscrição em francês, caixa externa nº 47, pista na Bolsa, cartaz do coral por toque no cenário. Run `trem`, registro e relógio únicos; nenhuma abertura do Diário, zero erros de página. [Jornada](celular-jornada.json).
- **Desktop 1280×800, teclado e mouse, 05/12 às 10h50 locais:** tecla D, anúncio, clique no papel 3D do banco, oficina, conversa com Sommer, relógio na Bolsa, reload interno (mesmo ponto), inscrição na Bolsa, saída em (-28,5; -10,1), sala aberta, mudança de hora para 22h já dentro, leitura e saída livre. Pista `trem` antes de abrir o Diário. [Primeiro trecho](desktop-inicio.log) · [Sala e reload](desktop-sala.log).
- Continuidade: no Diário real, embarque e ato francês textual (a encenação ferroviária pertence a r2t5); volta ao nó `reencontro`, fechamento do Diário, caminhada até a mesma oficina e entrega em 3D. Run `fim-vitrine`, só registro restante na Bolsa. Última tentativa longa de F na saída expirou; na retomada do **save real** da cadeira, o botão Sair funcionou e devolveu à mesma calçada. Reload externo manteve Run e vitrine. [Trajeto do Diário](desktop-diario.log) · [Checkpoints de Run, inventário e posição](desktop-jornada.json) · [Retomada da saída](capturas.log).

Os ensaios desktop foram segmentados porque o compositor de screenshots com SwiftShader acumulou quadros e em alguns momentos expirou. Cada segmento retomou o storageState que o anterior **gravou durante a partida real**, não flags/itens montados por teste. As capturas de detalhe são o canvas WebGL da aplicação Vite, com câmera de diagnóstico, em contexto frio que relê aquele mesmo save. Não são mockups, render offline ou alteração de posição; mesmo modelo, pintura e renderer. O primeiro HUD celular é captura de página inteira. Os arquivos de estado completos são temporários, não versionados; o JSON de evidências conserva apenas Run, inventário e posição.

## Galeria

![Rua, Uhrenwerkstatt Sommer](desktop-fachada-oficina.jpg)
![Oficina e Frau Sommer](desktop-interior-oficina.jpg)
![Canhoto no banco da parada](desktop-canhoto-no-banco.jpg)

| Feira aberta | Feira fechada, caixa já consultada |
|---|---|
| ![aberta](desktop-porta-aberta.jpg) | ![fechada](desktop-porta-fechada.jpg) |

![Sala de leitura](desktop-sala-leitura.jpg)

| Peça 47 na gaveta/vitrine de trabalho | A mesma gaveta, depois da entrega |
|---|---|
| ![antes](desktop-gaveta-antes.jpg) | ![depois](desktop-gaveta-depois.jpg) |

| Vitrine da rua antes | Após o reencontro (empréstimo a Sommer) |
|---|---|
| ![antes](desktop-vitrine-rua-antes.jpg) | ![depois](desktop-vitrine-rua-depois.jpg) |

![Vitrine preservada em reload](desktop-vitrine-rua-depois-reload.jpg)
![HUD de início no celular](celular-inicio-hud.jpg)

## Reprodução local

```sh
npm run dev -- --host 127.0.0.1 --port 5359 --strictPort
export NODE_PATH=/usr/lib/node_modules/playwright/node_modules
export CHROMIUM_PATH=/opt/pw-browsers/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell
PROFILE=celular SHOTS=0 MEASURE=0 node scripts/world/story-359-e2e.mjs http://127.0.0.1:5359 docs/evidencias/issue-359
FAST=1 DIALOG_SHOTS=0 STATE_ONLY=1 STATE_DIR=/tmp/359-states MEASURE=0 LIFE=0 MEMORY_TALK=0 node scripts/world/story-359-e2e.mjs http://127.0.0.1:5359 docs/evidencias/issue-359
# Quando necessário, retomar um save gerado pelo próprio comando anterior (não preparar flags):
# RESUME_STATE=/tmp/359-states/desktop-fachada-oficina.json ou .../desktop-porta-fechada.json
# com as mesmas demais variáveis.
node scripts/world/story-359-capture.mjs http://127.0.0.1:5359 /tmp/359-states docs/evidencias/issue-359
npm run check && npm run build
```

`FAST` usa eventos reais de mouse/toque evitando a espera de estabilidade do Playwright no compositor por software; a navegação e colisão continuam as do motor. `STATE_ONLY` conserva os enquadramentos/checkpoints reais para a captura em contexto frio, sem reiniciar o progresso. `capture` também pode selecionar nomes das capturas após os argumentos. A última saída de palco pode ser retomada pela captura se o save da cadeira existe. O áudio de sistema do Chromium headless não foi aferido; a rota com texto/tradução foi efetivamente jogada e marcada assistida no save.

## Engenharia e limites de medição

`npm run check && npm run build` na entrega original: código 0; 128 arquivos, 1.505 testes passaram, 3 pulados (1.508). [Log original](verificacao.txt).

**Rodada de correção:** a repetição do orquestrador expirou nos 5 s do teste agregado de `stories.test.ts` para o pacote `relogio` (a história anterior O relógio cuco). Isolado, o caso levou 2,781 s para os dois níveis, sem erro de grafo. Agora cada quest/nível (A0 e B1) tem um teste nomeado com limite local de 30 s; mesmas explorações e asserções, sem mudança do validador ou do timeout global. Os testes focados passaram (63/63); a nova execução completa passou com **128 arquivos, 1.535 testes aprovados, 3 pulados** (1.538), TypeScript/oxlint e build verdes. Site 3.477.025 bytes, Artifact 9.044.151 bytes, abaixo de 16 MB. [Log da correção](verificacao-correcao.txt). As capturas e as jornadas anteriores continuam válidas: a correção altera exclusivamente o teste.

### Revisão do PR — tradução já revelada (4809709917)

A regressão foi reproduzida na UI real do Mundo (beta), com save limpo: caminhar até o alto-falante, escolher «Ler com tradução e seguir», ocultar com «Tentar sem tradução» e acertar na primeira resposta. Antes, a glosa exibida era esquecida ao remontar `Challenge`, e tanto o Run quanto `roleplay_turn` registravam `independente`, `hints: 0`. Agora `StoryPanel` guarda as arestas cuja tradução foi exibida, durante a vida daquele painel, e `perform` usa a alternativa `-ajuda`. O anúncio registra uma única evidência `assistida`, `hints: 1`, inclusive ao voltar à lista e reabrir o mesmo desafio. A leitura posterior do canhoto sem pedir ajuda continua `independente`, `hints: 0`. Nenhuma alteração de grafo, schema, cálculo de maestria ou apresentação visual.

Com o mesmo servidor e variáveis de Chromium da reprodução acima:

```sh
node scripts/world/story-359-ajuda-e2e.mjs http://127.0.0.1:5359
RESELECT=1 node scripts/world/story-359-ajuda-e2e.mjs http://127.0.0.1:5359
npm test -- src/lib/world/story/bridge.test.ts src/lib/world/story/relogio-esquecido.test.ts src/lib/rpg/pilotLines.test.ts
```

[Log da falha original e dos dois percursos corrigidos](revisao-ajuda-e2e.txt). Ambos os percursos corrigidos terminaram com código 0 e zero erros de página, verificando os registros gravados no navegador; testes focados: 28/28. As capturas anteriores continuam representativas; a mudança só afeta classificação da evidência. Nova execução de **`npm run check && npm run build` verde (exit 0)**: 128 arquivos, 1.535 testes aprovados, 3 pulados; site 3.477.104 bytes, Artifact local 9.044.230 bytes (<16 MB). [Log da verificação](verificacao-revisao-ajuda.txt).

SwiftShader sem GPU física: no spawn desktop (1280×800, Leve, gl.finish/readPixels) amostra curta de **1,39 FPS, 79 draws e 54.105 triângulos** (log de início); não é FPS de aparelho alvo. Nos dez quadros de detalhe pós-reload (viewport 1000×700, DPR 1, Leve) [contadores reais](capturas-render.json): todos abaixo dos tetos de 80 draws/60k triângulos (oficina 42/22.832; sala de leitura 28/16.874). Não certifica orçamento em todas as órbitas, nem 30 FPS no Android físico. Kit exterior referenciado: 1.081.224 bytes (modelos já existentes); zero novos binários de jogo. Sem deploy.
