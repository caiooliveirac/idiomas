"""Compara duas instâncias Vite dev com o mesmo pacote externo HD (Chromium/SwiftShader)."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


CAMERAS = {
    # posição da câmera, alvo da câmera, posição do jogador (x, z)
    "praca": [[4.1, 4.45, 10.7], [0, 1.25, 0.0], [2.2, 5.8]],
    "rua": [[25.92, 3.35, 5.95], [24.85, 1.15, -6.3], [25.1, 0.55]],
    "limite": [[11.85, 4.1, -16.6], [15.5, 6.1, -36.3], [12.42, -21.0]],
}
HTML = """<meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>"""
START = """async ({code, artifact, high}) => {
  if (artifact) window.__IDIOMAS_KIT = {};
  // Avança o laço sob demanda para o SwiftShader não acumular quadros durante os downloads.
  const frames = new Map();
  let nextFrame = 0;
  window.requestAnimationFrame = f => { frames.set(++nextFrame, f); return nextFrame; };
  window.cancelAnimationFrame = id => { frames.delete(id); };
  const [{createEngine}, worlds, city] = await Promise.all([
    import('/src/views/world3d/engine.ts'),
    import('/src/lib/world/worlds.ts'),
    import('/src/lib/game/city.ts'),
  ]);
  const input = { due: 0, newCards: 0, beast: null, quests: null, combos: [], leech: null };
  const canvas = document.querySelector('canvas');
  const w = worlds.worldFor(code, 'Olá', '#8e3b2a');
  const engine = await createEngine({
    canvas, world: w, stations: city.stations(input), placed: worlds.placeNpcs(w, city.npcs(code, input)),
    avatar: 'man', accent: '#8e3b2a', base: '/', beastAlive: false, onNear() {}, onInteract() {},
  });
  const debug = canvas.__w3d;
  engine.setQuality(high ? 'alta' : 'leve');
  // Quadro com PCF e sobreposição; exclui os passes de pós no comparativo.
  debug.post(false);
  debug.lock?.(true); // perfis recentes: congela a resolução dinâmica durante as medidas
  debug.info.autoReset = false;
  const draw = () => {
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach(f => f(performance.now()));
  };
  window.shot = {debug, engine, draw};
  const gl = canvas.getContext('webgl2'), ext = gl.getExtension('WEBGL_debug_renderer_info');
  return {renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
          coarse: matchMedia('(pointer: coarse)').matches};
}"""
POSE = """([eye, target, player]) => {
  const {debug, draw} = window.shot;
  Object.assign(debug.P, {x: player[0], z: player[1], yaw: Math.atan2(target[0] - eye[0], target[2] - eye[2])});
  Object.assign(debug.C, {tx: player[0], tz: player[1]});
  debug.view = camera => { camera.position.set(...eye); camera.lookAt(...target); };
  draw();
  const {calls, triangles} = debug.info.render;
  return {draw_calls: calls, triangulos: triangles,
          jpeg: debug.renderer.domElement.toDataURL('image/jpeg', 0.85).split(',')[1]};
}"""
MATERIALS = """() => {
  const ground = window.shot.debug.scene.getObjectByName('chão em zonas HD');
  return ground?.children.filter(m => ['cobble', 'asphalt', 'paving', 'grass'].includes(m.name))
    .map(m => [m.name, m.material.map?.image?.width, m.material.normalMap?.image?.width,
      m.material.roughnessMap?.image?.width, m.material.aoMap === m.material.roughnessMap]) || [];
}"""
LAYOUT = """() => {
  const {scene, THREE} = window.shot.debug;
  scene.updateMatrixWorld(true);
  const ground = scene.getObjectByName('chão em zonas HD');
  const zones = ground.children.slice(0, 4), hits = {};
  const ray = new THREE.Raycaster();
  for (const [name, x, z] of [['cobble', 0, 5], ['paving', -18, -11],
    ['asphalt', 25, 0], ['grass', -14, -8], ['asphalt', 29, 5]]) {
    ray.set(new THREE.Vector3(x, 2, z), new THREE.Vector3(0, -1, 0));
    const all = ray.intersectObjects(zones, false);
    if (!all.length || all.some(hit => hit.object.name !== name)) throw Error('Zonas sobrepostas ou ausentes: ' + x + ', ' + z);
    hits[name] = all[0].point.y;
  }
  if (hits.asphalt >= hits.paving) throw Error('Rua acima da calçada');
  const contact = window.shot.debug.me.root.children.find(m => m.userData.contactShadow);
  if (contact && Object.values(hits).some(y => y >= contact.getWorldPosition(new THREE.Vector3()).y))
    throw Error('Piso encobre a sombra de contato');

  const blocks = scene.getObjectByName('quarteirões fora do mapa HD');
  const houses = blocks.children.filter(m => m.name === 'fachadas e telhados do horizonte');
  const missing = [];
  let count = 0;
  // Amostra 360 graus no centro, nas bordas e nos cantos, em duas alturas de câmera.
  for (const x of [-27, 0, 27]) for (const z of [-22, 0, 22])
    for (const y of [1.6, 6]) for (let degrees = 0; degrees < 360; degrees += 5) {
      const yaw = degrees * Math.PI / 180;
      ray.set(new THREE.Vector3(x, y, z), new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)));
      count++;
      if (!ray.intersectObjects(houses, false).length) missing.push([x, y, z, degrees]);
    }
  if (missing.length) throw Error('Aberturas no horizonte: ' + JSON.stringify(missing));
  const trees = blocks.getObjectByName('árvores do kit no entorno');
  ray.set(new THREE.Vector3(18.9, 9, -33.8), new THREE.Vector3(0, -1, 0));
  const canopy = trees && ray.intersectObject(trees, false)[0]?.point.y;
  if (!(canopy > 4 && canopy < 7)) throw Error('Copa da árvore do entorno não desenhada');
  return {raios_horizontais: count, raios_sem_obstrucao: missing.length,
    altura_da_copa_m: Number(canopy.toFixed(2)), zonas: hits,
    sombra_de_contato: contact ? {altura_m: contact.getWorldPosition(new THREE.Vector3()).y, acima_do_piso: true} : null};
}"""


def setup_routes(context, origin, world, variant):
    requested = set()

    def external(route):
        relative = urlsplit(route.request.url).path.removeprefix("/world/")
        f = world / relative
        if not f.is_file() or (variant == "antes" and relative.startswith("hd/tex/")):
            return route.fulfill(status=404)
        requested.add(relative)
        if variant == "antes" and relative == "hd/manifest.json":
            manifest = json.loads(f.read_bytes())
            manifest["items"] = [i for i in manifest["items"] if i.get("kind") != "ground"]
            return route.fulfill(json=manifest)
        return route.fulfill(path=f)

    context.route("**/world/hd/**", external)
    context.route(f"{origin}/__issue145", lambda route: route.fulfill(content_type="text/html", body=HTML))
    return requested


def shoot(browser, args, title, code, variant):
    origin = args.before if variant == "antes" else args.after
    with browser.new_context(viewport={"width": 1060, "height": 640}, device_scale_factor=1) as context:
        requested = setup_routes(context, origin, args.world, variant)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(f"{origin}/__issue145")
        env = page.evaluate(START, {"code": code, "artifact": False, "high": True})
        page.wait_for_function("window.shot.debug.hd() > 0", polling=250, timeout=120_000)
        if variant == "depois":
            page.wait_for_function(
                f"() => ({MATERIALS})().filter(([n, c, normal, arm, ao]) => c === 2048 && normal === 2048 && arm === 2048 && ao).length === 4",
                polling=250, timeout=120_000,
            )
            layout = page.evaluate(LAYOUT)
        else:
            layout = {}
        rows = {}
        for angle, pose in CAMERAS.items():
            path = args.out / f"{title}-{variant}-{angle}.jpg"
            sample = page.evaluate(POSE, pose)
            path.write_bytes(base64.b64decode(sample.pop("jpeg")))
            rows[angle] = sample
        maps = page.evaluate(MATERIALS)
        # O desktop Leve mantém o desenho da cidade e troca o material pelo kit existente.
        if variant == "depois":
            page.evaluate("window.shot.engine.setQuality('leve')")
            lite = page.evaluate(MATERIALS)
            assert len(lite) == 4 and all(row[1] == 512 for row in lite), lite
            page.evaluate("window.shot.engine.setQuality('alta'); window.shot.debug.post(false)")
            assert page.evaluate(MATERIALS) == maps
            assert page.evaluate("window.shot.debug.renderer.shadowMap.type === window.shot.debug.THREE.PCFShadowMap")
        if args.com_post and variant == "depois":
            # Confere também o render Alto normal (AO, bloom e correção de cor).
            page.evaluate("window.shot.engine.setQuality('alta'); window.shot.debug.post(true)")
            sample = page.evaluate(POSE, CAMERAS["praca"])
            (args.out / f"{title}-depois-praca-post.jpg").write_bytes(base64.b64decode(sample.pop("jpeg")))
            rows["praca_com_post"] = sample
        assert not errors, errors
        page.evaluate("window.shot.engine.dispose()")
        result = {
            **env, "quadros": rows, "mapas": maps, **layout,
            "bytes_hd_solicitados": sum((args.world / path).stat().st_size for path in requested if path != "hd/manifest.json"),
        }
        print(title, variant, json.dumps(result, ensure_ascii=False), flush=True)
        return result


def fallback(browser, args, profile):
    mobile = profile == "celular"
    device = {"is_mobile": True, "has_touch": True, "viewport": {"width": 390, "height": 690}} if mobile else {}
    with browser.new_context(**device) as context:
        requested = setup_routes(context, args.after, args.world, "depois")
        if profile == "sem-pacote":
            context.route("**/world/hd/manifest.json", lambda route: route.fulfill(status=404))
        if profile == "mapa-incompleto":
            manifest = json.loads((args.world / "hd/manifest.json").read_bytes())
            manifest["items"] = [i for i in manifest["items"] if i.get("kind") == "ground"]
            context.route("**/world/hd/manifest.json", lambda route: route.fulfill(json=manifest))
            context.route("**/world/hd/tex/ground-asphalt-n.jpg", lambda route: route.fulfill(status=404))
        page = context.new_page()
        page.goto(f"{args.after}/__issue145")
        env = page.evaluate(START, {"code": "de", "artifact": profile == "artifact", "high": mobile or profile == "mapa-incompleto"})
        if profile == "mapa-incompleto":
            page.wait_for_function(
                f"() => ({MATERIALS})().filter(([, c]) => c === 2048).length === 3",
                polling=250, timeout=120_000,
            )
            rows = page.evaluate(MATERIALS)
            assert next(row for row in rows if row[0] == "asphalt")[1] == 512, rows
            assert page.evaluate("!!window.shot.debug.scene.getObjectByName('quarteirões fora do mapa HD')")
            page.evaluate("window.shot.engine.dispose()")
            return {"camada_de_chao_hd": True, "mapas": rows}
        if mobile:
            assert env["coarse"]
            page.wait_for_function("window.shot.debug.hd() > 0", polling=250, timeout=120_000)
        assert page.evaluate(MATERIALS) == []
        assert not page.evaluate("!!window.shot.debug.scene.getObjectByName('quarteirões fora do mapa HD')")
        assert not any(path.startswith("hd/tex/") for path in requested)
        if profile == "artifact":
            assert not requested
        page.evaluate("window.shot.engine.dispose()")
        return {"camada_de_chao_hd": False, "mapas_hd_transferidos": 0, "pointer_coarse": env["coarse"]}


def package(world):
    manifest = json.loads((world / "hd/manifest.json").read_bytes())["items"]
    ground = []
    for entry in manifest:
        if entry["kind"] != "ground":
            continue
        bytes_ = (world / entry["file"]).read_bytes()
        assert len(bytes_) == entry["bytes"]
        assert hashlib.sha256(bytes_).hexdigest() == entry["sha256"]
        ground.append(entry)
    assert len(ground) == 12
    before = sum((world / i["file"]).stat().st_size for i in manifest if i["kind"] != "ground")
    delta = sum(i["bytes"] for i in ground)
    assert delta <= 15_000_000, delta
    return {"antes_bytes": before, "depois_bytes": before + delta, "delta_bytes": delta,
            "texturas": ground}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("world", type=Path, help="pasta IDIOMAS_WORLD_DIR com hd/manifest.json")
    parser.add_argument("--before", default="http://127.0.0.1:5145")
    parser.add_argument("--after", default="http://127.0.0.1:5146")
    parser.add_argument("--out", type=Path, default=Path(__file__).parent)
    parser.add_argument("--only", choices=("antes", "depois"), help="limita as capturas a um lado")
    parser.add_argument("--city", choices=("altstadt", "plaza-mayor"), help="limita as capturas a uma cidade")
    parser.add_argument("--fallbacks-only", action="store_true", help="executa só os testes de fallback")
    parser.add_argument("--fallback", choices=("celular", "artifact", "sem-pacote", "mapa-incompleto"), help="executa só o fallback indicado")
    parser.add_argument("--com-post", action="store_true", help="captura também a praça no Alto com todos os passes")
    args = parser.parse_args()
    if args.fallback:
        args.fallbacks_only = True
    args.out.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as pw:
        out = args.out / "medidas.json"
        report = json.loads(out.read_text()) if out.exists() and (args.only or args.city or args.fallbacks_only) else {}
        report.update({"viewport": [1060, 640], "cameras": CAMERAS, "pacote": package(args.world)})

        def run(operation, *params):
            browser = pw.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
            try:
                report["chromium"] = browser.version
                return operation(browser, args, *params)
            finally:
                browser.close()

        for title, code in (("altstadt", "de"), ("plaza-mayor", "es")):
            if args.fallbacks_only or (args.city and title != args.city):
                continue
            for variant in ("antes", "depois"):
                if args.only and variant != args.only:
                    continue
                report.setdefault(title, {})[variant] = run(shoot, title, code, variant)
                out.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
        if args.fallbacks_only or (not args.only and not args.city):
            for p in (args.fallback,) if args.fallback else ("celular", "artifact", "sem-pacote", "mapa-incompleto"):
                report.setdefault("fallbacks", {})[p] = run(fallback, p)
                out.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
                print("fallback", p, json.dumps(report["fallbacks"][p], ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
