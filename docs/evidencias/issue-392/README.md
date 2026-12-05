# #392 · t1 da #391 — Pacote, caminhos e Diário

Capturas reais do app local (nenhum mock de interface/saves). Os cinco erros/reparos estão em [issue-391](../issue-391/README.md); aqui ficam a bifurcação de cada missão, o Diário e as verificações complementares.

## Reprodução

Node 24, Chromium do Playwright instalado (PLAYWRIGHT_ROOT opcional, padrão /usr/lib/node_modules/playwright). Mesmo método dos scripts scripts/world/shot_*.mjs: Vite local + Playwright headless. Perfis descartáveis em localStorage, sem acesso à infraestrutura publicada; chamadas para fora da origem local bloqueadas.

```sh
npm run dev -- --host 127.0.0.1 --port 5392 --strictPort
# Em outro terminal, a partir da raiz:
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node docs/evidencias/issue-392/capturar.mjs
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node docs/evidencias/issue-392/medir-leve.mjs
```

Entrada pelo app: abrir o caderno de alemão → **Jogar → Aventura → Diário**. O script usa o caminho do jogador e clica nos botões/respostas; consulta o conteúdo só para localizar a resposta esperada. Não chama o motor para avançar saves no navegador.

## Capturas

- [Diário com novas](diario-novas.png) e [5/5 concluídas, com o caminho salvo](diario-concluidas.png).
- [Entrega](ms-entrega-escolha.png), [Investigação](ms-investigacao-escolha.png), [Encomenda](ms-encomenda-escolha.png), [Troca](ms-troca-escolha.png), [Emprego](ms-emprego-escolha.png).
- [Fala A0 com ajuda](fala-a0-ajuda.png) e [B1 no atendimento](fala-b1.png).
- [Todos os contratempos e instruções de reparação](../issue-391/README.md).

## Verificação local

[roteiros.json](roteiros.json) registra 11 finais diferentes abertos pela UI: 5 pelo A0 assistido (contratempo → reparo → reload antes de concluir), 6 pelo B1 independente. A0 em 390 px; B1 em 360 px e terceira encomenda em 320 px. Sem overflow horizontal na janela, 5/5 cartões atualizados, recompensa/procedência e memória nos saves, reabrir conclusão não paga novamente. Saldo A0: 8 € após pagar o peso (4 € da verba), B1: 12 € após pedido na oficina (4 € excedentes + 8 € do turno). Caderno francês: nenhum cartão de Freiburg.

Enumeração pelo motor real com inventário vazio, sem contar restaurar/abandonar como caminho narrativo:

| Missão | Estados (validador, base) | Contextos | Caminhos simples base | Caminhos simples com contextos |
|---|---:|---:|---:|---:|
| Entrega | 14 | 1 | 8 | 8 |
| Investigação | 20 | 2 | 8 | 18 |
| Encomenda | 36 | 1 | 12 | 12 |
| Troca | 20 | 1 | 14 | 14 |
| Emprego | 11 | 1 | 8 | 8 |
| **Total** | **101** | | **50** | **60** |

52 sequências distintas; a investigação repete as 8 rotas base no contexto com Investigação 1 e abre mais duas (com/sem reparo). Os demais contextos são vazios. O validador também prova recuperabilidade com ausência de NPC e perda de item não protegido. Os testes percorrem as mesmas sequências com o motor, reenvio idempotente e JSON de save/reload, e verificam todas as falas do currículo.

A escolha automatizada da resposta verifica que o fluxo funciona e classifica a evidência corretamente; **não** comprova aprendizagem ou compreensão humana.

## Modo Leve (sonda no container)

[leve.json](leve.json): motor legado (mesma Freiburg, sem o HUD), viewport 390 × 844, DPR 1, touch, 4 núcleos lógicos anunciados, Leve confirmado (sem sombras/pós-processamento). **24 frames em 6.000 ms = 4,0 FPS**; p95 dos intervalos nessa amostra pequena = 66 ms. 2.259.291 bytes somados nas respostas bem-sucedidas de /world/ solicitadas durante a sonda; kit local completo = 3.313.408 bytes. Nenhum asset 3D foi alterado ou adicionado pela #392.

A primeira tentativa no jogo 3D integral (com HUD) chegou a Leve e contou 4 frames em 6 s (0,67 FPS), mas a ação Aventura do menu tinha seletor ambíguo no roteiro; a segunda tentativa perdeu a sessão Chromium antes de medir. Para não sobrecarregar o servidor compartilhado, a sonda reproduzível foi isolada no motor, seguindo o método de shot_114. Renderização **SwiftShader por software**, sem GPU física: esses números não aprovam o piso de FPS no Android. As 11 rotas e as capturas de missão usaram o fallback 2.5D do produto. A voz de sistema no headless não conseguiu sintetizar (visível na captura B1); o texto e a tradução permitiram concluir sem dependência de áudio ou IA externos.

## Portão final

Uma execução integral no commit 9d95870: npm run check && npm run build → exit 0. TypeScript e oxlint verdes; Vitest **138/138 arquivos, 1.722 testes passaram, 3 pulados** (124,38 s). Vite 794 módulos; build principal em 9,51 s. Tamanhos locais: dist/index.html = 3.753.876 bytes (1.188,72 kB gzip); dist/artifact.html = 9.321.002 bytes, abaixo do teto de 16.000.000; dist/sw.js = 15.709 bytes. Nenhum teste anterior alterado, nenhuma publicação.
