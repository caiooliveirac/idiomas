# Integração de personagens na Altstadt · #167

O piloto fica na Campanha do caderno alemão. Abra o site local com `?piloto=X&semente=altstadt-141` e clique em **Campanha**. **Animação dos moradores** aciona os seis clipes na praça. **Trocar peças** troca cabelo e roupa nos mesmos seis esqueletos. No inspetor, `canvas[data-candidata]` expõe `data-glb` com a URL efetivamente carregada. Um rótulo sem pacote mostra **modelo indisponível**. A Campanha sem `piloto` usa o caminho normal. O Artifact usa o mesmo kit embutido.

## Medição por candidata

Os rótulos da página e das URLs são neutros. A correspondência abaixo é para a integração. Forneça as capturas pelos rótulos na avaliação visual.

| Candidata | Bytes do GLB | Triângulos, total / maior combinação | Malhas / materiais / texturas / ossos | Clipes | Adaptação manual e tempo | #138 | W22 com seis moradores |
| --- | ---: | ---: | --- | --- | --- | --- | --- |
| A · Blender/MPFB · X | 836.516 | 19.079 / 7.001 | 16 / 11 / 20 (até 512 px) / 53 | Idle, Walk, Run, Roll, Wave e Interact | Seleção de dois rostos, dois cabelos e dois conjuntos da #138. Paleta, recorte de alfa, máscara por roupa, encaixe das botas no chão e alvos de redução por peça. Conversão em 12,2 s com os brutos prontos. A reconstrução da biblioteca levou cerca de 4 min com as transferências públicas. | Cabe em 3 MB e 25.000 triângulos | Alto cabe no quadro medido. Leve excede triângulos, chamadas e texturas. |
| B · Tripo P2 · Y | — | — | — | — | t2 sem GLB e sem ID recuperável. Estimativa de geração US$ 1,10. | Pendente de GLB | Pendente de GLB |
| C · Rodin Gen-2.5 · Z | — | — | — | — | t3 sem GLB e sem UUID recuperável. Estimativa pública de geração: 0,5 crédito (US$ 0,75 à tarifa pública de US$ 1,50 por crédito direto; ver `rodin/README.md`). | Pendente de GLB | Pendente de GLB |

X usa Chanel com franja ou rabo de cavalo. Os conjuntos são suéter com saia de camadas lisa e camiseta com calça de lã. A biblioteca forneceu a aparência e os pesos. A bolsa e o xadrez da referência ficaram fora da exportação. O pacote contém as alternativas e os seis clipes em um só GLB compartilhado. O maior conjunto equipado usa oito primitivas. O gerador produziu o mesmo SHA-256 nas duas execuções com os mesmos GLBs brutos.

| Região W22 · X | Bytes de ativos | Triângulos no pico medido | Draw calls no pico medido | Texturas estimadas, com mipmaps |
| --- | ---: | ---: | ---: | ---: |
| Site Leve | 2.261.581 / 3.000.000 | **94.983 / 60.000** | **118 / 80** | **46.460.763 / 24.000.000** |
| Site Alto | 2.566.191 / 5.000.000 | 113.587 / 150.000 | 134 / 140 | 46.819.659 / 48.000.000 |

A medição W22 usa a fábrica visual de `origin/mission/122` em `9a7536a`, com o pacote regional da #150 instalado. O Leve e o Alto mantêm os atores de jogo e acrescentam seis instâncias de X com sombra de contato. Os picos incluem o quadro que renova a sombra do cenário. Contamos ativos únicos da região e do piloto por URL, inclusive manifestos e decodificadores. A estimativa de texturas inclui mipmaps e exclui os buffers de renderização. São contagens de Chromium/SwiftShader em Intel Xeon Ice Lake, com canvas 540 × 304 e DPR 1. A aprovação é restrita ao enquadramento e aos quatro tetos medidos. FPS de aparelho e percurso continuam na avaliação de desempenho. X segue opt-in em ambas as qualidades. [Relatório regional e passos de reprodução](../issue-167/README.md) · [Tabela W22](https://github.com/caiooliveirac/idiomas/blob/9a7536a56f7e6c10ca170ca6090c03b1fe5ff1cf/docs/specs/W22-mundo-conectado.md#streaming-e-limites)

## Geração local

Fontes de A na revisão `fdbcedc08e864897deab59231f5c80e590997171` da #138 / PR #148. O script extrai o gerador, seu catálogo e as dependências direto do Git. Ele reutiliza os pesos, os clips retargetados e a máscara de corpo. No piloto a máscara é aplicada antes da redução de polígonos, por conjunto de roupas. Os rostos `base` e `rosto-fino` usam as formas da #138, fixadas na geometria para simplificação. Os dois conjuntos usam a mesma bota. A altura nominal é 1,68 m em repouso, medida do chão ao topo da cabeça do molde. O volume do cabelo pode ultrapassar essa altura. Em glTF, Y aponta para cima e +Z para a frente.

Para testar o GLB já conferido, aponte `IDIOMAS_WORLD_DIR` para `docs/evidencias/issue-167/pacote` ou copie o `hd/` dali para seu diretório local. Para reconstruir com Node 24, ImageMagick, Blender 4.2 LTS e acesso às fontes CC0, execute a partir do repositório. O primeiro comando obtém a revisão do PR se ela ainda estiver ausente no clone.

