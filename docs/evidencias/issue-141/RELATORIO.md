# Relatório Final do Piloto Comparativo de Personagens 3D na Altstadt — Missão #141

**Data:** 2026-12-04 · **Branch de integração:** `mission/141` · **Consolidação e QA (`t7`):** issue `#296`

**Coordenação:** `#138` / PR `#148` (candidata A — Blender/MPFB2 modular) e `#122` / PR `#237` (mapa, câmera e orçamento regional W22)

---

## 1. Resumo executivo (para decisão do Caio)

- **Qual processo usar para o elenco dos 25 idiomas?** **Não congelar definitivamente um fornecedor único só com esta rodada.** Entre os caminhos avaliados, a evidência já sustenta recomendar uma **arquitetura híbrida ancorada no modelo modular (Candidata A — Blender/MPFB2 `#138` evoluída)** para o elenco recorrente e figurantes dos 25 idiomas, **complementada** por geração 3D externa apenas para **NPCs âncora de destaque ou peças/acessórios específicos** — **condicionada a dois portões objetivos antes da produção**:
  1. **Completar a comparação cega com Tripo P2 e Rodin Gen-2.5** (custo estimado total de apenas **US$ 1,85** para 1 amostra de cada provedor, hoje bloqueadas apenas por ausência de credenciais no ambiente), para medir na prática se entregam ganho real de acabamento facial, cabelo em mechas e figurino fiel dentro dos tetos da W22;
  2. **Corrigir os defeitos P0/P1/P2 da adaptação modular de A** (eliminar a decimação destrutiva que abriu o pescoço e reintroduziu o clipping suéter×saia, reduzir a VRAM de `26,91 MB` para `≤ 8 MB` por atlas/LOD e baixar os *draw calls* de `8` para `2–3` por morador).
- **O que aconteceu no piloto:** apenas a **Candidata A (Blender/MPFB2 `#138`, letra cega `X`)** chegou à Altstadt com GLB real. **Candidata B (Tripo P2, letra cega `Z`)** e **Candidata C (Rodin Gen-2.5, letra cega `Y`)** encerraram `t2` e `t3` sem GLB por falta de acesso autenticado e de verificação de saldo no ambiente. **Não houve substituição por Meshy 7.1** nesta missão (teto mantido em **0 créditos novos**).
- **Custo real acumulado (t1–t7):** **US$ 0,00** em créditos externos (18 imagens de referência produzidas no acesso Gemini Image nativo incluído no ambiente; 0 créditos debitados em Tripo, Rodin e Meshy).
- **Descoberta crítica de QA na consolidação (`t7`):** o congelamento em pose A do clipe `Wave` que penalizou `X` na avaliação cega (`t6`) **não era defeito do GLB nem da `#138`**, mas sim um **bug no roteiro de captura `scripts/world/cego_199.mjs`** provocado pelo alias `actions.wave === actions.cheer` em `src/views/world3d/build.ts` — já corrigido com teste automatizado e prova visual do aceno real ([`../issue-296/x-wave-corrigido.jpg`](../issue-296/x-wave-corrigido.jpg)).

---

## 2. Revelação formal da chave cega (`CHAVE-NAO-ABRIR.json`)

A chave em [`cego/CHAVE-NAO-ABRIR.json`](cego/CHAVE-NAO-ABRIR.json) foi sorteada na `t5` (Fisher–Yates com `crypto.randomInt`, `2026-12-04T23:23:19.588Z`), preservada fechada durante toda a avaliação cega (`t6`, [`avaliacao-cega.md`](avaliacao-cega.md)) e **revelada exclusivamente aqui na `t7`**. Observe que o sorteio **inverteu `Y` e `Z`** em relação aos rótulos de integração (`?piloto=`) da `t4`:

| Letra cega (`t5`/`t6`) | Rótulo de integração (`?piloto=`, `t4`) | Candidata | Fornecedor e modelo reais | Substituição por Meshy 7.1? | Estado no piloto | SHA-256 do GLB avaliado |
| :---: | :---: | :---: | --- | :---: | --- | --- |
| **X** | `?piloto=X` | **A** | **Blender 4.2.9 LTS / MPFB2 + MakeHuman CC0 + Quaternius** (`#138` / PR `#148`, rev. `fdbcedc`) | Não | **Integrada, capturada e avaliada** | `3fc531e14b7723afab5a03aa3b59f76019244062c1b9fba225466c2e564fa1f4` |
| **Y** | `?piloto=Z` | **C** | **Hyper3D · Rodin Gen-2.5** (`Gen-2.5-Medium`, multivista planejada) | Não *(teto 0 créditos)* | **Bloqueada sem GLB** *(sem acesso autenticado na `t3`)* | — |
| **Z** | `?piloto=Y` | **B** | **Tripo · P2** (`P2-20260801`, multivista planejada) | Não *(teto 0 créditos)* | **Bloqueada sem GLB** *(sem acesso autenticado na `t2`)* | — |

> **Nota sobre Meshy 7.1:** o pedido original permitia substituir uma rota indisponível por Meshy 7.1 com identificação explícita, porém a diretriz operacional da missão fixou o teto de **zero créditos novos Meshy** em `t2`–`t7` (ver [`tripo/README.md`](tripo/README.md) e [`rodin/README.md`](rodin/README.md)). Nenhuma amostra Meshy foi submetida nem avaliada nesta rodada. *(Contextualização de engenharia: fora da missão `#141`, a branch `origin/main` evoluiu o gerador `scripts/world/meshy_npc.mjs` para `meshy-7.1` com máscaras de regiões/shader da `#156`/`#226` sobre bases pagas no plano Pro privado do Caio.)*

---

## 3. Quadro comparativo consolidado (A · B · C)

### 3.1 Ficha técnica, avaliação cega, adaptação, licenças, IDs e custos reais

