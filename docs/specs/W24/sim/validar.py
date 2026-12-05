"""Validação do recorte fechado e busca de contraexemplos reproduzíveis."""
from collections import Counter, deque
from functools import cached_property

from modelo import Invalido, Modelo, carregar_json, exigir


LIMITE_ESTADOS = 120_000
CAMPOS_PASSAGEM = {
    "id", "de", "para", "acao", "pistas", "npcs", "premio", "fatos", "desafio",
    "exigeFatos", "exigeItens", "consome", "custo", "viagem", "receita", "lugar",
}


def textos(lista):
    return bool(lista) and all(isinstance(v, str) and v.strip() for v in lista)


def validar(dados, pasta):
    exigir(dados["v"] == 1 and dados["version"] > 0 and bool(dados["id"]), "V-01 versão/id inválidos")
    nos, npcs, itens, lugares = (dados[c] for c in ("nos", "npcs", "itens", "lugares"))
    fins = set(dados["fins"])
    exigir(fins and dados["inicio"] in nos and fins <= nos.keys(), "V-01 início ou fim inexistente")
    exigir(nos[dados["inicio"]]["checkpoint"], "V-01 início sem checkpoint")
    passagens = dados["passagens"]
    ids = [p["id"] for p in passagens]
    exigir(len(ids) == len(set(ids)), "V-01 passagem duplicada")
    for no, definicao in nos.items():
        exigir(definicao["lugar"] in lugares, f"V-02 {no}: local inexistente {definicao['lugar']}")
        exigir(definicao["regiao"] in {dados["casa"], "destino"}, f"V-11 {no}: região inexistente")
        if no in fins:
            exigir(definicao["regiao"] == dados["casa"], f"V-10 {no}: final fora de casa")
        else:
            exigir(
                len(definicao["apoios"]) == 5 and textos(definicao["apoios"]) and textos(definicao["guia"]),
                f"V-09 {no}: objetivo, apoio ou guia incompleto",
            )
        exigir(textos([definicao["objetivo"]]), f"V-09 {no}: objetivo vazio")
    for npc, definicao in npcs.items():
        exigir(set(definicao["lugares"]) <= lugares.keys(), f"V-02 {npc}: local inexistente")
    fatos = dados["fatos"]
    pistas = dados["pistas"]
    for id, pista in pistas.items():
        exigir(
            textos([pista["texto"]]) and (("fato" in pista) != ("nos" in pista)),
            f"V-09 {id}: pista sem texto ou fonte única",
        )
        exigir(
            pista.get("fato") in fatos or bool(pista.get("nos")) and set(pista["nos"]) <= nos.keys(),
            f"V-02 {id}: fonte da pista inexistente",
        )
    premios = dados["premios"]
    ops = set()
    itens_grant = set()
    for grupo, premio in premios.items():
        op = premio["op"]
        exigir(
            op.startswith(f"{dados['id']}@{dados['version']}:") and op not in ops,
            f"V-20 {grupo}: chave de concessão inválida ou repetida: {op}",
        )
        ops.add(op)
        conjunto = premio.get("itens", {})
        exigir(conjunto.keys() <= itens.keys(), f"V-02 {grupo}: item de prêmio inexistente")
        exigir(all(type(v) is int and v == 1 for v in conjunto.values()), f"V-24 {grupo}: quantidade de item único")
        exigir(not itens_grant.intersection(conjunto), f"V-20 {grupo}: item único concedido por duas chaves")
        itens_grant.update(conjunto)
        euros = premio.get("euros", 0)
        exigir(type(euros) is int and euros >= 0, f"V-24 {grupo}: moeda inválida")
    for p in passagens:
        id, origem, alvo = p["id"], p["de"], p["para"]
        exigir(p.keys() <= CAMPOS_PASSAGEM, f"V-16 {id}: guarda ou efeito desconhecido")
        exigir(origem in nos and alvo in nos and origem not in fins, f"V-01 {id}: origem/destino inválido")
        exigir(textos([p["acao"], *p["pistas"]]) and p["pistas"], f"V-09 {id}: ação ou pista ausente")
        exigir(set(p["pistas"]) <= pistas.keys(), f"V-02 {id}: pista inexistente")
        local = p.get("lugar", nos[origem]["lugar"])
        exigir(local in {nos[origem]["lugar"], nos[alvo]["lugar"]}, f"V-02 {id}: local de interação inexistente")
        for npc in p.get("npcs", ()):
            exigir(npc in npcs, f"V-02 {id}: NPC inexistente {npc}")
            exigir(local in npcs[npc]["lugares"], f"V-02 {id}: NPC fora do local declarado")
        exigidos = set(p.get("exigeItens", ())) | p.get("consome", {}).keys()
        exigir(exigidos <= itens.keys(), f"V-02 {id}: item inexistente {sorted(exigidos - itens.keys())}")
        exigir(set(p.get("fatos", ())) | set(p.get("exigeFatos", ())) <= fatos.keys(), f"V-02 {id}: fato inexistente")
        exigir("premio" not in p or p["premio"] in premios, f"V-02 {id}: prêmio inexistente")
        custo = p.get("custo", 0)
        exigir(type(custo) is int and custo >= 0, f"V-24 {id}: custo inválido")
        exigir(not (custo or p.get("consome")) or "premio" in p, f"V-20 {id}: débito sem recibo idempotente")
        exigir(all(type(v) is int and v == 1 for v in p.get("consome", {}).values()), f"V-24 {id}: consumo inválido")
        protegidos = {i for i in exigidos if itens[i]["protegido"]}
        exigir(protegidos.isdisjoint(p.get("consome", ())) or "receita" in p, f"INV-6 {id}: consumo protegido fora da receita")
        de, para = nos[origem]["regiao"], nos[alvo]["regiao"]
        exigir(p.get("viagem") == ({"de": de, "para": para} if de != para else None), f"V-11 {id}: travessia não declarada")
    for no, definicao in nos.items():
        locais = {p["id"] for p in passagens if p["de"] == no}
        exigir(set(definicao["guia"]) <= locais, f"V-09 {no}: ajuda aponta para passagem de outro nó")
    for marco in dados["reinicio"]:
        no = nos.get(marco["no"])
        exigir(
            marco["premio"] in premios and no and no["checkpoint"] and no["regiao"] == dados["casa"],
            f"V-02 reinício inválido: {marco}",
        )
    for grupo, caminhos in dados["convergencias"].items():
        efetivos = {p["id"] for p in passagens if p.get("premio") == grupo}
        exigir(grupo in premios and efetivos == set(caminhos), f"V-08/V-20 {grupo}: alternativas sem a mesma concessão")

    receita = carregar_json(pasta / dados["colecao"]["receita"])
    montagens = [p for p in passagens if "receita" in p]
    exigir(len(montagens) == 1, "R-1 cadeia deve ter uma montagem")
    montagem = montagens[0]
    insumos = {i["item"]: i["qtd"] for i in receita["insumos"] if i["consome"]}
    produto = {i["item"]: i["qtd"] for i in receita["produto"]}
    recompensa = premios[montagem["premio"]]
    exigir(
        montagem["receita"] == receita["id"] == dados["colecao"]["id"]
        and receita["repete"] == "uma_vez"
        and montagem["consome"] == insumos
        and recompensa["itens"] == produto
        and recompensa["desbloqueios"] == receita["desbloqueia"]
        and all(itens[item]["protegido"] for item in insumos.keys() | produto.keys()),
        "R-1/R-9 montagem diverge da receita, proteção ou desbloqueios da W24",
    )
    exigir(dados["execucao"]["llmCallsToPlay"] == 0, "V-19 execução depende de IA")
    validar_variantes(dados, pasta)
    validar_dependencias(dados)
    modelo = Modelo(dados)
    for no, definicao in nos.items():
        if definicao["regiao"] != modelo.casa:
            candidatos = modelo.saidas[no]
            exigir(any(modelo.retorno_livre(p) for p in candidatos), f"V-10 {no}: sem retorno livre ao diário")
    return modelo


