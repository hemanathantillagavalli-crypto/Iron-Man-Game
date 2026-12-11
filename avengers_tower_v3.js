/**
 * Avengers Tower V3 Architectural Edition (Three.js 0.169)
 * - Glitch-free hollow multi-floor shell (B1 through 18F Penthouse & Cantilevered Helipad — no 19F-21F or protruding plates)
 * - ZERO dynamic shadow maps, louver shades, or Glass Shade dark tints (clean bright interior & exterior lighting)
 * - Continuous Dual Up/Down Box-Shaped Corner Stairwell Room across ALL 16 floors (Front-Left corner x=-22..-10, z=+1.8..+10.2)
 *   with tall 7.2m stairwell shed roof and zero vertical headroom collisions
 * - Big Real Metallic Golden Circular Corner Lift (Back-Left corner x=-17.0, z=-6.0, inner R=3.70, cab R=4.05, shaft R=4.35)
 *   inside tower only (hidden outside), opaque interior, operated strictly via [L] / floor selector while inside
 * - Proximity-opening 5m Boundary Gate, Front Lobby Doors, and Helipad Hangar Gate + Conformal Defense Shield [X]
 */
(function (global) {
    'use strict';

    const texCache = new Map();

    // Never cast or receive dynamic shadow maps ("do nt add shades")
    function freeze(mesh) {
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        return mesh;
    }

    function createMetLifeTextures() {
        if (texCache.has('v3_ml_alb')) {
            return {
                map: texCache.get('v3_ml_alb'),
                emissiveMap: texCache.get('v3_ml_em'),
                roughnessMap: texCache.get('v3_ml_rgh')
            };
        }
        const W = 512, H = 512;
        const cA = document.createElement('canvas'); cA.width = W; cA.height = H;
        const cE = document.createElement('canvas'); cE.width = W; cE.height = H;
        const cR = document.createElement('canvas'); cR.width = W; cR.height = H;
        const gA = cA.getContext('2d'), gE = cE.getContext('2d'), gR = cR.getContext('2d');

        gA.fillStyle = '#68717d';
        gA.fillRect(0, 0, W, H);
        gE.fillStyle = '#000000';
        gE.fillRect(0, 0, W, H);
        gR.fillStyle = '#b0b0b0';
        gR.fillRect(0, 0, W, H);

        const cols = 32, rows = 44;
        const cw = W / cols, rh = H / rows;
        for (let c = 0; c < cols; c++) {
            const x = c * cw;
            gA.fillStyle = (c % 4 === 0) ? '#8b95a3' : '#737c88';
            gA.fillRect(x, 0, cw * 0.34, H);
            const wx = x + cw * 0.34, ww = cw * 0.62;
            for (let r = 0; r < rows; r++) {
                const y = r * rh + 1, h = rh - 2;
                const hash = Math.abs(Math.sin(r * 19.7 + c * 37.3)) % 1;
                gA.fillStyle = '#1e2c3a';
                gA.fillRect(wx, y, ww, h);
                gR.fillStyle = '#222222';
                gR.fillRect(wx, y, ww, h);
                if (hash < 0.38) {
                    const br = 0.4 + ((hash * 11) % 0.6);
                    gA.fillStyle = `rgba(255, 224, 175, ${0.30 * br})`;
                    gE.fillStyle = `rgba(251, 191, 118, ${0.70 * br})`;
                    gA.fillRect(wx + 0.5, y + 0.5, ww - 1, h - 1);
                    gE.fillRect(wx + 0.5, y + 0.5, ww - 1, h - 1);
                }
            }
        }

        const map = new THREE.CanvasTexture(cA);
        const emissiveMap = new THREE.CanvasTexture(cE);
        const roughnessMap = new THREE.CanvasTexture(cR);
        [map, emissiveMap, roughnessMap].forEach(t => {
            t.wrapS = THREE.RepeatWrapping;
            t.wrapT = THREE.RepeatWrapping;
            t.anisotropy = 4;
        });
        if ('colorSpace' in map) map.colorSpace = THREE.SRGBColorSpace;
        if ('colorSpace' in emissiveMap) emissiveMap.colorSpace = THREE.SRGBColorSpace;
        texCache.set('v3_ml_alb', map);
        texCache.set('v3_ml_em', emissiveMap);
        texCache.set('v3_ml_rgh', roughnessMap);
        return { map, emissiveMap, roughnessMap };
    }

    function createTealCurtainWallTextures() {
        if (texCache.has('v3_sg_alb')) {
            return {
                map: texCache.get('v3_sg_alb'),
                emissiveMap: texCache.get('v3_sg_em'),
                roughnessMap: texCache.get('v3_sg_rgh')
            };
        }
        const W = 512, H = 512;
        const cA = document.createElement('canvas'); cA.width = W; cA.height = H;
        const cE = document.createElement('canvas'); cE.width = W; cE.height = H;
        const cR = document.createElement('canvas'); cR.width = W; cR.height = H;
        const gA = cA.getContext('2d'), gE = cE.getContext('2d'), gR = cR.getContext('2d');

        gA.fillStyle = '#24586a';
        gA.fillRect(0, 0, W, H);
        gE.fillStyle = '#000000';
        gE.fillRect(0, 0, W, H);
        gR.fillStyle = '#181818';
        gR.fillRect(0, 0, W, H);

        const cols = 28, rows = 38;
        const cw = W / cols, rh = H / rows;
        for (let r = 0; r < rows; r++) {
            const y = r * rh;
            for (let c = 0; c < cols; c++) {
                const x = c * cw;
                const hash = Math.abs(Math.sin(r * 27.3 + c * 53.1)) % 1;
                gA.fillStyle = hash < 0.5 ? '#2a697d' : '#1f5365';
                gA.fillRect(x + 1, y + 1, cw - 2, rh - 2);
                if (hash < 0.28) {
                    const br = 0.35 + ((hash * 13) % 0.55);
                    gA.fillStyle = `rgba(253, 218, 165, ${0.24 * br})`;
                    gE.fillStyle = `rgba(255, 200, 128, ${0.52 * br})`;
                    gA.fillRect(x + 1.5, y + 2, cw - 3, rh - 4);
                    gE.fillRect(x + 1.5, y + 2, cw - 3, rh - 4);
                }
            }
            gA.fillStyle = '#143947';
            gA.fillRect(0, y, W, 1.8);
            gR.fillStyle = '#606060';
            gR.fillRect(0, y, W, 1.8);
        }
        for (let c = 0; c < cols; c++) {
            gA.fillStyle = (c % 4 === 0) ? '#5b7685' : '#173e4c';
            gA.fillRect(c * cw, 0, (c % 4 === 0) ? 2.0 : 1.1, H);
        }

        const map = new THREE.CanvasTexture(cA);
        const emissiveMap = new THREE.CanvasTexture(cE);
        const roughnessMap = new THREE.CanvasTexture(cR);
        [map, emissiveMap, roughnessMap].forEach(t => {
            t.wrapS = THREE.RepeatWrapping;
            t.wrapT = THREE.RepeatWrapping;
            t.anisotropy = 4;
        });
        if ('colorSpace' in map) map.colorSpace = THREE.SRGBColorSpace;
        if ('colorSpace' in emissiveMap) emissiveMap.colorSpace = THREE.SRGBColorSpace;
        texCache.set('v3_sg_alb', map);
        texCache.set('v3_sg_em', emissiveMap);
        texCache.set('v3_sg_rgh', roughnessMap);
        return { map, emissiveMap, roughnessMap };
    }

    function createGoldMetallicTextures() {
        if (texCache.has('v3_gold_alb')) {
            return {
                map: texCache.get('v3_gold_alb'),
                roughnessMap: texCache.get('v3_gold_rgh'),
                bumpMap: texCache.get('v3_gold_bmp')
            };
        }
        const W = 512, H = 512;
        const cA = document.createElement('canvas'); cA.width = W; cA.height = H;
        const cR = document.createElement('canvas'); cR.width = W; cR.height = H;
        const cB = document.createElement('canvas'); cB.width = W; cB.height = H;
        const gA = cA.getContext('2d'), gR = cR.getContext('2d'), gB = cB.getContext('2d');

        // Rich 24K warm gold base with brushed horizontal anisotropic metal grain
        const grad = gA.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0.0, '#c8962c');
        grad.addColorStop(0.35, '#f2cc63');
        grad.addColorStop(0.55, '#dfa838');
        grad.addColorStop(0.8, '#fae08a');
        grad.addColorStop(1.0, '#be8b24');
        gA.fillStyle = grad;
        gA.fillRect(0, 0, W, H);

        gR.fillStyle = '#363636';
        gR.fillRect(0, 0, W, H);
        gB.fillStyle = '#808080';
        gB.fillRect(0, 0, W, H);

        for (let y = 0; y < H; y += 2) {
            const v = Math.sin(y * 0.45) * 0.5 + 0.5;
            gA.fillStyle = v > 0.5 ? 'rgba(255,244,194,0.12)' : 'rgba(120,76,12,0.10)';
            gA.fillRect(0, y, W, 1);
            const rShade = Math.round(38 + v * 28);
            gR.fillStyle = `rgb(${rShade},${rShade},${rShade})`;
            gR.fillRect(0, y, W, 1);
            const bShade = Math.round(120 + v * 20);
            gB.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
            gB.fillRect(0, y, W, 1);
        }

        // Architectural golden panel seams & rivets (curved elevator wall paneling)
        for (let px = 0; px < W; px += 128) {
            gA.fillStyle = '#7c5313';
            gA.fillRect(px, 0, 3, H);
            gA.fillStyle = '#fde68a';
            gA.fillRect(px + 3, 0, 2, H);
            gB.fillStyle = '#303030';
            gB.fillRect(px, 0, 3, H);
        }
        for (let py = 0; py < H; py += 128) {
            gA.fillStyle = '#8a5d16';
            gA.fillRect(0, py, W, 3);
            gA.fillStyle = '#fef08a';
            gA.fillRect(0, py + 3, W, 2);
            gB.fillStyle = '#383838';
            gB.fillRect(0, py, W, 3);
        }

        const map = new THREE.CanvasTexture(cA);
        const roughnessMap = new THREE.CanvasTexture(cR);
        const bumpMap = new THREE.CanvasTexture(cB);
        [map, roughnessMap, bumpMap].forEach(t => {
            t.wrapS = THREE.RepeatWrapping;
            t.wrapT = THREE.RepeatWrapping;
            t.repeat.set(3, 1);
            t.anisotropy = 4;
        });
        if ('colorSpace' in map) map.colorSpace = THREE.SRGBColorSpace;
        texCache.set('v3_gold_alb', map);
        texCache.set('v3_gold_rgh', roughnessMap);
        texCache.set('v3_gold_bmp', bumpMap);
        return { map, roughnessMap, bumpMap };
    }

    function createHelipadTexture() {
        if (texCache.has('v3_pad')) return texCache.get('v3_pad');
        const S = 512;
        const c = document.createElement('canvas'); c.width = S; c.height = S;
        const g = c.getContext('2d');
        g.fillStyle = '#2b323c';
        g.fillRect(0, 0, S, S);

        g.strokeStyle = '#3d4754';
        g.lineWidth = 4;
        g.beginPath(); g.arc(S / 2, S / 2, 232, 0, Math.PI * 2); g.stroke();

        g.strokeStyle = '#eab308';
        g.lineWidth = 14;
        g.beginPath(); g.arc(S / 2, S / 2, 200, 0, Math.PI * 2); g.stroke();

        g.fillStyle = '#1b3644';
        g.beginPath(); g.arc(S / 2, S / 2, 160, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#67e8f9';
        g.lineWidth = 6;
        g.stroke();

        g.fillStyle = '#e2e8f0';
        g.font = 'bold 170px "Segoe UI", Arial, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('A', S / 2, S / 2 + 8);

        for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI) / 2;
            g.strokeStyle = '#eab308';
            g.lineWidth = 10;
            g.beginPath();
            g.moveTo(S / 2 + Math.cos(a) * 165, S / 2 + Math.sin(a) * 165);
            g.lineTo(S / 2 + Math.cos(a) * 215, S / 2 + Math.sin(a) * 215);
            g.stroke();
        }

        const tex = new THREE.CanvasTexture(c);
        tex.anisotropy = 4;
        if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
        texCache.set('v3_pad', tex);
        return tex;
    }

    function createInteriorArchitecturalTextures() {
        if (texCache.has('v3_arch_deck')) {
            return {
                deckMap: texCache.get('v3_arch_deck'),
                deckRgh: texCache.get('v3_arch_deck_r'),
                stairWallMap: texCache.get('v3_arch_stwall'),
                treadMap: texCache.get('v3_arch_tread'),
                stoneMap: texCache.get('v3_arch_stone')
            };
        }
        const mkTex = (w, h, repX, repY, drawFn, isSRGB = true) => {
            const c = document.createElement('canvas'); c.width = w; c.height = h;
            const g = c.getContext('2d');
            drawFn(g, w, h);
            const t = new THREE.CanvasTexture(c);
            t.wrapS = THREE.RepeatWrapping;
            t.wrapT = THREE.RepeatWrapping;
            t.repeat.set(repX, repY);
            t.anisotropy = 4;
            if (isSRGB && 'colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
            return t;
        };

        // 1. Polished Architectural Terrazzo / Brushed Slate Floor Tiles
        const deckMap = mkTex(512, 512, 6, 4, (g, W, H) => {
            g.fillStyle = '#2d3949';
            g.fillRect(0, 0, W, H);
            for (let y = 0; y < 4; y++) {
                for (let x = 0; x < 4; x++) {
                    g.fillStyle = ((x + y) % 2 === 0) ? '#324052' : '#283444';
                    g.fillRect(x * 128 + 3, y * 128 + 3, 122, 122);
                }
            }
            for (let i = 0; i < 650; i++) {
                g.fillStyle = i % 3 === 0 ? 'rgba(203,213,225,0.10)' : 'rgba(15,23,42,0.16)';
                g.fillRect((i * 89) % W, (i * 157) % H, 3, 3);
            }
            g.strokeStyle = '#475569';
            g.lineWidth = 2;
            for (let k = 0; k <= W; k += 128) {
                g.beginPath(); g.moveTo(k, 0); g.lineTo(k, H); g.stroke();
                g.beginPath(); g.moveTo(0, k); g.lineTo(W, k); g.stroke();
            }
        });
        const deckRgh = mkTex(256, 256, 6, 4, (g, W, H) => {
            g.fillStyle = '#525252';
            g.fillRect(0, 0, W, H);
            g.strokeStyle = '#a0a0a0';
            g.lineWidth = 2;
            for (let k = 0; k <= W; k += 64) {
                g.beginPath(); g.moveTo(k, 0); g.lineTo(k, H); g.stroke();
                g.beginPath(); g.moveTo(0, k); g.lineTo(W, k); g.stroke();
            }
        }, false);

        // 2. Fluted Architectural Brushed Stairwell Panelling
        const stairWallMap = mkTex(256, 256, 4, 8, (g, W, H) => {
            g.fillStyle = '#334155';
            g.fillRect(0, 0, W, H);
            for (let x = 0; x < W; x += 32) {
                g.fillStyle = x % 64 === 0 ? '#3b4a60' : '#2f3c4f';
                g.fillRect(x + 2, 0, 28, H);
                g.fillStyle = '#1e293b';
                g.fillRect(x, 0, 2, H);
            }
            g.fillStyle = '#475569';
            for (let y = 0; y < H; y += 64) g.fillRect(0, y, W, 2);
        });

        // 3. Machined Non-Slip Metal Stair Tread Plate
        const treadMap = mkTex(256, 256, 2, 3, (g, W, H) => {
            g.fillStyle = '#1e293b';
            g.fillRect(0, 0, W, H);
            g.fillStyle = '#334155';
            for (let y = 8; y < H; y += 24) {
                for (let x = 8; x < W; x += 24) {
                    g.fillRect(x, y, 10, 4);
                    g.fillRect(x + 12, y + 12, 4, 10);
                }
            }
        });

        // 4. Dressed Granite Plaza & Step Stone
        const stoneMap = mkTex(256, 256, 4, 2, (g, W, H) => {
            g.fillStyle = '#48525f';
            g.fillRect(0, 0, W, H);
            for (let i = 0; i < 900; i++) {
                g.fillStyle = i % 2 === 0 ? 'rgba(226,232,240,0.09)' : 'rgba(15,23,42,0.14)';
                g.fillRect((i * 67) % W, (i * 113) % H, 2, 2);
            }
            g.strokeStyle = '#334155';
            g.lineWidth = 2;
            for (let y = 0; y < H; y += 64) {
                g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
            }
        });

        texCache.set('v3_arch_deck', deckMap);
        texCache.set('v3_arch_deck_r', deckRgh);
        texCache.set('v3_arch_stwall', stairWallMap);
        texCache.set('v3_arch_tread', treadMap);
        texCache.set('v3_arch_stone', stoneMap);
        return { deckMap, deckRgh, stairWallMap, treadMap, stoneMap };
    }

    function createOctagonalBox(w, d, h, cut = 5.5) {
        const hw = w / 2, hd = d / 2;
        const shape = new THREE.Shape();
        shape.moveTo(-hw + cut, -hd);
        shape.lineTo(hw - cut, -hd);
        shape.lineTo(hw, -hd + cut);
        shape.lineTo(hw, hd - cut);
        shape.lineTo(hw - cut, hd);
        shape.lineTo(-hw + cut, hd);
        shape.lineTo(-hw, hd - cut);
        shape.lineTo(-hw, -hd + cut);
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
        geo.rotateX(-Math.PI / 2);
        return geo;
    }

    function buildAvengersEmblem(chromeMat, glowMat) {
        const g = new THREE.Group();

        const ring = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.72, 12, 44, Math.PI * 1.84), glowMat);
        ring.rotation.z = 0.24;
        g.add(ring);

        const outerRim = new THREE.Mesh(new THREE.TorusGeometry(7.35, 0.26, 8, 44, Math.PI * 1.84), chromeMat);
        outerRim.rotation.z = 0.24;
        g.add(outerRim);

        const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(1.75, 16.5, 1.3), glowMat);
        leftLeg.position.set(-1.85, -0.5, 0.2);
        leftLeg.rotation.z = -0.34;
        g.add(leftLeg);

        const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(1.75, 14.8, 1.3), glowMat);
        rightLeg.position.set(2.35, 0.4, 0.2);
        g.add(rightLeg);

        const cross = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.25, 1.35), glowMat);
        cross.position.set(1.2, -0.5, 0.25);
        g.add(cross);

        const arrowShape = new THREE.Shape();
        arrowShape.moveTo(0, 1.45);
        arrowShape.lineTo(2.4, 0);
        arrowShape.lineTo(0, -1.45);
        arrowShape.closePath();
        const arrowGeo = new THREE.ExtrudeGeometry(arrowShape, { depth: 1.35, bevelEnabled: false });
        arrowGeo.translate(3.4, -0.5, -0.45);
        g.add(new THREE.Mesh(arrowGeo, glowMat));

        const chromeBack = new THREE.Mesh(new THREE.BoxGeometry(1.9, 16.6, 0.6), chromeMat);
        chromeBack.position.set(-1.85, -0.5, -0.15);
        chromeBack.rotation.z = -0.34;
        g.add(chromeBack);

        return g;
    }

    // Subtract 2D XZ rectangular cutouts from a box slab so stairwells & lift shafts stay cleanly open
    function subtractRectsXZ(rect, holes) {
        let pieces = [rect];
        for (const h of holes) {
            const next = [];
            for (const p of pieces) {
                const ox = Math.min(p.maxX, h.maxX) - Math.max(p.minX, h.minX);
                const oz = Math.min(p.maxZ, h.maxZ) - Math.max(p.minZ, h.minZ);
                if (ox <= 0.01 || oz <= 0.01) {
                    next.push(p);
                    continue;
                }
                const cx0 = Math.max(p.minX, h.minX);
                const cx1 = Math.min(p.maxX, h.maxX);
                const cz0 = Math.max(p.minZ, h.minZ);
                const cz1 = Math.min(p.maxZ, h.maxZ);
                if (p.minX < cx0 - 0.01) next.push({ minX: p.minX, maxX: cx0, minZ: p.minZ, maxZ: p.maxZ });
                if (cx1 < p.maxX - 0.01) next.push({ minX: cx1, maxX: p.maxX, minZ: p.minZ, maxZ: p.maxZ });
                if (p.minZ < cz0 - 0.01) next.push({ minX: cx0, maxX: cx1, minZ: p.minZ, maxZ: cz0 });
                if (cz1 < p.maxZ - 0.01) next.push({ minX: cx0, maxX: cx1, minZ: cz1, maxZ: p.maxZ });
            }
            pieces = next;
        }
        return pieces;
    }

    // Geometry batching helper to merge many static boxes into 1 clean draw call per material
    function mergeTransformedBoxes(specs) {
        if (!specs.length) return null;
        const geos = [];
        const dummy = new THREE.Object3D();
        for (const sp of specs) {
            const g = new THREE.BoxGeometry(sp.w, sp.h, sp.d);
            if (sp.rx || sp.ry || sp.rz) {
                dummy.rotation.set(sp.rx || 0, sp.ry || 0, sp.rz || 0);
                dummy.updateMatrix();
                g.applyMatrix4(dummy.matrix);
            }
            g.translate(sp.x, sp.y, sp.z);
            geos.push(g);
        }
        const util = THREE.BufferGeometryUtils;
        if (util && util.mergeGeometries) {
            const merged = util.mergeGeometries(geos, false);
            geos.forEach(g => g.dispose());
            return merged;
        }
        return null;
    }

    function addBatchOrFallback(parent, specs, mat) {
        if (!specs.length) return;
        const merged = mergeTransformedBoxes(specs);
        if (merged) {
            parent.add(freeze(new THREE.Mesh(merged, mat)));
            return;
        }
        for (const sp of specs) {
            const m = new THREE.Mesh(new THREE.BoxGeometry(sp.w, sp.h, sp.d), mat);
            m.position.set(sp.x, sp.y, sp.z);
            if (sp.rx || sp.ry || sp.rz) m.rotation.set(sp.rx || 0, sp.ry || 0, sp.rz || 0);
            parent.add(freeze(m));
        }
    }

    function buildAvengersTower(options = {}) {
        const root = new THREE.Group();
        root.name = 'AvengersTowerV3_Pure';
        const pos = options.position || { x: 0, y: 0, z: 0 };
        const scale = options.scale || 1.0;
        root.position.set(pos.x, pos.y, pos.z);
        root.scale.setScalar(scale);
        if (options.rotY) root.rotation.y = options.rotY;

        const ml = createMetLifeTextures();
        const sg = createTealCurtainWallTextures();
        const goldPbr = createGoldMetallicTextures();
        const padTex = createHelipadTexture();
        const archTex = createInteriorArchitecturalTextures();

        const metLifeMat = new THREE.MeshStandardMaterial({
            map: ml.map, emissiveMap: ml.emissiveMap, emissive: new THREE.Color(0xffffff),
            emissiveIntensity: options.night ? 1.15 : 0.22, roughnessMap: ml.roughnessMap,
            roughness: 0.56, metalness: 0.30, envMapIntensity: 1.0
        });
        const tealGlassMat = new THREE.MeshStandardMaterial({
            color: 0x3b8ea5,
            map: sg.map, emissiveMap: sg.emissiveMap, emissive: new THREE.Color(0xffffff),
            emissiveIntensity: options.night ? 1.05 : 0.24, roughnessMap: sg.roughnessMap,
            roughness: 0.20, metalness: 0.58, transparent: true, opacity: 0.54, side: THREE.DoubleSide
        });
        const titaniumMat = new THREE.MeshStandardMaterial({
            color: 0xd8e0ea, roughness: 0.20, metalness: 0.88, envMapIntensity: 1.4
        });
        const goldMat = new THREE.MeshStandardMaterial({
            color: 0xe6b84c, map: goldPbr.map, roughnessMap: goldPbr.roughnessMap, bumpMap: goldPbr.bumpMap, bumpScale: 0.012,
            roughness: 0.16, metalness: 0.94, envMapIntensity: 1.6
        });
        const bronzeTrimMat = new THREE.MeshStandardMaterial({
            color: 0xc59347, roughness: 0.24, metalness: 0.86, envMapIntensity: 1.4
        });
        const darkSteelMat = new THREE.MeshStandardMaterial({
            color: 0x243142, roughness: 0.36, metalness: 0.80, envMapIntensity: 1.05
        });
        const slabDeckMat = new THREE.MeshStandardMaterial({
            color: 0xdbeafe, map: archTex.deckMap, roughnessMap: archTex.deckRgh,
            roughness: 0.36, metalness: 0.42, envMapIntensity: 0.92
        });
        const stairWallMat = new THREE.MeshStandardMaterial({
            color: 0xe2e8f0, map: archTex.stairWallMap, roughness: 0.44, metalness: 0.56, envMapIntensity: 0.90
        });
        const stairTreadMat = new THREE.MeshStandardMaterial({
            color: 0xcbd5e1, map: archTex.treadMap, roughness: 0.42, metalness: 0.74, envMapIntensity: 0.95
        });
        const stoneMat = new THREE.MeshStandardMaterial({
            color: 0xe2e8f0, map: archTex.stoneMap, roughness: 0.72, metalness: 0.14, envMapIntensity: 0.55
        });
        const clearGlassMat = new THREE.MeshStandardMaterial({
            color: 0x67e8f9, roughness: 0.08, metalness: 0.28,
            transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide
        });
        const warmAtriumMat = new THREE.MeshStandardMaterial({
            color: 0xfef3c7, emissive: new THREE.Color(0xfbbf24),
            emissiveIntensity: options.night ? 1.8 : 0.75, roughness: 0.30
        });
        const emblemGlowMat = new THREE.MeshStandardMaterial({
            color: 0x67e8f9, emissive: new THREE.Color(0x00e5ff),
            emissiveIntensity: options.night ? 2.8 : 1.5, roughness: 0.14
        });
        const upArrowMat = new THREE.MeshStandardMaterial({
            color: 0x4ade80, emissive: new THREE.Color(0x22c55e), emissiveIntensity: 1.4, roughness: 0.2
        });
        const downArrowMat = new THREE.MeshStandardMaterial({
            color: 0x7dd3fc, emissive: new THREE.Color(0x0ea5e9), emissiveIntensity: 1.4, roughness: 0.2
        });
        const chromeMat = new THREE.MeshStandardMaterial({
            color: 0xe2e8f0, roughness: 0.15, metalness: 0.94, envMapIntensity: 1.5
        });
        const padMat = new THREE.MeshStandardMaterial({
            map: padTex, roughness: 0.68, metalness: 0.18
        });

        // Batched geometry buckets for zero Z-fighting and fast single-draw rendering
        const batchTitanium = [];
        const batchDarkSteel = [];
        const batchDeck = [];
        const batchGold = [];
        const batchStairWall = [];
        const batchTread = [];
        const batchGlow = [];
        const batchWarm = [];
        const batchUpSign = [];
        const batchDownSign = [];

        const colliders = [];
        const toWorldAABB = (minX, maxX, minY, height, minZ, maxZ, extra = {}) => ({
            minX: pos.x + minX * scale,
            maxX: pos.x + maxX * scale,
            minY: pos.y + minY * scale,
            height: pos.y + height * scale,
            minZ: pos.z + minZ * scale,
            maxZ: pos.z + maxZ * scale,
            ...extra
        });
        const pushBoxCol = (minX, maxX, minY, height, minZ, maxZ, extra = {}) => {
            const c = toWorldAABB(minX, maxX, minY, height, minZ, maxZ, extra);
            colliders.push(c);
            return c;
        };

        // ===========================================================
        // TOWER FLOOR PLAN (16 Continuous Walkable Floors: B1 .. 18F Penthouse)
        // All floors are genuinely hollow rooms bounded by thin exterior curtain walls + floor slabs!
        // ===========================================================
        const TOWER_FLOORS = [
            { f: -1, id: 'B1',  name: 'B1 Underground Reactor Vault', y: -11.70, x0: -30.2, x1: 30.2,  z0: -17.5, z1: 17.5 },
            { f: 1,  id: '1F',  name: '1F Grand Atrium Lobby',        y: 2.40,   x0: -24.8, x1: 24.8,  z0: -12.6, z1: 12.6 },
            { f: 2,  id: '2F',  name: '2F Stark Concourse Gallery',   y: 15.00,  x0: -24.8, x1: 24.8,  z0: -12.5, z1: 12.5 },
            { f: 3,  id: '3F',  name: '3F Robotics & Suit Test Bay',  y: 27.60,  x0: -24.8, x1: 24.8,  z0: -12.5, z1: 12.5 },
            { f: 4,  id: '4F',  name: '4F Clean Energy R&D Deck',     y: 40.20,  x0: -24.8, x1: 24.8,  z0: -12.5, z1: 12.5 },
            { f: 5,  id: '5F',  name: '5F Propulsion & Flight Lab',   y: 52.80,  x0: -24.8, x1: 24.8,  z0: -12.5, z1: 12.5 },
            { f: 6,  id: '6F',  name: '6F Holography Archive',        y: 65.40,  x0: -24.8, x1: 24.8,  z0: -12.5, z1: 12.5 },
            { f: 7,  id: '7F',  name: '7F Armory Engineering',        y: 78.00,  x0: -24.8, x1: 24.8,  z0: -12.5, z1: 12.5 },
            { f: 8,  id: '8F',  name: '8F Operations Wing',           y: 90.60,  x0: -24.8, x1: 24.8,  z0: -12.5, z1: 12.5 },
            { f: 9,  id: '9F',  name: '9F MetLife Crown Collar',      y: 103.40, x0: -22.6, x1: 2.8,   z0: -10.8, z1: 10.8 },
            { f: 10, id: '10F', name: '10F Sweeping Arch Atrium I',   y: 115.48, x0: -22.6, x1: 4.5,   z0: -10.8, z1: 10.8 },
            { f: 11, id: '11F', name: '11F Sweeping Arch Atrium II',  y: 127.56, x0: -22.6, x1: 8.2,   z0: -10.8, z1: 10.8 },
            { f: 12, id: '12F', name: '12F Sweeping Arch Atrium III', y: 139.64, x0: -22.6, x1: 14.2,  z0: -10.8, z1: 10.8 },
            { f: 13, id: '13F', name: '13F Sweeping Arch Sky Lounge', y: 151.72, x0: -22.6, x1: 23.5,  z0: -10.8, z1: 10.8 },
            { f: 17, id: '17F', name: '17F Helipad Lounge & Deck',    y: 163.80, x0: -22.6, x1: 22.0,  z0: -10.6, z1: 10.6 },
            { f: 18, id: '18F', name: '18F Penthouse Mezzanine',      y: 174.30, x0: -22.6, x1: 24.6,  z0: -10.6, z1: 10.6 }
        ];

        // Corner 1: BIG REAL METALLIC GOLDEN CIRCULAR LIFT (Back-Left Corner: -X, -Z)
        const LIFT_X = -17.0, LIFT_Z = -6.0;
        const LIFT_R_SHAFT = 4.35;
        const LIFT_R_CAB = 4.05;
        const LIFT_R_IN = 3.70;
        const DOOR_HALF_ANG = 0.56;
        const CAB_DOOR_START = Math.PI * 0.5 + DOOR_HALF_ANG;
        const CAB_DOOR_LEN = Math.PI * 2 - DOOR_HALF_ANG * 2;
        const DOOR_PORTAL_H = 5.20;
        const CAB_H = 5.50;
        const SHAFT_TOP_Y = 181.20;
        const liftHole = { minX: -21.55, maxX: -12.45, minZ: -10.50, maxZ: -1.50 };

        // Corner 2: CONTINUOUS BOX-SHAPED DUAL UP/DOWN STAIRWELL ROOM (Front-Left Corner: -X, +Z)
        const ST_X0 = -22.0;   // West box back wall
        const ST_LAND_W = -19.2; // West half-landing edge (x: -22.0 .. -19.2)
        const ST_FLIGHT_X1 = -12.2; // East end of flights
        const ST_X1 = -10.0;   // East box corridor wall (open doorway x=-10.0)
        const ST_Z0 = 1.80;    // North wall of stair box
        const ST_Z_UP = 3.80;  // UP flight lane center
        const ST_Z_DN = 8.20;  // DOWN flight lane center
        const ST_Z1 = 10.20;   // South wall of stair box
        const ST_LANE_W = 3.30;
        const STAIR_TOP_SHED_Y = 181.60; // Tall 7.3m local (=5.25m world!) shed clearance above 18F
        const stairBoxHole = { minX: -22.15, maxX: -9.85, minZ: 1.70, maxZ: 10.30 };

        function addSlabWithCutouts(minX, maxX, yBot, yTop, minZ, maxZ, holes, bucket, withCol = true) {
            const thick = yTop - yBot;
            const cy = (yBot + yTop) * 0.5;
            const pieces = subtractRectsXZ({ minX, maxX, minZ, maxZ }, holes);
            for (const p of pieces) {
                const w = p.maxX - p.minX;
                const d = p.maxZ - p.minZ;
                if (w < 0.05 || d < 0.05) continue;
                bucket.push({ x: (p.minX + p.maxX) * 0.5, y: cy, z: (p.minZ + p.maxZ) * 0.5, w, h: thick, d });
                if (withCol) pushBoxCol(p.minX, p.maxX, yBot - 0.15, yTop, p.minZ, p.maxZ);
            }
        }

        function addPerimeterEnclosureCols(minX, maxX, yBot, yTop, minZ, maxZ, thick = 1.4, holesOnZPlus = null, holesOnXPlus = null) {
            const ht = thick * 0.5;
            pushBoxCol(minX - ht, maxX + ht, yBot, yTop, minZ - ht, minZ + ht, { isWall: true });
            pushBoxCol(minX - ht, minX + ht, yBot, yTop, minZ - ht, maxZ + ht, { isWall: true });

            if (!holesOnZPlus) {
                pushBoxCol(minX - ht, maxX + ht, yBot, yTop, maxZ - ht, maxZ + ht, { isWall: true });
            } else {
                const h = holesOnZPlus;
                if (minX < h.minX) pushBoxCol(minX - ht, h.minX, yBot, yTop, maxZ - ht, maxZ + ht, { isWall: true });
                if (h.maxX < maxX) pushBoxCol(h.maxX, maxX + ht, yBot, yTop, maxZ - ht, maxZ + ht, { isWall: true });
                if (h.topY < yTop) pushBoxCol(h.minX - 0.1, h.maxX + 0.1, h.topY, yTop, maxZ - ht, maxZ + ht, { isWall: true });
            }

            if (!holesOnXPlus) {
                pushBoxCol(maxX - ht, maxX + ht, yBot, yTop, minZ - ht, maxZ + ht, { isWall: true });
            } else {
                const h = holesOnXPlus;
                if (minZ < h.minZ) pushBoxCol(maxX - ht, maxX + ht, yBot, yTop, minZ - ht, h.minZ, { isWall: true });
                if (h.maxZ < maxZ) pushBoxCol(maxX - ht, maxX + ht, yBot, yTop, h.maxZ, maxZ + ht, { isWall: true });
                if (h.topY < yTop) pushBoxCol(maxX - ht, maxX + ht, h.topY, yTop, h.minZ - 0.1, h.maxZ + 0.1, { isWall: true });
            }
        }

        // ===========================================================
        // 0. B1 UNDERGROUND FLOOR (-12.0m .. 0.0m, 62x36m)
        // ===========================================================
        batchDeck.push({ x: 0, y: -11.95, z: 0, w: 62, h: 0.5, d: 36 });
        batchDarkSteel.push({ x: 0, y: -6.0, z: -17.7, w: 62, h: 12.0, d: 0.6 });
        batchDarkSteel.push({ x: 0, y: -6.0, z: 17.7, w: 62, h: 12.0, d: 0.6 });
        batchDarkSteel.push({ x: -30.7, y: -6.0, z: 0, w: 0.6, h: 12.0, d: 36 });
        batchDarkSteel.push({ x: 30.7, y: -6.0, z: 0, w: 0.6, h: 12.0, d: 36 });
        pushBoxCol(-31.4, 31.4, -13.2, -11.7, -18.4, 18.4);
        addPerimeterEnclosureCols(-30.9, 30.9, -12.2, 2.25, -17.9, 17.9, 1.5);
        // Clean ceiling over B1 wing areas outside central 1F footprint so no gap drops from street into B1
        addSlabWithCutouts(-31.0, 31.0, 0.0, 2.05, -18.0, 18.0, [stairBoxHole, { minX: -24.8, maxX: 24.8, minZ: -12.6, maxZ: 12.6 }], batchDeck, true);
        const b1Light = new THREE.PointLight(0xe0f2fe, 1.8, 80);
        b1Light.position.set(4.0, -2.5, 0);
        root.add(b1Light);

        // ===========================================================
        // 1. ALL 15 ABOVE-GROUND FLOORS (1F Lobby -> 18F Penthouse)
        // Each floor has: walkable cutout slab, bright interior lighting, corner box stairwell access, corner gold lift access,
        // perimeter spandrel trim band + thin translucent exterior glass curtain walls (NO solid blocking core!).
        // ===========================================================
        const archFacadePanes = [];
        for (let i = 1; i < TOWER_FLOORS.length; i++) {
            const fl = TOWER_FLOORS[i];
            const nextFl = TOWER_FLOORS[i + 1];
            const yTop = fl.y;
            const yBot = yTop - 0.38;
            const nextY = nextFl ? nextFl.y : 184.50;
            const storyH = nextY - yTop;
            const holes = [liftHole, stairBoxHole];

            // Walkable floor deck with exact cutouts for Corner Lift & Corner Box Stairwell
            addSlabWithCutouts(fl.x0, fl.x1, yBot, yTop, fl.z0, fl.z1, holes, i >= 14 ? batchTitanium : batchDeck, true);

            // Clean interior floor-edge titanium spandrel band on exterior facade (zero Z-fighting with glass panes!)
            const spandrelY = yTop - 0.25;
            const wSpan = fl.x1 - fl.x0;
            const dSpan = fl.z1 - fl.z0;
            const cx = (fl.x0 + fl.x1) * 0.5;
            const cz = (fl.z0 + fl.z1) * 0.5;
            if (i > 1) {
                batchTitanium.push({ x: cx, y: spandrelY, z: fl.z0 - 0.08, w: wSpan + 0.3, h: 0.55, d: 0.22 });
                batchTitanium.push({ x: cx, y: spandrelY, z: fl.z1 + 0.08, w: wSpan + 0.3, h: 0.55, d: 0.22 });
                batchTitanium.push({ x: fl.x0 - 0.08, y: spandrelY, z: cz, w: 0.22, h: 0.55, d: dSpan + 0.3 });
                batchTitanium.push({ x: fl.x1 + 0.08, y: spandrelY, z: cz, w: 0.22, h: 0.55, d: dSpan + 0.3 });
            }

            // Perimeter walls & exterior glass panes per story (1F has front Lobby door opening; 17F has Helipad hangar opening)
            const glassH = Math.max(2.0, storyH - 0.55);
            const glassMidY = yTop + 0.02 + glassH * 0.5;
            if (i === 1) {
                // 1F Grand Lobby crystal glass panes leaving Front Gate open (x=-7.8..+7.8, z=12.8)
                const lobbyPanes = [
                    { w: 50.0, d: 0.28, x: 0, z: -12.75 },
                    { w: 0.28, d: 25.5, x: -24.95, z: 0 },
                    { w: 0.28, d: 25.5, x: 24.95, z: 0 },
                    { w: 17.2, d: 0.28, x: -16.4, z: 12.75 },
                    { w: 17.2, d: 0.28, x: 16.4, z: 12.75 }
                ];
                lobbyPanes.forEach(p => {
                    const pane = new THREE.Mesh(new THREE.BoxGeometry(p.w, storyH, p.d), clearGlassMat);
                    pane.position.set(p.x, yTop + storyH * 0.5, p.z);
                    root.add(freeze(pane));
                });
                addPerimeterEnclosureCols(-25.0, 25.0, yTop - 0.2, nextY + 0.1, -12.8, 12.8, 1.5, { minX: -7.8, maxX: 7.8, topY: 7.2 }, null);
            } else if (i < 14) {
                // 2F..13F Hollow Floors: back/front/left/right curtain glass panes (strictly outside slab, zero internal solid block!)
                const isMetLife = i <= 8;
                const gMat = isMetLife ? metLifeMat : tealGlassMat;
                if (isMetLife) {
                    // Thin translucent tinted window bands on MetLife upper floors so interiors stay visible & crisp outside
                    [fl.z0 - 0.14, fl.z1 + 0.14].forEach(pz => {
                        const pane = new THREE.Mesh(new THREE.BoxGeometry(wSpan + 0.2, glassH, 0.22), gMat);
                        pane.position.set(cx, glassMidY, pz);
                        root.add(freeze(pane));
                    });
                    [fl.x0 - 0.14, fl.x1 + 0.14].forEach(px => {
                        const pane = new THREE.Mesh(new THREE.BoxGeometry(0.22, glassH, dSpan + 0.2), gMat);
                        pane.position.set(px, glassMidY, cz);
                        root.add(freeze(pane));
                    });
                    // Subtle vertical corner ribs on MetLife facade
                    [fl.x0 - 0.15, fl.x1 + 0.15].forEach(rx => {
                        [fl.z0 - 0.15, fl.z1 + 0.15].forEach(rz => {
                            batchTitanium.push({ x: rx, y: yTop + storyH * 0.5, z: rz, w: 0.65, h: storyH, d: 0.65 });
                        });
                    });
                } else {
                    archFacadePanes.push(
                        { w: wSpan + 0.2, h: glassH, d: 0.22, x: cx, y: glassMidY, z: fl.z0 - 0.14 },
                        { w: wSpan + 0.2, h: glassH, d: 0.22, x: cx, y: glassMidY, z: fl.z1 + 0.14 },
                        { w: 0.22, h: glassH, d: dSpan + 0.2, x: fl.x0 - 0.14, y: glassMidY, z: cz },
                        { w: 0.22, h: glassH, d: dSpan + 0.2, x: fl.x1 + 0.14, y: glassMidY, z: cz }
                    );
                }
                addPerimeterEnclosureCols(fl.x0 - 0.2, fl.x1 + 0.2, yTop - 0.2, nextY + 0.1, fl.z0 - 0.2, fl.z1 + 0.2, 1.4);
            }

            // Crisp interior warm ceiling glow strip along corridor center on every floor (keeps rooms bright without dynamic shadows)
            const stripX = Math.max(fl.x0 + 13.0, Math.min(cx + 3.0, fl.x1 - 3.5));
            const stripLen = Math.max(4.0, (fl.x1 - fl.x0) - 14.5);
            batchWarm.push({ x: stripX, y: nextY - 0.52, z: 0, w: stripLen, h: 0.14, d: 1.4 });
        }

        archFacadePanes.forEach(p => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.d), tealGlassMat);
            m.position.set(p.x, p.y, p.z);
            root.add(freeze(m));
        });

        // Subtle exterior MetLife structural pilasters & Crown Collar Band (9F @ y=103.4m)
        for (let rx = -18; rx <= 18; rx += 6.0) {
            [-12.85, 12.85].forEach(rz => {
                batchDarkSteel.push({ x: rx, y: 58.6, z: rz, w: 0.85, h: 89.2, d: 0.45 });
            });
        }
        const roofCollar = new THREE.Mesh(createOctagonalBox(50.8, 26.2, 2.2, 5.5), darkSteelMat);
        roofCollar.position.set(0, 102.3, 0);
        root.add(freeze(roofCollar));
        // Walkable MetLife crown setback collar terrace (x=2.8..25.4, zero floor fall-through outside Arch wall)
        pushBoxCol(2.8, 25.4, 102.3, 104.5, -13.1, 13.1);

        // Representative balanced interior lights (low count for fast shader performance, bright illumination on every level)
        [
            { y: 8.5, x: 4.0, c: 0xfef3c7, i: 2.2, d: 65 },
            { y: 34.0, x: 4.0, c: 0xe0f2fe, i: 2.0, d: 75 },
            { y: 72.0, x: 4.0, c: 0xfef3c7, i: 2.0, d: 75 },
            { y: 122.0, x: -4.0, c: 0xe0f2fe, i: 2.0, d: 68 },
            { y: 169.5, x: 2.0, c: 0xe0f2fe, i: 2.3, d: 65 }
        ].forEach(lt => {
            const pLight = new THREE.PointLight(lt.c, lt.i, lt.d);
            pLight.position.set(lt.x, lt.y, 0);
            root.add(pLight);
        });

        // 1F Lobby Interior Furnishings (clean of Lift & Stair Box Room, proportioned for 0.72 world scale!)
        const recDesk = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 1.55, 24), titaniumMat);
        recDesk.position.set(2.0, 3.18, 2.0);
        const recBaseTrim = new THREE.Mesh(new THREE.CylinderGeometry(3.48, 3.54, 0.24, 24), goldMat);
        recBaseTrim.position.set(2.0, 2.52, 2.0);
        const recGlow = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.12, 8, 28), emblemGlowMat);
        recGlow.rotation.x = Math.PI / 2;
        recGlow.position.set(2.0, 3.88, 2.0);
        const lobbyHolo = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 1), emblemGlowMat);
        lobbyHolo.position.set(2.0, 5.25, 2.0);
        root.add(freeze(recDesk), freeze(recBaseTrim), freeze(recGlow), lobbyHolo);
        pushBoxCol(-1.2, 5.2, 2.2, 4.0, -1.2, 5.2);

        // Sleek Architectural Lounge Seating (Gold plinth frame + dark textured cushions & stone-top table)
        batchGold.push({ x: 16.0, y: 2.58, z: 2.0, w: 4.7, h: 0.36, d: 2.35 });
        batchDarkSteel.push(
            { x: 16.0, y: 3.10, z: 2.0, w: 4.5, h: 0.68, d: 2.15 },
            { x: 16.0, y: 3.58, z: 2.86, w: 4.5, h: 0.76, d: 0.42 },
            { x: 16.0, y: 2.78, z: -0.7, w: 2.8, h: 0.76, d: 1.5 }
        );
        batchGold.push({ x: 16.0, y: 3.18, z: -0.7, w: 2.88, h: 0.08, d: 1.58 });
        pushBoxCol(13.75, 18.25, 2.2, 3.9, 0.9, 3.1);
        pushBoxCol(14.6, 17.4, 2.2, 3.25, -1.45, 0.05);

        // Front Podium Apron Steps (9 smooth ergonomic steps climbing 0.0 -> 2.40 local = 0.192m world rise!)
        for (let s = 0; s < 9; s++) {
            const stepW = 24.8 - s * 0.72;
            const stepRise = 2.40 / 9;
            const sy = (s + 1) * stepRise;
            const z0 = 21.8 - s * 0.78;
            const z1 = z0 + 0.84;
            const step = new THREE.Mesh(new THREE.BoxGeometry(stepW, stepRise, 0.88), stoneMat);
            step.position.set(0, sy - stepRise * 0.5, (z0 + z1) * 0.5);
            root.add(freeze(step));
            pushBoxCol(-stepW * 0.5, stepW * 0.5, sy - 0.55, sy, z0, z1, { isStair: true });
        }
        batchTitanium.push({ x: 0, y: 7.2, z: 16.5, w: 22, h: 0.85, d: 6.5 });
        pushBoxCol(-11.0, 11.0, 6.75, 7.65, 13.25, 19.75);

        // ===========================================================
        // 2. CONTINUOUS BOX-SHAPED DUAL UP/DOWN CORNER STAIRCASE ROOM (All Floors B1 .. 18F)
        // - Location: Front-Left corner (x=-22.0..-10.0, z=+1.8..+10.2)
        // - TWO side-by-side switchback flights per story:
        //   * North Lane (z=3.80): UP stairs from Floor k -> West Half-Landing -> Floor k+1
        //   * South Lane (z=8.20): DOWN stairs from Floor k -> West Half-Landing -> Floor k-1
        // - Enclosed in a Box-Shaped Room with wide East doorway on every floor & tall 7.3m shed above 18F
        // ===========================================================
        const stairBotY = -12.0;
        const stairH = STAIR_TOP_SHED_Y - stairBotY;
        const stairMidY = (stairBotY + STAIR_TOP_SHED_Y) * 0.5;
        // Solid opaque outer box walls on West, North, South + tall Shed Roof
        batchStairWall.push(
            { x: ST_X0 - 0.25, y: stairMidY, z: (ST_Z0 + ST_Z1) * 0.5, w: 0.5, h: stairH, d: ST_Z1 - ST_Z0 + 0.5 },
            { x: (ST_X0 + ST_X1) * 0.5, y: stairMidY, z: ST_Z0 - 0.20, w: ST_X1 - ST_X0 + 0.5, h: stairH, d: 0.40 },
            { x: (ST_X0 + ST_X1) * 0.5, y: stairMidY, z: ST_Z1 + 0.20, w: ST_X1 - ST_X0 + 0.5, h: stairH, d: 0.40 },
            { x: (ST_X0 + ST_X1) * 0.5, y: STAIR_TOP_SHED_Y + 0.25, z: (ST_Z0 + ST_Z1) * 0.5, w: ST_X1 - ST_X0 + 0.6, h: 0.55, d: ST_Z1 - ST_Z0 + 0.6 }
        );
        // Box Stairwell Wall Colliders
        pushBoxCol(ST_X0 - 0.5, ST_X0, stairBotY, STAIR_TOP_SHED_Y + 0.6, ST_Z0 - 0.4, ST_Z1 + 0.4, { isWall: true });
        pushBoxCol(ST_X0 - 0.4, ST_X1 + 0.4, stairBotY, STAIR_TOP_SHED_Y + 0.6, ST_Z0 - 0.4, ST_Z0, { isWall: true });
        pushBoxCol(ST_X0 - 0.4, ST_X1 + 0.4, stairBotY, STAIR_TOP_SHED_Y + 0.6, ST_Z1, ST_Z1 + 0.4, { isWall: true });
        pushBoxCol(ST_X0 - 0.5, ST_X1 + 0.4, STAIR_TOP_SHED_Y, STAIR_TOP_SHED_Y + 0.8, ST_Z0 - 0.4, ST_Z1 + 0.4, { isWall: true });

        // East corridor bulkhead seals ONLY above each floor's 6.6m tall doorway up to the next floor
        const PORTAL_H = 6.60;
        for (let i = 0; i < TOWER_FLOORS.length; i++) {
            const fy = TOWER_FLOORS[i].y;
            const ceilY = i + 1 < TOWER_FLOORS.length ? TOWER_FLOORS[i + 1].y : STAIR_TOP_SHED_Y;
            const doorTop = fy + PORTAL_H;
            if (ceilY > doorTop + 0.15) {
                const bh = ceilY - doorTop;
                batchStairWall.push({ x: ST_X1, y: doorTop + bh * 0.5, z: (ST_Z0 + ST_Z1) * 0.5, w: 0.45, h: bh, d: ST_Z1 - ST_Z0 + 0.2 });
                pushBoxCol(ST_X1 - 0.25, ST_X1 + 0.25, doorTop, ceilY, ST_Z0, ST_Z1, { isWall: true });
            }
            // Gold Doorway Frame & Clear Up/Down Signs
            batchGold.push(
                { x: ST_X1, y: doorTop + 0.18, z: (ST_Z0 + ST_Z1) * 0.5, w: 0.55, h: 0.38, d: ST_Z1 - ST_Z0 + 0.1 },
                { x: ST_X1, y: fy + PORTAL_H * 0.5, z: ST_Z0 + 0.15, w: 0.55, h: PORTAL_H, d: 0.28 },
                { x: ST_X1, y: fy + PORTAL_H * 0.5, z: ST_Z1 - 0.15, w: 0.55, h: PORTAL_H, d: 0.28 }
            );
            // East Entry Landing Plate connecting stair room cleanly to the main floor hallway
            batchDeck.push({ x: (ST_FLIGHT_X1 + ST_X1) * 0.5, y: fy - 0.18, z: (ST_Z0 + ST_Z1) * 0.5, w: ST_X1 - ST_FLIGHT_X1 + 0.25, h: 0.36, d: ST_Z1 - ST_Z0 - 0.1 });
            pushBoxCol(ST_FLIGHT_X1 - 0.15, ST_X1 + 0.25, fy - 0.40, fy, ST_Z0, ST_Z1);

            // Bright overhead lamp + UP/DOWN lane indicator trims inside stairwell landing
            batchWarm.push({ x: (ST_X0 + ST_X1) * 0.5, y: Math.min(ceilY - 0.45, fy + 6.2), z: (ST_Z0 + ST_Z1) * 0.5, w: 9.2, h: 0.16, d: 1.1 });
            if (i < TOWER_FLOORS.length - 1) {
                batchUpSign.push({ x: ST_X1 - 0.45, y: fy + 0.04, z: ST_Z_UP, w: 1.35, h: 0.06, d: 1.6 });
            }
            if (i > 0) {
                batchDownSign.push({ x: ST_X1 - 0.45, y: fy + 0.04, z: ST_Z_DN, w: 1.35, h: 0.06, d: 1.6 });
            }
        }

        function addSwitchbackFlight(xStart, xEnd, yStart, yEnd, zCenter, steps = 24) {
            const dx = (xEnd - xStart) / steps;
            const dy = (yEnd - yStart) / steps;
            const dirX = xEnd >= xStart ? 1 : -1;
            const runLen = Math.abs(xEnd - xStart);
            const totalLen = Math.hypot(runLen, yEnd - yStart);
            const pitch = Math.atan2(yEnd - yStart, runLen) * dirX;
            const midX = (xStart + xEnd) * 0.5;
            const midY = (yStart + yEnd) * 0.5;

            // Sloped structural stringer & underside carriage
            batchDarkSteel.push({ x: midX, y: midY - 0.38, z: zCenter, w: totalLen + 0.25, h: 0.38, d: ST_LANE_W, rz: pitch });
            // Full Chest-Height Gold Handrails (1.56 local = 1.12m world!) + mid-rail + vertical stanchions
            [-ST_LANE_W * 0.46, ST_LANE_W * 0.46].forEach(rz => {
                batchGold.push({ x: midX, y: midY + 1.56, z: zCenter + rz, w: totalLen + 0.2, h: 0.11, d: 0.11, rz: pitch });
                batchDarkSteel.push({ x: midX, y: midY + 0.86, z: zCenter + rz, w: totalLen + 0.2, h: 0.08, d: 0.08, rz: pitch });
                for (let p = 0; p <= 4; p++) {
                    const f = p / 4;
                    const px = xStart + (xEnd - xStart) * f;
                    const py = yStart + (yEnd - yStart) * f;
                    batchDarkSteel.push({ x: px, y: py + 0.78, z: zCenter + rz, w: 0.09, h: 1.56, d: 0.09 });
                }
            });

            for (let s = 0; s < steps; s++) {
                const sx = xStart + (s + 0.5) * dx;
                const sy = yStart + (s + 1) * dy;
                const stepBotY = yStart + s * dy;
                const riserX = xStart + s * dx;

                batchTread.push({ x: sx, y: sy - 0.11, z: zCenter, w: Math.abs(dx) + 0.10, h: 0.22, d: ST_LANE_W });
                batchDarkSteel.push({ x: riserX, y: stepBotY + dy * 0.5, z: zCenter, w: 0.10, h: Math.abs(dy) + 0.06, d: ST_LANE_W });
                batchGold.push({ x: riserX + dirX * 0.05, y: sy + 0.015, z: zCenter, w: 0.10, h: 0.05, d: ST_LANE_W - 0.16 });

                const xMin = Math.min(xStart + s * dx, xStart + (s + 1) * dx) - 0.08;
                const xMax = Math.max(xStart + s * dx, xStart + (s + 1) * dx) + 0.08;
                pushBoxCol(xMin, xMax, Math.min(stepBotY - 0.45, sy - 0.55), sy, zCenter - ST_LANE_W * 0.48, zCenter + ST_LANE_W * 0.48, { isStair: true });
            }
        }

        // Connect every floor i -> i+1 continuously with UP (North z=3.8) + Return (South z=8.2) dual flights
        for (let i = 0; i < TOWER_FLOORS.length - 1; i++) {
            const y0 = TOWER_FLOORS[i].y;
            const y1 = TOWER_FLOORS[i + 1].y;
            const yMid = (y0 + y1) * 0.5;
            const stepsHalf = Math.max(24, Math.round(Math.abs(yMid - y0) / 0.25));

            // Flight A (UP Westward along z=3.80): y0 -> yMid
            addSwitchbackFlight(ST_FLIGHT_X1, ST_LAND_W, y0, yMid, ST_Z_UP, stepsHalf);

            // West Turnaround Half-Landing (x=-22.0..-19.2, z=2.0..10.0, top=yMid)
            batchDeck.push({ x: (ST_X0 + ST_LAND_W) * 0.5, y: yMid - 0.18, z: (ST_Z0 + ST_Z1) * 0.5, w: ST_LAND_W - ST_X0 + 0.15, h: 0.36, d: ST_Z1 - ST_Z0 - 0.1 });
            pushBoxCol(ST_X0, ST_LAND_W + 0.15, yMid - 0.42, yMid, ST_Z0, ST_Z1);

            // Flight B (UP Eastward along z=8.20): yMid -> y1 (simultaneously serves as DOWN flight from Floor i+1!)
            addSwitchbackFlight(ST_LAND_W, ST_FLIGHT_X1, yMid, y1, ST_Z_DN, stepsHalf);

            // Center safety divider wall + landing end rail between North (UP) and South (DOWN) flights
            const midZ = (ST_Z_UP + ST_Z_DN) * 0.5;
            batchGold.push({ x: (ST_LAND_W + ST_FLIGHT_X1) * 0.5, y: yMid, z: midZ, w: ST_FLIGHT_X1 - ST_LAND_W - 0.2, h: y1 - y0 - 0.8, d: 0.22 });
            pushBoxCol(ST_LAND_W + 0.2, ST_FLIGHT_X1 - 0.2, y0 + 0.3, y1 - 0.3, midZ - 0.18, midZ + 0.18, { isWall: true });
        }

        // Stairwell PointLights so box room is always crisp & bright inside
        for (let py = 5.0; py <= 178.0; py += 35.0) {
            const stLight = new THREE.PointLight(0xfef3c7, 1.5, 48);
            stLight.position.set(-15.8, py, 6.0);
            root.add(stLight);
        }

        // ===========================================================
        // 3. BIG REAL METALLIC GOLDEN CIRCULAR CORNER LIFT (Back-Left Corner: x=-17.0, z=-6.0)
        // - Operable strictly via [L] / floor selector while physically inside the lift
        // ===========================================================
        const LIFT_STOPS = TOWER_FLOORS;
        const liftShaftWallMat = new THREE.MeshStandardMaterial({
            color: 0x382c1e, roughness: 0.28, metalness: 0.88, side: THREE.DoubleSide
        });
        const liftGoldWallMat = new THREE.MeshStandardMaterial({
            color: 0xf4c44e, map: goldPbr.map, roughnessMap: goldPbr.roughnessMap, bumpMap: goldPbr.bumpMap, bumpScale: 0.02,
            roughness: 0.18, metalness: 0.94, emissive: new THREE.Color(0x3a2605), emissiveIntensity: 0.28, side: THREE.DoubleSide
        });
        const liftGoldFloorMat = new THREE.MeshStandardMaterial({
            color: 0x2a2117, roughness: 0.26, metalness: 0.86
        });

        const collarOuterShape = new THREE.Shape();
        const hs = 4.65;
        collarOuterShape.moveTo(-hs, -hs);
        collarOuterShape.lineTo(hs, -hs);
        collarOuterShape.lineTo(hs, hs);
        collarOuterShape.lineTo(-hs, hs);
        collarOuterShape.closePath();
        const collarHolePath = new THREE.Path();
        collarHolePath.absarc(0, 0, LIFT_R_SHAFT - 0.04, 0, Math.PI * 2, true);
        collarOuterShape.holes.push(collarHolePath);
        const collarGeo = new THREE.ExtrudeGeometry(collarOuterShape, { depth: 0.24, bevelEnabled: false, curveSegments: 32 });
        collarGeo.rotateX(-Math.PI / 2);

        const shaftGroup = new THREE.Group();
        let curShaftY = -12.0;
        LIFT_STOPS.forEach(stop => {
            if (stop.y > curShaftY + 0.05) {
                const segH = stop.y - curShaftY;
                const sleeve = new THREE.Mesh(
                    new THREE.CylinderGeometry(LIFT_R_SHAFT, LIFT_R_SHAFT, segH, 32, 1, true),
                    liftShaftWallMat
                );
                sleeve.position.set(LIFT_X, curShaftY + segH * 0.5, LIFT_Z);
                shaftGroup.add(sleeve);
            }
            const floorCollar = new THREE.Mesh(collarGeo, darkSteelMat);
            floorCollar.position.set(LIFT_X, stop.y - 0.23, LIFT_Z);
            shaftGroup.add(floorCollar);

            const portalWrap = new THREE.Mesh(
                new THREE.CylinderGeometry(LIFT_R_SHAFT, LIFT_R_SHAFT, DOOR_PORTAL_H, 32, 1, true, CAB_DOOR_START, CAB_DOOR_LEN),
                liftShaftWallMat
            );
            portalWrap.position.set(LIFT_X, stop.y + DOOR_PORTAL_H * 0.5, LIFT_Z);

            // Real metallic gold threshold & grand portal pillars facing +X
            const doorThreshold = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 5.2), goldMat);
            doorThreshold.position.set(LIFT_X + LIFT_R_SHAFT - 0.15, stop.y - 0.05, LIFT_Z);
            [-2.45, 2.45].forEach(pz => {
                const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.55, DOOR_PORTAL_H, 0.42), goldMat);
                jamb.position.set(LIFT_X + LIFT_R_SHAFT - 0.05, stop.y + DOOR_PORTAL_H * 0.5, LIFT_Z + pz);
                shaftGroup.add(jamb);
            });
            const headerBar = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.52, 5.4), goldMat);
            headerBar.position.set(LIFT_X + LIFT_R_SHAFT - 0.05, stop.y + DOOR_PORTAL_H + 0.14, LIFT_Z);
            shaftGroup.add(portalWrap, doorThreshold, headerBar);
            curShaftY = stop.y + DOOR_PORTAL_H;
        });
        if (curShaftY < SHAFT_TOP_Y) {
            const topH = SHAFT_TOP_Y - curShaftY;
            const topSleeve = new THREE.Mesh(new THREE.CylinderGeometry(LIFT_R_SHAFT, LIFT_R_SHAFT, topH, 32, 1, true), liftShaftWallMat);
            topSleeve.position.set(LIFT_X, curShaftY + topH * 0.5, LIFT_Z);
            shaftGroup.add(topSleeve);
        }
        const topPulleyCap = new THREE.Mesh(new THREE.CylinderGeometry(LIFT_R_SHAFT + 0.15, LIFT_R_SHAFT + 0.15, 1.0, 32), goldMat);
        topPulleyCap.position.set(LIFT_X, SHAFT_TOP_Y + 0.5, LIFT_Z);
        shaftGroup.add(topPulleyCap);
        root.add(freeze(shaftGroup));

        // 20-segment Circular Shaft Colliders (wide unobstructed +X doorway opening across every stop)
        const RAD_SEGS = 20;
        for (let i = 0; i < RAD_SEGS; i++) {
            const ang = (i / RAD_SEGS) * Math.PI * 2;
            const ax = Math.cos(ang), az = Math.sin(ang);
            const midR = LIFT_R_IN + 0.52;
            const cx = LIFT_X + ax * midR;
            const cz = LIFT_Z + az * midR;
            const halfSeg = 0.68;
            const isEastPortalCenter = i === 0;
            const inDoorPortalArc = ang < 0.68 || ang > Math.PI * 2 - 0.68;
            if (!inDoorPortalArc) {
                pushBoxCol(cx - halfSeg, cx + halfSeg, -12.0, SHAFT_TOP_Y + 1.0, cz - halfSeg, cz + halfSeg, { isWall: true, isLiftWall: true });
            } else if (isEastPortalCenter) {
                let yCursor = -12.0;
                LIFT_STOPS.forEach(s => {
                    if (s.y > yCursor + 0.05) {
                        pushBoxCol(cx - 0.60, cx + 0.60, yCursor, s.y, cz - 2.35, cz + 2.35, { isWall: true, isLiftWall: true });
                    }
                    yCursor = s.y + DOOR_PORTAL_H;
                });
                if (yCursor < SHAFT_TOP_Y + 1.0) {
                    pushBoxCol(cx - 0.60, cx + 0.60, yCursor, SHAFT_TOP_Y + 1.0, cz - 2.35, cz + 2.35, { isWall: true, isLiftWall: true });
                }
            }
        }
        pushBoxCol(LIFT_X - LIFT_R_SHAFT, LIFT_X + LIFT_R_SHAFT, SHAFT_TOP_Y, SHAFT_TOP_Y + 1.2, LIFT_Z - LIFT_R_SHAFT, LIFT_Z + LIFT_R_SHAFT, { isWall: true });
        pushBoxCol(LIFT_X - LIFT_R_SHAFT, LIFT_X + LIFT_R_SHAFT, -12.8, -11.7, LIFT_Z - LIFT_R_SHAFT, LIFT_Z + LIFT_R_SHAFT);

        // Big Circular Real Metallic Golden Lift Cab (ZERO transparency!)
        const liftCar = new THREE.Group();
        liftCar.position.set(LIFT_X, 2.40, LIFT_Z);

        const liftFloorDisc = new THREE.Mesh(new THREE.CylinderGeometry(LIFT_R_CAB, LIFT_R_CAB, 0.36, 36), liftGoldFloorMat);
        liftFloorDisc.position.y = -0.18;
        const liftFloorGoldInlay = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.9, 36), goldMat);
        liftFloorGoldInlay.rotation.x = -Math.PI / 2;
        liftFloorGoldInlay.position.y = 0.008;

        const floorRimGeo = new THREE.TorusGeometry(LIFT_R_IN + 0.15, 0.07, 8, 36, CAB_DOOR_LEN);
        floorRimGeo.rotateX(Math.PI / 2);
        const liftFloorRim = new THREE.Mesh(floorRimGeo, goldMat);
        liftFloorRim.rotation.y = -DOOR_HALF_ANG;
        liftFloorRim.position.y = 0.02;

        const liftRoofDisc = new THREE.Mesh(new THREE.CylinderGeometry(LIFT_R_CAB, LIFT_R_CAB, 0.42, 36), liftGoldWallMat);
        liftRoofDisc.position.y = CAB_H;
        const liftLedRing = new THREE.Mesh(new THREE.TorusGeometry(LIFT_R_IN - 0.7, 0.12, 8, 36), warmAtriumMat);
        liftLedRing.rotation.x = Math.PI / 2;
        liftLedRing.position.y = CAB_H - 0.24;

        // Opaque Real Metallic Golden Inner Curved Walls + Structural Gold Ribs + Open-Arc Handrail
        const liftOuterCylinder = new THREE.Mesh(
            new THREE.CylinderGeometry(LIFT_R_CAB, LIFT_R_CAB, CAB_H - 0.2, 36, 1, true, CAB_DOOR_START, CAB_DOOR_LEN),
            liftGoldWallMat
        );
        liftOuterCylinder.position.y = (CAB_H - 0.2) * 0.5;
        const liftInnerRibMid = new THREE.Mesh(
            new THREE.CylinderGeometry(LIFT_R_CAB - 0.16, LIFT_R_CAB - 0.16, 0.26, 36, 1, true, CAB_DOOR_START, CAB_DOOR_LEN),
            goldMat
        );
        liftInnerRibMid.position.y = 2.6;
        const handrailGeo = new THREE.TorusGeometry(LIFT_R_IN + 0.08, 0.07, 8, 32, CAB_DOOR_LEN - 0.14);
        handrailGeo.rotateX(Math.PI / 2);
        const liftHandrail = new THREE.Mesh(handrailGeo, chromeMat);
        liftHandrail.rotation.y = -(DOOR_HALF_ANG + 0.07);
        liftHandrail.position.y = 1.15;

        // Opaque Metallic Golden Sliding Curved Double Doors on the +X face
        const liftDoorL = new THREE.Mesh(
            new THREE.CylinderGeometry(LIFT_R_CAB - 0.06, LIFT_R_CAB - 0.06, DOOR_PORTAL_H - 0.15, 14, 1, true, Math.PI * 0.5 - DOOR_HALF_ANG, DOOR_HALF_ANG),
            liftGoldWallMat
        );
        liftDoorL.position.y = (DOOR_PORTAL_H - 0.15) * 0.5;
        const liftDoorR = new THREE.Mesh(
            new THREE.CylinderGeometry(LIFT_R_CAB - 0.06, LIFT_R_CAB - 0.06, DOOR_PORTAL_H - 0.15, 14, 1, true, Math.PI * 0.5, DOOR_HALF_ANG),
            liftGoldWallMat
        );
        liftDoorR.position.y = (DOOR_PORTAL_H - 0.15) * 0.5;

        // Golden Lift Control Console + Warm Gold Interior Illumination
        const liftConsole = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.55, 0.72), darkSteelMat);
        liftConsole.position.set(2.55, 1.35, -2.15);
        liftConsole.rotation.y = 0.65;
        const liftConsoleGlow = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.42, 0.46), emblemGlowMat);
        liftConsoleGlow.position.set(2.50, 1.65, -2.10);
        liftConsoleGlow.rotation.y = 0.65;

        const liftLightTop = new THREE.PointLight(0xfef3c7, 2.8, 22);
        liftLightTop.position.set(0, CAB_H - 0.65, 0);
        const liftLightDoor = new THREE.PointLight(0xfde68a, 1.8, 16);
        liftLightDoor.position.set(2.2, 2.4, 0);
        liftCar.add(
            liftFloorDisc, liftFloorGoldInlay, liftFloorRim, liftRoofDisc, liftLedRing,
            liftOuterCylinder, liftInnerRibMid, liftHandrail,
            liftDoorL, liftDoorR, liftConsole, liftConsoleGlow, liftLightTop, liftLightDoor
        );
        root.add(liftCar);

        const liftFloorCol = pushBoxCol(LIFT_X - LIFT_R_CAB, LIFT_X + LIFT_R_CAB, 1.9, 2.42, LIFT_Z - LIFT_R_CAB, LIFT_Z + LIFT_R_CAB, { isLift: true });
        const liftRoofCol = pushBoxCol(LIFT_X - LIFT_R_CAB, LIFT_X + LIFT_R_CAB, 7.6, 8.2, LIFT_Z - LIFT_R_CAB, LIFT_Z + LIFT_R_CAB, { isLift: true });
        const liftEastDoorCol = pushBoxCol(LIFT_X + LIFT_R_IN + 0.15, LIFT_X + LIFT_R_SHAFT + 0.15, 2.4, 7.6, LIFT_Z - 2.35, LIFT_Z + 2.35, { isLift: true, disabled: true });

        // ===========================================================
        // 4. 5-METER PERIMETER BOUNDARY & GRAND FRONT LOBBY GATE
        // ===========================================================
        const bGlowMat = new THREE.MeshStandardMaterial({
            color: 0x38bdf8, emissive: new THREE.Color(0x00e5ff), emissiveIntensity: options.night ? 2.2 : 1.0
        });
        addSlabWithCutouts(-36.2, 36.2, -0.1, 0.22, -23.2, 23.2, [stairBoxHole, { minX: -31.0, maxX: 31.0, minZ: -18.0, maxZ: 18.0 }], batchDeck, true);

        const bSegments = [
            { w: 72.4, d: 0.45, x: 0,     z: -23.0 },
            { w: 0.45, d: 46.4, x: -36.0, z: 0     },
            { w: 0.45, d: 46.4, x: 36.0,  z: 0     },
            { w: 24.0, d: 0.45, x: -24.0, z: 23.0  },
            { w: 24.0, d: 0.45, x: 24.0,  z: 23.0  }
        ];
        bSegments.forEach(seg => {
            batchDarkSteel.push({ x: seg.x, y: 0.9, z: seg.z, w: seg.w, h: 1.8, d: seg.d + 0.4 });
            batchGlow.push({ x: seg.x, y: 1.88, z: seg.z, w: seg.w, h: 0.25, d: seg.d + 0.5 });
            pushBoxCol(seg.x - seg.w * 0.5, seg.x + seg.w * 0.5, 0.0, 2.05, seg.z - (seg.d + 0.4) * 0.5, seg.z + (seg.d + 0.4) * 0.5);
        });
        [[-36, -23], [36, -23], [-36, 23], [36, 23], [-36, 0], [36, 0], [0, -23]].forEach(([bx, bz]) => {
            batchGold.push({ x: bx, y: 1.4, z: bz, w: 1.4, h: 2.8, d: 1.4 });
            pushBoxCol(bx - 0.7, bx + 0.7, 0.0, 2.8, bz - 0.7, bz + 0.7);
        });

        [-12.2, 12.2].forEach(gx => {
            batchTitanium.push({ x: gx, y: 5.6, z: 23.0, w: 2.2, h: 11.2, d: 2.4 });
            batchGold.push({ x: gx, y: 11.4, z: 23.0, w: 2.5, h: 0.85, d: 2.7 });
            pushBoxCol(gx - 1.15, gx + 1.15, 0.0, 11.8, 21.8, 24.2);
        });
        batchDarkSteel.push({ x: 0, y: 10.6, z: 23.0, w: 26.6, h: 1.4, d: 2.4 });
        batchGlow.push({ x: 0, y: 10.0, z: 23.0, w: 24.4, h: 0.38, d: 2.55 });
        pushBoxCol(-13.3, 13.3, 9.9, 11.3, 21.8, 24.2);

        const boundaryGateL = new THREE.Group();
        boundaryGateL.position.set(-5.8, 4.9, 23.0);
        boundaryGateL.add(
            new THREE.Mesh(new THREE.BoxGeometry(11.4, 9.2, 0.75), darkSteelMat),
            (() => { const t = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.50, 0.95), goldMat); t.position.y = 2.8; return t; })(),
            (() => { const g = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.34, 1.0), bGlowMat); g.position.y = 0.0; return g; })()
        );
        root.add(boundaryGateL);

        const boundaryGateR = new THREE.Group();
        boundaryGateR.position.set(5.8, 4.9, 23.0);
        boundaryGateR.add(
            new THREE.Mesh(new THREE.BoxGeometry(11.4, 9.2, 0.75), darkSteelMat),
            (() => { const t = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.50, 0.95), goldMat); t.position.y = 2.8; return t; })(),
            (() => { const g = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.34, 1.0), bGlowMat); g.position.y = 0.0; return g; })()
        );
        root.add(boundaryGateR);
        const boundaryGateCol = pushBoxCol(-11.4, 11.4, 0.0, 10.2, 22.1, 23.9, { isGate: true });

        // Front Lobby Sliding Glass/Steel Portal
        [-7.8, 7.8].forEach(px => {
            batchTitanium.push({ x: px, y: 4.8, z: 13.2, w: 1.1, h: 5.2, d: 1.2 });
            pushBoxCol(px - 0.75, px + 0.75, 2.0, 7.6, 12.4, 14.0, { isWall: true });
        });
        batchDarkSteel.push({ x: 0, y: 7.35, z: 13.2, w: 16.8, h: 0.70, d: 1.3 });
        batchGlow.push({ x: 0, y: 7.05, z: 13.2, w: 15.2, h: 0.22, d: 1.4 });
        pushBoxCol(-8.5, 8.5, 6.9, 7.8, 12.5, 13.9, { isWall: true });

        const frontGateL = new THREE.Group();
        frontGateL.position.set(-3.7, 4.7, 13.2);
        frontGateL.add(
            new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.6, 0.55), darkSteelMat),
            (() => { const t = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.32, 0.7), goldMat); t.position.y = 1.4; return t; })(),
            new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.22, 0.72), bGlowMat)
        );
        root.add(frontGateL);

        const frontGateR = new THREE.Group();
        frontGateR.position.set(3.7, 4.7, 13.2);
        frontGateR.add(
            new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.6, 0.55), darkSteelMat),
            (() => { const t = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.32, 0.7), goldMat); t.position.y = 1.4; return t; })(),
            new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.22, 0.72), bGlowMat)
        );
        root.add(frontGateR);
        const frontGateCol = pushBoxCol(-7.6, 7.6, 2.0, 7.1, 12.5, 13.9, { isGate: true });

        // ===========================================================
        // 5. ICONIC SWEEPING ARCH SILHOUETTE + DIAGONAL BUTTRESS STRUT (103.4 .. 162.8m)
        // Strut sweeps cleanly OUTSIDE the Arch interior (x=18..34 -> ZERO room clipping!)
        // ===========================================================
        const archPts = [];
        const evalArchRight = (t) => {
            const omt = 1 - t;
            return {
                x: omt * omt * omt * 2.8 + 3 * omt * omt * t * 6.5 + 3 * omt * t * t * 18.0 + t * t * t * 38.0,
                y: omt * omt * omt * 103.4 + 3 * omt * omt * t * 124.0 + 3 * omt * t * t * 148.0 + t * t * t * 161.6
            };
        };
        for (let i = 0; i <= 24; i++) {
            const pt = evalArchRight(i / 24);
            archPts.push(new THREE.Vector3(pt.x, pt.y, 0));
        }
        const archCurve = new THREE.CatmullRomCurve3(archPts);
        [-11.0, 11.0].forEach(zPos => {
            const trimGeo = new THREE.TubeGeometry(archCurve, 24, 0.65, 8, false);
            trimGeo.translate(0, 0, zPos);
            root.add(freeze(new THREE.Mesh(trimGeo, titaniumMat)));
        });

        // Clean Hollow Diagonal Buttress Strut supporting the cantilevered Helipad
        const strutShape = new THREE.Shape();
        strutShape.moveTo(18.0, 103.4);
        strutShape.lineTo(24.5, 103.4);
        strutShape.bezierCurveTo(27.5, 122.0, 31.0, 142.0, 35.5, 161.8);
        strutShape.lineTo(29.8, 161.8);
        strutShape.bezierCurveTo(25.2, 142.0, 21.8, 122.0, 18.0, 103.4);
        strutShape.closePath();
        const strutGeo = new THREE.ExtrudeGeometry(strutShape, { depth: 17.0, bevelEnabled: false, curveSegments: 16 });
        strutGeo.translate(0, 0, -8.5);
        root.add(freeze(new THREE.Mesh(strutGeo, tealGlassMat)));
        for (let i = 0; i < 8; i++) {
            const u0 = i / 8, u1 = (i + 1) / 8;
            const xMin = THREE.MathUtils.lerp(18.0, 29.8, u0);
            const xMax = THREE.MathUtils.lerp(24.5, 35.5, u1);
            const yMin = THREE.MathUtils.lerp(103.4, 154.0, u0);
            const yMax = THREE.MathUtils.lerp(110.0, 161.8, u1);
            pushBoxCol(Math.min(xMin, xMax), Math.max(xMin, xMax), yMin, yMax, -8.6, 8.6);
        }

        // ===========================================================
        // 6. CANTILEVERED HELIPAD (163.8m) & HOLLOW PENTHOUSE + J.A.R.V.I.S. (163.8 .. 184.5m)
        // Note: ZERO floor plates above 18F, ZERO protruding louver/armor/pod plates!
        // ===========================================================
        const padBase = new THREE.Mesh(new THREE.CylinderGeometry(17.2, 14.5, 1.6, 32), bronzeTrimMat);
        padBase.position.set(34.5, 162.8, 0);
        const padGoldRing = new THREE.Mesh(new THREE.TorusGeometry(17.1, 0.32, 8, 40), goldMat);
        padGoldRing.rotation.x = Math.PI / 2;
        padGoldRing.position.set(34.5, 163.65, 0);
        const padSurface = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 16.5, 0.25, 32), padMat);
        padSurface.position.set(34.5, 163.65, 0);
        const railGeo = new THREE.TorusGeometry(16.8, 0.18, 6, 40, Math.PI * 1.42);
        railGeo.rotateX(Math.PI / 2);
        railGeo.rotateY(Math.PI * 0.71);
        const padRail = new THREE.Mesh(railGeo, titaniumMat);
        padRail.position.set(34.5, 164.6, 0);
        root.add(freeze(padBase), freeze(padGoldRing), freeze(padSurface), freeze(padRail));

        // Walkable apron abutting 17F Lounge cleanly at x=22.05 (zero overlap!) + Circular Helipad Collider
        addSlabWithCutouts(22.05, 49.0, 163.42, 163.80, -15.5, 15.5, [], batchDeck, true);
        pushBoxCol(50.4, 51.4, 163.8, 165.0, -9.0, 9.0);
        pushBoxCol(28.0, 45.0, 163.8, 165.0, -16.6, -15.4);
        pushBoxCol(28.0, 45.0, 163.8, 165.0, 15.4, 16.6);

        const padStrobes = [];
        const strobeMat = new THREE.MeshStandardMaterial({
            color: 0x38bdf8, emissive: new THREE.Color(0x00f0ff), emissiveIntensity: 2.6
        });
        for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            const lx = 34.5 + Math.cos(a) * 16.1;
            const lz = Math.sin(a) * 16.1;
            if (lx < 25.0 && Math.abs(lz) < 11.2) continue;
            const stMat = strobeMat.clone();
            if (i % 2 === 1) {
                stMat.color.setHex(0xfef08a);
                stMat.emissive.setHex(0xfbbf24);
            }
            const st = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), stMat);
            st.position.set(lx, 164.5, lz);
            root.add(freeze(st));
            padStrobes.push(st);
        }

        // Hollow Angled Penthouse Curtain Walls (163.6 .. 184.5m) with Open Helipad Hangar Doorway (+X)
        const pentShape = new THREE.Shape();
        pentShape.moveTo(-22.6, 163.6);
        pentShape.lineTo(22.0, 163.6);
        pentShape.lineTo(27.5, 184.5);
        pentShape.lineTo(-22.6, 184.5);
        pentShape.closePath();
        [-10.65, 10.65].forEach(zPos => {
            const pWallGeo = new THREE.ExtrudeGeometry(pentShape, { depth: 0.35, bevelEnabled: false });
            pWallGeo.translate(0, 0, zPos - 0.175);
            root.add(freeze(new THREE.Mesh(pWallGeo, tealGlassMat)));
        });
        const pentLeftWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 20.9, 21.4), tealGlassMat);
        pentLeftWall.position.set(-22.65, 174.05, 0);
        root.add(freeze(pentLeftWall));

        // Sloped +X Penthouse Transom & Wing Glass leaving wide Hangar Doorway open (z=-7.8..+7.8, y=163.8..176.5)
        const pentTransomShape = new THREE.Shape();
        pentTransomShape.moveTo(25.3, 176.5);
        pentTransomShape.lineTo(27.5, 184.5);
        pentTransomShape.lineTo(25.1, 184.5);
        pentTransomShape.lineTo(23.1, 176.5);
        pentTransomShape.closePath();
        const pentRightTop = new THREE.ExtrudeGeometry(pentTransomShape, { depth: 15.6, bevelEnabled: false });
        pentRightTop.translate(0, 0, -7.8);
        root.add(freeze(new THREE.Mesh(pentRightTop, tealGlassMat)));

        const pentSidePierShape = new THREE.Shape();
        pentSidePierShape.moveTo(21.4, 163.6);
        pentSidePierShape.lineTo(22.3, 163.6);
        pentSidePierShape.lineTo(27.8, 184.5);
        pentSidePierShape.lineTo(26.8, 184.5);
        pentSidePierShape.closePath();
        [-9.3, 9.3].forEach(zWing => {
            const wingGeo = new THREE.ExtrudeGeometry(pentSidePierShape, { depth: 3.1, bevelEnabled: false });
            wingGeo.translate(0, 0, zWing - 1.55);
            root.add(freeze(new THREE.Mesh(wingGeo, tealGlassMat)));
        });

        // Clean Penthouse Roof Ceiling Slab (184.3..184.7m) closing top habitable room cleanly
        addSlabWithCutouts(-22.6, 27.2, 184.2, 184.7, -10.6, 10.6, [], batchDarkSteel, true);
        pushBoxCol(-23.4, -22.0, 163.4, 185.0, -11.4, 11.4, { isWall: true });
        pushBoxCol(-23.2, 28.0, 163.4, 185.0, -11.6, -10.0, { isWall: true });
        pushBoxCol(-23.2, 28.0, 163.4, 185.0, 10.0, 11.6, { isWall: true });
        for (let i = 0; i < 6; i++) {
            const u0 = i / 6, u1 = (i + 1) / 6;
            const xLo = THREE.MathUtils.lerp(21.4, 26.8, u0);
            const xHi = THREE.MathUtils.lerp(22.4, 27.9, u1);
            const yLo = THREE.MathUtils.lerp(163.6, 184.5, u0) - 0.1;
            const yHi = THREE.MathUtils.lerp(163.6, 184.5, u1) + 0.1;
            pushBoxCol(Math.min(xLo, xHi) - 0.4, Math.max(xLo, xHi) + 0.4, yLo, yHi, -11.2, -7.75, { isWall: true });
            pushBoxCol(Math.min(xLo, xHi) - 0.4, Math.max(xLo, xHi) + 0.4, yLo, yHi, 7.75, 11.2, { isWall: true });
            if (yHi > 176.5) {
                pushBoxCol(Math.min(xLo, xHi) - 0.4, Math.max(xLo, xHi) + 0.4, Math.max(176.4, yLo), yHi, -7.9, 7.9, { isWall: true });
            }
        }

        // J.A.R.V.I.S. Holographic Sphere (18F) & Bar (17F) — completely clear of Corner Lift & Stair Box Room!
        const jarvisPedestal = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.2, 1.0, 20), darkSteelMat);
        jarvisPedestal.position.set(4.5, 174.8, 0);
        const jarvisSphere = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 1), emblemGlowMat);
        jarvisSphere.position.set(4.5, 178.2, 0);
        root.add(freeze(jarvisPedestal), jarvisSphere);
        pushBoxCol(1.5, 7.5, 174.2, 180.4, -3.0, 3.0);

        // ===========================================================
        // ADDED: ICONIC TOWER INTERIOR OBJECTS (Hall of Armor, Arc Core, Workshop Desk, Server Racks)
        // ===========================================================
        // 1. Hall of Armor Suit Pods (Level 4F: y = 29.5)
        const floor4Y = 29.5;
        for (let i = 0; i < 4; i++) {
            const angle = (i / 4) * Math.PI * 0.7 - Math.PI * 0.35;
            const podX = 12.0 + Math.cos(angle) * 6.0;
            const podZ = Math.sin(angle) * 8.0;
            const podBase = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 0.35, 24), darkSteelMat);
            podBase.position.set(podX, floor4Y + 0.18, podZ);
            const podRing = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.35, 24), emblemGlowMat);
            podRing.rotation.x = -Math.PI / 2;
            podRing.position.set(podX, floor4Y + 0.36, podZ);
            const podBack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.8, 1.8), titaniumMat);
            podBack.position.set(podX - 0.8, floor4Y + 1.6, podZ);
            root.add(freeze(podBase), freeze(podRing), freeze(podBack));
            pushBoxCol(podX - 1.5, podX + 1.5, floor4Y, floor4Y + 3.0, podZ - 1.5, podZ + 1.5);
        }

        // 2. Central Arc Reactor Fusion Power Core (Atrium Column spanning B1 to 13F)
        const coreCylinder = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 140.0, 24, 1, true), emblemGlowMat);
        coreCylinder.position.set(0, 60.0, 0);
        const coreRingGeo = new THREE.TorusGeometry(2.1, 0.12, 8, 32);
        for (let ry = 0.0; ry <= 120.0; ry += 15.0) {
            const ring = new THREE.Mesh(coreRingGeo, goldMat);
            ring.rotation.x = Math.PI / 2;
            ring.position.set(0, ry, 0);
            root.add(freeze(ring));
        }
        root.add(coreCylinder);

        // 3. Tony's Holographic Workshop Workbench & Floating Screens (18F Penthouse)
        const deskTop = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 2.1), darkSteelMat);
        deskTop.position.set(-6.5, 174.5, 4.0);
        const deskLeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.5, 0.3), goldMat);
        deskLeg1.position.set(-8.3, 173.75, 4.8);
        const deskLeg2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.5, 0.3), goldMat);
        deskLeg2.position.set(-4.7, 173.75, 4.8);
        const holoScreen = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.8, 0.08), emblemGlowMat);
        holoScreen.position.set(-6.5, 176.6, 3.8);
        root.add(freeze(deskTop), freeze(deskLeg1), freeze(deskLeg2), holoScreen);
        pushBoxCol(-8.5, -4.5, 173.0, 177.5, 2.5, 5.5);

        // 4. J.A.R.V.I.S. Mainframe Data Server Racks (B1 Level: y = -10.0)
        for (let sx = -14.0; sx <= -8.0; sx += 2.0) {
            const rack = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.5, 0.9), darkSteelMat);
            rack.position.set(sx, -8.25, -14.0);
            const lightStrip = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.0, 0.1), emblemGlowMat);
            lightStrip.position.set(sx, -8.25, -13.5);
            root.add(freeze(rack), lightStrip);
            pushBoxCol(sx - 0.8, sx + 0.8, -12.0, -6.5, -15.0, -13.0);
        }

        batchGold.push({ x: 3.5, y: 164.54, z: -5.2, w: 7.5, h: 1.48, d: 2.2 });
        pushBoxCol(-0.25, 7.25, 163.8, 165.35, -6.3, -4.1);

        // Helipad Hangar Gate
        const helipadGateMount = new THREE.Group();
        helipadGateMount.position.set(24.0, 170.2, 0);
        helipadGateMount.rotation.z = -0.257;
        [-8.2, 8.2].forEach(pz => {
            const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.5, 12.6, 1.3), titaniumMat);
            pylon.position.set(0.55, 0, pz);
            helipadGateMount.add(pylon);
        });
        const padGantry = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 18.0), darkSteelMat);
        padGantry.position.set(0.55, 6.2, 0);
        helipadGateMount.add(padGantry);

        const helipadShutter = new THREE.Group();
        helipadShutter.position.set(0.75, 0.0, 0);
        helipadShutter.add(
            new THREE.Mesh(new THREE.BoxGeometry(0.55, 11.2, 15.0), darkSteelMat),
            new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.38, 14.4), bGlowMat)
        );
        helipadGateMount.add(helipadShutter);
        root.add(helipadGateMount);
        const helipadShutterCol = pushBoxCol(22.2, 25.6, 163.8, 176.6, -7.8, 7.8, { isGate: true });

        // Signature 'A' Avengers Emblem on 18F Exterior Facade
        const emblem = buildAvengersEmblem(chromeMat, emblemGlowMat);
        emblem.position.set(-9.5, 174.2, 11.4);
        root.add(emblem);
        const emblemBack = buildAvengersEmblem(chromeMat, emblemGlowMat);
        emblemBack.position.set(-9.5, 174.2, -11.4);
        emblemBack.rotation.y = Math.PI;
        root.add(emblemBack);

        // ===========================================================
        // 7. SLEEK EMPTY GLASS TOP SPIRE SILHOUETTE (184.5 .. 226.0m)
        // NO floor plates after helipad/penthouse, NO protruding wings/pods/shutters/petals/turrets!
        // ===========================================================
        const finShape = new THREE.Shape();
        finShape.moveTo(-22.5, 184.7);
        finShape.lineTo(27.0, 184.7);
        finShape.bezierCurveTo(6.0, 186.8, -6.0, 192.5, -13.2, 226.0);
        finShape.lineTo(-21.2, 226.0);
        finShape.lineTo(-22.5, 184.7);
        finShape.closePath();
        const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 18.6, bevelEnabled: false, curveSegments: 24 });
        finGeo.translate(0, 0, -9.3);
        root.add(freeze(new THREE.Mesh(finGeo, tealGlassMat)));

        const evalFinXY = (t) => {
            const omt = 1 - t;
            return {
                x: omt * omt * omt * 27.0 + 3 * omt * omt * t * 6.0 + 3 * omt * t * t * (-6.0) + t * t * t * (-13.2),
                y: omt * omt * omt * 184.7 + 3 * omt * omt * t * 186.8 + 3 * omt * t * t * 192.5 + t * t * t * 226.0
            };
        };
        for (let i = 0; i < 8; i++) {
            const p0 = evalFinXY(i / 8);
            const p1 = evalFinXY((i + 1) / 8);
            const yLo = p0.y - 0.1;
            const yHi = p1.y + 0.1;
            const xRight = Math.max(p0.x, p1.x);
            const xLeftSlope = Math.min(p0.x, p1.x);
            pushBoxCol(-23.2, -21.5, yLo, yHi, -10.0, 10.0, { isWall: true });
            pushBoxCol(-22.8, xRight, yLo, yHi, -10.2, -8.8, { isWall: true });
            pushBoxCol(-22.8, xRight, yLo, yHi, 8.8, 10.2, { isWall: true });
            pushBoxCol(xLeftSlope - 0.6, xRight + 0.5, yLo, yHi, -10.0, 10.0, { isWall: true });
        }

        const crestCap = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.0, 19.2), titaniumMat);
        crestCap.position.set(-17.2, 226.4, 0);
        const beaconMat = new THREE.MeshStandardMaterial({
            color: 0xef4444, emissive: new THREE.Color(0xff1111), emissiveIntensity: 2.8
        });
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 8), beaconMat);
        beacon.position.set(-17.2, 227.6, 0);
        root.add(freeze(crestCap), freeze(beacon));
        pushBoxCol(-22.2, -12.4, 225.8, 227.2, -9.8, 9.8, { isWall: true });

        // Conformal Defense Shield [X] & Alert Lighting (kept non-aggressive & clean; zero offensive turrets)
        const futureCyanMat = new THREE.MeshStandardMaterial({
            color: 0x38bdf8, emissive: new THREE.Color(0x00f0ff), emissiveIntensity: 1.5, roughness: 0.15, metalness: 0.5
        });
        const shieldShellMat = new THREE.MeshBasicMaterial({
            color: 0x00e5ff, transparent: true, opacity: 0.0, side: THREE.DoubleSide,
            depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
        });
        const shieldWireMat = new THREE.MeshBasicMaterial({
            color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.0,
            depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
        });

        const shapedShieldGroup = new THREE.Group();
        shapedShieldGroup.visible = false;
        function addConformalPiece(geo, x = 0, y = 0, z = 0, sxy = 1.0) {
            const shell = new THREE.Mesh(geo, shieldShellMat);
            shell.position.set(x, y, z);
            if (sxy !== 1.0) shell.scale.set(sxy, 1.0, 1.0);
            const wire = new THREE.Mesh(geo, shieldWireMat);
            wire.position.set(x, y, z);
            if (sxy !== 1.0) wire.scale.set(sxy, 1.0, 1.0);
            shapedShieldGroup.add(shell, wire);
        }
        addConformalPiece(createOctagonalBox(54.5, 29.5, 104.0, 6.8), 0, 2.0, 0);
        const pentShieldGeo = new THREE.ExtrudeGeometry(pentShape, { depth: 25.0, bevelEnabled: false });
        pentShieldGeo.translate(0, 0, -12.5);
        addConformalPiece(pentShieldGeo, 0, 0, 0, 1.03);
        const finShieldGeo = new THREE.ExtrudeGeometry(finShape, { depth: 22.0, bevelEnabled: false, curveSegments: 14 });
        finShieldGeo.translate(0, 0, -11.0);
        addConformalPiece(finShieldGeo, 0, 0, 0, 1.03);
        root.add(shapedShieldGroup);

        const emblemHoloRing = new THREE.Mesh(new THREE.TorusGeometry(9.2, 0.18, 6, 36), futureCyanMat);
        emblemHoloRing.position.set(-9.5, 174.2, 12.0);
        const padHoloRing = new THREE.Mesh(new THREE.TorusGeometry(17.8, 0.16, 6, 40), futureCyanMat);
        padHoloRing.rotation.x = Math.PI / 2;
        padHoloRing.position.set(34.5, 164.2, 0);
        root.add(emblemHoloRing, padHoloRing);

        // Flush all batched geometries into fast single-draw meshes
        addBatchOrFallback(root, batchTitanium, titaniumMat);
        addBatchOrFallback(root, batchDarkSteel, darkSteelMat);
        addBatchOrFallback(root, batchDeck, slabDeckMat);
        addBatchOrFallback(root, batchGold, goldMat);
        addBatchOrFallback(root, batchStairWall, stairWallMat);
        addBatchOrFallback(root, batchTread, stairTreadMat);
        addBatchOrFallback(root, batchGlow, bGlowMat);
        addBatchOrFallback(root, batchWarm, warmAtriumMat);
        addBatchOrFallback(root, batchUpSign, upArrowMat);
        addBatchOrFallback(root, batchDownSign, downArrowMat);

        // Clean Ambient Accent Lights
        const towerLight = new THREE.PointLight(0x00e5ff, options.night ? 3.5 : 1.0, 90);
        towerLight.position.set(-9.5, 174.2, 22);
        const lobbyLight = new THREE.PointLight(0xfde68a, options.night ? 3.2 : 1.0, 65);
        lobbyLight.position.set(0, 10.5, 20);
        const padLight = new THREE.PointLight(0xfbbf24, options.night ? 2.4 : 0.8, 65);
        padLight.position.set(34.5, 170.5, 0);
        root.add(towerLight, lobbyLight, padLight);

        // State & Interactive API
        let hangarOpen = false;
        let frontGateOpen = false;
        let boundaryGateOpen = false;
        let defenseMode = false;
        let alertMode = false;
        let transformMode = false;
        let liftStopIdx = 1;
        let liftTargetY = 2.40;
        let liftVel = 0;
        let liftDoorOpen = 1.0;
        let autoLift = false;
        let autoDwell = 1.8;
        let elapsed = 0;
        let activeLiftRider = null;
        let onLiftArrive = null;

        const ELEVATOR_STOPS = LIFT_STOPS;
        const liftState = { currentFloorIdx: 1 };

        function isPlayerInLift(worldPos) {
            if (!worldPos) return false;
            const lx = (worldPos.x - pos.x) / scale;
            const ly = (worldPos.y - pos.y) / scale;
            const lz = (worldPos.z - pos.z) / scale;
            const distR = Math.hypot(lx - LIFT_X, lz - LIFT_Z);
            return distR <= LIFT_R_IN + 0.35 && ly >= liftCar.position.y - 0.6 && ly <= liftCar.position.y + CAB_H;
        }

        function isNearLiftEntrance(worldPos) {
            if (!worldPos) return -1;
            const lx = (worldPos.x - pos.x) / scale;
            const ly = (worldPos.y - pos.y) / scale;
            const lz = (worldPos.z - pos.z) / scale;
            if (lx < LIFT_X + LIFT_R_IN || lx > LIFT_X + LIFT_R_SHAFT + 3.4) return -1;
            if (Math.abs(lz - LIFT_Z) > 3.2) return -1;
            for (let i = 0; i < LIFT_STOPS.length; i++) {
                if (Math.abs(ly - LIFT_STOPS[i].y) < 2.4) return i;
            }
            return -1;
        }

        function setLiftFloor(floorNum) {
            const idx = LIFT_STOPS.findIndex(s => s.f === floorNum);
            if (idx !== -1) {
                autoLift = false;
                liftStopIdx = idx;
                liftState.currentFloorIdx = idx;
                liftTargetY = LIFT_STOPS[idx].y;
            }
        }
        function stepLiftFloor(delta) {
            autoLift = false;
            liftStopIdx = Math.max(0, Math.min(LIFT_STOPS.length - 1, liftStopIdx + (delta >= 0 ? 1 : -1)));
            liftState.currentFloorIdx = liftStopIdx;
            liftTargetY = LIFT_STOPS[liftStopIdx].y;
            return LIFT_STOPS[liftStopIdx];
        }
        function triggerLiftToFloor(stopIdx, hero = null, onArrive = null) {
            if (hero && !isPlayerInLift(hero.position)) return null;
            const idx = Math.max(0, Math.min(LIFT_STOPS.length - 1, Number(stopIdx) || 0));
            autoLift = false;
            liftStopIdx = idx;
            liftState.currentFloorIdx = idx;
            liftTargetY = LIFT_STOPS[idx].y;
            activeLiftRider = hero || null;
            onLiftArrive = typeof onArrive === 'function' ? onArrive : null;
            if (activeLiftRider) {
                activeLiftRider.position.y = pos.y + (liftCar.position.y + 0.02) * scale;
                if (activeLiftRider.velocity) activeLiftRider.velocity.set(0, 0, 0);
            }
            return LIFT_STOPS[idx];
        }
        function setAutoLift(enabled) {
            autoLift = !!enabled;
            if (autoLift) autoDwell = 0.6;
        }
        function getLiftState() {
            const curY = liftCar.position.y;
            let nearest = LIFT_STOPS[0];
            let bestD = Infinity;
            for (const s of LIFT_STOPS) {
                const d = Math.abs(curY - s.y);
                if (d < bestD) { bestD = d; nearest = s; }
            }
            const target = LIFT_STOPS[liftStopIdx];
            return {
                floor: nearest.f,
                id: nearest.id,
                name: nearest.name,
                targetFloor: target.f,
                targetName: target.name,
                y: curY,
                moving: Math.abs(liftTargetY - curY) > 0.15,
                doorsOpen: liftDoorOpen > 0.6,
                autoLift
            };
        }

        function setHangarOpen(v) { hangarOpen = !!v; }
        function setFrontGateOpen(v) { frontGateOpen = !!v; }
        function setGroundOpen(v) { frontGateOpen = !!v; }
        function setBoundaryGateOpen(v) { boundaryGateOpen = !!v; }
        function setTransformMode(v) { transformMode = !!v; }
        function setDefenseMode(v) {
            defenseMode = !!v;
            shapedShieldGroup.visible = defenseMode;
        }
        function setAlertMode(v) {
            alertMode = !!v;
            const c = alertMode ? 0xff2222 : 0x00e5ff;
            emblemGlowMat.emissive.setHex(c);
            emblemGlowMat.color.setHex(alertMode ? 0xff6666 : 0x67e8f9);
            futureCyanMat.emissive.setHex(c);
            shieldShellMat.color.setHex(c);
            shieldWireMat.color.setHex(c);
            towerLight.color.setHex(c);
        }
        function setDefenseAlert(v) {
            const on = !!v;
            setDefenseMode(on);
            setAlertMode(on);
        }
        function getDefenseAlert() { return defenseMode || alertMode; }
        function setNightMode(isNight) {
            metLifeMat.emissiveIntensity = isNight ? 1.35 : 0.22;
            tealGlassMat.emissiveIntensity = isNight ? 1.25 : 0.24;
            warmAtriumMat.emissiveIntensity = isNight ? 2.0 : 0.75;
            emblemGlowMat.emissiveIntensity = isNight ? 3.4 : 1.5;
            bGlowMat.emissiveIntensity = isNight ? 2.2 : 1.0;
            towerLight.intensity = isNight ? 3.8 : 1.0;
            lobbyLight.intensity = isNight ? 3.2 : 1.0;
            padLight.intensity = isNight ? 2.4 : 0.8;
        }

        function update(dt) {
            elapsed += dt;
            const sm = Math.min(1, dt * 5.0);
            const distToTarget = liftTargetY - liftCar.position.y;
            if (Math.abs(distToTarget) > 0.12) {
                liftDoorOpen = THREE.MathUtils.lerp(liftDoorOpen, 0.0, Math.min(1, dt * 7.5));
                if (liftDoorOpen < 0.15) {
                    const maxSpd = 34.0;
                    const desiredVel = THREE.MathUtils.clamp(distToTarget * 2.4, -maxSpd, maxSpd);
                    liftVel = THREE.MathUtils.lerp(liftVel, desiredVel, Math.min(1, dt * 5.0));
                    liftCar.position.y += liftVel * dt;
                }
            } else {
                liftCar.position.y = liftTargetY;
                liftVel = 0;
                liftDoorOpen = THREE.MathUtils.lerp(liftDoorOpen, 1.0, Math.min(1, dt * 5.5));
                if (activeLiftRider && onLiftArrive && liftDoorOpen > 0.5) {
                    const arriveCb = onLiftArrive;
                    const arrivedStop = LIFT_STOPS[liftStopIdx];
                    activeLiftRider = null;
                    onLiftArrive = null;
                    arriveCb(arrivedStop);
                } else if (autoLift) {
                    autoDwell -= dt;
                    if (autoDwell <= 0) {
                        liftStopIdx = (liftStopIdx + 1) % LIFT_STOPS.length;
                        liftState.currentFloorIdx = liftStopIdx;
                        liftTargetY = LIFT_STOPS[liftStopIdx].y;
                        autoDwell = 2.2;
                    }
                }
            }

            if (activeLiftRider) {
                const liftWorldX = pos.x + LIFT_X * scale;
                const liftWorldZ = pos.z + LIFT_Z * scale;
                const dxR = activeLiftRider.position.x - liftWorldX;
                const dzR = activeLiftRider.position.z - liftWorldZ;
                const maxRWorld = (LIFT_R_IN - 0.65) * scale;
                const dR = Math.hypot(dxR, dzR);
                if (dR > maxRWorld && dR > 0.001) {
                    activeLiftRider.position.x = liftWorldX + (dxR / dR) * maxRWorld;
                    activeLiftRider.position.z = liftWorldZ + (dzR / dR) * maxRWorld;
                }
                activeLiftRider.position.y = pos.y + (liftCar.position.y + 0.02) * scale;
                if (activeLiftRider.velocity) activeLiftRider.velocity.set(0, 0, 0);
            }

            const cy = liftCar.position.y;
            liftFloorCol.minY = pos.y + (cy - 1.2) * scale;
            liftFloorCol.height = pos.y + (cy + 0.02) * scale;
            liftRoofCol.minY = pos.y + (cy + CAB_H - 0.22) * scale;
            liftRoofCol.height = pos.y + (cy + CAB_H + 0.45) * scale;
            const doorsClosed = liftDoorOpen < 0.45;
            liftEastDoorCol.minY = pos.y + (cy + 0.02) * scale;
            liftEastDoorCol.height = pos.y + (cy + DOOR_PORTAL_H) * scale;
            liftEastDoorCol.disabled = !doorsClosed;

            const gateLerp = Math.min(1, dt * 8.5);
            boundaryGateCol.disabled = boundaryGateOpen;
            frontGateCol.disabled = frontGateOpen;
            helipadShutterCol.disabled = hangarOpen;

            liftDoorL.rotation.y = -liftDoorOpen * 0.68;
            liftDoorR.rotation.y = liftDoorOpen * 0.68;

            jarvisSphere.rotation.y += dt * 1.2;
            lobbyHolo.rotation.y -= dt * 0.9;
            helipadShutter.scale.y = THREE.MathUtils.lerp(helipadShutter.scale.y, hangarOpen ? 0.04 : 1.0, gateLerp);
            helipadShutter.position.y = THREE.MathUtils.lerp(helipadShutter.position.y, hangarOpen ? 5.4 : 0.0, gateLerp);
            frontGateL.position.x = THREE.MathUtils.lerp(frontGateL.position.x, frontGateOpen ? -10.8 : -3.7, gateLerp);
            frontGateR.position.x = THREE.MathUtils.lerp(frontGateR.position.x, frontGateOpen ? 10.8 : 3.7, gateLerp);
            boundaryGateL.position.x = THREE.MathUtils.lerp(boundaryGateL.position.x, boundaryGateOpen ? -16.8 : -5.8, gateLerp);
            boundaryGateR.position.x = THREE.MathUtils.lerp(boundaryGateR.position.x, boundaryGateOpen ? 16.8 : 5.8, gateLerp);

            emblemHoloRing.rotation.z += dt * (defenseMode ? 2.2 : 0.6);
            padHoloRing.rotation.z -= dt * (defenseMode ? 1.8 : 0.5);

            const pulseAlpha = 0.13 + Math.sin(elapsed * 4.0) * 0.04;
            shieldShellMat.opacity = THREE.MathUtils.lerp(shieldShellMat.opacity, defenseMode ? pulseAlpha : 0.0, sm);
            shieldWireMat.opacity = THREE.MathUtils.lerp(shieldWireMat.opacity, defenseMode ? 0.30 : 0.0, sm);

            const pulseIdx = Math.floor(elapsed * 5.0) % padStrobes.length;
            for (let i = 0; i < padStrobes.length; i++) {
                padStrobes[i].material.emissiveIntensity = (i === pulseIdx || (i + 4) % 8 === pulseIdx) ? 3.2 : 0.6;
            }
            beaconMat.emissiveIntensity = Math.sin(elapsed * 4.5) > 0 ? 3.2 : 0.25;
        }

        function getInteriorState(worldPos) {
            if (!worldPos) return null;
            const lx = (worldPos.x - pos.x) / scale;
            const ly = (worldPos.y - pos.y) / scale;
            const lz = (worldPos.z - pos.z) / scale;

            if (isPlayerInLift(worldPos)) {
                const st = getLiftState();
                const stopIdx = LIFT_STOPS.findIndex(s => s.f === st.floor);
                return {
                    id: 'corner_golden_lift',
                    name: `Golden Corner Lift (${st.name})`,
                    floorIdx: stopIdx >= 0 ? stopIdx : liftState.currentFloorIdx,
                    inLift: true,
                    minX: pos.x + (LIFT_X - LIFT_R_IN) * scale, maxX: pos.x + (LIFT_X + LIFT_R_IN) * scale,
                    minZ: pos.z + (LIFT_Z - LIFT_R_IN) * scale, maxZ: pos.z + (LIFT_Z + LIFT_R_IN) * scale,
                    camMaxY: pos.y + (liftCar.position.y + CAB_H - 0.5) * scale
                };
            }
            if (Math.hypot(lx - 34.5, lz) <= 17.2 && ly >= 162.5 && ly <= 172.0) {
                return {
                    id: 'helipad_deck_17f',
                    name: 'Cantilevered Helipad Deck',
                    floorIdx: TOWER_FLOORS.length - 2,
                    minX: pos.x + 17.0 * scale, maxX: pos.x + 51.5 * scale,
                    minZ: pos.z - 17.0 * scale, maxZ: pos.z + 17.0 * scale,
                    camMaxY: pos.y + 180.0 * scale
                };
            }
            for (let i = TOWER_FLOORS.length - 1; i >= 0; i--) {
                const fl = TOWER_FLOORS[i];
                const ceilY = i + 1 < TOWER_FLOORS.length ? TOWER_FLOORS[i + 1].y : 184.50;
                if (lx >= fl.x0 - 0.3 && lx <= fl.x1 + 0.3 && lz >= fl.z0 - 0.3 && lz <= fl.z1 + 0.3 &&
                    ly >= fl.y - 0.8 && ly < ceilY - 0.1) {
                    const isInStairs = (lx >= ST_X0 - 0.2 && lx <= ST_X1 + 0.2 && lz >= ST_Z0 - 0.2 && lz <= ST_Z1 + 0.2);
                    return {
                        id: `floor_${fl.id}`,
                        name: isInStairs ? `${fl.name} (Corner Box Stairs)` : fl.name,
                        floorIdx: i,
                        minX: pos.x + (fl.x0 + 0.3) * scale, maxX: pos.x + (fl.x1 - 0.3) * scale,
                        minZ: pos.z + (fl.z0 + 0.3) * scale, maxZ: pos.z + (fl.z1 - 0.3) * scale,
                        camMaxY: pos.y + (ceilY - 0.6) * scale
                    };
                }
            }
            return null;
        }

        function isUndergroundFootprint(wx, wz, wy = 0) {
            const lx = (wx - pos.x) / scale;
            const lz = (wz - pos.z) / scale;
            const ly = (wy - pos.y) / scale;
            const inB1 = (lx >= -30.8 && lx <= 30.8 && lz >= -17.8 && lz <= 17.8);
            return inB1 && ly < 1.2;
        }

        // ===========================================================
        // ADDED: 1F CINEMATIC TV, 1F GARAGE, 2F BOXING RING, 13F JARVIS DATA SERVICE
        // ===========================================================
        const floor1Y = TOWER_FLOORS[1].y;   // 2.40
        const floor2Y = TOWER_FLOORS[2].y;   // 15.00
        const floor13Y = TOWER_FLOORS[13].y; // 151.72