| Dimensão | **Candidata A (Cega `X` · `?piloto=X`)** | **Candidata B (Cega `Z` · `?piloto=Y`)** | **Candidata C (Cega `Y` · `?piloto=Z`)** |
| --- | --- | --- | --- |
| **Fornecedor e modelo reais** | **Blender 4.2.9 LTS + MPFB2** (`#138` / PR `#148`, rev. `fdbcedc08e864897deab59231f5c80e590997171`) + `gltfpack 0.24.0`; corpo MakeHuman CC0 + peças MRT (toigo) / Joel Palmius + clipes Quaternius | **Tripo · `P2-20260801`** (`multiview_to_model`, API v3, `texture=true`, `pbr=true`, `texture_quality=standard`, `quad=false`, `face_limit=25000`) | **Hyper3D · `Rodin Gen-2.5-Medium`** (`/api/v2/rodin`, `material=PBR`, `texture_mode=medium`, `Raw`, `quality=extra-low`, alvo `20.000` faces, textura padrão 2K) |
| **Substituição por Meshy 7.1** | Não se aplica | Não realizada *(teto 0 créditos)* | Não realizada *(teto 0 créditos)* |
| **Notas cegas (`t6`, escala 1–5)** | Rosto **2** · Cabelo **2** · Figurino **2** · Dobras **2** · Clipping **1** · Deformação **2**\*\* · Distância **3** → **Média `2,0 / 5`** *(reprovada no estado atual)* | **N/A** *(sem modelo)* | **N/A** *(sem modelo)* |
| **GLB (bytes) / teto `#138` (3 MB)** | **`836.516` bytes** (`27,9%` ✓); `541.786` bytes em 20 WebP (`≤ 512 px`) | Indisponível | Indisponível |
| **Triângulos / teto `#138` (25k)** | **`18.907`** em 16 malhas únicas / **`19.079`** em 17 nós\* (`75,6%–76,3%` ✓); **`7.001`** máx. equipada (`8` primitivas); `42.003` p/ 6 moradores *(nota: `#138` plena sem decimate tem `42k–55k`)* | Indisponível *(alvo planejado: `≤ 25.000`)* | Indisponível *(alvo planejado: `20.000`)* |
| **VRAM estimada (RGBA8 + mipmaps)** | `18,52 MB` (1 equipada, 14 imgs) · **`26,91 MB`** (todas as peças / 6 moradores, 20 imgs) — **estoura sozinha o teto Leve W22 (`24 MB`)** | Indisponível | Indisponível |
| **Desempenho medido (hardware abaixo)** | W21 (40 q): Leve `0,58 FPS` vs `0,51` controle; Alto `0,31` vs `0,35` *(dentro do ruído de SwiftShader)*. W22 (quadro estático): Alto cabe nos 4 tetos (`113.587` tris, `134` draws, `46,82 MB`); Leve estoura tris (`94.983/60k`), draws (`118/80`) e VRAM (`46,46/24 MB`) | Indisponível | Indisponível |
| **Esforço de adaptação** | Build inicial das fontes `#138`: `~4 min` (download público); adaptação determinística (`pilot_people.mjs`): **`12,2 s`** (repetiu SHA-256). Trabalho manual: seleção de peças/paletas, 2 presets de rosto, máscara por conjunto, corte alfa e redução agressiva (que degradou pescoço/clipping e omitiu bolsa/xadrez) | Pipeline de transferência de pesos pronto em `pilot_people.py` (testado apenas com GLBs sintéticos). Esforço real de alinhamento, limpeza de pose A, pesos e eventual recorte de peças **não medido** | Mesmo pipeline pronto em `pilot_people.py` (testado apenas com GLBs sintéticos). Esforço real de alinhamento, limpeza de pose A, pesos e recorte **não medido** |
| **Troca de cabelo e roupa** | **Sim, no mesmo esqueleto de 53 ossos** (`mesmoEsqueleto: true`, `pecasMudaramNosSeis: true`, confirmado em `t4`/`t5`/`t7`). Porém catálogo empacotado (`2` cabelos × `2` roupas × `3` cores × `1` corpo) gerou **3 clones idênticos** na praça | Não demonstrada *(saída multivista tende a ser malha fundida; troca real exige segmentação/modelagem manual ou variação apenas por máscara/tint)* | Não demonstrada *(mesma limitação provável de malha fundida sem peças trocáveis nativas)* |
| **Licença e créditos** | **`CC0-1.0`** verificada em todos os ativos (`manifest.json` + `public/world/CREDITS.md` + SHA-256); ferramenta MPFB2 (`GPL-3.0`) só em tempo de build, não distribuída | **Sem ativo para verificar.** Termos da API ([§§ 3.2 e 5.2](https://developers.tripo3d.ai/en/terms)) preveem distribuição para usuários pagos conforme plano/conta — exige conferência na tarefa real | **Sem ativo para verificar.** Termos gerais ([§ 5(b)](https://hyper3d.ai/legal/terms?lang=en)) sujeitos a contrato/terceiros — exige conferência antes de redistribuir no repositório |
| **IDs de tarefa / chaves de rastreio** | Git rev. `fdbcedc08e864897deab59231f5c80e590997171` (PR `#148`) · sem tarefa remota | `taskId: null` · chave `Tripo / P2-20260801 / 7144978e7f7f8d1555330e0dd1f77fbb8e77d496af98c3a4772ee6f916527b8b` | `id_tarefa: null` · chave `hyper3d/rodin-gen-2.5/sha256:60e692184f65d09a0a721d0337f5226a099d77f20b14624dc403a37891f1e7e4` |
| **Tentativas e custo real na missão** | 2 gerações idênticas locais · **US$ 0,00** | 0 uploads, 0 submissões · **0 créditos / US$ 0,00** *(tarifa pública estimada: 110 créditos = **US$ 1,10**)* | 0 reservas, 0 submissões · **0 créditos / US$ 0,00** *(tarifa pública estimada: 0,5 crédito = **US$ 0,75** a US$ 1,50/crédito direto)* |

\* **Auditoria da diferença `18.907` vs `19.079` triângulos (`172` de diferença):** na `t5` a diferença ficou aberta sem explicação. A inspeção binária do GLB na `t7` comprovou a causa exata: `gltfpack` deduplicou `meshes[8]` (`172` triângulos, compartilhada entre os presets `base` e `rosto-fino`), referenciada por 2 nós (`nodes[8]` e `nodes[9]`). Assim, `gltf.meshes` soma `18.907` triângulos em `16` malhas únicas, enquanto a soma por nós de cena dá `19.079` em `17` nós. Como cada morador equipado exibe apenas 1 preset de rosto, em cena um morador consome exatamente `7.000` ou `7.001` triângulos (`8` primitivas).

\*\* **Retificação de auditoria sobre `Wave` (Deformação `2/5` na `t6`):** na avaliação cega, `X-movimento.mp4` (`6,81 s – 9,35 s`) exibiu a personagem congelada em pose A. A auditoria `t7` comprovou que o GLB possui aceno real no braço direito (`upperarm_r` varia `1,4459`, `lowerarm_r` varia `0,2833`) e que o congelamento foi um **bug no `setPose` de `scripts/world/cego_199.mjs`** (corrigido nesta entrega; prova visual na §5.3). Mesmo com `Wave` funcional (aceno legível com pinçamento leve no ombro erguido), os demais defeitos reais de deformação (saia rígida/rasgando em `Walk`/`Run`/`Roll`, colapso de ombros e flutuação no `Roll`, pontas das botas pinçadas) permanecem.

---

### 3.2 Desempenho medido e identificação explícita do hardware

**Hardware e renderizador de todas as medições (`t4` e `t5`):**
- **CPU / RAM / SO:** `Intel Xeon Processor (Icelake)`, `4` núcleos, `15,6 GB` RAM, kernel Linux `6.8.0-151-generic`.
- **GPU:** **nenhuma (renderização 100% por software)**.
- **Navegador / WebGL:** Chromium `159.0.8154.6` headless (Playwright), WebGL 2.0 via `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`.
- **Carga externa durante `t5`:** média de `12,3 / 13,1 / 15,2` em 4 núcleos.
- **Aviso metodológico obrigatório:** com renderização por software em CPU sobrecarregada, **FPS e tempo de carga servem apenas para comparar candidatas contra o controle na mesma máquina — não representam desempenho em celular ou desktop real com GPU**. Triângulos, *draw calls*, bytes e VRAM estimada são determinísticos e independem do hardware.

#### Medição A — Altstadt da branch `mission/141` (W21, percurso de 40 quadros, canvas `720×405` DPR 1, `t5`)

| Modo e caso | Triângulos (pico) | Draw calls (pico) | VRAM estimada (cena) | Carga | FPS médio (SwiftShader) | FPS p1% | Quadro mediano / p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Leve · Controle** *(sem piloto)* | `77.225` *(excede `60k`)* | `243` *(excede `80`)* | `59,49 MB` *(excede `24 MB`)* | `13.197 ms` | `0,51` | `0,07` | `1.018,3 / 5.673,9 ms` |
| **Leve · A (`X`, 6 moradores)** | `119.228` *(excede `60k`)* | `291` *(excede `80`)* | `86,40 MB` *(excede `24 MB`)* | `11.414 ms` | `0,58` | `0,09` | `919,3 / 6.013,7 ms` |
| **Acréscimo `A − controle` (Leve)** | **`+42.003`** (`70,0%` do teto) | **`+48`** (`60,0%` do teto) | **`+26,91 MB`** (**`112,1%` — estoura só!**) | `-1.783 ms` | `+0,07` | `+0,02` | — |
| **Alto · Controle** *(sem piloto)* | `162.423` *(excede `150k`)* | `546` *(excede `140`)* | `59,49 MB` *(excede `48 MB`)* | `12.241 ms` | `0,35` | `0,08` | `2.805,0 / 7.376,5 ms` |
| **Alto · A (`X`, 6 moradores)** | `246.429` *(excede `150k`)* | `642` *(excede `140`)* | `86,40 MB` *(excede `48 MB`)* | `14.146 ms` | `0,31` | `0,10` | `3.261,6 / 7.602,2 ms` |
| **Acréscimo `A − controle` (Alto)** | **`+84.006`** (`56,0%` do teto) | **`+96`** (`68,6%` do teto) | **`+26,91 MB`** (`56,1%` do teto) | `+1.905 ms` | `-0,04` | `+0,02` | — |

#### Medição B — Fábrica visual regional W22 (`origin/mission/122` rev. `9a7536a`, praça estática com 6 moradores + sombra de contato instanciada, canvas `540×304` DPR 1, `t4`)

| Modo W22 | Bytes de ativos (região + piloto) | Triângulos (pico c/ sombra) | Draw calls (pico c/ sombra) | VRAM estimada (c/ mipmaps) | Situação W22 |
| --- | ---: | ---: | ---: | ---: | --- |
| **Site Leve · Controle W22** | `1.414.210 / 3.000.000` ✓ | `52.968 / 60.000` ✓ | `69 / 80` ✓ | `19,54 / 24,00 MB` ✓ | Dentro |
| **Site Leve · W22 + 6× A (`X`)** | `2.261.581 / 3.000.000` ✓ | **`94.983 / 60.000` excede** (`+42.015`) | **`118 / 80` excede** (`+49`) | **`46,46 / 24,00 MB` excede** (`+26,92 MB`) | **Reprovado no Leve** |
| **Site Alto · Controle W22** | `1.718.820 / 5.000.000` ✓ | `71.572 / 150.000` ✓ | `85 / 140` ✓ | `19,90 / 48,00 MB` ✓ | Dentro |
| **Site Alto · W22 + 6× A (`X`)** | `2.566.191 / 5.000.000` ✓ | `113.587 / 150.000` ✓ (`+42.015`) | `134 / 140` ✓ (`+49`) | `46,82 / 48,00 MB` ✓ (`+26,92 MB`, folga `1,18 MB`) | **Cabe no Alto** *(no limite de draws e VRAM)* |

---

## 4. Custos reais acumulados e projeção para os 25 idiomas

### 4.1 Custo real acumulado da missão `#141` (conferido contra os READMEs das rotas)

| Etapa / rota | Provedor / ferramenta | Tentativas / volume | ID remoto / registro | Custo real efetivo | Tarifa pública de referência (se executada) |
| --- | --- | --- | --- | ---: | --- |
| `t1` (`#142` · [`refs/README.md`](refs/README.md)) | Gemini Image nativo (Antigravity) | **18 gerações** (3 mestra, 1 trás, 6 esq., 6 dir., 1 rosto, 1 ¾ → 7 PNGs finais) | Sem ID/seed exposto; 7 SHA-256 registrados | **US$ 0,00** *(incluído no acesso nativo)* | — |
| `t2` (`#154` · [`tripo/README.md`](tripo/README.md)) | Tripo · `P2-20260801` | 0 uploads, 0 submissões | `taskId: null` | **US$ 0,00** (`0` créditos) | **US$ 1,10** (`110` créditos / amostra multivista) |
| `t3` (`#155` · [`rodin/README.md`](rodin/README.md)) | Hyper3D · `Rodin Gen-2.5-Medium` | 0 reservas, 0 submissões | `id_tarefa: null` | **US$ 0,00** (`0` créditos) | **US$ 0,75** (`0,5` crédito a US$ 1,50/crédito direto) |
| `t4` (`#167` · [`integracao.md`](integracao.md)) | Blender 4.2.9 + MPFB2 + `gltfpack 0.24.0` (`#138`) | 2 builds locais idênticos (`~4 min` + `12,2 s`) | Rev. `fdbcedc08e...` / PR `#148` | **US$ 0,00** | US$ 0,00 (software livre e ativos CC0) |
| Substituição Meshy 7.1 | Não acionada | 0 chamadas | — | **US$ 0,00** (`0` créditos) | *Ref. `meshy_npc.mjs`: 30 modelo + 1 check + 5 rig + 18 (6 clipes) = 54 créditos/NPC* |
| `t5`–`t7` (`#199`, `#283`, `#296`) | Playwright / Chromium / ffmpeg / QA | Capturas, avaliação cega e auditoria | — | **US$ 0,00** | US$ 0,00 |
| **Total acumulado da missão `#141`** | — | **18 imagens + 1 GLB modular CC0** | — | **US$ 0,00** | **US$ 1,85** para destravar 1 amostra Tripo P2 + 1 Rodin Gen-2.5 |

> **Retificação de auditoria (`t7`):** na `t4`, `integracao.md` e `t4.md` citavam incorretamente `US$ 0,23` para Rodin Gen-2.5, divergindo da fonte primária [`rodin/README.md`](rodin/README.md) (`0,5 crédito = US$ 0,75`). Ambos os arquivos foram corrigidos na `t7` para bater com o README da rota.

### 4.2 Estimativa de custo e tempo para o elenco dos 25 idiomas

**Premissas de escala transparentes:**
- Alvo mínimo da praça por idioma: **6 moradores visíveis × 25 idiomas = 150 moradores** no mundo completo (mais NPCs âncora de missão).
- Como nenhum processo de IA 3D acerta 100% na primeira chamada (braços, mãos, alça ou costura), a estimativa apresenta a faixa de **1,0× (cenário ideal sem retrabalho)** a **1,5×–2,0× tentativas** por modelo gerado.
- O custo de referências em 4 vistas via Gemini Image nativo permanece **US$ 0,00 avulso** no ambiente atual (ou ~US$ 0,15–0,40/personagem em API paga de imagem, se fora da cota incluída), levando ~20–40 min de curadoria por ficha.

| Processo | Estratégia de escala para 25 idiomas | Custo estimado de API (USD) | Esforço e tempo estimados | Vantagens e gargalos na escala de 25 idiomas |
| --- | --- | ---: | --- | --- |
| **A · Blender/MPFB2 modular (`#138` otimizada)** | **2 corpos-base LOD** (masc./fem., `~8k–10k` tris) + **~10–12 grupos culturais** de roupas/cabelos + **atlas compartilhado** (`≤ 8 MB` VRAM) cobrindo os 25 idiomas com sorteio por semente | **US$ 0,00** | **Engenharia inicial (1×):** 3–5 dias (corrigir máscara/pescoço, LOD sem destruir `tuck_under`, atlas de texturas, baixar draw calls para `2–3`). **Conteúdo por grupo cultural (×10–12):** 3–6 h cada (`35–70 h` totais). **Build automatizado:** ~20–40 min | **Melhor custo marginal e menor peso de rede/região** (`< 1 MB` compartilhado por grupo cultural, troca real de cabelo/roupa no cliente, licença `CC0`/`CC-BY` limpa). Gargalo: qualidade artística de cabelo/peças CC0 é limitada e exige curadoria de peças `CC-BY` ou modelagem/geração de acessórios |
| **B · Tripo P2 (`P2-20260801`)** | **Cenário B1 (150 NPCs únicos):** 1 modelo por morador (`6 × 25`)<br>**Cenário B2 (25 bases + variação por shader `#156`):** 1–2 bases por idioma (`25–50` modelos) | **B1:** US$ 165 *(1×)* a **US$ 248–330** *(1,5–2×)*<br>**B2:** US$ 27,50–55 *(1×)* a **US$ 41–110** *(1,5–2×)* | **B1:** `75–150 h` (referências + alinhamento/pesos/QA de 150 malhas)<br>**B2:** `20–50 h` (referências + transferência de rig + máscaras de região + QA) | **Risco não medido no piloto:** sem amostra real, qualidade de rosto/dobras, VRAM e licença de redistribuição continuam abertos. **B1** explode o peso de rede e manutenção; **B2** não troca cabelo/roupa 3D sem recorte manual |
| **C · Hyper3D Rodin Gen-2.5 (`Medium`)** | **Cenário C1 (150 NPCs únicos):** 1 modelo por morador (`6 × 25`)<br>**Cenário C2 (25 bases + variação por shader `#156`):** 1–2 bases por idioma (`25–50` modelos) | **C1:** US$ 112,50 *(1×)* a **US$ 169–225** *(1,5–2×)*<br>**C2:** US$ 18,75–37,50 *(1×)* a **US$ 28–75** *(1,5–2×)* | **C1:** `75–150 h`<br>**C2:** `20–50 h` | ~32% mais barato por chamada que Tripo P2 na tarifa pública direta (`US$ 0,75` vs `US$ 1,10`), mas carrega os **mesmos riscos não medidos** (rigging local, malha fundida sem troca real de peças, licença de redistribuição e orçamento VRAM da W22) |
| **Híbrido (A modular + IA 3D pontual)** *(recomendado)* | **Elenco geral (25 idiomas):** arquitetura modular **A** (corpos LOD + atlas + troca de cabelo/roupa/cor no cliente)<br>**Destaques (25–50 NPCs âncora ou peças/acessórios-chave):** gerados no melhor provedor entre **Rodin Gen-2.5 / Tripo P2** (ou **Meshy 7.1** já ativo na `main` para uso privado no site) | **US$ 1,85** *(completar piloto)* + **US$ 19–55** *(para 25–50 âncoras/acessórios, se usar Rodin/Tripo; ou **US$ 0** adicional se peças CC-BY)* | **Base modular (1×):** 3–5 dias + `~30–50 h` de peças culturais + `~15–25 h` para âncoras/acessórios de destaque | Combina o **único modelo comprovadamente escalável em rede e troca de peças (A)** com **salto visual nos personagens de missão e acessórios marcantes** sem multiplicar 150 GLBs pesados |

---

## 5. Evidências visuais e vídeos

### 5.1 Referências canônicas produzidas na `t1` (`refs/` e `issue-142/`)

| Frente canônica (`refs/frente.png`) | Vista ¾ canônica (`refs/tres-quartos.png`) |
| :---: | :---: |
| ![Referência frontal canônica](refs/frente.png) | ![Referência três-quartos canônica](refs/tres-quartos.png) |

![Prancha das quatro vistas ortográficas de referência](../issue-142/prancha-4-vistas.jpg)

### 5.2 Capturas cegas da Candidata A — Blender/MPFB2 (`X`) na Altstadt (`t5`)

*(B — Tripo P2 / `Z` e C — Rodin Gen-2.5 / `Y` ficaram sem modelo; ver prancha comparativa completa abaixo.)*

![Prancha comparativa às cegas (X preenchida; Y e Z sem modelo)](cego/comparacao.png)

| Frente (`cego/X-frente.png`) | Três-quartos (`cego/X-34.png`) | Close de rosto e gola (`cego/X-rosto.png`) |
| :---: | :---: | :---: |
| ![Candidata A/X — frente](cego/X-frente.png) | ![Candidata A/X — três-quartos](cego/X-34.png) | ![Candidata A/X — rosto](cego/X-rosto.png) |

### 5.3 Praça com seis moradores, troca de peças e cena regional W22

![Praça da Altstadt com seis moradores A/X (semente altstadt-141)](cego/X-praca.png)

![Troca de cabelo e roupa nos seis moradores preservando os 53 ossos](cego/X-troca.png)

| Praça W22 — Site Alto (`w22-x-alto.jpg`, cabe nos 4 tetos) | Praça W22 — Site Leve (`w22-x-leve.jpg`, excede tris/draws/VRAM) |
| :---: | :---: |
| ![Praça W22 Alto com seis moradores A/X](../issue-167/w22-x-alto.jpg) | ![Praça W22 Leve com seis moradores A/X](../issue-167/w22-x-leve.jpg) |

### 5.4 Vídeos de movimento e prova visual corrigida do clipe `Wave` (`t7`)

- **Vídeo cego original (`t5`, 6 clipes — `Idle`, `Walk`, `Run`, `Roll`, `Wave`, `Interact`, `11,39 s`, 12 qps, `480×360`):** [`cego/X-movimento.mp4`](cego/X-movimento.mp4) *(registra o congelamento do `Wave` causado pelo bug de `cego_199.mjs`)*
  ![Tira dos seis clipes do vídeo cego original](cego/X-movimento-quadros.jpg)
- **Prova visual corrigida do clipe `Wave` (`t7`, 30 quadros, 12 qps, `480×360`, usando `cego_pose.mjs` corrigido):** [`../issue-296/x-wave-corrigido.mp4`](../issue-296/x-wave-corrigido.mp4) *(comprova que o GLB de A/X ergue o braço direito e acena de verdade)*
  ![Tira de seis quadros do clipe Wave corrigido](../issue-296/x-wave-corrigido.jpg)

---

## 6. Recomendação clara: fatos medidos vs julgamento

### 6.1 Fatos medidos (objetivos e auditáveis)

1. **Amostra única executada:** apenas **A (Blender/MPFB2 `#138`)** entregou GLB funcional (`836.516` bytes, SHA-256 `3fc531e1...`, licença `CC0-1.0`). **B (Tripo P2)** e **C (Rodin Gen-2.5)** não geraram GLB por falta de credenciais/saldo no container, com gasto real `US$ 0,00`.
2. **Modularidade comprovada em A:** um único GLB de `0,84 MB` instanciou os 6 moradores pela semente `altstadt-141` e trocou cabelo e roupa nos seis preservando exatamente os mesmos `53` ossos (`mesmoEsqueleto: true`, `pecasMudaramNosSeis: true`, confirmado no Vite e no build de produção).
3. **Qualidade visual de A na avaliação cega (`2,0 / 5`):** reprovada para produção no estado empacotado pela `t4` por (i) pescoço ausente com o suéter, (ii) clipping severo suéter×saia já em repouso (`Idle`), (iii) ausência da bolsa e do xadrez tartan do gabarito, (iv) saia com skinning rígido no `Walk`/`Run`/`Roll` e bicos nas botas, (v) 3 clones idênticos na praça por catálogo reduzido (`2×2×3`).
4. **Causa raiz de parte dos defeitos de A (auditoria `t7`):** o congelamento de `Wave` no vídeo cego era bug do roteiro `cego_199.mjs` (não do GLB — corrigido na `t7`); já o clipping suéter×saia e o vão no pescoço foram amplificados/introduzidos pela **decimação extrema de `pilot_people.py`** (que reduziu a `#138` de `54,9k` para `7,0k` triângulos — cortando ~90% dos polígonos da saia e destruindo o `tuck_under` de `2 mm` da `#138`) e pela omissão do `plaidMap` e `MeshPhysicalMaterial` de `parts.ts`.
5. **Orçamentos `#138` e `W22`:** A cabe com folga por personagem (`0,84 / 3,0 MB`; `18.907–19.079 / 25.000` tris no GLB; `7.001` equipada). Porém, com 6 moradores na cena regional W22, **estoura o modo Leve em três métricas** (`94.983 / 60.000` tris, `118 / 80` draws e `46,46 / 24,00 MB` VRAM — só as 20 texturas de A somam `26,91 MB`, estourando sozinhas o teto Leve inteiro) e **fica no limite do modo Alto** (`134 / 140` draws e `46,82 / 48,00 MB` VRAM).
6. **Segurança do app e do Artifact:** a Campanha sem `?piloto=` não sofreu regressão (verificado no Playwright), o kit do Artifact manteve exatos `32` arquivos / `4.179.098` bytes (`dist/artifact.html` = `7.531 KB`, abaixo de `16 MB`), e o piloto fica desligado quando `window.__IDIOMAS_KIT` está presente.

### 6.2 Julgamento e recomendação de processo

- **Recomendação:** adotar como hipótese principal um **processo híbrido centrado na arquitetura modular (Candidata A — Blender/MPFB2 `#138` evoluída)** para o elenco recorrente dos 25 idiomas, combinada com **ativos gerados por IA 3D pontualmente** apenas para **NPCs âncora ou peças/acessórios marcantes** — **mas NÃO aprovar o congelamento definitivo antes de fechar as duas lacunas abaixo**.
- **Por quê:**
  1. **Escala e orçamento de rede:** nos 25 idiomas (`150+` moradores), gerar 1 GLB independente por NPC em Tripo/Rodin multiplica downloads, trabalho de rigging/QA e custo de manutenção. O padrão demonstrado por A (um corpo-base + peças trocáveis no mesmo esqueleto de 53 ossos + sorteio por semente) é o único que escala para 25 idiomas mantendo `< 1 MB` por conjunto cultural e licença CC0/CC-BY auditável.
  2. **Qualidade visual e variedade:** os dados mostram claramente que o catálogo CC0 puro do MakeHuman sozinho não entrega cabelo em mechas estilizado, bolsa e figurinos culturais ricos sem retrabalho de arte (ou peças CC-BY / acessórios gerados por IA). E, inversamente, a experiência já em andamento na `origin/main` com Meshy 7.1 + máscaras de região (`#156`/`#226`) mostra que bases geradas por IA conseguem ótimo visual, mas com licença privada (só site, fora do repositório/Artifact) e sem troca real de geometria de cabelo/roupa.
  3. **Gargalo técnico real é VRAM e *draw calls*, não bytes em disco:** qualquer processo escolhido (A, B, C ou híbrido) falhará no modo Leve da W22 enquanto um elenco de 6 moradores carregar `20` texturas `512 px` separadas (`26,91 MB` VRAM) e `8` *draw calls* por NPC. A solução arquitetural obrigatória — válida para todos os processos — é **atlas de texturas (ou `256 px` / KTX2-Basis no Leve)** visando **`≤ 6–8 MB` VRAM totais** e **`2–3` *draw calls* por morador**, com **LOD geométrico (`~3.000–4.000` tris/morador no Leve)**.

### 6.3 O que falta provar antes de congelar a decisão

1. **Comparação real com Tripo P2 e Rodin Gen-2.5:** rodar **1 amostra de cada** (custo total estimado **US$ 1,85**) a partir das 4 vistas já prontas em `refs/`, adaptar via `scripts/world/pilot_people.mjs`, rodar `scripts/world/cego_199.mjs` (já com o bug de `Wave` corrigido!) e avaliar às cegas `Y` e `Z` ao lado de uma `X` corrigida.
2. **Viabilidade de otimização da base modular A sem destruir o visual:** comprovar que é possível baixar a `#138` de `42k–55k` triângulos para `~7k–10k` (Alto) e `~3k–4k` (Leve) **usando corpo proxy/LOD limpo (ex.: `female_generic`/`male_generic` ou retopologia controlada preservando borda do pescoço e `tuck_under`)**, empacotando texturas em atlas/KTX2 (`≤ 8 MB` VRAM, `≤ 3` *draw calls*/NPC) e trazendo o `plaidMap`/acessórios.
3. **Desempenho real em aparelho com GPU física (I-171):** medir FPS em Android médio físico (`meta ≥ 30 fps` no Leve) e desktop real (`alvo ≥ 45 fps` no Alto) na cena conectada W22 (`origin/main`), pois todas as medidas desta missão vieram de SwiftShader em CPU sem GPU.

---

## 7. Proposta de adendo à D-85 (para aprovação do Caio — NÃO registrado em `DECISIONS.md`)

> *Conforme a regra desta missão, o texto abaixo é uma **proposta** para avaliação e aprovação do Caio antes de entrar em `DECISIONS.md`.*

```markdown
**Adendo 5 (proposta — piloto #141, sujeito à aprovação do Caio).** O elenco dos 25 idiomas no site segue arquitetura híbrida subordinada aos tetos da W22 (D-94): (1) moradores recorrentes e figurantes usam biblioteca modular com esqueleto único `game_engine` (53 ossos, 6 clipes `Idle`, `Walk`, `Run`, `Roll`, `Wave`, `Interact`), corpos-base com LOD por qualidade e troca determinística por semente de cabelo, roupa e paleta, com licença CC0 ou CC BY 4.0 registrada com autor, origem e SHA-256; (2) cada conjunto de 6 moradores na cena precisa respeitar o orçamento regional da W22 (no modo Leve, meta ≤ 8 MB de VRAM em texturas compartilhadas/atlas ou KTX2 e ≤ 3 draw calls por morador), evitando decimação cega sobre malhas já ajustadas; (3) geradores 3D externos (Rodin Gen-2.5, Tripo P2 ou Meshy 7.1 em uso privado no site) ficam restritos a NPCs âncora de missão ou peças/acessórios específicos após validação em amostra cega com o roteiro `cego_199.mjs`, registro de custo/ID/licença e aprovação visual. O Artifact mantém apenas o kit CC0 embutido (sem novos binários de personagens, dentro do teto de 16 MB).
**Gatilho para rever.** Amostra real de Tripo P2 ou Rodin Gen-2.5 demonstrar custo total e qualidade superiores mesmo para figurantes sem estourar VRAM/draw calls da W22, ou o Android médio físico ficar abaixo de 30 fps no modo Leve com 6 moradores.
```

---

## 8. Revisão do diff da missão e registro de QA (`t7`)

### 8.1 Conferência obrigatória do diff (`716f397..HEAD`)

| Verificação | Resultado | Evidência |
| --- | :---: | --- |
| Caminho da Campanha sem `?piloto=` inalterado | **Passou ✓** | Diff em `World3D.tsx`/`build.ts`/`engine.ts` só ativa `pilotResidents` com `?piloto=X\|Y\|Z` no alemão fora do Artifact. `shot_167.mjs` (build + Vite) confirmou `controle` = `2.988.906` bytes, zero pedidos a `/piloto-141/` e `data-candidata`/`data-glb` ausentes |
| Nenhum GLB sem licença, crédito e SHA-256 | **Passou ✓** | Auditados todos os 17 `.glb` no repositório: 16 em `public/world/kit/` (conferidos contra `kit.json` e `CREDITS.md`) + 1 em `docs/evidencias/issue-167/pacote/hd/piloto-141/x/3fc531e1...glb` (CC0-1.0, `manifest.json` e `CREDITS.md` batendo byte a byte e SHA-256). `pilotEntry()` reforçado na `t7` para recusar manifestos sem `author`/`origin`/`license` |
| Kit do Artifact não cresceu | **Passou ✓** | `git diff 716f397..HEAD -- src/lib/world/kit.json public/world/kit public/world/tex public/world/env scripts/artifact.mjs` = vazio (32 arquivos, `4.179.098` bytes brutos / `5.572.176` base64). `dist/artifact.html` = `7.531 KB` (`+6 KB` só de código TS do piloto; teto `16 MB`). Teste unitário adicionado para `__IDIOMAS_KIT` |
| Testes de GLB carregado, 6 clipes, troca e semente | **Passou ✓** | `shot_167.mjs` executado na `t7` contra `server/static.mjs` (build) e Vite dev: `X` carregou com HTTP 200 e SHA-256 conferido, 6 clipes avançaram, troca manteve 53 ossos e recarga repetiu as 6 aparências; `Y` e `Z` retornaram `indisponível` (404 no manifesto) |
| `npm run check && npm run build` verde | **Passou ✓** | TypeScript, oxlint (`0 warnings, 0 errors`), Vitest completo (incluindo novos testes `pilot.test.ts` e `cego_pose.test.mjs`) e build (`dist/index.html` + `dist/artifact.html`) verdes |

### 8.2 Achados de QA da `t7` (corrigidos e não corrigidos)

| # | Gravidade | Achado | Estado na `t7` |
| :---: | :---: | --- | --- |
| 1 | **Crítica** | Bug de aliasing `actions.wave === actions.cheer` em `scripts/world/cego_199.mjs` (`setPose`) congelava `Wave` em pose A no vídeo cego `X-movimento.mp4` | **Corrigido** (`scripts/world/cego_pose.mjs` + 3 testes em `cego_pose.test.mjs` + prova visual [`../issue-296/x-wave-corrigido.jpg`](../issue-296/x-wave-corrigido.jpg)) |
| 2 | **Alta** | `pilotEntry()` em `src/lib/world/pilot.ts` não validava `license`, `author` nem `origin` no manifesto — permitiria carregar um GLB sem licença confirmada; além disso, `?semente=` vazia não caía no padrão e o guard `__IDIOMAS_KIT` não tinha teste | **Corrigido** em `src/lib/world/pilot.ts` + 4 novos casos em `src/lib/world/pilot.test.ts` (incluindo verificação cruzada com `public/world/CREDITS.md`) |
| 3 | **Alta** | Custo estimado da Rodin Gen-2.5 em `integracao.md` e `t4.md` estava `US$ 0,23`, contradizendo `US$ 0,75` (`0,5 crédito`) em `rodin/README.md` e `registro.json` | **Corrigido** em `integracao.md` e `t4.md` |
| 4 | **Média** | Queda automática de qualidade (`alta → leve` após ~180 quadros lentos em `engine.ts`) não atualizava o botão `Leve` em `World3D.tsx` (achado anotado sem correção na `t5`) | **Corrigido** (`onQuality` em `engine.ts` → `World3D.tsx`, e ajuste compatível em `cego_199.mjs`) |
| 5 | **Baixa** | Diferença de `172` triângulos (`18.907` vs `19.079`) aberta sem explicação na `t5` | **Esclarecido** (deduplicação de `meshes[8]` pelo `gltfpack` entre 2 nós de preset facial; sem impacto no morador equipado) |
| 6 | **Alta (merge)** | `mission/141` parte de `716f397` e tem **10 conflitos de merge contra `origin/main` atual**, porque `#148` (`#138`), `#237` (`#122`/W22, renumerada D-94) e a evolução de `meshy_npc.mjs` (`meshy-7.1`, `#226`/`#268`) já entraram na `main` | **Não corrigido aqui** (branch desta parte mira `mission/141`). Mapeado em detalhe em [`../../missoes/issue-141/t7.md`](../../missoes/issue-141/t7.md) — **atenção especial para não sobrescrever `scripts/world/meshy_*` e `src/lib/world/meshy-npcs.json` da `main`!** |
| 7 | **Alta (modelo)** | Defeitos visuais/VRAM de A/X (pescoço ausente, clipping por DECIMATE, falta de bolsa/xadrez, `26,91 MB` VRAM) e ausência de GLBs de Tripo P2 e Rodin Gen-2.5 | **Não corrigido aqui** (fora do escopo da `t7` / requer acesso autorizado ou retrabalho do pipeline `#138`). Registrado nos portões de decisão para o Caio |

---

## 9. Checklist da issue `#141` (regra D-07)

| Item do pedido `#141` | Situação | Evidência / motivo |
| --- | :---: | --- |
| Referência original fiel ao briefing `#138` em pose A + 4 vistas ortográficas separadas e coerentes (`frente`, `tras`, `esquerda`, `direita`) | **Feito** | `t1` (`#142`, PR `#153`): 7 PNGs `1024×1024` em [`refs/`](refs/README.md), variação vertical `≤ 1 px`, 18 tentativas, US$ 0,00 |
| Reutilizar branch/peças da `#138` como Candidata A sem exigir merge intermediário | **Feito** | `t4` (`#167`, PR `#197`): `scripts/world/pilot_people.mjs` lê rev. `fdbcedc` direto do Git e gera `836.516` bytes CC0 determinísticos |
| Subtarefa paralela Tripo P2: gerar modelo texturizado multivista com ID e custo real | **Bloqueado** | `t2` (`#154`, PR `#166`): sem acesso autenticado nem consulta de saldo Tripo no container. **Provedor:** Tripo (`P2-20260801`) · **Etapa:** consulta de histórico/saldo e submissão `multiview_to_model` · **Custo estimado:** **US$ 1,10** (`110` créditos). Chave e parâmetros salvos em [`tripo/README.md`](tripo/README.md) |
| Subtarefa paralela Rodin Gen-2.5: gerar modelo texturizado multivista com ID e custo real | **Bloqueado** | `t3` (`#155`, PR `#162`): sem acesso autenticado nem consulta de saldo Hyper3D no container. **Provedor:** Hyper3D (`Rodin Gen-2.5-Medium`) · **Etapa:** consulta de histórico/saldo e submissão `/api/v2/rodin` · **Custo estimado:** **US$ 0,75** (`0,5` crédito). Chave e parâmetros salvos em [`rodin/README.md`](rodin/README.md) |
| Substituição opcional por Meshy 7.1 (se rota indisponível, com créditos autorizados) | **Não executada (bloqueada por política)** | Teto da missão fixado em **0 créditos novos Meshy** (`t2`–`t7`); zero chamadas efetuadas |
| Adaptar candidatas disponíveis ao contrato do jogo e aos 6 clipes (`Idle`, `Walk`, `Run`, `Roll`, `Wave`, `Interact`) | **Parcial** | **Feito** para A (`X`), com pipeline pronto e testado com GLBs sintéticos para B e C; B e C aguardam GLB bruto |
| Testar pelo caminho real da Campanha qual GLB foi carregado, troca no mesmo esqueleto e 6 moradores por seed | **Parcial** | **Feito e verificado** para A (`X`) no build e no Vite (`shot_167.mjs`, `pilot.test.ts`); `Y` e `Z` validados no estado `indisponível` |
| Aplicar orçamentos `#138` (personagem) e `#122`/W22 (região inteira) e registrar licença/créditos/SHA-256 | **Parcial** | Licença/créditos/SHA-256 **feitos** para A (e reforçados em código na `t7`). Orçamento `#138` **atendido**; W22 **atendido no Alto**, **excedido no Leve** (tris, draws e VRAM). Pendente para B/C |
| Avaliação cega independente (X/Y/Z sem fornecedor, mesma câmera/luz/animações, 7 critérios) | **Parcial** | `t5` (`#199`) + `t6` (`#283`): protocolo cego cumprido para X (`2,0/5`), mas amostra unitária por ausência de Y/Z e com bug de captura no `Wave` (corrigido na `t7` com prova visual) |
| Capturas frente e ¾, vídeo curto em movimento, praça com 6 NPCs, bytes, triângulos, desempenho com hardware identificado, custo acumulado e recomendação | **Parcial** | **Feito** para A (`X`) com hardware identificado (Xeon Icelake sem GPU / SwiftShader); faltam capturas/medidas de B e C e FPS em aparelho físico com GPU |
| Revisão final, revelação da chave, relatório consolidado e PR sem merge nem publicação do Artifact | **Feito** | `t7` (`#296`): chave revelada aqui, relatório consolidado, correções com testes e `npm run check && npm run build` verdes; parado para revisão do Caio |
