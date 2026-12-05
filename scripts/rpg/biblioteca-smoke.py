"""Smoke visual local: uv run --with playwright python scripts/rpg/biblioteca-smoke.py
Requer npm run dev -- --host 127.0.0.1 --port 5178 e Chromium do Playwright.
"""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json
import os

os.chdir(Path(__file__).resolve().parents[2])
TOTAL = sum(len(json.loads(f.read_text())) for f in Path("src/data/rpg/biblioteca").glob("*.json"))
with sync_playwright() as p:
    b=p.chromium.launch(headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=b.new_page(viewport={'width':1440,'height':1100}, device_scale_factor=1, locale='pt-BR', color_scheme='light')
    errors=[]
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto('http://127.0.0.1:5178/#lab',wait_until='domcontentloaded')
    page.get_by_role('button',name='Biblioteca criativa do RPG',exact=True).click(timeout=60000)
    page.get_by_role('heading',name='Biblioteca criativa do RPG',exact=True).wait_for()
    assert page.get_by_text(f'{TOTAL} resultados · Busca contextual, sem rede').is_visible()
    page.get_by_label('Natureza',exact=True).select_option('misterio')
    page.get_by_label('Modalidade',exact=True).select_option('investigacao')
    page.get_by_label('Duração',exact=True).select_option('curto')
    page.get_by_label('Buscar por texto').fill('fotografia')
    assert page.get_by_role('heading',name='Fotografia sem data',exact=True).is_visible()
    assert page.get_by_text('1 resultado · Busca contextual, sem rede').is_visible()
    page.get_by_text('Ficha completa: rotas, evidência e direitos',exact=True).click()
    assert page.get_by_text('Soluções alternativas',exact=True).is_visible()
    links=page.locator('article a')
    assert links.count()>=1
    assert links.first.get_attribute('href').startswith('https://')
    Path('docs/evidencias/issue-346').mkdir(parents=True,exist_ok=True)
    # Enquadrar página com filtros e resultado completo, sem elemento de developer tools.
    page.evaluate('window.scrollTo(0, 0)')
    page.screenshot(path='docs/evidencias/issue-346/biblioteca-misterio.png',animations='disabled',full_page=True)
    page.get_by_role('button',name='Limpar filtros',exact=True).click()
    page.get_by_label('Natureza',exact=True).select_option('recorrente')
    page.get_by_label('Tom',exact=True).select_option('afeto')
    page.get_by_label('Duração',exact=True).select_option('varios-capitulos')
    assert page.locator('article').count()>1
    assert not page.get_by_role('heading',name='Fotografia sem data').count()
    page.evaluate('window.scrollTo(0, 0)')
    page.set_viewport_size({'width':1440,'height':1450})
    page.screenshot(path='docs/evidencias/issue-346/biblioteca-reencontros.png',animations='disabled')
    page.set_viewport_size({'width':1440,'height':1100})
    page.get_by_role('button',name='Limpar filtros',exact=True).click()
    page.get_by_role('button',name='Homenagens seguras',exact=True).click()
    page.get_by_label('Buscar por texto').fill('Wandergeselle')
    assert page.get_by_text('Transformação original',exact=True).is_visible()
    assert page.get_by_role('heading',name='Rito de ofício',exact=True).is_visible()
    Path('docs/evidencias/issue-342').mkdir(parents=True,exist_ok=True)
    page.evaluate('window.scrollTo(0, 0)')
    page.screenshot(path='docs/evidencias/issue-342/biblioteca-homenagens.png',animations='disabled',full_page=True)
    page.get_by_role('button',name='Limpar filtros',exact=True).click()
    page.get_by_role('button',name='Anti-padrões',exact=True).click()
    page.get_by_label('Buscar por texto').fill('fetch quest')
    assert page.get_by_role('heading',name='Evitar',exact=True).count()>=1
    page.evaluate('window.scrollTo(0, 0)')
    page.screenshot(path='docs/evidencias/issue-346/biblioteca-anti-padroes.png',animations='disabled',full_page=True)
    page.get_by_label('Buscar por texto').fill('zzzz-inexistente')
    assert page.get_by_text('Nenhum padrão combina com a consulta').is_visible()
    page.get_by_role('button',name='Limpar filtros',exact=True).first.click()
    page.get_by_role('button',name='Padrões',exact=True).click()
    page.get_by_label('Marcador (tag)').select_option('nostalgia')
    assert page.locator('article').count()>0
    # Check mobile layout and no horizontal overflow in library.
    page.set_viewport_size({'width':390,'height':844})
    page.get_by_label('Buscar por texto').fill('Wandergeselle')
    assert page.get_by_role('heading',name='Rito de ofício',exact=True).is_visible()
    assert page.locator('section[aria-labelledby="biblioteca-titulo"]').evaluate('(e) => e.scrollWidth <= e.clientWidth + 2')
    page.evaluate('window.scrollTo(0, 0)')
    page.screenshot(path='docs/evidencias/issue-346/biblioteca-mobile.png',animations='disabled',full_page=True)
    print(json.dumps({'checks':'ok','page_errors':errors,'screenshots':5},ensure_ascii=False))
    assert not errors, errors
    b.close()
