# Validação do estimador de nível de texto (W13)

Data: 2026-12-03. Código: `src/lib/cefr/features.ts`, `estimate.ts`, `calib.ts`. Reprodução:

```bash
# clones (fora do repo): rstodden/DEPlain, evanclan/OpenJLPT, tareknaous/readme
python3 scripts/cefr/prepare.py <pasta-dos-clones> /tmp/labeled.jsonl
CEFR_DATA=/tmp/labeled.jsonl CEFR_OUT=/tmp/features.jsonl npx vitest run --config scripts/cefr/vitest.config.ts dump
python3 scripts/cefr/fit.py /tmp/features.jsonl > src/lib/cefr/calib.ts
CEFR_DATA=/tmp/labeled.jsonl npx vitest run --config scripts/cefr/vitest.config.ts validate   # TS reproduz o Python (|ΔMAE| < 0,05)
```

## Dados rotulados

| Idioma | Base | Unidade | Rótulos | Licença | Treino/teste |
|---|---|---|---|---|---|
| de | DEplain-web, teste manual (Stodden et al., ACL 2023) | documento (até 220 palavras) | A1, A2 (Leichte/Einfache Sprache) × B2, C2 (originais) | aberta por documento (CC BY, CC BY-SA…) | 70/30 sorteado (semente 13) |
| ja | OpenJLPT, exemplos dos 526 pontos gramaticais | 2–3 frases do mesmo ponto | N5→A1, N4→A2, N3→B1, N2→B2, N1→C1 | CC BY-SA 4.0 | 70/30 sorteado |
| ar, en, fr, ru | ReadMe++ (Naous et al., 2024), parte do UniversalCEFR | frase | 1–6 = A1–C2, anotação manual | CC BY-SA-NC 4.0 | splits da própria base |

Os dados não entram no repositório. O UniversalCEFR (Imperial et al., EMNLP 2025) foi a porta de entrada: o diretório lista as 26 bases, e as de 13 idiomas estão no Hugging Face, que esta sessão não alcança (proxy bloqueado). Usei as bases que têm cópia no GitHub.

## Resultado no teste

| Idioma | n | Exato | ±1 nível | MAE | Spearman | AUC (≤A2 × ≥B2) | Maioria: exato / ±1 | Só frase: ±1 |
|---|---|---|---|---|---|---|---|---|
| ja | 164 | 51% | **99%** | 0,50 | 0,85 | 1,00 | 24% / 49% | 95% |
| en | 296 | 47% | **97%** | 0,57 | 0,73 | 0,96 | 31% / 69% | 96% |
| fr | 185 | 51% | **94%** | 0,57 | 0,82 | 0,99 | 27% / 69% | 89% |
| ar | 206 | 45% | **88%** | 0,72 | 0,49 | 0,91 | 33% / 74% | 88% |
| ru | 178 | 33% | **88%** | 0,80 | 0,73 | 0,97 | 21% / 60% | 82% |
| de | 98 | 15% | 47% | 1,51 | 0,49 | 0,75 | 49% / 59% | 47% |
| pool (ar+de+en+fr+ru) | 963 | 39% | 86% | 0,81 | 0,63 | 0,91 | 25% / 60% | 86% |

Transferência para idiomas sem rótulo (treina nos outros quatro alfabéticos, testa no que ficou de fora): Spearman en 0,73, fr 0,81, ru 0,73, ar 0,50, de 0,48; ±1 nível de 62% (ru) a 96% (en). **A ordem entre textos transfere; o nível absoluto não.** Por isso os 19 idiomas sem dados próprios usam a calibração emprestada com faixa mínima de ±1,2 nível e o aviso na UI, e th/zh/ko ficam sem estimativa local.

## Leitura honesta

- **Vocabulário não basta, e forma também não.** No alemão, comprimento de palavra não separa Leichte Sprache de texto original (AUC 0,57): textos simples continuam cheios de compostos. O que separa é comprimento de frase (0,77) e subordinação (0,75). Falta o sinal de frequência lexical (W10 vai trazer a lista); até lá, no alemão o Claude pesa 70% na mistura.
- **Japonês vai bem**, em parte porque os exemplos do OpenJLPT são curtos e o nível dos kanji (lista de Waller, também via OpenJLPT) acompanha o nível gramatical. Fontes diferentes do mesmo projeto: risco de otimismo.
- **ReadMe++ é por frase**; os textos do app são parágrafos. O modelo responde a médias por frase, então serve, mas o erro em parágrafos reais ainda não foi medido.
- O estimador não substitui o Claude nem o mapa de palavras: a UI mostra os três sinais separados (forma, cobertura pessoal, opinião do Claude).

