"""Compara as duas fachadas na Altstadt local. Requer Vite dev e Playwright."""
import argparse
from json import dumps
from pathlib import Path
from statistics import median

from playwright.sync_api import sync_playwright

OUTPUT = Path('docs/evidencias/issue-105')
PROFILES = {
    'desktop': dict(viewport={'width': 960, 'height': 600}, device_scale_factor=1),
    'mobile': dict(viewport={'width': 390, 'height': 640}, device_scale_factor=2,
                   is_mobile=True, has_touch=True),
}

SETUP = """async ({profile, before}) => {
    const [{createEngine}, world, city] = await Promise.all([
        import('/src/views/world3d/engine.ts'),
        import('/src/lib/world/worlds.ts'),
        import('/src/lib/game/city.ts'),
    ]);
    const input = {due: 0, newCards: 0, beast: null, quests: null, combos: [], leech: null};
    const canvas = document.querySelector('canvas');
    const w = world.DE_WORLD;
    const archive = w.buildings.find(b => b.id === 'arquivo');
    const door = world.doorOf(archive);
    const position = {x: door.x, z: door.z + 0.5};
    const t0 = performance.now();
    const engine = await createEngine({
        canvas, world: w, stations: city.stations(input),
        placed: world.placeNpcs(w, city.npcs('de', input)),
        avatar: 'man', accent: '#8e3b2a', base: '/', beastAlive: true,
        onNear: n => window.near = n,
        onInteract: n => window.interaction = n,
        onReady: info => window.ready = info,
    });
    window.engine = engine;
    const {P, C, scene, info, THREE, ...debug} = canvas.__w3d;
    Object.assign(P, position);
    Object.assign(C, {tx: P.x, tz: P.z});
    const group = scene.children.find(x => x.isGroup &&
        x.position.x === archive.x && x.position.z === archive.z);
    if (!group.children.some(c => c.userData.keep)) throw Error('Placa ausente');
    const model = group.getObjectByName('Stadtarchiv');
    if (!!model === before) throw Error('Fachada incorreta');
    if (model) {
        group.updateWorldMatrix(true, true);
        const bounds = new THREE.Box3().setFromObject(model);
        if (Math.abs(bounds.min.y) > 0.002 || bounds.max.y > 13.15 ||
            bounds.max.x > archive.x + archive.w / 2 + 0.402 ||
            bounds.min.x < archive.x - archive.w / 2 - 0.402 ||
            bounds.max.z > archive.z + archive.d / 2 + 0.402 ||
            bounds.min.z < archive.z - archive.d / 2 - 0.402) throw Error('Encaixe do GLB: ' + JSON.stringify(bounds));
    }
    let triangles = 0, meshes = 0, geometryBytes = 0, materialDraws = 0;
    const textureUUIDs = new Set(), buffers = new Set();
    group.traverse(x => {
        if (!x.isMesh) return;
        meshes++;
        const g = x.geometry;
        triangles += (g.index?.count ?? g.attributes.position.count) / 3;
        for (const attr of [g.index, ...Object.values(g.attributes)]) {
            const buffer = attr?.array?.buffer;
            if (buffer && !buffers.has(buffer)) {
                buffers.add(buffer);
                geometryBytes += buffer.byteLength;
            }
        }
        const materials = Array.isArray(x.material) ? x.material : [x.material];
        materialDraws += Array.isArray(x.material) ? g.groups.length : 1;
        for (const m of materials)
            for (const v of Object.values(m)) if (v?.isTexture) textureUUIDs.add(v.uuid);
    });
    engine.setQuality('leve');
    info.autoReset = false;
    canvas.__w3d.view = camera => {
        camera.position.set(-24.4, 7.4, 3.5);
        camera.lookAt(-19.0, 6.55, -14.3);
    };
    await new Promise(ok => requestAnimationFrame(ok));
    if (!info.render.calls) await new Promise(ok => requestAnimationFrame(ok));
    const firstFrameMs = performance.now() - t0;
    if (window.near?.id !== 'arquivo' || window.near.kind !== 'station')
        throw Error('Porta não detectada');
    engine.interact();
    if (window.interaction?.id !== 'arquivo' || window.interaction.kind !== 'station')
        throw Error('Interação incorreta');
    window.bench = {P, C, info, debug, canvas, archive};
    const gl = canvas.getContext('webgl2');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const asset = performance.getEntriesByName(location.origin + '/world/kit/stadtarchiv.glb')[0];
    return {
        ready_ms: window.ready.ms, first_frame_ms: firstFrameMs,
        asset_ms: before || !asset ? null : asset.duration,
        asset_bytes: before || !asset ? null : asset.encodedBodySize,
        renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
        house: {meshes, triangles, geometry_bytes: geometryBytes,
                material_draws: materialDraws, textures: textureUUIDs.size},
    };
}"""

