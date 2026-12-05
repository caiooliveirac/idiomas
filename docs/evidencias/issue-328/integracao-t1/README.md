# #317 · Integração t1 + t2 (#327 / #328)

Regressão da praça nova com a arquitetura de lugares/interiores da t1 (merge local `e3f1098`, pais `981cdee` e `6b9efd3`). As evidências originais do t2 e do t1 foram preservadas, sem substituir suas plantas de referência.

- As fachadas/placas, dimensões da Münsterplatz, Schlossberg e estações existentes permanecem. A fábrica visual monta o interior quando necessário; a fachada da Apotheke resolve o alvo da porta por ID e recebe uma soleira de interação (não um arco de fronteira). O HUD mostra **Münsterplatz**, com Freiburg no breadcrumb; região e atlas continuam **Freiburg · Münsterplatz**.
- **Celular real emulado 390 × 844:** entrada na Apotheke por toque, atendimento à Frau Vogel, leitura de horários, reload interno, saída na calçada, segundo reload na praça, visita/reload/retorno da França e segunda travessia. Porta na planta t2 em (0; −11,35), chegada de retorno (0; −10,1), yaw 0, distância 1,25 m. O ponto exterior restaurado foi (1,75; −9,25), inclusive após visita. Sem alteração de cards/eventos nem acesso ao namespace francês. [jornada.json](jornada.json).
- **Artifact local offline:** 8.943.079 bytes (<16 MB), estrada nos dois sentidos sem requisições a `/world/`; atendimento, reload e saída também passaram, sem solicitar arquivos de kit, código ou assets. [Estrada](estrada-artifact.json) · [Apotheke](artifact.json).
- **Estrada na Campanha:** ida/volta, chegada em (−20,5; 2,8), caminhada até home (−12; 1,2), sem colisão e com dados franceses iguais. [medidas.json](medidas.json).

![Prompt de entrada na fachada nova](celular-01-porta.jpg) ![Atendimento no interior](celular-05-atendimento.jpg) ![Saída na calçada da mesma farmácia](celular-09-saida-na-calcada.jpg)

## Rechecagem de orçamento

SwiftShader por software, Leve, DPR 1, mesmas câmeras das evidências originais da t2. O pico da **amostra Leve pós-merge** foi 54.229 triângulos e 73 draw calls, abaixo dos limites W22 (60.000 / 80). O interior manteve 25.796 / 39 no perfil móvel (13,74 FPS em software). O modo Alto apareceu nos quatro quadros da primeira amostra de inicialização desktop, antes da redução automática (92 draws e 76.949 triângulos no máximo); esses quadros constam no JSON, mas não pertencem ao orçamento Leve. Todos os quadros das três vistas medidas em ambos os perfis são Leve. Sem GPU física; o ensaio não certifica o alvo de FPS Android nem repete todas as órbitas do teste original.

| Perfil / vista | Triângulos máx. | Draw calls máx. | FPS software |
|---|---:|---:|---:|
| Desktop home | 54.229 | 73 | 3,32 |
| Desktop norte | 44.111 | 56 | 4,07 |
| Desktop sul | 42.829 | 44 | 4,45 |
| Celular home | 51.037 | 66 | 8,80 |
| Celular norte | 41.089 | 48 | 10,13 |
| Celular sul | 40.380 | 42 | 6,48 |

![Praça integrada desktop](depois-desktop-home.jpg)
![Praça integrada celular](depois-celular-home.jpg)

## Reprodução

`npm run check && npm run build`: TypeScript/lint verdes, Vitest **125 arquivos, 1.457 passaram, 3 pulados** (1.460 no total), build do site e Artifact concluído.

Com Vite em `127.0.0.1:5328`, Chromium instalado:

```sh
export NODE_PATH=/usr/lib/node_modules/playwright/node_modules
export CHROMIUM_PATH=/opt/pw-browsers/chromium-1255/chrome-linux64/chrome
export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers
export SHOT_ORIGIN=http://127.0.0.1:5328
export SHOT_OUT=docs/evidencias/issue-328/integracao-t1
export SHOT_CHECKS="$SHOT_OUT"
PROFILE=celular node scripts/world/apotheke-e2e.mjs "$SHOT_ORIGIN" "$SHOT_OUT"
node scripts/world/shot_165.mjs artifact
mv "$SHOT_OUT/artifact.json" "$SHOT_OUT/estrada-artifact.json"
node scripts/world/apotheke-extra-e2e.mjs artifact "$SHOT_ORIGIN" "$SHOT_OUT"
node scripts/world/shot_328.mjs depois
SHOT_PROFILE=celular SHOT_ROAD=1 node scripts/world/shot_328.mjs depois
```

Atraso controlado do GLB da farmacêutica na primeira entrada, conforme o roteiro t1 para capturar a transição; segunda entrada sem atraso. Todas as capturas são da aplicação em execução. Nenhum deploy/publicação.