def validar_variantes(dados, pasta):
    variantes = dados["variantes"]
    exigir(set(variantes) == {"T", "F", "V"}, "V-14 variantes esperadas: T, F e V")
    desafios = {p["desafio"] for p in dados["passagens"] if "desafio" in p}
    for id, variante in variantes.items():
        idioma, faixa = {"T": ("tr", "A0"), "F": ("fr", "B1"), "V": ("fr", "C1")}[id]
        exigir(
            variante.keys() <= {"idioma", "faixa", "destino", "faixaFreiburg", "nos", "desafios", "perfil", "cartao"}
            and variante["idioma"] == idioma and variante["faixa"] == faixa
            and variante["nos"] == list(dados["nos"]) and set(variante["desafios"]) == desafios,
            f"V-14 {id}: variante diverge dos nós, desafios ou idioma previsto",
        )
        if "perfil" in variante:
            perfil = carregar_json(pasta / variante["perfil"])
            exigir(
                (perfil["lang"], perfil["band"]) == (idioma, faixa) and (id != "T" or perfil["absoluteBeginner"]),
                f"V-15 {id}: perfil não corresponde à faixa",
            )
        for chave, desafio in variante["desafios"].items():
            exigir(
                desafio["idioma"] == ("de" if chave in {"pedido", "dedicatoria", "aviso"} else idioma)
                and desafio["modalidade"] in {"read", "listen", "speak", "write"},
                f"V-03/V-23 {id}/{chave}: idioma ou modalidade inválidos",
            )
            exigir(
                textos([desafio["material"], desafio["glosa"]]) and textos(desafio["aceites"]),
                f"V-19/V-25 {id}/{chave}: sem material, glosa ou solução curada",
            )
            exigir(set(desafio.get("pistas", ())) <= dados["pistas"].keys(), f"V-02 {id}/{chave}: pista inexistente")
            if id == "T" and desafio["idioma"] == idioma:
                apoios = set(desafio["apoios"])
                exigir(
                    {"instrucao_pt", "glosa", "opcoes", "imagem"} <= apoios
                    and (desafio["modalidade"] != "listen" or "audio_lento" in apoios),
                    f"V-15 {id}/{chave}: A0 sem apoios da variante",
                )


