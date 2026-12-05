# Avaliação às Cegas das Candidatas X, Y e Z — Missão #141

## 1. Escopo, protocolo cego e inventário

Esta avaliação julga de forma independente as candidatas **X**, **Y** e **Z** do piloto de personagens na **Altstadt am Markt** utilizando exclusivamente:

- o pacote cego em [`cego/`](cego/README.md) (capturas estáticas, vídeo em movimento, prancha [`comparacao.png`](cego/comparacao.png), [`medidas.md`](cego/medidas.md) e [`medidas.json`](cego/medidas.json));
- o gabarito de referência do figurino em [`refs/`](refs/README.md) (`referencia.png`, `frente.png`, `tras.png`, `esquerda.png`, `direita.png`, `rosto.png`, `tres-quartos.png` e especificações do `README.md`).

Em respeito integral ao protocolo cego: `CHAVE-NAO-ABRIR.json`, registros de rotas externas, documento de integração, código-fonte e histórico do git **não foram abertos nem consultados**. Nenhuma origem ou fornecedor é deduzido ou mencionado neste documento.

### Disponibilidade das letras no pacote cego

| Letra | Estado no pacote cego | Evidências disponíveis |
| :---: | --- | --- |
| **X** | **Disponível (avaliada)** | `X-frente.png`, `X-34.png`, `X-rosto.png`, `X-distancia.png`, `X-praca.png`, `X-troca.png`, `X-movimento.mp4`, `X-movimento-quadros.jpg`, linha em `comparacao.png`, dados completos em `medidas.md` e `medidas.json`. |
| **Y** | **Sem modelo (indisponível)** | Apenas células «sem modelo» em `comparacao.png` e registro `disponivel: false` em `medidas.json` / `medidas.md`. Sem capturas nem medições. |
| **Z** | **Sem modelo (indisponível)** | Apenas células «sem modelo» em `comparacao.png` e registro `disponivel: false` em `medidas.json` / `medidas.md`. Sem capturas nem medições. |

---

## 2. Usabilidade das capturas e ressalvas técnicas

Nenhuma captura de **X** foi considerada inutilizável: todas permitem inspecionar os critérios exigidos. Para **Y** e **Z**, não há capturas a avaliar.

| Arquivo | Usável? | Observações e ressalvas de leitura |
| --- | :---: | --- |
| [`cego/X-frente.png`](cego/X-frente.png) (`720×960`) | Sim | Reduzida para paleta de 256 cores com pontilhado (*dithering*): a granulação fina visível nas pernas é artefato da compressão do PNG (documentado em [`cego/README.md`](cego/README.md)), não defeito do modelo. |
| [`cego/X-34.png`](cego/X-34.png) (`720×960`) | Sim | Mesma ressalva de pontilhado de 256 cores nas pernas e no calçamento. |
| [`cego/X-rosto.png`](cego/X-rosto.png) (`720×720`) | Sim | Sem redução para 256 cores; nitidez plena para avaliar rosto, olhos, cílios, cabelo e a região da gola/pescoço. |
| [`cego/X-distancia.png`](cego/X-distancia.png) (`720×405`) | Sim | Reduzida para 256 cores; enquadramento fiel à câmera padrão do jogo (`50°`, braço `8,5 m`). |
| [`cego/X-praca.png`](cego/X-praca.png) (`720×405`) | Sim | A moradora 1 (extrema esquerda) tem parte das pernas coberta pelo banco de madeira em primeiro plano, sem impedir a leitura do conjunto. |
| [`cego/X-troca.png`](cego/X-troca.png) (`720×810`) | Sim | Reduzida para 256 cores; mesma obstrução parcial do banco sobre a moradora 1 após a troca (cobre parte da saia/coxas). |
| [`cego/X-movimento.mp4`](cego/X-movimento.mp4) (`480×360`, 12 qps, `11,39 s`, 137 quadros) | Sim (com ressalvas) | Vídeo montado quadro a quadro sem pós-processamento nem oclusão de ambiente: serve para clipping, deformação e leitura de pose, não para fluidez em aparelho. Entre `5,00 s` e `5,67 s` (fim do `Run` / início do `Roll`), um poste escuro da praça cruza a metade direita do quadro (`5,33 s` passa rente à personagem), sem impedir o diagnóstico. O congelamento em pose A no intervalo de `Wave` (`6,81 s – 9,35 s`) é defeito da candidata (impede julgar deformação de aceno, mas evidencia clipe quebrado). |
| [`cego/X-movimento-quadros.jpg`](cego/X-movimento-quadros.jpg) (`1464×184`) | Sim | Útil como índice visual dos 6 clipes; confirma o 5º quadro (`Wave`) parado em pose A. |
| [`cego/comparacao.png`](cego/comparacao.png) (`1232×1224`) | Sim | Confirma visualmente apenas X preenchida e Y/Z marcadas como «sem modelo». |

---

## 3. Notas por critério (escala de 1 a 5)

**Régua adotada:**
- **1** — Reprovado: defeito grave constante ou ausência total do requisito.
- **2** — Fraco: defeitos evidentes ou omissões grandes; exige retrabalho substancial.
- **3** — Aceitável: funcional e legível no contexto de jogo, mas com ressalvas claras.
- **4** — Bom: próximo ao padrão-alvo, demandando apenas ajustes pontuais.
- **5** — Excelente: fiel ao gabarito, limpo em close e movimento, pronto para produção.

