# Stadtarchiv em enxaimel · issue #105

## Auditoria

A fachada anterior aplica quatro mapas de cor e quatro de rugosidade gerados em canvas a um `BoxGeometry`. A janela, a porta e as travessas estão no mesmo plano. O normal map de reboco e o GTAO no modo alto ajudam na iluminação, mas a silhueta continua uma caixa com um telhado sobreposto. O telhado procedural tem cumeeira paralela à rua e empenas laterais vazias. O pacote HD que o site pode fornecer usa fachadas fotoescaneadas de Troyes. Ele tem identidade visual e custo próprios e precisa de uma instalação externa ao repositório.

A casa alemã do Stadtarchiv tem empena voltada para a praça, dois pavimentos em balanço sobre embasamento de pedra, travessas diagonais, molduras, postigos, vidros recuados e beirais sobre caibros aparentes. A separação por forma e a leitura da silhueta em escala de jogo seguem a referência de eficiência artística da issue. O desenho e a malha são originais.

O Blender exporta uma malha com um material PBR fosco e cor por vértice para madeira, reboco, pedra, vidro e telha. O modelo dispensa mapas exclusivos e aproveita a luz e o ambiente da cidade. As peças foram reunidas em uma única primitiva e o `gltfpack` quantiza os atributos e aplica meshopt, já suportado pelo loader. A placa existente continua sendo desenhada pela aplicação.

O modelo tem origem no solo e frente em +Z, com a entrada centralizada na frente da planta de 8 × 7 m. A planta do Stadtarchiv, a porta lógica, os NPCs, as estações e os colisores do jogador e da câmera continuam definidos pelo motor atual. O site busca o GLB em paralelo com o ambiente e reutiliza o cache do kit. O Artifact o inclui na base64 existente. Ausência ou falha de leitura do arquivo aciona a casa procedural e, quando presente, a substituição pelo pacote HD. Quando disponível, o Stadtarchiv estilizado tem precedência sobre a casa fotoescaneada naquele lote.

## Reprodução

Com as dependências npm instaladas, rode o Vite local e execute o benchmark em outro terminal. Use Chromium com Playwright e aponte `PLAYWRIGHT_BROWSERS_PATH` para o diretório de navegadores. Fora do container, `python -m playwright install chromium` instala o navegador correspondente à versão do Playwright.

```sh
npm run dev -- --host 127.0.0.1
```

```sh
uv venv /tmp/idiomas-105-bench
uv pip install --python /tmp/idiomas-105-bench/bin/python playwright==1.65.3
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers /tmp/idiomas-105-bench/bin/python scripts/world/benchmark_105.py
```

O script usa o motor real e a planta da Altstadt, com câmera, avatar, iluminação e estado iguais dentro de cada comparação. O antes simula o GLB ausente com HTTP 404 e exercita o mesmo caminho procedural do commit anterior. O endpoint opcional `/world/hd` está ausente neste ambiente. O desktop usa 960 × 600. O perfil de celular usa 390 × 640, toque e DPR de dispositivo 2. Ambos usam o modo Leve e DPR efetivo 1. O script roda três amostras de quatro segundos por combinação, com um segundo de aquecimento após o primeiro quadro, em contextos novos e ordem alternada. O processo do Chromium é compartilhado. A primeira amostra de cada combinação verifica o encaixe do asset, a presença da placa, a interação com a estação e o bloqueio da travessia da fachada via joystick.

FPS é a cadência dos quadros do navegador. Draw calls e triângulos vêm de `WebGLRenderer.info` e somam a cena e as etiquetas do quadro. `ready_ms` mede da criação do motor até o sinal de prontidão, incluindo carregamento dos assets e compilação inicial. `first_frame_ms` inclui o primeiro quadro contado pelo renderer. `asset_ms` é o tempo do recurso HTTP local, sem a decodificação. O heap JS é uma leitura do Chromium sujeita à coleta de lixo. A geometria da casa reporta os bytes dos buffers de atributos mais índices. Os contadores de texturas e geometrias reportam objetos ativos do renderer. A VRAM em bytes não está disponível nessa medição.

