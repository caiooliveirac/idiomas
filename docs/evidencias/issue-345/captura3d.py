from playwright.sync_api import sync_playwright, expect
import os
from pathlib import Path
# Smoke do HUD 3D por software, contra o dev local; nenhum dado real.
ROOT = Path(__file__).resolve().parent
BASE = os.environ.get("IDIOMAS_TEST_URL", "http://127.0.0.1:5176")
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1024,'height':768},color_scheme='light',timezone_id='UTC')
    pg.add_init_script("""localStorage.setItem('id:local/rpg/diretor/estado', JSON.stringify({v:1,semente:'semente-A',visita:null,meses:[]}));""")
    pg.on('pageerror',lambda e:print('PAGE ERROR',e,flush=True))
    pg.goto(BASE+'/#campanha',wait_until='domcontentloaded',timeout=120000)
    expect(pg.get_by_role('button',name='3D atual')).to_be_visible(timeout=90000)
    # Confirm the actual 3D scene is ready (the preview button includes the level).
    expect(pg.locator('canvas').first).to_be_visible(timeout=90000)
    pg.get_by_role('button',name='Jogar',exact=True).first.click(timeout=90000)
    btn=pg.get_by_role('button',name='Aventura (U)',exact=True)
    expect(btn).to_be_visible(timeout=90000)
    # Software WebGL pode deixar a animação entre quadros muito lenta; o botão é visível.
    btn.click(force=True,timeout=90000)
    expect(pg.get_by_role('heading',name='Hoje em Freiburg')).to_be_visible(timeout=60000)
    expect(pg.get_by_role('button',name='Aventuras',exact=True)).to_be_enabled(timeout=60000)
    print('3D atual -> Jogar -> Aventura (HUD): OK',flush=True)
    pg.screenshot(path=str(ROOT/'07-jogar-3d.png'),animations='disabled')
    b.close()
