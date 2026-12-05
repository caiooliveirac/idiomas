"""Playtest do UI real, sem inserir instâncias, recompensas ou resultados no save.
Vite local: npm run dev -- --host 127.0.0.1 --port 5184 --strictPort
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers uv run --with playwright python docs/evidencias/issue-364/captura.py
"""
from playwright.sync_api import sync_playwright, expect
from datetime import datetime, timezone, timedelta
from pathlib import Path
import json
import os

ROOT = Path(__file__).resolve().parent
BASE = os.environ.get('IDIOMAS_TEST_URL', 'http://127.0.0.1:5184')
SAT = datetime(2026, 12, 5, 10, tzinfo=timezone.utc)
MON = datetime(2026, 12, 7, 10, tzinfo=timezone.utc)
WED = datetime(2026, 12, 9, 20, 30, tzinfo=timezone.utc)
PATHS = {
    'dir-historia-achado': [
        ['vista-fonte', 'vista-verso', 'vista-etiquetar'],
        ['vista-rosa', 'vista-observar', 'vista-album'],
        ['vista-fonte', 'vista-verso', 'vista-erro'],
    ],
    'dir-historia-exposicao': [
        ['expo-referencia', 'expo-ficha', 'expo-legenda'],
        ['expo-curadora', 'expo-cronologia', 'expo-dossie'],
    ],
    'dir-historia-lenda': [
        ['lenda-documento', 'lenda-texto', 'lenda-rascunho', 'lenda-duas-legendas'],
        ['lenda-voz', 'lenda-lenz', 'lenda-rascunho', 'lenda-contar'],
    ],
    'dir-historia-entrelinhas': [
        ['vida-contexto', 'vida-folha', 'vida-mesa'],
        ['vida-depoimento', 'vida-local', 'vida-voz'],
    ],
}
errors = []
results = []

def init(browser, seed, level, date, width=1160, height=925):
    ctx = browser.new_context(viewport={'width': width, 'height': height}, color_scheme='light', timezone_id='UTC')
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.clock.install(time=date)
    # O Chromium headless não tem voz alemã instalada. Simular somente a saída
    # de áudio: o jogo ainda gera a frase, controla a ajuda e grava a evidência.
    pg.add_init_script(script="""
      window.__falasSimuladas = [];
      Object.defineProperty(window, 'speechSynthesis', { value: {
        getVoices: () => [], cancel: () => {},
        speak: u => {
          window.__falasSimuladas.push({text:u.text, lang:u.lang});
          u.onstart?.(); setTimeout(() => u.onend?.(), 30);
        }
      }});
    """)
    pg.add_init_script(script=f"""
      if (!localStorage.getItem('id:local/rpg/diretor/estado'))
        localStorage.setItem('id:local/rpg/diretor/estado', JSON.stringify({{v:1,semente:{json.dumps(seed)},visita:null,meses:[]}}));
      if (!localStorage.getItem('id:local/global'))
        localStorage.setItem('id:local/global', JSON.stringify({{current:'de',langs:{{de:{{status:'focus',level:{json.dumps(level)}}}}}}}));
    """)
    return ctx, pg

def open_adv(pg):
    pg.goto(BASE + '/#campanha', wait_until='domcontentloaded', timeout=120000)
    fallback = pg.get_by_role('button', name='Cidade 2.5D')
    expect(fallback).to_be_visible(timeout=90000)
    if fallback.get_attribute('aria-pressed') != 'true':
        fallback.click()
    pg.get_by_role('button', name='Jogar', exact=True).first.click(timeout=90000)
    expect(pg.get_by_role('button', name='Aventura', exact=True)).to_be_visible(timeout=90000)
    pg.get_by_role('button', name='Aventura', exact=True).click()
    expect(pg.get_by_role('heading', name='Hoje em Freiburg')).to_be_visible(timeout=60000)
    wait_save(pg)

def wait_save(pg):
    expect(pg.get_by_role('button', name='Aventuras', exact=True)).to_be_enabled(timeout=60000)

def docs(pg):
    return pg.evaluate("""() => Object.keys(localStorage).filter(k=>k.startsWith('id:local/rpg/diretor/') && !k.endsWith('/estado')).map(k=>JSON.parse(localStorage.getItem(k)))""")

def read(pg, key):
    return pg.evaluate("(key)=>JSON.parse(localStorage.getItem('id:local/'+key)||'null')", key)

