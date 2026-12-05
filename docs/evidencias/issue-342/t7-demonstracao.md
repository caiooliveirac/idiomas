# t7 · Costura criativa do Diretor (#376)

A demonstração completa e os scripts de reprodução estão em [evidências #376](../issue-376/README.md). Esta é a trilha resumida da missão. Sem publicação/deploy, navegador local.

## Duas rotas de um mesmo encontro

Semente **costura-5**, 07/12/2026, Freiburg. O jogo gerou a situação histórica
“Mostra de papel · os primeiros estudantes” e recuperou
`bib-micro-historia-do-objeto`, `bib-traducao-revisavel` e
`fato-fr-universidade-aulas`. Dois saves independentes do mesmo dia, um B1 e
outro A0. Nenhum recibo, fato ou instância foi escrito à mão.

**1. Cidade → sinal na pessoa → oferta (ou entrada pelo Arquivo).**

![A Cidade sinaliza quem tem uma situação aberta](t7-01-encontro-cidade.png)
![Oferta focada](t7-02-oferta-no-diario.png)
![A mesma conversa na entrada do arquivo do mapa 2.5D](t7-17b-porta-arquivo-25d.png)
![O clique abre o cartão exato](t7-18-porta-arquivo-abre-oferta.png)

**2. Aceitar → jogar a rota de escrita e receber €3.**

![Aceita](t7-03-aceita.png)
![Etiqueta B1](t7-04-rota-etiqueta.png)
![Recompensa da etiqueta](t7-05-recompensa-etiqueta.png)

**3. Alternativa: ouvir a curadora, consultar a cronologia e montar a mesa.**

![Escolha da mesa](t7-06-rota-mesa.png)
![Catálogo em vez de euros](t7-07-recompensa-mesa.png)

**4. Dois dias depois, outra família lembra a escolha.**

![Joris na Cidade em 09/12](t7-08-cidade-reencontro.png)
![O viajante usa a etiqueta](t7-09-o-viajante-lembra.png)
![Lembrança em Pessoas](t7-10-memoria-em-pessoas.png)

**5. Almanaque e procedência da aventura.**

![Almanaque com classe e fonte](t7-11-almanaque.png)
![De onde veio esta aventura](t7-12-de-onde-veio.png)

No site local, “versão de bolso” é a narrativa procedimental. A versão “contada
pelo narrador” usa o campo validado pela t6; a prova com resposta LLM simulada
mantém as fontes, fatos, rotas e recibos e produz textos distintos por semente.

## Continuidade e ausência

![Resumo da Cidade após 30 dias](t7-15-volta-30-dias.png)
![Advento em reprise](t7-16-reprise.png)

[Saída do teste de 30 dias](t7-ausencia.md): duas moedas obtidas por rota
anterior, a aventura aceita continua; Iris resolveu sua cena e o gancho do
álbum amadureceu. Retomada de Advento mantém identidade e premiação. A
família sazonal só é ofertada durante sua janela real de calendário do jogo.

## A quinzena

- [Tabela de 5 sementes × 14 dias](t7-tabela.md): cada instância tem slots,
  padrão recuperado e fato recuperado (sem inventar fato quando não se aplica).
- [Diário completo depois](../issue-376/depois-diario.md) e
  [diário antes](../issue-376/antes-diario.md).
- [Nove fios jogados](t7-fios.md) (inclusive os dois resultados da etiqueta):
  seis ou mais ligações canônicas com efeitos em outra família, além da
  memória da regata, do segredo e dos acessos.
- Captura da porta do Stadtarchiv no mapa 3D: [projeção local por software](t7-17-mapa-arquivo.png).
  O caminho de clique foi conferido no fallback 2.5D, e a seleção do endereço/rota
  da porta nos testes do HUD. Caminhada física em WebGL software não concluída
  no contêiner (tentativas lentas/encerradas); não é medição de FPS.
