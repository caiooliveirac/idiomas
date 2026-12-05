"""Playtest local #363: 3 saves, 7 dias civis cada. Só inicializa perfil/semente.
As escolhas, recibos e log W01 vêm da UI real. Sem rede externa/produção.
Reprodução: npm run dev -- --host 127.0.0.1 --port 5176 --strictPort
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers uv run --with playwright python docs/evidencias/issue-363/captura.py
"""
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
import json
import os
import re

ROOT = Path(__file__).resolve().parent
BASE = os.environ.get('IDIOMAS_TEST_URL', 'http://127.0.0.1:5176')
DATE = datetime(2026, 12, 5, 10, tzinfo=timezone.utc)
NOVAS = {'dir-barquinho', 'dir-balcao', 'dir-mural', 'dir-abrigo', 'dir-oficina', 'dir-walz', 'dir-desenhista', 'dir-vestigios'}
CAPTURAS = {
    ('ruas-2', 'dir-barquinho', 'fugiu', 'oferta'): '01-barquinho-oferta',
    ('ruas-2', 'dir-barquinho', 'fugiu', 'observacao'): '02-barquinho-observacao',
    ('ruas-2', 'dir-mural', 'wg', 'complemento'): '03-bilhete-wg',
    ('ruas-2', 'dir-vestigios', 'linha', 'oferta'): '04-segredo-conhecimento',
    ('ruas-2', 'dir-vestigios', 'verso', 'fim'): '05-segredo-versos',
    ('ruas-2', 'dir-balcao', 'reserva', 'fim'): '06-balcao-horario',
    ('ruas-157', 'dir-balcao', 'fila', 'fim'): '07-balcao-negociacao',
    ('ruas-157', 'dir-barquinho', 'fugiu', 'fim'): '08-barco-sumiu',
    ('ruas-157', 'dir-barquinho', 'corrida', 'oferta'): '09-regata-reencontro',
    ('ruas-157', 'dir-desenhista', 'contorno', 'oferta'): '10-iris-primeira-pagina',
    ('ruas-157', 'dir-desenhista', 'paginas', 'oferta'): '11-iris-reencontro',
    ('ruas-29', 'dir-walz', 'chegada', 'fim'): '12-walz-recusa',
    ('ruas-29', 'dir-walz', 'ritual', 'oferta'): '13-walz-reencontro',
    ('ruas-29', 'dir-walz', 'ritual', 'fim'): '14-walz-lembranca',
    ('ruas-2', 'dir-balcao', 'reserva', 'desafio-ouvir-cliente'): '15-balcao-escuta',
    ('ruas-29', 'dir-walz', 'ritual', 'desafio-demonstrar'): '16-walz-gesto',
}
capturadas = set()

def ler(page, caminho):
    return page.evaluate("(p)=>JSON.parse(localStorage.getItem('id:local/'+p)||'null')", caminho)

def instancias(page):
    return page.evaluate("""() => Object.keys(localStorage)
        .filter(k => k.startsWith('id:local/rpg/diretor/') && !k.endsWith('/estado'))
        .map(k => JSON.parse(localStorage.getItem(k))).sort((a,b)=>a.id.localeCompare(b.id))""")

def estado(page, i):
    return next(x for x in instancias(page) if x['id'] == i['id'])

def wait_save(page):
    expect(page.get_by_role('button', name='Aventuras', exact=True)).to_be_enabled(timeout=30000)
    expect(page.get_by_role('alert').filter(has_text='Não foi possível salvar')).to_have_count(0)

def abrir(page):
    page.goto(BASE+'/#campanha', wait_until='domcontentloaded', timeout=90000)
    modo = page.get_by_role('button', name='Cidade 2.5D')
    expect(modo).to_be_visible(timeout=60000)
    if modo.get_attribute('aria-pressed') != 'true':
        modo.click()
    page.get_by_role('button', name='Jogar', exact=True).first.click(timeout=60000)
    page.get_by_role('button', name='Aventura', exact=True).click(timeout=60000)
    expect(page.get_by_role('heading', name='Hoje em Freiburg')).to_be_visible(timeout=60000)
    wait_save(page)

def card(page, i, secao):
    return page.get_by_role('region', name=secao, exact=True).get_by_role('article', name=i['def']['titulo'], exact=True).first

def captura(page, seed, i, etapa, l=None):
    nome = CAPTURAS.get((seed, i['familia'], i['slots']['incidente']['id'], etapa))
    if not nome or nome in capturadas:
        return
    if l:
        if etapa in ('oferta', 'fim'):
            detalhe = l.get_by_text('De onde veio esta aventura', exact=True)
            detalhe.click()
            expect(l.get_by_text(re.compile(r'Padrões:'))).to_be_visible()
        l.scroll_into_view_if_needed()
    page.wait_for_timeout(150)
    # Cartão completo para ler o resultado e origem; no passo, janela inteira e escolhas.
    if l and etapa in ('fim', 'oferta'):
        l.screenshot(path=ROOT / (nome+'.png'), animations='disabled', timeout=30000)
    else:
        page.screenshot(path=ROOT / (nome+'.png'), animations='disabled')
    capturadas.add(nome)

