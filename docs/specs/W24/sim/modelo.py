"""Redutor puro do protótipo. Lê só dados da W24 e usa a biblioteca padrão."""
from dataclasses import asdict, dataclass, replace
import json
from pathlib import Path
import unicodedata


FIXTURE = Path(__file__).resolve().parents[1] / "fixtures" / "cadeia-piloto.questgraph.json"


class Invalido(ValueError):
    pass


def exigir(condicao, mensagem):
    if not condicao:
        raise Invalido(mensagem)


def carregar_json(caminho):
    def sem_chaves_repetidas(pares):
        dados = dict(pares)
        exigir(len(dados) == len(pares), f"V-01 chave JSON repetida em {caminho.name}")
        return dados
    return json.loads(caminho.read_text(encoding="utf-8"), object_pairs_hook=sem_chaves_repetidas)


@dataclass(frozen=True)
class Estado:
    no: str
    checkpoint: str
    pausado: bool = False
    itens: frozenset = frozenset()
    extraviados: frozenset = frozenset()
    fatos: frozenset = frozenset()
    recibos: frozenset = frozenset()  # ids das passagens que efetivaram cada concessão
    euros: int = 0
    desbloqueios: frozenset = frozenset()


@dataclass(frozen=True)
class Ambiente:
    variante: str
    ausentes: frozenset = frozenset()
    destino: bool = True
    ia: bool = True
    voz: bool = True
    acima_da_faixa: bool = False


@dataclass(frozen=True)
class Evidencia:
    tentativa: str
    idioma: str
    faixa: str
    modalidade_planejada: str
    modalidade: str
    ajuda: int
    revelou_alvo: bool
    apoios: tuple
    modo: str
    resultado_evento: str
    maestria: bool

    @property
    def log(self):
        return f"l-{self.idioma}/events/{self.tentativa}"


@dataclass(frozen=True)
class Plano:
    anterior: Estado
    proximo: Estado
    evidencia: Evidencia | None = None


@dataclass(frozen=True)
class Revisao:
    estado: Estado
    evidencias: tuple = ()

    def gravar(self, plano):
        """Commit do agregado, incluindo a evidência pendente de entrega."""
        if plano.anterior != self.estado or plano.proximo == self.estado:
            return self
        evidencias = self.evidencias
        if plano.evidencia and all(e.tentativa != plano.evidencia.tentativa for e in evidencias):
            evidencias += (plano.evidencia,)
        return Revisao(plano.proximo, evidencias)

    def recarregar(self):
        """Serializa o agregado e relê o snapshot sem o plano volátil."""
        estado = asdict(self.estado)
        for chave, valor in estado.items():
            if isinstance(valor, frozenset):
                estado[chave] = sorted(valor)
        snapshot = json.loads(json.dumps({"estado": estado, "evidencias": [asdict(e) for e in self.evidencias]}))
        for chave, valor in snapshot["estado"].items():
            if isinstance(valor, list):
                snapshot["estado"][chave] = frozenset(valor)
        return Revisao(
            Estado(**snapshot["estado"]),
            tuple(Evidencia(**(e | {"apoios": tuple(e["apoios"])})) for e in snapshot["evidencias"]),
        )


def normalizar(texto, idioma):
    texto = unicodedata.normalize("NFC", texto)
    if idioma == "tr":
        # O Unicode casefold padrão usa a mesma letra para I e i.
        texto = texto.replace("I", "ı").replace("İ", "i")
    texto = texto.casefold()
    return " ".join("".join(c if c.isalnum() else " " for c in texto).split())