## Capturas

| Perfil | Antes | Depois |
| --- | --- | --- |
| Desktop | ![Stadtarchiv procedural no desktop](antes-desktop.jpg) | ![Stadtarchiv em GLB no desktop](depois-desktop.jpg) |
| Celular emulado | ![Stadtarchiv procedural no celular emulado](antes-mobile.jpg) | ![Stadtarchiv em GLB no celular emulado](depois-mobile.jpg) |

## Resultados

Chromium 159.0.8154.6 no Ubuntu 24.04 x86-64 do container, com cota de aproximadamente 2,5 CPUs e **WebGL por software via ANGLE/SwiftShader**. Tempos e FPS são medianas. Os contadores de render ficaram estáveis dentro de cada combinação. Os dados por execução estão em [benchmark.json](benchmark.json).

| Perfil | Fachada | FPS | Draw calls/quadro | Triângulos/quadro | Pronto (ms) | Primeiro quadro (ms) | Heap JS (MiB) | Texturas | Geometrias |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop | Antes | 1,59 | 77 | 32.023 | 4.020 | 4.635 | 22,79 | 75 | 52 |
| Desktop | Depois | 1,16 | 68 | 37.667 | 3.565 | 3.916 | 23,07 | 67 | 49 |
| Celular emulado | Antes | 3,40 | 56 | 31.825 | 3.866 | 4.202 | 23,07 | 58 | 44 |
| Celular emulado | Depois | 1,96 | 47 | 37.469 | 3.372 | 3.710 | 23,07 | 50 | 41 |

O GLB de 71.476 bytes levou 14,3 ms no perfil desktop e 17,2 ms no perfil de celular no Vite local. Incluindo a placa, a casa passou de 11 para 2 draw calls, de 40 para 5.684 triângulos, de 16 objetos de textura para um e de 2.762 para 215.416 bytes de buffers de geometria. O GLB sozinho usa uma primitiva e um material, com 5.682 triângulos.

A nova fachada tirou nove draw calls do quadro e acrescentou 5.644 triângulos. A cadência caiu nos dois perfis em software. São resultados do modo Leve e da cena sem o pacote HD. O celular é emulado no mesmo computador. FPS em GPU e em Android físico continuam sem medição.

## Licença e expansão

O [GLB](../../../public/world/kit/stadtarchiv.glb) é do Projeto Idiomas, sob CC0 1.0. O [catálogo do kit](../../../src/lib/world/kit.json) registra origem, bytes e SHA-256, verificados em teste. Os [créditos do mundo](../../../public/world/CREDITS.md) registram também as licenças das demais peças que aparecem nas capturas.

Para regerar o asset na raiz, use Blender 4.0.2 com NumPy acessível ao Python do Blender e rode `blender -b --python-exit-code 1 --python scripts/world/stadtarchiv.py`. No Ubuntu do benchmark, o Blender usa Python 3.12 e o NumPy foi instalado em um venv, passando o `site-packages` em `PYTHONPATH` e habilitando `--python-use-system-env`. O gerador invoca `gltfpack@1.3.0` via npm. Atualize bytes e SHA-256 do catálogo após alterações do asset.

A próxima casa pode reutilizar os módulos de vãos, vigas, faixas de alvenaria e telhado para gerar variações por lote. Declare o modelo por lote quando houver mais de uma casa estilizada, com origem no solo, frente em +Z e folga verificada para placa, beirais e porta. Agrupe a geometria estática por material e reutilize a paleta ou um atlas por família. Meça novamente os triângulos, draw calls e orçamento do Artifact antes de levar o conjunto a outra cidade. Aplique a mesma separação entre visual e planta a tipologias locais de cada idioma.
