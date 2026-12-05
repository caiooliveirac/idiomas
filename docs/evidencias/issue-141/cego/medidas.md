# Medidas às cegas · missão #141

Gerado por `scripts/world/cego_199.mjs` a partir de [`medidas.json`](medidas.json). As letras foram sorteadas; a chave não faz parte deste arquivo.

## Ambiente

- CPU: Intel Xeon Processor (Icelake), 4 núcleos, 15,6 GB. GPU: nenhuma (render por software).
- Renderizador WebGL: ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver) (WebGL 2.0 (OpenGL ES 3.0 Chromium)).
- Navegador: Chromium 159.0.8154.6 (headless, Playwright). Janela 1280 × 1000, canvas 720 × 405, DPR 1.
- Carga média da máquina durante a medida (1, 5 e 15 min): 12,3 / 13,1 / 15,2 em 4 núcleos.
- **Render por software (SwiftShader), em máquina dividida com outros processos: FPS e tempo de carga só servem para comparar as letras entre si e com o controle. Não são medida de aparelho.**

## Personagem (orçamento da #138)

| Letra | GLB (bytes) | Texturas no GLB (bytes) | Triângulos, todas as peças | Triângulos, retratada | Primitivas (draw calls) da retratada | Memória de textura estimada | Maior textura |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| X | 836.516 / 3.000.000 ✓ | 541.786 (20 imagens) | 18.907 / 25.000 ✓ | 7.001 | 8 | 26.913.444 bytes | 512 px |
| Y | sem modelo | — | — | — | — | — | — |
| Z | sem modelo | — | — | — | — | — | — |

O teto da #138 é de 3.000.000 bytes e 25.000 triângulos por personagem. As texturas ficam dentro do GLB, então os bytes delas já estão contados no arquivo.

## Praça com seis moradores · modo Leve (orçamento da W22 para a região)

| Caso | Triângulos no pico | Draw calls no pico | Memória de textura estimada da cena | Carga da Campanha | FPS médio | FPS no 1% pior | Quadro mediano / p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Controle (Campanha sem piloto) | 77.225 / 60.000 **excede** | 243 / 80 **excede** | 59.485.755 / 24.000.000 **excede** | 13.197 ms | 0,51 | 0,07 | 1.018,3 / 5.673,9 ms |
| X | 119.228 / 60.000 **excede** | 291 / 80 **excede** | 86.399.199 / 24.000.000 **excede** | 11.414 ms | 0,58 | 0,09 | 919,3 / 6.013,7 ms |
| X − controle | 42.003 | 48 | 26.913.444 | -1.783 ms | 0,07 | 0,02 | |
| Y | sem modelo | — | — | — | — | — | — |
| Z | sem modelo | — | — | — | — | — | — |

## Praça com seis moradores · modo Alto (orçamento da W22 para a região)

| Caso | Triângulos no pico | Draw calls no pico | Memória de textura estimada da cena | Carga da Campanha | FPS médio | FPS no 1% pior | Quadro mediano / p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Controle (Campanha sem piloto) | 162.423 / 150.000 **excede** | 546 / 140 **excede** | 59.485.755 / 48.000.000 **excede** | 12.241 ms | 0,35 | 0,08 | 2.805 / 7.376,5 ms |
| X | 246.429 / 150.000 **excede** | 642 / 140 **excede** | 86.399.199 / 48.000.000 **excede** | 14.146 ms | 0,31 | 0,1 | 3.261,6 / 7.602,2 ms |
| X − controle | 84.006 | 96 | 26.913.444 | 1.905 ms | -0,04 | 0,02 | |
| Y | sem modelo | — | — | — | — | — | — |
| Z | sem modelo | — | — | — | — | — | — |

## Como ler

- Volta elíptica de 40 quadros pela praça com a câmera de jogo (50°, braço 8,5 m, inclinação 0,42 rad), avatar, moradores do kit e os seis moradores da letra visíveis. Cada quadro termina com gl.finish(). Contadores do renderer.info somam todos os passes (sombra, pós e sobreposição).
- Estimativa: largura × altura × 4 bytes (8 em meio-float) × 4/3 quando há mipmaps, por imagem única; não inclui alvos de renderização.
- A cena medida é a Altstadt da Campanha desta branch (W21) com o piloto ligado, não a fábrica regional da W22. Os tetos da W22 entram como régua: a linha «letra − controle» mostra quanto os seis moradores acrescentam à praça.
- A carga é o tempo do clique em «Campanha» até a cena pronta, no Vite de desenvolvimento, uma amostra por modo. Varia com o cache do Vite e com a carga da máquina.
- O percentil 1% com 40 quadros é praticamente o pior quadro do percurso.
- Com a máquina sob carga, o FPS oscila dezenas de por cento entre rodadas iguais. Diferença pequena entre a letra e o controle, para mais ou para menos, é ruído; triângulos, draw calls e bytes não dependem da máquina.
- Os triângulos «todas as peças» somam os acessores do GLB, com todas as opções de cabelo, roupa e rosto. A personagem retratada usa uma combinação só.
