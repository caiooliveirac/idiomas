# Áudio ElevenLabs — prática (D-76)

A D-75 é outra decisão: a W19, fonte única de progresso no Postgres, aprovada pelo Caio. Este arquivo não a implementa. Desde a D-79 existe o catálogo de vozes por idioma (`src/data/voices.json`, escolha em Progresso); não há chave no servidor nem cache em `bridge_audio`. O que está aqui é o lote que dá para ouvir hoje.

O mp3 entra no git e o site só o entrega. A página, o Artifact e o servidor não chamam a ElevenLabs. Gerar de novo a cada toque estoura a conta; o arquivo publicado é o cache.

O teste de ouvido em alemão está em `audio/de/` e abre em https://idiomas.mnrs.com.br/audio/de/ .

## O que a conta é

Medido em 2026-12-03 com `account_get_usage` no MCP oficial. Plano **pay as you go**, não o Creator. Não conte com 121 minutos. Overage 0, `voice_limit` 3, nenhuma voz própria em uso. Teto do período: 19953 caracteres.

O contador andou 221 → 766, os 545 caracteres das nove frases. Em cada clipe o campo `credits` veio igual ao número de caracteres: 1 crédito por caractere neste `eleven_v4`. A leitura feita no mesmo segundo em que o lote terminou ainda dizia 551; um minuto depois, sem gerar nada, dizia 766. A leitura imediata atrasa. O teto é o `character_count` já assentado.

A ferramenta tinha estimado a primeira frase em cerca de 2 centavos de dólar. Nesse preço, o lote de 545 créditos fica na casa dos 20 centavos. O número que trava a próxima corrida é o contador, não essa conta.

Uma segunda corrida, com os nove arquivos já no disco, imprimiu `créditos-deste-run 0`.

O script recusa o texto que falta se ele passar do teto menos 500 caracteres. O manifesto guarda `credits`, `bytes` e `sha256`. Esses números é que valem.

| Clipe | Voz | Caracteres | Duração |
|---|---|---:|---:|
| 01-wohnung | Alexander | 59 | 3,4 s |
| 02-strasse | Alexander | 70 | 4,4 s |
| 03-krankenhaus | Alexander | 67 | 4,0 s |
| 04-patient | Alexander | 66 | 4,0 s |
| 05-update | Alexander | 68 | 3,9 s |
| 06-morgen | Alexander | 36 | 2,6 s |
| 07-schwindlig | Leonie | 66 | 3,9 s |
| 08-kopf | Alexander | 48 | 3,1 s |
| 09-beides | Leonie | 65 | 4,5 s |

Cerca de 34 segundos, mono, 44,1 kHz, mp3. Dois clipes com a mesma duração não são o mesmo arquivo: o `sha256` do manifesto distingue.

## Como gerar

No Mac, com o Grok já autorizado no MCP (`grok mcp login elevenlabs`, URL `https://api.elevenlabs.io/v1/mcp`). O script lê o token em `~/.grok/mcp_credentials.json` e não imprime token, refresh nem URL.

```bash
node scripts/audio/generate.mjs audio/de/manifest.json
```

Para uma frase nova: acrescentar um item em `clips` (`id`, `file`, `voice`, `scene`, `de`, `pt`) **sem** `generation_id`, e rodar o comando. Arquivo que já existe não é gerado de novo. `generations_count` está fixo em 1: o padrão da ferramenta devolve duas tomadas e cobra as duas.

O `flow_id` deste lote é `22mDiyMMi4E3MUnzCRh0`. Reuse. Um `estimate_only` já cria fluxo; não use isso como “prévia grátis” de um fluxo novo. O script não cria fluxo: se o `flow_id` sumir, ele para.

A geração é assíncrona. O script grava o `generation_id` no manifesto antes de baixar. O link assinado expira em cerca de duas horas; o download é na mesma corrida. Se a corrida cair no meio, rode de novo: ele retoma pelo id e **não** pede outra geração. Se o link já expirou, pare e olhe o fluxo. Apagar o `generation_id` é a decisão explícita de pagar de novo.