// 1. 1F Cinematic TV wall installation (bezel, speakers, mount, screen)
// Procedural TV screen texture (no external asset dependency)
const tvCanvas = document.createElement('canvas');
tvCanvas.width = 512; tvCanvas.height = 288;
const tvCtx = tvCanvas.getContext('2d');
tvCtx.fillStyle = '#0a0a0f';
tvCtx.fillRect(0, 0, 512, 288);
// Scanline grid
for (let y = 0; y < 288; y += 4) {
    tvCtx.fillStyle = 'rgba(0, 40, 80, 0.15)';
    tvCtx.fillRect(0, y, 512, 1);
}
// J.A.R.V.I.S. style cyan glow
tvCtx.fillStyle = 'rgba(56, 189, 248, 0.25)';
tvCtx.fillRect(64, 64, 384, 160);
const tvTex = new THREE.CanvasTexture(tvCanvas);
tvTex.colorSpace = THREE.SRGBColorSpace;

const tvBezel = new THREE.Mesh(new THREE.BoxGeometry(9.4, 5.6, 0.28), darkSteelMat);
tvBezel.position.set(-14.0, floor1Y + 3.5, 0.0);
tvBezel.rotation.y = Math.PI / 2;
const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 4.8), new THREE.MeshBasicMaterial({ map: tvTex }));
        tvScreen.position.set(-13.82, floor1Y + 3.5, 0.0);
        tvScreen.rotation.y = Math.PI / 2;
        const tvStand = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.9, 2.8), titaniumMat);
        tvStand.position.set(-13.75, floor1Y + 0.45, 0.0);
        const tvSpeakerL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.2, 0.9), darkSteelMat);
        tvSpeakerL.position.set(-13.82, floor1Y + 3.5, -4.9);
        tvSpeakerL.rotation.y = Math.PI / 2;
        const tvSpeakerR = tvSpeakerL.clone();
        tvSpeakerR.position.z = 4.9;
        root.add(freeze(tvBezel), freeze(tvScreen), freeze(tvStand), freeze(tvSpeakerL), freeze(tvSpeakerR));
        pushBoxCol(-14.2, -13.5, floor1Y + 0.9, floor1Y + 6.0, -4.6, 4.6);

        // 1F Garage: concrete bays, lifts, tool cabinets, workbenches, overhead lights
        for (let g = 0; g < 3; g++) {
            const gx = -18.0 + g * 6.2;
            const bayFloor = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.28, 8.4), darkSteelMat);
            bayFloor.position.set(gx, floor1Y + 0.14, -8.6);
            const liftBase = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.18, 16), goldMat);
            liftBase.position.set(gx, floor1Y + 0.32, -8.6);
            const liftColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 2.9, 12), titaniumMat);
            liftColumn.position.set(gx, floor1Y + 1.8, -8.6);
            const liftPlatform = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.16, 20), darkSteelMat);
            liftPlatform.position.set(gx, floor1Y + 3.25, -8.6);
            const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 0.75), titaniumMat);
            cabinet.position.set(gx - 2.0, floor1Y + 1.3, -12.0);
            const bench = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, 1.1), darkSteelMat);
            bench.position.set(gx, floor1Y + 1.05, -5.0);
            const light = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.12, 0.5), emblemGlowMat);
            light.position.set(gx, floor1Y + 3.9, -8.6);
            root.add(freeze(bayFloor), freeze(liftBase), freeze(liftColumn), freeze(liftPlatform), freeze(cabinet), freeze(bench), freeze(light));
            pushBoxCol(gx - 2.9, gx + 2.9, floor1Y, floor1Y + 3.4, -12.9, -4.3);
        }

        // 2F Boxing ring: platform, canvas, ropes, turnbuckles, corner pads
        const ringY = floor2Y + 0.12;
        const ringPlatform = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.42, 8.0), darkSteelMat);
        ringPlatform.position.set(0, ringY, 0);
        const ringCanvas = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 7.0), new THREE.MeshStandardMaterial({ color: 0xd9463f, roughness: 0.85 }));
        ringCanvas.rotation.x = -Math.PI / 2;
        ringCanvas.position.set(0, ringY + 0.22, 0);
        [[-3.35, -3.35], [3.35, -3.35], [-3.35, 3.35], [3.35, 3.35]].forEach(([px, pz]) => {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 1.75, 12), goldMat);
            post.position.set(px, ringY + 1.0, pz);
            const pad = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }));
            pad.position.set(px, ringY + 1.95, pz);
            root.add(freeze(post), freeze(pad));
        });
        for (let r = 0; r < 3; r++) {
            const y = ringY + 0.55 + r * 0.38;
            [-3.2, 3.2].forEach(z => {
                const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 6.4, 8), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 }));
                rope.rotation.z = Math.PI / 2;
                rope.position.set(0, y, z);
                root.add(freeze(rope));
            });
            [-3.2, 3.2].forEach(x => {
                const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 6.4, 8), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 }));
                rope.rotation.x = Math.PI / 2;
                rope.position.set(x, y, 0);
                root.add(freeze(rope));
            });
        }
        root.add(freeze(ringPlatform), freeze(ringCanvas));
        pushBoxCol(-4.0, 4.0, floor2Y, floor2Y + 2.2, -4.0, 4.0);

        // 13F J.A.R.V.I.S. data service: server racks, cooling, cables, holographic panels
        for (let d = 0; d < 5; d++) {
            const dx = -16.0 + d * 6.2;
            const rack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 5.0, 1.1), darkSteelMat);
            rack.position.set(dx, floor13Y + 2.5, 4.0);
            const vent = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 0.95), titaniumMat);
            vent.position.set(dx, floor13Y + 5.1, 4.0);
            const cableBundle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.6, 8), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }));
            cableBundle.position.set(dx + 1.45, floor13Y + 2.5, 4.0);
            const holo = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.3), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide }));
            holo.position.set(dx, floor13Y + 4.9, 4.0);
            const terminal = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 0.55), goldMat);
            terminal.position.set(dx, floor13Y + 1.1, 2.9);
            root.add(freeze(rack), freeze(vent), freeze(cableBundle), freeze(holo), freeze(terminal));
            pushBoxCol(dx - 1.35, dx + 1.35, floor13Y, floor13Y + 5.5, 2.8, 5.3);
        }

        if (options.defense) setDefenseMode(true);
        if (options.alert) setAlertMode(true);

        // Re-enable structural tower collisions so the tower is walkable/flyable-solid
        // Gates (isGate) and lift doors (isLift) stay disabled — they're handled by
        // separate open/close animation logic. Walls, floors, stairs, and lift shaft
        // colliders are enabled so characters/vehicles collide with the tower properly.
        colliders.forEach(c => {
            c.disabled = c.isGate || c.isLift;
        });

        const boundary5m = {
            minX: pos.x - 36 * scale, maxX: pos.x + 36 * scale,
            minZ: pos.z - 23 * scale, maxZ: pos.z + 23 * scale,
            marginMeters: 5
        };

        const zones = {
            groundPortal: new THREE.Vector3(pos.x, pos.y + 2.4 * scale, pos.z + 13.2 * scale),
            boundaryGate: new THREE.Vector3(pos.x, pos.y, pos.z + 23.0 * scale),
            lobbyCenter: new THREE.Vector3(pos.x, pos.y + 2.4 * scale, pos.z),
            helipadGate: new THREE.Vector3(pos.x + 24.0 * scale, pos.y + 163.8 * scale, pos.z),
            quinjetPad: new THREE.Vector3(pos.x + 34.5 * scale, pos.y + 163.8 * scale, pos.z)
        };

        return {
            group: root,
            colliders,
            zones,
            TOWER_FLOORS,
            ELEVATOR_STOPS,
            liftState,
            boundary5m,
            turrets: [],
            setHangarOpen,
            setFrontGateOpen,
            setGroundOpen,
            setBoundaryGateOpen,
            setLiftFloor,
            stepLiftFloor,
            triggerLiftToFloor,
            setAutoLift,
            getLiftState,
            isPlayerInLift,
            isNearLiftEntrance,
            liftCar,
            setTransformMode,
            setDefenseMode,
            setAlertMode,
            setDefenseAlert,
            getDefenseAlert,
            setNightMode,
            getInteriorState,
            isUndergroundFootprint,
            update
        };
    }

    global.AvengersTowerV3 = { buildAvengersTower };
})(window);