class Modelo:
    def __init__(self, dados):
        self.dados = dados
        self.nos = dados["nos"]
        self.fins = set(dados["fins"])
        self.casa = dados["casa"]
        self.premios = dados["premios"]
        self.protegidos = {item for item, definicao in dados["itens"].items() if definicao["protegido"]}
        self.passagens = {p["id"]: p for p in dados["passagens"]}
        self.saidas = {no: [] for no in self.nos}
        for passagem in dados["passagens"]:
            self.saidas[passagem["de"]].append(passagem)

    @property
    def inicio(self):
        return Estado(self.dados["inicio"], self.dados["inicio"])

    def ir_para(self, estado, no):
        checkpoint = no if self.nos[no]["checkpoint"] else estado.checkpoint
        return replace(estado, no=no, checkpoint=checkpoint)

    def ops(self, estado):
        return {self.premios[self.passagens[id]["premio"]]["op"] for id in estado.recibos}

    def retorno_livre(self, passagem):
        viagem = passagem.get("viagem", {})
        return (viagem.get("para") == self.casa and not any(passagem.get(chave) for chave in (
            "npcs", "exigeItens", "exigeFatos", "consome", "custo", "desafio", "premio"
        )))

    def disponivel(self, estado, passagem, ambiente):
        viagem = passagem.get("viagem", {})
        premio = self.premios.get(passagem.get("premio"))
        return (
            estado.no == passagem["de"]
            and (not estado.pausado or self.retorno_livre(passagem))
            and (not premio or premio["op"] not in self.ops(estado))
            and (not passagem.get("npcs") or bool(set(passagem["npcs"]) - ambiente.ausentes))
            and (viagem.get("para") != "destino" or ambiente.destino)
            and set(passagem.get("exigeFatos", ())) <= estado.fatos
            and set(passagem.get("exigeItens", ())) | set(passagem.get("consome", ())) <= estado.itens
            and passagem.get("custo", 0) <= estado.euros
        )

    def pistas_faltantes(self, estado, passagem, ambiente):
        faltam = []
        desafios = self.dados["variantes"][ambiente.variante]["desafios"]
        desafio = desafios.get(passagem.get("desafio"), {})
        for id in passagem["pistas"] + desafio.get("pistas", []):
            pista = self.dados["pistas"][id]
            if estado.no not in pista.get("nos", ()) and pista.get("fato") not in estado.fatos:
                faltam.append(id)
        return faltam

    def efeito(self, estado, passagem):
        premio = self.premios.get(passagem.get("premio"), {})
        return self.ir_para(replace(
            estado,
            itens=(estado.itens - frozenset(passagem.get("consome", {}))) | frozenset(premio.get("itens", {})),
            fatos=estado.fatos | frozenset(passagem.get("fatos", ())),
            recibos=estado.recibos | ({passagem["id"]} if premio else set()),
            euros=estado.euros - passagem.get("custo", 0) + premio.get("euros", 0),
            desbloqueios=estado.desbloqueios | frozenset(premio.get("desbloqueios", ())),
        ), passagem["para"])

    def preparar(self, estado, id, ambiente, *, ajuda=0, resposta=None):
        passagem = self.passagens[id]
        if not self.disponivel(estado, passagem, ambiente):
            return Plano(estado, estado)
        proximo = self.efeito(estado, passagem)
        if proximo == estado or "desafio" not in passagem:
            return Plano(estado, proximo)

        variante = self.dados["variantes"][ambiente.variante]
        desafio = variante["desafios"][passagem["desafio"]]
        idioma = desafio["idioma"]
        faixa = variante["faixa"] if idioma == variante["idioma"] else variante["faixaFreiburg"]
        modalidade = planejada = desafio["modalidade"]
        if ambiente.acima_da_faixa and idioma == variante["idioma"] and ajuda < 6:
            return Plano(estado, estado)
        if resposta == "confirmar":
            return Plano(estado, proximo if desafio["confirmacao"] and ajuda == 6 else estado)
        guiada = resposta == "guiar" and ajuda == 6
        if not guiada and (
            not resposta or normalizar(resposta, idioma) not in {normalizar(a, idioma) for a in desafio["aceites"]}
        ):
            return Plano(estado, estado)
        apoios = tuple(desafio["apoios"])
        revelou_alvo = ajuda >= 3 and desafio.get("destaqueRevelaAlvo", False)
        if not ambiente.voz and planejada == "listen":
            modalidade = "read"
            apoios += ("legenda",)
        if not ambiente.voz and planejada == "speak":
            modalidade = "write"
        assistida = ajuda >= 4 or revelou_alvo or bool(apoios)
        evidencia = Evidencia(
            f"{ambiente.variante}-{id}", idioma, faixa, planejada, modalidade, ajuda, revelou_alvo, apoios,
            "assisted" if assistida else "independent", "done" if assistida else "ok", not assistida,
        )
        return Plano(estado, proximo, evidencia)

    def vender(self, estado, item):
        # O protótipo não tem loja para vender. Para os protegidos, a regra
        # de inventário recusa a venda antes de mexer em saldo ou posse.
        exigir(item in self.protegidos, f"venda fora do recorte: {item}")
        return estado

    def extraviar(self, estado, item):
        if item not in estado.itens:
            return estado
        return replace(estado, itens=estado.itens - {item}, extraviados=estado.extraviados | {item})

    def recuperar(self, estado, item):
        if not self.dados.get("recuperacao") or item not in estado.extraviados or item not in self.protegidos:
            return estado
        return replace(estado, itens=estado.itens | {item}, extraviados=estado.extraviados - {item})

    def controles(self, estado):
        if estado.no in self.fins:
            yield "reiniciar", estado
            return
        if estado.pausado:
            yield "retomar", replace(estado, pausado=False)
        else:
            yield "abandonar", replace(estado, pausado=True)
            if estado.no != estado.checkpoint:
                yield "restaurar-checkpoint", self.ir_para(estado, estado.checkpoint)
        if self.nos[estado.no]["regiao"] == self.casa:
            ganhas = {self.passagens[id]["premio"] for id in estado.recibos}
            alvo = next((marco["no"] for marco in self.dados["reinicio"] if marco["premio"] in ganhas), self.inicio.no)
            yield "reiniciar", self.ir_para(replace(estado, pausado=False), alvo)

    def escolhas(self, estado, ambiente):
        yield from self.controles(estado)
        if not estado.pausado:
            for item in sorted(estado.extraviados & self.protegidos):
                yield f"repor:{item}", self.recuperar(estado, item)
        for passagem in self.saidas[estado.no]:
            # Resolução guiada é uma opção do jogador. A resposta de entrada
            # e o canal afetam evidência, mas não o sucessor dessa resolução.
            plano = self.preparar(estado, passagem["id"], ambiente, ajuda=6, resposta="guiar")
            if plano.proximo != estado:
                yield passagem["id"], plano.proximo
