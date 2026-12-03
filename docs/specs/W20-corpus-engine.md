# W20 · Corpus Engine multifonte (2026-12-03)

Pedido do Caio: transformar o Tatoeba em um dos fornecedores de um acervo de frases e gravações reais, com fonte e licença por item, separado dos pacotes lexicais do W10, para o diretor (W09) escolher **qual frase, para quem, quando, em que modalidade**. A proposta veio de uma análise do GPT sobre a `main` (seção 8 é a instrução). Integra W03, W04, W05, W06, W09, W10, W11 e W13. Decisão: D-78. Ideias: I-124 a I-145 em FINDINGS e no INSIGHTS-CHECKLIST.

## Arquitetura (o que já é código)

```
fontes (sources.json) → importador (scripts/corpus/<fonte>.py) → lote em disco (jsonl + media/)
   → carregador (scripts/corpus/load.mjs) → Postgres do magalu (tabelas corpus_*, migration 003)
                                           → mídia em IDIOMAS_MEDIA_DIR (fora do git; chave = caminho do objeto)
   → API só leitura (server/corpus.mjs): /api/corpus/sentences|word|stats, /media/corpus/…
   → site: Ouvir → "Ditado com voz humana" (evento dictation) e ficha da palavra → "Falante nativo"
```

- **Frase = entidade**: id estável `<lang>:<sha1(texto normalizado)[:16]>`, que deduplica entre fontes. Tradução, gravação e proveniência em tabelas próprias, cada linha com licença, autor e `kind` (original, derived, synthetic). A IA pode enriquecer, mas o original nunca é sobrescrito: o que ela fizer entra como `synthetic`.
- **Estudo ≠ avaliação**: `corpus_eval_sentence` é outra tabela, que a API não lê. O carregador apaga do estudo qualquer frase cujo texto normalizado esteja na avaliação. FLEURS train/dev = estudo; test = avaliação. FLORES+ (quando entrar) só avaliação; como o FLEURS sai do FLORES, o que está no estudo pelo FLEURS sai da avaliação do FLORES+.
- **Áudio fora do git**: o banco guarda a chave `corpus/<lang>/<fonte>/<aa>/<sha256>.<ext>`. Hoje a pasta é `IDIOMAS_MEDIA_DIR` no magalu; um bucket (Magalu Object Storage, S3) usa a mesma chave.
- **Pacote lexical continua compacto**: `tx` (uma frase por lema) fica; o pacote ganhou `cx` opcional para frase de qualquer fonte, e `RealSentence.ref` leva o crédito sem acoplar ao Tatoeba (compatível com o que já existe).

## Checklist

### P0
- [x] Registro único de fontes e licenças (`src/lib/corpus/sources.json`), lido pelo Python, pelo carregador e pela página; `redistribute` por fonte
- [x] Common Voice marcado como não redistribuível: termos do Mozilla Data Collective (2(b)(ix), Anexo 1 item 8, versão de 06/05/2026) proíbem hospedar fora da plataforma, mesmo CC0; CoVoST 2 herda a restrição no áudio
- [x] Desacoplar a frase real do Tatoeba: `SourceRef`, `attribution()`, `itemUrl()`, `cx` no pacote, `realCardFront` com licença da fonte (testes em `pack.test.ts`)
- [x] Causa da falta de frases em ko/th/vi encontrada: ko compara eojeol com formas que são morfemas; th corta palavra em 6 letras e o pacote não tem POS; vi trata sílaba como palavra e quase nenhum lema tem POS
- [x] Correção: `scripts/data/seg.py` (kiwipiepy, PyThaiNLP newmm + orchid_ud, underthesea), cobertura por lema de conteúdo, POS da âncora pelo analisador; `test_seg.py` passa e mostra o caminho antigo achando 0 no tailandês
- [ ] Regerar ko, th e vi no Mac (Tatoeba bloqueado na nuvem): `pip install kiwipiepy pythainlp underthesea && python3 scripts/data/build_pack.py ko th vi`; atualizar `docs/data/packs.md`; a thread publicadora republica com `files` desses três pacotes

