"""Testemunhas registradas da extensão à matriz anti-softlock da W24."""
from copy import deepcopy
from dataclasses import replace
from unicodedata import normalize

from modelo import Ambiente, Invalido, Revisao, exigir
from validar import Exploracao, validar


ABERTURA = ("ouvir-pedido", "ir-antiquario")
SUL = ("aviso", "fundkiste", "bilhete")
IDA = ("viajar", "seguir-placa", "contato-destino")
VOLTA = ("volta", "montar")
FOLHAS = {"karte-nord", "karte-sued", "carte-ouest"}


def executar(modelo, ambiente, comandos, revisao=None):
    revisao = revisao if revisao is not None else Revisao(modelo.inicio)
    for comando in comandos:
        plano = modelo.preparar(revisao.estado, comando, ambiente, ajuda=6, resposta="guiar")
        exigir(plano.proximo != revisao.estado, f"testemunha: {comando} indisponível em {revisao.estado.no}")
        revisao = revisao.gravar(plano)
    return revisao


def final(revisao):
    s = revisao.estado
    exigir(
        s.no == "fim" and "karte-breisgau" in s.itens and not s.itens.intersection(FOLHAS)
        and s.desbloqueios == {"casa:exposicao-mapa", "pista:proxima-rota"},
        "testemunha não concluiu com mapa único e desbloqueios",
    )


def verificar_corte(modelo, ambiente, revisao, comando):
    plano = modelo.preparar(revisao.estado, comando, ambiente, ajuda=6, resposta="guiar")
    exigir(plano.proximo != revisao.estado, f"corte inválido em {comando}")
    # A operação já calculou o novo inventário, mas ainda não publicou o agregado.
    anterior = revisao.recarregar()
    exigir(anterior == revisao, f"corte antes do commit em {comando}")
    retomado = executar(modelo, ambiente, (comando,), anterior)
    depois = revisao.gravar(plano).recarregar()
    exigir(depois == retomado, f"corte depois do commit em {comando}")
    novo_plano = modelo.preparar(depois.estado, comando, ambiente, ajuda=6, resposta="guiar")
    exigir(depois.gravar(plano).gravar(novo_plano) == depois, f"retry do commit em {comando}")
    return depois