Token vencido (uma hora): `grok mcp login elevenlabs` e rode outra vez. Não crie chave de API. Isso continua exigindo um sim explícito do Caio, e a chave não entra no git, no HTML nem na memória.

## Voz e modelo

“Nativa” aqui quer dizer voz do catálogo com rótulo de idioma `de`, categoria `high_quality`. Não é uma voz inglesa falando alemão.

| Papel | Voz | id |
|---|---|---|
| Narração | Alexander Stein – Prime E-Learning Voice | `Seca2SXp7hIZ3wdrjhWc` |
| Segunda voz | Leonie | `uvysWDLbKpA4XvpD3GI6` |

Uma voz por papel, no idioma inteiro, até uma troca consciente. A troca é um arquivo novo, não um replace.

O modelo deste lote é `eleven_v4` (o atual de ponta; o e-learning estável é o `eleven_multilingual_v2`). Não gere os dois para a mesma frase. Se o `v4` soar atuado demais, um arquivo com outro nome no `eleven_multilingual_v2`. O script só aceita esses dois ids.

O áudio humano licenciado do Tatoeba continua preferível quando a frase existir. Esse lote é o D-77 (`docs/audio-humano.md`), arquivo à parte. O branch local `audio-tatoeba` não entra e não deve ser publicado.

## Publicar

`server/static.mjs` só entrega `/audio/<idioma>/…` terminado em `.mp3`, `.html` ou `.json`. Qualquer outro caminho em `/audio/` responde 404, inclusive `..`. O mp3 sai como `audio/mpeg`. HTML e JSON não ficam em cache; o mp3 fica um dia (`max-age=86400`). O nome do arquivo é a chave: não substitua um mp3 já publicado, porque a Cloudflare pode guardar o antigo até o prazo. Correção = outro nome.

O promote da `main` leva o arquivo. Não há rota nova no nginx. A página de ouvido é estática e lê o `manifest.json` do mesmo diretório. O texto começa fechado.

Conferir no ar, sem confiar na tela:

```bash
curl -fsS -D - -o /tmp/de-01.mp3 https://idiomas.mnrs.com.br/audio/de/eleven/01-wohnung.mp3
shasum -a 256 /tmp/de-01.mp3   # igual ao sha256 do manifesto
```

O corpo tem de ser mp3 (`ID3` no começo), não o HTML do app. `/health` continua `ok`.

## O que não fazer

- Não chamar a API no HTML, no Artifact ou num `fetch` do navegador. O Artifact não alcança este host (D-01) e segue com o `tts` dele.
- Não usar o Scribe como nota de pronúncia. A nota continua sendo o que o reconhecedor entendeu (D-12).
- Não entregar o estado da missão a um agente da ElevenLabs (D-02).
- Não regerar áudio que já está no git.
- Não gravar no manifesto URL de fluxo, URL assinada ou `oobCode`.
- Não cadastrar `MAGALU_*` no GitHub por causa disto. O promote já está no servidor.
- Não escrever este mp3 na ponte do Postgres. `bridge_audio` é outro depósito; este teste é arquivo estático. Ligar os dois por hash da frase fica para quando houver frase repetida de verdade.
- Não misturar este lote com o branch `audio-tatoeba`.

## Voltar atrás

Revert do commit na `main`, ou `labctl rollback idiomas`. Os dois desfazem a página e os mp3. Não apagam o que a ElevenLabs já cobrou.

## Voz ao vivo pelo servidor (D-90, desde 2026-12-04)

Desde a D-90 o site também gera na hora: `GET /api/tts?lang=de&v=<voice_id>&t=<frase>` devolve o mp3 e guarda o arquivo. A mesma frase com a mesma voz e o mesmo modelo nunca é paga duas vezes. O lote acima continua valendo para o teste de ouvido.

Ligar no magalu (o Caio, no terminal do servidor; a chave não passa pelo chat):

```bash
cd /home/ubuntu/idiomas
read -rsp 'Chave ElevenLabs: ' K && echo "ELEVENLABS_API_KEY=$K" >> .env && unset K
grep -q '^IDIOMAS_MEDIA_DIR=' .env || echo 'IDIOMAS_MEDIA_DIR=/dados/media' >> .env
# opcionais: ELEVENLABS_DAILY_CHARS=20000  ELEVENLABS_MONTHLY_CHARS=200000  ELEVENLABS_MODEL=eleven_v4
pm2 restart idiomas --update-env
curl -fsS http://127.0.0.1:3160/api/tts/status   # {"on":true,...}
```