### Quadro comparativo

| Critério | X | Y | Z |
| --- | :---: | :---: | :---: |
| 1. Rosto | **2 / 5** | N/A *(sem modelo)* | N/A *(sem modelo)* |
| 2. Cabelo | **2 / 5** | N/A *(sem modelo)* | N/A *(sem modelo)* |
| 3. Fidelidade ao figurino (suéter, saia xadrez, bolsa, mechas) | **2 / 5** | N/A *(sem modelo)* | N/A *(sem modelo)* |
| 4. Dobras do tecido | **2 / 5** | N/A *(sem modelo)* | N/A *(sem modelo)* |
| 5. Clipping | **1 / 5** | N/A *(sem modelo)* | N/A *(sem modelo)* |
| 6. Deformação nas animações (ombros, cotovelos, quadril, saia no Walk/Run/Roll) | **2 / 5** | N/A *(sem modelo)* | N/A *(sem modelo)* |
| 7. Leitura à distância | **3 / 5** | N/A *(sem modelo)* | N/A *(sem modelo)* |
| **Média simples (7 critérios)** | **2,0 / 5** | **N/A** | **N/A** |

---

## 4. Avaliação detalhada e evidências por critério

### 4.1 Rosto

- **X — Nota `2 / 5`**
  - **Evidências:** [`cego/X-rosto.png`](cego/X-rosto.png), [`cego/X-frente.png`](cego/X-frente.png), [`cego/X-34.png`](cego/X-34.png) em confronto com [`refs/rosto.png`](refs/rosto.png) e [`refs/frente.png`](refs/frente.png).
  - **O que se vê:**
    - **Falha anatômica crítica no pescoço:** em `X-rosto.png`, `X-frente.png` e `X-34.png`, não há geometria ligando a mandíbula/queixo à gola do suéter. A cabeça aparece literalmente flutuando sobre o tronco, deixando ver o fundo da praça (a fonte bege em `X-rosto.png` e `X-frente.png`, e a copa verde da árvore em `X-34.png`) através do espaço vazio do pescoço, além de uma linha clara horizontal dentro da borda da gola em `X-rosto.png`. *(Observação diagnóstica: em `X-praca.png` e `X-troca.png`, nas moradoras vestindo camiseta sem gola alta, o pescoço aparece completo — indicando um erro de máscara/oclusão ligado especificamente à peça do suéter.)*
    - **Expressão e olhos:** diferente do sorriso sereno, olhar castanho-mel vivo e rubor suave do gabarito (`refs/rosto.png`), o rosto de X em `X-rosto.png` mostra expressão séria/tensa (sobrancelhas retas inclinadas para baixo no centro e lábios retos/fechados), olhos muito escuros com pouco brilho e **cílios inferiores fortemente pontilhados/serrilhados** (artefato de recorte alfa criando pontinhos escuros sob a pálpebra inferior).
    - **Aspecto positivo:** as proporções faciais gerais (nariz, queixo, simetria e tom base de pele) são humanas e coerentes, evitando distorção grotesca e mantendo leitura razoável fora do close.
- **Y e Z — `N/A` (sem modelo):** não há capturas de rosto (`comparacao.png`).

### 4.2 Cabelo

- **X — Nota `2 / 5`**
  - **Evidências:** [`cego/X-rosto.png`](cego/X-rosto.png), [`cego/X-frente.png`](cego/X-frente.png), [`cego/X-34.png`](cego/X-34.png), [`cego/X-praca.png`](cego/X-praca.png) vs [`refs/rosto.png`](refs/rosto.png), [`refs/frente.png`](refs/frente.png), [`refs/esquerda.png`](refs/esquerda.png) e [`refs/tras.png`](refs/tras.png).
  - **O que se vê:**
    - A silhueta geral lembra um corte chanel reto na altura do queixo com franja reta (`X-rosto.png`, `X-frente.png`).
    - Porém, em vez das **mechas volumétricas esculpidas** curvando para dentro na mandíbula em loiro-mel luminoso (`refs/rosto.png`), X usa planos finos (*cards*) com transparência recortada: em `X-rosto.png`, a franja tem borda serrilhada/rala com fios falhados, as pontas laterais terminam secas e retas sem curva interna e há uma pequena falha escura na coroa (topo direito da cabeça).
    - A cor puxa para castanho-médio escurecido na raiz em vez do loiro-mel claro (`#CC9B65` / `#B88654`) do gabarito.
    - No segundo penteado visível na praça (`rabo` nas moradoras 1–5 de `X-praca.png`), o cabelo fica bastante rente ao crânio e com pouca presença de silhueta frontal.
- **Y e Z — `N/A` (sem modelo):** sem capturas.

### 4.3 Fidelidade ao figurino (suéter, saia xadrez, bolsa, mechas)

- **X — Nota `2 / 5`**
  - **Evidências:** [`cego/X-frente.png`](cego/X-frente.png), [`cego/X-34.png`](cego/X-34.png), [`cego/X-rosto.png`](cego/X-rosto.png) vs [`refs/frente.png`](refs/frente.png), [`refs/tres-quartos.png`](refs/tres-quartos.png), [`refs/esquerda.png`](refs/esquerda.png) e tabela canônica de [`refs/README.md`](refs/README.md).
  - **Conferência item a item:**

