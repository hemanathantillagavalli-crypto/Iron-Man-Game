#!/usr/bin/env python3
"""Build zero-server file:// classic JS wrappers and lazy offline asset packs.

Generates:
  - js/offline/three_classic.min.js
  - js/offline/meshopt_decoder_classic.js
  - js/offline/buffer_geometry_utils_classic.js
  - js/offline/gltf_loader_classic.js
  - js/offline/ironman_human_controller_classic.js
  - js/offline/ironman_mark1_controller_classic.js
  - js/offline_assets/*.js + js/offline_assets/manifest.js

Zero external downloads: converts existing local vendor/controller ESM files and
local assets/.glb/.jpg/.json files into classic <script> packages.
"""

import base64
import json
import os
import re
import subprocess
from pathlib import Path

ROOT = Path(r"C:\Users\heman\.gemini\antigravity\scratch\ironman_game")
OFFLINE_DIR = ROOT / "js" / "offline"
ASSET_PACK_DIR = ROOT / "js" / "offline_assets"

MIME_BY_EXT = {
    ".glb": "model/gltf-binary",
    ".gltf": "model/gltf+json",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".json": "application/json",
}


def parse_export_clause(clause: str):
    """Parse inner contents of `export { a, b as c }` -> list of (local, exported)."""
    pairs = []
    for raw in clause.split(","):
        tok = raw.strip()
        if not tok:
            continue
        m = re.match(r"^([A-Za-z0-9_$]+)\s+as\s+([A-Za-z0-9_$]+)$", tok)
        if m:
            pairs.append((m.group(1), m.group(2)))
        else:
            pairs.append((tok, tok))
    return pairs


def parse_import_bindings(clause: str):
    """Parse `{ a, b as c }` -> JS destructuring `{ a, b: c }`."""
    out = []
    for raw in clause.split(","):
        tok = raw.strip()
        if not tok:
            continue
        m = re.match(r"^([A-Za-z0-9_$]+)\s+as\s+([A-Za-z0-9_$]+)$", tok)
        if m:
            out.append(f"{m.group(1)}: {m.group(2)}")
        else:
            out.append(tok)
    return ", ".join(out)


def build_three_classic():
    src = (ROOT / "js" / "vendor" / "three.module.min.js").read_text(encoding="utf-8")
    idx = src.rfind("export{")
    if idx < 0:
        idx = src.rfind("export {")
    assert idx > 0, "Could not locate tail export block in three.module.min.js"

    body = src[:idx]
    tail = src[idx:]
    m = re.search(r"export\s*\{([\s\S]*?)\}\s*;?\s*$", tail)
    assert m, "Malformed export clause in three.module.min.js"

    pairs = parse_export_clause(m.group(1))
    obj_entries = ",".join(f"{exp}:{loc}" for loc, exp in pairs)
    wrapped = (
        "(function(global){\n"
        "'use strict';\n"
        + body
        + "\nglobal.THREE={" + obj_entries + "};\n"
        "})(typeof window!=='undefined'?window:globalThis);\n"
    )
    out = OFFLINE_DIR / "three_classic.min.js"
    out.write_text(wrapped, encoding="utf-8")
    return out


def build_meshopt_classic():
    src = (ROOT / "js" / "vendor" / "libs" / "meshopt_decoder.module.js").read_text(encoding="utf-8")
    src_no_exp = re.sub(r"export\s*\{\s*MeshoptDecoder\s*\}\s*;?\s*$", "", src)
    wrapped = (
        "(function(global){\n"
        "'use strict';\n"
        + src_no_exp
        + "\nglobal.MeshoptDecoder = MeshoptDecoder;\n"
        "global.__THREE_MESHOPT_DECODER = MeshoptDecoder;\n"
        "})(typeof window !== 'undefined' ? window : globalThis);\n"
    )
    out = OFFLINE_DIR / "meshopt_decoder_classic.js"
    out.write_text(wrapped, encoding="utf-8")
    return out


