"""Executa a validação e imprime a evidência reproduzível da #229."""
import json
import sys

from casos import casos, contraprovas
from modelo import FIXTURE, Ambiente, Invalido, carregar_json
from validar import Exploracao, validar


def main():
    dados = carregar_json(FIXTURE)
    modelo = validar(dados, FIXTURE.parent)
    print(f"#229 | {FIXTURE.name} | {dados['id']}@{dados['version']}")
    print(f"Estrutura OK | {len(modelo.nos)} nós, {len(modelo.passagens)} passagens, "
          f"{len(dados['npcs'])} NPCs, {len(dados['itens'])} itens únicos e {len(dados['lugares'])} locais")
    print("Catálogo fechado, dependências, pistas declaradas, receita, variantes e retornos livres: OK")
    for variante in dados["variantes"]:
        normal = Exploracao(modelo, Ambiente(variante), perdas=True, exigir_todas=True)
        adverso = Ambiente(
            variante, ausentes=frozenset(dados["npcs"]), destino=False, ia=False, voz=False, acima_da_faixa=True,
        )
        combinado = Exploracao(modelo, adverso, sementes=normal.estados, perdas=True)
        for nome, busca in (("base", normal), ("falhas combinadas", combinado)):
            print(f"{variante} {nome} | {len(busca.estados)} estados com caminho a fim, "
                  f"{busca.injecoes} injeções de extravio, {busca.reaplicacoes} reaplicações sem efeito")
    casos(modelo)
    contraprovas(dados, FIXTURE.parent)
    print("RESULTADO | 3 variantes, 14 testemunhas, 6 contraprovas rejeitadas; zero estados sem recuperação no modelo")


if __name__ == "__main__":
    try:
        main()
    except (Invalido, KeyError, TypeError, OSError, json.JSONDecodeError) as erro:
        print(f"FALHA | {erro}", file=sys.stderr)
        sys.exit(1)
