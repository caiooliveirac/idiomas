# world-hd — modelos e texturas CC0 (Poly Haven) para a Altstadt (W21)

Montar:

    cat world-hd.tar.gz.part* > world-hd.tar.gz && sha256sum -c SHA256SUMS
    mkdir -p /dados/world && tar xzf world-hd.tar.gz -C /dados/world   # cria hd/manifest.json e hd/models/<id>/<id>.glb

- `manifest.json`: id, file (relativo a /dados/world), author, title, license CC0-1.0, source, bytes, sha256.
  As texturas 2k (hd/tex/) estão no manifest mas não no tar; ficam só no servidor (/dados/world/hd/tex).
- GLBs feitos com `gltfpack@0.24.0 -cc` (KHR_mesh_quantization + EXT_meshopt_compression, texturas jpg 1k embutidas).
  No three.js: `GLTFLoader.setMeshoptDecoder(MeshoptDecoder)` (three/examples/jsm/libs/meshopt_decoder.module.js).
  `-tc` (KTX2) não foi possível: o gltfpack do npm vem sem BasisU.
- Árvores: `<id>.glb` completo e `<id>_lite.glb` simplificado (-si 0.15).
- Servidos em produção por /world/hd/models/<id>/<id>.glb (IDIOMAS_WORLD_DIR=/dados/world).