def validar_dependencias(dados):
    """Fecho otimista de produtores sem a própria passagem dependente (V-06).
    Consumo e alternativas que competem por recursos são verificados na BFS.
    """
    passagens = dados["passagens"]
    for alvo in passagens:
        requer_fatos = set(alvo.get("exigeFatos", ()))
        requer_itens = set(alvo.get("exigeItens", ())) | alvo.get("consome", {}).keys()
        custo = alvo.get("custo", 0)
        if not (requer_fatos or requer_itens or custo):
            continue
        flags, itens, usados = set(), set(), set()
        nos = {dados["inicio"]}
        euros = 0
        alterou = True
        while alterou:
            alterou = False
            for p in passagens:
                id = p["id"]
                if (
                    p is alvo or id in usados or p["de"] not in nos
                    or not set(p.get("exigeFatos", ())) <= flags
                    or not set(p.get("exigeItens", ())) | p.get("consome", {}).keys() <= itens
                    or p.get("custo", 0) > euros
                ):
                    continue
                usados.add(id)
                alterou = True
                premio = dados["premios"].get(p.get("premio"), {})
                flags.update(p.get("fatos", ()))
                itens.update(premio.get("itens", ()))
                euros += premio.get("euros", 0)
                nos.add(p["para"])
        exigir(
            alvo["de"] in nos and requer_fatos <= flags and requer_itens <= itens and custo <= euros,
            f"V-06 {alvo['id']}: dependência sem produtor anterior; "
            f"fatos={sorted(requer_fatos - flags)}, itens={sorted(requer_itens - itens)}, saldo={euros}/{custo}",
        )