| Elemento do gabarito | Esperado em `refs/` | Observado em X (`cego/`) | Veredito |
| --- | --- | --- | --- |
| **Suéter** | Tricô canelado vertical camelo/ocre quente (`#C59461`), gola alta dobrada curta, punhos canelados dobrados | Tricô canelado vertical e gola alta curta **presentes** (`X-rosto.png`), mas na cor **azul-ardósia (`#56758a`)** em vez de camelo, sem punhos dobrados bem marcados e com vão vazio acima da gola | Parcial (forma/textura ok; cor e acabamento errados) |
| **Saia xadrez** | Saia pregueada (*box-pleated*) evasê acima do joelho, tartan azul-ardósia + bordô + creme + camelo, com cós combinando | **Minissaia preta lisa em camadas de babados** (`X-frente.png`, `X-34.png`), bem mais curta, assimétrica no Idle e **sem nenhuma estampa xadrez** | Não atende |
| **Bolsa** | Tiracolo retangular compacta em couro marrom conhaque com aba arredondada e fecho de latão no quadril esquerdo; alça no ombro direito | **Completamente ausente** (nem bolsa nem alça em nenhuma vista) | Não atende |
| **Mechas (cabelo)** | Chanel loiro-mel em mechas volumétricas definidas | Chanel reto castanho-dourado escuro em planos lisos recortados, sem volume de mechas (`X-rosto.png`) | Fraco / parcial |
| **Calçado (complemento)** | Botas de cano curto bordô-escuro estruturadas com salto bloco baixo e pernas descobertas | Pernas descobertas e botas de cano curto em tom vinho/bordô aproximado (`X-frente.png`, `X-34.png`), mas com modelagem mole/pinçada nas pontas e sem salto bloco limpo | Parcial |

  - **Resumo da nota:** dos quatro pilares cobrados no critério, dois estão ausentes ou trocados (bolsa inexistente; saia xadrez substituída por minissaia preta de babados) e dois cumprem apenas parcialmente o desenho (suéter canelado em cor errada; chanel sem mechas esculpidas). O reconhecimento parcial do arquétipo (suéter canelado de gola alta + saia + botas bordô + chanel) impede a nota 1, mas a fidelidade geral é baixa (`2 / 5`).
- **Y e Z — `N/A` (sem modelo):** sem capturas.

### 4.4 Dobras do tecido

- **X — Nota `2 / 5`**
  - **Evidências:** [`cego/X-rosto.png`](cego/X-rosto.png), [`cego/X-frente.png`](cego/X-frente.png), [`cego/X-34.png`](cego/X-34.png), [`cego/X-praca.png`](cego/X-praca.png) e [`cego/X-movimento.mp4`](cego/X-movimento.mp4) (`2,00 s`, `3,00 s`, `4,67 s`, `5,83 s`, `6,00 s`).
  - **O que se vê:**
    - O mapa de textura/relevo canelado do suéter lê bem em close e plano médio (`X-rosto.png`, `X-frente.png`), mas a malha se comporta quase como superfície colada ao corpo, sem dobras suaves de tecido nos cotovelos, cintura ou ombros.
    - Na saia preta (`X-frente.png`, `X-34.png`), o contraste tonal muito escuro achata a leitura dos babados estáticos; em movimento (`Walk` em `2,00 s – 3,00 s`, `Run` em `4,33 s – 4,67 s` e `Roll` em `5,83 s – 6,00 s`), o tecido não apresenta caimento orgânico — estica-se em pontas rígidas e vincos triangulares duros conforme as coxas se movem.
    - No conjunto alternativo de camiseta e calça (`X-praca.png` e `X-troca.png`), as peças são lisas e tubulares, sem modelagem perceptível de dobras de pano.
- **Y e Z — `N/A` (sem modelo):** sem capturas.

### 4.5 Clipping

