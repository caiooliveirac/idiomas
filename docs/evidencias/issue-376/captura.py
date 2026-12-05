"""Playtest da costura #376 via UI real. Só perfil, semente e data são inicializados.
Reproduzir contra Vite local; todas as outras URLs são bloqueadas pelo Chromium.
  npm run dev -- --host 127.0.0.1 --port 5187 --strictPort
  PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers uv run --with playwright python docs/evidencias/issue-376/captura.py
"""
from pathlib import Path
from datetime import datetime, timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
import os
import json
import re

ROOT = Path(__file__).resolve().parent
BASE = os.environ.get('IDIOMAS_TEST_URL', 'http://127.0.0.1:5187')
errors = []
results = []

def date(day):
    return datetime.fromisoformat(day+'T10:00:00+00:00')

def init(browser, seed, level, day='2026-12-07', width=1160, height=925, only_date=False):
    ctx = browser.new_context(viewport={'width':width,'height':height}, color_scheme='light', timezone_id='UTC', reduced_motion='reduce')
    def local_only(route):
        u = urlsplit(route.request.url)
        if u.netloc == urlsplit(BASE).netloc or u.scheme in ('blob','data'):
            route.continue_()
        else:
            route.abort()
    ctx.route('**/*', local_only)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    if only_date:
        pg.clock.set_fixed_time(date(day))
    else:
        pg.clock.install(time=date(day))
    # Voz alemã ausente no container. Simula somente o mecanismo de síntese,
    # não as falas, respostas, validação, recompensas ou fatos do jogo.
    pg.add_init_script("""
      Object.defineProperty(window, 'speechSynthesis', { value: {
        getVoices: () => [], cancel: () => {},
        speak: u => {u.onstart?.(); setTimeout(() => u.onend?.(), 30);}
      }});
    """)
    pg.add_init_script(f"""
      if (!localStorage.getItem('id:local/rpg/diretor/estado'))
        localStorage.setItem('id:local/rpg/diretor/estado',JSON.stringify({{v:1,semente:{json.dumps(seed)},visita:null,meses:[]}}))
      if (!localStorage.getItem('id:local/global'))
        localStorage.setItem('id:local/global',JSON.stringify({{current:'de',langs:{{de:{{status:'focus',level:{json.dumps(level)}}}}}}}))
    """)
    return ctx,pg

def docs(pg):
    return pg.evaluate(r"""() => Object.keys(localStorage)
      .filter(k=>/^id:local\/rpg\/diretor\/\d{4}-\d{2}\/dir-/.test(k))
      .map(k=>JSON.parse(localStorage.getItem(k)))""")

def mesma_visita(antes,depois):
    a={i['id']:i for i in antes}
    b={i['id']:i for i in depois}
    assert a.keys()==b.keys(), (a.keys(),b.keys())
    for ident in a:
        for campo in ('def','origem','slots','estado','run','historico','recibos','falas'):
            assert a[ident][campo]==b[ident][campo], (ident,campo,a[ident][campo],b[ident][campo])

def read(pg,key):
    return pg.evaluate("(key)=>JSON.parse(localStorage.getItem('id:local/'+key)||'null')",key)

def doc(pg,i):
    return next(x for x in docs(pg) if x['id']==i['id'])

def wait_save(pg):
    expect(pg.get_by_role('button',name='Aventuras',exact=True)).to_be_enabled(timeout=60000)
    expect(pg.get_by_role('alert').filter(has_text='Não foi possível salvar')).to_have_count(0)

def world(pg, mode='Cidade 2.5D'):
    pg.goto(BASE+'/#campanha',wait_until='domcontentloaded',timeout=120000)
    switch=pg.get_by_role('button',name=mode,exact=True)
    expect(switch).to_be_visible(timeout=90000)
    if switch.get_attribute('aria-pressed')!='true':
        switch.click(force=True)
    pg.get_by_role('button',name='Jogar',exact=True).first.click(timeout=90000)