def casos(modelo):
    f = Ambiente("F")
    inicial = Revisao(modelo.inicio)
    apos_pedido = executar(modelo, f, ABERTURA)
    estacao = executar(modelo, f, SUL, apos_pedido)
    praca = executar(modelo, f, IDA[:2], estacao)
    sebo = executar(modelo, f, IDA[2:], praca)
    com_folha = executar(modelo, f, ("favor-oeste",), sebo)

    ausentes = replace(f, ausentes=frozenset({"frau-yilmaz", "contato"}))
    substituicao = ("vizinho", "ir-antiquario", *SUL, *IDA[:2], "substituto-destino", "favor-oeste", *VOLTA)
    final(executar(modelo, ausentes, substituicao))
    todos_ausentes = replace(f, ausentes=frozenset(modelo.dados["npcs"]))
    rota = ("voltar-cedo-sebo", "correspondencia", "montar")
    final(executar(modelo, todos_ausentes, rota, sebo))
    final(executar(modelo, todos_ausentes, ("pacote-casa", "ir-antiquario", *SUL, "correspondencia", "montar")))
    print("E01 NPC ausente | markt / fr-praca / fr-padaria | vizinho e substituto → favor; todos ausentes → pacote em casa, caixa e correio; fim")

    perdido = modelo.extraviar(com_folha.estado, "carte-ouest")
    exigir("carte-ouest" not in perdido.itens, "extravio não aplicado")
    em_casa = executar(modelo, f, ("volta",), replace(com_folha, estado=perdido))
    recuperado = modelo.recuperar(em_casa.estado, "carte-ouest")
    exigir(modelo.recuperar(recuperado, "carte-ouest") == recuperado, "reposição duplicada")
    exigir(modelo.vender(com_folha.estado, "carte-ouest") == com_folha.estado, "venda de protegido alterou o save")
    final(executar(modelo, f, ("montar",), replace(em_casa, estado=recuperado)))
    sem_xicara = modelo.extraviar(sebo.estado, "xicara-feira")
    troca = modelo.preparar(sem_xicara, "troca-oeste", f, ajuda=6, resposta="guiar")
    exigir(troca.proximo == sem_xicara, "troca sem xícara alterou o save")
    final(executar(modelo, f, ("favor-oeste", *VOLTA), replace(sebo, estado=sem_xicara)))
    print("E02 item perdido/vendido | fr-com / fr-padaria | venda da folha recusada; extravio → volta, repor pelo recibo, montar; xícara perdida → favor; fim")

    sem_passagem = modelo.extraviar(com_folha.estado, "passagem")
    tentativa = modelo.preparar(sem_passagem, "comprar-lembranca", f)
    exigir(sem_passagem.euros == 0 and tentativa.proximo == sem_passagem, "compra em saldo zero alterou o save")
    sem_saldo = executar(modelo, f, VOLTA, replace(com_folha, estado=sem_passagem))
    exigir(sem_saldo.estado.euros == 0 and "passagem" not in sem_saldo.estado.itens, "volta exigiu saldo ou passagem")
    final(sem_saldo)
    print("E03 saldo insuficiente | fr-com, €0 e sem passagem | compra de €6 recusada sem débito → volta a €0 → montar; fim")

    troca_sul = verificar_corte(modelo, f, apos_pedido, "troca-sul")
    exigir(
        "postal-repetido" not in troca_sul.estado.itens and "karte-sued" in troca_sul.estado.itens,
        "troca não consumiu e entregou na mesma revisão",
    )
    pedido = verificar_corte(modelo, f, inicial, "ouvir-pedido")
    exigir(len(pedido.evidencias) == 1, "evidência perdida ou duplicada no corte")
    final(executar(modelo, f, ("bilhete", "correspondencia", "montar"), troca_sul))
    print("E04 desconexão/recarga no passo | markt / antiquario | antes: pacote e troca pendentes; depois: 1 evidência, postal debitado e folha sul entregue uma vez; fim")

    antes_montar = executar(modelo, f, ("volta",), com_folha)
    exigir(FOLHAS <= antes_montar.estado.itens, "checkpoint sem insumos da montagem")
    fim = verificar_corte(modelo, f, antes_montar, "montar")
    final(fim)
    print("E05 desconexão/recarga na fabricação | casa | antes: três folhas completas; depois: zero folhas, um mapa, dois desbloqueios e retry sem efeito; fim")

    ida = verificar_corte(modelo, f, estacao, "viajar")
    volta = verificar_corte(modelo, f, com_folha, "volta")
    exigir(
        ida.estado.checkpoint == "fr-praca" and volta.estado.checkpoint == "casa"
        and ida.estado.recibos == estacao.estado.recibos and volta.estado.recibos == com_folha.estado.recibos,
        "viagem interrompida alterou checkpoint ou recibos",
    )
    final(executar(modelo, f, ("montar",), volta))
    print("E06 viagem interrompida | pedido2 / fr-com | chegada pendente → origem; confirmada → fr-praca / casa sem débito nem entrega duplicada; fim")

    incompleta = modelo.preparar(praca.estado, "contato-destino", f, resposta="Yilmaz m'envoie.")
    exigir(incompleta.proximo == praca.estado and incompleta.evidencia is None, "resposta incompleta confirmou a etapa")
    reconhecida = modelo.preparar(praca.estado, "contato-destino", f, resposta="Yilmaz m’envoie chercher le morceau de carte !")
    exigir(reconhecida.proximo.no == "fr-padaria" and reconhecida.evidencia.modo == "independent", "paráfrase não aceita")
    final(executar(modelo, f, ("favor-oeste", *VOLTA), praca.gravar(reconhecida)))
    confirmacao = modelo.preparar(praca.estado, "contato-destino", f, ajuda=6, resposta="confirmar")
    exigir(confirmacao.proximo == reconhecida.proximo and confirmacao.evidencia is None, "mostrar bilhete emitiu evidência")
    final(executar(modelo, f, ("favor-oeste", *VOLTA), praca.gravar(confirmacao)))
    print("E07 resposta inesperada/paráfrase | fr-praca | falta o objetivo → mesmo checkpoint; paráfrase curada ou mostrar bilhete → fr-padaria → fim")

    t = Ambiente("T", ia=False, voz=False, acima_da_faixa=True)
    t_antes_bilhete = executar(modelo, t, (*ABERTURA, *SUL[:2]))
    resposta_correta = "Çınar Sokak 3"
    travado = modelo.preparar(t_antes_bilhete.estado, "bilhete", t, resposta=resposta_correta)
    acessivel = modelo.preparar(t_antes_bilhete.estado, "bilhete", replace(t, acima_da_faixa=False), resposta=resposta_correta)
    exigir(
        travado.proximo == t_antes_bilhete.estado and acessivel.proximo != travado.proximo
        and acessivel.evidencia.modo == "assisted",
        "o desafio acima da faixa ou o apoio de base A0 não foi injetado",
    )
    antes_bilhete_b1 = executar(modelo, f, (*ABERTURA, *SUL[:2]))
    pista = modelo.preparar(antes_bilhete_b1.estado, "bilhete", f, ajuda=3, resposta="3 rue des Tanneurs")
    exigir(pista.evidencia.revelou_alvo and not pista.evidencia.maestria, "destaque que revela a resposta pagou maestria")
    t_praca = executar(modelo, t, ("bilhete", "viajar", "pedir-direcoes"), t_antes_bilhete)
    mostrar = modelo.preparar(t_praca.estado, "contato-destino", t, ajuda=6, resposta="confirmar")
    exigir(mostrar.evidencia is None, "a confirmação do A0 emitiu evidência")
    t_fim = executar(modelo, t, ("favor-oeste", *VOLTA), t_praca.gravar(mostrar))
    final(t_fim)
    logs_tr = [e for e in t_fim.evidencias if e.log.startswith("l-tr/events/")]
    exigir(
        len(logs_tr) == 3 and all(e.faixa == "A0" for e in logs_tr)
        and all(e.ajuda == 6 and e.modo == "assisted" and e.resultado_evento == "done" and not e.maestria for e in t_fim.evidencias),
        "A0 com ajuda máxima gerou maestria ou não registrou evidência no idioma correto",
    )
    print("E08 idioma acima do perfil | T A0, pedido2 | tentar sem ajuda não avança → guia 6, placa/direção, mostrar bilhete, favor → fim; 3 evidências tr assistidas, 0 maestria")

    fallback = next(e for e in logs_tr if e.tentativa == "T-pedir-direcoes")
    exigir(
        fallback.modalidade_planejada == "listen" and fallback.modalidade == "read" and "legenda" in fallback.apoios,
        "voz offline foi registrada como escuta",
    )
    ia_offline = replace(f, ia=False)
    final(executar(modelo, ia_offline, (*ABERTURA, *SUL, *IDA, "favor-oeste", *VOLTA)))
    voz_fim = executar(modelo, replace(f, voz=True), (*ABERTURA, *SUL, *IDA, "favor-oeste", *VOLTA))
    exigir(voz_fim.estado == t_fim.estado, "jeito de responder mudou o prêmio narrativo")
    print(f"E09 IA/voz offline | desde markt até fim | IA ausente ainda conclui; voz ausente usa legenda, {fallback.log}: listen → read, done")

    pausado = dict(modelo.controles(sebo.estado))["abandonar"]
    exigir(dict(modelo.controles(pausado))["retomar"] == sebo.estado, "retomada perdeu o progresso")
    descanso = executar(modelo, todos_ausentes, ("voltar-cedo-sebo",), replace(sebo, estado=pausado).recarregar())
    exigir(descanso.estado.pausado and descanso.estado.recibos == pausado.recibos, "a saída alterou a pausa ou itens")
    retoma = dict(modelo.controles(descanso.estado))["retomar"]
    final(executar(modelo, todos_ausentes, ("correspondencia", "montar"), replace(descanso, estado=retoma)))
    print("E10 abandono/retomada | fr-padaria pausado | voltar ainda pausado → pedido2 → retomar → correspondência → fim")

    marco = dict(modelo.controles(apos_pedido.estado))["reiniciar"]
    exigir(marco.no == "pedido" and marco.itens == apos_pedido.estado.itens, "reinício antes da troca perdeu o pacote")
    reinicio = dict(modelo.controles(troca_sul.estado))["reiniciar"]
    exigir(
        reinicio.no == "pedido2" and reinicio.recibos == troca_sul.estado.recibos
        and "postal-repetido" not in reinicio.itens and "karte-sued" in reinicio.itens,
        "reinício perdeu recibos ou ressuscitou um item consumido",
    )
    guardado = executar(modelo, f, ("bilhete", "correspondencia", "montar"), replace(troca_sul, estado=reinicio))
    final(guardado)
    exigir(dict(modelo.controles(guardado.estado))["reiniciar"] == guardado.estado, "reinício após finalizar reabriu a concessão")
    print("E11 reinício | pedido2 / fim | último marco pago preservado, postal continua consumido; mapa e desbloqueios permanecem únicos")

    pago = executar(modelo, f, ("ouvir-pedido", "trabalho-banca", "ir-antiquario", *SUL, *IDA, "favor-oeste"))
    postal = verificar_corte(modelo, f, pago, "comprar-lembranca")
    exigir(pago.estado.euros == 8 and postal.estado.euros == 2 and "postal-lembranca" in postal.estado.itens, "saldo da compra repetida")
    final(executar(modelo, f, VOLTA, postal))
    print("E12 passo repetido | pedido / fr-com / fim | trabalho +€8, compra −€6 uma vez, saldo €2; um postal, um mapa e dois desbloqueios")

    local = replace(f, destino=False)
    final(executar(modelo, local, ("andar-feira", "contato-local", "troca-local", "montar"), estacao))
    final(executar(modelo, replace(local, ausentes=frozenset(modelo.dados["npcs"])), ("correspondencia", "montar"), estacao))
    print("E13 destino indisponível | pedido2 | visitante na feira → troca → fim; banca vazia → correspondência → fim")

    mistura = sebo.estado
    for item in ("bilhete-sebo", "passagem", "karte-nord"):
        mistura = modelo.extraviar(mistura, item)
    hostil = replace(todos_ausentes, destino=False, ia=False, voz=False, acima_da_faixa=True)
    em_casa = executar(modelo, hostil, ("voltar-cedo-sebo", "correspondencia"), replace(sebo, estado=mistura))
    reposto = modelo.recuperar(em_casa.estado, "karte-nord")
    final(executar(modelo, hostil, ("montar",), replace(em_casa, estado=reposto)))
    print("E14 falhas combinadas | fr-padaria, €0, 3 extravios, NPCs e serviços ausentes | voltar → correspondência guiada → repor folha → fim")

    turco = Ambiente("T")
    antes_aviso = executar(modelo, turco, ABERTURA)
    aviso = modelo.preparar(antes_aviso.estado, "aviso", turco, resposta="IN DER KISTE NEBEN DER TÜR.")
    exigir("recado-brandt" in aviso.proximo.fatos, "aviso em alemão rejeitou maiúsculas no perfil T")
    sebo_turco = executar(modelo, turco, (*SUL[1:], *IDA), antes_aviso.gravar(aviso))
    maiuscula = modelo.preparar(sebo_turco.estado, "favor-oeste", turco, resposta="KIRMIZI")
    exigir(
        maiuscula.proximo.no == "fr-com" and maiuscula.evidencia is not None
        and maiuscula.evidencia.ajuda == 0 and not maiuscula.evidencia.maestria,
        "favor em turco não avançou com a forma da fixture ou gerou maestria no A0",
    )
    for resposta in ("kırmızı", "Kırmızı"):
        favor = modelo.preparar(sebo_turco.estado, "favor-oeste", turco, resposta=resposta)
        exigir(favor == maiuscula, f"favor em turco rejeitou ou alterou a evidência de {resposta}")
        final(executar(modelo, turco, VOLTA, sebo_turco.gravar(favor)))
    incorreta = modelo.preparar(sebo_turco.estado, "favor-oeste", turco, resposta="kirmizi")
    exigir(incorreta.proximo == sebo_turco.estado and incorreta.evidencia is None, "favor confundiu i com ı")
    troca = modelo.preparar(sebo_turco.estado, "troca-oeste", turco, resposta=normalize("NFD", "BU SİZİN İÇİN."))
    exigir(troca.proximo.no == "fr-com", "troca em turco rejeitou o İ em Unicode decomposto")
    print("E15 maiúsculas em turco | fr-padaria | KIRMIZI, kırmızı e Kırmızı → fr-com → fim com a mesma evidência e 0 maestria"
          " | kirmizi rejeitado | troca aceita İ decomposto | aviso em alemão aceita maiúsculas")