- **X — Nota `1 / 5`**
  - **Evidências:** [`cego/X-frente.png`](cego/X-frente.png), [`cego/X-34.png`](cego/X-34.png), [`cego/X-rosto.png`](cego/X-rosto.png), [`cego/X-praca.png`](cego/X-praca.png), [`cego/X-troca.png`](cego/X-troca.png) e [`cego/X-movimento.mp4`](cego/X-movimento.mp4) (`0,00 s – 6,67 s` e `9,67 s – 11,33 s`).
  - **O que se vê:**
    - **Clipping severo já em repouso (`Idle`):**
      1. **Suéter × saia (cintura/barriga):** em `X-frente.png` e `X-34.png` (e até à distância média nas moradoras 3–6 de `X-praca.png` e nas moradoras 1–2 de `X-troca.png` após a troca), **dois blocos pretos da camada superior/cós da saia atravessam completamente a frente do suéter**, acompanhados de serrilhado de interpenetração (*z-fighting*) azul/preto em toda a barra inferior da blusa.
      2. **Mãos × saia:** em `X-frente.png`, as abas laterais projetadas da saia preta encostam/entram nos dedos das duas mãos; em `X-34.png`, a aba da saia cruza o punho e os dedos da mão esquerda em primeiro plano e corta a borda da mão direita ao fundo.
      3. **Fenda no cano da bota:** em `X-34.png` (repetido no vídeo em `4,33 s`, `5,83 s` e `6,17 s`), observa-se uma pequena abertura vertical clara na traseira do cano da bota esquerda, expondo pele/fundo através da malha do calçado.
      4. **Abertura do pescoço:** a descontinuidade entre cabeça e gola em `X-rosto.png` e `X-34.png` soma-se às falhas de encontro entre peças.
    - **Agravamento em movimento (`X-movimento.mp4`):**
      - `Walk` (`1,75 s – 3,75 s`): mão direita atravessa a lateral da saia (`2,00 s`, `2,75 s`), a barra do suéter interpenetra continuamente a cintura e a coxa frontal rasga a barra da saia (`3,00 s`).
      - `Run` (`4,33 s – 5,17 s`): a barra traseira do suéter atravessa o cós da saia em z-fighting visível (`4,33 s`, `4,67 s`), a mão direita penetra o quadril/lombar (`4,33 s`) e surge uma pequena fenda/vazamento sob a axila direita recuada (`4,33 s`).
      - `Roll` (`5,83 s – 6,50 s`): interpenetração intensa entre suéter, saia e coxas (`6,17 s`) e proximidade/corte do braço junto ao rosto (`6,00 s`).
      - `Interact` (`9,67 s – 11,33 s`): os dois triângulos pretos na frente do suéter e o contato da mão esquerda na saia permanecem durante todo o clipe (`10,17 s`).
    - *(Ressalva justa: nos moradores vestindo o conjunto `calca` em `X-praca.png` e `X-troca.png`, o clipping da cintura e a falha do pescoço não aparecem — o problema concentra-se na combinação suéter + saia, que é justamente o figurino principal avaliado.)*
  - **Resumo da nota:** por haver múltiplos pontos óbvios de interpenetração visíveis até na pose parada padrão (`Idle`) e na praça, a nota é `1 / 5`.
- **Y e Z — `N/A` (sem modelo):** sem capturas nem vídeo.

### 4.6 Deformação nas animações (ombros, cotovelos, quadril, saia no Walk/Run/Roll)

- **X — Nota `2 / 5`**
  - **Evidências:** [`cego/X-movimento.mp4`](cego/X-movimento.mp4) (`0,00 s – 11,39 s`, 137 quadros) e [`cego/X-movimento-quadros.jpg`](cego/X-movimento-quadros.jpg).
  - **Análise por clipe e por articulação:**

| Clipe e intervalo | Ombros e cotovelos | Quadril, pernas e pés | Saia e corpo |
| --- | --- | --- | --- |
| **`Idle`** (`0,00 s – 1,50 s`) | Braços soltos com postura rígida e punhos próximos ao quadril; leve movimento contínuo. | Base muito aberta e levemente agachada (aspecto tenso/atlético pouco natural para praça). Pontas das botas pinçadas/afuniladas. | Saia assimétrica e inclinada; clipping frontal suéter×saia e pescoço vazio o tempo todo. |
| **`Walk`** (`1,50 s – 4,00 s`) | Balanço funcional; leve degrau rígido no ombro de perfil (`2,00 s`, `3,00 s`); cotovelos sem colapso severo. | Ciclo de passada legível, sem explosão de malha. Pontas das botas dobram/afinam de forma artificial (`2,00 s`, `3,00 s`). | **Saia estica e divide-se em bicos duros** quando a coxa avança (`2,00 s`, `3,00 s`), com abertura abrupta na frente e clipping da mão na saia. |
| **`Run`** (`4,00 s – 5,30 s`) | Ombro direito recuado comprime e forma **pequena fenda sob a axila** (`4,33 s`) e ângulo agudo no cotovelo/ombro (`4,67 s`). | Passada ampla legível; botas mantêm bico escuro esticado e rasgo no calcanhar (`4,33 s`, `4,67 s`). | **Saia abre-se em abas rígidas com bico pendente entre as coxas** (`4,33 s`, `4,67 s`); suéter interpenetra a lombar; pescoço vazio ainda mais evidente pela inclinação do tronco. |
| **`Roll`** (`5,30 s – 6,81 s`) | Mergulho com alongamento nos ombros (`5,50 s – 5,67 s`); **colapso/achatamento forte nos ombros e cotovelos** durante a inversão (`5,83 s`, `6,00 s`) e pico pontudo no ombro direito ao levantar (`6,17 s`). | Quadril dobra em ângulo duro de costas (`6,00 s`); **personagem flutua acima da sombra/chão** ao agachar para levantar (`6,17 s`); pés no ar escancaram a fenda no cano da bota (`5,83 s`, `6,00 s`). | **Saia vira cone rígido** que achata contra o quadril e expõe a área inferior na cambalhota (`5,83 s`), seguida de forte interpenetração suéter×saia ao se erguer (`6,17 s`). |
| **`Wave`** (`6,81 s – 9,35 s`) | **Defeito funcional grave:** após girar de frente (`6,83 s – 7,08 s`), a personagem fica **totalmente congelada em pose A (`7,08 s – 9,33 s`)** com braços abertos para baixo, sem executar nenhum aceno (confirmado também no 5º quadro de `X-movimento-quadros.jpg`). | Pernas retas estáticas em pose A; nenhuma animação ativa nos 2,25 s seguintes. | Em pose A estática o clipping frontal atenua, mas a falha do pescoço continua visível. |
| **`Interact`** (`9,35 s – 11,39 s`) | Sai da pose A (`9,50 s – 9,67 s`) e ergue o braço esquerdo à frente do peito (`9,83 s – 10,67 s`, pico em `10,17 s – 10,33 s`), depois abaixa (`10,83 s – 11,33 s`). Ombro e cotovelo deformam de modo aceitável e legível. | Base volta à postura Idle aberta e estável. | Mesmo clipping frontal suéter×saia e vazio do pescoço durante todo o clipe (`10,17 s`). |

  - **Resumo da nota:** o esqueleto de 53 ossos move cinco dos seis clipes sem explosão de vértices e com leitura clara de caminhada, corrida e interação; porém, a soma de **saia com skinning rígido que rasga/achata em `Walk`/`Run`/`Roll`**, **colapso de ombro/cotovelo e flutuação no `Roll`**, **deformação constante nas pontas das botas** e **clipe `Wave` totalmente congelado em pose A** derruba o critério para `2 / 5`.
