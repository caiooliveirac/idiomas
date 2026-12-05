"""Prova local da t1 pela interface real (Jogar > Aventura > Ofício > Forno).
Servidor Vite: npm run dev -- --host 127.0.0.1 --port 4177
Execução: PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers uv run --with playwright --no-project python docs/evidencias/issue-395/forno.py
Três contextos isolados, sem conta, 0 € iniciais, 390×844. Somente requisições ao localhost.
A t2 cobre a porta da praça; aqui não é usado evento, teleporte nem edição do save do forno.
"""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:4177/"
OUT = Path(__file__).parent
CASE = "forno-dambedei"
PATH_FORNO = "rpg/forno/encomendas"
CHROME = os.environ.get("CHROME", "/opt/pw-browsers/chromium-1255/chrome-linux64/chrome")


def btn(page, name, exact=True):
    return page.get_by_role("button", name=name, exact=exact)


def click(page, name, exact=True):
    btn(page, name, exact).click(timeout=90000)
    print("  >", name, flush=True)


def save(page, path):
    return page.evaluate("(p) => JSON.parse(localStorage.getItem('id:local/' + p))", path)


def caber(page):
    assert page.locator(".hud-win-b").evaluate("(e) => e.scrollWidth <= e.clientWidth + 1"), "Rolagem lateral no conteúdo"


def foto(page, name, locator=None):
    if locator:
        locator.scroll_into_view_if_needed()
    caber(page)
    page.screenshot(path=str(OUT / (name + ".jpg")), type="jpeg", quality=85, timeout=90000)


def forno(page, entrada=True):
    if entrada:
        page.goto(URL + "#hoje", wait_until="domcontentloaded")
        click(page, "Jogar")
    click(page, "Aventura")
    click(page, "Ofício")
    click(page, "Forno da Frau Hug")
    page.locator(".hud-win-b").get_by_text("Encomenda no forno", exact=True).or_(
        page.get_by_text("Frau Ziegler · Dambedei para o Kinderhaus", exact=True)
    ).first.wait_for(timeout=90000)
    caber(page)


def pedido(page, nivel):
    assert page.get_by_text("€ 0", exact=True).is_visible()
    click(page, "Frau Ziegler · Dambedei für das Kinderhaus", False)
    page.get_by_text("Ler pedido · Alemão " + nivel, exact=True).wait_for()
    click(page, "Ler cartão e preparar")
    page.get_by_text("Preparar · 1/1 · Alemão " + nivel, exact=True).wait_for()
    caber(page)
    rosinen = btn(page, "Rosinen").bounding_box()
    schokolade = btn(page, "Schokolade").bounding_box()
    assert abs(rosinen["y"] - schokolade["y"]) <= 1
    assert rosinen["x"] + rosinen["width"] <= schokolade["x"]


def conferir(page, escolha):
    click(page, "Assar a fornada")
    click(page, "Conferir a fornada")
    assert page.get_by_text("Conferência da fornada", exact=True).is_visible() or page.get_by_text("Conferência da fornada de reserva", exact=True).is_visible()
    click(page, escolha)


def evento(page):
    return page.evaluate("""() => {
      const e = JSON.parse(localStorage.getItem('id:evq:local') || '[]').concat(
        Object.keys(localStorage).filter(k => k.startsWith('id:local/l-de/events/'))
          .flatMap(k => JSON.parse(localStorage.getItem(k)).events));
      return [...new Map(e.filter(x => x.id === 'forno:1:forno-dambedei:evidencia').map(x => [x.id, x])).values()];
    }""")


def resultado(page, desfecho, paga, titulo):
    page.get_by_role("heading", name=f"{titulo} · {paga} €").wait_for(timeout=90000)
    f = save(page, PATH_FORNO)
    r = f["andamento"][CASE]["resultado"]
    assert r["confirmada"] and r["desfecho"] == desfecho and r["paga"] == paga, r
    inv = save(page, "rpg/inv")
    assert inv["items"].get("euro", 0) == paga, inv
    assert inv["ops"].count(f"forno:1:{CASE}:entrega") == 1
    assert any(m["fato"] == CASE + "-" + desfecho for m in save(page, "rpg/bonds")["bonds"]["pad-ziegler"]["memoria"])
    regs = evento(page)
    assert len(regs) == 1
    ev = regs[0]
    a = f["andamento"][CASE]
    assert ev["lang"] == "de" and ev["kind"] == "roleplay_turn" and ev["result"] == "done"
    assert ev["meta"]["tipo"] == r["evidencia"] and ev["meta"]["nivel"] == a["nivel"]
    assert ev["meta"]["desfecho"] == desfecho
    assert ev["hints"] == sum(h["nivel"] for h in a["ajudas"])
    foto(page, desfecho, page.get_by_role("heading", name=f"{titulo} · {paga} €"))
    return f, inv


def pessoas(page, frase, rotulo):
    click(page, "Pessoas", False)
    page.get_by_text("Quem lembra de você", exact=True).wait_for(timeout=90000)
    page.get_by_text(frase, exact=True).wait_for(timeout=90000)
    foto(page, rotulo, page.get_by_text(frase, exact=True))


