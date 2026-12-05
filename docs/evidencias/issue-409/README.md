# #409 · Gente e conversa (t2 de #391)

As cinco novas missões autorais foram implementadas no mesmo pacote e motor da t1. O Diário tem dez cartões, agrupados em **Afazeres e ofícios** e **Gente e conversa**. Todos os enredos são ficcionais, ambientados em Freiburg; a navegação pelo Schwabentor, Gerberau, Augustinerplatz e Münsterplatz é textual, com lugares reais e um mapa de bolso curado (não um serviço de rotas nem uma placa oficial).

## Reprodução

Na raiz do repositório:

```sh
npm run dev -- --host 127.0.0.1 --port 5409 --strictPort
# Em outro terminal:
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node docs/evidencias/issue-409/capturar.mjs
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node docs/evidencias/issue-409/medir-leve.mjs
```

O roteiro usa o app real (caderno alemão → **Jogar → Aventura → Diário → Missões de Freiburg**), em perfis descartáveis de localStorage, com a rede externa bloqueada. Importa as definições apenas para localizar os controles e as respostas esperadas; não injeta Run/inventário, não chama o motor para avançar no navegador. O relatório [roteiros.json](roteiros.json) contém as passagens, evidências e recompensas efetivadas. Em caso de exceção, grava relatório parcial com erro fatal em vez de declarar sucesso.

## Capturas

- [10/10 concluídas no Diário](diario-10-concluidas.png), [grupo Gente e conversa: 5/5](diario-gente-concluidas.png) e [cartão do segredo na parte final do grupo](diario-gente-final.png). O [filtro a 320 px](diario-filtro-320.png) deixa as cinco missões novas acessíveis sem rolar pelas cinco anteriores.
- [Dez contratempos com reparo](../issue-391/README.md): cinco PNGs novos e cinco da t1 recapturados com a microcopy revisada, em 390 × 844.
- [Empréstimo B1](ms-vizinho-emprestar-b1.png), [Oskar lembra o trabalho a dois](ms-vizinho-fim-juntos-memoria.png).
- [Tasse/Tasche em A0, tradução e feedback](ms-malentendido-a0-par.png): foi marcada uma resposta errada, houve feedback e o acerto corrigiu o mal-entendido.
- [Pedido de direção B1](ms-perdido-perguntar-b1.png), [gratidão de Sana por caminhar junto](ms-perdido-fim-acompanhada-memoria.png).
- [Acordo de horário do Hoffest em B1](ms-festa-combinar-b1.png), [Milo se lembra do encontro](ms-festa-fim-adivinhas-memoria.png).
- Segredo: [contar (Ida)](ms-segredo-fim-contar-memoria.png), [guardar (Elke)](ms-segredo-fim-guardar-memoria.png), [devolver (Elke)](ms-segredo-fim-devolver-memoria.png), [raposinha e demais presentes na Bolsa](ms-segredo-bolsa.png).

## Testes e enumeração

```sh
npx vitest run src/lib/rpg/packs/missoes/missoes.test.ts src/views/rpg/Missoes.test.ts
```

**101 testes passaram, 2 arquivos.** Após o check integral detectar colisão de sobrenome com a moradora procedural, o nome da nova vizinha foi corrigido para Marlene Hager (ID preservado). A revalidação focada incluindo `src/lib/rpg/moradores.test.ts` passou: 107 testes, 3 arquivos. Os testes da t1 agora percorrem as dez: `validate` em A0 e B1, todos os caminhos simples com o motor real, checkpoints e abandono preservando estado, JSON de Run/inventário e replay da mesma operação, procedência de item, fatos, NPCs, cinco ajudas, currículo, gêmeas assistidas. Há cinco testes específicos da t2 (empréstimo e perda do carrinho, o par linguístico, a praça errada e a volta, quem participa do Hoffest, as três memórias do segredo) e um teste do agrupamento sem mistura entre os 25 idiomas.

| Missão | Estados (validador, base) | Contextos | Caminhos simples base | Caminhos com contextos |
|---|---:|---:|---:|---:|
| Entrega | 14 | 1 | 8 | 8 |
| Investigação | 20 | 2 | 8 | 18 |
| Encomenda | 36 | 1 | 12 | 12 |
| Troca | 20 | 1 | 14 | 14 |
| Emprego | 11 | 1 | 8 | 8 |
| Vizinho | 26 | 1 | 26 | 26 |
| Mal-entendido | 6 | 1 | 4 | 4 |
| Perdido | 13 | 1 | 8 | 8 |
| Festa | 14 | 1 | 8 | 8 |
| Segredo | 27 | 1 | 32 | 32 |
| **Total** | **187** | | **128** | **138** |

