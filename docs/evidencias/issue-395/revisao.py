"""Regressões da revisão do #395, no mesmo servidor local do roteiro forno.py.

Falha somente um documento do armazenamento do navegador, sem API externa.
Navega pela interface real e verifica retomada, ledger, memória e Aprendi.
"""
import json
import os

from playwright.sync_api import sync_playwright

from forno import CASE, CHROME, OUT, PATH_FORNO, URL, btn, click, conferir, evento, foto, pedido, save


def abrir_forno(page, render, entrada=True):
    if entrada:
        page.goto(URL + "#hoje", wait_until="domcontentloaded")
        click(page, "Jogar")
    if render != "3d":
        # Espera a transição real do HUD 3D ao fallback, que desmonta os painéis já abertos.
        page.locator(".game-fallback").wait_for()
    click(page, "Aventura")
    click(page, "Ofício")
    click(page, "Forno da Frau Hug")


def main():
    resultados = []
    # A regressão de persistência não depende de GPU; usa o fallback 2.5D real por padrão.
    # RENDER=3d repete o mesmo teste com o HUD sobre WebGL por software.
    render = os.environ.get("RENDER", "2.5d")
    args = ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
    if render != "3d":
        args.append("--disable-webgl")
    sufixo = "-" + os.environ["MODO"].replace("/", "-") if os.environ.get("MODO") else ""
    destino = OUT / ("resultados-revisao" + sufixo + ".json")
    with sync_playwright() as pw:
        # Inclui falha na intenção, fila W01 e confirmação final, além dos três efeitos do RPG.
        for alvo, recarrega in (
            ("rpg/inv", False),
            ("rpg/bonds", True),
            ("rpg/prov", True),
            ("evidencia", True),
            ("intencao", False),
            ("confirmacao", False),
        ):
            if os.environ.get("MODO") not in (None, alvo):
                continue
            print("Falha injetada:", alvo, flush=True)
            browser = pw.chromium.launch(executable_path=CHROME, args=args)
            ctx = browser.new_context(
                viewport={"width": 390, "height": 844}, device_scale_factor=1,
                has_touch=True, is_mobile=True, reduced_motion="reduce",
            )
            ctx.set_default_timeout(90000)
            ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(URL) else r.abort())
            ctx.add_init_script("""
                Object.defineProperty(navigator, 'hardwareConcurrency', {get: () => 2});
                if (!localStorage.getItem('id:local/global'))
                    localStorage.setItem('id:local/global', JSON.stringify(
                        {current: 'de', langs: {de: {status: 'focus', level: 'A0'}}}));
                const original = Storage.prototype.setItem;
                window.falhasForno = 0;
                Storage.prototype.setItem = function(k, v) {
                    const alvo = window.falharForno;
                    const resultado = k === 'id:local/rpg/forno/encomendas'
                        ? JSON.parse(v).andamento['forno-dambedei']?.resultado : null;
                    if (alvo && (k === 'id:local/' + alvo
                        || (alvo === 'evidencia' && k === 'id:evq:local')
                        || (alvo === 'intencao' && resultado?.confirmada === false)
                        || (alvo === 'confirmacao' && resultado?.confirmada === true))) {
                        window.falhasForno++;
                        throw new DOMException('falha de gravação simulada', 'QuotaExceededError');
                    }
                    return original.call(this, k, v);
                };
            """)
            page = ctx.new_page()
            erros = []
            page.on("pageerror", lambda e: erros.append(str(e)))
            abrir_forno(page, render)
            click(page, "Aprendi")
            unidade = page.get_by_text("Eu consigo seguir instruções de trabalho", exact=False)
            assert "· nova" in unidade.inner_text()
            click(page, "Ofício")
            click(page, "Forno da Frau Hug")
            pedido(page, "A0")
            click(page, "Schokolade")
            conferir(page, "Sim, corresponde")
            page.evaluate("(alvo) => { window.falharForno = alvo }", alvo)
            click(page, "Entregar (6 €)")
            page.get_by_text("Ainda não foi possível registrar a entrega.", exact=False).wait_for()
            assert page.evaluate("window.falhasForno") > 0
            assert btn(page, "Retomar entrega").is_visible()
            registrado = save(page, PATH_FORNO)["andamento"][CASE].get("resultado")
            if alvo == "intencao":
                assert registrado is None
                assert not (save(page, "rpg/inv") or {}).get("items", {}).get("euro")
            else:
                assert registrado and not registrado["confirmada"]
            if alvo != "confirmacao":
                assert not evento(page)
            else:
                assert len(evento(page)) == 1
            if alvo == "rpg/inv":
                foto(page, "revisao-pendente")
            if alvo == "evidencia":
                # Só a fila de eventos falhou; os documentos menores do RPG estão gravados.
                assert save(page, "rpg/inv")["items"].get("euro") == 6
                assert save(page, "rpg/prov")["forno-cartao"]["quest"] == CASE
                assert any(m["fato"] == CASE + "-certa"
                           for m in save(page, "rpg/bonds")["bonds"]["pad-ziegler"]["memoria"])
                foto(page, "fila-pendente")
                click(page, "Aprendi")
                unidade.wait_for()
                assert "· nova" in unidade.inner_text(), unidade.inner_text()
                foto(page, "fila-aprendi-nova", unidade)

            if recarrega:
                page.reload(wait_until="domcontentloaded")
                abrir_forno(page, render, entrada=False)
            else:
                page.evaluate("window.falharForno = null")
            if alvo == "evidencia":
                assert btn(page, "Retomar entrega").is_visible()
                assert not evento(page)
                ctx.set_offline(True)
            click(page, "Retomar entrega")
            page.get_by_role("heading", name="Fornada certa · 6 €").wait_for()
            final = save(page, PATH_FORNO)["andamento"][CASE]["resultado"]
            assert final["confirmada"]
            inv = save(page, "rpg/inv")
            assert inv["items"].get("euro") == 6 and inv["items"].get("forno-cartao") == 1
            assert inv["ops"].count("forno:1:forno-dambedei:entrega") == 1
            memorias = save(page, "rpg/bonds")["bonds"]["pad-ziegler"]["memoria"]
            assert sum(m["fato"] == CASE + "-certa" for m in memorias) == 1
            assert save(page, "rpg/prov")["forno-cartao"]["quest"] == CASE
            assert len(evento(page)) == 1
            # Não fecha nem reabre a Aventura após entregar: Aprendi usa o estado da sessão.
            click(page, "Aprendi")
            unidade.wait_for()
            assert "· usada sem ajuda" in unidade.inner_text(), unidade.inner_text()
            if alvo == "rpg/inv":
                foto(page, "revisao-aprendi", unidade)
            if alvo == "evidencia":
                foto(page, "fila-aprendi-retomada", unidade)
            click(page, "Pessoas", False)
            page.get_by_text("Obrigada! Dois sem passas, exatamente como pedi.", exact=True).wait_for()
            assert not erros, erros
            resultados.append({
                "falha": alvo, "pendente_apos_falha": True, "recarregou_antes_de_retomar": recarrega,
                "confirmada_apos_retomar": True, "carteira": 6, "cartao": 1, "operacoes_entrega": 1,
                "memoria": 1, "procedencia": CASE, "evidencia": "usada sem ajuda na mesma sessão",
                "eventos_w01": 1, "sem_erro_js": True,
                "render": render, "viewport": "390x844",
            })
            if alvo == "evidencia":
                resultados[-1].update({
                    "efeitos_rpg_gravados_antes_da_retomada": True,
                    "eventos_w01_antes_da_retomada": 0,
                    "aprendi_antes_da_retomada": "nova",
                    "retomada_offline": True,
                })
            print(resultados[-1], flush=True)
            destino.write_text(json.dumps(resultados, indent=2, ensure_ascii=False) + "\n")
            ctx.close()
            browser.close()


if __name__ == "__main__":
    main()