def cidade(pg):
    pg.get_by_role('button',name='Menu do jogo',exact=True).click()
    pg.get_by_role('button',name='Cidade',exact=True).click()
    expect(pg.get_by_role('heading',name='Onde está cada um agora')).to_be_visible(timeout=60000)
    # A primeira visita da Cidade gera as ofertas sem precisar abrir o Diário.
    expect(pg.locator('[data-encontro-id]').first).to_be_visible(timeout=60000)
    wait_save(pg)

def oferecida(pg,family):
    i=[i for i in docs(pg) if i['familia']==family and i['estado']=='oferecida']
    assert len(i)==1, [(x['familia'], x['estado'], x['momento']['dia']) for x in docs(pg)]
    return i[0]

def card(pg,i):
    return pg.locator(f'article[data-aventura-id="{i["id"]}"]')

def shot(pg,name,loc=None,element=False):
    if loc is not None:
        loc.scroll_into_view_if_needed(timeout=30000)
    pg.wait_for_timeout(150)
    if element:
        loc.screenshot(path=str(ROOT/(name+'.png')),animations='disabled',timeout=60000)
    else:
        pg.screenshot(path=str(ROOT/(name+'.png')),animations='disabled')

def abrir_sinal(pg,i):
    signal=pg.locator(f'[data-encontro-id="{i["id"]}"]')
    expect(signal).to_be_visible(timeout=30000)
    signal.click()
    wait_save(pg)
    expect(card(pg,i)).to_be_visible(timeout=30000)
    # A seta navega para esta oferta, não só para o começo do Diário.
    expect(card(pg,i)).to_be_focused()
    return card(pg,i)

def archive_others(pg,keep=None):
    for q in docs(pg):
        if q['estado']=='oferecida' and (not keep or q['id']!=keep['id']):
            card(pg,q).get_by_role('button',name='Arquivar',exact=True).click()
            wait_save(pg)
            assert doc(pg,q)['estado']=='arquivada'

def enter(pg,i,take=True):
    if take:
        card(pg,i).get_by_role('button',name='Aceitar',exact=True).click()
        wait_save(pg)
    card(pg,i).get_by_role('button',name='Jogar',exact=True).click()
    expect(pg.get_by_role('heading',name=i['def']['titulo'],exact=True)).to_be_visible(timeout=30000)

def act(pg,i,edge_id,band,shot_name=None,assist=False):
    cur=doc(pg,i)
    node=next(n for n in cur['def']['nos'] if n['id']==cur['run']['no'])
    edge=next(e for e in node['saidas'] if e['id']==edge_id)
    button=pg.get_by_role('button',name=edge['texto'],exact=True)
    if shot_name and not edge.get('desafio'):
        assert pg.locator('.dir-diary .btn.text-left > span').evaluate_all("(els)=>els.every(el=>el.scrollWidth<=el.clientWidth+1)"), 'Texto de opção cortado'
        shot(pg,shot_name,button)
    button.click()
    if edge.get('desafio'):
        line=next(l for l in cur['falas'] if l['id']==edge_id)
        var=line['nivel'][band]
        answer=var['opcoes'][var['certa']]
        if line['modalidade']=='escrever':
            pg.get_by_role('textbox',name='Sua etiqueta em alemão').fill(answer)
            pg.get_by_role('button',name='Conferir etiqueta',exact=True).click()
            expect(pg.get_by_text('Etiqueta pronta.',exact=True)).to_be_visible()
            if shot_name:
                shot(pg,shot_name)
        else:
            if assist:
                pg.get_by_role('button',name='Mostrar tradução',exact=True).click()
            if shot_name:
                shot(pg,shot_name,pg.get_by_text(var['pergunta'],exact=True))
            pg.get_by_role('button',name=answer,exact=not bool(assist and var.get('opcoesGlosa'))).click()
            expect(pg.get_by_text('Certo.',exact=True)).to_be_visible(timeout=30000)
        pg.get_by_role('button',name='Continuar',exact=True).click()
    wait_save(pg)
    assert doc(pg,i)['run']['no']==edge['para'], (edge_id,doc(pg,i)['run']['no'])

def events(pg,i):
    return pg.evaluate("""(id)=>Object.keys(localStorage).filter(k=>k.startsWith('id:local/l-de/events/'))
      .flatMap(k=>JSON.parse(localStorage.getItem(k)).events).filter(e=>e.meta?.rpg===id)""",i['id'])