**Zero erros** nos validadores. Os números são somas dos estados alcançáveis da base, não o número total das explorações com falhas injetadas. 130 sequências distintas (as oito básicas da investigação repetem-se no contexto de skill; o atalho de Investigação 1 acrescenta duas sequências (com e sem contratempo)). Nas cinco novas, 86 estados base e 78 sequências; todos os 12 finais são alcançáveis sem skill, evento ou companheiro. A busca do validador inclui recuperação do checkpoint, abandono, NPC ausente e perda de item não protegido. O enumerador de caminhos simples testa as reparações narrativas sem reset.

No navegador, **17 finais distintos**: 10 A0 com ajuda (as dez missões; dez contratempos e dez reloads após reparo), 7 B1 (os demais desfechos das cinco novas: seis desafios independentes, uma devolução sem desafio/evidência). A confusão de idioma também foi reparada em B1. Verificados 12/12 finais novos, saldo A0 de 8 €, recompensa/procedência persistidas e visíveis em Bolsa, memória persistida e fala visível em Pessoas, estado/caminho no cartão e reabertura sem duplicar o pagamento. Os três finais do segredo são exclusivos por perfil e devolvem a caixa, só guardar concede a raposinha. Nada de evidência pela mera devolução. A contagem total continua 10 em ambos os filtros.

O Diário, filtros, escolhas, desafios e instruções de reparo não tiveram overflow horizontal no container nas larguras 390/360/320 px. O caderno francês não recebeu os cartões; o teste puro cobre os 25. Zero exceções JS no roteiro final. Uma execução intermediária perdeu a sessão Chromium no reload da rota B1; a bateria passou isolando um processo por perfil, mantendo a recarga em todas as dez rotas A0. A síntese de voz do sistema falhou no headless (toast em algumas capturas B1); o texto e tradução funcionaram. A seleção automatizada da resposta verifica o fluxo e a classificação da evidência, não competência humana.

## Sonda do modo Leve no container

[leve.json](leve.json): mesma sonda isolada do motor 3D legado da t1; 390 × 844, DPR 1, touch, 4 núcleos lógicos anunciados; qualidade Leve, sem sombras/pós-processamento. **23 quadros em 6.002 ms = 3,83 FPS**, p95 de intervalos = **1.270,9 ms** nessa amostra curta e irregular. Recursos de /world/ bem-sucedidos na sonda: **2.259.291 bytes**; kit total em disco: **3.313.408 bytes**, igual à t1. Zero assets 3D novos.

SwiftShader/ANGLE Vulkan, **renderização por software e nenhum dispositivo físico**; não equivale a medir FPS em Android e não aprova a meta de 30 FPS. As 17 rotas jogáveis usaram o fallback 2.5D do produto. Sem alteração em motor de quest, validador, Diretor de Mundo, código 3D, agendador ou contratos protegidos (D-43). Sem publicação, teste online de voz ou revisão nativa; essas provas ficam fora do recorte local.

## Portão final

`npm run check && npm run build` — **exit 0** no código do commit `4be8eb6`. TypeScript e oxlint verdes; Vitest **138/138 arquivos, 1.783 testes passaram, 3 pulados** (96,31 s). Vite compilou 799 módulos em 9,10 s. [Log da execução](check-build.txt).

- `dist/index.html`: 3.810.218 bytes (1.205,64 kB gzip; +1,50% em bytes em relação à t1).
- `dist/artifact.html`: 9.377.344 bytes (+0,60% em relação à t1; abaixo do teto de 16 MB).
- `dist/sw.js`: 15.709 bytes (inalterado em tamanho).
- `git diff --check` verde. Dez PNGs em issue-391, 15 complementares aqui, todos abaixo de 160 KB (bytes decimais).

O primeiro check integral acusou o sobrenome reservado Dold; o conteúdo foi corrigido sem mexer no gerador nem em testes preexistentes de moradores. O portão foi repetido após a correção e as capturas foram refeitas com o nome final.
