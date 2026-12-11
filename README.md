# IRON MAN 3D — Interactive New York, Stark Tower & Fort Stark Base Simulator

A zero-server `file://` Three.js `0.169.0` + `MeshoptDecoder` simulator featuring peaceful **New York City**, **26 `frota_*.glb` vehicles**, **25 synchronized traffic lights**, **Tony Stark** (`player_casual_man.glb`), **Mark II & Mark I** suits (clean non-combat exploration, walking, flying, and articulated hand actions), **Shadeless Bright Stark Tower (`B1`–`18F Penthouse`)**, and **Fort Stark Military Base**.

---

## Core Features

### 1. Stark Tower (`B1`–`18F Penthouse`) & Glitch-Free Multi-Floor Architecture
* **Hollow Glitch-Free Interior Floors (`B1`, `1F`–`13F`, `17F` Helipad, `18F` Penthouse):** Clean multi-floor hollow interior shell topped by the cantilevered East Circular Helipad (`17F`), Penthouse & J.A.R.V.I.S. dome (`18F`), and sleek empty top glass fin spire (zero extra upper plates above `18F`, zero shadows/Glass Shades).
* **Big Real Metallic Golden Circular Corner Lift (`[L]` Inside Lift Only):** Located in the Back-Left interior corner (`B1`–`18F`), featuring opaque brushed 24k gold PBR walls, floor inlay, ceiling warm lighting, open-arc doorway rim/handrail, and automatic sliding curved gold doors. `[L]` and floor selector buttons work ONLY while standing inside the lift.
* **Continuous Box-Shaped Dual Up/Down Corner Staircase (`B1`–`18F`):** Front-Left corner enclosed box stairwell room with two side-by-side switchback flights (**UP** North lane & **DOWN** South lane) continuing seamlessly across every floor up to `18F Penthouse` under a tall `7.3m` stairwell shed roof.
* **Proximity Automated Gates & Solid Collisions:** `5m` Boundary Gate, Lobby Front Gate, and Helipad Hangar Gate open automatically when approached and block movement when far; solid perimeter walls/glass stop all walking, flight, and driving collisions.

### 2. Suits & Upgraded Movement / Flight / Hand Actions
* **Suits (`[O]` & `[E]`):** Switch cleanly between **Mark II (2008 Brushed Titanium)** and **Mark I (Cave Prototype — Hammered Steel)** (`[O]`), or retract to **Tony Stark Human Mode** (`[E]`). (Offensive attacks/weapons, combat enemies, Mark 85, and variants removed.)
* **Controls & Actions:**
  * **Move / Sprint:** `WASD` / Arrows + `Shift` / `R`
  * **Jump / Flight (`HOVER → CRUISE → BOOST`):** Double-tap `Space` or `J` (`C` to Crouch / Descend)
  * **Articulated Hand Action:** `V` (hand salute & finger/palm flex pose on Mark II & Mark I)
  * **Visor / Faceplate:** `H` • **Optional Shield:** `G` • **Tower Defense Shield:** `X` • **Vehicles:** `F` • **Golden Corner Lift:** `L`

---

## How to Run & Test (No Server Needed)

Open directly in Chrome / Edge via `file://`:
```text
file:///C:/Users/heman/.gemini/antigravity/scratch/ironman_game/ironman_game.html
```

Verify from PowerShell:
```powershell
cd C:\Users\heman\.gemini\antigravity\scratch\ironman_game
python scripts/test_ironman_simulation.py
python scripts/test_ironman_character.py
python scripts/test_ironman_mark1.py
```
