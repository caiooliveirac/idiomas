# Áudio humano — prática (D-77)

Frase que já está no pacote e tem gravação com licença de republicação ganha o mp3 original. A página só entrega o arquivo. Não há chamada ao Tatoeba no navegador, nem recompressão.

O lote gerado (D-76) continua para a frase que não tem esta gravação. Os dois não se misturam: um mora em `audio/de/eleven/`, o outro em `audio/de/human/`.

No ar, com o caderno de alemão aberto: https://idiomas.mnrs.com.br/#ouvir — o painel "Vozes humanas". A ficha da palavra também toca, quando a frase real daquela palavra está no manifesto.

## O que entrou

Export `sentences_with_audio.csv` de 2026-12-03 (downloads.tatoeba.org). Colunas: id do áudio, id da frase, autor, licença, link de perfil.

O pacote de alemão tem 2.000 frases no `tx` (1.980 ids). 446 desses ids têm alguma linha de áudio no export. A licença dessas linhas foi:

| Licença | Linhas |
|---|---:|
| CC BY-NC-ND 3.0 | 337 |
| CC BY-NC 4.0 | 58 |
| (vazia) | 35 |
| CC BY 4.0 | 14 |
| CC BY-SA 4.0 | 2 |

Licença vazia fica de fora. No Tatoeba, vazio quer dizer que o autor não liberou uso fora do site. Também fica de fora "Licensing issue" e qualquer texto que não esteja na lista do script.

ND entra na regra. CC BY-NC-ND permite redistribuir o arquivo sem alteração, com crédito, sem uso comercial. O script grava os bytes que o Tatoeba devolveu. Não corta, não muda a taxa, não junta com a voz gerada. O site não vende o áudio. Tocar mais devagar é o player do navegador, não um arquivo novo.

Quando a frase tem mais de uma gravação, fica a licença mais aberta. No empate, o menor id de áudio. A ordem usada está em `ALLOWED` dentro de `scripts/data/human_audio.py`.

Na corrida de 2026-12-03 a página confirmou **50** frases. Nove são CC BY 4.0 e 41 são CC BY-NC 4.0, de 5 autores, 566.501 bytes. As outras 361 candidatas do CSV não tinham, na própria frase, uma gravação com licença reutilizável: o arquivo sumiu, a licença atual está vazia, ou o áudio que aparece é o da tradução. Essas não foram gravadas. Nenhuma ND sobrou nesse lote. A regra continua aceitando ND se a página mostrar essa licença na frase.

O crédito na tela é o autor, a licença da gravação e o link da frase (`tatoeba.org/sentences/show/<id>`). O texto da frase segue CC BY 2.0 FR, que é outra licença, a do Tatoeba para a sentença.

## Como repetir

Na raiz do repositório, com o CSV do export (não vai para o git):

```bash
python3 scripts/data/human_audio.py de /caminho/sentences_with_audio.csv
```

O CSV só diz quais frases vale a pena abrir. O id de áudio dele não é o arquivo que está na frase hoje (muitos respondem 404, e outros são gravação antiga). O script lê a página `tatoeba.org/en/sentences/show/<id>`, pega o JSON da própria frase e ignora o áudio das traduções. A licença vazia nessa página fica de fora, mesmo que o CSV tenha dito outra coisa. O download é `https://tatoeba.org/en/audio/download/<id-do-áudio>`. O CDN `audio.tatoeba.org` respondeu 403 nesta rede. Arquivo que já está no disco e confere com o manifesto não é baixado de novo. Sha diferente interrompe a corrida: o nome publicado não se substitui.

O manifesto é `audio/<idioma>/human.json`. Cada clipe tem `id` (frase), `file`, `user`, `lic`, `audioId`, `bytes`, `sha256`.

Conferir no ar:

```bash
curl -fsS -D - -o /tmp/de-humano.mp3 https://idiomas.mnrs.com.br/audio/de/human/892.mp3
shasum -a 256 /tmp/de-humano.mp3   # igual ao sha256 desse id no human.json
```

O corpo tem de ser mp3, não o HTML do app.

## O que mais existe, e por que não entrou neste lote

Desde 2026-12-03 o FLEURS e a Lingua Libre entram pelo Corpus Engine (W20, D-78): mídia fora do git, no servidor, com licença por arquivo. O texto abaixo é o motivo de não entrarem *neste* lote do git.

- **Lingua Libre** (Wikimedia). Pronúncia de palavra por falante, em geral CC BY-SA 4.0, arquivo no Wikimedia Commons. Serve para o lema, não para a frase com tradução. O dump por idioma está parado desde 2022; o arquivo é wav. Fica para um lote de palavra, convertido só se a licença do arquivo concreto permitir, com o nome do falante na tela.
- **Common Voice** (Mozilla). Frases lidas por voluntários, CC0. O download do corpus pede conta no commonvoice.mozilla.org. Continua no ROADMAP até o Caio criar a conta. Não dá para publicar o corpus inteiro: são gigabytes, e a frase nem sempre tem tradução em português.
- **FLEURS** (Google). Leitura em muitos idiomas, CC BY 4.0. É corpus de avaliação, frase longa, sem o recorte i+1 do pacote. Não substitui o Tatoeba aqui.
- **Multilingual LibriSpeech / LibriVox**. Leitura de livro em domínio público ou CC BY 4.0. Capítulo, não frase de estudo.
- **Forvo, Wikimedia, Tatoeba, Shtooka e inglês UK/US, ao vivo (D-80, D-82, D-83, D-84).** A ficha da palavra, no site, tem "Outras vozes". O servidor pergunta o Forvo (chave `FORVO_KEY` no `.env`, nunca no git), o Wikimedia Commons e o Tatoeba (frase curta com gravação). No Commons entra o arquivo de nome convencional, o que a página do Wiktionary lista para a mesma palavra (outro falante, outra região) e a Lingua Libre. Frase de exemplo e áudio de outro idioma nessa página ficam de fora. A página toca o link deles. O mp3 não é gravado. O link do Forvo vale cerca de 2 horas. Sem a chave, o Forvo responde "sem chave no servidor" e os outros continuam. No Tatoeba, licença vazia fica de fora. Russo também toca o mp3 do Shtooka quando o OpenRussian redireciona para `/openrussian/audio/shtooka/`; a licença sai do ID3 e outro caminho fica de fora. A coleção inteira não é baixada. O arquivo alemão do Shtooka que já está no Commons continua pelo Wikimedia (`De-palavra.ogg`). Inglês UK/US vem do dictionaryapi.dev, com a licença de cada registro. O Thorsten não entra neste botão: a busca do dataset passa de 12 s.

## O que não fazer

- Não recomprimir um mp3 já publicado. Em ND isso deixa de ser o arquivo original.
- Não commitar gravação com licença vazia.
- Não chamar o Tatoeba a cada toque do lote que já está no git. O botão Outras vozes (D-82) pergunta a API e toca o link, sem copiar o mp3.
- Não misturar este lote com `audio/de/eleven/` nem com o branch `audio-tatoeba`.
- Não tratar o Scribe como nota de pronúncia (D-12).
