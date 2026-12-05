# #426 · Missões de Saint-Claire no Diário

## Como reproduzir

Na raiz, com Node/Chromium disponíveis, sem conta/servidor de produção:

```sh
npm run dev -- --host 127.0.0.1 --port 5426 --strictPort
# Em outro terminal:
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node docs/evidencias/issue-426/jogar.mjs
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node docs/evidencias/issue-426/beta.mjs
```

O primeiro roteiro joga pelo fluxo real **Jogar → Aventura → Diário** na Cidade 2.5D, num Chromium headless em viewport de 390×844, escala 1 e toque. Perfis descartáveis A0 e B1, bloqueio de requisições externas. O segundo entra pelo Mundo (beta), WebGL por software (SwiftShader), e confirma abertura dos cinco cartões pelo botão Aventura, sem erro JavaScript. **Não** mede FPS físico ou retenção humana.

## Roteiros jogados

| Missão | A0 (glosa/assistida; contratempo + reparo) | B1 (outro final) |
|---|---|---|
| Douze petits pains | 2 pães por engano → recontar os 12 → confirmar com Marcel → porta-copo | Ler o comprovante → bistrô/Colette → ficha de receita |
| Le livre sous la pluie | Estante errada → voltar à ficha → Gaspard → devolver a Inès → marcador | Ler a ficha → arquivo/malote → planta dos canteiros |
| Les pots d’Odile | Exigir pote grande → condições justas → troca → lavanda | Aviso de trabalho → arrumar a feira → pote de mel |
| On change de lieu | Rascunhar cancelamento → conferir cartaz → escrever « sur la place » → Théo → ímã | Ler o cartaz → escrever « reste inchangé » → boletim → programação |
| Par ici, la sortie ! | Quai confundido com kiosque → voltar ao saguão → orientar → mapa de bolso | Ler a planta da Gare → acompanhar ao quiosque → suplemento |

- Dez partidas completas, dez finais, cinco contratempos e reparos reais; reload após reparo da entrega recupera cartão **Em andamento**.
- No mesmo desafio de confirmação de quantidade, A0 mostra glosa automaticamente e usa o primeiro degrau de ajuda; B1 não consulta tradução. Um erro de leitura B1, seguido de voltar/reabrir, mantém a evidência assistida.
- Em cada perfil, os cinco desfechos reaparecem em **Pessoas** com a frase e glosa correspondentes; as recompensas aparecem no inventário global.
- Cinco Runs em `l-fr/rpg/quests/<id>`, seis eventos W01 franceses por perfil (incluindo a escrita digitada), nenhum `roleplay_turn` alemão. As chaves alemãs de controle permanecem intactas com o caderno alemão em espera. O teste de save também verifica zero escritas em `l-de/…` ao completar as cinco, com perfil e Run alemães preexistentes.
- O perfil alemão, aberto separadamente, exibe exatamente dez cartões de Freiburg e nenhum de Saint-Claire. Sem overflow horizontal na janela, sem erro de página. [Roteiros e asserções](roteiros.json).

## Capturas

Todas são PNG de 390×844 (sem montagem); há cópia dos arquivos na pasta da missão-mãe [issue-424/missoes](../issue-424/missoes/).

| Tela | Arquivo |
|---|---|
| Entrega — reparar a quantidade | [ms-fr-entrega.png](ms-fr-entrega.png) |
| Investigação — reparar a busca | [ms-fr-investigacao.png](ms-fr-investigacao.png) |
| Troca — reparar a proposta | [ms-fr-troca.png](ms-fr-troca.png) |
| Rádio — reparar o rascunho | [ms-fr-radio.png](ms-fr-radio.png) |
| Gare — reparar a direção | [ms-fr-perdido.png](ms-fr-perdido.png) |
| Confirmação de quantidade em A0, glosa e ajuda | [desafio-a0.png](desafio-a0.png) |
| A mesma confirmação em B1 | [desafio-b1.png](desafio-b1.png) |
| Os cinco cartões concluídos juntos | [diario-concluidas.png](diario-concluidas.png) |
| Lembranças em Pessoas | [memorias.png](memorias.png) |

