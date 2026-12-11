/**
 * Fort Stark Military Airfield & Armory Base Builder (js/military_base_builder.js)
 * Built at West Manhattan Causeway (x: -415..-215, z: -135..+135):
 * - Perimeter blast walls & watchtowers with solid anti-tunneling colliders
 * - Motorized Main Checkpoint Gatehouse linking to 11th Ave via Fort Stark Causeway
 * - Airstrip Runway, 3 Open-Bay Steel Fighter Hangars, Twin Helipads & Radar Command HQ
 * - Verified Military GLBs: 4x tank_rhino (incl. 2 drivable [F]), 2x fighter_f15, 2x fighter_challenger, 2x helicopter (spinning rotors)
 * - 38 Realistic Patrolling & Guarding .glb Soldiers via GLBCharacterFactory (zero procedural dolls!)
 */
(function (global) {
    'use strict';

    function createBaseSign(title, subtitle, accent = '#22c55e') {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 144;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#0b141a';
        ctx.fillRect(0, 0, 512, 144);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 6;
        ctx.strokeRect(6, 6, 500, 132);
        ctx.fillStyle = accent;
        ctx.font = 'bold 34px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(title, 256, 64);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '600 18px sans-serif';
        ctx.fillText(subtitle, 256, 108);
        const tex = new THREE.CanvasTexture(c);
        if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    function buildMilitaryBase(scene, gltfLoader, colliders, trafficManager = null) {
        const root = new THREE.Group();
        root.name = 'Fort_Stark_Military_Base';
        const colList = Array.isArray(colliders) ? colliders : [];

        const pushBoxCol = (minX, maxX, minY, maxY, minZ, maxZ, extra = {}) => {
            const c = { minX, maxX, minY, height: maxY, minZ, maxZ, ...extra };
            colList.push(c);
            return c;
        };

        // Shared Materials
        const tarmacMat = new THREE.MeshStandardMaterial({ color: 0x262f3b, roughness: 0.92, metalness: 0.05 });
        const concreteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88, metalness: 0.08 });
        const bunkerMat = new THREE.MeshStandardMaterial({ color: 0x3b4436, roughness: 0.82, metalness: 0.22 });
        const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.65 });
        const oliveMat = new THREE.MeshStandardMaterial({ color: 0x4b5842, roughness: 0.78, metalness: 0.20 });
        const stripeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
        const stripeAmberMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
        const gateGlowMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
        const beaconRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: new THREE.Color(0xdc2626), emissiveIntensity: 2.0 });

        // 1. Main Fortified Airfield & Base Ground Apron (-416..-214 x, -136..+136 z)
        const baseApron = new THREE.Mesh(new THREE.BoxGeometry(204, 0.28, 274), tarmacMat);
        baseApron.position.set(-315, -0.09, 0);
        baseApron.receiveShadow = true;
        root.add(baseApron);

        // Concrete Command Courtyard & Hangar Appron
        const hangarApron = new THREE.Mesh(new THREE.BoxGeometry(176, 0.06, 54), concreteMat);
        hangarApron.position.set(-315, 0.06, -104);
        hangarApron.receiveShadow = true;
        root.add(hangarApron);

        // 2. Military Runway Airstrip (-402..-232 x, z = -58)
        const rwMat = new THREE.MeshStandardMaterial({ color: 0x161d26, roughness: 0.88, metalness: 0.06 });
        const runway = new THREE.Mesh(new THREE.BoxGeometry(172, 0.08, 26), rwMat);
        runway.position.set(-317, 0.06, -58);
        runway.receiveShadow = true;
        root.add(runway);
        for (let rx = -394; rx <= -240; rx += 14) {
            const dash = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.09, 0.7), stripeWhiteMat);
            dash.position.set(rx, 0.075, -58);
            root.add(dash);
        }
        for (let pz = -68; pz <= -48; pz += 4) {
            [-398, -236].forEach(ex => {
                const pk = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.09, 1.4), stripeWhiteMat);
                pk.position.set(ex, 0.075, pz);
                root.add(pk);
            });
        }
        // Runway edge taxiway marker lights
        for (let lx = -396; lx <= -238; lx += 18) {
            [-71.2, -44.8].forEach(lz => {
                const ml = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), lx % 36 === 0 ? stripeAmberMat : gateGlowMat);
                ml.position.set(lx, 0.25, lz);
                root.add(ml);
            });
        }

        // 3. Solid Perimeter Concrete Blast Walls (with Main Gate opening at x=-215, z=-11..+11)
        const wallH = 6.2;
        const buildWallSeg = (x1, z1, x2, z2) => {
            const len = Math.hypot(x2 - x1, z2 - z1);
            const thick = 2.0;
            const w = Math.abs(x2 - x1) > Math.abs(z2 - z1) ? len : thick;
            const d = Math.abs(x2 - x1) > Math.abs(z2 - z1) ? thick : len;
            const cx = (x1 + x2) / 2;
            const cz = (z1 + z2) / 2;
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), concreteMat);
            mesh.position.set(cx, wallH / 2, cz);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.55, d + 0.3), bunkerMat);
            cap.position.set(cx, wallH + 0.25, cz);
            root.add(mesh, cap);
            pushBoxCol(cx - w / 2, cx + w / 2, 0, wallH + 0.5, cz - d / 2, cz + d / 2);
        };
        buildWallSeg(-415, -135, -215, -135); // North wall
        buildWallSeg(-415, 135, -215, 135);   // South wall
        buildWallSeg(-415, -135, -415, 135);  // West wall
        buildWallSeg(-215, -135, -215, -11);  // East wall North wing
        buildWallSeg(-215, 11, -215, 135);    // East wall South wing

        // 4. Main Checkpoint Gatehouse & Motorized Security Barrier Arm (x = -215, z = 0)
        [-11.5, 11.5].forEach(gz => {
            const pillar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 8.2, 3.2), bunkerMat);
            pillar.position.set(-215, 4.1, gz);
            pillar.castShadow = true;
            root.add(pillar);
            pushBoxCol(-216.6, -213.4, 0, 8.2, gz - 1.6, gz + 1.6);
        });
        const gateBannerBeam = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 26.2), bunkerMat);
        gateBannerBeam.position.set(-215, 7.6, 0);
        root.add(gateBannerBeam);
        const gateSign = new THREE.Mesh(
            new THREE.BoxGeometry(0.4, 2.6, 14.0),
            new THREE.MeshBasicMaterial({ map: createBaseSign('FORT STARK MILITARY BASE', 'RESTRICTED AIRFIELD • AUTHORIZED STARK ACCESS', '#22c55e') })
        );
        gateSign.position.set(-213.2, 7.6, 0);
        gateSign.rotation.y = Math.PI / 2;
        root.add(gateSign);

        const gatePivot = new THREE.Group();
        gatePivot.position.set(-215, 1.35, -10.0);
        const barrierArm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 19.6), stripeAmberMat);
        barrierArm.position.set(0, 0, 9.8);
        gatePivot.add(barrierArm);
        root.add(gatePivot);
        const gateArmCollider = pushBoxCol(-215.8, -214.2, 0, 3.0, -10.5, 10.5, { disabled: false, isGate: true });

        // Guard Booth next to Gatehouse
        const booth = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.4, 4.2), steelMat);
        booth.position.set(-220, 1.7, 14.5);
        booth.castShadow = true;
        root.add(booth);
        pushBoxCol(-222.2, -217.8, 0, 3.5, 12.4, 16.6);

        // 5. 6 Fortified Perimeter Watchtowers
        [
            [-220, -128], [-220, 128], [-408, -128], [-408, 128], [-220, -28], [-220, 28]
        ].forEach(([wx, wz]) => {
            const wt = new THREE.Group();
            const legs = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.4, 10.0, 4), steelMat);
            legs.rotation.y = Math.PI / 4;
            legs.position.y = 5.0;
            const deck = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.2, 4.6), concreteMat);
            deck.position.y = 10.4;
            const roof = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.5, 5.0), bunkerMat);
            roof.position.y = 13.8;
            [[-2.1, -2.1], [2.1, -2.1], [-2.1, 2.1], [2.1, 2.1]].forEach(([px, pz]) => {
                const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.2, 0.35), steelMat);
                post.position.set(px, 12.2, pz);
                wt.add(post);
            });
            const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), beaconRedMat);
            beacon.position.y = 14.3;
            wt.add(legs, deck, roof, beacon);
            wt.position.set(wx, 0, wz);
            root.add(wt);
            pushBoxCol(wx - 2.2, wx + 2.2, 0, 14.0, wz - 2.2, wz + 2.2);
            pushBoxCol(wx - 2.3, wx + 2.3, 0, 14.2, wz - 2.3, wz + 2.3);
        });

        // 6. 3 Open-Bay Steel Military Fighter Hangars (North row facing South onto Runway!)
        [-265, -315, -365].forEach((hx, hIdx) => {
            const hz = -112;
            const hw = 34, hd = 30, hh = 13.5;
            const backW = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, 1.2), bunkerMat);
            backW.position.set(hx, hh / 2, hz - hd / 2);
            const leftW = new THREE.Mesh(new THREE.BoxGeometry(1.2, hh, hd), steelMat);
            leftW.position.set(hx - hw / 2, hh / 2, hz);
            const rightW = new THREE.Mesh(new THREE.BoxGeometry(1.2, hh, hd), steelMat);
            rightW.position.set(hx + hw / 2, hh / 2, hz);
            const roofH = new THREE.Mesh(new THREE.BoxGeometry(hw + 1.2, 1.2, hd + 1.2), steelMat);
            roofH.position.set(hx, hh + 0.5, hz);
            const sign = new THREE.Mesh(
                new THREE.BoxGeometry(12.0, 2.4, 0.35),
                new THREE.MeshBasicMaterial({ map: createBaseSign(`HANGAR 0${hIdx + 1}`, 'TACTICAL STRIKE WING', '#38bdf8') })
            );
            sign.position.set(hx, hh - 1.6, hz + hd / 2 + 0.3);
            [backW, leftW, rightW, roofH].forEach(m => { m.castShadow = true; m.receiveShadow = true; });
            root.add(backW, leftW, rightW, roofH, sign);

            pushBoxCol(hx - hw / 2 - 0.6, hx + hw / 2 + 0.6, 0, hh + 1.2, hz - hd / 2 - 0.8, hz - hd / 2 + 0.8);
            pushBoxCol(hx - hw / 2 - 0.8, hx - hw / 2 + 0.8, 0, hh + 1.2, hz - hd / 2, hz + hd / 2);
            pushBoxCol(hx + hw / 2 - 0.8, hx + hw / 2 + 0.8, 0, hh + 1.2, hz - hd / 2, hz + hd / 2);
            pushBoxCol(hx - hw / 2 - 0.6, hx + hw / 2 + 0.6, hh - 0.2, hh + 1.4, hz - hd / 2 - 0.6, hz + hd / 2 + 0.6);
        });

        // 7. Tactical Command HQ Bunker & Rotating Radar Tower (x = -255, z = +82)
        const hqX = -255, hqZ = 82;
        const hqBody = new THREE.Mesh(new THREE.BoxGeometry(32, 10.5, 24), bunkerMat);
        hqBody.position.set(hqX, 5.25, hqZ);
        hqBody.castShadow = true;
        hqBody.receiveShadow = true;
        const hqRoof = new THREE.Mesh(new THREE.BoxGeometry(34, 1.2, 26), concreteMat);
        hqRoof.position.set(hqX, 11.1, hqZ);
        const hqSign = new THREE.Mesh(
            new THREE.BoxGeometry(16.0, 3.0, 0.4),
            new THREE.MeshBasicMaterial({ map: createBaseSign('JOINT COMMAND HQ', 'RADAR & DEFENSE OPERATIONS', '#fbbf24') })
        );
        hqSign.position.set(hqX, 8.2, hqZ - 12.2);
        hqSign.rotation.y = Math.PI;
        root.add(hqBody, hqRoof, hqSign);
        pushBoxCol(hqX - 17, hqX + 17, 0, 11.8, hqZ - 13, hqZ + 13);

        const radarMast = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.5, 6.5, 10), steelMat);
        radarMast.position.set(hqX + 6, 14.8, hqZ);
        root.add(radarMast);
        const radarSpinner = new THREE.Group();
        radarSpinner.position.set(hqX + 6, 18.6, hqZ);
        const radarDish = new THREE.Mesh(new THREE.BoxGeometry(9.5, 2.6, 0.7), stripeWhiteMat);
        const radarSupport = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.8), steelMat);
        radarSpinner.add(radarDish, radarSupport);
        root.add(radarSpinner);

        // Twin Marked Helicopter Pads (H1 & H2) at South-Central Tarmac
        [[-322, 32], [-370, 32]].forEach(([px, pz]) => {
            const pad = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.0, 0.18, 24), concreteMat);
            pad.position.set(px, 0.08, pz);
            const ring = new THREE.Mesh(new THREE.RingGeometry(8.5, 9.6, 32), stripeAmberMat);
            ring.rotation.x = -Math.PI / 2;
            ring.position.set(px, 0.19, pz);
            const hBarL = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 8.0), stripeAmberMat);
            hBarL.position.set(px - 2.4, 0.19, pz);
            const hBarR = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 8.0), stripeAmberMat);
            hBarR.position.set(px + 2.4, 0.19, pz);
            const hCross = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.05, 1.2), stripeAmberMat);
            hCross.position.set(px, 0.19, pz);
            root.add(pad, ring, hBarL, hBarR, hCross);
        });

        // Munitions Supply Depot Containers & Fuel Silos (x = -345, z = +94)
        [
            [-336, 92, 0x365314], [-348, 92, 0x713f12], [-360, 92, 0x334155],
            [-336, 102, 0x4b5842], [-348, 102, 0x1e293b]
        ].forEach(([cx, cz, colHex]) => {
            const cMesh = new THREE.Mesh(
                new THREE.BoxGeometry(8.5, 3.4, 3.6),
                new THREE.MeshStandardMaterial({ color: colHex, roughness: 0.72, metalness: 0.35 })
            );
            cMesh.position.set(cx, 1.7, cz);
            cMesh.castShadow = true;
            cMesh.receiveShadow = true;
            root.add(cMesh);
            pushBoxCol(cx - 4.35, cx + 4.35, 0, 3.5, cz - 1.9, cz + 1.9);
        });
        [[-386, 86], [-386, 98]].forEach(([fx, fz]) => {
            const silo = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 9.2, 16), concreteMat);
            silo.position.set(fx, 4.6, fz);
            silo.castShadow = true;
            root.add(silo);
            pushBoxCol(fx - 4.0, fx + 4.0, 0, 9.4, fz - 4.0, fz + 4.0);
        });

        // 8. Military Hardware Assets & Perimeter Base Floodlight Towers
        [
            [-235, 0], [-315, -58], [-315, -104], [-325, 36]
        ].forEach(([lx, lz]) => {
            const fl = new THREE.PointLight(0xe0f2fe, 22.0, 175, 0.55);
            fl.position.set(lx, 28, lz);
            root.add(fl);
        });

        const rotatingRotors = [];
        const baseModelsLoaded = [];

        const mountStaticAsset = (url, x, z, rotY, targetLen, opts = {}) => {
            if (!gltfLoader || !global.GTACityMap) return;
            global.GTACityMap.loadGLBCached(gltfLoader, url).then(mesh => {
                const holder = new THREE.Group();
                if (opts.preRotateY) mesh.rotation.y = opts.preRotateY;
                mesh.updateMatrixWorld(true);
                const rawB = new THREE.Box3().setFromObject(mesh);
                const sz = rawB.getSize(new THREE.Vector3());
                const maxD = Math.max(sz.x, sz.y, sz.z) || 1;
                const s = targetLen / maxD;
                mesh.scale.setScalar(s);
                mesh.updateMatrixWorld(true);
                const sb = new THREE.Box3().setFromObject(mesh);
                mesh.position.set(-(sb.min.x + sb.max.x) / 2, -sb.min.y + 0.05, -(sb.min.z + sb.max.z) / 2);

                mesh.traverse(n => {
                    if (!n.isMesh) return;
                    n.castShadow = false;
                    n.receiveShadow = false;
                    const nm = (n.name || '').toLowerCase();
                    if (nm.includes('propellar')) rotatingRotors.push({ mesh: n, axis: 'y', speed: 13.0 });
                    if (nm.includes('backrotor')) rotatingRotors.push({ mesh: n, axis: 'x', speed: 18.0 });
                });

                holder.add(mesh);
                holder.position.set(x, 0, z);
                holder.rotation.y = rotY;
                root.add(holder);
                baseModelsLoaded.push(holder);

                if (opts.colliderRadius) {
                    const r = opts.colliderRadius;
                    pushBoxCol(x - r, x + r, 0, opts.colliderHeight || 4.2, z - r, z + r);
                }
            }).catch(() => {});
        };

        // 4x Heavy Rhino Tanks, 2x F-15 Jets, 2x Challenger Jets & 2x AW101 Helicopters — ALL DRIVABLE ([F])!
        let milVehicleIdx = 0;
        const registerDrivableMilitaryVehicle = (id, name, modelPath, x, z, yawRad, opts = {}) => {
            const staggerDelay = (milVehicleIdx++) * 140;
            if (trafficManager && trafficManager.loader) {
                const placeholder = new THREE.Group();
                placeholder.position.set(x, 0.05, z);
                placeholder.rotation.y = yawRad;
                scene.add(placeholder);
                const mVeh = {
                    id,
                    name,
                    deckY: 0.0,
                    chassisOffset: 0.05,
                    yOffset: 0.05,
                    position: new THREE.Vector3(x, 0.05, z),
                    heading: yawRad,
                    baseSpeed: 0,
                    currentSpeed: 0,
                    maxSpeed: opts.maxSpeed || 28,
                    direction: 1,
                    mesh: placeholder,
                    headlights: [],
                    taillights: [],
                    wheels: [],
                    stoppedByPlayer: false,
                    hasDriver: false,
                    driverExited: false,
                    isPlayerDriven: false,
                    customParked: true,
                    isTank: !!opts.isTank,
                    isAircraft: !!opts.isAircraft,
                    obb: opts.obb || { halfW: opts.isAircraft ? 6.8 : 2.6, halfL: (opts.targetLength || 8.8) * 0.48, height: opts.isAircraft ? 4.4 : 3.6, roofHeight: opts.isAircraft ? 3.2 : 3.2 },
                    collisionRadius: opts.collisionRadius || 4.6,
                    floorTag: 'FORT_STARK_BASE'
                };
                trafficManager.registerCustomVehicle(mVeh);
                setTimeout(() => {
                    trafficManager._mountGLBOnVehicle(
                        modelPath,
                        mVeh,
                        mVeh.position,
                        yawRad,
                        placeholder,
                        null,
                        {
                            targetLength: opts.targetLength || 8.4,
                            preRotateY: opts.preRotateY || 0,
                            matteMilitary: true
                        }
                    );
                }, staggerDelay);
            } else {
                setTimeout(() => {
                    mountStaticAsset(modelPath, x, z, yawRad, opts.targetLength || 8.4, {
                        preRotateY: opts.preRotateY || 0,
                        colliderRadius: opts.collisionRadius || 4.2,
                        colliderHeight: 4.2
                    });
                }, staggerDelay);
            }
        };

        registerDrivableMilitaryVehicle('fort_tank_1', 'Rhino Heavy Battle Tank #1', 'assets/vehicles/tank_rhino.glb', -248, 18, Math.PI / 2, { isTank: true, maxSpeed: 28, targetLength: 9.2, preRotateY: Math.PI / 2, collisionRadius: 4.6 });
        registerDrivableMilitaryVehicle('fort_tank_2', 'Rhino Heavy Battle Tank #2', 'assets/vehicles/tank_rhino.glb', -285, -18, Math.PI * 0.75, { isTank: true, maxSpeed: 28, targetLength: 9.2, preRotateY: Math.PI / 2, collisionRadius: 4.6 });
        registerDrivableMilitaryVehicle('fort_tank_3', 'Rhino Heavy Battle Tank #3', 'assets/vehicles/tank_rhino.glb', -362, 18, Math.PI / 2, { isTank: true, maxSpeed: 28, targetLength: 9.2, preRotateY: Math.PI / 2, collisionRadius: 4.6 });
        registerDrivableMilitaryVehicle('fort_tank_4', 'Rhino Heavy Battle Tank #4', 'assets/vehicles/tank_rhino.glb', -305, 86, 0, { isTank: true, maxSpeed: 28, targetLength: 9.2, preRotateY: Math.PI / 2, collisionRadius: 4.6 });

        // Drivable Fighter Jets & Transport Helicopters
        registerDrivableMilitaryVehicle('fort_f15_1', 'F-15 Strike Eagle #1', 'assets/vehicles/fighter_f15.glb', -258, -58, Math.PI / 2, { isAircraft: true, maxSpeed: 74, targetLength: 19.0, collisionRadius: 6.4 });
        registerDrivableMilitaryVehicle('fort_f15_2', 'F-15 Strike Eagle #2', 'assets/vehicles/fighter_f15.glb', -315, -110, 0, { isAircraft: true, maxSpeed: 74, targetLength: 19.0, collisionRadius: 6.4 });
        registerDrivableMilitaryVehicle('fort_chal_1', 'Challenger Interceptor #1', 'assets/vehicles/fighter_challenger.glb', -265, -110, 0, { isAircraft: true, maxSpeed: 68, targetLength: 13.8, collisionRadius: 5.2 });
        registerDrivableMilitaryVehicle('fort_chal_2', 'Challenger Interceptor #2', 'assets/vehicles/fighter_challenger.glb', -365, -110, 0, { isAircraft: true, maxSpeed: 68, targetLength: 13.8, collisionRadius: 5.2 });
        registerDrivableMilitaryVehicle('fort_heli_1', 'AW101 Gunship Helicopter #1', 'assets/vehicles/helicopter.glb', -322, 32, Math.PI * 0.35, { isAircraft: true, maxSpeed: 48, targetLength: 18.5, collisionRadius: 6.2 });
        registerDrivableMilitaryVehicle('fort_heli_2', 'AW101 Gunship Helicopter #2', 'assets/vehicles/helicopter.glb', -370, 32, Math.PI * 0.15, { isAircraft: true, maxSpeed: 48, targetLength: 18.5, collisionRadius: 6.2 });

        // 9. Fort Stark Military Base Hardware & Installations Only (non-Tony human soldiers removed)
        const soldiers = [];

        scene.add(root);

        let gateOpen = false;
        let tick = 0;

        function update(dt, playerPos) {
            tick = (tick + 1) & 1023;
            // Spin Command HQ radar array
            radarSpinner.rotation.y += dt * 1.1;

            // Spin AW101 Helicopter main & tail rotors cleanly
            for (let r = 0; r < rotatingRotors.length; r++) {
                const rr = rotatingRotors[r];
                rr.mesh.rotation[rr.axis] += rr.speed * dt;
            }

            // Motorized Checkpoint Gatehouse Barrier Arm
            if (playerPos) {
                const distGate = Math.hypot(playerPos.x - (-215), playerPos.z - 0);
                gateOpen = distGate < 26.0 && playerPos.y < 14.0;
            }
            gateArmCollider.disabled = gateOpen;
            gatePivot.rotation.x = THREE.MathUtils.lerp(gatePivot.rotation.x, gateOpen ? -1.32 : 0.0, Math.min(1, dt * 6.0));
        }

        return {
            group: root,
            soldiers,
            soldierCount: soldiers.length,
            center: new THREE.Vector3(-315, 0, 0),
            gatePos: new THREE.Vector3(-210, 0.2, 0),
            commandHQPos: new THREE.Vector3(hqX, 0.2, hqZ),
            runwayPos: new THREE.Vector3(-290, 0.2, -58),
            isInsideBase: (p) => !!p && p.x >= -420 && p.x <= -212 && p.z >= -140 && p.z <= 140,
            update
        };
    }

    global.MilitaryBaseBuilder = { buildMilitaryBase };
})(window);
