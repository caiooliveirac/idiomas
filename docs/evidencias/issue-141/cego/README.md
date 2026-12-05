# Pacote cego · missão #141

Capturas e medidas das candidatas a personagem da Altstadt, com as letras **X**, **Y** e **Z** sorteadas. A letra não diz de qual rota a candidata veio.

## Para quem avalia

- Avalie só com o que está nesta pasta e com as referências do figurino em [`../refs/`](../refs/README.md).
- **Não abra `CHAVE-NAO-ABRIR.json`.** Ela guarda o sorteio e só é revelada na consolidação (t7).
- As letras desta pasta foram sorteadas de novo. Elas **não** correspondem aos rótulos `?piloto=` usados na integração. Os registros de integração e de geração (`../integracao.md`, `../tripo/`, `../rodin/`, `../../issue-167/`) citam rotas pelo nome e ficam fora da avaliação cega.
- Letra sem arquivos é rota que terminou sem modelo. Nesse caso a prancha mostra «sem modelo».

## Arquivos por letra

| Arquivo | O que mostra |
| --- | --- |
| `<L>-frente.png` | Corpo inteiro de frente, parada (Idle). |
| `<L>-34.png` | Corpo inteiro em ¾ (câmera girada 40° em torno da personagem). |
| `<L>-rosto.png` | Close do rosto e do cabelo. |
| `<L>-distancia.png` | A personagem vista pela câmera normal do jogo (50°, braço de 8,5 m). |
| `<L>-movimento.mp4` | Idle, Walk, Run, Roll, Wave e Interact em sequência, na mesma trilha e com a mesma câmera lateral. |
| `<L>-movimento-quadros.jpg` | Um quadro do meio de cada clipe, na ordem do vídeo, para conferência rápida. |
| `<L>-praca.png` | A praça com os seis moradores sorteados pela semente `altstadt-141`. |
| `<L>-troca.png` | Os mesmos seis antes e depois do botão «Trocar peças» (cabelo e roupa no mesmo esqueleto), ou o aviso de que a candidata não troca. |

Também ficam aqui a prancha [`comparacao.png`](comparacao.png), as medidas em [`medidas.md`](medidas.md) e [`medidas.json`](medidas.json).

## O que é igual para todas as letras

- **Cena:** a Campanha alemã (Altstadt am Markt), aberta pelo menu do aplicativo, com a luz fixa do motor (mesmo sol e mesmo céu; a Altstadt não tem ciclo de hora).
- **Qualidade:** Alto no perfil de toque do motor: sombra ligada, sem pós-processamento. As fotos são desenhadas a 1,5× e reduzidas ao tamanho final; o vídeo sai a 480 × 360 e 12 quadros por segundo. O roteiro confere a sombra em cada captura e refaz a foto se o motor tiver descido sozinho para o Leve.
- **Câmera e lugar:** posições fixas no roteiro (`shots()` e `videoFrame()` em `scripts/world/cego_199.mjs`). A personagem das fotos fica em x = 0, z = 6,2, de frente para o sul.
- **Pose e animação:** Idle parado em t = 0,4 s nas fotos. No vídeo os seis clipes entram na mesma ordem, com a mesma duração e a mesma velocidade de deslocamento (2,0 m/s andando e 5,2 m/s correndo, como no jogo).
- **Quem aparece:** só a candidata. O avatar do jogador, os moradores do kit comum e as etiquetas ficam ocultos nas capturas. Eles voltam nas medidas de desempenho.
- **Qual das seis:** a moradora mais próxima do figurino de referência (primeiro cabelo, primeira roupa e primeira cor do catálogo da candidata). O número dela fica em `medidas.json`.

Nenhuma captura mostra endereço, nome de arquivo, depurador ou marca: o roteiro grava apenas o conteúdo do canvas 3D.

## Repetir

Precisa de Node 24, Chromium do Playwright, ImageMagick e ffmpeg. A partir da raiz do repositório:

```sh
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/world/cego_199.mjs
```

O roteiro sobe o Vite e o `server/static.mjs`, usa os modelos de `docs/evidencias/issue-167/pacote` (ou o `IDIOMAS_WORLD_DIR` passado como argumento), reaproveita a chave existente e regrava as capturas, o vídeo, as medidas e a prancha. Leva de 25 a 40 minutos por letra com render por software. `CEGO_ETAPAS=fotos,video,medidas,prancha` limita as etapas. `CEGO_FOTOS=praca` refaz só algumas fotos e `CEGO_QUADROS` muda o tamanho do percurso de desempenho (padrão 120). Ele só vale quando a etapa `medidas` roda: nas outras etapas, a descrição do percurso continua a do número de quadros gravado com as amostras. Para sortear de novo, apague a chave antes de rodar.

Quando chegar o modelo de outra rota, instale-o no mesmo `IDIOMAS_WORLD_DIR` como descrito em `../integracao.md` e rode o comando de novo: a letra já sorteada para ela ganha as capturas.

Nesta rodada a máquina estava sobrecarregada por outros processos. As etapas rodaram uma de cada vez com o mesmo roteiro (`CEGO_ETAPAS=fotos`, depois `video`, depois `medidas` com `CEGO_QUADROS=40`), e as medidas rodaram sozinhas. O resultado é o mesmo do comando único, que só demora mais.

## Limites

- Sem GPU: o render é por software (SwiftShader). FPS e tempo de carga servem só para comparar as letras entre si e com o controle.
- Ler o canvas com antialias ou depois do pós-processamento não termina no SwiftShader. Por isso as capturas não têm oclusão de ambiente nem brilho, e o serrilhado é suavizado pela redução de 1,5×. As medidas de desempenho no Alto incluem o pós.
- PNG acima de 500 KB é reduzido a 256 cores com pontilhado. Uma granulação fina em áreas lisas vem dessa redução, não do modelo.
- O vídeo é montado quadro a quadro em tempo de animação. Ele mostra deformação, clipping e leitura do movimento, mas não a fluidez num aparelho.
- A cena medida é a Altstadt desta branch (W21). Os tetos da W22 entram como régua; a medida dentro da fábrica regional da W22 está no registro de integração.