- **Y e Z — `N/A` (sem modelo):** sem vídeo nem quadros.

### 4.7 Leitura à distância

- **X — Nota `3 / 5`**
  - **Evidências:** [`cego/X-distancia.png`](cego/X-distancia.png), [`cego/X-praca.png`](cego/X-praca.png) e 4ª coluna de [`cego/comparacao.png`](cego/comparacao.png).
  - **O que se vê:**
    - Na câmera padrão do jogo (`50°`, braço `8,5 m`, `X-distancia.png`), X apresenta **boa legibilidade de silhueta** contra o calçamento cinza-bege e a fonte clara ao fundo: cabeça, cabelo claro, tronco azul-ardósia, saia preta, pernas e botas se separam sem ruído excessivo, com sombra bem ancorada no chão.
    - Os defeitos de close (cílios pontilhados, expressão carrancuda, falhas finas do cabelo e quase todo o vão do pescoço) somem nessa escala.
    - **O que segura a nota em 3 (e não 4):** mesmo de longe, a postura `Idle` com pernas muito abertas chama atenção como artificial/tensa para um morador parado; a saia preta muito curta e larga achata a silhueta do quadril; e a paleta fria/escura perde o contraste acolhedor planejado no figurino de referência (camelo + tartan + bolsa marrom).
- **Y e Z — `N/A` (sem modelo):** sem capturas.

---

## 5. Praça com seis moradores e troca de cabelo e roupa

**Evidências:** [`cego/X-praca.png`](cego/X-praca.png), [`cego/X-troca.png`](cego/X-troca.png) e campos `elenco` e `troca` de [`cego/medidas.json`](cego/medidas.json).

### 5.1 Os seis moradores na praça (`semente: altstadt-141`)

| Posição (esq. → dir.) | Antes da troca (`X-praca.png`) | Depois de «Trocar peças» (`X-troca.png`) |
| :---: | --- | --- |
| 1 | `rosto-fino` · `rabo` · `calca` (camiseta) · verde-musgo `#668069` | `rosto-fino` · `chanel` · `saia` (suéter) · verde-musgo `#668069` |
| 2 | `rosto-fino` · `rabo` · `calca` (camiseta) · azul-ardósia `#56758a` | `rosto-fino` · `chanel` · `saia` (suéter) · azul-ardósia `#56758a` |
| 3 | `rosto-fino` · `rabo` · `saia` (suéter) · verde-musgo `#668069` | `rosto-fino` · `chanel` · `calca` (camiseta) · verde-musgo `#668069` |
| 4 | `base` · `rabo` · `saia` (suéter) · verde-musgo `#668069` | `base` · `chanel` · `calca` (camiseta) · verde-musgo `#668069` |
| 5 | `rosto-fino` · `rabo` · `saia` (suéter) · verde-musgo `#668069` | `rosto-fino` · `chanel` · `calca` (camiseta) · verde-musgo `#668069` |
| 6 *(retratada)* | `rosto-fino` · `chanel` · `saia` (suéter) · azul-ardósia `#56758a` | `rosto-fino` · `rabo` · `calca` (camiseta) · azul-ardósia `#56758a` |

- **Variedade (fraca):** o catálogo observável de X contém apenas **2 cabelos** (`rabo`, `chanel`), **2 roupas** (`calca`, `saia`), **2 cores de peça superior** (`#668069`, `#56758a`) e **2 variações sutis de rosto** (`base`, `rosto-fino`), sobre **um único corpo feminino, mesma altura, mesma pele, mesma cor de cabelo, mesma cor de calça/saia e mesmas botas**. Não há moradores masculinos, variação etária nem acessórios.
- **Repetição evidente:** em `X-praca.png`, **as posições 3, 4 e 5 no centro da praça (diante da fonte) parecem clones idênticos** — todas com cabelo preso `rabo`, suéter verde-musgo, minissaia preta de babados, mesmas botas e a mesma pose aberta em sincronia (a troca de `rosto-fino` para `base` na posição 4 é invisível à distância de praça). Além disso, **5 dos 6 moradores usam o mesmo penteado (`rabo`)**.
- **Coerência com a Altstadt:** a escala humana frente às fachadas enxaimel, aos bancos e à fonte é adequada, e os tons dessaturados não brigam com o cenário. Contudo, quatro mulheres enfileiradas de minissaia preta de babados e postura aberta (todas exibindo o mesmo clipping preto na frente do suéter e o pescoço vazio) geram um contraste destoante frente ao clima cotidiano tradicional da Altstadt am Markt. As duas moradoras de camiseta e calça (posições 1–2 em `X-praca.png`) integram-se melhor sem bugs aparentes no pescoço/cintura, mas ainda têm visual genérico demais.

