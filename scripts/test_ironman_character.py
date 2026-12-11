import os
import re
import subprocess
import tempfile

BASE_DIR = r"C:\Users\heman\.gemini\antigravity\scratch\ironman_game"

required_files = [
    "assets/characters/player_casual_man.glb",
    "js/vendor/three.module.min.js",
    "js/vendor/loaders/GLTFLoader.js",
    "js/vendor/controls/OrbitControls.js",
    "js/vendor/libs/meshopt_decoder.module.js",
    "js/vendor/utils/BufferGeometryUtils.js",
    "js/ironman_human_controller.js",
    "ironman_character.html",
]

for rel in required_files:
    full = os.path.join(BASE_DIR, rel.replace("/", os.sep))
    assert os.path.exists(full), f"Missing required file: {full}"

print(f"[PASS] All {len(required_files)} character & Three 0.169 vendor files exist on disk.")

# Verify ES Module syntax as .mjs
ctrl_path = os.path.join(BASE_DIR, "js", "ironman_human_controller.js")
tmp1 = os.path.join(tempfile.gettempdir(), "check_im_human_ctrl.mjs")
open(tmp1, "w", encoding="utf-8").write(open(ctrl_path, "r", encoding="utf-8").read())
r1 = subprocess.run(["node", "--check", tmp1], capture_output=True, text=True)
os.remove(tmp1)
assert r1.returncode == 0, f"Controller syntax error: {r1.stderr}"

html = open(os.path.join(BASE_DIR, "ironman_character.html"), "r", encoding="utf-8").read()
mods = re.findall(r'<script type="module">([\s\S]*?)</script>', html)
assert len(mods) == 1, f"Expected 1 module script, found {len(mods)}"
tmp2 = os.path.join(tempfile.gettempdir(), "check_im_human_page.mjs")
open(tmp2, "w", encoding="utf-8").write(mods[0])
r2 = subprocess.run(["node", "--check", tmp2], capture_output=True, text=True)
os.remove(tmp2)
assert r2.returncode == 0, f"Inline module syntax error: {r2.stderr}"

print("[PASS] ES Module syntax check passed: ironman_human_controller.js & ironman_character.html")
