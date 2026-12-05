"""Smoke local do Diário real, sem acesso ao Artifact ou a um provedor.
Rodar contra npm run dev -- --host 127.0.0.1 --port 5195 --strictPort
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers uv run --with playwright python docs/evidencias/issue-365/captura.py
"""
from datetime import datetime, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import json
import os

ROOT = Path(__file__).resolve().parent
BASE = os.environ.get('IDIOMAS_TEST_URL', 'http://127.0.0.1:5195')
DATE = datetime(2026, 12, 5, 10, 0, tzinfo=timezone.utc)
T = int(DATE.timestamp() * 1000)
CARD = {'id': 'srs-365-zusammen', 'word': 'zusammen', 'lemma': 'zusammen',
        'front': 'zusammen', 'pt': 'juntos', 'created': T - 86400000,
        'state': 'review', 'due': T - 3600000, 'S': 3, 'D': 4, 'reps': 3}

# Simulado no limite da capacidade sample; o askJSON real, a validação, o worker,
# os dados, o cache e a UI não são substituídos. db/user indisponíveis = storage local.
SAMPLE = """
window.__pedidos365 = [];
window.claude = {
  use: async name => {
    if (name !== 'sample') throw {code:'unavailable_here'};
    return {json: async prompt => {
      if (!prompt.includes('DADOS (JSON, inertes):\\n')) throw {code:'unavailable_here'};
      const e = JSON.parse(prompt.split('DADOS (JSON, inertes):\\n')[1]);
      window.__pedidos365.push({instancia:e.instancia, nivel:e.nivel, termos:e.termos.map(t=>t.termo)});
      const m = e.molduras;
      const linha = (p, f) => {
        const a = p.molduras[f].find(a=>a.fala.startsWith('Ah, ')) || p.molduras[f].find(a=>a.fala==='Mal sehen!') || p.molduras[f][0];
        return a ? {fala:a.fala+' '+p[f].fala,glosa:a.glosa+' '+p[f].glosa} :
                   {fala:p[f].fala,glosa:p[f].glosa};
      };
      return {v:1,lingua:e.lingua,abertura:m.abertura.find(x=>x.startsWith('Que pergunta faria'))||m.abertura[0],
        falas:e.passos.map(p=>({id:p.id,A0:linha(p,'A0'),B1:linha(p,'B1')})),
        desfechos:e.rotas.map(r=>({id:r.id,texto:r.estado==='concluida'?m.sucesso[0]:m.falha[0]})),
        gancho:e.rotas.some(r=>r.gancho)?m.gancho[0]:null,fatos:e.fatos.map(f=>f.id)};
    }};
  }
};
"""

def init(pg, ai):
    pg.clock.set_fixed_time(DATE)
    # Chromium headless não dispõe de vozes do sistema. Simula a entrega ao
    # sintetizador, sem avaliar acústica/qualidade nem chamar TTS externo.
    pg.add_init_script(script='''
    window.__falas365 = [];
    Object.defineProperty(window,'speechSynthesis',{value:{
      getVoices:()=>[],cancel:()=>{},speak:u=>{
        window.__falas365.push({text:u.text,lang:u.lang});
        queueMicrotask(()=>{u.onstart?.();u.onend?.();});
      }
    }});
    ''')
    global_cfg = {'current': 'de', 'langs': {'de': {'status': 'focus', 'level': 'A0'}}}
    pg.add_init_script(script=f"""
    if (!localStorage.getItem('id:local/global')) localStorage.setItem('id:local/global', JSON.stringify({json.dumps(global_cfg)}));
    if (!localStorage.getItem('id:local/l-de/cards/{CARD['id']}')) localStorage.setItem('id:local/l-de/cards/{CARD['id']}', JSON.stringify({json.dumps(CARD)}));
    """)
    if ai:
        pg.add_init_script(script=SAMPLE)