### 5.2 Troca de cabelo e roupa no mesmo esqueleto

- **Resultado técnico (aprovado):** em `X-troca.png` e `medidas.json`, a troca funcionou nos 6 moradores preservando o **mesmo esqueleto de 53 ossos** (`troca: true`, `mesmoEsqueleto: true`, `pecasMudaramNosSeis: true`), mantendo posição, cor atribuída e alinhamento sem erros de rig.
- **Resultado visual (limitado pelo catálogo):** como só há 2 cabelos e 2 conjuntos, o botão «Trocar peças» atua apenas como uma inversão binária (`rabo ↔ chanel` e `calca ↔ saia`). Com isso, em `X-troca.png`, o bloco de **3 clones idênticos no centro apenas muda de uniforme** (posições 3, 4 e 5 viram três cópias idênticas de camiseta verde-musgo + calça azul-acinzentada + chanel), enquanto os bugs de pescoço vazio e clipping do suéter/saia migram instantaneamente para as posições 1 e 2.
- **Y e Z:** sem modelo — impossível avaliar multidão na praça ou capacidade de troca de peças.

---

## 6. Leitura das medidas frente aos orçamentos

**Fonte exclusiva:** [`cego/medidas.md`](cego/medidas.md) e [`cego/medidas.json`](cego/medidas.json).

### 6.1 Orçamento por personagem (régua da `#138`)

| Métrica | Teto (`#138`) | X | % do teto | Situação | Y / Z |
| --- | ---: | ---: | ---: | :---: | :---: |
| Arquivo GLB (bytes) | `3.000.000` | `836.516` *(541.786 em 20 WebP ≤ 512 px)* | 27,9% | **Dentro (folga ampla)** | sem modelo |
| Triângulos (todas as peças do GLB) | `25.000` | `18.907` *(acessores)* / `19.079` *(censo)* | 75,6% – 76,3% | **Dentro** | sem modelo |
| Triângulos (1 personagem equipada) | `25.000` | `7.001` *(7.000 nos percursos)* | 28,0% | **Dentro (folga ampla)** | sem modelo |
| Primitivas / draw calls (1 equipada) | — | `8` *(16–17 no GLB inteiro; 11 materiais; 53 ossos)* | — | Alerta ao multiplicar por 6 | sem modelo |
| Memória de textura estimada (1 equipada / todas as peças) | — | `18,52 MB` (14 imgs) / `26,91 MB` (20 imgs) | — | **Alto para a região** | sem modelo |

*(Nota de auditoria: `medidas.json` registra `18.907` triângulos nos acessores do GLB e `19.079` no censo de cena para todas as peças — diferença pequena de 172 triângulos que não altera o enquadramento abaixo de 25.000.)*

### 6.2 Orçamento regional com seis moradores (régua da `W22`)

Conforme advertido em [`cego/medidas.md`](cego/medidas.md), a cena base medida é a Altstadt desta branch (W21), na qual **mesmo o Controle sem piloto já ultrapassa os tetos da W22** (e os contadores somam todos os passes de sombra, pós e sobreposição). Por isso, a leitura técnica deve olhar **tanto o total quanto o acréscimo isolado `X − controle`**:

| Modo e métrica | Teto regional `W22` | Controle (sem piloto) | Total com X (6 moradores) | Acréscimo `X − controle` | Peso do acréscimo sobre o teto `W22` |
| --- | ---: | ---: | ---: | ---: | --- |
| **Leve · Triângulos (pico)** | `60.000` | `77.225` *(excede)* | `119.228` *(excede)* | **`+42.003`** | **70,0% do teto inteiro** *(sobram 18k para a cidade)* |
| **Leve · Draw calls (pico)** | `80` | `243` *(excede)* | `291` *(excede)* | **`+48`** *(6 × 8)* | **60,0% do teto inteiro** |
| **Leve · Memória de textura** | `24,00 MB` | `59,49 MB` *(excede)* | `86,40 MB` *(excede)* | **`+26,91 MB`** | **112,1% — ESTOURA SOZINHO o teto Leve** |
| **Alto · Triângulos (pico, c/ sombra)** | `150.000` | `162.423` *(excede)* | `246.429` *(excede)* | **`+84.006`** *(2× por sombra)* | **56,0% do teto inteiro** *(28,0% sem sombra)* |
| **Alto · Draw calls (pico, c/ sombra)** | `140` | `546` *(excede)* | `642` *(excede)* | **`+96`** *(2× por sombra)* | **68,6% do teto inteiro** *(34,3% sem sombra)* |
| **Alto · Memória de textura** | `48,00 MB` | `59,49 MB` *(excede)* | `86,40 MB` *(excede)* | **`+26,91 MB`** | **56,1% do teto inteiro** |
| **Arquivo GLB (rede/região)** | `3,0 MB` Leve / `5,0 MB` Alto | — | `0,84 MB` *(1 GLB compartilhado)* | **`+0,84 MB`** | **27,9% Leve / 16,7% Alto (excelente)** |

