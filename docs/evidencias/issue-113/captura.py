"""Turnhalle procedural x HD (issue #113) no Chromium. Requer Vite dev e o pacote HD gerado por
`node scripts/world/hd_buildings.mjs <pasta>`; uso: python captura.py <pasta>. O antes recusa só o turnhalle.glb
(o resto do pacote HD continua), que é o caminho do site antes desta mudança e do fallback."""
import sys
from json import dumps
from pathlib import Path

from playwright.sync_api import sync_playwright

WORLD = Path(sys.argv[1] if len(sys.argv) > 1 else '/dados/world')
ORIGIN = 'http://127.0.0.1:5173'
OUT = Path(__file__).parent
PROFILES = {
    'desktop': dict(viewport={'width': 1280, 'height': 720}, device_scale_factor=1),
    'celular': dict(viewport={'width': 390, 'height': 640}, device_scale_factor=2, is_mobile=True, has_touch=True),
}

SETUP = """async ({before, cam}) => {
    const [{createEngine}, world, city] = await Promise.all([
        import('/src/views/world3d/engine.ts'), import('/src/lib/world/worlds.ts'), import('/src/lib/game/city.ts')]);
    const input = {due: 0, newCards: 0, beast: null, quests: null, combos: [], leech: null};
    const canvas = document.querySelector('canvas'), w = world.DE_WORLD;
    const gym = w.buildings.find(b => b.id === 'ginasio'), door = world.doorOf(gym);
    const engine = await createEngine({
        canvas, world: w, stations: city.stations(input), placed: world.placeNpcs(w, city.npcs('de', input)),
        avatar: 'man', accent: '#7c2d12', base: '/', beastAlive: true,
        onNear: n => window.near = n, onInteract: n => window.interaction = n, onReady: i => window.ready = i,
    });
    window.engine = engine;
    const {P, C, scene, info, THREE} = canvas.__w3d;
    Object.assign(P, {x: door.x, z: door.z - 0.5}); Object.assign(C, {tx: P.x, tz: P.z});
    const group = scene.children.find(x => x.isGroup && x.position.x === gym.x && x.position.z === gym.z);
    if (!group.children.some(c => c.userData.keep)) throw Error('Placa ausente');
    // o pacote HD entra depois do primeiro quadro: espera o volume desenhado sumir (ou desiste no antes)
    const raf = () => new Promise(ok => requestAnimationFrame(ok));
    const swapped = () => group.children.some(c => !c.userData.keep && !c.visible);
    const t0 = performance.now(), wait = before ? 10000 : 90000;
    while (!swapped() && performance.now() - t0 < wait) await new Promise(ok => setTimeout(ok, 250));
    if (swapped() === before) throw Error('Fachada incorreta: ' + (before ? 'HD no antes' : 'sem HD no depois'));
    let fit = null, triangles = 0, meshes = 0;
    if (!before) {
        const hd = group.children[group.children.length - 1];
        group.updateWorldMatrix(true, true);
        const b = new THREE.Box3().setFromObject(hd);
        hd.traverse(x => { if (x.isMesh) { meshes++; triangles += (x.geometry.index?.count ?? x.geometry.attributes.position.count) / 3 } });
        fit = {min: b.min.toArray().map(v => +v.toFixed(2)), max: b.max.toArray().map(v => +v.toFixed(2))};
        if (Math.abs(b.min.y) > 0.01 || b.max.x > gym.x + gym.w / 2 + 0.05 || b.min.x < gym.x - gym.w / 2 - 0.05
            || b.min.z < gym.z - gym.d / 2 - 0.05) throw Error('Encaixe: ' + JSON.stringify(fit));
    }
    canvas.__w3d.view = camera => { camera.position.set(...cam[0]); camera.lookAt(...cam[1]); };
    await raf(); await raf();
    if (window.near?.id !== 'ginasio' || window.near.kind !== 'station') throw Error('Porta não detectada: ' + JSON.stringify(window.near));
    engine.interact();
    if (window.interaction?.id !== 'ginasio') throw Error('Interação incorreta');
    const gl = canvas.getContext('webgl2'), ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {near: window.near.id, interaction: window.interaction.id, fit, meshes, triangles,
            renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)};
}"""

FPS = """async () => {
    window.engine.setQuality('leve');
    const raf = () => new Promise(ok => requestAnimationFrame(ok));
    await raf(); await new Promise(ok => setTimeout(ok, 1000));
    const {info} = document.querySelector('canvas').__w3d;
    const s = await raf(); let now = s, n = 0;
    while (now - s < 5000) { now = await raf(); n++; }
    return {fps_leve: +(n * 1000 / (now - s)).toFixed(2), draws: info.render.calls, tris: info.render.triangles};
}"""

CAMS = {'desktop': [[9.5, 4.2, 4.0], [9.5, 3.6, 15.5]], 'celular': [[6.0, 3.2, 5.0], [10.0, 3.4, 13.5]]}


def fulfill_world(route):
    rel = route.request.url.split('/world/hd/', 1)[1].split('?')[0]
    f = WORLD / 'hd' / rel
    if f.is_file(): route.fulfill(path=str(f))
    else: route.fulfill(status=404)


def main():
    rows = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        for profile, opts in PROFILES.items():
            for variant in ('antes', 'depois'):
                with browser.new_context(**opts) as ctx:
                    # a rota registrada por último responde primeiro
                    ctx.route('**/world/hd/**', fulfill_world)
                    if variant == 'antes': ctx.route('**/world/hd/buildings/turnhalle.glb', lambda r: r.fulfill(status=404))
                    ctx.route(ORIGIN + '/__issue113', lambda r: r.fulfill(content_type='text/html', body=(
                        '<meta name="viewport" content="width=device-width,initial-scale=1">'
                        '<style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>')))
                    page = ctx.new_page(); errors = []
                    page.on('pageerror', lambda e: errors.append(str(e)))
                    page.goto(ORIGIN + '/__issue113')
                    row = page.evaluate(SETUP, dict(before=variant == 'antes', cam=CAMS[profile]))
                    page.wait_for_timeout(1500)
                    page.screenshot(path=OUT / f'turnhalle-{variant}-{profile}.jpg', type='jpeg', quality=85, timeout=240000)
                    row.update(page.evaluate(FPS))
                    page.evaluate('engine.dispose()')
                    if errors: raise RuntimeError(errors)
                    rows[f'{variant}-{profile}'] = row
                    print(variant, profile, dumps(row), flush=True)
        rows['chromium'] = browser.version
    (OUT / 'medidas.json').write_text(dumps(rows, indent=1) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
