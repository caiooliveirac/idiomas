# W10 · Engenharia de dados linguísticos

Spec viva do workstream W10 (ROADMAP.md). Retome pelo primeiro item `- [ ]` do checklist.

## Objetivo
Trazer bases linguísticas abertas para o app sem quebrar D-01 (página sem rede arbitrária, HTML único ≤ 16 MB): mapear o que existe para os 25 idiomas, montar um pipeline que roda **fora** do app e gera pacotes compactos por idioma, e colocar o pacote de alemão em uso real.

## Escopo
**Entra**
- Matriz 25 idiomas × 12 bases (`docs/data/matriz.md`) com URL oficial, versão, licença, formato, volume, aplicações e restrições.
- Pipeline `scripts/data/` (Python 3, roda numa sessão do Claude ou na máquina do Caio) que baixa só o necessário (GP §6.7), com cache, e gera `src/data/lang/packs/<lang>.json`.
- Pacote por idioma: lista de frequência (formas), lemas ranqueados por frequência somada das formas, POS grosseira, mapa forma→lema, frases exemplo licenciadas e curtas, proveniência e licença de cada fonte.
- Runtime `src/data/lang/pack.ts`: carregar sob demanda, consultar rank/lema/exemplos, gerar o teste X_Lex a partir de faixas reais de frequência e pseudopalavras validadas contra a lista.
- Decisão de como os pacotes entram no app (DECISIONS.md) com orçamento de tamanho medido.
- Primeiro idioma completo: alemão. Depois os outros 24 com o que as bases cobrem.

**Não entra**
- Baixar datasets inteiros sem uso definido (GP §6.7); áudio (Common Voice/FLEURS só na matriz; W11 decide).
- Mudar o léxico do usuário (W03) ou o cálculo de cobertura (W03). W10 só fornece a API.
- Calibração CEFR de textos (W13); a matriz registra as bases para ela.

## Dados e caminhos
- Pacotes: arquivo `lang/<code>.json` publicado **junto** do Artifact (campo `files` da publicação), fonte versionada em `src/data/lang/packs/<code>.json`. Não entra no bundle.
- Nada no `db`: o pacote é dado público e igual para todos; dados do usuário continuam em `data/users/<uid>/l-<lang>/…`. O teste de vocabulário continua gravado em `l-<lang>` (`prof.vocabTests`), agora com `src: 'pack' | 'claude'`.

## Contratos
```ts
interface Pack {
  v: 1; lang: string; built: string; top: number
  sources: { id: string; name: string; url: string; license: string; use: string }[]
  forms: string[]          // formas por frequência (minúsculas, como no wordfreq)
  z: number[]              // Zipf×10 de cada forma (inteiro)
  lemmas: string[]         // lemas por frequência somada das formas (grafia do dicionário)
  pos: string              // 1 char por lema: N V A (adj) D (adv) F (função) X (desconhecido)
  fl: number[]             // forma → índice em lemmas (-1: a forma é o próprio lema)
  ex: [number, string, number][]   // [índice do lema, frase, índice da fonte]
  pseudo?: string[]        // pseudopalavras validadas contra o vocabulário completo do wordfreq
}
loadPack(code): Promise<Pack | null>      // fetch('lang/<code>.json'), cache em memória; null se indisponível
rankOf(p, w) / lemmaOf(p, w) / examplesOf(p, lemma)
bandOf(ix, w)                         // faixa de mil (1 = top 1.000) — base da regra "1 palavra nova por card" do W04
packVocabTest(ix, script, seed): { bands: {band, words}[]; pseudo: string[]; src: 'pack' }
buildVocabTest({...}): teste da tela do medidor (pacote → Claude completa → Claude sozinho)
```

## Plano de testes
- Python (`python3 -m unittest scripts/data/test_packlib.py`): parsers CoNLL-U e UniMorph, remoção de diacríticos ar/he, agregação de lemas, seleção de exemplos i+1, tamanho.
- Vitest (`src/data/lang/pack.test.ts`): consultas, faixas do X_Lex determinísticas por semente, pseudopalavras que não estão na lista, fallback quando o pacote falta; fixtures em de, ja e ar.
- Manual: medidor de vocabulário no Artifact publicado usando o pacote (fonte citada na tela).

## Critérios de aceitação
1. Matriz cobre os 25 idiomas × 12 bases, com licença e restrição em cada base.
2. Pipeline reproduzível com um comando por idioma, com cache e sem baixar o que não usa.
3. Pacote de alemão ≤ orçamento de D-38, em uso pelo medidor de vocabulário.
4. Pacotes para os demais idiomas cobertos pelas bases (frequência para 25; lemas onde há UD/UniMorph).
5. Testes passam (`npm run check` quando existir; vitest e unittest).
6. Funciona em de, ja e ar.