```sh
git fetch origin agente/138-w21-npcs-bonitos-com-corpo-base-e-pecas
node scripts/world/pilot_people.mjs --makehuman /tmp/idiomas-world
IDIOMAS_WORLD_DIR=/tmp/idiomas-world PORT=3187 node server/static.mjs
```

O gerador da #138 usa MPFB2 e `gltfpack` 0.24.0. Pode baixar Blender 4.2.9 quando o Blender do ambiente for anterior a 4.2. O primeiro comando de geração deixa as fontes e os intermediários em `/tmp/idiomas-world-fontes-141`. `PILOT_138_DIR` aponta para uma geração já existente da #138. `BLENDER` indica o executável 4.2 LTS para a etapa de adaptação. Os GLBs do piloto vão para `hd/piloto-141/<rótulo>/<sha256>.glb` no diretório externo. O manifesto da candidata é gravado depois do GLB, por renomeação atômica. Cada entrada tem créditos, origem, licença, hashes das fontes e da saída, catálogo e contagens medidas.

## Receber GLB bruto de Y ou Z

Coloque os GLBs recuperados e a receita numa pasta de trabalho. O `template` é o `hd/.tmp/parts-raw/f/body.raw.glb` que a #138 gerou no passo anterior. Use `Y` para a rota t2 e `Z` para a rota t3. A receita abaixo ilustra o caso de uma malha já em pose A, com nós separados no GLB principal e uma peça orientada nas mesmas coordenadas em outro arquivo. Preencha os nomes dos nós, a origem e a licença com os dados conferidos da tarefa.

```json
{
  "candidate": "Y",
  "source": "modelo-bruto.glb",
  "template": "corpo-138.raw.glb",
  "credits": {
    "author": "Autor e provedor registrados na tarefa",
    "origin": "ID real da tarefa multivista",
    "source": "https://www.tripo3d.ai/",
    "license": "CC0-1.0"
  },
  "release": "redistribuível",
  "manual": "Registre alinhamento, retoque dos pesos, recortes e limitações desta tarefa.",
  "align": { "yaw": 0, "offset": [0, 0, 0] },
  "bodyTriangles": 6500,
  "textureSize": 512,
  "colors": ["#c59461", "#56758a"],
  "parts": [
    { "nodes": ["CabeloCurto"], "hair": "curto", "triangles": 900 },
    { "nodes": ["CabeloLongo"], "hair": "longo", "triangles": 900 },
    { "nodes": ["Casaco"], "outfit": "casaco", "triangles": 1800, "tint": true },
    { "file": "roupa-alternativa.glb", "outfit": "alternativa", "triangles": 1800, "tint": true }
  ]
}
```

```sh
BLENDER=/caminho/blender-4.2.9/blender node scripts/world/pilot_people.mjs receita.json /tmp/idiomas-world
```

O pipeline alinha as malhas com o molde, transfere os pesos por interpolação na superfície e normaliza até quatro influências por vértice. Confere um único skin de 53 ossos, os seis clipes com canais temporizados, as combinações de peças, as dimensões das texturas e os tetos de bytes e triângulos da #138. Use `yaw` em graus no Z do Blender e `offset` no espaço do molde para alinhar a pose. Pose divergente, mãos cruzadas, clipping e recorte de roupa pintada podem exigir edição no Blender. Confirme a deformação e o acabamento no navegador. Para textura fundida que exija reconstrução, deixe `parts` vazio, use cor branca e descreva a impossibilidade em `manual`. A página carrega o modelo com a aparência fixa. A acomodação foi exercitada com fontes sintéticas locais.

A licença do exemplo é ilustrativa. Para redistribuição no piloto da W22, informe CC0 ou CC BY com créditos e modificação. Se os termos autorizarem apenas uso privado, use `"release": "privado"`, registre a licença efetiva e sirva só de um `IDIOMAS_WORLD_DIR` local, fora do Git. Sem licença confirmada, a candidata permanece indisponível. Consulte os registros de [Tripo](tripo/README.md) e [Rodin](rodin/README.md).

## Teste e medição

Depois de `npm run build`, o servidor local da seção anterior permite testar o caminho de produção. Playwright navega pelo menu da página. Ele lê o manifesto de cada rótulo no diretório de entrada e confere o status HTTP, a URL no canvas e o SHA-256 dos bytes. Espera 404 no manifesto das candidatas ausentes e zero pedidos ao piloto sem parâmetro.

```sh
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers SHOT_ORIGIN=http://127.0.0.1:3187 \
  node scripts/world/shot_167.mjs /tmp/idiomas-world
```

Para testar o movimento, a troca e a repetição da semente e gerar as imagens, sirva também a aplicação dev do Vite. `SHOT_ASSETS` encaminha somente `/world/` ao servidor estático. O teste aciona cada clipe no seletor e avança o mixer da Campanha em passos controlados e verifica a transformação dos ossos. Ele troca cabelo e roupa e confere os identificadores de todos os ossos antes e depois. A recarga repete as seis aparências.

```sh
npm run dev -- --host 127.0.0.1 --port 5187 --strictPort
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers SHOT_ORIGIN=http://127.0.0.1:5187 \
  SHOT_ASSETS=http://127.0.0.1:3187 SHOT_OUT=/tmp/medidas-167 \
  node scripts/world/shot_167.mjs /tmp/idiomas-world
```

Na Campanha desta branch, a visita a frio requisitou 2.988.906 bytes de mundo no controle e 3.836.277 bytes com X. A W22 foi medida separadamente, com sua própria fábrica regional e seus ativos. [Prova da Campanha e capturas](../issue-167/README.md)
