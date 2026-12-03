# Idiomas

Plataforma pessoal para aprender até 25 idiomas até o **B1** (alemão rumo ao C1), publicada como **Artifact do claude.ai**. Ela usa a assinatura do Claude do próprio usuário, sem API e sem chave, e guarda os dados no banco privado do Artifact.

**App publicado:** https://claude.ai/artifact/2hz6NSeRahsasC4CzMDDsz

**Página no magalu:** https://idiomas.mnrs.com.br — o mesmo app, em localStorage, sem o banco do Artifact.

**Teste de ouvido (alemão):** https://idiomas.mnrs.com.br/audio/de/ — mp3 gerados uma vez. A prática está em `docs/audio-elevenlabs.md` (D-76).

**Voz humana (alemão):** caderno alemão em https://idiomas.mnrs.com.br/#ouvir — gravações do Tatoeba com a licença de cada autor. Prática em `docs/audio-humano.md` (D-77).

## Método

| Módulo | O que faz | Base |
|---|---|---|
| **Ler** | Textos gerados no nível i+1, com marcação de palavras desconhecidas, cobertura ao vivo (meta de 98%) e ajuste automático de dificuldade. Também há uma série narrativa contínua (narrow input). | Krashen; Hu e Nation (2000) |
| **Ouvir** | Podcasts gerados com duas vozes (IA, medicina, startups, viagem). As perguntas vêm antes da transcrição. Também registra escuta real (vídeos e podcasts). | Vandergrift; listening-first |
| **Cards** | Repetição espaçada com **FSRS-5**. Os cards nascem das palavras marcadas, do vocabulário dos episódios e dos erros do recast. | Ye et al., open-spaced-repetition |
| **Falar e escrever** | Output, com ditado para a fala, corrigido por recast: correção mínima, versão nativa e erros categorizados. | Swain; Lyster e Saito (2010) |
| **Progresso** | Cobertura por texto, lacunas por categoria de erro, retenção, escuta, ritmo e prova, além de uma análise do Claude. | |
| **Idiomas** | Atlas dos 25 idiomas em tiers, com estados **Foco**, **Manter** (só cards) e **Depois**. Avisa quando dois idiomas da mesma família estão em foco. | interferência L2–L3 |

## Stack

React 19 · TypeScript · Vite 8 · Tailwind CSS 4 · Motion, compilados num único HTML (`vite-plugin-singlefile`). A segmentação de palavras usa `Intl.Segmenter`, que funciona também para chinês, japonês e tailandês.

```
npm install
npm run dev      # local: sem o Claude e sem o banco, usa localStorage
npm run build    # gera dist/artifact.html, pronto para publicar como Artifact
```

### Capacidades do Artifact (lista canônica, D-37)
Toda publicação passa **exatamente** este objeto em `capabilities` (ele substitui o que estava guardado; faltou um item, a função some):

```json
{"db": {}, "user": {}, "sample": {}, "tts": {}, "dictation": {}, "downloads": true, "mcp": {"servers": [{"server": "host:claude_browser", "tools": ["preview_start", "get_page_text"]}, {"server": "idiomas", "tools": ["idiomas_ping", "idiomas_sync"]}]}}
```

| Capacidade | Para quê |
|---|---|
| `db` + `user` | dados privados por usuário em `data/users/<uid>/` |
| `sample` | o Claude gera textos, glosas, análises e recast |
| `tts` | voz (ler ouvindo, Ouvir) |
| `dictation` | ditado na fala, shadowing |
| `downloads` | exportar revisões (CSV do FSRS) e dados (JSON/CSV) como arquivo |
| `mcp` `host:claude_browser` (`preview_start`, `get_page_text`) | Ler › Textos reais › “Ler direto de um link” no app desktop do Claude |
| `mcp` `idiomas` (`idiomas_ping`, `idiomas_sync`) | Progresso › Sincronização: o progresso no Postgres do magalu, igual ao do site (W19, D-75). Conector personalizado com `https://idiomas.mnrs.com.br/mcp/<token>` |

Ao adicionar uma capacidade nova, atualize a D-37, esta tabela e o `CLAUDE.md` no mesmo PR.

### Dados (`data/users/<uid>/`)
```
global                       idiomas ativos, níveis, idioma atual
l-<lang>                     perfil do idioma (nível, série, lacunas, análise, ritmo)
l-<lang>/cards/<id>          cards FSRS
l-<lang>/days/<yyyy-mm-dd>   registro diário (revisões, leitura, escuta, output, tempo por aba)
l-<lang>/texts/<id>          leituras concluídas, com cobertura
l-<lang>/listen/<id>         escutas geradas e reais
l-<lang>/meta/lexicon        formas de palavras reconhecidas
l-<lang>/meta/current        leitura em andamento
```

`legacy/deutschwerk.html` guarda a primeira versão, só de alemão e em JS puro.
