# #317 · t2 / issue #328 — Freiburg · Münsterplatz

Capturas reais do Mundo (beta) na Campanha, Chromium em Ubuntu/SwiftShader, sem pacote HD opcional nem GPU física. Desktop **1280 × 800**, celular emulado **390 × 844**, DPR 1 no Leve. A revisão base é `358edb1`; as imagens de antes foram commitadas em `4ffb708`, **antes** de mudar a praça. A implementação visual final é `1b5cfd3`; os closes das cinco fachadas principais foram recapturados após esse refino.

![Freiburg na câmera natural de chegada](depois-desktop-home.jpg)

## Comparação

As vistas norte e sul fixam as mesmas coordenadas de câmera, alvo e lente de cada perfil nas duas versões; a vista home usa o enquadramento real de cada planta (a origem e a lente foram ajustadas para o Münster). A câmera de diagnóstico não modifica geometria, dados, avatar ou colisão.

| Perfil | Home (antes → depois) | Vista norte equivalente | Vista sul equivalente |
|---|---|---|---|
| Desktop | [antes](antes-desktop-home.jpg) · [depois](depois-desktop-home.jpg) | [antes](antes-desktop-norte.jpg) · [depois](depois-desktop-norte.jpg) | [antes](antes-desktop-sul.jpg) · [depois](depois-desktop-sul.jpg) |
| Celular | [antes](antes-celular-home.jpg) · [depois](depois-celular-home.jpg) | [antes](antes-celular-norte.jpg) · [depois](depois-celular-norte.jpg) | [antes](antes-celular-sul.jpg) · [depois](depois-celular-sul.jpg) |

[Panorama do Münster, mercado e Schlossberg](depois-desktop-panorama.jpg) · [Kaufhaus com arcadas, nichos e torrinhas](depois-desktop-kaufhaus.jpg)

## Fachadas e acesso (390 px)

O avatar andou por toque no canvas até cada porta, sem alterar sua posição via debug. As capturas `jogo-*` usam os controles reais de órbita e pinça; as `close-*` fixam a câmera na placa para inspeção da arte. Todos os alvos e chegadas estão registrados em `medidas.json` (17 acessos). Os botões/prompt das estações existentes permanecem funcionais.

| Lote | Câmera jogável | Close de inspeção |
|---|---|---|
| Münster | [portal e vitral](depois-jogo-muenster.jpg) | [Freiburger Münster](depois-close-muenster.jpg) |
| Kaufhaus | [arcadas e entrada](depois-jogo-kaufhaus.jpg) | [Historisches Kaufhaus](depois-close-kaufhaus.jpg) |
| Gasthaus | [porta e cardápio](depois-jogo-gasthaus.jpg) | [Ausleger de ferro e terraço](depois-close-gasthaus.jpg) |
| Apotheke | [vitrine e A](depois-jogo-apotheke.jpg) | [Apotheke](depois-close-apotheke.jpg) |
| Bäckerei | [vitrine e balcão](depois-jogo-baeckerei.jpg) | [Bäckerei Schmidt](depois-close-baeckerei.jpg) |
| Stadtarchiv | [porta e Olhar](depois-jogo-arquivo.jpg) | [Stadtarchiv](depois-close-arquivo.jpg) |
| Stadtbibliothek | [porta e Olhar](depois-jogo-biblioteca.jpg) | [Stadtbibliothek](depois-close-biblioteca.jpg) |
| Funkhaus | [porta e Olhar](depois-jogo-radio.jpg) | [Funkhaus](depois-close-radio.jpg) |
| Turnhalle | [porta e Olhar](depois-jogo-ginasio.jpg) | [Turnhalle](depois-close-ginasio.jpg) |
| Klinikum | [porta e Dr. Weber](depois-jogo-klinikum.jpg) | [Klinikum](depois-close-klinikum.jpg) |
| Gründerzentrum | [porta e Lena](depois-jogo-gruender.jpg) | [Gründerzentrum](depois-close-gruender.jpg) |

[Marktstand da Frau Yilmaz](depois-close-markt-yilmaz.jpg) · [Lange Rote](depois-close-markt-wurst.jpg) · [Bächle e Rheinkiesel](depois-close-baechle.jpg) · [Haltestelle Bertoldsbrunnen](depois-close-haltestelle.jpg) · [Marktbühne](depois-close-buehne.jpg) · [Arena](depois-close-arena.jpg)

## Exploração real

- [Teclado contra o Münster](depois-teclado-portal.jpg): o avatar parou em x ≈ −5,93 diante da parede x = −5,5; não atravessou.
- [Clique entre barracas no desktop](depois-desktop-entre-bancas.jpg); [toque no portal com câmera natural](depois-celular-portal-toque.jpg) e [entre as bancas no celular](depois-celular-entre-bancas.jpg). O percurso cruza de z = −7,9 a −10,5 pelo vão x = −10, com todos os segmentos amostrados livres.
- [Stadtarchiv](depois-estacao-arquivo.jpg): Olhar → Entrar abriu `#cards`.
- [Retorno pela estrada](depois-chegada-estrada.jpg): França → Freiburg em (−20,5; 2,8), depois caminhada até `home`. Os dados do caderno francês ficaram iguais aos anteriores. O [Artifact local offline](artifact.json) fez a ida e volta sem nenhuma requisição a `/world/`.