MEASURE = """async seconds => {
    const {info, debug, canvas} = bench;
    const raf = () => new Promise(ok => requestAnimationFrame(ok));
    const start = await raf();
    const initial = engine.quality() + '/' + debug.post();
    let now = start, frames = 0;
    while (now - start < seconds * 1000) { now = await raf(); frames++; }
    if (engine.quality() + '/' + debug.post() !== initial) throw Error('Qualidade mudou');
    return {
        fps: frames * 1000 / (now - start),
        draws: info.render.calls, triangles: info.render.triangles,
        textures: info.memory.textures, geometries: info.memory.geometries,
        js_heap_bytes: performance.memory?.usedJSHeapSize ?? null,
        canvas: [canvas.width, canvas.height], quality: initial,
    };
}"""

CHECK_COLLISION = """async () => {
    const {P, C, archive} = bench;
    C.yaw = 0;
    engine.stick(0, 1);
    // Espera tempo de simulação suficiente, inclusive com o dt limitado em software.
    for (let i = 0; i < 40 && P.z > archive.z + archive.d / 2 + 0.36; i++) await new Promise(ok => requestAnimationFrame(ok));
    engine.stick(0, 0);
    const front = archive.z + archive.d / 2;
    if (P.z < front + 0.34 || P.z > front + 0.36) throw Error('Colisão na porta: ' + P.z);
    engine.dispose();
}"""


def run_case(browser, origin, profile, variant, sample, seconds):
    with browser.new_context(**PROFILES[profile]) as context:
        # Mesmo motor e cena. A resposta ausente reproduz a fachada procedural anterior.
        if variant == 'antes':
            context.route('**/world/kit/stadtarchiv.glb', lambda r: r.fulfill(status=404))
        context.route(origin + '/__benchmark105', lambda r: r.fulfill(
            content_type='text/html',
            body='<meta name="viewport" content="width=device-width,initial-scale=1">'
                 '<style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style>'
                 '<canvas></canvas>'))
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(origin + '/__benchmark105')
        row = page.evaluate(SETUP, dict(profile=profile, before=variant == 'antes'))
        page.wait_for_timeout(1000)
        row.update(page.evaluate(MEASURE, seconds))
        if sample == 0:
            page.screenshot(path=OUTPUT / f'{variant}-{profile}.jpg', type='jpeg', quality=89)
            page.evaluate(CHECK_COLLISION)
        else:
            page.evaluate('engine.dispose()')
        if errors:
            raise RuntimeError(errors)
        print(profile, variant, sample + 1, dumps(row), flush=True)
        return row


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--origin', default='http://127.0.0.1:5173')
    parser.add_argument('--samples', type=int, default=3)
    parser.add_argument('--seconds', type=float, default=4)
    args = parser.parse_args()
    if args.samples < 1 or args.seconds <= 0:
        parser.error('Use pelo menos uma amostra e uma duração positiva.')
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader',
                                           '--enable-precise-memory-info'])
        result = dict(chromium=browser.version, seconds=args.seconds, profiles={})
        for profile in PROFILES:
            runs = {'antes': [], 'depois': []}
            for sample in range(args.samples):
                # Alterna a ordem para reduzir o efeito de aquecimento do processo.
                for variant in tuple(runs)[::1 if sample % 2 == 0 else -1]:
                    runs[variant].append(run_case(browser, args.origin, profile, variant,
                                                  sample, args.seconds))
            keys = ('fps', 'ready_ms', 'first_frame_ms', 'asset_ms', 'js_heap_bytes')
            medians = {variant: {k: round(median(r[k] for r in rows), 2)
                                 for k in keys if all(r[k] is not None for r in rows)}
                       for variant, rows in runs.items()}
            result['profiles'][profile] = dict(medians=medians, runs=runs)
        (OUTPUT / 'benchmark.json').write_text(dumps(result, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