A chave pode ser restrita no painel da ElevenLabs a "Text to Speech" e com limite de créditos próprio; o teto do servidor é a segunda trava.

Vozes da biblioteca (o elenco dos moradores) podem precisar estar em **My Voices** da conta para a API aceitar. Se a primeira fala de um morador voltar `voice_not_found`, adicione a voz pela biblioteca (o nome está em `src/data/voices.json`, campo `cast`) e toque de novo. A página cai na voz do sistema enquanto isso.

Onde ver o gasto: `/api/tts/status` mostra os caracteres pagos no dia e no mês. O cabeçalho `x-tts-cache: hit|miss` de cada resposta diz se a frase saiu do disco.

## Falas dirigidas dos moradores (D-90, adendo de 2026-12-04)

Roteiro em `audio/de/npc/script.json`: cada fala tem `npc` (papel ou missão), `sit` (greet, done, richtig, falsch, tschuess, notfall, feilschen, kampf, sieg), `say` (o texto com as tags de direção do `eleven_v4`, como `[nervous]`, `[sighs]`, `[whispers]`, `[shouting]`) e `de` (o que a tela mostra, igual ao `say` sem as tags; um teste confere). A voz sai de `voices.json` (`npcs`, `npcAlias`) e o humor das falas montadas na hora de `npcMood`. O v4 não tem `style` nem speaker boost; a estabilidade fica em 0,4 para as tags agirem.

Gerar o que falta (no magalu, onde a chave está): `node scripts/audio/direct.mjs audio/de/npc/script.json --dry` e depois sem `--dry`. Fala com `sha256` não é gerada de novo; correção é id novo. O primeiro lote (37 falas, 3.311 caracteres, 12 moradores) saiu em 2026-12-04 sem falha e sem precisar adicionar voz da biblioteca.

A chave atual não tem a permissão `user_read`, então `/v1/user/subscription` é recusado. Ao trocar a chave, marque essa permissão para conseguir ler o saldo.

## Conversa no antiquário de Freiburg

No site, a conversa com Herr Brandt aceita texto e turnos de microfone de até 12 segundos. O jogador pode cancelar antes do envio. O navegador normaliza a gravação para PCM mono a 16 kHz. `POST /api/feira/voz` envia o turno ao Scribe v2 em alemão e devolve a transcrição. A autenticação usa o mesmo token do aparelho de `/api/sync`. O site aplica o login do Access. O Artifact, o uso offline e as falhas de transcrição oferecem a mesma conversa por escrito. A resposta usa o repertório autoral do personagem, o assunto, o nível e o desfecho salvo. O áudio de saída segue o cache de D-90. Apenas o assunto da conversa é lembrado pelo jogo.

O servidor usa `ELEVENLABS_API_KEY` e `IDIOMAS_MEDIA_DIR`. `ELEVENLABS_STT_DAILY_SECONDS` e `ELEVENLABS_STT_MONTHLY_SECONDS` aceitam limites inteiros (300 e 1.800 por padrão). Zero desliga a transcrição. O limite abrange todos os jogadores. Há um pedido em trânsito e até oito tentativas por minuto no processo. A duração vem do tamanho do PCM. Antes de enviar o turno, o servidor grava os segundos arredondados para cima em `feira-voz/uso.json`, com os períodos em UTC. Uma falha posterior ao envio continua consumindo essa reserva. O arquivo guarda apenas períodos e contadores. A gravação é processada pela ElevenLabs conforme as condições da conta. Os tetos do app não medem a franquia comercial. A consulta sem geração à assinatura em 04/12/2026 retornou HTTP 401 (`missing_permissions`). Confirmar acesso do Scribe e latência em sessão autorizada continua pendente. [Transcrição no Scribe](https://elevenlabs.io/docs/api-reference/speech-to-text/convert), [consulta à assinatura](https://elevenlabs.io/docs/api-reference/user/subscription/get/).
