from playwright.sync_api import sync_playwright, expect
from datetime import datetime, timezone
import os,json,re
from pathlib import Path
# Rodar contra npm run dev -- --host 127.0.0.1 --port 5176.
# Requer playwright no ambiente Python. Não depende de produção nem do Artifact.
ROOT=Path(__file__).resolve().parent
BASE=os.environ.get('IDIOMAS_TEST_URL','http://127.0.0.1:5176')
DATE=datetime(2026,12,5,10,0,tzinfo=timezone.utc)
def init(page, seed, level='B1'):
    page.clock.install(time=DATE)
    page.add_init_script(script=f"""if (!localStorage.getItem('id:local/rpg/diretor/estado')) localStorage.setItem('id:local/rpg/diretor/estado', JSON.stringify({{v:1,semente:{json.dumps(seed)},visita:null,meses:[]}})); if (!localStorage.getItem('id:local/global')) localStorage.setItem('id:local/global', JSON.stringify({{current:'de',langs:{{de:{{status:'focus',level:{json.dumps(level)}}}}}}}));""")
    page.on('pageerror',lambda e:print('PAGE ERROR',e,flush=True))
def open_adv(pg):
    pg.goto(BASE+'/#campanha',wait_until='domcontentloaded',timeout=120000)
    expect(pg.get_by_role('button',name='Cidade 2.5D')).to_be_visible(timeout=90000)
    if pg.get_by_role('button',name='Cidade 2.5D').get_attribute('aria-pressed')!='true':
        pg.get_by_role('button',name='Cidade 2.5D').click()
    btn=pg.get_by_role('button', name='Jogar',exact=True)
    print('click Jogar',flush=True)
    # app navigation toolbar Jogar leads fullscreen game; avoids heavy 3D in the container
    btn.first.click(timeout=90000)
    expect(pg.get_by_role('button',name='Aventura',exact=True)).to_be_visible(timeout=90000)
    pg.get_by_role('button',name='Aventura',exact=True).click()
    expect(pg.get_by_role('heading',name='Hoje em Freiburg')).to_be_visible(timeout=60000)
    expect(pg.get_by_role('button',name='Aventuras',exact=True)).to_be_enabled(timeout=60000)
    print('opened adventure',flush=True)
def shot(pg,n,scroll=None):
    if scroll: scroll.scroll_into_view_if_needed()
    pg.wait_for_timeout(300)
    pg.screenshot(path=f'{ROOT}/{n}.png',animations='disabled')
def read(pg,key):
    return pg.evaluate("(key)=>JSON.parse(localStorage.getItem('id:local/'+key)||'null')",key)
def docs(pg):
    return pg.evaluate("""() => Object.keys(localStorage).filter(k=>k.startsWith('id:local/rpg/diretor/') && !k.endsWith('/estado')).map(k=>JSON.parse(localStorage.getItem(k)))""")
def card(pg, natureza, sec):
    return pg.get_by_role('region',name=sec,exact=True).get_by_role('article').filter(has_text=natureza).first
def wait_save(pg):
    expect(pg.get_by_role('button',name='Aventuras',exact=True)).to_be_enabled(timeout=30000)