def build_buffer_geometry_utils_classic():
    src = (ROOT / "js" / "vendor" / "utils" / "BufferGeometryUtils.js").read_text(encoding="utf-8")
    m_imp = re.search(r"import\s*\{([\s\S]*?)\}\s*from\s*'three'\s*;", src)
    assert m_imp, "Could not find `three` import in BufferGeometryUtils.js"
    bindings = parse_import_bindings(m_imp.group(1))
    body = src[:m_imp.start()] + f"const {{ {bindings} }} = global.THREE;\n" + src[m_imp.end():]

    m_exp = re.search(r"export\s*\{([\s\S]*?)\}\s*;?\s*$", body)
    assert m_exp, "Could not find tail export in BufferGeometryUtils.js"
    pairs = parse_export_clause(m_exp.group(1))
    body = body[:m_exp.start()]

    inline_exports = re.findall(r"^\s*export\s+function\s+([A-Za-z0-9_$]+)\b", body, flags=re.MULTILINE)
    body = re.sub(
        r"^(\s*)export\s+(async\s+)?(function|const|let|var|class)\s+",
        r"\1\2\3 ",
        body,
        flags=re.MULTILINE,
    )
    for fn_name in inline_exports:
        if all(exp != fn_name for _, exp in pairs):
            pairs.append((fn_name, fn_name))

    entries = ", ".join(f"{exp}: {loc}" for loc, exp in pairs)
    wrapped = (
        "(function(global){\n"
        "'use strict';\n"
        + body
        + f"\nglobal.THREE.BufferGeometryUtils = {{ {entries} }};\n"
        "})(typeof window !== 'undefined' ? window : globalThis);\n"
    )
    out = OFFLINE_DIR / "buffer_geometry_utils_classic.js"
    out.write_text(wrapped, encoding="utf-8")
    return out


def build_gltf_loader_classic():
    src = (ROOT / "js" / "vendor" / "loaders" / "GLTFLoader.js").read_text(encoding="utf-8")
    m_imp1 = re.search(r"import\s*\{([\s\S]*?)\}\s*from\s*'three'\s*;", src)
    assert m_imp1, "Could not find `three` import in GLTFLoader.js"
    bindings1 = parse_import_bindings(m_imp1.group(1))
    body = src[:m_imp1.start()] + f"const {{ {bindings1} }} = global.THREE;\n" + src[m_imp1.end():]

    m_imp2 = re.search(
        r"import\s*\{([\s\S]*?)\}\s*from\s*'../utils/BufferGeometryUtils\.js'\s*;",
        body,
    )
    assert m_imp2, "Could not find BufferGeometryUtils import in GLTFLoader.js"
    bindings2 = parse_import_bindings(m_imp2.group(1))
    body = (
        body[:m_imp2.start()]
        + f"const {{ {bindings2} }} = global.THREE.BufferGeometryUtils;\n"
        + body[m_imp2.end():]
    )

    body = re.sub(r"export\s*\{\s*GLTFLoader\s*\}\s*;?\s*$", "", body)
    wrapped = (
        "(function(global){\n"
        "'use strict';\n"
        + body
        + "\nglobal.THREE.GLTFLoader = GLTFLoader;\n"
        "})(typeof window !== 'undefined' ? window : globalThis);\n"
    )
    out = OFFLINE_DIR / "gltf_loader_classic.js"
    out.write_text(wrapped, encoding="utf-8")
    return out


def build_controller_classic(rel_src: str, out_name: str, exports_list):
    src = (ROOT / rel_src).read_text(encoding="utf-8")
    src = re.sub(
        r"^import\s+\*\s+as\s+THREE\s+from\s+'three'\s*;\s*$",
        "const THREE = global.THREE;",
        src,
        flags=re.MULTILINE,
    )
    src = re.sub(
        r"^import\s+\{\s*GLTFLoader\s*\}\s+from\s+'./vendor/loaders/GLTFLoader\.js'\s*;\s*$",
        "const GLTFLoader = global.THREE.GLTFLoader;",
        src,
        flags=re.MULTILINE,
    )
    src = re.sub(
        r"^import\s+\{\s*MeshoptDecoder\s*\}\s+from\s+'./vendor/libs/meshopt_decoder\.module\.js'\s*;\s*$",
        "const MeshoptDecoder = global.__THREE_MESHOPT_DECODER || global.MeshoptDecoder;",
        src,
        flags=re.MULTILINE,
    )
    src = re.sub(r"^export\s+(const|let|var|class|function)\s+", r"\1 ", src, flags=re.MULTILINE)
    assigns = "\n".join(f"global.{name} = {name};" for name in exports_list)
    wrapped = (
        "(function(global){\n"
        "'use strict';\n"
        + src
        + "\n"
        + assigns
        + "\n})(typeof window !== 'undefined' ? window : globalThis);\n"
    )
    out = OFFLINE_DIR / out_name
    out.write_text(wrapped, encoding="utf-8")
    return out