def doc(pg, ident):
    return next(i for i in docs(pg) if i['id'] == ident)

def offered(pg, family, hook=None):
    possible = [i for i in docs(pg) if i['familia'] == family and i['estado'] == 'oferecida' and (hook is None or i.get('ganchoDe') == hook)]
    assert len(possible) == 1, [(i['familia'],i['def']['titulo'],i['estado']) for i in docs(pg)]
    return possible[0]

def card(pg,i,sec):
    return pg.get_by_role('region',name=sec,exact=True).get_by_role('article',name=i['def']['titulo'],exact=True)

def shot(pg, filename, scroll=None):
    if scroll is not None:
        scroll.scroll_into_view_if_needed()
    pg.wait_for_timeout(200)
    pg.screenshot(path=str(ROOT / (filename + '.png')), animations='disabled')

def start(pg, i):
    card(pg, i, 'Ofertas do dia').get_by_role('button', name='Aceitar', exact=True).click()
    wait_save(pg)
    card(pg, i, 'Em andamento').get_by_role('button', name='Jogar', exact=True).click()
    expect(pg.get_by_role('heading', name=i['def']['titulo'], exact=True)).to_be_visible(timeout=60000)

def act(pg, i, edgeid, level, assist=False, before_answer=None):
    cur = doc(pg,i['id'])
    node = next(n for n in cur['def']['nos'] if n['id']==cur['run']['no'])
    edge = next(e for e in node['saidas'] if e['id']==edgeid)
    pg.get_by_role('button',name=edge['texto'],exact=True).click()
    if edge.get('desafio'):
        line = next(l for l in i['falas'] if l['id']==edgeid)
        # O teste usa a resposta do snapshot que o próprio jogo gerou; o clique percorre Challenge.
        v = line['nivel'][level]
        answer = v['opcoes'][v['certa']]
        if line['modalidade']=='escrever':
            texto = pg.get_by_role('textbox',name='Sua etiqueta em alemão')
            if assist:
                texto.fill('Ein historisches Original.')
                pg.get_by_role('button',name='Conferir etiqueta',exact=True).click()
                expect(pg.get_by_text('Ainda não corresponde à frase-modelo.',exact=False)).to_be_visible()
                pg.get_by_role('button',name='Mostrar modelo',exact=True).click()
                pg.get_by_role('button',name='Usar modelo',exact=True).click()
            else:
                texto.fill(answer)
            pg.get_by_role('button',name='Conferir etiqueta',exact=True).click()
            expect(pg.get_by_text('Etiqueta pronta.',exact=True)).to_be_visible()
            if before_answer:
                shot(pg,before_answer,texto)
        else:
            if assist:
                pg.get_by_role('button',name='Mostrar tradução',exact=True).click()
            if before_answer:
                shot(pg,before_answer,pg.get_by_text(v['pergunta'],exact=True))
            # Ao ativar ajuda a glosa da opção de fala fica dentro do botão, junto do alemão.
            pg.get_by_role('button',name=answer,exact=not bool(assist and v.get('opcoesGlosa'))).click()
            expect(pg.get_by_text('Certo.',exact=True)).to_be_visible(timeout=30000)
        pg.get_by_role('button',name='Continuar',exact=True).click()
    wait_save(pg)
    now = doc(pg,i['id'])
    assert now['run']['no'] == edge['para'], (edgeid,now['run']['no'])
    return now

def play(pg, i, path, level, assist=False, prefix=None, capture_choices=True):
    start(pg,i)
    for n,e in enumerate(path):
        if n == len(path)-1 and prefix and capture_choices:
            shot(pg,prefix+'-pistas',pg.get_by_role('heading',name=i['def']['titulo'],exact=True))
        act(pg,i,e,level,assist and n==0, prefix+'-leitura' if prefix and n==0 else None)
    end = doc(pg,i['id'])
    expect(card(pg,i,'Encerradas')).to_be_visible(timeout=60000)
    return end