def final_escolhido(seed, i):
    f, inc = i['familia'], i['slots']['incidente']['id']
    alternativa = seed == 'ruas-157'
    if f == 'dir-walz' and inc == 'chegada' and not alternativa:
        return 'recusa'
    if f == 'dir-barquinho' and inc != 'corrida':
        return 'sumiu' if alternativa else 'observado'
    if f == 'dir-desenhista' and inc == 'contorno':
        return 'observado'
    return i['alternativas'][1 if alternativa and f in NOVAS and i['natureza'] == 'ajuda' else 0]

def passos(i, fim):
    fila=[(i['def']['inicio'], [])]
    vistos=set()
    nos={n['id']:n for n in i['def']['nos']}
    while fila:
        no, caminho=fila.pop(0)
        if no==fim:
            return caminho
        if no in vistos:
            continue
        vistos.add(no)
        for e in nos[no]['saidas']:
            if not e.get('assistida'):
                fila.append((e['para'], caminho+[e]))
    raise AssertionError(f'{i["familia"]}/{fim}: caminho não encontrado')

def jogar(page, seed, i):
    oferecida = card(page, i, 'Ofertas do dia')
    captura(page, seed, i, 'oferta', oferecida)
    fim=final_escolhido(seed, i)
    if fim=='recusa':
        oferecida.get_by_role('button', name='Agora não', exact=True).click()
        wait_save(page)
        expect(card(page, i, 'Encerradas').get_by_text('Recusada', exact=True)).to_be_visible(timeout=30000)
    else:
        oferecida.get_by_role('button', name='Aceitar', exact=True).click()
        wait_save(page)
        em_andamento=card(page, i, 'Em andamento')
        em_andamento.get_by_role('button', name='Jogar', exact=True).click()
        for e in passos(i, fim):
            atual=estado(page,i)
            captura(page, seed, i, atual['run']['no'])
            page.get_by_role('button', name=e['texto'], exact=True).click()
            if e.get('desafio'):
                linha=next(l for l in i['falas'] if l['id']==e['id'])
                rotulo=page.get_by_text(re.compile(r'· alemão · (ouvir|ler|falar) · (A0|B1)$'))
                expect(rotulo).to_be_visible(timeout=30000)
                nivel=rotulo.inner_text().split(' · ')[-1].strip()
                v=linha['nivel'][nivel]
                # Escuta em contêiner sem áudio humano verificado: transcrição/tradução
                # voluntária. O jogo registra ajuda, não maestria independente.
                if linha['modalidade']=='ouvir' or nivel=='A0':
                    page.get_by_role('button', name='Mostrar tradução', exact=True).click()
                captura(page, seed, i, 'desafio-'+e['id'])
                resposta=v['opcoes'][v['certa']]
                page.get_by_role('button', name=re.compile('^'+re.escape(resposta)+r'(?:\s|$)')).click()
                page.get_by_role('button', name='Continuar', exact=True).click()
            wait_save(page)
            page.wait_for_function("""args => {
                const i=JSON.parse(localStorage.getItem(args.key)||'null');
                return i?.run?.no === args.no;
            }""", arg={'key':f"id:local/rpg/diretor/{i['momento']['dia'][:7]}/{i['id']}", 'no':e['para']}, timeout=30000)
        expect(card(page, i, 'Encerradas')).to_be_visible(timeout=30000)
    salvo=estado(page, i)
    assert salvo['estado']==('recusada' if fim=='recusa' else i['desfechos'][fim]['estado']), salvo['estado']
    if fim != 'recusa':
        assert salvo['run']['no']==fim
        assert len([r for r in salvo['recibos'] if r['chave']=='final'])==1
    captura(page, seed, i, 'fim', card(page, i, 'Encerradas'))
    print(seed, sucesso(salvo), flush=True)
    return salvo

def sucesso(i):
    return (i['momento']['dia'],i['familia'],i['slots']['incidente']['id'],i['estado'],i['run']['no'])

def eventos(page):
    return page.evaluate("""() => Object.keys(localStorage)
        .filter(k=>k.startsWith('id:local/l-de/events/'))
        .flatMap(k=>JSON.parse(localStorage.getItem(k)).events || [])
        .filter(e=>e.meta?.rpg?.startsWith('dir-'))""")

def relato(i):
    return dict(id=i['id'], dia=i['momento']['dia'], familia=i['familia'], titulo=i['def']['titulo'],
      incidente=i['slots']['incidente']['id'], pessoa=i['slots']['pessoa']['nome'], pessoaId=i['slots']['pessoa']['id'],
      lugar=i['slots']['lugar']['id'], tom=i['tom'], objeto=i['slots']['objeto']['id'],
      estado=i['estado'], fim=i['run']['no'], ganchoDe=i.get('ganchoDe'), origem=i['origem'],
      recibos=[r['chave'] for r in i['recibos']])

