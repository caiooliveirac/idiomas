# Conversa por voz com NPCs (D-93)

O NPC âncora conversa de verdade, por voz ou texto, no site. O jogador toca em **Conversar** no balão do NPC.

## Como funciona

1. A página pergunta `/api/convai/status`: quais NPCs têm persona e voz, e quantos minutos restam hoje.
2. Ao começar, `POST /api/convai/start` reserva até 5 min, monta as variáveis da persona (persona, fatos, histórias, opiniões, propostas, conhecidos, limites, memória, cena, tarefa, regras do nível, abertura) e devolve a URL assinada.
3. O navegador abre o agente pelo SDK (`dist/vendor/elevenlabs.js`, carregado só nessa hora). Voz: microfone com interrupção natural; texto: mesma conversa sem áudio.
4. Ao sair, `POST /api/convai/end`; o servidor busca a análise, devolve o tempo não usado, grava memória e o registro editorial.

## Persona (`src/data/personas.json`)

Comece pela atividade, não pelo adjetivo (direção criativa, item 3). Cada NPC precisa de:

- **papel e lugar** que o jogador consiga achar no mapa sempre no mesmo ponto;
- **jeito de falar** concreto (ritmo, tiques, registro Sie/du, cor regional com parcimônia);
- **fatos com fonte e data** (`sabe`); o agente não pode afirmar fato real fora dessa lista;
- **histórias** (`conta`) marcadas como ficção do jogo quando forem;
- **opiniões** com alguma graça, que deem vontade de voltar;
- **propostas** que liguem a conversa a uma atividade do jogo (só propõe: o motor decide);
- **aberturas** de primeira vez e de volta, variadas, que já digam algo. Nada de "Hallo, wie geht's?".

Cada abertura passa pelo verificador no teste (`server/convai.test.ts`).

## O que reprova uma conversa

| Vício | Exemplo |
|---|---|
| pergunta genérica no fim | "Kann ich Ihnen sonst noch helfen?" |
| saudação repetida | "Guten Tag!" no meio da conversa |
| elogio de professor | "Sehr gut! Du sprichst toll Deutsch." |
| fala de professor | falar de gramática, vocabulário, nível, aprender |
| menciona IA | "Ich bin nur eine KI" |
| longa para o nível | A1 com mais de ~18 palavras por turno |
| várias perguntas | duas perguntas de verdade no mesmo turno |
| idioma errado | resposta em português ou inglês |
| frase repetida | a mesma frase duas vezes |

Além disso, cada conversa real é julgada pelos 5 critérios do agente (ver D-93).

## Rodar no magalu

```sh
# criar ou atualizar os agentes (de, fr) e gravar $IDIOMAS_MEDIA_DIR/convai/agents.json
node scripts/audio/convai_setup.mjs --env /home/ubuntu/idiomas/.env
# avaliação editorial: testes simulados por NPC × nível × cenário
node scripts/audio/convai_eval.mjs de --env /home/ubuntu/idiomas/.env
```

Variáveis opcionais no `.env`: `ELEVENLABS_AGENT_LLM` (padrão `claude-haiku-4-5`), `ELEVENLABS_AGENT_TTS` (padrão `eleven_v4_turbo`), `ELEVENLABS_CONVAI_DAY_MIN` (20), `ELEVENLABS_CONVAI_MONTH_MIN` (300), `ELEVENLABS_CONVAI_SESSION_SEC` (300).

## Ler o que aconteceu

`$IDIOMAS_MEDIA_DIR/convai/log/<AAAA-MM>.jsonl`: uma linha por conversa, com transcrição, resumo, critérios, vícios, duração e se houve ajuda. Leia as conversas; a nota não substitui a leitura.

## Conversa guiada (sem ElevenLabs)

Vale quando o crédito da ElevenLabs acaba, no Artifact (que não alcança o servidor) e para NPC que ainda não tem agente. Fica em `src/lib/speech/guided.ts` e abre no mesmo painel (`Talk.tsx`, botão "Conversa guiada"; sem agente, abre direto).

- O NPC só diz o que a persona tem: fatos com fonte (`sabe`), opiniões (`opina`), o dia contado por ele mesmo (`dia`, com `diaPt`), propostas (`propoe`, sem a nota de mecânica entre parênteses) e histórias em primeira pessoa (`historias`, cada uma com a tradução). `rotina` e `conta` continuam como notas para o agente; o agente também recebe as `historias`.
- Rotina e histórias trazem legenda em português; no A1/A2 o botão "Legenda em português" aparece assim que a primeira legenda chega, e usá-lo conta como ajuda.
- O jogador toca perguntas no idioma-alvo (glosa em português no título) ou digita. Sem IA, o texto livre acha na persona a fala com mais palavras em comum. Se o jogador escreve em português, o NPC pede o idioma-alvo com gentileza. Quando o material acaba, o NPC diz que não sabe e indica quem saberia, sem inventar.
- No Artifact, o texto livre vai para a IA da página com a mesma persona e os mesmos limites (`aiPrompt`), e a resposta traz a legenda em português. A fala nunca dá item, euro ou XP.
- "Mais devagar" repete a última fala a 0,75 e conta como ajuda. O evento é `roleplay_turn`, com `src: 'mundo-conversa-guiada'`: modalidade `read` quando o jogador só tocou nas perguntas, `write` quando digitou.
- Erro de cota, crédito ou 401/402/429 da conversa por voz mostra "A voz da conversa está sem crédito agora" e oferece a guiada.

## Cobertura

Todo NPC dos packs (`PACKS`), menos a mãe do jogador, que fala português, tem persona, voz fixa e abertura curta. O teste fica em `guided.test.ts`. As falas dos packs com NPC entram no roteiro `audio/<xx>/npc/script.json` com a chave `<pack>/<id>/<faixa>`. `voices.test.ts` confere se o texto bate com o pack. Se uma thread mudar uma fala, o teste falha até alguém dirigi-la de novo. Ficam sem voz a leitura e a narração em terceira pessoa. Uma fala no formato «Nome: „…“» diz só o trecho entre aspas.