def almanac(pg,i,filename=None, reload=False):
    pg.get_by_role('button',name='Aprendi',exact=True).click()
    expect(pg.get_by_role('heading',name='Almanaque de Freiburg')).to_be_visible(timeout=30000)
    section=pg.locator('section[aria-labelledby="almanaque-titulo"]')
    entries=section.locator('article[data-fato-id]')
    expect(entries).to_have_count(len(set(i['origem']['fatos'])),timeout=30000)
    for factid in i['origem']['fatos']:
        entry=section.locator(f'article[data-fato-id="{factid}"]')
        expect(entry).to_have_count(1)
        expect(entry.get_by_text('Descoberto em:',exact=True)).to_be_visible()
        assert entry.get_by_role('link',name='Fonte:',exact=False).first.get_attribute('href').startswith('https://')
    if filename:
        shot(pg,filename,pg.get_by_role('heading',name='Almanaque de Freiburg'))
    if reload:
        inv=read(pg,'rpg/inv')
        open_adv(pg)
        assert read(pg,'rpg/inv')==inv, (inv,read(pg,'rpg/inv'))
        almanac(pg,i)
    return entries.count()

def provenance(pg,i,filename):
    box=card(pg,i,'Encerradas')
    box.get_by_text('De onde veio esta aventura',exact=True).click()
    for fid in i['origem']['fatos']:
        expect(box.locator(f'[data-fato-id="{fid}"]')).to_be_visible()
    expect(box.get_by_role('link',name='Fonte do padrão:',exact=False).first).to_be_visible()
    assert box.get_by_role('link',name='Fonte:',exact=False).first.get_attribute('href').startswith('https://')
    box.locator('[data-fato-id]').last.evaluate('(el)=>el.scrollIntoView({block:"end"})')
    shot(pg,filename)