def build_asset_packs():
    ASSET_PACK_DIR.mkdir(parents=True, exist_ok=True)
    # Clean stale packs so manifest matches exact disk files
    for old in ASSET_PACK_DIR.glob("*.js"):
        old.unlink()

    manifest = {}
    assets_root = ROOT / "assets"
    total_bytes = 0
    for fpath in sorted(assets_root.rglob("*")):
        if not fpath.is_file():
            continue
        ext = fpath.suffix.lower()
        if ext not in MIME_BY_EXT:
            continue
        rel = fpath.relative_to(ROOT).as_posix()
        raw = fpath.read_bytes()
        total_bytes += len(raw)
        b64 = base64.b64encode(raw).decode("ascii")
        chunk_name = rel.replace("assets/", "").replace("/", "__") + ".js"
        mime = MIME_BY_EXT[ext]

        chunk_js = (
            "(function(g){\n"
            f"g.__registerOfflineAsset({json.dumps(rel)},{json.dumps(b64)},{json.dumps(mime)});\n"
            "})(typeof window!=='undefined'?window:globalThis);\n"
        )
        (ASSET_PACK_DIR / chunk_name).write_text(chunk_js, encoding="utf-8")
        manifest[rel] = {"chunk": chunk_name, "mime": mime, "bytes": len(raw)}

    manifest_js = (
        "(function(g){\n"
        f"g.__OFFLINE_ASSET_MANIFEST = {json.dumps(manifest, separators=(',', ':'))};\n"
        "})(typeof window!=='undefined'?window:globalThis);\n"
    )
    (ASSET_PACK_DIR / "manifest.js").write_text(manifest_js, encoding="utf-8")
    return manifest, total_bytes


def main():
    OFFLINE_DIR.mkdir(parents=True, exist_ok=True)
    built = [
        build_three_classic(),
        build_meshopt_classic(),
        build_buffer_geometry_utils_classic(),
        build_gltf_loader_classic(),
        build_controller_classic(
            "js/ironman_human_controller.js",
            "ironman_human_controller_classic.js",
            ["HUMAN_OUTFITS", "HAIR_COLORS", "IronManHumanController"],
        ),
        build_controller_classic(
            "js/ironman_mark1_controller.js",
            "ironman_mark1_controller_classic.js",
            ["MARK1_SPECS", "Mark1SuitController"],
        ),
    ]
    for p in built:
        r = subprocess.run(
            ["node", "-e", "const fs=require('fs'),vm=require('vm');new vm.Script(fs.readFileSync(process.argv[1],'utf8'),{filename:process.argv[1]});", str(p)],
            capture_output=True,
            text=True,
        )
        assert r.returncode == 0, f"Classic script syntax error in {p}: {r.stderr}"

    manifest, total_bytes = build_asset_packs()
    manifest_check = subprocess.run(
        ["node", "-e", "const fs=require('fs'),vm=require('vm');new vm.Script(fs.readFileSync(process.argv[1],'utf8'),{filename:process.argv[1]});", str(ASSET_PACK_DIR / "manifest.js")],
        capture_output=True,
        text=True,
    )
    assert manifest_check.returncode == 0, f"Manifest classic syntax error: {manifest_check.stderr}"

    print(f"OFFLINE_CLASSICS_OK={len(built)}")
    print(f"OFFLINE_ASSET_PACKS={len(manifest)} BINARY_MB={total_bytes / (1024 * 1024):.2f}")


if __name__ == "__main__":
    main()