class Exploracao:
    def __init__(self, modelo, ambiente, sementes=None, perdas=False, exigir_todas=False):
        self.modelo = modelo
        self.ambiente = ambiente
        self.estados = []
        self.indices = {}
        self.origens = []
        self.arestas = []
        self.reverso = []
        self.passagens = set()
        self.reaplicacoes = 0
        self.injecoes = 0
        self.perdas = perdas
        self.projecoes = {}
        for s in sementes if sementes is not None else (modelo.inicio,):
            self.incluir(s, None, None)
        for i, estado in enumerate(self.estados):
            self.verificar_inventario(i, estado)
            for comando, proximo in modelo.escolhas(estado, ambiente):
                if comando in modelo.passagens:
                    self.verificar_passagem(i, estado, comando, proximo)
                if proximo != estado:
                    j = self.incluir(proximo, i, comando)
                    self.arestas[i].append((comando, j))
                    self.reverso[j].append(i)
            # A perda faz parte da alcançabilidade. A busca reversa só usa
            # escolhas do jogador, sem depender de uma nova falha para sair.
            if perdas and not estado.extraviados:
                for item in sorted(estado.itens):
                    self.incluir(modelo.extraviar(estado, item), i, f"extravio:{item}")
                    self.injecoes += 1
        self.verificar_finais()
        if exigir_todas:
            faltam = set(modelo.passagens) - self.passagens
            exigir(not faltam, f"V-06/V-07 passagens sem execução a partir do início: {sorted(faltam)}")

    def incluir(self, estado, origem, comando):
        if estado not in self.indices:
            exigir(len(self.estados) < LIMITE_ESTADOS, f"V-22 inconclusiva: limite de {LIMITE_ESTADOS} estados")
            self.indices[estado] = len(self.estados)
            self.estados.append(estado)
            self.origens.append((origem, comando))
            self.arestas.append([])
            self.reverso.append([])
        return self.indices[estado]

    def trilha(self, id):
        passos = []
        while self.origens[id][0] is not None:
            id, comando = self.origens[id]
            passos.append(comando)
        return f"{self.estados[id].no}: " + (" › ".join(reversed(passos)) or "(estado de entrada)")

    def descrever(self, i, estado):
        return (
            f"{self.trilha(i)}; nó={estado.no}, checkpoint={estado.checkpoint}, pausado={estado.pausado}, "
            f"euros={estado.euros}, fatos={sorted(estado.fatos)}, recibos={sorted(estado.recibos)}, "
            f"extraviados={sorted(estado.extraviados)}"
        )

    @cached_property
    def produto(self):
        return set(self.modelo.premios["montagem"]["itens"])

    def final(self, estado):
        return estado.no in self.modelo.fins and self.produto <= estado.itens

    def verificar_inventario(self, i, estado):
        chave = (estado.recibos, estado.extraviados)
        if chave not in self.projecoes:
            itens = Counter()
            saldo = 0
            ops = set()
            desbloqueios = set()
            for id in estado.recibos:
                p = self.modelo.passagens[id]
                premio = self.modelo.premios[p["premio"]]
                itens.update(premio.get("itens", {}))
                itens.subtract(p.get("consome", {}))
                saldo += premio.get("euros", 0) - p.get("custo", 0)
                ops.add(premio["op"])
                desbloqueios.update(premio.get("desbloqueios", ()))
            exigir(
                all(qtd in (0, 1) for qtd in itens.values()) and saldo >= 0 and len(ops) == len(estado.recibos),
                f"V-20 propriedade, saldo ou recibos inválidos: {self.trilha(i)}",
            )
            posse = {item for item, qtd in itens.items() if qtd}
            exigir(estado.extraviados <= posse, f"INV-6 reposição sem aquisição ou após consumo: {self.trilha(i)}")
            self.projecoes[chave] = (posse - estado.extraviados, saldo, desbloqueios)
        if self.projecoes[chave] != (estado.itens, estado.euros, estado.desbloqueios):
            raise Invalido(f"V-20 saldo/itens/desbloqueios divergem do total de recibos: {self.descrever(i, estado)}")
        checkpoint = self.modelo.nos[estado.checkpoint]
        if not checkpoint["checkpoint"] or checkpoint["regiao"] != self.modelo.nos[estado.no]["regiao"]:
            raise Invalido(f"checkpoint incompatível: {self.descrever(i, estado)}")

    def verificar_passagem(self, i, estado, comando, proximo):
        p = self.modelo.passagens[comando]
        faltam = self.modelo.pistas_faltantes(estado, p, self.ambiente)
        if faltam:
            raise Invalido(f"V-09 {comando}: pista indisponível {faltam}; {self.descrever(i, estado)}")
        self.passagens.add(comando)
        repeticao = self.modelo.preparar(proximo, comando, self.ambiente, ajuda=6, resposta="guiar")
        if repeticao.proximo != proximo or repeticao.evidencia is not None:
            raise Invalido(f"V-20 {comando}: reaplicação mudou estado ou evidência; {self.descrever(i, estado)}")
        self.reaplicacoes += 1

    def verificar_finais(self):
        terminais = [i for i, estado in enumerate(self.estados) if self.final(estado)]
        atingidos = {self.estados[i].no for i in terminais}
        exigir(atingidos == self.modelo.fins, f"V-04 finais inalcançáveis: {sorted(self.modelo.fins - atingidos)}")
        distancia = dict.fromkeys(terminais, 0)
        fila = deque(terminais)
        while fila:
            atual = fila.popleft()
            for anterior in self.reverso[atual]:
                if anterior not in distancia:
                    distancia[anterior] = distancia[atual] + 1
                    fila.append(anterior)
        self.distancia = distancia
        for i, estado in enumerate(self.estados):
            if i not in distancia:
                raise Invalido(f"V-05 sem recuperação: {self.descrever(i, estado)}")
            caminhos = self.arestas[i]
            if self.modelo.nos[estado.no]["regiao"] != self.modelo.casa:
                if not any(
                    cmd in self.modelo.passagens and self.modelo.retorno_livre(self.modelo.passagens[cmd])
                    for cmd, _ in caminhos
                ):
                    raise Invalido(f"V-10 saída indisponível: {self.descrever(i, estado)}")
            if distancia[i] and not estado.pausado:
                declarados = self.modelo.nos[estado.no]["guia"]
                sugeridos = [
                    j for cmd, j in caminhos
                    if cmd in declarados or cmd.startswith("repor:") and self.modelo.dados.get("recuperacao")
                ]
                # O guia precisa indicar um próximo passo que leve a um final,
                # sem depender de pausar, reiniciar ou injetar outra falha.
                if not any(distancia[j] < distancia[i] for j in sugeridos):
                    raise Invalido(f"V-09 sem guia acionável: {self.descrever(i, estado)}")
