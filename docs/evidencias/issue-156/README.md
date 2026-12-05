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
| `sem-mascara.jpg` | os `*.regions.png` respondem 404: nenhum figurante, cidade como antes |
| `mascaras/*-regioes-conferencia.jpg` | máscara de cada substituto sobre a textura |
| `medidas.json` | figurantes sorteados (base, cabelo, pele, altura, largura), distância de quem tem a base da Frau Yilmaz até ela |

Para repetir: `blender -b --python scripts/world/npc_standin.py -- /tmp/w`, `node scripts/world/meshy_npc.mjs /tmp/w --regions-only`,
`ln -s /tmp/w/hd public/world/hd`, `npx vite --host 127.0.0.1` e `node scripts/world/shot_156.mjs`.

Com os personagens reais: `node scripts/world/meshy_npc.mjs <cópia de /dados/world> --regions-only --check <pasta>` e olhar as conferências antes de copiar para o pacote do site.
