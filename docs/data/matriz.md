# Matriz de dados linguísticos: 25 idiomas × 12 bases

W10 (ROADMAP). Atualizada em 2026-12-03. O que o app **usa hoje** está em negrito na seção de cada base; a cobertura medida dos pacotes está em [packs.md](packs.md). Regra (GP §6.7): só baixar o que tem uso definido.

Legenda: ✓ existe para o idioma · ✗ não existe/não encontrado · *a conferir* = não verificável nesta sessão (host bloqueado pela rede do ambiente: tatoeba.org, kaikki.org, opus.nlpl.eu, wortschatz-leipzig, huggingface.co). O que foi verificado diretamente está marcado como "medido".

## 1. As 12 bases

| # | Base | URL oficial | Versão consultada | Licença | Formato | Volume | Aplicações no app | Restrições |
|--|--|--|--|--|--|--|--|--|
| 1 | Tatoeba | https://tatoeba.org/en/downloads | export semanal (não baixado: host bloqueado) | Frases CC BY 2.0 FR (algumas CC0); **áudio com licença por gravação** | TSV `id, lang(ISO 639-3), texto` + `links.csv` (traduções) + `sentences_with_audio.csv` | Milhões de frases; muito desigual entre idiomas | Frases curtas traduzidas para cards (W05), exemplos i+1, ditado com áudio humano | Qualidade variável (frases de voluntários); áudio só quando a licença da gravação permitir |
| 2 | Kaikki / Wiktextract | https://kaikki.org/dictionary/ · https://github.com/tatuylonen/wiktextract | extração do Wiktionary inglês (não baixada) | CC BY-SA 4.0 + GFDL (Wiktionary) | JSONL por idioma: `word`, `pos`, `forms[{form,tags}]`, `senses[{glosses,tags}]`, `sounds[{ipa}]` | Dezenas de MB por idioma grande | IPA, gênero, plural e flexões para o W03 (lema rico) e o Raio-X | Glosas em inglês (traduzir para PT no app); arquivos grandes: filtrar pelo top-N do pacote |
| 3 | Universal Dependencies | https://universaldependencies.org/ | repositórios `UD_*` no GitHub, ramo `master` (2026-12) — **medido** | Por treebank: CC BY-SA 4.0 na maioria; it-ISDT, ar-PADT, hu-Szeged CC BY-NC-SA 3.0; pl-PDB CC BY-NC-SA 4.0 | CoNLL-U (10 colunas; `# text`) | 1,5–41 MB por treebank usado | **Usado**: lema em contexto, POS, detecção de nome próprio, frases exemplo do pacote | NC em 4 idiomas (uso pessoal ok, D-38); textos de notícia/web/wiki, não de fala |
| 4 | UniMorph | https://unimorph.github.io/ · https://github.com/unimorph | repositórios por ISO 639-3, ramo `master` — **medido** | CC BY-SA 3.0 (maioria) | TSV `lema forma traços` | 0,6–116 MB | **Usado**: forma flexionada → lema (complementa o UD) | Árabe/hebraico vocalizados (o pipeline tira as marcas); só N/V/ADJ; sem zh, vi, th |
| 5 | UniversalCEFR | https://github.com/UniversalCEFR/universalcefr-data-directory | README do diretório (2026-12) — **medido** | Por corpus; maioria CC BY-NC-SA 4.0 | JSON padronizado (`text`, `cefr_level`, `format`, `category`, `license`) | 505.807 textos em 13 idiomas | Calibrar estimador de nível de texto (W13) | Só 9 dos nossos idiomas; dados no Hugging Face (bloqueado aqui) |
| 6 | OPUS | https://opus.nlpl.eu/ | não consultado (host bloqueado) | Por corpus (OpenSubtitles sem licença explícita; Tatoeba CC BY; CCMatrix etc.) | Moses/TMX/XML alinhados | Bilhões de pares | Frases paralelas PT↔alvo; já entra indiretamente via wordfreq (legendas) | Licença heterogênea; legendas com ruído |
| 7 | SUBTLEX / frequência | https://osf.io/479um/wiki · **wordfreq** https://github.com/rspeer/wordfreq | wordfreq 3.1.1 (PyPI) — **medido** | wordfreq: dados CC BY-SA 4.0; SUBTLEX: uso de pesquisa | cBpack (msgpack) / TXT | 30 mil–600 mil formas por idioma | **Usado**: ranking de formas e lemas, Zipf, faixas do X_Lex, pseudopalavras | wordfreq congelado (dados até ~2021); ko e zh segmentados em morfemas/palavras pelo wordfreq |
| 8 | Leipzig Corpora Collection | https://wortschatz.uni-leipzig.de/en/download | não consultado (host bloqueado) | Termos de uso da Univ. Leipzig (downloads para uso não comercial/pesquisa) | Frases embaralhadas + listas de palavras por corpus (news/web/wiki, por ano) | 10 mil a 1 milhão de frases por corpus | Frases atuais por idioma, frequência por gênero (news vs web) | Frases fora de contexto; conferir termos antes de redistribuir |
| 9 | Open Multilingual Wordnet | https://github.com/omwn/omw-data | `index.toml` (2026-12) — **medido** | Por wordnet: CC BY 3.0, CC BY-SA, "wordnet", CeCILL-C, Apache-2.0, MIT | GWA LMF/XML; TSV antigo | Milhares a 100 mil+ sentidos | Sinônimos e sentidos ligados entre idiomas (W03, pontes do poliglotismo) | Sem de, ru, ko, tr, cs, hu, vi |
| 10 | CEFR-J (e listas por nível) | https://www.cefr-j.org/download.html · KELLY https://spraakbanken.gu.se/en/projects/kelly | CEFR-J Wordlist 1.6 (não baixada) | CEFR-J: livre para pesquisa/ensino com crédito; KELLY: *a conferir* | CSV/XLSX por POS e nível | ~7.800 entradas (en); KELLY ~9.000 por idioma | Mapear faixas de frequência → nível CEFR (W13) | CEFR-J só inglês; KELLY só 9 idiomas |
| 11 | Mozilla Common Voice | https://github.com/common-voice/cv-dataset (downloads: Mozilla Data Collective) | Scripted Speech 27.0, 2026-09-11 — **medido** | CC0 | MP3 + TSV (frase, votos, sotaque, idade) | horas validadas na tabela abaixo | Vozes humanas para ditado e escuta fora do runtime (W11) | Download pede cadastro; frases lidas, não fala espontânea |
| 12 | FLEURS | https://huggingface.co/datasets/google/fleurs | paper 2022 (Conneau et al.) | CC BY 4.0 | WAV + TSV, as mesmas frases FLoRes em 102 idiomas | ~12 h por idioma | Escuta paralela entre idiomas (mesma frase em de/ja/ar), avaliação de compreensão | Árabe é o egípcio (`ar_eg`); host bloqueado aqui |