![Diário concluído](diario-concluidas.png)

A escrita é uma lacuna controlada, não correção de produção livre; a alternativa de modelos fica disponível com ajuda. A seleção de falas é reconhecimento, não avaliação de pronúncia. A glosa inicial A0 é contabilizada como assistência. Não foi usado servidor de IA, reconhecimento de voz ou serviço de transmissão real. O uso do elenco da #425 e a travessia da #427 no conjunto integrado aguardam a revisão t4; a memória narrativa em `rpg/bonds` foi verificada aqui.

## Check final

`npm run check && npm run build` verdes: **175 arquivos, 2.211 testes aprovados, 3 ignorados, 0 falhas**. Tipagem e lint aprovados. HTML do site: 4.919.835 bytes; Artifact gerado apenas localmente: 10.486.960 bytes (< 16.000.000). [Log da validação](check-build.txt).

## Regressão da revisão automática do PR

Roteiro adicional [revisao.mjs](revisao.mjs), com Chromium em desktop 1280×720, SwiftShader por software e perfis locais alemães descartáveis:

```sh
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node docs/evidencias/issue-426/revisao.mjs
```

- **4810947535:** partir do Mundo (beta), abrir Pistas e Bolsa → Diário completo → Cidade, dizer o nome, fazer um favor e entregar o último morango a Herr Ruf. Fechar a janela, **sem reload**, e conversar com Hannah Becker na praça. A nova gravação mantém a memória íntegra de Ruf e a Bolsa inalterada, adicionando o encontro com Hannah.
- **4810947540:** revelar tradução ou transcrição da escuta, voltar à lista, reabrir e acertar: o Run deve usar a aresta assistida e o evento registrar evidência assistida. Errar duas vezes com uma reabertura após cada erro: três tentativas no evento e gêmea assistida. Errar e seguir pela tradução do painel: duas tentativas. Uma leitura sem ajuda nem erro permanece independente.

Os quatro cenários passaram, sem erro JS. O smoke francês pelo beta também passou novamente. O roteiro lê os saves efetivamente gravados, além de percorrer os controles da UI. As marcas do palco duram enquanto o painel do lugar está aberto; não representam um novo contrato de save para a história 3D. Nenhuma mudança em NPCs, rotinas ou conteúdo autoral francês.

**Verificação final após a correção:** 37/37 testes unitários direcionados; `npm run check && npm run build` verdes (175 arquivos, 2.211 passaram, 3 ignorados, 0 falhas). Site: 4.920.151 bytes, Artifact: 10.487.276 bytes (< 16 MB), gerado apenas localmente. [Log da revisão](revisao-check-build.txt).

### Revisão de presença — 4811076772

O teste de regressão em `src/lib/world/presence.test.ts` reproduziu três duplicações de moradores do roteiro na feira: Frau Sommer (dias úteis, 12h30–13h15), Herr Brandt (segunda, 09h–13h; sábado, 11h15–12h15). O corpo fixo está cadastrado e visível segundo `residentAt`, mas o mesmo ID também aparecia em `presentes`. A exclusão por lugar em `staticEquivalents` agora mantém somente a representação do roteiro na Münsterplatz. Foram acrescentados testes das margens de horário e controles para oficina, antiquário e Weinstube, onde as vagas dinâmicas permanecem elegíveis. Sem mudança de fichas, rotinas ou conteúdo das missões.

**Verificação:** três regressões reproduzidas antes da correção, 41/41 testes direcionados verdes depois. `npm run check && npm run build` verdes (175 arquivos, **2.217 testes passaram, 3 ignorados, 0 falhas**; tipagem e lint aprovados). Site: 4.920.215 bytes; Artifact local: 10.487.340 bytes. [Log desta rodada](revisao-presenca-check-build.txt). As capturas e os roteiros das missões permanecem os da entrega original; nesta rodada a regressão de presença é verificada por teste unitário da planta e da fonte canônica, sem novo ensaio de FPS/renderização.