## Ciclo 3: lista de frequência do W10 (2026-12-03)

Com os pacotes por idioma do W10 (`src/data/lang/packs/<lang>.json`, 20.000 formas), medi o traço `rare` (proporção de palavras fora das 2.000 formas mais frequentes; fora da lista conta como rara) e a média de log(rank).

| Idioma | AUC de `rare` (≤A2 × ≥B2) | ±1 nível sem → com frequência | MAE sem → com |
|---|---|---|---|
| de | 0,56 | 46,9% → 48,0% | 1,51 → 1,47 |
| ja | 0,55 | 98,8% → 98,2% | 0,50 → 0,49 |
| ar | 0,48 | 87,9% → 86,9% | 0,72 → 0,75 |
| en | 0,70 | 96,6% → 97,3% | 0,57 → 0,53 |
| fr | 0,60 | 93,5% → 94,1% | 0,57 → 0,55 |
| ru | 0,64 | 88,2% → 88,8% | 0,80 → 0,79 |

**Decisão:** o ganho é pequeno e piora o árabe; o modelo calibrado fica sem a frequência (não depende de baixar o pacote). A frequência aparece como sinal separado em "Medidas" quando o pacote do idioma carrega. Por que tão pouco: nestas bases os textos simples mantêm as palavras de conteúdo do original (DEplain é simplificação do mesmo texto; ReadMe++ é por frase) e a dificuldade está na sintaxe. Isso confirma, com dado, a regra do ROADMAP de não supor que vocabulário basta. O alemão continua fraco: a próxima melhoria é ter textos alemães rotulados de B1 (elg-cefr-de ou merlin-de, via Hugging Face).

## Ciclo 4: alemão com UniversalCEFR e o traço de frequência (P3, 2026-12-03, Mac do Caio)

Rodado no Mac do Caio, onde o Hugging Face abre (na nuvem dava 401/bloqueio). `prepare.py` agora lê também
`<pasta>/UniversalCEFR/merlin-de.json` (1.033 textos de aprendizes, CC BY-SA 4.0) e `elg-cefr-de.json`
(509 textos de leitura de referência, CC BY-NC-SA 4.0), baixados de `huggingface.co/datasets/UniversalCEFR/{merlin_de,elg_cefr_de}`.
O alemão passou de 289 para 1.823 textos rotulados (A1 101 · A2 522 · B1 421 · B2 438 · C1 130 · C2 211); split 70/30 com a mesma semente.
O DEplain-web automático não acrescentou texto novo (os documentos já estavam no manual, deduplicados).

| Alemão (teste, n = 541) | ±1 nível | exato | MAE | ρ |
|---|---|---|---|---|
| antes (só DEplain, ciclo 3) | 46,9% | | 1,51 | |
| modelo base com os dados novos | 79,1% | 40,5% | 0,82 | 0,65 |
| **+ `rare` (pacote W10), em uso** | **80,2%** | 43,1% | **0,78** | 0,68 |
| o mesmo sem o pacote carregado (traço neutro) | 79,7% | 40,1% | 0,83 | |

Meta do P3 (±1 ≥ 80% e MAE ≤ 0,8): **atingida no conjunto**, por pouco. Por fonte (mesmo modelo, teste):

| Fonte | n | ±1 nível | MAE |
|---|---|---|---|
| MERLIN (escrita de aprendizes, A2–B2) | 308 | 93% | 0,52 |
| ELG (leitura de referência) | 135 | 81% | 0,79 |
| DEplain-web (textos da web e simplificações) | 98 | 38% | 1,59 |

Leitura honesta: o ganho vem dos textos de aprendiz e de leitura graduada; textos reais da web (DEplain) continuam
errando muito (rótulos A1/A2 × B2/C2 grosseiros, e o modelo puxa para o meio). Como o app lê justamente textos da web,
**o peso do Claude no alemão fica em 0,7** (`CLAUDE_HEAVY` em `src/lib/cefr/estimate.ts`), apesar do MAE geral < 0,8.
Treinar sem MERLIN não ajuda o DEplain (42%) e piora o resto. `rare` entra **só no alemão**: no ciclo 3 piorava o árabe.
A implementação TS reproduz o Python (validate: MAE 0,784 nos dois). Traço ausente entra pela média do treino (neutro).