def almanac(pg,i,filename):
    pg.get_by_role('button',name='Aprendi',exact=True).click()
    expect(pg.get_by_role('heading',name='Almanaque de Freiburg')).to_be_visible(timeout=30000)
    section=pg.locator('section[aria-labelledby="almanaque-titulo"]')
    for fid in i['origem']['fatos']:
        entry=section.locator(f'article[data-fato-id="{fid}"]')
        expect(entry).to_have_count(1)
        expect(entry.get_by_text('Descoberto em:',exact=True)).to_be_visible()
        assert entry.get_by_role('link',name='Fonte:',exact=False).first.get_attribute('href').startswith('https://')
    shot(pg,filename,section.locator('article').first)

if __name__ == '__main__':
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--no-sandbox','--disable-gpu'])
        for route,level,edges,final in [
            ('etiqueta','B1',['expo-referencia','expo-ficha','expo-legenda'],'legenda'),
            ('mesa','A0',['expo-curadora','expo-cronologia','expo-dossie'],'consulta'),
        ]:
            ctx,pg=init(b,'costura-5',level)
            world(pg)
            cidade(pg)
            i=oferecida(pg,'dir-historia-exposicao')
            assert i['origem']['fatos']==['fato-fr-universidade-aulas'], i['origem']
            if route=='etiqueta':
                shot(pg,'01-encontro-cidade',pg.locator(f'[data-encontro-id="{i["id"]}"]'))
            box=abrir_sinal(pg,i)
            expect(box.get_by_text('versão de bolso',exact=False)).to_be_visible()
            if route=='etiqueta':
                shot(pg,'02-oferta-no-diario',box,True)
                # A mesma porta do arquivo está disponível no mapa 2.5D, sem
                # simular a caminhada física. O clique percorre visit -> evento
                # idiomas:rpg-abrir -> cartão focado, não altera o save.
                antes=docs(pg)
                pg.get_by_role('button',name='Fechar (Esc)',exact=True).click()
                pg.get_by_role('button',name='Mapa',exact=True).click()
                porta=pg.get_by_role('button',name=re.compile(r'Arquivo.*Mostra de papel'))
                expect(porta).to_be_visible(timeout=60000)
                shot(pg,'17b-porta-arquivo-25d',porta)
                porta.click()
                wait_save(pg)
                box=card(pg,i)
                expect(box).to_be_focused()
                shot(pg,'18-porta-arquivo-abre-oferta',box)
                mesma_visita(antes,docs(pg))
            archive_others(pg,i)
            box.get_by_role('button',name='Aceitar',exact=True).click()
            wait_save(pg)
            assert doc(pg,i)['estado']=='aceita'
            if route=='etiqueta':
                shot(pg,'03-aceita',card(pg,i),True)
            enter(pg,i,False)
            for k,e in enumerate(edges):
                act(pg,i,e,level,
                    ('04-rota-etiqueta' if route=='etiqueta' else '06-rota-mesa') if k==2 else None,
                    assist=route=='mesa' and k==0)
            end=doc(pg,i)
            assert end['estado']=='concluida' and end['run']['no']==final
            expect(card(pg,i).get_by_text('Recompensa registrada:',exact=True)).to_be_visible()
            shot(pg,'05-recompensa-etiqueta' if route=='etiqueta' else '07-recompensa-mesa',card(pg,i),True)
            pg.wait_for_timeout(4200)
            ev=events(pg,i)
            assert len(ev)==len(set(e['id'] for e in ev))== (3 if route=='etiqueta' else 2), ev
            inv=read(pg,'rpg/inv')
            if route=='etiqueta':
                assert inv['items']['euro']==3
                # Dois dias depois: as outras ofertas foram guardadas, ninguém foi obrigado a jogá-las.
                for day in ['2026-12-08','2026-12-09']:
                    pg.clock.set_fixed_time(date(day))
                    world(pg)
                    cidade(pg)
                    if day.endswith('08'):
                        pg.get_by_role('button',name='Aventuras',exact=True).click()
                        wait_save(pg)
                        archive_others(pg)
                    else:
                        j=oferecida(pg,'dir-walz')
                        shot(pg,'08-cidade-reencontro',pg.locator(f'[data-encontro-id="{j["id"]}"]'))
                        jc=abrir_sinal(pg,j)
                        expect(jc.get_by_text('A curadora contou a história da vitrine.',exact=False)).to_be_visible()
                        shot(pg,'09-o-viajante-lembra',jc,True)
                        # O estado do viajante é oferta real, não mensagem artificial de lembrete.
                        assert j['memoriaNarrativa'] and any(f['chave']=='dir-exposicao:etiqueta' and f['valor']=='cuidada' for f in j['memoriaNarrativa'])
                assert read(pg,'rpg/inv')==inv
                pg.get_by_role('button',name=re.compile(r'^Pessoas')).click()
                m=pg.get_by_text('Unser Muster ist jetzt gut beschriftet.',exact=True)
                expect(m).to_be_visible(timeout=30000)
                shot(pg,'10-memoria-em-pessoas',m)
                almanac(pg,i,'11-almanaque')
                pg.get_by_role('button',name='Aventuras',exact=True).click()
                wait_save(pg)
                card(pg,i).get_by_text('De onde veio esta aventura',exact=True).click()
                expect(card(pg,i).locator('[data-fato-id]').first).to_be_visible()
                assert card(pg,i).get_by_role('link',name='Fonte do padrão:',exact=False).count()>0
                shot(pg,'12-de-onde-veio',card(pg,i),True)
            else:
                assert inv['items']['dir-historia-mostruario']==1
                almanac(pg,i,'13-almanaque-rota-mesa')
            results.append({'seed':'costura-5','rota':route,'nivel':level,'id':i['id'],'final':final,'origem':i['origem'],'bolsa':inv,'evidencias':len(ev)})
            print(route, 'OK',flush=True)
            ctx.close()
        # Save separado, última janela do Advento seguida de ausência. A oferta fica em reprise.
        ctx,pg=init(b,'ponte','A0','2026-12-23',390,844)
        world(pg)
        cidade(pg)
        i=oferecida(pg,'dir-advento')
        abrir_sinal(pg,i)
        shot(pg,'14-advento-mobile',card(pg,i))
        assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth")
        before=read(pg,'rpg/inv')
        pg.clock.set_fixed_time(date('2027-01-22'))
        world(pg)
        cidade(pg)
        expect(pg.get_by_text('A mesa ganhou fitas e enfeites sem você.',exact=False)).to_be_visible(timeout=30000)
        shot(pg,'15-volta-30-dias',pg.get_by_text('A mesa ganhou fitas e enfeites sem você.',exact=False))
        pg.get_by_role('button',name='Aventuras',exact=True).click()
        wait_save(pg)
        expect(card(pg,i).get_by_text('Em reprise',exact=True)).to_be_visible()
        assert doc(pg,i)['estado']=='arquivada'
        assert read(pg,'rpg/inv')==before
        card(pg,i).evaluate("(el)=>el.scrollIntoView({block:'start'})")
        shot(pg,'16-reprise')
        shot(pg,'16b-retomar-reprise',card(pg,i).get_by_role('button',name='Rever em reprise',exact=True))
        archive_others(pg)
        card(pg,i).get_by_role('button',name='Rever em reprise',exact=True).click()
        wait_save(pg)
        enter(pg,i,False)
        assert pg.locator('.dir-diary .btn.text-left > span').evaluate_all("(els)=>els.every(el=>el.scrollWidth<=el.clientWidth+1)")
        act(pg,i,'sem-nome','A0')
        assert doc(pg,i)['run']['no']=='anonimo'
        results.append({'seed':'ponte','ausencia_dias':30,'reprise':i['id'],'estado':doc(pg,i)['estado'],'bolsa_antes':before,'bolsa_depois':read(pg,'rpg/inv')})
        print('reprise OK',flush=True)
        ctx.close()
        b.close()
    assert not errors,errors
    (ROOT/'resultado.json').write_text(json.dumps({'saves':results,'erros_js':errors},ensure_ascii=False,indent=2)+'\n')