## Medidas

[medidas.json](medidas.json) guarda cada quadro, FPS, tempo p50/p95, geometria/texturas, perfil, coordenadas de câmera, chegada e checks. São amostras de ≥ 3,5 s/≥ 8 quadros após aquecimento, sincronizadas com `gl.finish/readPixels`. Foi registrado também o início antes da redução automática e 64 órbitas em quatro pontos, 192 quadros no total.

| Tela / vista | Triângulos antes → depois (máx.) | Draw calls antes → depois (máx.) | FPS SwiftShader antes → depois |
|---|---:|---:|---:|
| Desktop home | 48.030 → 52.941 | 50 → 69 | 5,81 → 3,30 |
| Desktop norte | 51.898 → 44.055 | 68 → 55 | 4,80 → 3,57 |
| Desktop sul | 52.634 → 42.829 | 66 → 44 | 5,22 → 2,03 |
| Celular home | 45.082 → 50.981 | 45 → 65 | 10,11 → 10,92 |
| Celular norte | 50.590 → 41.033 | 63 → 47 | 9,43 → 11,56 |
| Celular sul | 50.574 → 40.380 | 63 → 42 | 13,39 → 11,19 |

**Pico de todos os quadros amostrados após a mudança: 55.721 triângulos e 72 draw calls** (tetos W22: 60.000 / 80; inclusive início sem redução). Agrupamento por células, detalhes próximos, culling de moradores fora da vista, placas vistas de frente e malha externa com emendas coincidentes preservam o orçamento. Não há novos binários de runtime (`artifactAddedBytes: 0`), apenas receitas e evidências.

A regressão de FPS desktop em software é registrada, não ocultada; a nova vista home mostra área visual maior e o custo de preenchimento/driver no SwiftShader varia entre enquadramentos. Celular em software também varia; esse ensaio **não** comprova o alvo de ≥30 FPS em Android físico. O pacote opcional de texturas existente não foi reconstruído; a cena local é a mesma base do Artifact. O teste em GPU/aparelho físico permanece pendente.

## Reprodução

1. `npm run dev -- --host 127.0.0.1 --port 5328` (em separado).
2. Use o Chromium instalado com Playwright, por exemplo:

```sh
export NODE_PATH=/usr/lib/node_modules/playwright/node_modules
export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers
SHOT_PROFILE=desktop node scripts/world/shot_328.mjs depois
SHOT_PROFILE=celular node scripts/world/shot_328.mjs depois
SHOT_PROFILE=celular SHOT_CLOSES=apotheke,baeckerei SHOT_LIVE=1 node scripts/world/shot_328.mjs depois
SHOT_PROFILE=celular SHOT_CLOSES=muenster,gasthaus,kaufhaus SHOT_LIVE=1 node scripts/world/shot_328.mjs depois
SHOT_PROFILE=celular SHOT_CLOSES=biblioteca,radio,arquivo SHOT_LIVE=1 SHOT_STUDY=1 node scripts/world/shot_328.mjs depois
SHOT_PROFILE=celular SHOT_CLOSES=klinikum,gruender,ginasio SHOT_LIVE=1 node scripts/world/shot_328.mjs depois
SHOT_PROFILE=celular SHOT_CLOSES=haltestelle,baechle,markt-yilmaz node scripts/world/shot_328.mjs depois
SHOT_PROFILE=celular SHOT_CLOSES=buehne,markt-wurst,arena node scripts/world/shot_328.mjs depois
SHOT_PROFILE=desktop SHOT_ROUTE=1 node scripts/world/shot_328.mjs depois
SHOT_PROFILE=celular SHOT_ROUTE=1 node scripts/world/shot_328.mjs depois
SHOT_PROFILE=celular SHOT_ROAD=1 node scripts/world/shot_328.mjs depois
SHOT_PROFILE=desktop SHOT_ORBITS=1 SHOT_ORBIT_TARGETS=home,norte node scripts/world/shot_328.mjs depois
SHOT_PROFILE=desktop SHOT_ORBITS=1 SHOT_ORBIT_TARGETS=sul,kaufhaus node scripts/world/shot_328.mjs depois
SHOT_PROFILE=celular SHOT_ORBITS=1 node scripts/world/shot_328.mjs depois
```

Para o antes, use o código original no commit `4ffb708`, argumento `antes`. `CHROMIUM_PATH` pode apontar para outro executável Chromium. Para o offline: após `npm run check && npm run build`, `SHOT_OUT=docs/evidencias/issue-317/t2 SHOT_CHECKS=docs/evidencias/issue-317/t2 node scripts/world/shot_165.mjs artifact`.

[Descrição da estilização, limites e fontes](../../../mundo-freiburg.md) · [Índice da issue #328](../../issue-328/README.md)

## Integração com a t1 (#327)

As imagens e medidas acima são da t2 anterior ao merge. A [regressão pós-merge](../../issue-328/integracao-t1/README.md) demonstra a Apotheke jogável na nova planta, com retorno de porta calculado por ID, visita e reload, estrada, Artifact offline e nova amostra Leve. Ambas as intenções foram preservadas; nenhuma evidência original foi sobrescrita.
