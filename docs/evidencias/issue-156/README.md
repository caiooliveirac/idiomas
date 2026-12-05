# Issue #156: figurantes variados a partir das bases do Meshy

**Atenção: os bonecos destas capturas são substitutos sintéticos, não os personagens do Meshy.** O container do agente
não tem `/dados/world` nem a chave do Meshy. `scripts/world/npc_standin.py` gera quatro bonecos simples com os mesmos
nomes de osso (`mixamorig:*`), clipes (`Idle`, `Walk`, `Wave`, `Interact`), ilhas UV por parte do corpo e cores
parecidas com as dos perfis reais. Eles provam o caminho inteiro (máscara → manifest → shader → ossos → figurantes),
não a aparência final.

Chromium do Playwright com SwiftShader (WebGL por software, sem GPU), numa máquina com carga 10 em 4 núcleos: o FPS
de `medidas.json` (0,1 a 1,8) não mede aparelho nenhum e não serve para comparar com e sem figurantes.

| arquivo | o que mostra |
|---|---|
| `praca-perto.jpg` | Altstadt, banca do Wochenmarkt: a Frau Yilmaz (atrás da banca, textura original) e os 7 figurantes. Foto posada: os dois com a base dela ficam a 8 m ou mais |
| `praca.jpg` | a praça do alto, com os figurantes onde o percurso os leva (nada reposicionado; parte está fora do quadro) |
| `fila.jpg` | a Frau Yilmaz (esquerda) e os 7 figurantes lado a lado: 4 bases, cabelo, pele, roupa, altura e largura diferentes |
| `rostos.jpg` | rosto de perto: olhos sem tint, sobrancelha com a cor do cabelo, barba seguindo a pele |
| `sem-mascara.jpg` | os `*.regions.png` respondem 404 (computador): os figurantes descem para a alternativa. Aqui é o kit, porque o container não tem as peças do #148. No celular e no Artifact continua sem figurante |
| `sem-mascara-fila.jpg` | a mesma situação, lado a lado: bonecos do kit com a paleta do sorteio (cabelo, pele, roupa, altura) |
| `mascaras/*-regioes-conferencia.jpg` | máscara de cada substituto sobre a textura |
| `mascaras-antes-depois.png` | ciclo 3: máscara crua (cinza = região) da cabeça e do tronco de `base_m`, `base_old` e `base_young` antes e depois das regras novas. Antes: barba e faixa da costeleta em `outro` (preto) e em `camisa`, pontinhos no cardigã e na jaqueta, barra do cardigã manchada |
| `textura-antes-depois.jpg` | ciclo 3: a conta do shader aplicada à textura do substituto com a máscara antiga e a nova. `base_m` ruivo de pele escura (o pior caso, hoje fora do sorteio): a barba deixa de aparecer clara; `base_old` de cardigã marinho: barra e pontinhos claros somem; `base_young` de jaqueta bege. Os pontos pretos que ficam são texels escuros da própria textura do substituto (a luminância é preservada), não erro de máscara |
| `medidas.json` | figurantes sorteados (base, cabelo, pele, altura, largura), distância de quem tem a base da Frau Yilmaz até ela |

Para repetir: `blender -b --python scripts/world/npc_standin.py -- /tmp/w`, `node scripts/world/meshy_npc.mjs /tmp/w --regions-only`,
`ln -s /tmp/w/hd public/world/hd`, `npx vite --host 127.0.0.1` e `node scripts/world/shot_156.mjs`.

Com os personagens reais: `node scripts/world/meshy_npc.mjs <cópia de /dados/world> --regions-only --check <pasta>` e olhar as conferências antes de copiar para o pacote do site.

## Ciclo 3 (04/12/2026)

As capturas com os modelos reais (`docs/evidencias/figurantes-prod/` no branch `claude/meshy-evidence` e `real/` no
`claude/figurantes-variados`) mostraram o que as quatro falhas ainda deixavam: cavanhaque e barba do pescoço do `base_m`
ruivos, contorno claro na têmpora com pele escura, pontinhos na barra do cardigã e na jaqueta. O substituto passou a
pintar esses defeitos de propósito (sombra de barba cinza, cavanhaque, costeleta, barba no pescoço, brilho e sombra do
tricô) e as capturas desta pasta foram refeitas com as máscaras novas. **Nada disto foi conferido nos GLBs reais**, que
o container não tem: o `base_m` continua só com cabelo escuro (#231) até alguém rodar as máscaras numa cópia de
`/dados/world` e olhar as conferências.

## Ciclo 4 (04/12/2026): ordem do corpo do figurante

Depois do merge da main, a escolha passou a ser: base do Meshy com máscara, peças por semente do #148, kit/I-174.
`fila.jpg` e `praca.jpg` foram refeitas com o `npc_variants.py` do merge (barba do ciclo 3 mais a costeleta do #268) e
continuam iguais ao olho. As peças do #148 não foram capturadas: o container não tem a biblioteca
(`world/hd/people/parts/manifest.json`); o que foi exercitado é o caminho de código (`person` com semente) e o teste de
`extraSource`.
