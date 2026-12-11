/**
 * GTA Open World - Pondicherry Coastal Map, Architecture & Landscape Loader (Three.js r128)
 * Features:
 * - Coastal Bay of Bengal Ocean with dynamic water and stone breakwaters
 * - Rock Beach / Golden Sand coastal strip along Goubert Avenue
 * - Grand Canal waterway running North-South with stone retaining walls
 * - Chunnambar Backwaters Lagoon in the south with mangrove fringes
 * - Bharathi Park: lush green central garden with stone walkways & flowerbeds
 * - Promenade Seashore: cast-iron railings and vintage street lamps
 * - 95 Pondicherry Roads: Goubert Promenade, Boulevard Ring, French & Tamil Grids, Highways, Organic paths
 * - 350 Pondicherry Buildings (70%):
 *   - French Colonial Villas (White Town): pastel mustard, cream, peach, louvered windows, cornices, balustrades
 *   - French Boutique Cafes: striped outdoor awnings
 *   - Traditional Tamil Thinnai Houses: raised verandas, carved timber pillars, sloped Mangalore terracotta roofs
 *   - Iconic Monuments: Old Lighthouse, Aayi Mandapam, French War Memorial, Mahatma Gandhi Memorial, Customs Arcade
 *   - Suburban residences & waterfront boathouses
 * - 150 Nature Elements (30%):
 *   - Coastal Coconut Palms with radial fronds
 *   - Tropical Shade / Banyan / Neem trees
 *   - Casuarina coastal needle pines along ECR
 *   - Flowering Bougainvillea bushes
 *   - Backwater Mangrove root clusters
 * - AABB Colliders for all buildings, monuments, and tree trunks (zero-collision driving & walking)
 */
