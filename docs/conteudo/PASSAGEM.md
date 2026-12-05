# Passagem de bastão: frente de conteúdo do RPG

Leia antes: [DECISOES.md](DECISOES.md) e a skill [criar-historia](../../.claude/skills/criar-historia/SKILL.md).

## Fatias

1. [x] **Pipeline de histórias em JSON** (05/12/2026): formato `historia/1`, compilador, validador, exportador, registro automático, portão `npm run conteudo`; a Madrugada na padaria migrada com prova de identidade; skills `criar-historia` e `migrar-historia`.
2. [ ] **Falas e áudio**: relatório das falas que já têm mp3 (reaproveitar) e das que não têm; checagem de chunk da unidade dentro da fala (regra 2 de `docs/rpg-arquiteto-falas.md`) no validador; skill `escrever-falas`.
3. [ ] **Revisão espaçada no enredo**: termos que cada história ensina viram itens de revisão em JSON, ligados aos reencontros que já existem (`src/lib/rpg/revisao/`, #325). Sem novo SRS: a nota sai por `rateCard` (D-43 se tocar FSRS/schedule).
4. [ ] **Arcos de enredo em JSON**: `arcos` no formato (CT-08), migrar `misterio-pao` como modelo.
5. [ ] **Uma quest nova feita só pelo pipeline**, como amostra para o sim do Caio antes de escalar (candidatas já previstas: #496 carreira do café, #495 encomendas entre moradores, #424 Saint-Claire).

## Próximo passo exato

Fatia 2: em `src/lib/rpg/conteudo/`, criar `audio.ts` que cruza o texto de cada fala (A0/B1) com os mp3 já gerados (descobrir onde: `grep -rn "mp3" src/lib/voices.ts server/*.mjs docs/audio-elevenlabs.md`) e um teste que imprime a cobertura por pacote. Depois a checagem de chunk no `validar.ts`.

## Pacotes TS ainda por migrar (elegíveis primeiro)

Profissões com o mesmo formato da padaria: `astronomo`, `solar`, `guia`. Depois os que usam campos ainda fora do formato (vínculos, arcos, festivais, cenas).