### Fatia vertical FLEURS + Lingua Libre
- [x] Migration `db/migrations/003_corpus.sql` (idempotente, manual), testada duas vezes num Postgres 16 local
- [x] Importador FLEURS: frase + tradução PT/EN humana pelo mesmo id, até 2 vozes por frase alternando gênero, wav → mp3 64 kbps bitexact, test → avaliação sem áudio; testado com o dev do alemão (40 frases, 75 áudios)
- [x] Importador Lingua Libre pela API do Commons (o dump está parado desde 2022): um arquivo por lema do pacote, licença e autor do próprio arquivo, mp3 derivado pelo Commons; só licenças em `ALLOWED`
- [x] Carregador idempotente (ON CONFLICT, sha256 conferido, mídia publicada nunca substituída), guarda de vazamento, contagens em `corpus_import`
- [x] API de leitura com filtros pedagógicos (lema, estrutura, tamanho, rank, dificuldade, fonte, só com áudio, excluir vistas) e `/media` com caminho validado
- [x] Ditado com voz humana no Ouvir: duas velocidades, vozes alternadas, nota por palavra (LCS), tradução PT, crédito de texto e voz; grava evento `dictation`
- [x] Pronúncia do falante na ficha da palavra (Lingua Libre)
- [x] Voz ao vivo na ficha (D-80): Forvo pela API, sem guardar o mp3, e Wikimedia (Wiktionary + Lingua Libre) no link do Commons. Sem `FORVO_KEY` o Forvo fica mudo e o Commons responde
- [x] Matriz mensurável `scripts/corpus/report.mjs` → `docs/data/corpus.md`
- [x] No magalu: `003_corpus.sql` aplicada, `IDIOMAS_MEDIA_DIR=/dados/idiomas/media` (volume de 250 GB em `/dados`), FLEURS do alemão carregado (1.609 frases de estudo, 347 de avaliação, 2.953 gravações, ~9,1 h); Lingua Libre do alemão em andamento
- [ ] Validar no site real: o painel toca o mp3, a nota sai, o evento `dictation` aparece no log; a ficha toca a palavra
- [ ] Regerar `docs/data/corpus.md` a partir do servidor (`--from https://idiomas.mnrs.com.br`)