**Três conclusões objetivas das medidas de X:**
1. **Tamanho em disco/rede excelente:** um único GLB compactado de `836,5 KB` (`KHR_mesh_quantization` + `EXT_meshopt_compression` + `EXT_texture_webp`) carrega em `65–71 ms` (`glbMs`) e atende os 6 moradores por instanciação/reuso.
2. **Estouro crítico de memória de textura na VRAM:** embora as 20 imagens WebP pesem só `541,8 KB` dentro do GLB, ao descomprimir para `RGBA8` com mipmaps (`512 × 512 × 4 × 4/3 ≈ 1,40 MB` por textura), as 20 texturas somam **`26,91 MB`**, **estourando sozinhas o orçamento de `24 MB` da região inteira no modo Leve** e consumindo mais da metade do teto Alto (`48 MB`).
3. **Draw calls e triângulos pesados para o modo Leve:** `8 primitivas` e `7.001 triângulos` por morador parecem modestos individualmente, mas multiplicados por 6 moradores (e dobrados pela sombra no Alto) consomem **60%–70% dos tetos regionais de geometria e draw calls**.

### 6.3 Desempenho (FPS e tempo de carga) e ambiente de medição

- **Hardware e renderizador (`medidas.md`):** CPU Intel Xeon (Icelake), 4 núcleos, 15,6 GB RAM, **sem GPU**; Chromium `159.0.8154.6` headless com WebGL 2 via **ANGLE / SwiftShader (renderização por software)**, canvas `720 × 405`, DPR 1, com máquina sob carga externa alta (`12,3 / 13,1 / 15,2` em 4 núcleos) e percurso reduzido de 40 quadros (1 amostra por caso).
- **Valores observados:**
  - **Leve:** Controle `0,51 FPS` médio (`0,07` p1%, carga `13,20 s`) vs X `0,58 FPS` médio (`0,09` p1%, carga `11,41 s`).
  - **Alto:** Controle `0,35 FPS` médio (`0,08` p1%, carga `12,24 s`) vs X `0,31 FPS` médio (`0,10` p1%, carga `14,15 s`).
- **Leitura correta:** com renderização por software em CPU congestionada, variações dessa ordem (inclusive X saindo marginalmente mais rápida no Leve e mais lenta no Alto) são **ruído estatístico** e não medem fluidez real em celular ou desktop com GPU. Para decisão técnica hoje, valem os números determinísticos de bytes, triângulos, draw calls e VRAM.

---

## 7. Ranking final, recomendação para 25 idiomas e plano de correções

### 7.1 Ranking final

1. **1º lugar (única candidata avaliável): Letra X** — média visual **`2,0 / 5`**; **não aprovada para produção no estado atual**, mas única letra com GLB funcional, leve em bytes (`0,84 MB`), dentro do teto da `#138` e com troca real de cabelo e roupa no mesmo esqueleto (`53 ossos`).
2. **Sem classificação (indisponíveis): Letras Y e Z** — sem modelo, capturas nem medições no pacote cego. O 1º lugar de X é **por ausência das concorrentes**, não por vitória visual comprovada sobre Y ou Z.

### 7.2 Recomendação de processo para o elenco de 25 idiomas

- **Decisão principal:** **não fechar definitivamente o processo de personagens para os 25 idiomas apenas com esta rodada**, porque duas das três candidatas não foram testadas e a única disponível obteve média visual `2,0 / 5` com defeitos bloqueadores (pescoço ausente, clipping em repouso e `Wave` congelado).
- **O que a evidência já indica para a escala de 25 idiomas:**
  - Do ponto de vista **arquitetural e de escala**, o **modelo de processo observado em X** — um único GLB modular compacto (`0,84 MB`) com esqueleto compartilhado e troca real de peças de cabelo/roupa/cor no cliente — é estruturalmente o mais adequado para popular 25 regiões/idiomas sem multiplicar o download por dezenas de megabytes nem exigir rigging individual para cada NPC.
  - Do ponto de vista de **qualidade artística e acabamento**, porém, o estado entregue por X **não atinge o padrão visual das referências** (`refs/`) nem entrega variedade mínima (gera clones imediatos em 6 moradores) e ainda exige otimização severa de VRAM e draw calls para caber na régua `W22`.
- **Caminho recomendado:**
  1. **Se for viável completar o piloto:** produzir os GLBs de **Y e Z** e repetir a mesma captura cega antes da escolha final. Mesmo que Y ou Z não tenham modularidade nativa barata, é essencial medir se entregam salto real em rosto, cabelo em mechas, figurino fiel e acabamento de tecido — o que poderia justificar tanto adotá-las quanto um **fluxo híbrido** (peças de maior qualidade artística integradas a um esqueleto/catálogo modular no estilo de X).
  2. **Se for preciso seguir adiante sem Y e Z:** adotar a **arquitetura modular de X como base**, mas **bloquear o uso em produção** até que todas as correções **P0** e ao menos as prioridades **P1/P2** abaixo sejam resolvidas e revalidadas no mesmo roteiro de captura.

