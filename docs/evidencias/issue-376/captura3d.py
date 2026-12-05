"""Porta real do arquivo no HUD 3D local por software, sem pacote HD.
O save começa vazio; entrar na Cidade cria os encontros e a porta relê esse estado.
Mesmos comandos de reprodução que captura.py, trocando o nome do script.
"""
from playwright.sync_api import sync_playwright, expect
from captura import init, world, cidade, oferecida, docs, card, wait_save, shot, errors, ROOT, mesma_visita
import re
import json
import os

with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx,pg=init(b,'costura-5','B1',width=900,height=700,only_date=True)
    # Gera pela Cidade 2.5D primeiro; releitura no mundo 3D é a mesma feita ao
    # voltar ao jogo numa nova sessão. Assim não mantemos o renderizador em
    # execução enquanto o save inicial e os recursos pedagógicos são carregados.
    world(pg)
    cidade(pg)
    i=oferecida(pg,'dir-historia-exposicao')
    assert i['slots']['lugar']['id']=='archiv'
    antes=docs(pg)
    world(pg,'3D atual')
    expect(pg.get_by_role('img',name=re.compile('cidade em 3D'))).to_be_visible(timeout=90000)
    print('Save da Cidade relido no mundo 3D',flush=True)
    pg.get_by_role('button',name='Mapa (M)',exact=True).click(force=True,timeout=60000)
    mark=pg.get_by_role('button',name=re.compile(r'Stadtarchiv · Há uma conversa aqui: Mostra de papel'))
    expect(mark).to_be_visible(timeout=90000)
    print('Marca do arquivo encontrada:',mark.get_attribute('aria-label'),flush=True)
    pg.screenshot(path=str(ROOT/'17-mapa-arquivo.png'),animations='disabled',timeout=120000)
    resultado={'porta':'arquivo','lugar':'archiv','instancia':i['id'],'titulo':i['def']['titulo'],'projecao_3d':True,'caminhada_3d':False,'erro_js':errors}
    # A caminhada física é opcional: o container com SwiftShader pode demorar
    # demais; o clique/retorno da mesma porta é demonstrado no fallback 2.5D.
    if os.environ.get('IDIOMAS_TEST_WALK') == '1':
        mark.evaluate('(el)=>el.click()')
        expect(card(pg,i)).to_be_visible(timeout=180000)
        wait_save(pg)
        expect(card(pg,i)).to_be_focused()
        pg.screenshot(path=str(ROOT/'18b-caminhada-arquivo-3d.png'),animations='disabled',timeout=120000)
        mesma_visita(antes,docs(pg))
        resultado['caminhada_3d']=True
    (ROOT/'resultado3d.json').write_text(json.dumps(resultado,ensure_ascii=False,indent=2)+'\n')
    print('Projeção da porta Stadtarchiv conferida no mapa 3D; sem FPS medido',flush=True)
    ctx.close()
    b.close()
assert not errors,errors