## 2. Cobertura por idioma

Colunas na ordem das bases acima. UD = treebank usado pelo pipeline (licença). Frequência = fonte usada no pacote. Common Voice = horas validadas na versão 27.0 (medido no JSON oficial).

| Idioma | Tatoeba | Kaikki | UD (usado) | UniMorph | UniversalCEFR | OPUS | SUBTLEX / frequência usada | Leipzig | OMW | Lista CEFR | Common Voice | FLEURS |
|--|--|--|--|--|--|--|--|--|--|--|--|--|
| de | ✓ | ✓ | German-GSD (CC BY-SA 4.0) | ✓ deu | ✓ | ✓ | SUBTLEX-DE / wordfreq `de` | ✓ | ✗ | ✗ | 1395 h (de) | ✓ |
| en | ✓ | ✓ | English-EWT (CC BY-SA 4.0) | ✓ eng | ✓ | ✓ | SUBTLEX-US/UK / wordfreq `en` | ✓ | ✓ PWN 3.0 (WordNet) | CEFR-J | 2827 h (en) | ✓ |
| es | ✓ | ✓ | Spanish-GSD (CC BY-SA 4.0) | ✓ spa | ✓ | ✓ | SUBTLEX-ESP / wordfreq `es` | ✓ | ✓ es (CC BY 3.0) | ✗ | 598 h (es) | ✓ |
| fr | ✓ | ✓ | French-GSD (CC BY-SA 4.0) | ✓ fra | ✓ | ✓ | Lexique 3 (legendas) / wordfreq `fr` | ✓ | ✓ fr (CeCILL-C) | ✗ | 1108 h (fr) | ✓ |
| it | ✓ | ✓ | Italian-ISDT (CC BY-NC-SA 3.0) | ✓ ita | ✓ | ✓ | SUBTLEX-IT / wordfreq `it` | ✓ | ✓ it (CC BY 3.0) | KELLY | 364 h (it) | ✓ |
| zh | ✓ | ✓ | Chinese-GSDSimp (CC BY-SA 4.0) | ✗ | ✗ | ✓ | SUBTLEX-CH / wordfreq `zh` | ✓ | ✓ cmn (wordnet) | KELLY | 240 h (zh-CN) | ✓ |
| ja | ✓ | ✓ | Japanese-GSD (CC BY-SA 4.0) | ✓ jpn | ✗ | ✓ | via wordfreq / wordfreq `ja` | ✓ | ✓ ja (wordnet) | ✗ | 373 h (ja) | ✓ |
| ko | ✓ | ✓ | Korean-GSD (CC BY-SA 4.0) | ✓ kor | ✗ | ✓ | via wordfreq / wordfreq `ko` | ✓ | ✗ | ✗ | 3 h (ko) | ✓ |
| ar | ✓ | ✓ | Arabic-PADT (CC BY-NC-SA 3.0) | ✓ ara | ✓ | ✓ | via wordfreq / wordfreq `ar` | ✓ | ✓ arb (CC BY-SA 3.0) | KELLY | 93 h (ar) | ✓ |
| ru | ✓ | ✓ | Russian-GSD (CC BY-SA 4.0) | ✓ rus | ✓ | ✓ | via wordfreq / wordfreq `ru` | ✓ | ✗ | KELLY | 257 h (ru) | ✓ |
| nl | ✓ | ✓ | Dutch-Alpino (CC BY-SA 4.0) | ✓ nld | ✓ | ✓ | SUBTLEX-NL / wordfreq `nl` | ✓ | ✓ nl (CC BY-SA 4.0) | ✗ | 127 h (nl) | ✓ |
| sv | ✓ | ✓ | Swedish-Talbanken (CC BY-SA 4.0) | ✓ swe | ✗ | ✓ | via wordfreq / wordfreq `sv` | ✓ | ✓ sv (CC BY 3.0) | KELLY | 48 h (sv-SE) | ✓ |
| no | ✓ | ✓ | Norwegian-Bokmaal (CC BY-SA 4.0) | ✓ nob/nno | ✗ | ✓ | via wordfreq / wordfreq `nb` | ✓ | ✓ nb/nn (wordnet) | KELLY | 2 h (nb-NO) | ✓ |
| da | ✓ | ✓ | Danish-DDT (CC BY-SA 4.0) | ✓ dan | ✗ | ✓ | via wordfreq / wordfreq `da` | ✓ | ✓ da (wordnet) | ✗ | 13 h (da) | ✓ |
| fi | ✓ | ✓ | Finnish-TDT (CC BY-SA 4.0) | ✓ fin (2 partes) | ✗ | ✓ | via wordfreq / wordfreq `fi` | ✓ | ✓ fi (CC BY 3.0) | ✗ | 16 h (fi) | ✓ |
| sr | ✓ | ✓ | Serbian-SET (CC BY-SA 4.0) | ✓ hbs | ✗ | ✓ | via wordfreq / wordfreq `sh` | ✓ | ✓ hr (CC BY 3.0) | ✗ | 8 h (sr) | ✓ |
| hu | ✓ | ✓ | Hungarian-Szeged (CC BY-NC-SA 3.0) | ✓ hun | ✗ | ✓ | via wordfreq / wordfreq `hu` | ✓ | ✗ | ✗ | 139 h (hu) | ✓ |
| cs | ✓ | ✓ | Czech-CAC (CC BY-SA 4.0) | ✓ ces | ✓ | ✓ | via wordfreq / wordfreq `cs` | ✓ | ✗ | ✗ | 82 h (cs) | ✓ |
| pl | ✓ | ✓ | Polish-PDB (CC BY-NC-SA 4.0) | ✓ pol | ✗ | ✓ | SUBTLEX-PL / wordfreq `pl` | ✓ | ✓ pl (wordnet) | KELLY | 177 h (pl) | ✓ |
| tr | ✓ | ✓ | Turkish-BOUN (CC BY-SA 4.0) | ✓ tur | ✗ | ✓ | via wordfreq / wordfreq `tr` | ✓ | ✗ | ✗ | 130 h (tr) | ✓ |
| el | ✓ | ✓ | Greek-GUD (CC BY-SA 4.0) | ✓ ell | ✗ | ✓ | SUBTLEX-GR / wordfreq `el` | ✓ | ✓ el (Apache-2.0) | KELLY | 20 h (el) | ✓ |
| he | ✓ | ✓ | Hebrew-IAHLTwiki (CC BY-SA 4.0) | ✓ heb | ✗ | ✓ | via wordfreq / wordfreq `he` | ✓ | ✓ he (wordnet) | ✗ | 5 h (he) | ✓ |
| id | ✓ | ✓ | Indonesian-GSD (CC BY-SA 4.0) | ✓ ind | ✗ | ✓ | via wordfreq / wordfreq `id` | ✓ | ✓ id (MIT) | ✗ | 34 h (id) | ✓ |
| vi | ✓ | ✓ | Vietnamese-VTB (CC BY-SA 4.0) | ✗ | ✗ | ✓ | via wordfreq / wordfreq `vi` | ✓ | ✗ | ✗ | 8 h (vi) | ✓ |
| th | ✓ | ✓ | Thai-TUD (CC BY-SA 4.0) | ✗ | ✗ | ✓ | ✗ / TNC (PyThaiNLP) | ✓ | ✓ th (wordnet) | ✗ | 173 h (th) | ✓ |
Notas da tabela:
- Tatoeba, Kaikki, OPUS, Leipzig e FLEURS: os 25 idiomas existem nessas bases (listas públicas de idiomas), mas volume e versão não puderam ser medidos nesta sessão. Para tailandês, vietnamita e indonésio o Tatoeba é pequeno: preferir UD/Leipzig para frases.
- Sérvio-croata-bósnio (`sr`): wordfreq `sh` (latino), UD Serbian-SET, UniMorph `hbs`. Common Voice só tem `sr` (8 h) e `hr` (0 h); bósnio não existe.
- Norueguês: bokmål (`nb`) em todas as bases; nynorsk só no UniMorph/OMW.
- Tailandês: a lista do FrequencyWords (legendas) tinha texto corrompido e frases inteiras como "palavras"; trocamos pela frequência do Thai National Corpus distribuída no PyThaiNLP (segmentada), cobertura de 93 % do UD-TUD com 5 mil formas.
- Coreano: o wordfreq segmenta em morfemas (MeCab-ko); o pipeline explode os eojeol do UD em morfemas para casar. Consequência: no app, a busca é por morfema/radical, não pela palavra com partícula.
- Vietnamita: o wordfreq conta sílabas; o teste de vocabulário mede reconhecimento de sílabas, uma aproximação fraca (registrado no handoff do W10).