def contraprovas(dados, pasta):
    def passagem(fixture, id):
        return next(p for p in fixture["passagens"] if p["id"] == id)

    def testar(id, acao, diagnostico, verificar_busca=False, variante="F"):
        alterados = deepcopy(dados)
        acao(alterados)
        try:
            candidato = validar(alterados, pasta)
            if verificar_busca:
                Exploracao(candidato, Ambiente(variante), perdas=True)
        except Invalido as erro:
            exigir(str(erro).startswith(diagnostico), f"{id}: esperava {diagnostico}, recebi {erro}")
            print(f"{id} REJEITADA | {erro}")
            return
        raise Invalido(f"{id}: contraprova indevidamente aceita")

    testar("N01 NPC inexistente", lambda d: passagem(d, "ouvir-pedido").update(npcs=["fantasma"]), "V-02")
    testar("N02 dependência circular", lambda d: passagem(d, "bilhete").update(exigeFatos=["endereco-sebo"]), "V-06")
    testar("N03 pista indisponível",
           lambda d: d["pistas"]["intencao-mapa"].update(fato="recado-brandt"),
           "V-09", verificar_busca=True, variante="V")
    testar("N04 retorno preso à passagem", lambda d: passagem(d, "volta").update(exigeItens=["passagem"]), "V-10")
    testar("N05 prêmio divergente", lambda d: passagem(d, "correspondencia").pop("premio"), "V-08/V-20")
    testar("N06 extravio sem recuperação", lambda d: d.pop("recuperacao"), "V-05", verificar_busca=True)