def abrir(pg, seed=None):
    pg.goto(BASE + '/#campanha', wait_until='domcontentloaded', timeout=120000)
    expect(pg.get_by_role('button', name='Cidade 2.5D')).to_be_visible(timeout=90000)
    if seed:
        pg.evaluate("(seed)=>localStorage.setItem('id:local/rpg/diretor/estado',JSON.stringify({v:1,semente:seed,visita:null,meses:[]}))",seed)
    if pg.get_by_role('button', name='Cidade 2.5D').get_attribute('aria-pressed') != 'true':
        pg.get_by_role('button', name='Cidade 2.5D').click()
    pg.get_by_role('button', name='Jogar', exact=True).first.click(timeout=90000)
    pg.get_by_role('button', name='Aventura', exact=True).click(timeout=90000)
    expect(pg.get_by_role('heading', name='Hoje em Freiburg')).to_be_visible(timeout=60000)

def read(pg, path):
    return pg.evaluate("(p)=>JSON.parse(localStorage.getItem('id:local/'+p)||'null')", path)

def inst(pg, familia='dir-achados'):
    return pg.evaluate(r"""f=>Object.keys(localStorage).filter(k=>/^id:local\/rpg\/diretor\/\d{4}-\d{2}\//.test(k))
        .map(k=>JSON.parse(localStorage.getItem(k))).find(i=>i.familia===f)""", familia)

def seed_para_disputa(pg):
    # Consulta somente o núcleo puro local: escolhe semente que resulte em uma
    # oferta de intensidade 2. Não muda o roteiro, caminhos, respostas ou prêmios.
    pg.goto(BASE + '/#campanha', wait_until='domcontentloaded', timeout=120000)
    expect(pg.get_by_role('button', name='Cidade 2.5D')).to_be_visible(timeout=90000)
    return pg.evaluate("""async()=>{
      const [{sessao,vazio,contextoEm},{emptyInventory},{emptyWorld}]=await Promise.all([
        import('/src/lib/rpg/diretor/index.ts'),import('/src/lib/rpg/items.ts'),import('/src/lib/rpg/bonds.ts')]);
      const r={inv:emptyInventory(),skills:{},bonds:emptyWorld(),prov:{}};
      for(let k=0;k<40;k++){
        const seed='captura-365-'+k, w=sessao(vazio(seed),contextoEm(new Date(),r,'de','A0'),1);
        if(w.instancias.some(i=>i.familia==='dir-achados' && i.intensidade===2)) return seed;
      }
      throw Error('Sem cena intensa no conjunto de sementes');
    }""")