### Depois da fatia (cada um só fecha quando o aluno aprende com ele e há evento)
- [ ] Diretor (W09) chama a busca com o domínio do aluno (lemas conhecidos 90–98 %, estrutura-alvo, tema) em vez de filtro fixo (I-143)
- [ ] Mesma frase, várias habilidades em dias diferentes: ditado, tradução reversa, reconstrução, transformação, produção; nota por habilidade (I-144, W05)
- [ ] Card de frase do corpus no FSRS com `ctx` da fonte (W04/W02)
- [ ] Demais idiomas do FLEURS (25 cobertos) e Lingua Libre onde houver gravação: rodando no magalu (`run-fleurs.sh`, `run-ll.sh` em `/dados/idiomas/corpus-lotes`, retomáveis); en pronto
- [ ] Tatoeba completo (`tatoeba.py`, todas as frases com voz de licença aberta) e Thorsten-Voice (`thorsten.py`, CC0, um falante em estúdio, caixa restaurada por `CaseModel`): importadores no ar (#97), alemão rodando no magalu
- [x] Shtooka rejeitado: em 2026-12-03 `shtooka.net` redireciona para um domínio estranho e `download.shtooka.net` não resolve. Não usar até voltar por endereço confiável
- [ ] FSI alemão: o Internet Archive tem itens com `publicdomain` (FSIGermanBasicCourse…); levantar unidades e entrar como aula longa, não card
- [x] Forvo e YouGlish fora do acervo (sem licença de republicação); o Forvo entra só ao vivo pela D-80, sem gravar o arquivo
- [ ] Estruturas gramaticais além do alemão (por regra ou pelo UD), chunks, velocidade de fala (palavras/s pelo áudio), dificuldade observada (W13)
- [ ] Passe de IA para classificar tema/registro e traduzir o que falta, gravado como `synthetic` (I-140)
- [ ] FLORES+ na tabela de avaliação (dataset com acesso por aceite no Hugging Face)
- [ ] Mover a mídia para um bucket se passar de ~10 GB no disco do magalu
- [ ] P2/P3/P4: Wikivoyage → W06, FSI/DLI (conferir edição), DRAL (conferir licença), MLS e VoxPopuli (B2+), OPUS por subcorpus licenciado
- [ ] CoVoST 2 / Common Voice: só com a conta do Caio, e sem servir o áudio enquanto os termos do MDC proibirem

## Ciclos (implementar → criticar → refinar)

### Ciclo 1
- Implementei o importador FLEURS e o carregador; a primeira carga no Postgres local rejeitou as 404 linhas. Crítica: o lote não trazia `norm`, e o validador (`checkSentence`) fez o certo ao recusar. Refino: o importador grava `norm` com a mesma normalização do id.
- Estruturas do alemão por regex marcaram "gehören" como Perfekt e "zu den besten" como zu-infinitivo. Refino: Perfekt aceita também particípio antes do auxiliar (oração subordinada) e exclui gegen/genug; zu-infinitivo exclui artigo depois de "zu". Continua marcado como estimativa.

### Ciclo 2
- A matriz somava `sum(DISTINCT duration_ms)`, que junta durações iguais de gravações diferentes, e explodia linhas ao cruzar lemas e estruturas. Refino: CTE por frase com `LATERAL` para traduções e gravações, contagem distinta de lemas e estruturas em subconsulta.
- O mp3 do ffmpeg muda de bytes conforme a versão (metadados), e o sha é o id do arquivo. Refino: `-map_metadata -1 -fflags +bitexact`, e o carregador recusa substituir um arquivo publicado com sha diferente.

## Bases estudadas

- [INSPIRADO EM: kiwipiepy, https://github.com/bab2min/kiwipiepy, LGPL-3.0] morfemas e tags Sejong do coreano; usado só no pipeline offline, não vai para a página.
- [INSPIRADO EM: PyThaiNLP, https://github.com/PyThaiNLP/pythainlp, Apache-2.0] newmm + perceptron orchid_ud para palavra e UPOS do tailandês; o pacote já usa a lista TNC do mesmo projeto.
- [INSPIRADO EM: underthesea, https://github.com/undertheseanlp/underthesea, GPL-3.0] palavra e POS do vietnamita; ferramenta do pipeline, nada copiado para o app.
- [INSPIRADO EM: google/fleurs no Hugging Face, https://huggingface.co/datasets/google/fleurs, CC BY 4.0] layout `data/<código>/{train,dev,test}.tsv` + `audio/<split>.tar.gz`, colunas id, arquivo, transcrição, gênero.
- [INSPIRADO EM: Lingua Libre Help:Download_datasets, https://www.lingualibre.org/wiki/Help:Download_datasets, CC BY-SA] dump parado desde 2022; a página indica ler as categorias do Commons (PetScan, WikiapiJS), que é o que o importador faz pela API.

## Como rodar

```bash
# no magalu (ou qualquer máquina com rede para huggingface.co e commons.wikimedia.org, e ffmpeg)
psql "$DATABASE_URL" -f db/migrations/003_corpus.sql
python3 scripts/corpus/fleurs.py de --out ~/corpus-lotes/fleurs-de --splits train,dev
python3 scripts/corpus/lingualibre.py de --out ~/corpus-lotes/ll-de --top 5000
IDIOMAS_MEDIA_DIR=/home/ubuntu/idiomas-media node scripts/corpus/load.mjs ~/corpus-lotes/fleurs-de ~/corpus-lotes/ll-de
node scripts/corpus/report.mjs
```

Testes: `python3 -m unittest discover scripts/corpus -p 'test_*.py'`, `python3 -m unittest scripts/data/test_seg.py` (pula sem as bibliotecas) e `npm run check` (`server/corpus.test.ts`, `src/lib/corpus/corpus.test.ts`).

## Handoff

- **Arquivos:** `src/lib/corpus/{sources.json,sources.ts,types.ts,client.ts,corpus.test.ts}`, `src/data/lang/pack.ts` (+ teste), `src/views/{CorpusDictation,WordSheet,Listen}.tsx`, `server/{corpus.mjs,corpus.test.ts,static.mjs}`, `scripts/corpus/*`, `scripts/data/{seg.py,test_seg.py,extras.py,build_pack.py}`, `db/migrations/003_corpus.sql`, esta spec, D-78.
- **O que não foi feito:** ver as caixas abertas. A fatia ainda não está no ar até a corrida no magalu.
- **5 formas de falhar:** (1) Hugging Face ou Commons recusarem o magalu (limite de taxa, UA) e o lote sair parcial; (2) disco do magalu encher com o train do FLEURS (1,6 GB baixado, ~300 MB depois do mp3 para o alemão); (3) a heurística de nível marcar frase longa de Wikipedia como fácil ou difícil demais e o ditado frustrar; (4) o Artifact não alcançar `/api/corpus` (sem rede) e o Caio achar que sumiu; (5) licença do Commons mudar num arquivo já publicado.
- **3 pontos fracos e mitigação:** (a) FLEURS é frase longa e formal → filtro "Curtas" (≤ 12 palavras) por padrão e Tatoeba continua para A1–A2; (b) gramática só por regex no alemão → marcada como estimativa, o W13 corrige com desempenho; (c) API aberta sem token → só lê conteúdo aberto, sem dado do aluno.
- **Próximo passo exato:** Remote Control no Mac → ssh magalu → migration 003, `.env` com `IDIOMAS_MEDIA_DIR`, importar FLEURS e Lingua Libre do alemão, carregar, reiniciar o pm2, abrir Ouvir no site; e regerar ko/th/vi no Mac.