def route_a(pg):
    a=card(pg,'Ajuda cotidiana','Ofertas do dia')
    a.get_by_role('button',name='Aceitar',exact=True).click()
    ac=card(pg,'Ajuda cotidiana','Em andamento')
    expect(ac).to_be_visible(timeout=30000)
    wait_save(pg)
    shot(pg,'02-em-andamento',ac)
    # archive/resume and abandonment confirmation; no progress lost
    ac.get_by_role('button',name='Arquivar',exact=True).click()
    ar=card(pg,'Ajuda cotidiana','Arquivadas')
    expect(ar).to_be_visible(timeout=30000)
    ar.get_by_role('button',name='Retomar',exact=True).click()
    expect(ac).to_be_visible(timeout=30000)
    ac.get_by_role('button',name='Abandonar',exact=True).click()
    expect(ac.get_by_text('Você não perde itens, dinheiro nem o progresso.')).to_be_visible()
    ac.get_by_role('button',name='Confirmar abandono').click()
    expect(ar.get_by_text('Abandonada',exact=True)).to_be_visible(timeout=30000)
    ar.get_by_role('button',name='Retomar',exact=True).click()
    expect(ac).to_be_visible(timeout=30000)
    ac.get_by_role('button',name='Jogar',exact=True).click()
    pg.get_by_role('button',name='Ler o recado e comparar a marca').click()
    pg.get_by_role('button',name='Mostrar tradução').click()
    expect(pg.get_by_text('Você praticou')).not_to_be_visible()
    ans=pg.get_by_role('button',name=re.compile(r'Conferir se tem|uma estrela azul|um botão vermelho|uma flor desenhada|um gato bordado'))
    ans.first.click()
    pg.get_by_role('button',name='Continuar',exact=True).click()
    expect(pg.get_by_text(re.compile('A marca confere'))).to_be_visible(timeout=30000)
    pg.get_by_role('button',name='Confirmar a descrição e encaminhar a devolução').click()
    enc=card(pg,'Ajuda cotidiana','Encerradas')
    expect(enc.get_by_text('Recompensa registrada:')).to_be_visible(timeout=30000)
    wait_save(pg)
    assert read(pg,'rpg/inv')['items']['euro']==2
    print('route A complete',json.dumps(read(pg,'rpg/inv'),ensure_ascii=False),flush=True)
    # decline second offer to demonstrate that it persists
    c=card(pg,'Encontro recorrente','Ofertas do dia')
    c.get_by_role('button',name='Agora não',exact=True).click()
    expect(card(pg,'Encontro recorrente','Encerradas').get_by_text('Recusada',exact=True)).to_be_visible(timeout=30000)
    shot(pg,'03-encerradas',enc)
    # force event queue to have time to flush
    pg.wait_for_timeout(4500)
    ev=pg.evaluate("""() => Object.keys(localStorage).filter(k=>k.startsWith('id:local/l-de/events/')).flatMap(k=>JSON.parse(localStorage.getItem(k)).events).filter(e=>e.meta?.rpg?.startsWith('dir-'))""")
    assert len(ev)==1,ev
    assert ev[0]['meta']['tipo']=='assistida'
    d=docs(pg)
    print('route A docs',[(i['estado'],i['familia'],[r['chave'] for r in i['recibos']]) for i in d],flush=True)
    assert sum(i['estado']=='concluida' for i in d)==1
    return d
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--disable-gpu'])
    ctx=b.new_context(viewport={'width':1440,'height':1080},color_scheme='light',timezone_id='UTC')
    pg=ctx.new_page()
    init(pg,'semente-A','B1')
    open_adv(pg)
    shot(pg,'01-ofertas')
    before=docs(pg)
    print('initial docs',[(i['familia'],i['def']['titulo'],i['slots']['pessoa']['nome'],i['slots']['objeto']['nome']) for i in before],flush=True)
    route_a(pg)
    # next day with the same browser save. Reload app, do not manufacture any quest results.
    pg.clock.set_system_time(datetime(2026,12,6,10,0,tzinfo=timezone.utc))
    open_adv(pg)
    assert read(pg,'rpg/inv')['items']['euro']==2
    enc=card(pg,'Ajuda cotidiana','Encerradas')
    expect(enc.get_by_text('Recompensa registrada:')).to_be_visible(timeout=30000)
    shot(pg,'04-dia-seguinte',enc)
    ctx.close()
    # Separate fresh save; choose the social/notice route at A0, then complete recurring encounter.
    ctx2=b.new_context(viewport={'width':1440,'height':1080},color_scheme='light',timezone_id='UTC')
    p2=ctx2.new_page(); init(p2,'outro-save','A0'); open_adv(p2)
    a=card(p2,'Ajuda cotidiana','Ofertas do dia')
    a.get_by_role('button',name='Aceitar',exact=True).click()
    ac=card(p2,'Ajuda cotidiana','Em andamento'); ac.get_by_role('button',name='Jogar').click()
    p2.get_by_role('button',name='Propor um aviso que não revele a pista').click()
    p2.get_by_role('button',name='Mostrar tradução').click()
    p2.get_by_role('button',name=re.compile('Bitte, fragen Sie')).click()
    p2.get_by_role('button',name='Continuar',exact=True).click()
    enc2=card(p2,'Ajuda cotidiana','Encerradas')
    expect(enc2.get_by_text('Recompensa registrada:')).to_be_visible(timeout=30000)
    wait_save(p2)
    inv2=read(p2,'rpg/inv')
    assert inv2['items']=={'euro':1,'dir-cartao-achados':1},inv2
    print('route B complete',inv2,flush=True)
    c2=card(p2,'Encontro recorrente','Ofertas do dia')
    c2.get_by_role('button',name='Aceitar',exact=True).click()
    c2=card(p2,'Encontro recorrente','Em andamento'); c2.get_by_role('button',name='Jogar').click()
    p2.get_by_role('button',name='Inventar um cumprimento em parceria').click()
    p2.get_by_role('button',name=re.compile('Machen wir das zusammen')).click()
    p2.get_by_role('button',name='Continuar',exact=True).click()
    expect(card(p2,'Encontro recorrente','Encerradas').get_by_text('Recompensa registrada:')).to_be_visible(timeout=30000)
    wait_save(p2)
    p2.wait_for_timeout(4500)
    print('route B + encounter',read(p2,'rpg/inv'),flush=True)
    p2.clock.set_system_time(datetime(2026,12,6,10,0,tzinfo=timezone.utc))
    open_adv(p2)
    expect(p2.get_by_role('heading',name='O caderno tem uma resposta')).to_be_visible(timeout=30000)
    expect(p2.get_by_role('heading',name='Desde a última visita')).to_be_visible(timeout=30000)
    shot(p2,'05-gancho-amadurecido')
    assert read(p2,'rpg/inv')['items']['euro']==1
    # The access won at the noticeboard opens a real route in a *new* Caderno snapshot.
    follow=card(p2,'Encontro recorrente','Ofertas do dia')
    follow.get_by_role('button',name='Aceitar',exact=True).click()
    card(p2,'Encontro recorrente','Em andamento').get_by_role('button',name='Jogar').click()
    expect(p2.get_by_role('button',name='Deixar um convite no balcão de achados (acesso conquistado)')).to_be_visible()
    shot(p2,'08-rota-acesso')
    p2.get_by_role('button',name='Deixar um convite no balcão de achados (acesso conquistado)').click()
    expect(card(p2,'Encontro recorrente','Encerradas').get_by_text('Recompensa registrada:')).to_be_visible(timeout=30000)
    wait_save(p2)
    assert read(p2,'rpg/inv')['items']['euro']==1
    # The first two language challenges are still the only roleplay_turn events in this save.
    ev2=p2.evaluate("""() => Object.keys(localStorage).filter(k=>k.startsWith('id:local/l-de/events/')).flatMap(k=>JSON.parse(localStorage.getItem(k)).events).filter(e=>e.meta?.rpg?.startsWith('dir-'))""")
    assert len(ev2)==2,ev2
    print('next day docs',[(i['familia'],i['estado'],i.get('ganchoDe')) for i in docs(p2)],flush=True)
    ctx2.close()
    mobile=b.new_context(viewport={'width':390,'height':844},color_scheme='light',timezone_id='UTC',is_mobile=True,has_touch=True)
    mp=mobile.new_page(); init(mp,'save-mobile','A0'); open_adv(mp)
    expect(mp.get_by_role('heading',name='Hoje em Freiburg')).to_be_visible()
    assert mp.get_by_role('dialog',name='Aventura').evaluate('(el)=>el.scrollWidth<=el.clientWidth+1')
    shot(mp,'06-celular')
    print('PASS: duas rotas, transições, dia seguinte e layout móvel',flush=True)
    b.close()