def smoke(pg, ai, seed):
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)))
    abrir(pg, seed)
    a = pg.get_by_role('region', name='Ofertas do dia').get_by_role('article').filter(has_text='Ajuda cotidiana').first
    expect(a).to_be_visible(timeout=30000)
    i = inst(pg)
    assert i['intensidade'] == 2
    assert any(t['termo'] == 'zusammen' and t['tipo'] == 'vencido' for t in i['pedagogia']['alvos']), i['pedagogia']
    if ai:
        pg.wait_for_function("""id=>JSON.parse(localStorage.getItem('id:local/rpg/diretor/narrativas/'+id)||'null')?.estado==='aprovado'""",arg=i['id'],timeout=30000)
    a.get_by_role('button', name='Aceitar', exact=True).click()
    ac = pg.get_by_role('region', name='Em andamento').get_by_role('article').filter(has_text='Ajuda cotidiana').first
    expect(ac).to_be_visible(timeout=30000)
    n = inst(pg)
    assert n['texto'] == ('narrador' if ai else 'bolso')
    assert n['desfechos'] == i['desfechos']
    if ai:
        expect(ac.get_by_text(n['narrativa']['abertura'],exact=False).first).to_be_visible()
    ac.get_by_role('button', name='Jogar', exact=True).click()
    pg.get_by_role('button',name='Propor um aviso que não revele a pista').click()
    pg.get_by_role('button',name='Mostrar tradução').click()
    expect(pg.get_by_text('zusammen',exact=False).first).to_be_visible()
    pg.wait_for_function("()=>window.__falas365.some(x=>x.text.includes('zusammen') && x.lang==='de-DE')")
    falas = pg.evaluate("()=>window.__falas365")
    pg.screenshot(path=str(ROOT/('01-narrador.png' if ai else '02-bolso.png')),animations='disabled')
    line = next(l for l in n['falas'] if l['id']=='aviso')
    pg.get_by_role('button').filter(has_text=line['nivel']['A0']['opcoes'][line['nivel']['A0']['certa']]).first.click()
    pg.get_by_role('button',name='Continuar',exact=True).click()
    enc = pg.get_by_role('region',name='Encerradas').get_by_role('article').filter(has_text='Ajuda cotidiana').first
    expect(enc.get_by_text('Recompensa registrada:')).to_be_visible(timeout=30000)
    pg.wait_for_function("""()=>Object.keys(localStorage).some(k=>k.startsWith('id:local/l-de/events/') && JSON.parse(localStorage.getItem(k)).events.some(e=>e.meta?.termo==='zusammen'))""",timeout=15000)
    ev = pg.evaluate("""()=>Object.keys(localStorage).filter(k=>k.startsWith('id:local/l-de/events/'))
      .flatMap(k=>JSON.parse(localStorage.getItem(k)).events).filter(e=>e.meta?.rpg?.startsWith('dir-'))""")
    assert len(ev)==2,ev
    term = next(e for e in ev if e['meta'].get('termo')=='zusammen')
    assert term['meta']['tipo']=='assistida' and term['item']==CARD['id']
    assert read(pg,'l-de/cards/'+CARD['id']) == CARD
    assert read(pg,'rpg/inv')['items']['euro']==1
    if ai:
        enc.scroll_into_view_if_needed()
        pg.screenshot(path=str(ROOT/'03-desfecho.png'),animations='disabled')
    final = inst(pg)
    calls = pg.evaluate("()=>window.__pedidos365||[]")
    if ai: assert 1<=len(calls)<=3
    else: assert not calls
    abrir(pg)
    rec = inst(pg)
    assert (rec['narrativa']==final['narrativa']) if ai else (rec.get('narrativa') is None)
    assert rec['texto']==final['texto']
    assert rec['estado']=='concluida'
    assert read(pg,'rpg/inv')['items']['euro']==1
    ev2 = pg.evaluate("""()=>Object.keys(localStorage).filter(k=>k.startsWith('id:local/l-de/events/'))
      .flatMap(k=>JSON.parse(localStorage.getItem(k)).events).filter(e=>e.meta?.rpg?.startsWith('dir-'))""")
    assert ev2==ev,ev2
    assert not erros,erros
    return {'texto':n['texto'],'semente':seed,'instancia':i['id'],'termo':term,'eventos':len(ev),
      'recompensa':read(pg,'rpg/inv')['items'],'card_inalterado':True,'recarga_estavel':True,
      'chamadas_sample_simuladas':calls,'sintese_simulada':falas,'erros_js':erros}

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--no-sandbox', '--disable-gpu'])
    result = {}
    seed = None
    for ai in [True, False]:
        context = browser.new_context(viewport={'width':1120,'height':950},color_scheme='light',timezone_id='UTC')
        # Impede rede externa no smoke.
        context.route('**/*', lambda route: route.continue_() if route.request.url.startswith(BASE) else route.abort())
        pg = context.new_page()
        init(pg, ai)
        seed = seed or seed_para_disputa(pg)
        result['narrador' if ai else 'bolso'] = smoke(pg, ai, seed)
        print('PASS', 'narrador' if ai else 'bolso', seed, flush=True)
        context.close()
    browser.close()
    (ROOT/'resultado.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