def verificar(docs):
    for a,b in zip(docs,docs[1:]):
        assert a['tom'] != b['tom'], (a,b)
        if a['pessoaId']==b['pessoaId'] or a['lugar']==b['lugar']:
            assert (b['ganchoDe'] or '').startswith('dir:'+a['id']+':'), (a,b)
    for i in docs:
        for x in docs:
            if i['id'] == x['id'] or x['dia'] > i['dia']:
                continue
            delta=(datetime.fromisoformat(i['dia'])-datetime.fromisoformat(x['dia'])).days
            prometido=(i['ganchoDe'] or '').startswith('dir:'+x['id']+':')
            if not prometido and delta < 2:
                assert i['pessoaId'] != x['pessoaId'] and i['lugar'] != x['lugar'], (i,x)
            if delta == 0:
                assert i['tom'] != x['tom'], (i,x)
        if i['familia'] in NOVAS:
            assert i['origem']['padroes'], i

def init(page, seed, nivel):
    page.clock.install(time=DATE)
    page.add_init_script(script=f"""if (!localStorage.getItem('id:local/rpg/diretor/estado')) localStorage.setItem('id:local/rpg/diretor/estado', JSON.stringify({{v:1,semente:{json.dumps(seed)},visita:null,meses:[]}})); if (!localStorage.getItem('id:local/global')) localStorage.setItem('id:local/global', JSON.stringify({{current:'de',langs:{{de:{{status:'focus',level:{json.dumps(nivel)}}}}}}}));""")

with sync_playwright() as p:
    browser=p.chromium.launch(args=['--no-sandbox','--disable-gpu'])
    resultados={}
    for seed, nivel in [('ruas-2','A0'),('ruas-157','B1'),('ruas-29','A0')]:
        ctx=browser.new_context(viewport={'width':1280,'height':930},color_scheme='light',timezone_id='UTC')
        # A única origem liberada é o Vite local; não consultar o serviço real de voz/sync.
        ctx.route('**/*', lambda r: r.continue_() if urlsplit(r.request.url).netloc==urlsplit(BASE).netloc or r.request.url.startswith(('data:','blob:')) else r.abort())
        page=ctx.new_page()
        errors=[]
        page.on('pageerror', lambda e: errors.append(str(e)))
        init(page,seed,nivel)
        for d in range(7):
            dia=DATE+timedelta(days=d)
            page.clock.set_system_time(dia)
            abrir(page)
            ofertas=[i for i in instancias(page) if i['momento']['dia']==dia.date().isoformat() and i['estado']=='oferecida']
            assert 0 < len(ofertas) <= 2, (seed,dia,ofertas)
            if d==1 and seed=='ruas-2':
                page.screenshot(path=ROOT/'00-diario-dezembro.png',animations='disabled')
            for i in ofertas:
                jogar(page,seed,i)
            page.wait_for_timeout(450) # flush da gravação do Diário antes de mudar a data
        page.wait_for_timeout(4500)
        docs=[relato(i) for i in instancias(page)]
        verificar(docs)
        inv=ler(page,'rpg/inv') or {'items':{},'ops':[]}
        ev=eventos(page)
        assert len(set(inv['ops']))==len(inv['ops'])
        assert len(set(e['id'] for e in ev))==len(ev)
        assert all(e['lang']=='de' for e in ev)
        # Reload no mesmo dia: a bolsa e os eventos não aumentam, snapshot não muda.
        abrir(page)
        assert ler(page,'rpg/inv')==inv
        assert [relato(i) for i in instancias(page)]==docs
        assert {e['id'] for e in eventos(page)}=={e['id'] for e in ev}
        assert not errors, errors
        resultados[seed]={'nivel':nivel,'ofertas':docs,'inventario':inv,'evidencias':len(ev),'recarregado_sem_duplicacao':True,'erros_js':errors}
        ctx.close()
    browser.close()
    ofertas=[i for save in resultados.values() for i in save['ofertas']]
    assert {i['familia'] for i in ofertas if i['familia'] in NOVAS}==NOVAS
    assert {i['fim'] for i in ofertas if i['familia']=='dir-balcao'} >= {'horario','reserva'}
    assert {i['familia'] for i in ofertas if i['ganchoDe'] and i['familia'] in NOVAS} >= {'dir-walz','dir-desenhista','dir-vestigios','dir-barquinho'}
    assert all(n in capturadas for n in CAPTURAS.values()), (set(CAPTURAS.values())-capturadas)
    (ROOT/'resultado.json').write_text(json.dumps(resultados,ensure_ascii=False,indent=2)+'\n')
    print('PASS: 3 saves, 7 dias, oito famílias novas, rotas alternativas, ganchos e reload.', flush=True)
