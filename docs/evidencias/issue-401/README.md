# #401 · Evidências da passada final (#317)

Executado por `scripts/world/jornada-317.mjs` no app real (Vite + Chromium Playwright com WebGL/SwiftShader por software, sem GPU física). Dados brutos em [jornada-317.json](jornada-317.json).

## Antes (`origin/main` · `d8bd326`) × Depois (branch)

| Vista | Antes (`main`) | Depois (branch) |
|---|---|---|
| Desktop (1280×800) | ![Antes desktop](00-antes-main-praca-desktop.jpg) | ![Depois desktop](00-depois-branch-praca-desktop.jpg) |
| Celular (390×844) | ![Antes celular](00-antes-main-praca-celular.jpg) | ![Depois celular](00-depois-branch-praca-celular.jpg) |

## Métricas (Chromium SwiftShader por software, Leve, DPR 1)

| Viewport / Região | FPS médio (software) | Draws máx. | Triângulos máx. | Memória JS usada / total |
|---|---:|---:|---:|---:|
| Celular · Freiburg (`de-altstadt`) | 4,11 | 56 | 48.089 | 67,6 / 78,6 MB |
| Celular · Saint-Claire (`fr-saint-claire`) | 2,58 | 45 | 36.808 | 96,6 / 117,7 MB |
| Desktop · Freiburg (`de-altstadt`) | 1,35 | 69 | 53.957 | 59,7 / 61,3 MB |
| Desktop · Saint-Claire (`fr-saint-claire`) | 1,09 | 54 | 39.804 | 87,6 / 101,4 MB |

Tempos de transição (incluindo montagem e rasterização por software): entrada em interior 1,66–3,05 s; saída para praça 4,16–5,57 s; desembarque de trem Freiburg ↔ Saint-Claire 2,61–4,00 s. Os draw calls em Freiburg caíram de 83–87 (acima do teto de 80 da W22) para 56 no celular e 69 no desktop.

## Sequência jogada (celular com toque + final desktop)

1. [Rua de Freiburg](01-celular-rua-freiburg.jpg) → [Fachada da oficina](02-celular-fachada-oficina.jpg) → [Interior da oficina](03-celular-interior-oficina.jpg) → [Caderno de Hanna gravado](04-celular-caderno-hanna.jpg) → [Saída na calçada](05-celular-saida-calcada.jpg)
2. [Porta da feira · Leseraum](06-celular-leseraum-feira.jpg) → [Painel de partidas + gancho linha 03](07-celular-painel-partidas-gancho.jpg) → [Vagão do trem](08-celular-trem-vagao.jpg) → [Chegada a Saint-Claire + recarga](09-celular-chegada-saint-claire.jpg)
3. [Clímax do reencontro (vitrine)](10-celular-reencontro-climax.jpg) → [Café na segunda cadeira](11-celular-cafe-segunda-cadeira.jpg) → [Vitrine com o relógio](13-celular-vitrine-relogio.jpg) → [Vizinho comentando a vitrine](12-celular-vizinho-vitrine.jpg) → [Pistas + postal de 2 dias jogados + próximas portas](14-celular-pistas-postal-e-ganchos.jpg) → [Postal relido na Bolsa](15-celular-postal-relido-bolsa.jpg)
4. Final alternativo desktop (feira fechada à noite): [Reencontro família](16-desktop-familia-reencontro.jpg) · [Foto de Hanna na vitrine após recarga](17-desktop-vitrine-hanna-reload.jpg)