(function (global) {
    'use strict';

    const glbPromiseCache = new Map();
    const matCache = new Map();

    function getStandardMaterial(colorHex, roughness = 0.75, metalness = 0.08) {
        const key = `${colorHex}_${roughness}_${metalness}`;
        if (!matCache.has(key)) {
            matCache.set(key, new THREE.MeshStandardMaterial({
                color: (typeof colorHex === 'string') ? parseInt(colorHex.replace('#', '0x'), 16) : colorHex,
                roughness: roughness,
                metalness: metalness,
                envMapIntensity: metalness > 0.4 ? 0.55 : 0.16
            }));
        }
        return matCache.get(key);
    }

    function hasSkinnedHierarchy(obj) {
        let found = false;
        obj.traverse(n => { if (n.isSkinnedMesh) found = true; });
        return found;
    }

    function loadGLBCached(gltfLoader, url) {
        if (!glbPromiseCache.has(url)) {
            const loadOnce = () => new Promise((resolve, reject) => {
                gltfLoader.load(url, gltf => resolve(gltf.scene), undefined, err => reject(err));
            });
            const p = loadOnce().catch(() => new Promise(r => setTimeout(r, 350)).then(loadOnce)).catch(err => {
                glbPromiseCache.delete(url);
                throw err;
            });
            glbPromiseCache.set(url, p);
        }
        return glbPromiseCache.get(url).then(sceneObj => {
            // Returning the untouched scene for SkinnedMesh GLBs keeps bone matrices & bind poses intact
            if (hasSkinnedHierarchy(sceneObj)) {
                glbPromiseCache.delete(url);
                return sceneObj;
            }
            try { return sceneObj.clone(true); } catch (e) { return sceneObj; }
        });
    }

    function createRoadTexture(lanes = 2, isHighway = false) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');

        // Asphalt roadbed
        ctx.fillStyle = isHighway ? '#1a202c' : '#28303e';
        ctx.fillRect(0, 0, 512, 512);

        // Subtle road grain
        ctx.fillStyle = 'rgba(255,255,255,0.015)';
        for (let i = 0; i < 500; i++) {
            ctx.fillRect((i * 97) % 512, (i * 151) % 512, 2, 2);
        }

        // White shoulder edges
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(16, 0, 8, 512);
        ctx.fillRect(488, 0, 8, 512);

        if (lanes >= 4) {
            // Dual solid yellow center divider
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(250, 0, 5, 512);
            ctx.fillRect(258, 0, 5, 512);

            // Dashed white lane dividers
            ctx.fillStyle = '#cbd5e1';
            for (let y = 0; y < 512; y += 64) {
                ctx.fillRect(133, y + 8, 4, 34);
                ctx.fillRect(375, y + 8, 4, 34);
            }
        } else if (lanes >= 2) {
            // Dashed yellow center divider
            ctx.fillStyle = '#f59e0b';
            for (let y = 0; y < 512; y += 64) {
                ctx.fillRect(253, y + 8, 6, 36);
            }
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        return tex;
    }

    function createPromenadeStoneTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#64748b';
        ctx.fillRect(0, 0, 256, 256);

        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 3;
        for (let x = 0; x <= 256; x += 32) {
            ctx.beginPath();
            ctx.moveTo(x, 0); ctx.lineTo(x, 256);
            ctx.stroke();
        }
        for (let y = 0; y <= 256; y += 32) {
            ctx.beginPath();
            ctx.moveTo(0, y); ctx.lineTo(256, y);
            ctx.stroke();
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        return tex;
    }

    // =========================================================================
    // 1. LANDSCAPES & GEOMORPHIC FEATURES
    // =========================================================================
    function buildPondicherryLandscapes(cityGroup, cityData) {
        const colliders = [];

        // A. MAINLAND TERRAIN SPLIT CLEANLY AROUND GRAND CANAL (x=21.6..38.4) & BACKWATERS (z=315..505)
        const mainlandMat = getStandardMaterial('#2d3748', 0.94, 0.02);

        const westSlab = new THREE.Mesh(new THREE.PlaneGeometry(621.6, 865), mainlandMat);
        westSlab.rotation.x = -Math.PI / 2;
        westSlab.position.set(-289.2, -0.02, -117.5);
        westSlab.receiveShadow = true;
        cityGroup.add(westSlab);

        const eastSlab = new THREE.Mesh(new THREE.PlaneGeometry(156.6, 865), mainlandMat);
        eastSlab.rotation.x = -Math.PI / 2;
        eastSlab.position.set(116.7, -0.02, -117.5);
        eastSlab.receiveShadow = true;
        cityGroup.add(eastSlab);

        const southBank = new THREE.Mesh(new THREE.PlaneGeometry(795, 65), mainlandMat);
        southBank.rotation.x = -Math.PI / 2;
        southBank.position.set(-202.5, -0.02, 537.5);
        southBank.receiveShadow = true;
        cityGroup.add(southBank);

        // B. GOLDEN SAND ROCK BEACH (x=195..231 cleanly East of Promenade, no Z-fighting with Ocean)
        const beachGeo = new THREE.PlaneGeometry(36, 1100);
        const beachMat = getStandardMaterial('#c4a46b', 0.96, 0.0);
        const beach = new THREE.Mesh(beachGeo, beachMat);
        beach.rotation.x = -Math.PI / 2;
        beach.position.set(213, -0.04, 0);
        beach.receiveShadow = true;
        cityGroup.add(beach);

        // C. ROCK BREAKWATER BOULDERS ALONG SHORELINE
        const rockMat = getStandardMaterial('#334155', 0.92, 0.05);
        const rockGeo = new THREE.DodecahedronGeometry(2.4, 0);
        for (let rz = -480; rz <= 480; rz += 22) {
            const rx = 205 + (Math.sin(rz * 0.05) * 4);
            const rock = new THREE.Mesh(rockGeo, rockMat);
            rock.position.set(rx, 0.4, rz);
            rock.rotation.set(rz * 0.1, rz * 0.2, rz * 0.05);
            rock.scale.set(1.4, 0.8, 1.4);
            rock.receiveShadow = true;
            rock.castShadow = true;
            cityGroup.add(rock);

            colliders.push({
                minX: rx - 2.5, maxX: rx + 2.5,
                minZ: rz - 2.5, maxZ: rz + 2.5,
                centerX: rx, centerZ: rz,
                halfWidth: 2.5, halfDepth: 2.5, height: 3.0
            });
        }

        // D. GRAND CANAL WATERWAY & RETAINING WALLS (now open to sky instead of buried under mainland!)
        const canalX = 30.0;
        const canalGeo = new THREE.PlaneGeometry(16.4, 865);
        const canalMat = new THREE.MeshStandardMaterial({
            color: 0x0284c7,
            roughness: 0.18,
            metalness: 0.45,
            envMapIntensity: 0.75
        });
        const canal = new THREE.Mesh(canalGeo, canalMat);
        canal.rotation.x = -Math.PI / 2;
        canal.position.set(canalX, -0.35, -117.5);
        canal.receiveShadow = true;
        cityGroup.add(canal);

        const wallMat = getStandardMaterial('#64748b', 0.88);
        const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.42, 865), wallMat);
        eastWall.position.set(canalX + 8.4, -0.21, -117.5);
        eastWall.receiveShadow = true;
        cityGroup.add(eastWall);

        const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.42, 865), wallMat);
        westWall.position.set(canalX - 8.4, -0.21, -117.5);
        westWall.receiveShadow = true;
        cityGroup.add(westWall);

        // F. CHUNNAMBAR / ARIYANKUPPAM BACKWATERS LAGOON (open at z=315..505)
        const backwaterGeo = new THREE.PlaneGeometry(795, 190);
        const backwaterMat = new THREE.MeshStandardMaterial({
            color: 0x075985,
            roughness: 0.22,
            metalness: 0.4,
            envMapIntensity: 0.65
        });
        const backwater = new THREE.Mesh(backwaterGeo, backwaterMat);
        backwater.rotation.x = -Math.PI / 2;
        backwater.position.set(-202.5, -0.35, 410);
        backwater.receiveShadow = true;
        cityGroup.add(backwater);

        // G. BHARATHI PARK (White Town Central Sanctuary — staggered Y heights prevent Z-fighting)
        const parkLawnGeo = new THREE.PlaneGeometry(54, 62);
        const parkLawnMat = getStandardMaterial('#15803d', 0.92, 0.0);
        const parkLawn = new THREE.Mesh(parkLawnGeo, parkLawnMat);
        parkLawn.rotation.x = -Math.PI / 2;
        parkLawn.position.set(100, 0.032, -10);
        parkLawn.receiveShadow = true;
        cityGroup.add(parkLawn);

        const pathMat = getStandardMaterial('#cbd5e1', 0.88);
        const pathNS = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 62), pathMat);
        pathNS.rotation.x = -Math.PI / 2;
        pathNS.position.set(100, 0.037, -10);
        pathNS.receiveShadow = true;
        cityGroup.add(pathNS);

        const pathEW = new THREE.Mesh(new THREE.PlaneGeometry(54, 4.0), pathMat);
        pathEW.rotation.x = -Math.PI / 2;
        pathEW.position.set(100, 0.042, -10);
        pathEW.receiveShadow = true;
        cityGroup.add(pathEW);

        const plazaGeo = new THREE.CircleGeometry(8.5, 32);
        const plazaMat = getStandardMaterial('#cbd5e1', 0.85);
        const plaza = new THREE.Mesh(plazaGeo, plazaMat);
        plaza.rotation.x = -Math.PI / 2;
        plaza.position.set(100, 0.048, -10);
        plaza.receiveShadow = true;
        cityGroup.add(plaza);

        // H. PROMENADE SEASIDE CAST-IRON RAILINGS & POSTS
        const railingMat = getStandardMaterial('#1e293b', 0.5, 0.7);
        const railZStart = -270;
        const railZEnd = 270;
        const railX = 170 + 22.8;

        // Long horizontal rail bar
        const railBar = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.15, railZEnd - railZStart), railingMat);
        railBar.position.set(railX, 1.05, 0);
        railBar.castShadow = true;
        cityGroup.add(railBar);

        const lowerRailBar = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.12, railZEnd - railZStart), railingMat);
        lowerRailBar.position.set(railX, 0.55, 0);
        cityGroup.add(lowerRailBar);

        // Vertical posts every 8 meters
        const postGeo = new THREE.BoxGeometry(0.35, 1.15, 0.35);
        for (let rz = railZStart; rz <= railZEnd; rz += 8) {
            const post = new THREE.Mesh(postGeo, railingMat);
            post.position.set(railX, 0.58, rz);
            post.castShadow = true;
            cityGroup.add(post);
        }

        return { colliders };
    }

    // =========================================================================
    // 2. ROAD NORMALIZATION & BUILDER (CURVED SPLINES, CANAL BANKS & BRIDGES)
    // =========================================================================
    const GRAND_CANAL_BRIDGE_Z = [-185, -90, 0, 190];

    function normalizePondicherryRoads(cityData) {
        const roads = cityData.roads || [];
        if (cityData.__canalNormalized) return roads;
        cityData.__canalNormalized = true;

        roads.forEach(r => {
            // Keep canal bank avenues cleanly on solid ground outside stone retaining walls (x=21.6 / 38.4)
            if (r.type === 'canal_bank') {
                if (Math.abs(r.x1 - 39) < 1.5 && Math.abs(r.x2 - 39) < 1.5) {
                    r.x1 = 43.6;
                    r.x2 = 43.6;
                    r.width = 9.6;
                } else if (Math.abs(r.x1 - 21) < 1.5 && Math.abs(r.x2 - 21) < 1.5) {
                    r.x1 = 16.4;
                    r.x2 = 16.4;
                    r.width = 9.6;
                }
            }

            // Trim E-W district stubs ending mid-canal (x=30) back onto canal bank avenues (x=39 / 21)
            const inCanalSpan = Math.min(r.z1, r.z2) > -235 && Math.max(r.z1, r.z2) < 235;
            if (inCanalSpan && (r.axis === 'x' || r.axis === 'diag')) {
                const dx = r.x2 - r.x1;
                if (Math.abs(r.x1 - 30) < 0.25 && r.x2 > 38 && Math.abs(dx) > 0.1) {
                    const t = (39.0 - r.x1) / dx;
                    r.z1 = +(r.z1 + (r.z2 - r.z1) * t).toFixed(2);
                    r.x1 = 39.0;
                } else if (Math.abs(r.x2 - 30) < 0.25 && r.x1 < 22 && Math.abs(dx) > 0.1) {
                    const t = (21.0 - r.x1) / dx;
                    r.z2 = +(r.z1 + (r.z2 - r.z1) * t).toFixed(2);
                    r.x2 = 21.0;
                }
            }
        });

        // Add explicit stone canal crossings aligned between Canal Bank West (21.2) and East (38.8)
        GRAND_CANAL_BRIDGE_Z.forEach((bz, idx) => {
            roads.push({
                id: `grand_canal_bridge_${idx + 1}`,
                name: idx === 2 ? 'Grand Canal Central Bridge' : `Grand Canal Crossing ${idx + 1}`,
                type: 'canal_bridge',
                axis: 'x',
                x1: 20.6,
                z1: bz,
                x2: 39.4,
                z2: bz,
                width: 11.5,
                lanes: 2
            });
        });

        return roads;
    }

    function buildPondicherryRoads(cityGroup, roads) {
        // Shared textures + AmbientCG 1K PBR Normal & Roughness maps
        const sharedRoadTex = createRoadTexture(2, false);
        const sharedHwyTex = createRoadTexture(4, true);
        const sharedPromenadeTex = createPromenadeStoneTexture();

        let texDelayIdx = 0;
        function loadTiledTex(url, rx = 2, ry = 4) {
            const t = new THREE.Texture();
            t.wrapS = THREE.RepeatWrapping;
            t.wrapT = THREE.RepeatWrapping;
            t.repeat.set(rx, ry);
            const delay = 2600 + (texDelayIdx++) * 320;
            setTimeout(() => {
                const applyImg = (srcUrl) => {
                    const img = new Image();
                    img.onload = () => {
                        t.image = img;
                        t.needsUpdate = true;
                    };
                    img.src = srcUrl;
                };
                if (typeof global.__resolveAssetImageSrc === 'function') {
                    global.__resolveAssetImageSrc(url).then(applyImg).catch(() => applyImg(url));
                } else {
                    applyImg(url);
                }
            }, delay);
            return t;
        }

        const asphaltNormal = loadTiledTex('assets/textures/asphalt/Asphalt033_1K-JPG_NormalGL.jpg', 2, 4);
        const asphaltRough = loadTiledTex('assets/textures/asphalt/Asphalt033_1K-JPG_Roughness.jpg', 2, 4);
        const concreteNormal = loadTiledTex('assets/textures/concrete/Concrete049_1K-JPG_NormalGL.jpg', 2, 6);
        const concreteRough = loadTiledTex('assets/textures/concrete/Concrete049_1K-JPG_Roughness.jpg', 2, 6);

        const roadMatNS = new THREE.MeshStandardMaterial({
            map: sharedRoadTex,
            normalMap: asphaltNormal,
            normalScale: new THREE.Vector2(0.7, 0.7),
            roughnessMap: asphaltRough,
            roughness: 0.90,
            metalness: 0.04,
            envMapIntensity: 0.20,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1
        });
        const roadMatEW = new THREE.MeshStandardMaterial({
            map: sharedRoadTex,
            normalMap: asphaltNormal,
            normalScale: new THREE.Vector2(0.7, 0.7),
            roughnessMap: asphaltRough,
            roughness: 0.90,
            metalness: 0.04,
            envMapIntensity: 0.20,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2
        });
        const hwyMat = new THREE.MeshStandardMaterial({
            map: sharedHwyTex,
            normalMap: asphaltNormal,
            normalScale: new THREE.Vector2(0.75, 0.75),
            roughnessMap: asphaltRough,
            roughness: 0.85,
            metalness: 0.06,
            envMapIntensity: 0.22,
            polygonOffset: true,
            polygonOffsetFactor: -3,
            polygonOffsetUnits: -3
        });
        const promMat = new THREE.MeshStandardMaterial({
            map: sharedPromenadeTex,
            normalMap: concreteNormal,
            normalScale: new THREE.Vector2(0.6, 0.6),
            roughnessMap: concreteRough,
            roughness: 0.88,
            metalness: 0.04,
            envMapIntensity: 0.20,
            polygonOffset: true,
            polygonOffsetFactor: -4,
            polygonOffsetUnits: -4
        });
        const barrierMat = getStandardMaterial('#f1f5f9', 0.5, 0.35);
        const canalStoneMat = getStandardMaterial('#cbd5e1', 0.82, 0.08);

        roads.forEach(r => {
            const dx = r.x2 - r.x1;
            const dz = r.z2 - r.z1;
            const length = Math.hypot(dx, dz);
            if (length < 0.1) return;

            const midX = (r.x1 + r.x2) / 2;
            const midZ = (r.z1 + r.z2) / 2;
            const angle = Math.atan2(dx, dz);
            const isEW = Math.abs(dx) > Math.abs(dz);
            const isCanalBridge = r.type === 'canal_bridge';
            const isLargeBridge = r.type === 'bridge' || (!isCanalBridge && r.name && r.name.toLowerCase().includes('bridge'));

            let mat = isEW ? roadMatEW : roadMatNS;
            if (r.type === 'promenade_walk') {
                mat = promMat;
            } else if (r.type === 'highway' || r.type === 'boulevard') {
                mat = hwyMat;
            } else if (isCanalBridge) {
                mat = promMat;
            }

            const geo = new THREE.PlaneGeometry(r.width, length);
            const mesh = new THREE.Mesh(geo, mat);
            mesh.rotation.x = -Math.PI / 2;
            mesh.rotation.z = angle;

            let yPos = isEW ? 0.028 : 0.020;
            if (r.type === 'highway' || r.type === 'boulevard') yPos = isEW ? 0.036 : 0.032;
            if (r.type === 'promenade_walk') yPos = 0.055;
            if (isCanalBridge) yPos = 0.060;
            if (isLargeBridge) yPos = 0.14;
            mesh.position.set(midX, yPos, midZ);
            mesh.receiveShadow = true;
            cityGroup.add(mesh);

            // Stone canal crossing parapets (flush low masonry curbs) or estuary bridge barriers
            if (isCanalBridge) {
                const bOffset = r.width / 2 + 0.3;
                [-1, 1].forEach(side => {
                    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, length), canalStoneMat);
                    wall.position.set(
                        midX + side * Math.cos(angle) * bOffset,
                        yPos + 0.32,
                        midZ - side * Math.sin(angle) * bOffset
                    );
                    wall.rotation.y = angle;
                    wall.castShadow = true;
                    wall.receiveShadow = true;
                    cityGroup.add(wall);
                });
            } else if (isLargeBridge) {
                const bOffset = r.width / 2 + 0.3;
                [-1, 1].forEach(side => {
                    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.1, length), barrierMat);
                    wall.position.set(
                        midX + side * Math.cos(angle) * bOffset,
                        yPos + 0.55,
                        midZ - side * Math.sin(angle) * bOffset
                    );
                    wall.rotation.y = angle;
                    wall.castShadow = true;
                    cityGroup.add(wall);
                });
            }
        });
    }

    // =========================================================================
    // 2B. CUL-DE-SACS & DEAD ENDS BUILDER
    // =========================================================================
    function buildCulDeSacs(cityGroup, culDeSacs, colliders) {
        if (!culDeSacs || !culDeSacs.length) return;

        const asphaltMat = getStandardMaterial('#1e293b', 0.85, 0.05);
        const curbMat = getStandardMaterial('#f59e0b', 0.6, 0.1);
        const postMat = getStandardMaterial('#dc2626', 0.5, 0.4);
        const whiteMat = getStandardMaterial('#f8fafc', 0.5, 0.4);

        culDeSacs.forEach(cds => {
            const group = new THREE.Group();
            group.position.set(cds.x, 0.025, cds.z);

            // Circular turnaround asphalt disc
            const discGeo = new THREE.CircleGeometry(cds.radius, 32);
            const disc = new THREE.Mesh(discGeo, asphaltMat);
            disc.rotation.x = -Math.PI / 2;
            disc.receiveShadow = true;
            group.add(disc);

            // Outer curb border ring
            const ringGeo = new THREE.RingGeometry(cds.radius - 0.6, cds.radius, 32);
            const ring = new THREE.Mesh(ringGeo, curbMat);
            ring.rotation.x = -Math.PI / 2;
            ring.position.y = 0.005;
            group.add(ring);

            // Red & White chevron dead-end barrier warning posts along outer edge
            const postGeo = new THREE.CylinderGeometry(0.25, 0.25, 1.3, 8);
            const postCount = 7;
            for (let i = 0; i < postCount; i++) {
                const ang = -Math.PI * 0.4 + (i / (postCount - 1)) * Math.PI * 0.8;
                const px = Math.cos(ang) * (cds.radius - 0.8);
                const pz = Math.sin(ang) * (cds.radius - 0.8);

                const post = new THREE.Mesh(postGeo, (i % 2 === 0) ? postMat : whiteMat);
                post.position.set(px, 0.65, pz);
                post.castShadow = true;
                group.add(post);

                colliders.push({
                    minX: cds.x + px - 0.6,
                    maxX: cds.x + px + 0.6,
                    minZ: cds.z + pz - 0.6,
                    maxZ: cds.z + pz + 0.6,
                    centerX: cds.x + px,
                    centerZ: cds.z + pz,
                    halfWidth: 0.6,
                    halfDepth: 0.6,
                    height: 2.0
                });
            }

            cityGroup.add(group);
        });
    }

    // =========================================================================
    // 2C. STREET INFRASTRUCTURE & URBAN FURNITURE
    // =========================================================================
    function buildStreetInfrastructure(cityGroup, roads, colliders, lampMaterials) {
        const ironMat = getStandardMaterial('#1e293b', 0.6, 0.6);
        const silverPoleMat = getStandardMaterial('#94a3b8', 0.4, 0.7);
        const woodMat = getStandardMaterial('#78350f', 0.85);
        const hydrantMat = getStandardMaterial('#dc2626', 0.4, 0.3);

        const warmLampMat = new THREE.MeshStandardMaterial({
            color: 0xfffbeb,
            emissive: 0xfef08a,
            emissiveIntensity: 0.2,
            roughness: 0.2
        });
        lampMaterials.push(warmLampMat);

        const highwayLedMat = new THREE.MeshStandardMaterial({
            color: 0xf8fafc,
            emissive: 0xe0f2fe,
            emissiveIntensity: 0.25,
            roughness: 0.1
        });
        lampMaterials.push(highwayLedMat);

        // 1. Vintage French Colonial Street Lamps along Goubert Avenue Promenade
        for (let z = -260; z <= 260; z += 24) {
            const x1 = 170 + 7.5;
            const lampGroup1 = new THREE.Group();
            lampGroup1.position.set(x1, 0, z);

            const post1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 4.4, 8), ironMat);
            post1.position.y = 2.2;
            post1.castShadow = true;
            lampGroup1.add(post1);

            const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.8), ironMat);
            arm1.position.set(0, 4.3, -0.3);
            lampGroup1.add(arm1);

            const lantern1 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.2, 0.5, 6), warmLampMat);
            lantern1.position.set(0, 4.15, -0.6);
            lampGroup1.add(lantern1);

            cityGroup.add(lampGroup1);

            colliders.push({
                minX: x1 - 0.5, maxX: x1 + 0.5,
                minZ: z - 0.5, maxZ: z + 0.5,
                centerX: x1, centerZ: z,
                halfWidth: 0.5, halfDepth: 0.5, height: 4.4
            });

            // Seaside Promenade Benches overlooking the ocean
            if (z % 32 === 0) {
                const bx = 170 + 20.5;
                const benchGroup = new THREE.Group();
                benchGroup.position.set(bx, 0.04, z);

                const seat = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 2.4), woodMat);
                seat.position.y = 0.5;
                seat.castShadow = true;
                benchGroup.add(seat);

                const back = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 2.4), woodMat);
                back.position.set(-0.45, 0.82, 0);
                back.castShadow = true;
                benchGroup.add(back);

                const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.1), ironMat);
                leg1.position.set(0, 0.25, -0.9);
                benchGroup.add(leg1);
                const leg2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.1), ironMat);
                leg2.position.set(0, 0.25, 0.9);
                benchGroup.add(leg2);

                cityGroup.add(benchGroup);

                colliders.push({
                    minX: bx - 0.6, maxX: bx + 0.6,
                    minZ: z - 1.3, maxZ: z + 1.3,
                    centerX: bx, centerZ: z,
                    halfWidth: 0.6, halfDepth: 1.3, height: 1.2
                });
            }
        }

        // 2. Double-Arm Heritage Lamps seated on the stone Grand Canal embankments (clear of bridges & lanes)
        const canalX = 30.0;
        for (let z = -220; z <= 220; z += 35) {
            const nearBridge = GRAND_CANAL_BRIDGE_Z.some(bz => Math.abs(z - bz) < 9.5);
            if (nearBridge) continue;
            [canalX - 8.4, canalX + 8.4].forEach(cx => {
                const lamp = new THREE.Group();
                lamp.position.set(cx, 0, z);

                const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 5.0, 8), ironMat);
                post.position.y = 2.5;
                post.castShadow = true;
                lamp.add(post);

                const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), warmLampMat);
                head.position.y = 5.1;
                lamp.add(head);

                cityGroup.add(lamp);

                colliders.push({
                    minX: cx - 0.5, maxX: cx + 0.5,
                    minZ: z - 0.5, maxZ: z + 0.5,
                    centerX: cx, centerZ: z,
                    halfWidth: 0.5, halfDepth: 0.5, height: 5.0
                });
            });
        }

        // 3. Tall Curved Highway LED Poles along ECR and Cuddalore Highway
        const highwayLampNodes = [
            [130, -310], [80, -360], [10, -410], [-60, -450], [-140, -485],
            [120, 290], [60, 340], [-30, 390], [-110, 440], [-190, 485]
        ];
        highwayLampNodes.forEach(([hx, hz]) => {
            const hwyPole = new THREE.Group();
            hwyPole.position.set(hx, 0, hz);

            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 7.5, 8), silverPoleMat);
            pole.position.y = 3.75;
            pole.castShadow = true;
            hwyPole.add(pole);

            const arm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 2.2), silverPoleMat);
            arm.position.set(0, 7.3, 1.0);
            hwyPole.add(arm);

            const led = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.8), highwayLedMat);
            led.position.set(0, 7.15, 1.9);
            hwyPole.add(led);

            cityGroup.add(hwyPole);

            colliders.push({
                minX: hx - 0.6, maxX: hx + 0.6,
                minZ: hz - 0.6, maxZ: hz + 0.6,
                centerX: hx, centerZ: hz,
                halfWidth: 0.6, halfDepth: 0.6, height: 7.5
            });
        });

        // 4. Fire Hydrants at Road Intersections
        const hydrantCoords = [
            [136, -90], [102, 0], [68, 90], [-75, -50], [-35, 70], [0, -120],
            [136, 140], [-75, 130], [170, -140], [170, 140]
        ];
        hydrantCoords.forEach(([hx, hz]) => {
            const hyd = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.75, 8), hydrantMat);
            hyd.position.set(hx + 3.0, 0.38, hz + 3.0);
            hyd.castShadow = true;
            cityGroup.add(hyd);

            colliders.push({
                minX: hx + 2.6, maxX: hx + 3.4,
                minZ: hz + 2.6, maxZ: hz + 3.4,
                centerX: hx + 3.0, centerZ: hz + 3.0,
                halfWidth: 0.4, halfDepth: 0.4, height: 1.0
            });
        });
    }

    // =========================================================================
    // 3. ARCHITECTURE & BUILDINGS BUILDER (70% OF ELEMENTS)
    // =========================================================================
    function buildPondicherryBuildings(cityGroup, buildings, colliders) {
        const whiteTrimMat = getStandardMaterial('#ffffff', 0.6);
        const glassMat = getStandardMaterial('#0f172a', 0.2, 0.8);
        const darkWoodMat = getStandardMaterial('#78350f', 0.8);

        buildings.forEach(b => {
            const group = new THREE.Group();
            group.position.set(b.x, b.y || 0, b.z);
            group.rotation.y = ((b.rotation || 0) * Math.PI) / 180;

            const w = b.width;
            const h = b.height;
            const d = b.depth;
            const bodyMat = getStandardMaterial(b.color || '#eab308');
            const trimMat = getStandardMaterial(b.trimColor || '#ffffff');
            const roofMat = getStandardMaterial(b.roofColor || '#b45309');

            // --- BUILD BY ARCHITECTURAL TYPE ---
            if (b.type === 'old_lighthouse') {
                // Tapered White Stone Tower
                const towerGeo = new THREE.CylinderGeometry(2.8, 4.2, h - 5, 16);
                const tower = new THREE.Mesh(towerGeo, bodyMat);
                tower.position.y = (h - 5) / 2;
                tower.castShadow = true;
                tower.receiveShadow = true;
                group.add(tower);

                // Gallery balcony
                const gallery = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.0, 0.8, 16), trimMat);
                gallery.position.y = h - 5 + 0.4;
                gallery.castShadow = true;
                group.add(gallery);

                // Lantern room with glass
                const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 3.2, 12), glassMat);
                lantern.position.y = h - 3;
                group.add(lantern);

                // Red Dome roof
                const dome = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), roofMat);
                dome.position.y = h - 1.4;
                dome.castShadow = true;
                group.add(dome);

            } else if (b.type === 'aayi_mandapam') {
                // Neoclassical Greco-Roman Pavilion
                const base = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, d), bodyMat);
                base.position.y = 0.6;
                base.receiveShadow = true;
                group.add(base);

                // 4 Classical Portico Arches / Pillars
                const colGeo = new THREE.CylinderGeometry(0.55, 0.65, h - 5, 12);
                const colOffsets = [
                    [-w/2.8, -d/2.8], [w/2.8, -d/2.8],
                    [-w/2.8, d/2.8], [w/2.8, d/2.8]
                ];
                colOffsets.forEach(([cx, cz]) => {
                    const col = new THREE.Mesh(colGeo, trimMat);
                    col.position.set(cx, (h - 5)/2 + 1.2, cz);
                    col.castShadow = true;
                    group.add(col);
                });

                // Classical Entablature Architrave
                const entablature = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 1.2, d * 0.9), trimMat);
                entablature.position.y = h - 3.2;
                entablature.castShadow = true;
                group.add(entablature);

                // Central White Hemisphere Dome
                const dome = new THREE.Mesh(new THREE.SphereGeometry(w * 0.35, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), bodyMat);
                dome.position.y = h - 2.6;
                dome.castShadow = true;
                group.add(dome);

            } else if (b.type === 'gandhi_memorial') {
                // Podium Base
                const base = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, d), bodyMat);
                base.position.y = 0.7;
                base.receiveShadow = true;
                group.add(base);

                // 8 Monolithic Granite Carved Pillars
                const pColGeo = new THREE.CylinderGeometry(0.4, 0.5, h - 3, 10);
                const pillarMat = getStandardMaterial('#475569', 0.85);
                for (let i = 0; i < 8; i++) {
                    const ang = (i / 8) * Math.PI * 2;
                    const px = Math.cos(ang) * (w * 0.38);
                    const pz = Math.sin(ang) * (d * 0.38);
                    const col = new THREE.Mesh(pColGeo, pillarMat);
                    col.position.set(px, (h - 3)/2 + 1.4, pz);
                    col.castShadow = true;
                    group.add(col);
                }

                // Center Statue Pedestal
                const ped = new THREE.Mesh(new THREE.BoxGeometry(3.0, 3.5, 3.0), trimMat);
                ped.position.y = 3.15;
                group.add(ped);

            } else if (b.type === 'french_war_memorial') {
                // Stepped base
                const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.8, d), trimMat);
                base.position.y = 0.4;
                group.add(base);

                // Tapered ceremonial obelisk
                const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.6, h - 2, 4), bodyMat);
                obelisk.position.y = (h - 2)/2 + 0.8;
                obelisk.rotation.y = Math.PI / 4;
                obelisk.castShadow = true;
                group.add(obelisk);

            } else if (b.type === 'tamil_house') {
                // Main residential body
                const bodyH = h * 0.65;
                const mainBody = new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, d), bodyMat);
                mainBody.position.y = bodyH / 2;
                mainBody.castShadow = true;
                mainBody.receiveShadow = true;
                group.add(mainBody);

                // Traditional Front Thinnai (Raised Veranda Platform)
                const thinnaiH = 0.45;
                const thinnaiD = 2.4;
                const thinnaiPlatform = new THREE.Mesh(new THREE.BoxGeometry(w, thinnaiH, thinnaiD), darkWoodMat);
                thinnaiPlatform.position.set(0, thinnaiH / 2, d/2 + thinnaiD/2 - 0.2);
                group.add(thinnaiPlatform);

                // 4 Carved Wooden Pillars supporting veranda awning
                const vColGeo = new THREE.CylinderGeometry(0.18, 0.22, bodyH - thinnaiH, 8);
                const colSpacing = w / 4;
                for (let c = -1.5; c <= 1.5; c += 1) {
                    const pillar = new THREE.Mesh(vColGeo, darkWoodMat);
                    pillar.position.set(c * colSpacing, (bodyH + thinnaiH) / 2, d/2 + thinnaiD - 0.3);
                    pillar.castShadow = true;
                    group.add(pillar);
                }

                // Steep Pitch Mangalore Terracotta Clay Tile Roof
                const roofH = h - bodyH;
                const roofGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.72, roofH, 4);
                const roof = new THREE.Mesh(roofGeo, roofMat);
                roof.position.y = bodyH + roofH / 2;
                roof.rotation.y = Math.PI / 4;
                roof.scale.set(w / Math.max(w, d), 1, (d + thinnaiD) / Math.max(w, d));
                roof.castShadow = true;
                group.add(roof);

            } else if (b.type === 'french_cafe') {
                // Cafe Ground Body
                const mainBody = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
                mainBody.position.y = h / 2;
                mainBody.castShadow = true;
                mainBody.receiveShadow = true;
                group.add(mainBody);

                // White horizontal decorative cornice
                const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.4, d + 0.4), trimMat);
                cornice.position.y = h - 0.2;
                group.add(cornice);

                // Front Striped Terrace Awning
                const awningW = w * 0.85;
                const awningD = 2.8;
                const awningMat = getStandardMaterial('#dc2626', 0.6);
                const awning = new THREE.Mesh(new THREE.PlaneGeometry(awningW, awningD), awningMat);
                awning.position.set(0, h * 0.52, d/2 + awningD/2 * 0.8);
                awning.rotation.x = Math.PI / 6;
                group.add(awning);

            } else {
                // FRENCH VILLA & SUBURBAN RESIDENCES (Iconic White Town Colonial Architecture)
                const mainBody = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
                mainBody.position.y = h / 2;
                mainBody.castShadow = true;
                mainBody.receiveShadow = true;
                group.add(mainBody);

                // White Decorative Cornice Band (Separating stories)
                const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.35, d + 0.3), trimMat);
                cornice.position.y = h * 0.52;
                group.add(cornice);

                // Top Roof Trim / Parapet
                if (b.roofType === 'terracotta_pitched') {
                    // Pitched terracotta roof cap
                    const roofH = 2.4;
                    const roofGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.72, roofH, 4);
                    const roof = new THREE.Mesh(roofGeo, roofMat);
                    roof.position.y = h + roofH / 2;
                    roof.rotation.y = Math.PI / 4;
                    roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
                    roof.castShadow = true;
                    group.add(roof);
                } else {
                    // Flat roof with white balustrade perimeter
                    const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.8, d + 0.2), trimMat);
                    parapet.position.y = h + 0.4;
                    parapet.castShadow = true;
                    group.add(parapet);
                }

                // Front Arched Colonial Doorway Accents
                const door = new THREE.Mesh(new THREE.BoxGeometry(w * 0.24, h * 0.35, 0.3), darkWoodMat);
                door.position.set(0, (h * 0.35)/2, d/2 + 0.12);
                group.add(door);
            }

            cityGroup.add(group);

            // Add AABB collider for physical collision
            const halfW = (b.rotation % 180 === 0) ? (w / 2) : (d / 2);
            const halfD = (b.rotation % 180 === 0) ? (d / 2) : (w / 2);
            colliders.push({
                minX: b.x - halfW,
                maxX: b.x + halfW,
                minZ: b.z - halfD,
                maxZ: b.z + halfD,
                centerX: b.x,
                centerZ: b.z,
                halfWidth: halfW,
                halfDepth: halfD,
                height: h
            });
        });
    }

    // =========================================================================
    // 4. NATURE & PROPS BUILDER (30% OF ELEMENTS)
    // =========================================================================
    function buildPondicherryNature(cityGroup, props, colliders) {
        const palmTrunkMat = getStandardMaterial('#78533b', 0.85);
        const palmFrondMat = getStandardMaterial('#16a34a', 0.65);
        const coconutMat = getStandardMaterial('#713f12', 0.8);
        const treeTrunkMat = getStandardMaterial('#573c24', 0.9);
        const tropicalFoliageMat1 = getStandardMaterial('#15803d', 0.8);
        const tropicalFoliageMat2 = getStandardMaterial('#166534', 0.8);
        const pineNeedleMat = getStandardMaterial('#14532d', 0.75);

        // Pre-shared Geometries for high performance
        const palmFrondGeo = new THREE.PlaneGeometry(1.2, 4.2);
        palmFrondGeo.rotateX(-Math.PI / 3);

        props.forEach(p => {
            const group = new THREE.Group();
            group.position.set(p.x, p.y || 0, p.z);
            group.rotation.y = ((p.rotation || 0) * Math.PI) / 180;
            const s = p.scale || 1.0;
            const h = (p.height || 9.0) * s;

            if (p.type === 'coconut_palm') {
                // Curved segmented trunk
                const trunkGeo = new THREE.CylinderGeometry(0.24 * s, 0.38 * s, h, 8);
                const trunk = new THREE.Mesh(trunkGeo, palmTrunkMat);
                trunk.position.set(0.25 * s, h / 2, 0);
                trunk.rotation.z = 0.06;
                trunk.castShadow = true;
                group.add(trunk);

                // Crown of 8 Radial Drooping Palm Fronds
                const crown = new THREE.Group();
                crown.position.set(0.4 * s, h - 0.2, 0);
                for (let i = 0; i < 8; i++) {
                    const ang = (i / 8) * Math.PI * 2;
                    const frond = new THREE.Mesh(palmFrondGeo, palmFrondMat);
                    frond.scale.set(s, s, s);
                    frond.rotation.y = ang;
                    frond.castShadow = true;
                    crown.add(frond);
                }

                // Coconuts
                const nutGeo = new THREE.SphereGeometry(0.25 * s, 6, 6);
                for (let n = 0; n < 3; n++) {
                    const nut = new THREE.Mesh(nutGeo, coconutMat);
                    nut.position.set(Math.cos(n * 2.1) * 0.4 * s, -0.3 * s, Math.sin(n * 2.1) * 0.4 * s);
                    crown.add(nut);
                }
                group.add(crown);

                // Trunk collider
                colliders.push({
                    minX: p.x - 0.5, maxX: p.x + 0.5,
                    minZ: p.z - 0.5, maxZ: p.z + 0.5,
                    centerX: p.x, centerZ: p.z,
                    halfWidth: 0.5, halfDepth: 0.5, height: 3.5
                });

            } else if (p.type === 'casuarina_tree') {
                // Tall coastal needle pine
                const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.35 * s, h * 0.4, 8), treeTrunkMat);
                trunk.position.y = (h * 0.4) / 2;
                trunk.castShadow = true;
                group.add(trunk);

                // 3 Tiered Conical Needle Canopies
                for (let tier = 0; tier < 3; tier++) {
                    const tierH = h * 0.35;
                    const tierR = (2.2 - tier * 0.45) * s;
                    const cone = new THREE.Mesh(new THREE.ConeGeometry(tierR, tierH, 8), pineNeedleMat);
                    cone.position.y = h * 0.3 + tier * (h * 0.25);
                    cone.castShadow = true;
                    group.add(cone);
                }

                colliders.push({
                    minX: p.x - 0.5, maxX: p.x + 0.5,
                    minZ: p.z - 0.5, maxZ: p.z + 0.5,
                    centerX: p.x, centerZ: p.z,
                    halfWidth: 0.5, halfDepth: 0.5, height: 3.5
                });

            } else if (p.type === 'flowering_bush') {
                // Vibrant Bougainvillea Shrub (Magenta, Scarlet, Coral)
                const flowerColors = ['#e11d48', '#dc2626', '#f97316', '#db2777'];
                const flowerMat = getStandardMaterial(flowerColors[Math.floor(Math.random() * flowerColors.length)], 0.7);

                const baseGeo = new THREE.DodecahedronGeometry(1.4 * s, 0);
                const bush = new THREE.Mesh(baseGeo, tropicalFoliageMat1);
                bush.position.y = 1.0 * s;
                bush.castShadow = true;
                group.add(bush);

                const flowerGeo = new THREE.DodecahedronGeometry(0.9 * s, 0);
                const flowers = new THREE.Mesh(flowerGeo, flowerMat);
                flowers.position.set(0.2 * s, 1.4 * s, 0.1 * s);
                flowers.castShadow = true;
                group.add(flowers);

            } else if (p.type === 'mangrove_cluster') {
                // Mangrove prop roots and umbrella canopy
                const rootMat = getStandardMaterial('#3d2817', 0.9);
                for (let r = 0; r < 5; r++) {
                    const ang = (r / 5) * Math.PI * 2;
                    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 2.2 * s, 6), rootMat);
                    root.position.set(Math.cos(ang) * 0.7 * s, 0.9 * s, Math.sin(ang) * 0.7 * s);
                    root.rotation.z = Math.sin(ang) * 0.25;
                    group.add(root);
                }
                const canopy = new THREE.Mesh(new THREE.SphereGeometry(2.2 * s, 8, 8), tropicalFoliageMat2);
                canopy.position.y = 2.5 * s;
                canopy.scale.set(1.4, 0.7, 1.4);
                canopy.castShadow = true;
                group.add(canopy);

            } else {
                // TROPICAL SHADE TREE (Banyan / Neem)
                const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * s, 0.55 * s, h * 0.45, 8), treeTrunkMat);
                trunk.position.y = (h * 0.45) / 2;
                trunk.castShadow = true;
                group.add(trunk);

                // Multi-cluster Organic Foliage Canopy
                const f1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4 * s, 1), tropicalFoliageMat1);
                f1.position.set(0, h * 0.65, 0);
                f1.castShadow = true;
                group.add(f1);

                const f2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.8 * s, 1), tropicalFoliageMat2);
                f2.position.set(1.2 * s, h * 0.75, 0.4 * s);
                f2.castShadow = true;
                group.add(f2);

                const f3 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6 * s, 1), tropicalFoliageMat1);
                f3.position.set(-1.0 * s, h * 0.7, -0.6 * s);
                f3.castShadow = true;
                group.add(f3);

                colliders.push({
                    minX: p.x - 0.6, maxX: p.x + 0.6,
                    minZ: p.z - 0.6, maxZ: p.z + 0.6,
                    centerX: p.x, centerZ: p.z,
                    halfWidth: 0.6, halfDepth: 0.6, height: 3.5
                });
            }

            cityGroup.add(group);
        });
    }

    // =========================================================================
    // 5. DATA RESOLUTION (HTTP FETCH WITH ZERO-CORS OFFLINE JS FALLBACK)
    // =========================================================================
    async function resolveCityData(options = {}) {
        if (options.data) return options.data;

        const mapUrl = options.mapUrl || 'assets/city_map_data.json';
        try {
            const res = await fetch(mapUrl);
            if (res.ok) return await res.json();
        } catch (fetchErr) {
            console.warn(`[GTACityMap] fetch('${mapUrl}') failed:`, fetchErr.message);
        }

        if (global.GTA_CITY_MAP_DATA) {
            console.info('[GTACityMap] Using offline bundle window.GTA_CITY_MAP_DATA (Pondicherry).');
            return global.GTA_CITY_MAP_DATA;
        }

        throw new Error(`Unable to load city map data from '${mapUrl}'.`);
    }

    // =========================================================================
    // 6. MASTER MAP LOADER
    // =========================================================================
    async function loadUniqueGLBsQueued(gltfLoader, urls, concurrency = 3) {
        const unique = [...new Set(urls.filter(Boolean))];
        let idx = 0;
        const worker = async () => {
            while (idx < unique.length) {
                const u = unique[idx++];
                try { await loadGLBCached(gltfLoader, u); } catch (e) {}
            }
        };
        const workers = [];
        for (let i = 0; i < Math.min(concurrency, unique.length); i++) {
            workers.push(worker());
        }
        await Promise.all(workers);
    }

    function buildAvengersMetroMap(cityGroup, metroData, colliders, streetLampMaterials) {
        // 1. Urban Asphalt Mainland (-1612..188, East coast open at Seawall; cutouts keep Stark B1 Ramp & Lift Shaft open!)
        const mainlandMat = getStandardMaterial('#1e293b', 0.94, 0.04);
        const mainlandShape = new THREE.Shape();
        mainlandShape.moveTo(-1612, -1100);
        mainlandShape.lineTo(188, -1100);
        mainlandShape.lineTo(188, 1100);
        mainlandShape.lineTo(-1612, 1100);
        mainlandShape.closePath();

        // Exclude Stark Tower B1 Footprint so underground B1 & Stairwell 1 stay completely open beneath plaza (sy = -worldZ)
        const baseCutouts = [
            { minX: -22.2, maxX: 22.2, minZ: -48.8, maxZ: -23.2 }
        ];
        baseCutouts.forEach(c => {
            const h = new THREE.Path();
            const sy1 = -c.maxZ, sy2 = -c.minZ;
            h.moveTo(c.minX, sy1);
            h.lineTo(c.minX, sy2);
            h.lineTo(c.maxX, sy2);
            h.lineTo(c.maxX, sy1);
            h.closePath();
            mainlandShape.holes.push(h);
        });
        const mainland = new THREE.Mesh(new THREE.ShapeGeometry(mainlandShape), mainlandMat);
        mainland.rotation.x = -Math.PI / 2;
        mainland.position.set(0, -0.02, 0);
        mainland.receiveShadow = true;
        cityGroup.add(mainland);

        // 2. Waterfront Golden Sandy Shoreline (x=188..224) + Coastal Breakwater Boulders
        const beach = new THREE.Mesh(new THREE.PlaneGeometry(36, 1100), getStandardMaterial('#c4a46b', 0.96, 0.0));
        beach.rotation.x = -Math.PI / 2;
        beach.position.set(206, -0.04, 0);
        beach.receiveShadow = true;
        cityGroup.add(beach);

        const rockMat = getStandardMaterial('#334155', 0.92, 0.05);
        const rockGeo = new THREE.DodecahedronGeometry(2.2, 0);
        for (let rz = -360; rz <= 360; rz += 26) {
            if (rz > 38 && rz < 66) continue; // Keep Harbor Pier channel clear!
            const rx = 200 + Math.sin(rz * 0.06) * 3.5;
            const rock = new THREE.Mesh(rockGeo, rockMat);
            rock.position.set(rx, 0.35, rz);
            rock.rotation.set(rz * 0.1, rz * 0.2, 0);
            rock.scale.set(1.3, 0.75, 1.3);
            rock.castShadow = true;
            rock.receiveShadow = true;
            cityGroup.add(rock);
            colliders.push({ minX: rx - 2.4, maxX: rx + 2.4, minZ: rz - 2.4, maxZ: rz + 2.4, minY: -1.5, height: 2.1 });
        }

        // 3. Bayfront Harbor Pier (x=188..252, z=44..60 extending East over water)
        const deckMat = getStandardMaterial('#64748b', 0.85, 0.08);
        const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(64, 0.7, 15), deckMat);
        pierDeck.position.set(220, 0.55, 52);
        pierDeck.castShadow = true;
        pierDeck.receiveShadow = true;
        cityGroup.add(pierDeck);
        const pilingMat = getStandardMaterial('#334155', 0.85, 0.15);
        for (let px = 194; px <= 248; px += 12) {
            [-6.4, 6.4].forEach(pz => {
                const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 3.2, 8), pilingMat);
                pile.position.set(px, -0.85, 52 + pz);
                cityGroup.add(pile);
            });
        }
        colliders.push({ minX: 188, maxX: 252, minZ: 44.5, maxZ: 59.5, minY: -2.0, height: 0.92 });

        // 4. Seawall Cast-Iron Railing along Promenade (x=188.2, leaving Pier access z=44..60 open!)
        const railMat = getStandardMaterial('#1e293b', 0.48, 0.72);
        const rPostGeo = new THREE.BoxGeometry(0.32, 1.15, 0.32);
        [
            { z1: -260, z2: 44.0 },
            { z1: 60.0, z2: 260 }
        ].forEach(seg => {
            const len = seg.z2 - seg.z1;
            const cz = (seg.z1 + seg.z2) / 2;
            const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, len), railMat);
            topBar.position.set(188.2, 1.05, cz);
            const lowBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, len), railMat);
            lowBar.position.set(188.2, 0.55, cz);
            cityGroup.add(topBar, lowBar);
            colliders.push({ minX: 187.85, maxX: 188.55, minZ: seg.z1, maxZ: seg.z2, minY: 0, height: 1.4 });
        });
        for (let rz = -256; rz <= 256; rz += 8) {
            if (rz > 44.0 && rz < 60.0) continue;
            const p = new THREE.Mesh(rPostGeo, railMat);
            p.position.set(188.2, 0.58, rz);
            p.castShadow = true;
            cityGroup.add(p);
        }

        // 5. Concrete City-Block Sidewalk Pads (y=0.042 cleanly above streets, preserving holes under Stark B1 Pit)
        const padMat = new THREE.MeshStandardMaterial({
            color: 0x475569,
            roughness: 0.90,
            metalness: 0.04,
            envMapIntensity: 0.16,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1
        });
        (metroData.sidewalkPads || []).forEach(pad => {
            let padGeo;
            if (pad.cutouts && pad.cutouts.length) {
                const hw = pad.w / 2, hd = pad.d / 2;
                const ps = new THREE.Shape();
                ps.moveTo(-hw, -hd);
                ps.lineTo(hw, -hd);
                ps.lineTo(hw, hd);
                ps.lineTo(-hw, hd);
                ps.closePath();
                pad.cutouts.forEach(c => {
                    const hx1 = c.minX - pad.x;
                    const hx2 = c.maxX - pad.x;
                    const hy1 = pad.z - c.maxZ;
                    const hy2 = pad.z - c.minZ;
                    const hp = new THREE.Path();
                    hp.moveTo(hx1, hy1);
                    hp.lineTo(hx1, hy2);
                    hp.lineTo(hx2, hy2);
                    hp.lineTo(hx2, hy1);
                    hp.closePath();
                    ps.holes.push(hp);
                });
                padGeo = new THREE.ShapeGeometry(ps);
            } else {
                padGeo = new THREE.PlaneGeometry(pad.w, pad.d);
            }
            const m = new THREE.Mesh(padGeo, padMat);
            m.rotation.x = -Math.PI / 2;
            m.position.set(pad.x, 0.042, pad.z);
            m.receiveShadow = true;
            cityGroup.add(m);
        });

        // 6. Central Stark Memorial Park & Illuminated Plaza Fountain (x=0, z=42)
        const park = metroData.parkPlaza;
        if (park) {
            const lawn = new THREE.Mesh(new THREE.PlaneGeometry(park.w, park.d), getStandardMaterial('#15803d', 0.92, 0.0));
            lawn.rotation.x = -Math.PI / 2;
            lawn.position.set(park.x, 0.048, park.z);
            lawn.receiveShadow = true;
            cityGroup.add(lawn);

            const pathMat = getStandardMaterial('#cbd5e1', 0.85, 0.05);
            const pathNS = new THREE.Mesh(new THREE.PlaneGeometry(6.5, park.d), pathMat);
            pathNS.rotation.x = -Math.PI / 2;
            pathNS.position.set(park.x, 0.053, park.z);
            pathNS.receiveShadow = true;
            cityGroup.add(pathNS);

            const pathEW = new THREE.Mesh(new THREE.PlaneGeometry(park.w, 6.5), pathMat);
            pathEW.rotation.x = -Math.PI / 2;
            pathEW.position.set(park.x, 0.056, park.z);
            pathEW.receiveShadow = true;
            cityGroup.add(pathEW);

            // Central Reflective Plaza Ring & Arc Monument
            const plazaDisc = new THREE.Mesh(new THREE.CircleGeometry(10.5, 32), pathMat);
            plazaDisc.rotation.x = -Math.PI / 2;
            plazaDisc.position.set(park.x, 0.060, park.z);
            plazaDisc.receiveShadow = true;
            cityGroup.add(plazaDisc);

            const basin = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.0, 0.55, 24), getStandardMaterial('#334155', 0.75, 0.18));
            basin.position.set(park.x, 0.28, park.z);
            cityGroup.add(basin);

            const waterDisc = new THREE.Mesh(
                new THREE.CircleGeometry(5.1, 24),
                new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.16, metalness: 0.5, envMapIntensity: 0.8 })
            );
            waterDisc.rotation.x = -Math.PI / 2;
            waterDisc.position.set(park.x, 0.57, park.z);
            cityGroup.add(waterDisc);

            const arcSpire = new THREE.Mesh(
                new THREE.OctahedronGeometry(1.4, 0),
                new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x00e5ff, emissiveIntensity: 1.5, roughness: 0.2 })
            );
            arcSpire.position.set(park.x, 2.2, park.z);
            cityGroup.add(arcSpire);
            colliders.push({ minX: park.x - 5.8, maxX: park.x + 5.8, minZ: park.z - 5.8, maxZ: park.z + 5.8, height: 3.4 });
        }

        // 7. Connected Midtown Roads + Clean Crosswalk Intersection Pads
        buildPondicherryRoads(cityGroup, metroData.roads || []);
        if (metroData.intersections && metroData.intersections.length) {
            const boxAsphaltMat = getStandardMaterial('#1c2432', 0.88, 0.04);
            const zebraMat = getStandardMaterial('#e2e8f0', 0.72, 0.05);
            metroData.intersections.forEach(ix => {
                const pad = new THREE.Mesh(new THREE.PlaneGeometry(ix.w, ix.d), boxAsphaltMat);
                pad.rotation.x = -Math.PI / 2;
                pad.position.set(ix.x, 0.0385, ix.z);
                pad.receiveShadow = true;
                cityGroup.add(pad);

                // Subtle N/S/E/W crosswalk stop bars near Stark Plaza
                if (Math.hypot(ix.x, ix.z) < 150) {
                    [-1, 1].forEach(side => {
                        for (let s = -4.5; s <= 4.5; s += 2.25) {
                            const barEW = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.2), zebraMat);
                            barEW.rotation.x = -Math.PI / 2;
                            barEW.position.set(ix.x + s, 0.040, ix.z + side * (ix.d * 0.48));
                            cityGroup.add(barEW);

                            const barNS = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.95), zebraMat);
                            barNS.rotation.x = -Math.PI / 2;
                            barNS.position.set(ix.x + side * (ix.w * 0.48), 0.040, ix.z + s);
                            cityGroup.add(barNS);
                        }
                    });
                }
            });
        }

        // 8. Sidewalk Street Lamps placed cleanly on block corners & waterfront walkway (never inside driving lanes)
        const poleMat = getStandardMaterial('#1e293b', 0.45, 0.65);
        const lampGlowMat = new THREE.MeshStandardMaterial({
            color: 0xfffbeb,
            emissive: 0xfde68a,
            emissiveIntensity: 0.25,
            roughness: 0.25
        });
        streetLampMaterials.push(lampGlowMat);

        const lampSpots = [];
        [-119, -51, -33, 33, 51, 102, 157].forEach(lx => {
            [-168, -92, -9, 9, 92, 168].forEach(lz => lampSpots.push([lx, lz]));
        });
        for (let z = -220; z <= 220; z += 44) {
            lampSpots.push([186.5, z]);
        }
        lampSpots.forEach(([lx, lz]) => {
            const g = new THREE.Group();
            g.position.set(lx, 0, lz);
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 5.4, 8), poleMat);
            post.position.y = 2.7;
            post.castShadow = true;
            const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), lampGlowMat);
            head.position.y = 5.5;
            g.add(post, head);
            cityGroup.add(g);
            colliders.push({ minX: lx - 0.35, maxX: lx + 0.35, minZ: lz - 0.35, maxZ: lz + 0.35, minY: 0, height: 5.8 });
        });

        // 9. Pure V3 MCU Avengers Tower Landmark (zero old-tower remnants)
        let starkTower = null;
        if (global.AvengersTowerV3 && metroData.starkTower) {
            const st = metroData.starkTower;
            const tTower0 = performance.now();
            starkTower = global.AvengersTowerV3.buildAvengersTower({
                position: { x: st.x, y: st.y, z: st.z },
                scale: st.scale || 0.72,
                rotY: st.rotY || 0,
                night: false
            });
            if (window.__bootMarks) window.__bootMarks.starkTowerMs = Math.round(performance.now() - tTower0);
            cityGroup.add(starkTower.group);

            if (Array.isArray(starkTower.colliders) && starkTower.colliders.length) {
                starkTower.colliders.forEach(c => colliders.push(c));
            } else {
                const sc = st.scale || 0.72;
                colliders.push({
                    minX: st.x - 21.6 * (sc / 0.72), maxX: st.x + 21.6 * (sc / 0.72),
                    minZ: st.z - 13.0 * (sc / 0.72), maxZ: st.z + 13.0 * (sc / 0.72),
                    height: 228.5 * sc
                });
            }
        }
        return starkTower;
    }

    async function loadCityMap(scene, gltfLoader, options = {}) {
        const loadParked = options.loadParkedVehicles !== false;
        const maxParked = options.maxParkedVehicles || 28;
        const onProgress = typeof options.onProgress === 'function' ? options.onProgress : () => {};
        const useAvengersMetro = options.mapType === 'avengers_metro' || (!options.mapType && !!global.AVENGERS_METRO_DATA);

        const cityGroup = new THREE.Group();
        scene.add(cityGroup);

        let cityData;
        const colliders = [];
        const streetLampMaterials = [];
        let starkTower = null;

        if (useAvengersMetro && global.AVENGERS_METRO_DATA) {
            cityData = global.AVENGERS_METRO_DATA;
            cityGroup.name = 'Avengers_Metro_Map';
            starkTower = buildAvengersMetroMap(cityGroup, cityData, colliders, streetLampMaterials);

            // Instantiate procedural Manhattan glass & steel skyscrapers + walkable rooftops/helipads immediately
            if (global.MetroSkyscrapers && cityData.skyscrapers && cityData.skyscrapers.length) {
                global.MetroSkyscrapers.buildSkyscrapers(cityGroup, cityData.skyscrapers, colliders);
            }

            // Stream modular GLB skyscrapers & park trees cleanly in background so game boots under 10s!
            const streamMetroSecondaryGLBs = () => {
                const urls = [
                    ...(cityData.glbBuildings || []).map(b => b.model),
                    ...(cityData.props || []).map(p => p.model)
                ];
                loadUniqueGLBsQueued(gltfLoader, urls, 2).then(async () => {
                    const bldgs = cityData.glbBuildings || [];
                    for (let i = 0; i < bldgs.length; i++) {
                        const b = bldgs[i];
                        try {
                            const mesh = await loadGLBCached(gltfLoader, b.model);
                            mesh.updateMatrixWorld(true);
                            const rawBox = new THREE.Box3().setFromObject(mesh);
                            const rawSz = rawBox.getSize(new THREE.Vector3());
                            mesh.scale.set(b.targetW / (rawSz.x || 1), b.targetH / (rawSz.y || 1), b.targetD / (rawSz.z || 1));
                            mesh.rotation.y = b.rotY || 0;
                            mesh.updateMatrixWorld(true);
                            const sb = new THREE.Box3().setFromObject(mesh);
                            const c = sb.getCenter(new THREE.Vector3());
                            mesh.position.set(b.x - (c.x - mesh.position.x), 0.042 - sb.min.y, b.z - (c.z - mesh.position.z));
                            const nearPlaza = Math.hypot(b.x, b.z) < 115;
                            mesh.traverse(n => {
                                if (n.isMesh) {
                                    n.castShadow = nearPlaza;
                                    n.receiveShadow = true;
                                    if (n.material) n.material.envMapIntensity = 0.28;
                                }
                            });
                            mesh.matrixAutoUpdate = false;
                            mesh.updateMatrix();
                            cityGroup.add(mesh);
                            mesh.updateMatrixWorld(true);
                            const wb = new THREE.Box3().setFromObject(mesh);
                            colliders.push({ minX: wb.min.x, maxX: wb.max.x, minZ: wb.min.z, maxZ: wb.max.z, height: wb.max.y });
                        } catch (err) {}
                    }

                    const props = cityData.props || [];
                    for (let i = 0; i < props.length; i++) {
                        const p = props[i];
                        try {
                            const mesh = await loadGLBCached(gltfLoader, p.model);
                            mesh.scale.setScalar(p.scale || 3.2);
                            mesh.rotation.y = (i * 1.1) % (Math.PI * 2);
                            mesh.updateMatrixWorld(true);
                            const sb = new THREE.Box3().setFromObject(mesh);
                            mesh.position.set(p.x, 0.042 - sb.min.y, p.z);
                            mesh.traverse(n => {
                                if (n.isMesh) {
                                    n.castShadow = false;
                                    n.receiveShadow = false;
                                    if (n.material) n.material.envMapIntensity = 0.22;
                                }
                            });
                            cityGroup.add(mesh);
                            const treeW = Math.max(0.5, sb.max.x - sb.min.x);
                            const trunkR = THREE.MathUtils.clamp(treeW * 0.14, 0.38, 0.72);
                            const treeH = Math.max(3.5, (sb.max.y - sb.min.y) * 0.85);
                            colliders.push({ minX: p.x - trunkR, maxX: p.x + trunkR, minZ: p.z - trunkR, maxZ: p.z + trunkR, minY: 0, height: treeH });
                        } catch (err) {}
                    }
                }).catch(() => {});
            };
            setTimeout(streamMetroSecondaryGLBs, 2400);
        } else {
            cityData = await resolveCityData(options);
            cityGroup.name = 'Pondicherry_Coastal_Map';

            const landRes = buildPondicherryLandscapes(cityGroup, cityData);
            landRes.colliders.forEach(c => colliders.push(c));

            const normalizedRoads = normalizePondicherryRoads(cityData);
            buildPondicherryRoads(cityGroup, normalizedRoads);
            buildCulDeSacs(cityGroup, cityData.cul_de_sacs || [], colliders);
            buildStreetInfrastructure(cityGroup, cityData.roads || [], colliders, streetLampMaterials);
            buildPondicherryBuildings(cityGroup, cityData.buildings || [], colliders);
            buildPondicherryNature(cityGroup, cityData.props || [], colliders);
        }

        // 5. Stream Parked Showcase Vehicles asynchronously in background (zero blocking on Avengers Metro boot!)
        const parkedMeshes = [];
        const parked = loadParked ? (cityData.parked_vehicles || []).slice(0, maxParked) : [];

        const streamParkedVehicles = () => {
            const parkedPromises = parked.map(pv => {
                return loadGLBCached(gltfLoader, pv.model_file).then(glbMesh => {
                    const holder = new THREE.Group();
                    holder.name = pv.name || 'ParkedVehicle';
                    holder.add(glbMesh);
                    holder.updateMatrixWorld(true);
                    let box = new THREE.Box3().setFromObject(holder);
                    let size = box.getSize(new THREE.Vector3());
                    if (size.x > size.z * 1.18) {
                        glbMesh.rotation.y += Math.PI / 2;
                        holder.updateMatrixWorld(true);
                        box = new THREE.Box3().setFromObject(holder);
                        size = box.getSize(new THREE.Vector3());
                    }

                    const desiredLen = THREE.MathUtils.clamp((size.z || 4.8) * 1.05, 4.95, 5.75);
                    let s = desiredLen / (size.z || 1);
                    if (size.x * s > 2.66) s = Math.max(4.70 / (size.z || 1), 2.64 / (size.x || 1));
                    if (size.y * s < 1.44) s = Math.min(s * 1.12, 1.46 / (size.y || 1));
                    holder.scale.set(s, s, s);
                    holder.updateMatrixWorld(true);

                    let localBox = new THREE.Box3().setFromObject(holder);
                    const cOffX = (localBox.min.x + localBox.max.x) * 0.5;
                    const cOffZ = (localBox.min.z + localBox.max.z) * 0.5;
                    if (Math.abs(cOffX) > 0.03 || Math.abs(cOffZ) > 0.03) {
                        glbMesh.position.x -= cOffX / s;
                        glbMesh.position.z -= cOffZ / s;
                        holder.updateMatrixWorld(true);
                        localBox = new THREE.Box3().setFromObject(holder);
                    }
                    const lSize = localBox.getSize(new THREE.Vector3());
                    const obb = {
                        halfW: Math.max(0.75, lSize.x * 0.48),
                        halfL: Math.max(1.6, lSize.z * 0.49),
                        height: Math.max(1.2, lSize.y),
                        roofHeight: Math.max(1.15, lSize.y * 0.96)
                    };
                    const chassisOffset = Math.max(0.03, -localBox.min.y + 0.03);

                    holder.rotation.y = ((pv.rotation || 0) * Math.PI) / 180;
                    holder.position.set(pv.x, chassisOffset, pv.z);
                    holder.updateMatrixWorld(true);
                    const worldBox = new THREE.Box3().setFromObject(holder);

                    holder.traverse(node => {
                        if (node.isMesh) {
                            node.castShadow = false;
                            node.receiveShadow = false;
                        }
                    });
                    cityGroup.add(holder);

                    const fallbackCol = {
                        minX: worldBox.min.x - 0.12,
                        maxX: worldBox.max.x + 0.12,
                        minZ: worldBox.min.z - 0.12,
                        maxZ: worldBox.max.z + 0.12,
                        minY: 0,
                        height: Math.max(1.4, chassisOffset + lSize.y),
                        disabled: !!window.cityTrafficRef
                    };
                    colliders.push(fallbackCol);

                    const parkedRecord = { data: pv, mesh: holder, obb, chassisOffset, collider: fallbackCol };
                    parkedMeshes.push(parkedRecord);
                    if (window.cityTrafficRef && typeof window.cityTrafficRef.registerParkedVehicles === 'function') {
                        window.cityTrafficRef.registerParkedVehicles([parkedRecord]);
                    }
                }).catch(() => {});
            });
            return Promise.all(parkedPromises);
        };

        if (useAvengersMetro) {
            if (parked.length) setTimeout(streamParkedVehicles, 3000);
        } else {
            await streamParkedVehicles();
        }
        onProgress(1, 1, 'complete');

        return {
            cityData,
            colliders,
            cityGroup,
            parkedMeshes,
            streetLampMaterials,
            starkTower,
            setNightMode: function (isNight) {
                const intensity = isNight ? 1.8 : 0.25;
                streetLampMaterials.forEach(m => {
                    m.emissiveIntensity = intensity;
                });
                if (starkTower && starkTower.setNightMode) {
                    starkTower.setNightMode(isNight);
                }
                if (global.MetroSkyscrapers && global.MetroSkyscrapers.setNightMode) {
                    global.MetroSkyscrapers.setNightMode(isNight);
                }
            }
        };
    }

    global.GTACityMap = {
        loadCityMap,
        loadGLBCached,
        resolveCityData
    };
})(window);