def main():
    rel = []
    with sync_playwright() as pw:
        for modo, nivel in (("certa", "A0"), ("ruim-entregue", "B1"), ("recuperada", "A0")):
            if os.environ.get("MODO") not in (None, modo):
                continue
            print("Caso:", modo, nivel, flush=True)
            browser = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1,
                                      has_touch=True, is_mobile=True, reduced_motion="reduce")
            ctx.set_default_timeout(90000)
            ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(URL) else r.abort())
            # Emula um celular com poucos núcleos, ativando a qualidade Leve já prevista no jogo.
            ctx.add_init_script("Object.defineProperty(navigator, 'hardwareConcurrency', {get: () => 2});")
            ctx.add_init_script("""if (!localStorage.getItem('id:local/global')) localStorage.setItem('id:local/global', JSON.stringify(
                {current: 'de', langs: {de: {status: 'focus', level: '%s'}}}));""" % nivel)
            page = ctx.new_page()
            erros = []
            page.on("pageerror", lambda e: erros.append(str(e)))
            forno(page)
            if modo == "certa":
                foto(page, "lista-a0")
            pedido(page, nivel)
            if modo == "certa":
                # Tab a partir do título da etapa (foco gerenciado), até uma das duas escolhas.
                foto(page, "opcoes-a0", btn(page, "Schokolade"))
                # O foco começa no título. Tab percorre a ajuda e as escolhas, Enter confirma.
                page.keyboard.press("Tab")
                assert page.evaluate("document.activeElement.textContent").startswith("Ajuda 1")
                page.keyboard.press("Tab")
                assert page.evaluate("document.activeElement.textContent").strip() == "Rosinen"
                page.keyboard.press("Tab")
                assert page.evaluate("document.activeElement.textContent").strip() == "Schokolade"
                page.keyboard.press("Enter")
                print("  > Schokolade (teclado)", flush=True)
                conferir(page, "Sim, corresponde")
                click(page, "Entregar (6 €)")
                f, inv = resultado(page, modo, 6, "Fornada certa")
                assert f["andamento"][CASE]["resultado"]["evidencia"] == "independente"
                pessoas(page, "Obrigada! Dois sem passas, exatamente como pedi.", "pessoas-certa")
                # Reload após entrega; nenhuma nova operação nem saldo duplicado.
                page.reload(wait_until="domcontentloaded")
                forno(page, entrada=False)
                page.get_by_role("heading", name="Fornada certa · 6 €").wait_for()
                assert save(page, "rpg/inv") == inv
                click(page, "Voltar à padaria")
                page.get_by_text("Encomenda no forno", exact=True).wait_for()
                click(page, "Frau Ziegler · Dambedei für das Kinderhaus", False)
                page.get_by_role("heading", name="Fornada certa · 6 €").wait_for()
                assert save(page, "rpg/inv") == inv and len(evento(page)) == 1
                pessoas(page, "Obrigada! Dois sem passas, exatamente como pedi.", "pessoas-certa")
            elif modo == "ruim-entregue":
                foto(page, "opcoes-b1", btn(page, "Rosinen"))
                click(page, "Rosinen")
                conferir(page, "Não corresponde")
                click(page, "Entregar mesmo assim")
                f, inv = resultado(page, modo, 0, "Entrega recusada")
                pessoas(page, "Não, por favor confira a encomenda. Assim não vou levá-la.", "pessoas-ruim")
            else:
                click(page, "Ajuda 1", False)
                click(page, "Ajuda 2", False)
                click(page, "Rosinen", False)
                page.get_by_text("Assar · Alemão A0", exact=True).wait_for()
                # Retoma etapa e ajuda já gravadas.
                page.reload(wait_until="domcontentloaded")
                forno(page, entrada=False)
                page.get_by_text("Assar · Alemão A0", exact=True).wait_for()
                assert save(page, PATH_FORNO)["andamento"][CASE]["ajudas"] == [{"alvo": 0, "nivel": 2}]
                assert page.get_by_text("€ 0", exact=True).is_visible()
                ctx.set_offline(True)
                assert not page.evaluate("navigator.onLine")
                conferir(page, "Não corresponde")
                foto(page, "conferencia-ruim", btn(page, "Refazer com a reserva da Frau Hug (0 € de custo)"))
                click(page, "Refazer com a reserva da Frau Hug (0 € de custo)")
                click(page, "Conferir a fornada")
                click(page, "Sim, corresponde")
                click(page, "Entregar (4 €)")
                f, inv = resultado(page, modo, 4, "Fornada recuperada")
                assert f["andamento"][CASE]["resultado"]["evidencia"] == "assistida"
                assert f["andamento"][CASE]["ajudas"] == [{"alvo": 0, "nivel": 2}, {"alvo": "recuperacao", "nivel": 3}]
                pessoas(page, "Agora está certo! Obrigada por assar de novo.", "pessoas-recuperada")
                ctx.set_offline(False)
            assert not erros, erros
            rel.append({"nivel": nivel, "resultado": modo, "carteira": inv["items"].get("euro", 0), "sem_erro_js": True,
                        "ajudas": f["andamento"][CASE]["ajudas"], "evidencia": f["andamento"][CASE]["resultado"]["evidencia"],
                        "log_event": True, "offline": modo == "recuperada", "reload": modo != "ruim-entregue",
                        "teclado": modo == "certa", "viewport": "390x844"})
            print(rel[-1], flush=True)
            ctx.close()
            browser.close()
    destino = "resultados" + ("-" + os.environ["MODO"] if os.environ.get("MODO") else "") + ".json"
    (OUT / destino).write_text(json.dumps(rel, indent=2, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
