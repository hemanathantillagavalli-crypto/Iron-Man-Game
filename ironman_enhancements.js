/**
 * Iron Man 3D — High-Detail PBR 3D Models, Animations & Gameplay Logic
 * Replaces simple primitives with multi-part sculpted/lathed/beveled PBR 3D models:
 *  - Articulated Stark Repulsor Patrol Drones (lathed fuselage, 4 ducted turbine rotors, sensor eye)
 *  - High-Detail Coastal Lighthouse (galvanized gallery, 12-post railing, Fresnel lens, rotating reflector)
 *  - Stark Marine Research Dome (ribbed steel arches, glowing lab windows, radar dish)
 *  - Detailed Automated Valet Parking Kiosks & Hazard Wheel-Stops
 *  - Sculpted Multi-Part Park Dogs (snout, ears, collar, paws) & Airfoil-Winged Seagulls
 *  - Multi-Tiered Arc-Reactor Recharge Pads, Sonic Booms, Contrails & Overdrive Surge
 */
(function (global) {
    'use strict';

    class IronManEnhancements {
        constructor(scene, starkTower, militaryBase, audioBank, colliders = null, trafficManager = null) {
            this.scene = scene;
            this.starkTower = starkTower;
            this.militaryBase = militaryBase;
            this.audioBank = audioBank;
            this.colliders = Array.isArray(colliders) ? colliders : [];
            this.trafficManager = trafficManager;

            this.time = 0;
            this.shockwaves = [];
            this.contrails = [];
            this.rechargePads = [];
            this.towerRings = [];
            this.towerBeacon = null;
            this.patrolDrones = [];
            this.animals = [];
            this.parkingZones = [];
            this.lighthouseHead = null;
            this._lastParkedZone = null;

            this.overdriveCharge = 35;
            this.overdriveActive = false;
            this.overdriveTimer = 0;
            this.overdriveDuration = 10.0;

            this.comboCount = 0;
            this.comboTimer = 0;
            this.comboWindow = 7.5;
            this.combatWaveActive = false;

            this._prevFlightMode = 'GROUND';
            this._lowHealthWarned = false;
            this._padHealSoundCd = 0;
            this._contrailCd = 0;

            this._buildTowerSkyBeacon();
            this._buildRechargePads();
            this._buildOverdriveAura();
            this._buildPatrolDrones();
            this._buildExpandedHarborDistrict();
            this._buildParkingZones();
            this._buildAnimals();
            this._buildAICompanion();
        }

        _buildAICompanion() {
            this.aiCompanion = null;
            this.aiHolograms = [];
            this._aiSpeakCd = 2.0;
            this._aiHoloCd = 4.5;
            const group = new THREE.Group();
            const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.22, 16), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.82, roughness: 0.22 }));
            const topCap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.6, roughness: 0.18, emissive: 0x00e5ff, emissiveIntensity: 0.6 }));
            topCap.position.y = 0.16;
            const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
            eye.position.set(0, 0.02, 0.24);
            const rotorGeo = new THREE.BoxGeometry(0.72, 0.035, 0.08);
            const rotorMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.25 });
            const blades = [];
            for (let i = 0; i < 4; i++) {
                const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.52), rotorMat);
                arm.rotation.y = (i / 4) * Math.PI * 2;
                arm.position.y = 0.08;
                const blade = new THREE.Mesh(rotorGeo, rotorMat);
                blade.position.set(0, 0.12, 0.30);
                blade.rotation.y = (i / 4) * Math.PI * 2;
                group.add(arm, blade);
                blades.push(blade);
            }
            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.04, 8, 24), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.8 }));
            ring.rotation.x = Math.PI / 2;
            group.add(body, topCap, eye, ring);
            group.userData.blades = blades;
            group.visible = false;
            this.scene.add(group);
            this.aiCompanion = { group, target: new THREE.Vector3(), velocity: new THREE.Vector3(), speakLines: ['J.A.R.V.I.S. drone online.', 'Scanning armor systems.', 'Tower perimeter secure.', 'Flight path clear, Boss.'], lineIndex: 0 };
        }

        getAreaName(pos) {
            if (!pos) return 'MANHATTAN NYC';
            const x = pos.x;
            const z = pos.z;
            if (x >= 2 && x <= 46 && z >= -50 && z <= -6) return 'STARK TOWER';
            if (x >= -40 && x <= 40 && z >= -26 && z <= 20) return 'STARK PLAZA';
            if (x >= -36 && x <= 36 && z > 20 && z <= 78) return 'CENTRAL MEMORIAL PARK';
            if (x <= -212 && x >= -435 && z >= -150 && z <= 150) return 'FORT STARK MILITARY BASE';
            if (x < -160 && x > -212 && z >= -22 && z <= 22) return 'HUDSON CAUSEWAY';
            if (x >= 188 && z >= -120 && z <= 120) return 'STARK HARBOR & LIGHTHOUSE PIER';
            if (x >= 166 && x < 188 && z >= -245 && z <= 245) return 'EAST RIVER ESPLANADE';
            if (x < -40) return z < 0 ? 'MIDTOWN NORTHWEST' : 'MIDTOWN SOUTHWEST';
            if (x > 40) return z < 0 ? 'MIDTOWN NORTHEAST' : 'MIDTOWN SOUTHEAST';
            return z < 0 ? 'UPPER MANHATTAN' : 'LOWER MANHATTAN';
        }

        _buildTowerSkyBeacon() {
            const towerCenter = (this.starkTower && this.starkTower.zones && this.starkTower.zones.quinjetPad)
                ? this.starkTower.zones.quinjetPad
                : { x: 24.84, y: 117.83, z: -36.0 };

            const group = new THREE.Group();
            group.position.set(towerCenter.x, (towerCenter.y || 117.83) + 18, towerCenter.z);

            const ringConfigs = [
                { r: 11.5, tube: 0.22, color: 0x38bdf8, speedX: 0.35, speedY: 0.7 },
                { r: 15.0, tube: 0.16, color: 0xfbbf24, speedX: -0.25, speedY: -0.55 }
            ];
            ringConfigs.forEach((cfg) => {
                const mesh = new THREE.Mesh(
                    new THREE.TorusGeometry(cfg.r, cfg.tube, 14, 64),
                    new THREE.MeshBasicMaterial({ color: cfg.color, transparent: true, opacity: 0.65 })
                );
                mesh.userData.speedX = cfg.speedX;
                mesh.userData.speedY = cfg.speedY;
                group.add(mesh);
                this.towerRings.push(mesh);
            });

            const beam = new THREE.Mesh(
                new THREE.CylinderGeometry(0.45, 2.2, 95, 24, 1, true),
                new THREE.MeshBasicMaterial({
                    color: 0x38bdf8, transparent: true, opacity: 0.14,
                    side: THREE.DoubleSide, depthWrite: false
                })
            );
            beam.position.y = 48;
            group.add(beam);
            this.towerBeacon = beam;

            this.scene.add(group);
            this.towerBeaconGroup = group;
        }

        _buildRechargePads() {
            const padLocations = [
                { name: 'STARK PLAZA ARC PAD', x: 0, y: 0.08, z: 32, color: 0x38bdf8 },
                { name: 'FORT STARK REPAIR PAD', x: -305, y: 0.08, z: 18, color: 0x22c55e }
            ];

            const darkMetal = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.82, roughness: 0.25 });
            const titaniumMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.78, roughness: 0.28 });

            padLocations.forEach((loc) => {
                const grp = new THREE.Group();
                grp.position.set(loc.x, loc.y, loc.z);

                // Stepped beveled octagonal platform
                const lowerBase = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.9, 0.18, 16), darkMetal);
                const upperDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.2, 0.16, 16), titaniumMat);
                upperDeck.position.y = 0.14;
                grp.add(lowerBase, upperDeck);

                // 6 Radial Power Conduits
                for (let k = 0; k < 6; k++) {
                    const ang = (k / 6) * Math.PI * 2;
                    const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.6, 8), darkMetal);
                    conduit.rotation.z = Math.PI / 2;
                    conduit.rotation.y = ang;
                    conduit.position.set(Math.cos(ang) * 2.2, 0.23, Math.sin(ang) * 2.2);
                    grp.add(conduit);

                    const node = new THREE.Mesh(
                        new THREE.SphereGeometry(0.18, 12, 12),
                        new THREE.MeshBasicMaterial({ color: loc.color })
                    );
                    node.position.set(Math.cos(ang) * 3.9, 0.28, Math.sin(ang) * 3.9);
                    grp.add(node);
                }

                const glowRing = new THREE.Mesh(
                    new THREE.TorusGeometry(3.1, 0.11, 12, 36),
                    new THREE.MeshBasicMaterial({ color: loc.color, transparent: true, opacity: 0.9 })
                );
                glowRing.rotation.x = Math.PI / 2;
                glowRing.position.y = 0.26;
                grp.add(glowRing);

                const holoRing = new THREE.Mesh(
                    new THREE.TorusGeometry(2.6, 0.06, 10, 36),
                    new THREE.MeshBasicMaterial({ color: loc.color, transparent: true, opacity: 0.75 })
                );
                holoRing.rotation.x = Math.PI / 2;
                holoRing.position.y = 0.85;
                grp.add(holoRing);

                this.scene.add(grp);
                this.rechargePads.push({
                    name: loc.name,
                    pos: new THREE.Vector3(loc.x, loc.y, loc.z),
                    group: grp,
                    glowRing,
                    holoRing,
                    color: loc.color
                });
            });
        }

        _buildOverdriveAura() {
            const aura = new THREE.Mesh(
                new THREE.TorusGeometry(1.15, 0.05, 12, 40),
                new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.0 })
            );
            aura.visible = false;
            this.scene.add(aura);
            this.overdriveAura = aura;
        }

        _buildPatrolDrones() {
            const hullMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.22 });
            const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.15 });
            const glassMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.4, roughness: 0.12 });

            // Smooth Lathe fuselage profile
            const lathePts = [
                new THREE.Vector2(0.01, -0.35),
                new THREE.Vector2(0.55, -0.25),
                new THREE.Vector2(0.85, 0.0),
                new THREE.Vector2(0.62, 0.25),
                new THREE.Vector2(0.01, 0.36)
            ];
            const fuselageGeo = new THREE.LatheGeometry(lathePts, 20);

            const droneSpecs = [
                { cx: 24, cz: -28, r: 44, y: 92, speed: 0.42, phase: 0 },
                { cx: 0, cz: 42, r: 58, y: 46, speed: -0.34, phase: 2.1 },
                { cx: -305, cz: 0, r: 72, y: 52, speed: 0.30, phase: 4.2 }
            ];

            droneSpecs.forEach((sp) => {
                const grp = new THREE.Group();
                const fuselage = new THREE.Mesh(fuselageGeo, hullMat);
                fuselage.scale.set(1.1, 1.0, 1.45);
                grp.add(fuselage);

                // Forward optical sensor dome
                const sensorDome = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), glassMat);
                sensorDome.position.set(0, 0.02, 0.85);
                const sensorLens = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12),
                    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
                );
                sensorLens.rotation.x = Math.PI / 2;
                sensorLens.position.set(0, 0.02, 1.1);
                grp.add(sensorDome, sensorLens);

                // Belly Arc Core
                const core = new THREE.Mesh(
                    new THREE.SphereGeometry(0.26, 14, 14),
                    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
                );
                core.position.y = -0.26;
                grp.add(core);

                // 4 Angled Ducted Turbine Arms + Spinning Blades
                const blades = [];
                [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
                    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.35, 8), chromeMat);
                    arm.rotation.z = Math.PI / 2;
                    arm.rotation.y = Math.atan2(sz, sx);
                    arm.position.set(sx * 0.65, 0.05, sz * 0.65);
                    grp.add(arm);

                    const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.055, 10, 20), hullMat);
                    shroud.rotation.x = Math.PI / 2;
                    shroud.position.set(sx * 1.12, 0.08, sz * 1.12);
                    grp.add(shroud);

                    const rotorHub = new THREE.Group();
                    rotorHub.position.set(sx * 1.12, 0.08, sz * 1.12);
                    for (let b = 0; b < 3; b++) {
                        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.015, 0.07), chromeMat);
                        blade.rotation.y = (b / 3) * Math.PI * 2;
                        rotorHub.add(blade);
                    }
                    grp.add(rotorHub);
                    blades.push(rotorHub);
                });

                this.scene.add(grp);
                this.patrolDrones.push({
                    mesh: grp,
                    blades,
                    cx: sp.cx,
                    cz: sp.cz,
                    r: sp.r,
                    y: sp.y,
                    speed: sp.speed,
                    angle: sp.phase
                });
            });
        }

        _buildExpandedHarborDistrict() {
            const concreteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85, metalness: 0.1 });
            const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88, metalness: 0.06 });
            const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.75 });
            const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.52, metalness: 0.1 });
            const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55, metalness: 0.15 });
            const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.88 });

            // East River Harbor Bridge (x=176..248, z=0) with guardrails & suspension pylons
            const bridge = new THREE.Mesh(new THREE.BoxGeometry(74, 0.65, 14.5), asphaltMat);
            bridge.position.set(212, 0.25, 0);
            bridge.receiveShadow = true;
            this.scene.add(bridge);
            [-7.0, 7.0].forEach(rz => {
                const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 74, 10), steelMat);
                rail.rotation.z = Math.PI / 2;
                rail.position.set(212, 1.05, rz);
                this.scene.add(rail);
            });

            // Harbor Pier Deck (x=245..345, z=-90..90) + Concrete Bollards
            const pier = new THREE.Mesh(new THREE.BoxGeometry(100, 1.2, 180), concreteMat);
            pier.position.set(295, -0.45, 0);
            pier.receiveShadow = true;
            this.scene.add(pier);

            // Stark Marine Research Dome (x=295, z=-45) — Geodesic Steel Ribs + Glowing Lab Windows
            const domeGrp = new THREE.Group();
            domeGrp.position.set(295, 0.15, -45);
            const domePlinth = new THREE.Mesh(new THREE.CylinderGeometry(15.2, 16.0, 1.4, 24), concreteMat);
            domePlinth.position.y = 0.7;
            const domeWall = new THREE.Mesh(new THREE.CylinderGeometry(13.8, 14.2, 3.6, 24), steelMat);
            domeWall.position.y = 3.2;
            const domeGlass = new THREE.Mesh(
                new THREE.SphereGeometry(13.4, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
                new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.65, roughness: 0.15 })
            );
            domeGlass.position.y = 4.9;
            domeGrp.add(domePlinth, domeWall, domeGlass);

            for (let r = 0; r < 6; r++) {
                const rib = new THREE.Mesh(new THREE.TorusGeometry(13.6, 0.28, 8, 28, Math.PI), steelMat);
                rib.position.y = 4.9;
                rib.rotation.y = (r / 6) * Math.PI;
                domeGrp.add(rib);
            }
            const labWindowStrip = new THREE.Mesh(
                new THREE.CylinderGeometry(14.05, 14.05, 1.1, 24, 1, true),
                new THREE.MeshBasicMaterial({ color: 0x7dd3fc, side: THREE.DoubleSide })
            );
            labWindowStrip.position.y = 3.4;
            domeGrp.add(labWindowStrip);
            this.scene.add(domeGrp);
            this.colliders.push({ minX: 279, maxX: 311, minY: 0, height: 19, minZ: -61, maxZ: -29 });

            // High-Detail Coastal Lighthouse (x=332, z=62) — Lathe Tower, Striped Bands, Observation Deck & Fresnel Lantern
            const lhGrp = new THREE.Group();
            lhGrp.position.set(332, 0.15, 62);
            const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.2, 2.6, 16), concreteMat);
            lhBase.position.y = 1.3;
            lhGrp.add(lhBase);

            const bandColors = [whiteMat, redMat, whiteMat, redMat, whiteMat];
            for (let b = 0; b < 5; b++) {
                const rBot = 3.7 - b * 0.32;
                const rTop = 3.7 - (b + 1) * 0.32;
                const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 5.2, 20), bandColors[b]);
                seg.position.y = 5.2 + b * 5.2;
                lhGrp.add(seg);
            }

            // Observation Gallery + 12 Railing Posts
            const gallery = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.4, 0.8, 18), steelMat);
            gallery.position.y = 29.0;
            const handrail = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.08, 8, 24), steelMat);
            handrail.rotation.x = Math.PI / 2;
            handrail.position.y = 30.2;
            lhGrp.add(gallery, handrail);

            for (let p = 0; p < 12; p++) {
                const ang = (p / 12) * Math.PI * 2;
                const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 6), steelMat);
                post.position.set(Math.cos(ang) * 3.05, 29.7, Math.sin(ang) * 3.05);
                lhGrp.add(post);
            }

            // Fresnel Glass Lantern Room + Cupola Roof
            const lanternGlass = new THREE.Mesh(
                new THREE.CylinderGeometry(1.75, 1.75, 2.8, 16),
                new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.45, roughness: 0.1, metalness: 0.3 })
            );
            lanternGlass.position.y = 30.8;
            const cupola = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.8, 16), redMat);
            cupola.position.y = 33.0;
            lhGrp.add(lanternGlass, cupola);

            // Rotating Fresnel Reflector & Light Cone
            const lhHead = new THREE.Group();
            lhHead.position.y = 30.8;
            const reflector = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 1.4, 12), brassMat);
            reflector.rotation.z = Math.PI / 2;
            const lhBeacon = new THREE.Mesh(
                new THREE.ConeGeometry(4.8, 28, 18, 1, true),
                new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
            );
            lhBeacon.rotation.z = Math.PI / 2;
            lhBeacon.position.x = 14.5;
            lhHead.add(reflector, lhBeacon);
            lhGrp.add(lhHead);
            this.lighthouseHead = lhHead;
            this.scene.add(lhGrp);
            this.colliders.push({ minX: 327, maxX: 337, minY: 0, height: 34, minZ: 57, maxZ: 67 });

            // Harbor Helipad (x=295, z=48)
            const pad = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 11.2, 0.36, 32), asphaltMat);
            pad.position.set(295, 0.2, 48);
            const padRing = new THREE.Mesh(
                new THREE.RingGeometry(7.4, 8.3, 32),
                new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide })
            );
            padRing.rotation.x = -Math.PI / 2;
            padRing.position.set(295, 0.39, 48);
            this.scene.add(pad, padRing);
        }

        _buildParkingZones() {
            const zones = [
                { name: 'STARK PLAZA VALET PARKING', x: -24, z: 16, carIdx: 6 },
                { name: 'CENTRAL PARK SOUTH PARKING', x: 34, z: 62, carIdx: 8 },
                { name: 'HARBOR PIER PARKING LOT', x: 262, z: 24, carIdx: 12 }
            ];
            const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
            const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.25 });
            const lineMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide });

            zones.forEach((zCfg) => {
                const grp = new THREE.Group();
                grp.position.set(zCfg.x, 0.06, zCfg.z);
                const lot = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), asphaltMat);
                lot.rotation.x = -Math.PI / 2;
                grp.add(lot);

                // Painted Stalls + Beveled Wheel-Stop Curbs
                [-4.5, 0, 4.5].forEach(lx => {
                    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 6.2), lineMat);
                    stripe.rotation.x = -Math.PI / 2;
                    stripe.position.set(lx, 0.02, 0);
                    grp.add(stripe);
                });
                [-2.25, 2.25].forEach(wx => {
                    const curb = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.6, 8), steelMat);
                    curb.rotation.z = Math.PI / 2;
                    curb.position.set(wx, 0.14, -2.8);
                    grp.add(curb);
                });

                // Automated Valet Kiosk + Glowing Hologram Halo
                const kioskBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.3, 12), steelMat);
                kioskBase.position.set(-6.5, 0.15, -4.5);
                const kioskColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 2.8, 12), steelMat);
                kioskColumn.position.set(-6.5, 1.55, -4.5);
                const kioskScreen = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16),
                    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
                );
                kioskScreen.rotation.x = Math.PI / 3;
                kioskScreen.position.set(-6.5, 1.45, -4.25);
                const haloBeacon = new THREE.Mesh(
                    new THREE.TorusGeometry(0.55, 0.07, 10, 24),
                    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
                );
                haloBeacon.position.set(-6.5, 3.4, -4.5);
                grp.add(kioskBase, kioskColumn, kioskScreen, haloBeacon);

                this.scene.add(grp);
                this.parkingZones.push({
                    name: zCfg.name,
                    pos: new THREE.Vector3(zCfg.x, 0.06, zCfg.z),
                    radius: 7.5
                });

                if (this.trafficManager && this.trafficManager.spawnCustomDrivableCar) {
                    this.trafficManager.spawnCustomDrivableCar(
                        zCfg.carIdx,
                        new THREE.Vector3(zCfg.x + 2.2, 0.06, zCfg.z),
                        Math.PI,
                        { slotKey: `parking_${zCfg.x}_${zCfg.z}`, floorTag: 'STREET_PARKING' }
                    );
                }
            });
        }

        _buildAnimals() {
            const dogColors = [0xb45309, 0x78350f, 0xd97706, 0x451a03, 0xeab308, 0x92400e];
            const noseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 });
            const collarMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.2 });

            // 6 High-Detail Sculpted Dogs (Capsule/Sphere torso, tapered snout, ears, collar, articulated legs & paws)
            for (let i = 0; i < 6; i++) {
                const isHarbor = i >= 4;
                const cx = isHarbor ? 275 : 0;
                const cz = isHarbor ? -10 : 42;
                const rad = 10 + (i % 3) * 4.5;
                const ang = i * 1.1;

                const dog = new THREE.Group();
                const mat = new THREE.MeshStandardMaterial({ color: dogColors[i % dogColors.length], roughness: 0.78 });

                const torso = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), mat);
                torso.scale.set(0.85, 0.85, 1.75);
                torso.position.y = 0.36;

                const chest = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), mat);
                chest.position.set(0, 0.42, 0.24);

                const collar = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 8, 16), collarMat);
                collar.rotation.x = Math.PI / 2.6;
                collar.position.set(0, 0.48, 0.31);

                const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), mat);
                head.position.set(0, 0.56, 0.38);

                const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.14, 10), mat);
                snout.rotation.x = Math.PI / 2;
                snout.position.set(0, 0.53, 0.51);

                const nose = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), noseMat);
                nose.position.set(0, 0.54, 0.58);

                [-1, 1].forEach(side => {
                    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.11, 8), mat);
                    ear.position.set(side * 0.09, 0.67, 0.36);
                    ear.rotation.z = side * -0.25;
                    dog.add(ear);
                });

                const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 0.28, 8), mat);
                tail.position.set(0, 0.45, -0.40);
                tail.rotation.x = -0.75;

                const legs = [];
                [[-0.10, 0.22], [0.10, 0.22], [-0.10, -0.22], [0.10, -0.22]].forEach(([lx, lz]) => {
                    const legGrp = new THREE.Group();
                    legGrp.position.set(lx, 0.28, lz);
                    const legShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.03, 0.25, 8), mat);
                    legShaft.position.y = -0.12;
                    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), mat);
                    paw.scale.set(1.0, 0.6, 1.3);
                    paw.position.set(0, -0.24, 0.02);
                    legGrp.add(legShaft, paw);
                    dog.add(legGrp);
                    legs.push(legGrp);
                });

                dog.add(torso, chest, collar, head, snout, nose, tail);
                this.scene.add(dog);
                this.animals.push({
                    type: 'dog',
                    mesh: dog,
                    tail,
                    legs,
                    cx,
                    cz,
                    rad,
                    angle: ang,
                    speed: 0.22 + (i % 2) * 0.08
                });
            }

            // 10 High-Detail Airfoil-Winged Coastal Seagulls (Lathed avian body, beak, cambered inner/outer wings)
            const birdMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
            const wingTipMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
            const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });
            const birdBodyGeo = new THREE.LatheGeometry([
                new THREE.Vector2(0.01, -0.32),
                new THREE.Vector2(0.08, -0.10),
                new THREE.Vector2(0.11, 0.08),
                new THREE.Vector2(0.05, 0.24),
                new THREE.Vector2(0.01, 0.30)
            ], 12);
            birdBodyGeo.rotateX(Math.PI / 2);

            for (let i = 0; i < 10; i++) {
                const isPark = i < 4;
                const cx = isPark ? 0 : 285;
                const cz = isPark ? 42 : 10;
                const rad = isPark ? (18 + i * 4) : (26 + (i - 4) * 7);
                const alt = isPark ? (14 + i * 2) : (18 + (i % 4) * 4);

                const bird = new THREE.Group();
                const body = new THREE.Mesh(birdBodyGeo, birdMat);
                const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), birdMat);
                head.position.set(0, 0.04, 0.27);
                const beak = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.12, 8), beakMat);
                beak.rotation.x = Math.PI / 2;
                beak.position.set(0, 0.03, 0.37);
                const tailFan = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.22, 6), birdMat);
                tailFan.rotation.x = -Math.PI / 2;
                tailFan.scale.set(1.2, 1.0, 0.2);
                tailFan.position.set(0, 0.02, -0.32);

                const makeWing = (side) => {
                    const wg = new THREE.Group();
                    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.42, 8), birdMat);
                    inner.rotation.z = Math.PI / 2;
                    inner.scale.set(1.0, 1.0, 2.6);
                    inner.position.set(side * 0.21, 0, 0.02);
                    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.34, 8), wingTipMat);
                    outer.rotation.z = side * -Math.PI / 2;
                    outer.scale.set(0.35, 1.0, 1.8);
                    outer.position.set(side * 0.56, 0.02, -0.04);
                    wg.add(inner, outer);
                    return wg;
                };
                const wingL = makeWing(-1);
                const wingR = makeWing(1);

                bird.add(body, head, beak, tailFan, wingL, wingR);
                this.scene.add(bird);
                this.animals.push({
                    type: 'bird',
                    mesh: bird,
                    wingL,
                    wingR,
                    cx,
                    cz,
                    rad,
                    alt,
                    angle: i * 0.65,
                    speed: (i % 2 === 0 ? 1 : -1) * (0.28 + (i % 3) * 0.06)
                });
            }
        }

        spawnSonicBoom(pos, forwardDir) {
            const ring = new THREE.Mesh(
                new THREE.TorusGeometry(1.2, 0.14, 12, 36),
                new THREE.MeshBasicMaterial({
                    color: 0xbae6fd, transparent: true, opacity: 0.85, depthWrite: false
                })
            );
            ring.position.copy(pos);
            if (forwardDir && forwardDir.lengthSq() > 0.01) {
                ring.lookAt(pos.clone().add(forwardDir));
            }
            this.scene.add(ring);
            this.shockwaves.push({ mesh: ring, age: 0, maxAge: 0.55 });
        }

        spawnContrail(pos, colorHex = 0x38bdf8, scale = 0.24) {
            const mesh = new THREE.Mesh(
                new THREE.SphereGeometry(scale, 8, 8),
                new THREE.MeshBasicMaterial({
                    color: colorHex, transparent: true, opacity: 0.72, depthWrite: false
                })
            );
            mesh.position.copy(pos);
            this.scene.add(mesh);
            this.contrails.push({ mesh, age: 0, maxAge: 0.42 });
        }

        addOverdriveCharge(amount) {
            if (this.overdriveActive) return;
            this.overdriveCharge = Math.min(100, this.overdriveCharge + amount);
        }

        activateOverdrive(ironMan, showBanner) {
            if (this.overdriveActive) {
                if (showBanner) showBanner(`OVERDRIVE SURGE ALREADY ACTIVE (${this.overdriveTimer.toFixed(1)}s)`);
                return false;
            }
            if (this.overdriveCharge < 100) {
                if (showBanner) showBanner(`OVERDRIVE CHARGING: ${Math.floor(this.overdriveCharge)}% — FLY RINGS, BOOST OR DEFEAT DRONES`);
                return false;
            }
            this.overdriveActive = true;
            this.overdriveTimer = this.overdriveDuration;
            this.overdriveCharge = 0;
            if (ironMan) {
                ironMan.energy = ironMan.maxEnergy;
                this.spawnSonicBoom(ironMan.position.clone().add(new THREE.Vector3(0, 1.1, 0)), new THREE.Vector3(0, 1, 0));
            }
            if (this.audioBank) this.audioBank.playSfx('jump', 0.45, 520);
            if (showBanner) showBanner('⚡ J.A.R.V.I.S. OVERDRIVE SURGE ENGAGED — INFINITE ARC POWER & 2X FIRE RATE!');
            return true;
        }

        registerEnemyKill(enemyName, showBanner) {
            this.comboCount = Math.min(5, this.comboCount + 1);
            this.comboTimer = this.comboWindow;
            this.addOverdriveCharge(25);
            if (showBanner) {
                const comboTag = this.comboCount > 1 ? ` • x${this.comboCount} COMBO!` : '';
                showBanner(`TARGET NEUTRALIZED: ${enemyName.toUpperCase()}${comboTag}`);
            }
            return this.comboCount;
        }

        update(dt, ironMan, missions, showBanner) {
            this.time += dt;
            if (this._padHealSoundCd > 0) this._padHealSoundCd -= dt;

            for (let i = 0; i < this.towerRings.length; i++) {
                const r = this.towerRings[i];
                r.rotation.x += r.userData.speedX * dt;
                r.rotation.y += r.userData.speedY * dt;
            }
            if (this.towerBeacon) {
                this.towerBeacon.material.opacity = 0.11 + 0.05 * Math.sin(this.time * 2.2);
            }

            for (let i = 0; i < this.patrolDrones.length; i++) {
                const d = this.patrolDrones[i];
                d.angle += d.speed * dt;
                const nx = d.cx + Math.cos(d.angle) * d.r;
                const nz = d.cz + Math.sin(d.angle) * d.r;
                const ny = d.y + Math.sin(this.time * 2.2 + i) * 2.4;
                d.mesh.position.set(nx, ny, nz);
                d.mesh.rotation.y = -d.angle;
                if (d.blades) {
                    for (let b = 0; b < d.blades.length; b++) d.blades[b].rotation.y += dt * 28.0;
                }
            }

            if (this.lighthouseHead) {
                this.lighthouseHead.rotation.y += dt * 0.85;
            }
            for (let i = 0; i < this.animals.length; i++) {
                const a = this.animals[i];
                a.angle += a.speed * dt;
                const nx = a.cx + Math.cos(a.angle) * a.rad;
                const nz = a.cz + Math.sin(a.angle) * a.rad;
                if (a.type === 'dog') {
                    a.mesh.position.set(nx, 0.05, nz);
                    a.mesh.rotation.y = -a.angle;
                    a.tail.rotation.z = Math.sin(this.time * 12 + i) * 0.45;
                    const legSwing = Math.sin(this.time * 9 + i) * 0.35;
                    a.legs[0].rotation.x = legSwing;
                    a.legs[1].rotation.x = -legSwing;
                    a.legs[2].rotation.x = -legSwing;
                    a.legs[3].rotation.x = legSwing;
                } else {
                    const ny = a.alt + Math.sin(this.time * 2.4 + i) * 1.6;
                    a.mesh.position.set(nx, ny, nz);
                    a.mesh.rotation.y = a.speed > 0 ? -a.angle : -a.angle + Math.PI;
                    const flap = Math.sin(this.time * 11 + i) * 0.55;
                    a.wingL.rotation.z = flap;
                    a.wingR.rotation.z = -flap;
                }
            }

            if (ironMan && ironMan.isDriving && this.parkingZones.length) {
                let inZone = null;
                for (let i = 0; i < this.parkingZones.length; i++) {
                    const pz = this.parkingZones[i];
                    if (Math.hypot(ironMan.position.x - pz.pos.x, ironMan.position.z - pz.pos.z) < pz.radius) {
                        inZone = pz;
                        break;
                    }
                }
                if (inZone && Math.abs(ironMan.driveSpeed || 0) < 1.1 && this._lastParkedZone !== inZone.name) {
                    this._lastParkedZone = inZone.name;
                    this.addOverdriveCharge(15);
                    if (this.audioBank) this.audioBank.playSfx('pickup', 0.35, 380);
                    if (showBanner) showBanner(`🅿️ PARKED CLEANLY AT ${inZone.name} (+15% OVERDRIVE)`);
                } else if (!inZone) {
                    this._lastParkedZone = null;
                }
            }

            for (let i = 0; i < this.rechargePads.length; i++) {
                const pad = this.rechargePads[i];
                pad.holoRing.rotation.z += dt * 1.4;
                pad.holoRing.position.y = 0.75 + Math.sin(this.time * 3.0 + i) * 0.25;
                pad.glowRing.material.opacity = 0.65 + 0.25 * Math.sin(this.time * 4.0 + i);

                if (ironMan && !ironMan.isDriving) {
                    const distXZ = Math.hypot(ironMan.position.x - pad.pos.x, ironMan.position.z - pad.pos.z);
                    if (distXZ < 4.5 && Math.abs(ironMan.position.y - pad.pos.y) < 4.0) {
                        const neededHeal = ironMan.health < ironMan.maxHealth || ironMan.energy < ironMan.maxEnergy;
                        ironMan.health = Math.min(ironMan.maxHealth, ironMan.health + 18 * dt);
                        ironMan.energy = Math.min(ironMan.maxEnergy, ironMan.energy + 35 * dt);
                        if (neededHeal && this._padHealSoundCd <= 0) {
                            this._padHealSoundCd = 1.6;
                            if (this.audioBank) this.audioBank.playSfx('pickup', 0.3, 440);
                            if (showBanner) showBanner(`${pad.name}: ARMOR & ARC REACTOR RECHARGING`);
                        }
                    }
                }
            }

            if (this.comboTimer > 0) {
                this.comboTimer -= dt;
                if (this.comboTimer <= 0) this.comboCount = 0;
            }

            if (ironMan) {
                if (ironMan.arcLight) {
                    const baseIntensity = ironMan.flightMode === 'BOOST' ? 3.2 : (this.overdriveActive ? 3.8 : 1.9);
                    ironMan.arcLight.intensity = baseIntensity + 0.45 * Math.sin(this.time * 6.0);
                }

                const speed = ironMan.velocity ? ironMan.velocity.length() : 0;
                if (ironMan.inArmor && ironMan.flightMode === 'BOOST' && this._prevFlightMode !== 'BOOST' && speed > 20) {
                    const fwd = ironMan.velocity.clone().normalize();
                    this.spawnSonicBoom(ironMan.position.clone().add(new THREE.Vector3(0, 1.1, 0)), fwd);
                }
                this._prevFlightMode = ironMan.flightMode;

                if (ironMan.inArmor && !ironMan.isDriving && (ironMan.flightMode === 'BOOST' || ironMan.flightMode === 'CRUISE')) {
                    this._contrailCd -= dt;
                    if (this._contrailCd <= 0) {
                        this._contrailCd = ironMan.flightMode === 'BOOST' ? 0.025 : 0.055;
                        const color = this.overdriveActive ? 0xfbbf24 : (ironMan.flightMode === 'BOOST' ? 0x7dd3fc : 0x38bdf8);
                        const p = ironMan.position;
                        const side = new THREE.Vector3(Math.cos(ironMan.yaw || 0), 0, -Math.sin(ironMan.yaw || 0)).multiplyScalar(0.32);
                        this.spawnContrail(new THREE.Vector3(p.x + side.x, p.y + 0.35, p.z + side.z), color, ironMan.flightMode === 'BOOST' ? 0.28 : 0.18);
                        this.spawnContrail(new THREE.Vector3(p.x - side.x, p.y + 0.35, p.z - side.z), color, ironMan.flightMode === 'BOOST' ? 0.28 : 0.18);
                    }
                    if (ironMan.flightMode === 'BOOST') {
                        this.addOverdriveCharge(dt * 4.5);
                    }
                }

                if (this.overdriveActive) {
                    this.overdriveTimer -= dt;
                    ironMan.energy = ironMan.maxEnergy;
                    if (ironMan.fireCooldown > 0) {
                        ironMan.fireCooldown = Math.max(0, ironMan.fireCooldown - dt * 1.1);
                    }
                    this.overdriveAura.visible = true;
                    this.overdriveAura.position.copy(ironMan.position).add(new THREE.Vector3(0, 1.05, 0));
                    this.overdriveAura.rotation.x = this.time * 3.5;
                    this.overdriveAura.rotation.y = this.time * 2.4;
                    this.overdriveAura.material.opacity = 0.55 + 0.25 * Math.sin(this.time * 12);
                    if (this.overdriveTimer <= 0) {
                        this.overdriveActive = false;
                        this.overdriveAura.visible = false;
                        if (showBanner) showBanner('OVERDRIVE SURGE DEPLETED — STANDARD ARC OUTPUT RESTORED');
                    }
                } else {
                    this.overdriveAura.visible = false;
                }

                if (ironMan.health <= 30 && !this._lowHealthWarned) {
                    this._lowHealthWarned = true;
                    if (showBanner) showBanner('⚠️ ARMOR INTEGRITY CRITICAL — VISIT STARK PLAZA OR FORT STARK REPAIR PAD!');
                } else if (ironMan.health > 45) {
                    this._lowHealthWarned = false;
                }
            }

            // AI flying companion (follows only inside Stark Tower)
            if (ironMan && this.aiCompanion) {
                const st = this.starkTower;
                const insideTower = !!st && !!st.zones && Math.hypot(ironMan.position.x - st.zones.lobbyCenter.x, ironMan.position.z - st.zones.lobbyCenter.z) < 46 && ironMan.position.y > -12 && ironMan.position.y < 186;
                const bot = this.aiCompanion;
                bot.group.visible = insideTower;
                if (insideTower) {
                    // Shoulder/side offset so drone never crosses camera boom between player and camera
                    const shoulderOffset = new THREE.Vector3(1.2, 1.8, 0.5);
                    const desired = ironMan.position.clone().add(shoulderOffset);

                    // --- Bug 1 Fix: Ground clearance clamp via downward collider raycast ---
                    let groundY = 0;
                    const droneX = bot.group.position.x;
                    const droneZ = bot.group.position.z;
                    if (this.colliders && this.colliders.length) {
                        for (let i = 0; i < this.colliders.length; i++) {
                            const b = this.colliders[i];
                            if (b.disabled) continue;
                            const bBot = b.minY !== undefined ? b.minY : -10;
                            const bTop = b.height !== undefined ? b.height : 3.5;
                            if (droneX > b.minX && droneX < b.maxX && droneZ > b.minZ && droneZ < b.maxZ) {
                                groundY = Math.max(groundY, bTop);
                            }
                        }
                    }
                    const minHeight = groundY + 1.5;
                    desired.y = Math.max(desired.y, minHeight);

                    // Smooth follow with damping
                    bot.velocity.lerp(desired.sub(bot.group.position), 0.08);
                    bot.group.position.addScaledVector(bot.velocity, dt * 4.0);

                    // --- Bug 2 Fix: No physical collision push with player ---
                    const toPlayer = ironMan.position.clone().sub(bot.group.position);
                    const distToPlayer = toPlayer.length();
                    const minDist = 2.5;
                    if (distToPlayer < minDist && distToPlayer > 0.01) {
                        const push = toPlayer.normalize().multiplyScalar((minDist - distToPlayer) * 0.5);
                        bot.group.position.add(push);
                        bot.velocity.set(0, 0, 0);
                    }

                    // --- Bug 3 Fix: Level out rotation (no tilt), only yaw toward player ---
                    bot.group.rotation.x = THREE.MathUtils.lerp(bot.group.rotation.x, 0, dt * 5);
                    bot.group.rotation.z = THREE.MathUtils.lerp(bot.group.rotation.z, 0, dt * 5);
                    const targetYaw = Math.atan2(ironMan.position.x - bot.group.position.x, ironMan.position.z - bot.group.position.z);
                    bot.group.rotation.y = THREE.MathUtils.lerp(bot.group.rotation.y, targetYaw, dt * 5);

                    if (bot.group.userData.blades) bot.group.userData.blades.forEach(b => b.rotation.y += dt * 30);
                    this._aiSpeakCd -= dt;
                    if (this._aiSpeakCd <= 0) {
                        this._aiSpeakCd = 6.0 + Math.random() * 5.0;
                        const line = bot.speakLines[bot.lineIndex % bot.speakLines.length];
                        bot.lineIndex++;
                        if (showBanner) showBanner(`🤖 J.A.R.V.I.S. DRONE: ${line}`);
                    }
                    this._aiHoloCd -= dt;
                    if (this._aiHoloCd <= 0) {
                        this._aiHoloCd = 5.0 + Math.random() * 6.0;
                        const holo = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
                        holo.position.copy(bot.group.position).add(new THREE.Vector3(0, 0.8, 0));
                        holo.lookAt(ironMan.position);
                        this.scene.add(holo);
                        this.aiHolograms.push({ mesh: holo, life: 3.5 });
                    }
                }
                for (let i = this.aiHolograms.length - 1; i >= 0; i--) {
                    const h = this.aiHolograms[i];
                    h.life -= dt;
                    h.mesh.material.opacity = Math.max(0, h.life / 3.5 * 0.75);
                    h.mesh.position.y += dt * 0.25;
                    if (h.life <= 0) {
                        this.scene.remove(h.mesh);
                        h.mesh.geometry.dispose();
                        h.mesh.material.dispose();
                        this.aiHolograms.splice(i, 1);
                    }
                }
            }

            for (let i = this.shockwaves.length - 1; i >= 0; i--) {
                const sw = this.shockwaves[i];
                sw.age += dt;
                const p = sw.age / sw.maxAge;
                if (p >= 1) {
                    this.scene.remove(sw.mesh);
                    sw.mesh.geometry.dispose();
                    sw.mesh.material.dispose();
                    this.shockwaves.splice(i, 1);
                    continue;
                }
                const s = 1 + p * 7.5;
                sw.mesh.scale.set(s, s, s);
                sw.mesh.material.opacity = (1 - p) * 0.8;
            }

            for (let i = this.contrails.length - 1; i >= 0; i--) {
                const c = this.contrails[i];
                c.age += dt;
                const p = c.age / c.maxAge;
                if (p >= 1) {
                    this.scene.remove(c.mesh);
                    c.mesh.geometry.dispose();
                    c.mesh.material.dispose();
                    this.contrails.splice(i, 1);
                    continue;
                }
                c.mesh.scale.setScalar(1 + p * 1.4);
                c.mesh.material.opacity = (1 - p) * 0.65;
            }
        }
    }

    global.IronManEnhancements = IronManEnhancements;
})(window);
