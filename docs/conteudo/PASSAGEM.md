# Passagem de bastão: frente de conteúdo do RPG

Leia antes: [DECISOES.md](DECISOES.md) e a skill [criar-historia](../../.claude/skills/criar-historia/SKILL.md).

## Fatias

1. [x] **Pipeline de histórias em JSON** (05/12/2026): formato `historia/1`, compilador, validador, exportador, registro automático, portão `npm run conteudo`; a Madrugada na padaria migrada com prova de identidade; skills `criar-historia` e `migrar-historia`.
2. [x] **Falas e áudio** (05/12/2026): `src/lib/rpg/conteudo/falas.ts` lista as 727 falas do jogo; relatório `docs/conteudo/falas-e-audio.md` (`npm run conteudo:relatorio`): 116 com mp3, 0 com áudio pago perdido. Portão em pacote de dado: nenhuma fala com mp3 muda de texto; toda unidade em `ensina` tem chunk na fala. Padaria corrigida (2 unidades que a fala não ensinava saíram; chunks "Nur mit" e "um halb" no currículo). Skill `escrever-falas`. Ficaram 24 falas sem chunk nos pacotes em código (lista no relatório), consertar ao migrar cada um.
3. [x] **Revisão espaçada no enredo em dado** (05/12/2026): modelos de pedido, lembrança de procedência, pistas de sentido, grupos, perfis e agendas dos reencontros (#325) saíram do código para `src/data/rpg/revisao/de.json`, com validador (dica que entrega a resposta, NPC fora do elenco, perfil que nunca estaria disponível) e prova de identidade. Amostra de conteúdo: 6 termos da padaria (Salz, Lauge, Handschuh, Schürze, Rezept, Waage) viram pedido da Frau Hug. Skill `criar-reencontro`. Sem tocar em FSRS/schedule.
4. [x] **Arcos de enredo em dado** (05/12/2026): `arcos` no formato `historia/1` (capítulos com gancho e espera em dias jogados; capítulo não tem botão no Diário), validador de arco (capítulo inexistente, gancho faltando, história solta), exportador com ida e volta. `misterio-pao` migrado com prova de identidade; os 28 mp3 continuam tocando (portão de áudio).
5. [~] **Amostra: quest nova feita só pelo pipeline** (05/12/2026): capítulo 1 da carreira no café (#496, RPG-12), `src/data/rpg/historias/cafe-carreira.json`: Selin, Lena Vogt e Herr Kuhn reaproveitados, 1 NPC novo (Herr Fehrenbach), 4 nós, 16 passagens, 4 falas A0/B1, 2 unidades novas (`de.A1.cafe`, `de.A1.kasse`), nenhum áudio gerado. O portão pegou uma unidade sem chunk na primeira versão. **Esperando o sim do Caio** para os capítulos 2–4 (garçom: mesa, reclamação e conta dividida; gerente: escala e fornecedor; sócio: decidir o cardápio e o preço) e para escalar o pipeline a outras histórias.

## Próximo passo exato

Se o Caio aprovou a amostra do café: capítulo 2 (garçom) no mesmo JSON e um `arcos` ligando os capítulos (o 1 perde o `diario` e ganha o arco). Sem resposta: migrar `astronomo`, `solar` e `guia` (skill migrar-historia, sem risco, nenhuma fala muda) e criar `src/data/rpg/revisao/fr.json` com UM perfil de Saint-Claire como amostra (skill criar-reencontro).

## Pacotes TS ainda por migrar (elegíveis primeiro)

Profissões com o mesmo formato da padaria: `astronomo`, `solar`, `guia`; mistérios e histórias em arco (`historia-*`). Depois os que usam campos ainda fora do formato (vínculos, saudações, visitantes, cenas, coleções).
