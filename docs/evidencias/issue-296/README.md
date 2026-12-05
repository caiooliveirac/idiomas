# Evidências de QA e auditoria · #296 (Missão #141, parte t7)

Arquivos gerados durante a revisão adversarial e QA da consolidação final (`t7`) da missão `#141`:

- [`x-wave-corrigido.jpg`](x-wave-corrigido.jpg) — tira de 6 quadros (`t = 0,00 s` a `2,25 s`) capturada no Chromium com `scripts/world/cego_pose.mjs` corrigido, provando que o clipe `Wave` do GLB de **A / X** (`3fc531e1...glb`) executa o aceno real com o braço direito.
- [`x-wave-corrigido.mp4`](x-wave-corrigido.mp4) — vídeo curto (30 quadros, 12 qps, `480×360`) do segmento `Wave` corrigido na mesma câmera da `t5`.

## Causa raiz comprovada

O congelamento em pose A observado durante `Wave` (`6,81 s – 9,35 s`) em `docs/evidencias/issue-141/cego/X-movimento.mp4` não era defeito do GLB nem da candidata `#138`: em `src/views/world3d/build.ts`, `actions.wave` e `actions.cheer` apontam para a mesma instância `THREE.AnimationAction` do clipe `Wave` (confirmado ao vivo no Chromium: `aliased: true`). O laço antigo de `setPose` em `scripts/world/cego_199.mjs` acionava `wave` e logo depois executava `action.stop()` na iteração de `cheer`.

O pacote histórico em `docs/evidencias/issue-141/cego/` foi preservado intacto para manter coerência com a avaliação cega registrada na `t6`; a correção em `scripts/world/cego_199.mjs` + `scripts/world/cego_pose.mjs` (coberta por `scripts/world/cego_pose.test.mjs`) evita a regressão em qualquer nova captura (incluindo Y e Z).

![Quadros do clipe Wave corrigido](x-wave-corrigido.jpg)
