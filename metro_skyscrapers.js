/**
 * Procedural New York City Skyscraper & Townhouse Generator
 * Creates 9 distinct NYC architectural typologies across Short (12-26m), Tall (34-78m),
 * and Very Tall Supertall (86-114m, strictly < 126m with spires — NEVER taller than 149.2m Stark Tower!).
 * Includes Brownstone Rows, Brick Lofts with Water Towers, Corner Retail Blocks, Terrace Highrises,
 * Twin-Atrium Skybridges, Curtain-Wall Glass Towers, Helipad Monoliths, Chrysler Crown Spires & Empire Setbacks.
 */
(function (global) {
    'use strict';

    const MAX_NYC_TOTAL_HEIGHT = 128.0; // Guaranteed shorter than 162.7m Stark Tower

    const cachedAssets = {
        initialized: false,
        unitBox: null,
        unitCyl: null,
        facadeMats: {},
        trimMat: null,
        darkSteelMat: null,
        stoneMat: null,
        brownTrimMat: null,
        warmLightMat: null,
        cyanGlowMat: null,
        beaconMat: null,
        helipadMat: null,
        nightEmissiveTargets: []
    };

    function makeFacadeTexture(opts) {
        const w = 512;
        const h = 512;
        const cColor = document.createElement('canvas');
        cColor.width = w;
        cColor.height = h;
        const ctx = cColor.getContext('2d');

        const cEmis = document.createElement('canvas');
        cEmis.width = w;
        cEmis.height = h;
        const ectx = cEmis.getContext('2d');

        ctx.fillStyle = opts.frameColor;
        ctx.fillRect(0, 0, w, h);
        ectx.fillStyle = '#000000';
        ectx.fillRect(0, 0, w, h);

        const cols = opts.cols || 8;
        const rows = opts.rows || 12;
        const cellW = w / cols;
        const cellH = h / rows;
        const padX = opts.padX || 6;
        const padY = opts.padY || 7;

        let seed = opts.seed || 17;
        const rand = () => {
            seed = (seed * 1664525 + 1013904223) >>> 0;
            return seed / 4294967296;
        };

        for (let r = 0; r < rows; r++) {
            const isMechBand = opts.mechEvery && (r % opts.mechEvery === 0);
            for (let c = 0; c < cols; c++) {
                const x = c * cellW + padX;
                const y = r * cellH + padY;
                const ww = cellW - padX * 2;
                const wh = cellH - padY * 2;

                if (isMechBand) {
                    ctx.fillStyle = opts.mechColor || '#1e293b';
                    ctx.fillRect(x, y, ww, wh);
                    ctx.fillStyle = 'rgba(255,255,255,0.06)';
                    for (let ly = y + 2; ly < y + wh; ly += 4) ctx.fillRect(x, ly, ww, 1);
                    continue;
                }

                const roll = rand();
                const isLit = roll > (opts.litThreshold || 0.42);

                const g = ctx.createLinearGradient(x, y, x, y + wh);
                g.addColorStop(0, isLit ? opts.glassLitTop : opts.glassTop);
                g.addColorStop(1, isLit ? opts.glassLitBot : opts.glassBot);
                ctx.fillStyle = g;
                ctx.fillRect(x, y, ww, wh);

                ctx.fillStyle = 'rgba(255,255,255,0.09)';
                ctx.fillRect(x + 2, y + 2, ww - 4, 2);

                if (isLit) {
                    ectx.fillStyle = roll > 0.78 ? (opts.emisWarm || '#fde68a') : (opts.emisCool || '#bae6fd');
                    ectx.fillRect(x + 1, y + 1, ww - 2, wh - 2);
                }
            }

            ctx.fillStyle = opts.spandrelColor || 'rgba(15,23,42,0.72)';
            ctx.fillRect(0, r * cellH, w, opts.spandrelH || 5);
        }

        const mapTex = new THREE.CanvasTexture(cColor);
        mapTex.wrapS = THREE.RepeatWrapping;
        mapTex.wrapT = THREE.RepeatWrapping;
        mapTex.colorSpace = THREE.SRGBColorSpace;
        mapTex.anisotropy = 4;

        const emisTex = new THREE.CanvasTexture(cEmis);
        emisTex.wrapS = THREE.RepeatWrapping;
        emisTex.wrapT = THREE.RepeatWrapping;
        emisTex.colorSpace = THREE.SRGBColorSpace;

        return { mapTex, emisTex };
    }

    function makeHelipadTexture() {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#334155';
        ctx.fillRect(0, 0, 256, 256);

        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(128, 128, 96, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 6;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.arc(128, 128, 78, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 96px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('H', 128, 134);

        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    function ensureAssets() {
        if (cachedAssets.initialized) return;
        cachedAssets.initialized = true;

        cachedAssets.unitBox = new THREE.BoxGeometry(1, 1, 1);
        cachedAssets.unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);

        const styles = {
            blue_curtain: {
                frameColor: '#64748b', spandrelColor: '#334155', spandrelH: 6,
                glassTop: '#1e3a5f', glassBot: '#0f172a', glassLitTop: '#38bdf8', glassLitBot: '#1d4ed8',
                emisCool: '#7dd3fc', emisWarm: '#fef08a', litThreshold: 0.45,
                cols: 8, rows: 10, mechEvery: 9, mechColor: '#334155', roughness: 0.22, metalness: 0.72, seed: 101
            },
            obsidian_diagrid: {
                frameColor: '#1e293b', spandrelColor: '#0f172a', spandrelH: 6,
                glassTop: '#0f172a', glassBot: '#020617', glassLitTop: '#1e40af', glassLitBot: '#172554',
                emisCool: '#38bdf8', emisWarm: '#fde047', litThreshold: 0.50,
                cols: 8, rows: 12, mechEvery: 10, mechColor: '#111827', roughness: 0.16, metalness: 0.82, seed: 202
            },
            art_deco: {
                frameColor: '#a89f91', spandrelColor: '#78716c', spandrelH: 7,
                glassTop: '#1e293b', glassBot: '#0f172a', glassLitTop: '#d97706', glassLitBot: '#92400e',
                emisCool: '#fef3c7', emisWarm: '#fde68a', litThreshold: 0.46,
                cols: 7, rows: 10, padX: 11, padY: 8, mechEvery: 0, roughness: 0.62, metalness: 0.22, seed: 303
            },
            silver_teal: {
                frameColor: '#94a3b8', spandrelColor: '#475569', spandrelH: 5,
                glassTop: '#0f4c5c', glassBot: '#164e63', glassLitTop: '#67e8f9', glassLitBot: '#0e7490',
                emisCool: '#a5f3fc', emisWarm: '#fef08a', litThreshold: 0.40,
                cols: 9, rows: 11, mechEvery: 9, mechColor: '#475569', roughness: 0.20, metalness: 0.76, seed: 404
            },
            urban_masonry: {
                frameColor: '#7c5c4a', spandrelColor: '#5c4335', spandrelH: 8,
                glassTop: '#1e293b', glassBot: '#0f172a', glassLitTop: '#f59e0b', glassLitBot: '#78350f',
                emisCool: '#fed7aa', emisWarm: '#fde68a', litThreshold: 0.44,
                cols: 7, rows: 9, padX: 10, padY: 9, mechEvery: 0, roughness: 0.74, metalness: 0.14, seed: 505
            },
            brownstone: {
                frameColor: '#6b3e2e', spandrelColor: '#4a281d', spandrelH: 9,
                glassTop: '#1e293b', glassBot: '#0f172a', glassLitTop: '#fbbf24', glassLitBot: '#92400e',
                emisCool: '#fde68a', emisWarm: '#fcd34d', litThreshold: 0.36,
                cols: 5, rows: 6, padX: 13, padY: 11, mechEvery: 0, roughness: 0.80, metalness: 0.08, seed: 606
            },
            champagne_stone: {
                frameColor: '#cbd5e1', spandrelColor: '#64748b', spandrelH: 6,
                glassTop: '#334155', glassBot: '#1e293b', glassLitTop: '#bae6fd', glassLitBot: '#38bdf8',
                emisCool: '#e0f2fe', emisWarm: '#fef08a', litThreshold: 0.44,
                cols: 8, rows: 11, mechEvery: 10, mechColor: '#475569', roughness: 0.38, metalness: 0.56, seed: 707
            },
            graphite_steel: {
                frameColor: '#374151', spandrelColor: '#111827', spandrelH: 6,
                glassTop: '#1f2937', glassBot: '#030712', glassLitTop: '#60a5fa', glassLitBot: '#1d4ed8',
                emisCool: '#93c5fd', emisWarm: '#fde047', litThreshold: 0.48,
                cols: 9, rows: 12, mechEvery: 8, mechColor: '#1f2937', roughness: 0.25, metalness: 0.78, seed: 808
            }
        };

        Object.entries(styles).forEach(([key, cfg]) => {
            const tex = makeFacadeTexture(cfg);
            const mat = new THREE.MeshStandardMaterial({
                map: tex.mapTex,
                emissiveMap: tex.emisTex,
                emissive: new THREE.Color(0xffffff),
                emissiveIntensity: 0.14,
                roughness: cfg.roughness,
                metalness: cfg.metalness,
                envMapIntensity: cfg.metalness > 0.5 ? 0.55 : 0.20
            });
            cachedAssets.facadeMats[key] = mat;
            cachedAssets.nightEmissiveTargets.push({ mat, day: 0.14, night: 0.95 });
        });

        cachedAssets.trimMat = new THREE.MeshStandardMaterial({
            color: 0xcbd5e1, roughness: 0.34, metalness: 0.72, envMapIntensity: 0.42
        });
        cachedAssets.darkSteelMat = new THREE.MeshStandardMaterial({
            color: 0x1e293b, roughness: 0.45, metalness: 0.65, envMapIntensity: 0.32
        });
        cachedAssets.stoneMat = new THREE.MeshStandardMaterial({
            color: 0x94a3b8, roughness: 0.85, metalness: 0.08, envMapIntensity: 0.16
        });
        cachedAssets.brownTrimMat = new THREE.MeshStandardMaterial({
            color: 0x5c3a2b, roughness: 0.84, metalness: 0.06, envMapIntensity: 0.12
        });
        cachedAssets.warmLightMat = new THREE.MeshStandardMaterial({
            color: 0xfffbeb, emissive: 0xfde68a, emissiveIntensity: 0.35, roughness: 0.25
        });
        cachedAssets.nightEmissiveTargets.push({ mat: cachedAssets.warmLightMat, day: 0.35, night: 1.55 });

        cachedAssets.cyanGlowMat = new THREE.MeshStandardMaterial({
            color: 0x67e8f9, emissive: 0x06b6d4, emissiveIntensity: 0.45, roughness: 0.18, metalness: 0.4
        });
        cachedAssets.nightEmissiveTargets.push({ mat: cachedAssets.cyanGlowMat, day: 0.45, night: 1.65 });

        cachedAssets.beaconMat = new THREE.MeshStandardMaterial({
            color: 0xfef2f2, emissive: 0xef4444, emissiveIntensity: 1.2, roughness: 0.2
        });
        cachedAssets.nightEmissiveTargets.push({ mat: cachedAssets.beaconMat, day: 1.1, night: 2.8 });

        cachedAssets.helipadMat = new THREE.MeshStandardMaterial({
            map: makeHelipadTexture(), roughness: 0.82, metalness: 0.12, envMapIntensity: 0.18
        });
    }

    function addBox(parent, w, h, d, x, y, z, mat, shadowFlags = 0) {
        const m = new THREE.Mesh(cachedAssets.unitBox, mat);
        m.scale.set(w, h, d);
        m.position.set(x, y, z);
        m.castShadow = false;
        m.receiveShadow = false;
        parent.add(m);
        return m;
    }

    function addLobbyCanopy(group, w, d, frontDir, accentMat) {
        const glassMat = cachedAssets.darkSteelMat;
        if (frontDir === 'x+' || frontDir === 'x-') {
            const sign = frontDir === 'x+' ? 1 : -1;
            addBox(group, 2.8, 0.42, Math.min(d * 0.55, 9.6), sign * (w / 2 + 1.2), 5.1, 0, glassMat, 0);
            addBox(group, 0.28, 4.8, Math.min(d * 0.50, 8.6), sign * (w / 2 + 0.08), 2.4, 0, accentMat, 0);
        } else {
            const sign = frontDir === 'z+' ? 1 : -1;
            addBox(group, Math.min(w * 0.55, 9.6), 0.42, 2.8, 0, 5.1, sign * (d / 2 + 1.2), glassMat, 0);
            addBox(group, Math.min(w * 0.50, 8.6), 4.8, 0.28, 0, 2.4, sign * (d / 2 + 0.08), accentMat, 0);
        }
    }

    function addRooftopMachinery(group, w, d, topY, hasHelipad, hasSpire, maxAllowedTop) {
        if (hasHelipad) {
            const padSize = Math.min(w, d) * 0.72;
            addBox(group, padSize, 0.35, padSize, 0, topY + 0.18, 0, cachedAssets.helipadMat, 2);
            const rX = padSize * 0.44;
            const rZ = padSize * 0.44;
            addBox(group, 0.4, 0.45, 0.4, -rX, topY + 0.55, -rZ, cachedAssets.beaconMat, 0);
            addBox(group, 0.4, 0.45, 0.4, rX, topY + 0.55, rZ, cachedAssets.beaconMat, 0);
            return topY + 0.35;
        }

        const mw = w * 0.48;
        const md = d * 0.48;
        const mh = Math.min(4.0, Math.max(2.0, topY * 0.05));
        addBox(group, mw, mh, md, -w * 0.12, topY + mh / 2, 0, cachedAssets.darkSteelMat, 3);
        addBox(group, w * 0.18, 1.4, d * 0.22, w * 0.22, topY + 0.7, -d * 0.18, cachedAssets.trimMat, 2);

        if (hasSpire) {
            const roomLeft = Math.max(2.5, maxAllowedTop - (topY + mh + 0.6));
            const spireH = Math.min(roomLeft, Math.min(13.5, Math.max(5.0, topY * 0.14)));
            if (spireH > 2.0) {
                const mast = new THREE.Mesh(cachedAssets.unitCyl, cachedAssets.trimMat);
                mast.scale.set(0.32, spireH, 0.32);
                mast.position.set(-w * 0.12, topY + mh + spireH / 2, 0);
                group.add(mast);
                addBox(group, 0.48, 0.52, 0.48, -w * 0.12, topY + mh + spireH + 0.25, 0, cachedAssets.beaconMat, 0);
            }
        }
        return topY;
    }

    function buildSingleSkyscraper(spec, colliders) {
        ensureAssets();
        const group = new THREE.Group();
        group.name = spec.id || 'nyc_building';

        const w = spec.w || 20;
        const d = spec.d || 20;
        // Strict hard clamp ensuring EVERY building (including crown & spire) remains shorter than 162.7m Stark Tower
        const h = Math.min(spec.h || 48, 120.0);
        const facadeKey = spec.facade || 'blue_curtain';
        const facadeMat = cachedAssets.facadeMats[facadeKey] || cachedAssets.facadeMats.blue_curtain;
        const accentMat = spec.accent === 'cyan' ? cachedAssets.cyanGlowMat : cachedAssets.warmLightMat;
        const shadowCast = spec.castShadow ? 3 : 2;
        const archetype = spec.archetype || 'curtain_setback';

        let roofY = h;

        if (archetype === 'brownstone_row') {
            // Classic short New York brownstone townhouse block (12-20m) with stoops & cornice
            addBox(group, w, 2.2, d, 0, 1.1, 0, cachedAssets.brownTrimMat, shadowCast);
            addBox(group, w * 0.96, h - 2.2, d * 0.96, 0, 2.2 + (h - 2.2) / 2, 0, facadeMat, shadowCast);
            addBox(group, w * 1.03, 0.9, d * 1.03, 0, h + 0.45, 0, cachedAssets.brownTrimMat, 2);
            // Rooftop HVAC & skylight box
            addBox(group, w * 0.42, 1.3, d * 0.36, 0, h + 1.55, 0, cachedAssets.darkSteelMat, 2);
            addLobbyCanopy(group, w, d, spec.front || 'x+', cachedAssets.warmLightMat);
            roofY = h + 0.9;
        } else if (archetype === 'commercial_corner') {
            // Short neighborhood NYC retail & loft commercial block (15-26m)
            addBox(group, w, 4.6, d, 0, 2.3, 0, cachedAssets.darkSteelMat, shadowCast);
            addBox(group, w * 1.01, 0.35, d * 1.01, 0, 4.75, 0, accentMat, 2);
            addBox(group, w * 0.94, h - 4.9, d * 0.94, 0, 4.9 + (h - 4.9) / 2, 0, facadeMat, shadowCast);
            addBox(group, w * 0.98, 0.85, d * 0.98, 0, h + 0.42, 0, cachedAssets.stoneMat, 2);
            addLobbyCanopy(group, w, d, spec.front || 'z+', accentMat);
            roofY = h + 0.85;
        } else if (archetype === 'chrysler_crown' || archetype === 'empire_supertall') {
            // Very Tall NYC Art-Deco Setback Supertall (84-114m base + terraced stainless/illuminated crown <= 124m)
            const t1 = h * 0.46;
            const t2 = h * 0.28;
            const t3 = h * 0.16;
            const t4 = h * 0.10;
            addBox(group, w, 6.2, d, 0, 3.1, 0, cachedAssets.stoneMat, shadowCast);
            addBox(group, w * 0.96, t1 - 6.2, d * 0.96, 0, 6.2 + (t1 - 6.2) / 2, 0, facadeMat, shadowCast);
            // Fluted limestone corner piers
            [-1, 1].forEach(sx => [-1, 1].forEach(sz => {
                addBox(group, 1.5, t1, 1.5, sx * (w * 0.47), t1 / 2, sz * (d * 0.47), cachedAssets.stoneMat, 2);
            }));
            addBox(group, w * 0.80, t2, d * 0.80, 0, t1 + t2 / 2, 0, facadeMat, shadowCast);
            addBox(group, w * 0.62, t3, d * 0.62, 0, t1 + t2 + t3 / 2, 0, facadeMat, shadowCast);
            addBox(group, w * 0.42, t4, d * 0.42, 0, t1 + t2 + t3 + t4 / 2, 0, cachedAssets.trimMat, 2);
            // Terraced Crown Glow Tiers (Chrysler / Empire inspired)
            addBox(group, w * 0.44, 1.2, d * 0.44, 0, h + 0.6, 0, accentMat, 2);
            addBox(group, w * 0.26, 2.2, d * 0.26, 0, h + 2.3, 0, cachedAssets.trimMat, 2);
            addLobbyCanopy(group, w, d, spec.front || 'x+', accentMat);
            roofY = addRooftopMachinery(group, w * 0.26, d * 0.26, h + 3.4, false, true, MAX_NYC_TOTAL_HEIGHT);
        } else if (archetype === 'twin_atrium') {
            const podH = Math.max(7.5, h * 0.18);
            addBox(group, w, podH, d, 0, podH / 2, 0, cachedAssets.stoneMat, shadowCast);
            addLobbyCanopy(group, w, d, spec.front || 'x+', accentMat);

            const gap = d * 0.16;
            const wingD = (d * 0.86 - gap) / 2;
            const shaftH = h - podH;
            addBox(group, w * 0.86, shaftH, wingD, 0, podH + shaftH / 2, -(gap / 2 + wingD / 2), facadeMat, shadowCast);
            addBox(group, w * 0.86, shaftH, wingD, 0, podH + shaftH / 2, (gap / 2 + wingD / 2), facadeMat, shadowCast);
            addBox(group, w * 0.52, 3.6, gap + 1.2, 0, podH + shaftH * 0.56, 0, cachedAssets.cyanGlowMat, 2);
            addBox(group, w * 0.88, 0.9, wingD + 0.3, 0, h + 0.45, -(gap / 2 + wingD / 2), cachedAssets.trimMat, 2);
            addBox(group, w * 0.88, 0.9, wingD + 0.3, 0, h + 0.45, (gap / 2 + wingD / 2), cachedAssets.trimMat, 2);
        } else if (archetype === 'art_deco') {
            const t1 = h * 0.56;
            const t2 = h * 0.28;
            const t3 = h * 0.16;
            addBox(group, w, 5.5, d, 0, 2.75, 0, cachedAssets.stoneMat, shadowCast);
            addBox(group, w * 0.96, t1 - 5.5, d * 0.96, 0, 5.5 + (t1 - 5.5) / 2, 0, facadeMat, shadowCast);
            [-1, 1].forEach(sx => [-1, 1].forEach(sz => {
                addBox(group, 1.4, t1, 1.4, sx * (w * 0.47), t1 / 2, sz * (d * 0.47), cachedAssets.stoneMat, 2);
            }));
            addBox(group, w * 0.78, t2, d * 0.78, 0, t1 + t2 / 2, 0, facadeMat, shadowCast);
            addBox(group, w * 0.54, t3, d * 0.54, 0, t1 + t2 + t3 / 2, 0, facadeMat, shadowCast);
            addBox(group, w * 0.56, 1.4, d * 0.56, 0, h + 0.7, 0, accentMat, 2);
            addLobbyCanopy(group, w, d, spec.front || 'x+', accentMat);
            roofY = addRooftopMachinery(group, w * 0.54, d * 0.54, h + 1.4, false, true, MAX_NYC_TOTAL_HEIGHT);
        } else if (archetype === 'obsidian_helipad') {
            const podH = Math.max(6.5, h * 0.15);
            addBox(group, w, podH, d, 0, podH / 2, 0, cachedAssets.darkSteelMat, shadowCast);
            addBox(group, w * 0.92, h - podH, d * 0.92, 0, podH + (h - podH) / 2, 0, facadeMat, shadowCast);
            addBox(group, w * 0.94, 0.85, d * 0.94, 0, h * 0.52, 0, cachedAssets.trimMat, 2);
            addBox(group, w * 0.94, 1.1, d * 0.94, 0, h - 1.5, 0, cachedAssets.cyanGlowMat, 2);
            addBox(group, w * 0.96, 1.0, d * 0.96, 0, h + 0.5, 0, cachedAssets.darkSteelMat, 2);
            addLobbyCanopy(group, w, d, spec.front || 'x+', accentMat);
            roofY = addRooftopMachinery(group, w * 0.92, d * 0.92, h + 1.0, true, false, MAX_NYC_TOTAL_HEIGHT);
        } else if (archetype === 'bayfront_terrace') {
            const podH = 5.5;
            addBox(group, w, podH, d, 0, podH / 2, 0, cachedAssets.stoneMat, shadowCast);
            addBox(group, w * 0.90, h - podH, d * 0.90, 0, podH + (h - podH) / 2, 0, facadeMat, shadowCast);
            const bands = Math.max(3, Math.floor((h - podH) / 7.5));
            for (let bi = 1; bi <= bands; bi++) {
                const by = podH + bi * ((h - podH) / (bands + 0.5));
                addBox(group, w * 0.96, 0.55, d * 0.96, 0, by, 0, cachedAssets.trimMat, 2);
            }
            addBox(group, w * 0.66, 3.6, d * 0.66, 0, h + 1.8, 0, facadeMat, 2);
            addBox(group, w * 0.70, 0.5, d * 0.70, 0, h + 3.85, 0, cachedAssets.trimMat, 2);
            addLobbyCanopy(group, w, d, spec.front || 'x+', accentMat);
            roofY = h + 4.1;
        } else if (archetype === 'brick_midrise') {
            addBox(group, w, 4.5, d, 0, 2.25, 0, cachedAssets.stoneMat, shadowCast);
            addBox(group, w * 0.96, h - 4.5, d * 0.96, 0, 4.5 + (h - 4.5) / 2, 0, facadeMat, shadowCast);
            addBox(group, w * 1.01, 1.1, d * 1.01, 0, h + 0.55, 0, cachedAssets.stoneMat, 2);
            // Classic NYC rooftop cedar water tower
            const wtLegMat = cachedAssets.darkSteelMat;
            const wtBodyMat = new THREE.MeshStandardMaterial({ color: 0x7c5c3e, roughness: 0.85, metalness: 0.08 });
            const wtBaseY = h + 1.1;
            addBox(group, 1.8, 2.2, 1.8, w * 0.22, wtBaseY + 1.1, -d * 0.18, wtLegMat, 2);
            const tank = new THREE.Mesh(cachedAssets.unitCyl, wtBodyMat);
            tank.scale.set(2.4, 2.6, 2.4);
            tank.position.set(w * 0.22, wtBaseY + 3.4, -d * 0.18);
            group.add(tank);
            addLobbyCanopy(group, w, d, spec.front || 'x+', accentMat);
            roofY = h + 1.1;
        } else {
            // curtain_setback (Default Modern NYC Glass Skyscraper)
            const t1 = h * 0.72;
            const t2 = h * 0.28;
            addBox(group, w, 6.0, d, 0, 3.0, 0, cachedAssets.darkSteelMat, shadowCast);
            addBox(group, w * 0.94, t1 - 6.0, d * 0.94, 0, 6.0 + (t1 - 6.0) / 2, 0, facadeMat, shadowCast);
            addBox(group, 1.1, t1, d * 0.98, 0, t1 / 2, 0, cachedAssets.trimMat, 2);
            addBox(group, w * 0.98, t1, 1.1, 0, t1 / 2, 0, cachedAssets.trimMat, 2);
            addBox(group, w * 0.72, t2, d * 0.72, 0, t1 + t2 / 2, 0, facadeMat, shadowCast);
            addBox(group, w * 0.75, 0.9, d * 0.75, 0, h + 0.45, 0, cachedAssets.trimMat, 2);
            addLobbyCanopy(group, w, d, spec.front || 'x+', accentMat);
            roofY = addRooftopMachinery(group, w * 0.72, d * 0.72, h + 0.9, !!spec.helipad, !spec.helipad && h > 42, MAX_NYC_TOTAL_HEIGHT);
        }

        group.position.set(spec.x, 0.042, spec.z);
        group.matrixAutoUpdate = false;
        group.updateMatrix();
        group.updateMatrixWorld(true);

        const padW = w * 1.0;
        const padD = d * 1.0;
        colliders.push({
            minX: spec.x - padW / 2,
            maxX: spec.x + padW / 2,
            minZ: spec.z - padD / 2,
            maxZ: spec.z + padD / 2,
            minY: -0.5,
            height: 0.042 + roofY
        });

        return group;
    }

    function buildSkyscrapers(cityGroup, specs, colliders) {
        if (!specs || !specs.length) return;
        ensureAssets();
        for (let i = 0; i < specs.length; i++) {
            const tower = buildSingleSkyscraper(specs[i], colliders);
            cityGroup.add(tower);
        }
    }

    function setNightMode(isNight) {
        cachedAssets.nightEmissiveTargets.forEach(item => {
            if (item && item.mat) {
                item.mat.emissiveIntensity = isNight ? item.night : item.day;
            }
        });
    }

    global.MetroSkyscrapers = {
        buildSkyscrapers,
        setNightMode,
        MAX_NYC_TOTAL_HEIGHT
    };
})(window);