## 3. Decisão de uso

- **Em uso (pacote `lang/<código>.json`, D-38):** frequência (wordfreq/TNC/FrequencyWords), UD (lemas, POS, frases), UniMorph (formas → lema). Atribuição na tela do medidor.
- **Fatia 2 feita (P3):** Kaikki (IPA, gênero, plural) e Tatoeba (frases com tradução); ver seção 4. **Próximas:** áudio do Tatoeba quando a licença permitir, KELLY/CEFR-J (faixa → CEFR para o W13).
- **Pesquisa, sem download:** OPUS, Leipzig, OMW, Common Voice, FLEURS, UniversalCEFR (este último vai para o W13).

## 4. Fatia 2 (P3, 2026-12-03): medido no Mac do Caio

A rede da nuvem bloqueava os hosts marcados *a conferir*. No Mac do Caio:

| Base | Host | Resultado | Uso agora |
|---|---|---|---|
| Tatoeba | downloads.tatoeba.org | 200; export `per_language/<iso3>/` (frases detalhadas + links para por/eng) | `tx` nos pacotes (até 2.000 frases por idioma com tradução PT ou EN, id e autor) |
| Kaikki / Wiktextract | kaikki.org | 200; `kaikki.org-dictionary-<Idioma>.jsonl.gz` de 12 a 103 MB | `g`, `pl`, `ipa` em de, es, fr, it, nl, sv, da, pl, ru |
| UniversalCEFR | huggingface.co | 200, sem gate; `merlin_de` (CC BY-SA 4.0, 1.033 textos) e `elg_cefr_de` (CC BY-NC-SA 4.0, 509) | W13: reajuste do alemão (cefr-validacao, ciclo 4) |
| Leipzig | downloads.wortschatz-leipzig.de | 200 nos arquivos (ex.: `deu_news_2023_10K.tar.gz`, 2,3 MB); índice 403 | nenhum ainda (sem uso definido, GP §6.7) |
| FLEURS | huggingface.co/datasets/google/fleurs | alcançável | W11 decide (áudio) |
| OPUS | opus.nlpl.eu, object.pouta.csc.fi | **sem resposta também do Mac** | continua só indireto, pelo wordfreq |
| Common Voice | commonvoice.mozilla.org | exige conta | pendente: o Caio cria a conta e baixa; W11 decide |

zh e ja usam segmentação por maior casamento contra as formas do pacote; th ficou sem frase (as do Tatoeba saem do vocabulário do pacote) e ko com poucas (85: as formas do pacote são palavras flexionadas, raras de casar).
| KELLY | ssharoff.github.io/kelly · Språkbanken | 200; XLS com nível CEFR por palavra para en, it, ru, ar, zh (CC BY-NC-SA 2.0) e sv (CC BY 4.0); o norueguês só tem frequência | `lv` (nível A1–C2 por lema) nesses 6 idiomas |
Kaikki ficou nos idiomas em que gênero e plural mudam o que se decora; o IPA vem junto. Os outros podem entrar com a mesma linha em `sources.py` (`_KAIKKI`).