with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox','--disable-gpu'])
    # Três seeds do seletor completo; 2 rotas em saves frescos para cada seed.
    for seed, expected in [('historia-16','fato-fr-martinstor-reforma'),('historia-19','fato-fr-schlossberg-bismarck'),('historia-23','fato-fr-baechle-beira-rua')]:
        for route, level, band in [(0,'B1','B1'),(1,'A0','A0')]:
            ctx,pg=init(b,seed,level,SAT)
            open_adv(pg)
            i=offered(pg,'dir-historia-achado')
            assert i['origem']['fatos']==[expected],i['origem']
            label=expected.replace('fato-fr-','')
            prefix=f'{label}-rota-{route+1}'
            end=play(pg,i,PATHS[i['familia']][route],band,assist=route==1,prefix=prefix,capture_choices=False)
            assert end['estado']=='concluida'
            if route==0:
                provenance(pg,i,prefix+'-origem')
            n=almanac(pg,i,prefix+'-almanaque' if route==1 else None,reload=seed=='historia-16' and route==0)
            pg.wait_for_timeout(4600)
            ev=pg.evaluate("""(id)=>Object.keys(localStorage).filter(k=>k.startsWith('id:local/l-de/events/')).flatMap(k=>JSON.parse(localStorage.getItem(k)).events).filter(e=>e.meta?.rpg===id)""",i['id'])
            assert len(ev)==2 and len(set(e['id'] for e in ev))==2,ev
            results.append({'seed':seed,'familia':i['familia'],'fatos':i['origem']['fatos'],'padroes':i['origem']['padroes'],'rota':route+1,'nivel':level,'fim':end['run']['no'],'descobertas':n,'recompensa':read(pg,'rpg/inv'),'evidencias':len(ev)})
            print(seed,level,end['run']['no'],expected,flush=True)
            ctx.close()
    # Um erro e a revisão na próxima sessão. Nada é pago/descoberto pelo erro.
    ctx,pg=init(b,'historia-16','A0',SAT)
    open_adv(pg)
    i=offered(pg,'dir-historia-achado')
    end=play(pg,i,PATHS[i['familia']][2],'A0',assist=True,prefix=None)
    assert end['estado']=='falhou'
    shot(pg,'etiqueta-contestada',card(pg,i,'Encerradas'))
    pg.get_by_role('button',name='Aprendi',exact=True).click()
    expect(pg.get_by_text('Ainda não há descobertas culturais nesta língua.',exact=False)).to_be_visible(timeout=30000)
    pg.clock.set_system_time(SAT+timedelta(days=1))
    open_adv(pg)
    j=offered(pg,'dir-historia-achado',f"dir:{i['id']}:final")
    assert j['origem']['fatos']==i['origem']['fatos']
    assert any(l['id']=='vista-retificacao' for l in j['falas'])
    end=play(pg,j,['vista-retificacao','vista-observar','vista-album'],'A0',assist=True,prefix='retificacao',capture_choices=False)
    assert end['estado']=='concluida'
    shot(pg,'etiqueta-retificada',card(pg,j,'Encerradas'))
    almanac(pg,j)
    results.append({'seed':'historia-16','revisao':j['ganchoDe'],'fatos':j['origem']['fatos'],'fim':end['run']['no']})
    ctx.close()
    # Mostra universitária: escrever a etiqueta em alemão (duas faixas).
    for band in ['B1','A0']:
        ctx,pg=init(b,'historia-18',band,MON)
        open_adv(pg)
        i=offered(pg,'dir-historia-exposicao')
        start(pg,i)
        act(pg,i,'expo-referencia',band)
        act(pg,i,'expo-ficha',band)
        end=act(pg,i,'expo-legenda',band,band=='A0','mostra-legenda-'+band.lower())
        assert end['estado']=='concluida'
        almanac(pg,i)
        pg.wait_for_timeout(4600)
        ev=pg.evaluate("""(id)=>Object.keys(localStorage).filter(k=>k.startsWith('id:local/l-de/events/')).flatMap(k=>JSON.parse(localStorage.getItem(k)).events).filter(e=>e.meta?.rpg===id && e.modality==='write')""",i['id'])
        assert len(ev)==1 and ev[0]['meta']['tipo']==('assistida' if band=='A0' else 'independente'),ev
        results.append({'seed':'historia-18','familia':i['familia'],'fatos':i['origem']['fatos'],'fim':end['run']['no'],'nivel':band,'escrita':ev[0]['meta']['tipo']})
        ctx.close()
    # Lenda de Schwabentor, móvel A0, prova de classes e fontes lado a lado.
    ctx,pg=init(b,'historia-1','A0',WED,390,844)
    open_adv(pg)
    i=offered(pg,'dir-historia-lenda')
    assert 'fato-fr-schwabentor-mercador' in i['origem']['fatos']
    end=play(pg,i,PATHS[i['familia']][1],'A0',assist=True,prefix='lenda-mobile',capture_choices=False)
    assert end['estado']=='concluida'
    # Garantir que não haja rolagem horizontal no almanaque a 390 px.
    almanac(pg,i,'almanaque-lenda-mobile')
    pg.locator('section[aria-labelledby="almanaque-titulo"] article[data-fato-id="fato-fr-schwabentor-mercador"]').evaluate('(el)=>el.scrollIntoView({block:"center"})')
    shot(pg,'almanaque-lenda-fonte')
    assert pg.evaluate('window.__falasSimuladas.some(f=>f.lang==="de-DE")')
    assert pg.locator('section[aria-labelledby="almanaque-titulo"]').evaluate('(e)=>e.scrollWidth <= e.clientWidth + 1')
    results.append({'seed':'historia-1','familia':i['familia'],'fatos':i['origem']['fatos'],'fim':end['run']['no'],'viewport':'390x844'})
    ctx.close()
    # Dois capítulos em dias jogados. A mesma vida e a memória atravessam o reload.
    ctx,pg=init(b,'historia-3','A0',SAT)
    open_adv(pg)
    i=offered(pg,'dir-historia-entrelinhas')
    end=play(pg,i,PATHS[i['familia']][1],'A0',assist=True,prefix=None)
    assert end['estado']=='concluida'
    pg.clock.set_system_time(SAT+timedelta(days=7))
    open_adv(pg)
    j=offered(pg,'dir-historia-entrelinhas',f"dir:{i['id']}:final")
    assert j['origem']['fatos']==i['origem']['fatos']
    start(pg,j)
    shot(pg,'capitulo-dois',pg.get_by_role('heading',name=j['def']['titulo'],exact=True))
    act(pg,j,'lembrar-fato','A0')
    act(pg,j,'recado-almanaque','A0',True)
    end=act(pg,j,'vida-mesa','A0')
    assert end['estado']=='concluida'
    almanac(pg,i,'capitulo-almanaque-unico',reload=True)
    results.append({'seed':'historia-3','familia':i['familia'],'fatos':j['origem']['fatos'],'gancho':j['ganchoDe'],'fim':end['run']['no']})
    ctx.close()
    b.close()

assert not errors, errors
(ROOT/'resultado.json').write_text(json.dumps({'testes':results,'errosJs':errors,'audioSimulado':True,'modo':'Cidade 2.5D'},indent=2,ensure_ascii=False)+'\n')
print('Playtest concluído:',len(results),'jogadas, sem erros JS.',flush=True)