### 7.3 O que cada letra precisaria corrigir

#### Letra X
- **P0 — Bloqueadores (obrigatórios antes de qualquer uso visível):**
  1. **Fechar o pescoço** na peça de suéter (`X-rosto.png`, `X-34.png`, `X-frente.png`) e eliminar a fenda interna na gola.
  2. **Eliminar o clipping em repouso (`Idle`) e movimento** entre barra do suéter e saia (`X-frente.png`, `X-34.png`, `X-praca.png`) e entre mãos e laterais da saia; suavizar a postura `Idle` (fechar a base excessivamente aberta das pernas).
  3. **Corrigir o clipe `Wave`** (`X-movimento.mp4`, `6,81 s – 9,35 s`), hoje congelado em pose A sem aceno.
  4. **Refazer os pesos de skinning** da saia (evitar rasgo/bicos rígidos no `Walk`/`Run` e achatamento/exposição no `Roll`), dos pés/botas (remover bicos pinçados e o rasgo traseiro do cano em `X-34.png`) e dos ombros/axilas no `Run`/`Roll` (`4,33 s`, `5,83 s`, `6,00 s`), corrigindo também a flutuação na retomada do `Roll` (`6,17 s`).
  5. **Refinar rosto e cabelo em close:** sorriso natural e olhar com brilho no lugar da expressão tensa, eliminar o pontilhado de recorte alfa dos cílios inferiores (`X-rosto.png`), evoluir o cabelo para mechas com volume/curvatura na mandíbula e corrigir a falha no topo da coroa.
- **P1 — Fidelidade ao gabarito e escala para 25 idiomas:**
  6. Implementar os elementos faltantes do figurino de referência: **suéter camelo/ocre quente** com punhos marcados, **saia pregueada xadrez tartan** acima do joelho e **bolsa tiracolo marrom conhaque com alça**.
  7. **Ampliar o catálogo modular** para acabar com os clones na praça (`X-praca.png`, `X-troca.png`): múltiplos corpos/gêneros, idades, tons de pele e cabelo, ao menos 5–6 penteados, roupas variadas e paletas regionais coerentes com cada cidade dos 25 idiomas.
- **P2 — Adequação aos tetos regionais da `W22`:**
  8. **Reduzir a memória de textura de `26,91 MB` para ≤ `6–8 MB`** (empacotamento em atlas, redução para `256 px` no modo Leve e/ou compressão GPU) para parar de estourar sozinha o teto de `24 MB` do modo Leve.
  9. **Reduzir draw calls de `8` para `2–3` por morador** (mesclagem de materiais/atlas) e adotar LOD geométrico no modo Leve para baixar o impacto de `+42.003` triângulos dos 6 moradores.

#### Letra Y
- **Pré-requisito bloqueador:** entregar um modelo GLB integrado ao contrato do jogo com todas as capturas estáticas, vídeo dos 6 clipes e medições no pacote cego.
- **Critérios que precisará comprovar ao entrar no comparativo:** fidelidade completa ao gabarito (incluindo saia xadrez, bolsa, mechas e rosto expressivo), zero clipping em repouso/animações, deformação limpa nos 6 clipes (com `Wave` funcional), enquadramento nos tetos da `#138` e da `W22` (incluindo VRAM ≤ `24 MB` no Leve e draw calls contidos para 6 moradores) e mecanismo real de variação/troca de peças viável para 25 idiomas.

#### Letra Z
- **Pré-requisito bloqueador:** mesmo que Y — gerar e integrar o GLB ao pacote cego para permitir avaliação visual e métrica.
- **Critérios que precisará comprovar ao entrar no comparativo:** fidelidade ao gabarito, acabamento de rosto/cabelo/dobras em close e distância, ausência de clipping/deformações nos 6 clipes, enquadramento nos orçamentos `#138` e `W22` e viabilidade de modularidade/variedade para o elenco de 25 idiomas.

---

## 8. Grau de confiança

| Dimensão avaliada | Confiança | Justificativa |
| --- | :---: | --- |
| **Diagnóstico visual e métrico individual de X** | **Alta** | Todas as vistas (`frente`, `¾`, `rosto`, `distância`, `praça`, `troca`), o vídeo quadro a quadro (`137` quadros) e as contagens determinísticas de `medidas.json` são consistentes e apontam defeitos inequívocos (ressalvado apenas o `Wave` congelado, que impede testar aceno, e a ausência de GPU física para FPS de aparelho). |
| **Ranking comparativo entre X, Y e Z** | **Baixa** | Duas de três candidatas (Y e Z) estão ausentes. Não houve comparação empírica entre processos concorrentes — apenas a avaliação isolada de uma candidata. |
| **Escolha definitiva do processo para os 25 idiomas** | **Baixa** | Sem dados visuais, de rigging, de modularidade e de VRAM de Y e Z, e sem medição de FPS em hardware real com GPU na cena-alvo W22, a recomendação atual é condicional (arquitetura modular de X promissora em tese, mas visualmente reprovada no estado atual e não confrontada com alternativas). |