## Checklist
- [x] Spec criada e program-state atualizado
- [x] Bases obrigatórias estudadas no código/formato e 3–5 extras; FINDINGS.md atualizado (seção "W10 · bases estudadas")
- [x] `docs/data/matriz.md` completa (25 × 12), com o que foi medido e o que ficou "a conferir" por host bloqueado
- [x] Pipeline `scripts/data/` com testes (11 testes unittest)
- [x] Pacote de alemão gerado e medido (566 KB, 20 mil formas, 13,8 mil lemas, 990 frases, 200 pseudopalavras)
- [x] Decisão D-38 (arquivo por idioma ao lado do Artifact; ≤ 1 MB por pacote)
- [x] Runtime `pack.ts` + `vocabtest.ts` com testes (vitest, pacotes reais de, ja, ar)
- [x] Medidor de vocabulário usa o pacote (Claude só completa pseudopalavras/romanização; fallback total)
- [x] Ciclo de crítica 1 registrado
- [x] Pacotes dos outros 24 idiomas gerados
- [x] PR fatia 1 mergeado (#41) e Artifact publicado com os 25 `lang/*.json` (versão 27, capacidades da D-37)
- [x] Carregamento de `lang/<c>.json` conferido no visualizador real do Artifact (fetch 200, 13.825 lemas de de; teste iniciado sem Claude)
- [x] Ciclo de crítica 2 registrado
- [x] API avisada às threads W03, W04 e W13
- [x] Handoff final atualizado
- [x] Kaikki (IPA, gênero, plural) no pacote (P3, 2026-12-03, rodado no Mac do Caio): de, es, fr, it, nl, sv, da, pl, ru; campos `g`, `pl`, `ipa` (ver "Fatia 2")
- [x] Tatoeba (frases traduzidas) no pacote (P3): até 2.000 frases por idioma com tradução PT (senão EN), id e autor por frase; campo `tx`
- [x] Uso no app: ficha da palavra (artigo, plural, IPA, frase real com tradução e crédito) e cards (frase real antes da gerada, I-96; gênero e plural no verso)
- [ ] Common Voice (áudio): exige conta do Caio no commonvoice.mozilla.org; pendente até ele criar e baixar (W11 decide o uso)

## Fatia 2 (P3, 2026-12-03): Kaikki e Tatoeba

**Onde roda:** no Mac do Caio (`~/Projetos/idiomas`), porque a rede da nuvem bloqueia kaikki.org, tatoeba.org e huggingface.co.
```bash
python3.12 -m venv .venv && .venv/bin/pip install msgpack numpy openpyxl   # venv local, ignorado pelo git
.venv/bin/python scripts/data/build_pack.py de        # baixa Kaikki (~100 MB gz) e Tatoeba (per_language) com curl, em cache
.venv/bin/python -m unittest discover -s scripts/data
```
**Hosts conferidos daqui:** kaikki.org 200 · downloads.tatoeba.org 200 · huggingface.co 200 (UniversalCEFR sem gate) ·
downloads.wortschatz-leipzig.de 200 (arquivos; a página de índice dá 403) · opus.nlpl.eu e object.pouta.csc.fi **sem resposta também do Mac** ·
Common Voice exige conta.

**Formato acrescentado** (opcional; pacotes antigos continuam válidos):
```ts
g?: string      // 1 char por lema: m f n c p(só plural) '-'
pl?: string[]   // '' | '=' (igual) | '+X' (lema+X) | plural por extenso; paralelo a lemmas, pode ser mais curto
ipa?: string[]  // só os 5.000 lemas mais frequentes
tx?: [lema, frase, tradução, 'pt'|'en', idTatoeba, autor][]
lv?: string     // KELLY: '1'..'6' (A1..C2) por lema, ou '-'; en, it, ru, ar, zh, sv
wordInfo(ix, w) / infoLine(info, lang) / realOf(ix, w) / realCardFront(ix, lemma)
```
**Seleção das frases:** uma por lema de conteúdo; todas as palavras dentro das 20 mil formas do pacote; 3–10 palavras;
sem número; menor rank máximo das OUTRAS palavras (i+1) em faixas de 2 mil, PT antes de EN dentro da faixa, frase com autor
antes de órfã. Se o pacote passar de 1.000.000 bytes, as frases dos lemas menos frequentes saem primeiro.

**Licenças:** Kaikki = Wiktionary (CC BY-SA 4.0 / GFDL), compatível com o resto do pacote. Tatoeba = CC BY 2.0 FR
(parte CC0); cada frase guarda id e autor e a interface mostra "Tatoeba, autor (CC BY 2.0 FR)" com link para a frase.

**Medido (de):** 909 KB; gênero em 5.042 lemas, plural em 4.581, IPA em 4.160 (dos 5.000 mais frequentes), 2.000 frases
reais (1.210 com tradução PT). Demais idiomas em `docs/data/packs.md`.

**KELLY:** nível CEFR por lema (listas do projeto KELLY, Leeds e Språkbanken; `pip install xlrd` no venv). Aparece na ficha como "A2 (KELLY)". Não há KELLY para alemão.

**zh/ja/th:** o seletor do Tatoeba segmenta por maior casamento contra as formas do pacote; th ficou sem frase e ko com 85.

**Limites:** gênero vem do cabeçalho do Wiktionary inglês; russo usa cabeçalho acentuado e tem menos gênero; o artigo só
aparece onde não depende do som seguinte (de, es, nl; en/ett e en/et em sv/da); fr e it mostram o nome do gênero.
Tatoeba tem frases de registro baixo ou temas adultos; não há filtro de conteúdo além de tamanho e vocabulário.

## Ciclos de crítica

### Ciclo 1 (2026-12-03): pacotes de, ja, ar e depois os 25, criticados contra X_Lex, UD e wordfreq
Lido o teste gerado de cada idioma (faixas 1, 3 e 5 + pseudopalavras) e comparado ao que o X_Lex exige (lemas de conteúdo, sem nomes próprios, pseudopalavras plausíveis e inexistentes).
| Achado | Correção | Evidência |
|--|--|--|
| ja: lemas do UD em grafia de dicionário rara (為る, 居る, 有る) | lema do UD só vale se for palavra corrente (Zipf ≥ 1,5); em ja, forma de dicionário mapeada vira a grafia exibida | top de ja agora: する, いる, ある (teste `test_rare_ud_lemma_rejected`) |
| ar: 7 mil formas sem lema (proclíticos و ف ب ل ال colados) | tentativa sem proclíticos em ar/he | formas mapeadas 7.594 → 10.893; faixa 3 passou de 2 para 12+ lemas de conteúdo |
| de: "Sein", "Ich" com maiúscula; "liv", "Fire" na faixa | grafia por variante mais frequente; lema raro → X; mais frequente em inglês → E | faixas de de sem lixo visível |
| pseudopalavras do runtime eram conferidas só contra 20 mil formas ("Inverter" passou) | lote de 200 pseudopalavras gerado no pipeline e conferido contra o vocabulário completo do wordfreq (centenas de milhares) + compostos | teste "nenhuma pseudopalavra é forma ou lema" em de e ar |
| fi "mieli#pide", nl "uit_gaan", tr "Balık", en "a.u." | limpa convenções de treebank; maiúscula só com evidência fora do início da frase; lemas com pontuação fora do teste | ver /tmp peek (amostras reproduzidas na seção Handoff) |
| th: FrequencyWords com texto corrompido (เธฃเธนเน) e frases inteiras | trocado pela frequência segmentada do Thai National Corpus (PyThaiNLP) | cobertura 5k do UD-TUD: 55 % → 93 % |
| ko: wordfreq em morfemas × UD em eojeol (cobertura 22 %) | eojeol explodido em morfemas pelo lema e XPOS do UD; radical V/A exibido com -다 | cobertura 5k: 27 % → 82 % |
| vi: nomes e inglês minusculizados (hamilton, mobile) | sem lematizador: palavra ASCII tão frequente em inglês quanto em vi → E | amostra da faixa 3 só com sílabas vietnamitas |

### Ciclo 2 (2026-12-03): fatia publicada, criticada contra o uso real e contra D-38/D-35
| Achado | Correção | Evidência |
|--|--|--|
| Dúvida central da D-38: o runtime deixa a página buscar arquivos irmãos? | conferido no visualizador real do Artifact (emulador oficial): `fetch('lang/de.json')` → 200 | relatório: "FETCH 200 lemmas=13825 href=/_f/v1/"; capturas do medidor com a nota de dados e o item "2 de 75" |
| Sem a capacidade `sample` (fora do claude.ai), o medidor ficava desabilitado | com pacote alfabético o teste é montado só com dados | emulador sem capacidades: botão ativo, teste com 75 itens (60 reais + 15 pseudopalavras) |
| A nota de licença citava wordfreq/UD/UniMorph para todos (tailandês usa TNC) | crédito gerado das `sources` do próprio pacote | `credit(ix.p)` em Train.tsx; teste `credit` no vitest |
| D-35 (proibidos): nada de XP ou punição; IA não mostra resposta antes | o medidor não dá pontos; o Claude só gera pseudopalavras/romanização, conferidas contra o pacote | revisão do código de `buildVocabTest` |
| X_Lex original usa 20 palavras por faixa; o app usa 12 | mantido (decisão anterior, teste de 3 min); registrado como limitação | — |

## Registro
- 2026-12-03: spec criada; pipeline, pacotes dos 25 idiomas, runtime e medidor de vocabulário (fatia 1, PR #41); publicação v27 com `lang/*.json`; ciclo 2 e crédito por pacote (fatia 2).

## Handoff (D-31)
**Arquivos.** `scripts/data/{packlib,build_pack,sources,test_packlib}.py`, `scripts/data/README.md`; `src/data/lang/{pack,vocabtest}.ts`, `src/data/lang/pack.test.ts`, `src/data/lang/packs/*.json` (25); `docs/data/{matriz,packs}.md`; aditivos: `src/views/Train.tsx` (medidor), `src/lib/prompts.ts` (`vocabAssistPrompt`), `src/state.tsx` (`VocabTest.src`), FINDINGS.md, DECISIONS.md (D-38), program-state.
**Testes.** `python3 -m unittest discover -s scripts/data` → 11 OK. `npm run check` → tsc + vitest, todos passam (inclui 20 testes do W10 com os pacotes reais de, ja, ar).
**Marcas.** [INSPIRADO EM: X_Lex, Paul Meara — https://www.lognostics.co.uk/tools/ — ferramenta gratuita de pesquisa] teste sim/não por faixas com pseudopalavras. [INSPIRADO EM: wordfreq/exquisite-corpus — https://github.com/rspeer/wordfreq — Apache-2.0 + dados CC BY-SA 4.0] processar fora e publicar artefato pequeno. [IDEIA ORIGINAL] pseudopalavras por Markov validadas contra o vocabulário completo, em vez de pedir ao LLM (trade-off: algumas soam estranhas, mas nenhuma é palavra real conhecida; o LLM às vezes "inventava" palavras que existem). [IDEIA ORIGINAL] frase exemplo escolhida no espírito i+1: a frase em que todas as outras palavras são mais frequentes que o alvo. [MELHORIA] medidor de vocabulário: faixas reais de frequência por lema em vez de faixas imaginadas pelo LLM; funciona sem Claude nas escritas alfabéticas.
**Não feito.** Kaikki (IPA/gênero/plural) e Tatoeba (frases traduzidas, áudio) porque os hosts estão bloqueados nesta sessão; KELLY/CEFR-J (W13); exemplos de tailandês (0 frases do UD-TUD passaram no filtro).
**5 formas de falhar.** (1) O runtime do Artifact bloquear `fetch('lang/<c>.json')`: o medidor cai no Claude sem erro, mas o pacote fica sem uso. (2) Uma publicação futura com `files: {...}` que omita ou mande `null` para `lang/*` apaga os pacotes. (3) Mudança de tokenização entre wordfreq e `Intl.Segmenter` (ja, zh, ko, th) faz `lemmaOf` errar em palavras compostas. (4) Pseudopalavra que é palavra real rara fora do wordfreq (gíria, termo técnico) pune o aluno injustamente. (5) Licença NC (it, ar, hu, pl) se o app virar produto.
**3 pontos fracos e mitigação.** (a) vi mede sílabas, não palavras → usar o teste do Claude ou um segmentador de palavras vietnamitas no pipeline (pyvi). (b) Faixas de frequência ≠ nível CEFR → W13 calibra com KELLY/UniversalCEFR, a UI não afirma nível. (c) Frases exemplo vêm de notícia/web (UD), não de fala → trocar por Tatoeba/legendas quando houver rede.
**Próximo passo exato.** Numa sessão com acesso a kaikki.org e downloads.tatoeba.org (ou com os arquivos baixados pelo Caio), acrescentar ao `build_pack.py` a leitura do JSONL do Kaikki (IPA, gênero, plural dos 20 mil lemas) e das frases do Tatoeba com tradução PT/EN; regerar e publicar com `files`.

## Pendências
- Kaikki e Tatoeba no pipeline (aceitar arquivo local se o host seguir bloqueado).
- Exemplos de tailandês; segmentação de palavras em vietnamita.
- Expor `bandOf`/`lemmaOf` ao W03 (cores e Raio-X), W04 (1 palavra nova por card) e W13 (dificuldade de texto).

## Próxima ação
Ver "Próximo passo exato" no Handoff.

## Nota da W20 (2026-12-03)

A falta de frases reais em ko (85), th (0) e vi (884) era de segmentação e POS, não de dado: ver `scripts/data/seg.py` e a spec [W20](W20-corpus-engine.md). O `pick_tatoeba` aceita um analisador por idioma; regerar esses três pacotes no Mac.
