# Revalidação do PR #158 após integrar a main

Base: `347389c` (`origin/main`, com as mudanças dos PRs #148, #226, #237 e #288). Depois: merge local `d142fca`. As [capturas originais](../README.md), feitas com as fachadas fotográficas e objetos HD, continuam no diretório anterior.

Nesta rodada o pacote externo foi reconstruído **somente com os 12 mapas de chão 2K**, sem os GLBs externos do Poly Haven, Objaverse ou Meshy. Prédios, objetos e personagens do mapa usam os fallbacks normais do kit; a comparação isola a contribuição do chão, do horizonte e da luz, sem representar todo o pacote de produção. O gerador reproduziu exatamente os 12 SHA-256 da medição anterior, totalizando 12.670.225 bytes a mais.

| Cidade e vista | Antes (main) | Depois (merge) |
| --- | --- | --- |
| Altstadt, praça | [Captura](altstadt-antes-praca.jpg) | [Captura](altstadt-depois-praca.jpg) |
| Altstadt, rua leste | [Captura](altstadt-antes-rua.jpg) | [Captura](altstadt-depois-rua.jpg) |
| Altstadt, limite norte | [Captura](altstadt-antes-limite.jpg) | [Captura](altstadt-depois-limite.jpg) |
| Plaza Mayor, praça | [Captura](plaza-mayor-antes-praca.jpg) | [Captura](plaza-mayor-depois-praca.jpg) |
| Plaza Mayor, rua leste | [Captura](plaza-mayor-antes-rua.jpg) | [Captura](plaza-mayor-depois-rua.jpg) |
| Plaza Mayor, limite norte | [Captura](plaza-mayor-antes-limite.jpg) | [Captura](plaza-mayor-depois-limite.jpg) |

| Chamadas de desenho por quadro | Praça | Rua leste | Limite norte |
| --- | ---: | ---: | ---: |
| Altstadt | 377 → 392 | 274 → 288 | 219 → 303 |
| Plaza Mayor | 383 → 396 | 270 → 275 | 217 → 301 |

Mesma câmera, viewport, sombra e protocolo da [medição original](../README.md), Chromium 159 com ANGLE/SwiftShader (WebGL por software, sem GPU física); não há medida de FPS. Em ambas as cidades os quatro materiais carregaram os mapas 2048 × 2048 de cor, normal e ARM compartilhado pela rugosidade e AO. A rua ficou 4,3 cm abaixo da praça/calçada. Os 1.296 raios horizontais em cada cidade foram bloqueados pelos quarteirões do entorno, e a copa do canteiro norte foi encontrada a 6,38 m. As capturas mostram a travessia, os meios-fios, os canteiros e as fachadas/campanários no lugar do descampado.

Também passaram as verificações do modo Leve no desktop (mapas de 512 px, retornando aos de 2K no Alto), celular emulado, Artifact simulado e site sem pacote (sem a camada nova nem transferência de mapas HD). Com o mapa normal do asfalto respondendo 404, apenas o asfalto retornou ao material do kit, enquanto as outras três zonas continuaram HD.

## Reprodução

Com as duas instâncias Vite descritas na medição original (uma em `347389c`, outra no PR conciliado), e Playwright disponível:

```sh
node scripts/world/hd_ground.mjs /tmp/issue145-world
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers python3 docs/evidencias/issue-145/captura.py /tmp/issue145-world --out docs/evidencias/issue-145/pos-merge
```

O relatório [medidas.json](medidas.json) registra as dimensões, draw calls, triângulos, hashes, bytes transferidos e fallbacks.
