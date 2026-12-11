/**
 * New York City Ambient Traffic, Synchronized Traffic Lights, High-Quality Vehicles & GLB NPCs
 * Features:
 * - All 26 Active High-Quality frota_*.glb Vehicles + Clearcoat Finish + Rotating Wheels + Drivable Military Tank support
 * - Synchronized 3-Aspect Overhead NYC Traffic Lights (Red / Amber / Green) at 25+ Manhattan Intersections
 * - Directional Hero-In-Front Braking, Signal Stop-Line Braking & Queue Braking
 * - 56 Realistic .glb NYC NPCs via GLBCharacterFactory (zero procedural dolls!)
 */
(function (global) {
    'use strict';

    class TrafficLightManager {
        constructor(scene, cityData, colliders = null) {
            this.scene = scene;
            this.colliders = Array.isArray(colliders) ? colliders : [];
            this.cycleTime = 0;
            this.cycleDuration = 16.0;
            this.nsState = 'GREEN';
            this.ewState = 'RED';
            this.signals = [];

            this.nsRedMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
            this.nsAmberMat = new THREE.MeshBasicMaterial({ color: 0x332200 });
            this.nsGreenMat = new THREE.MeshBasicMaterial({ color: 0x22ff55 });

            this.ewRedMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
            this.ewAmberMat = new THREE.MeshBasicMaterial({ color: 0x332200 });
            this.ewGreenMat = new THREE.MeshBasicMaterial({ color: 0x22ff55 });

            this._buildManhattanSignals(cityData);
        }

        _buildManhattanSignals(cityData) {
            const intersections = (cityData && cityData.intersections) || [];
            const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.35 });
            const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.45 });
            const mastGeo = new THREE.CylinderGeometry(0.14, 0.20, 6.2, 6);
            const armGeoNS = new THREE.BoxGeometry(0.16, 0.16, 5.4);
            const armGeoEW = new THREE.BoxGeometry(5.4, 0.16, 0.16);
            const boxGeoNS = new THREE.BoxGeometry(0.46, 1.35, 0.38);
            const boxGeoEW = new THREE.BoxGeometry(0.38, 1.35, 0.46);
            const lensGeo = new THREE.BoxGeometry(0.24, 0.24, 0.08);

            for (let i = 0; i < intersections.length; i++) {
                const ix = intersections[i];
                if (Math.abs(ix.x) > 175 || Math.abs(ix.z) > 175) continue;

                const offX = (ix.w || 16) * 0.5 + 1.4;
                const offZ = (ix.d || 16) * 0.5 + 1.4;

                // NE Corner Mast (controls N/S road approaches)
                const neGroup = new THREE.Group();
                neGroup.position.set(ix.x + offX, 0, ix.z - offZ);
                const neMast = new THREE.Mesh(mastGeo, poleMat);
                neMast.position.y = 3.1;
                const neArm = new THREE.Mesh(armGeoEW, poleMat);
                neArm.position.set(-2.5, 5.95, 0);
                const nsBox = new THREE.Mesh(boxGeoNS, housingMat);
                nsBox.position.set(-4.6, 5.45, 0);
                neGroup.add(neMast, neArm, nsBox);

                [
                    { dy: 0.38, mat: this.nsRedMat },
                    { dy: 0.0, mat: this.nsAmberMat },
                    { dy: -0.38, mat: this.nsGreenMat }
                ].forEach(l => {
                    [-0.18, 0.18].forEach(dz => {
                        const lens = new THREE.Mesh(lensGeo, l.mat);
                        lens.position.set(-4.6, 5.45 + l.dy, dz);
                        neGroup.add(lens);
                    });
                });
                this.scene.add(neGroup);
                this.colliders.push({
                    minX: ix.x + offX - 0.32, maxX: ix.x + offX + 0.32,
                    minZ: ix.z - offZ - 0.32, maxZ: ix.z - offZ + 0.32,
                    minY: 0, height: 6.3
                });

                // SW Corner Mast (controls E/W road approaches)
                const swGroup = new THREE.Group();
                swGroup.position.set(ix.x - offX, 0, ix.z + offZ);
                const swMast = new THREE.Mesh(mastGeo, poleMat);
                swMast.position.y = 3.1;
                const swArm = new THREE.Mesh(armGeoNS, poleMat);
                swArm.position.set(0, 5.95, -2.5);
                const ewBox = new THREE.Mesh(boxGeoEW, housingMat);
                ewBox.position.set(0, 5.45, -4.6);
                swGroup.add(swMast, swArm, ewBox);

                [
                    { dy: 0.38, mat: this.ewRedMat },
                    { dy: 0.0, mat: this.ewAmberMat },
                    { dy: -0.38, mat: this.ewGreenMat }
                ].forEach(l => {
                    [-0.18, 0.18].forEach(dx => {
                        const lens = new THREE.Mesh(lensGeo, l.mat);
                        lens.position.set(dx, 5.45 + l.dy, -4.6);
                        swGroup.add(lens);
                    });
                });
                this.scene.add(swGroup);
                this.colliders.push({
                    minX: ix.x - offX - 0.32, maxX: ix.x - offX + 0.32,
                    minZ: ix.z + offZ - 0.32, maxZ: ix.z + offZ + 0.32,
                    minY: 0, height: 6.3
                });

                this.signals.push({ x: ix.x, z: ix.z, stopDist: Math.max(ix.w || 16, ix.d || 16) * 0.55 });
            }
        }

        update(dt) {
            this.cycleTime = (this.cycleTime + dt) % this.cycleDuration;
            const t = this.cycleTime;
            if (t < 6.2) {
                this.nsState = 'GREEN';
                this.ewState = 'RED';
            } else if (t < 8.0) {
                this.nsState = 'AMBER';
                this.ewState = 'RED';
            } else if (t < 14.2) {
                this.nsState = 'RED';
                this.ewState = 'GREEN';
            } else {
                this.nsState = 'RED';
                this.ewState = 'AMBER';
            }

            this.nsRedMat.color.setHex(this.nsState === 'RED' ? 0xff2222 : 0x330505);
            this.nsAmberMat.color.setHex(this.nsState === 'AMBER' ? 0xffb703 : 0x332200);
            this.nsGreenMat.color.setHex(this.nsState === 'GREEN' ? 0x22ff55 : 0x053312);

            this.ewRedMat.color.setHex(this.ewState === 'RED' ? 0xff2222 : 0x330505);
            this.ewAmberMat.color.setHex(this.ewState === 'AMBER' ? 0xffb703 : 0x332200);
            this.ewGreenMat.color.setHex(this.ewState === 'GREEN' ? 0x22ff55 : 0x053312);
        }

        shouldStopAtSignal(road, tVal, direction) {
            if (!road || !this.signals.length) return false;
            const state = road.axis === 'z' ? this.nsState : this.ewState;
            if (state === 'GREEN') return false;
            const len = Math.hypot(road.x2 - road.x1, road.z2 - road.z1) || 1;
            const distToExit = (direction > 0 ? (1.0 - tVal) : tVal) * len;
            return distToExit >= 8.0 && distToExit <= 21.0;
        }
    }

    class CityTrafficManager {
        constructor(scene, cityData, gltfLoader, colliders = null) {
            this.scene = scene;
            this.cityData = cityData;
            this.loader = gltfLoader;
            this.colliders = Array.isArray(colliders) ? colliders : null;
            this.ambientVehicles = [];
            this.drivableParked = [];
            this.trafficLightManager = new TrafficLightManager(scene, cityData, this.colliders);
            this.roads = cityData.roads || [];
            this.isNight = false;
            this.onHeroBlockedCar = null;

            // 26 verified local +Z forward vehicle models spanning taxis, cruisers, hypercars, muscle V8s, sedans & 4x4 SUVs
            this.vehiclePalette = [
                { name: 'NYC Yellow Cab', color: 0xfacc15, model: 'assets/vehicles/frota_granito.glb', speed: 12.2, maxSpeed: 34, driverPreset: 'citizen_casual' },
                { name: 'NYPD Patrol Cruiser', color: 0x0284c7, model: 'assets/vehicles/frota_agata.glb', speed: 14.5, maxSpeed: 42, driverPreset: 'police_officer' },
                { name: 'Grotti Brigadeiro Hyper-GT', color: 0xdc2626, model: 'assets/vehicles/frota_brigadeiro.glb', speed: 16.5, maxSpeed: 48, driverPreset: 'protagonist' },
                { name: 'Progen Boqueirao Speedster', color: 0x2563eb, model: 'assets/vehicles/frota_boqueirao.glb', speed: 16.0, maxSpeed: 47, driverPreset: 'protagonist_suit' },
                { name: 'Obey Obsidiana Avant', color: 0x334155, model: 'assets/vehicles/frota_obsidiana.glb', speed: 13.0, maxSpeed: 39, driverPreset: 'protagonist_suit' },
                { name: 'Declasse Borralho V8 Muscle', color: 0xb91c1c, model: 'assets/vehicles/frota_borralho.glb', speed: 14.0, maxSpeed: 42, driverPreset: 'citizen_casual' },
                { name: 'Pegassi Jararaca Coupe', color: 0xf59e0b, model: 'assets/vehicles/frota_jararaca.glb', speed: 15.2, maxSpeed: 44, driverPreset: 'npc_woman' },
                { name: 'Canis Aguaceiro 4x4 SUV', color: 0x059669, model: 'assets/vehicles/frota_aguaceiro.glb', speed: 12.6, maxSpeed: 36, driverPreset: 'protagonist_coastal' },
                { name: 'Grotti Aracati Competizione', color: 0xe11d48, model: 'assets/vehicles/frota_aracati.glb', speed: 16.2, maxSpeed: 46, driverPreset: 'protagonist' },
                { name: 'Benefactor Baixio Turbo', color: 0x475569, model: 'assets/vehicles/frota_baixio.glb', speed: 14.0, maxSpeed: 40, driverPreset: 'npc_woman' },
                { name: 'Bravado Caldeira Drift Tuner', color: 0xea580c, model: 'assets/vehicles/frota_caldeira.glb', speed: 14.8, maxSpeed: 43, driverPreset: 'citizen_sport' },
                { name: 'Obey Bombom Executive', color: 0x1e293b, model: 'assets/vehicles/frota_bombom.glb', speed: 13.2, maxSpeed: 38, driverPreset: 'protagonist_suit' },
                { name: 'Canis Basalto Dakar 4x4', color: 0x15803d, model: 'assets/vehicles/frota_basalto.glb', speed: 12.4, maxSpeed: 36, driverPreset: 'protagonist_coastal' },
                { name: 'Bravado Borrasca Hemi V8', color: 0x7c3aed, model: 'assets/vehicles/frota_borrasca.glb', speed: 14.6, maxSpeed: 43, driverPreset: 'citizen_casual' },
                { name: 'Karin Caatinga RS Spec', color: 0x0ea5e9, model: 'assets/vehicles/frota_caatinga.glb', speed: 14.4, maxSpeed: 41, driverPreset: 'citizen_sport' },
                { name: 'Obey Braseiro Quattro', color: 0x64748b, model: 'assets/vehicles/frota_braseiro.glb', speed: 13.4, maxSpeed: 39, driverPreset: 'npc_woman' },
                { name: 'Canis Brasa Trail 4x4', color: 0x92400e, model: 'assets/vehicles/frota_brasa.glb', speed: 12.5, maxSpeed: 36, driverPreset: 'protagonist_coastal' },
                { name: 'Grotti Canjica Super', color: 0xd97706, model: 'assets/vehicles/frota_canjica.glb', speed: 15.8, maxSpeed: 46, driverPreset: 'protagonist' },
                { name: 'Bravado Cafune Drag V8', color: 0xbe123c, model: 'assets/vehicles/frota_cafune.glb', speed: 14.5, maxSpeed: 42, driverPreset: 'citizen_casual' },
                { name: 'Obey Candeia Sedan', color: 0x3b82f6, model: 'assets/vehicles/frota_candeia.glb', speed: 12.8, maxSpeed: 38, driverPreset: 'protagonist_suit' },
                { name: 'Bravado Chapada Classic V8', color: 0x0f766e, model: 'assets/vehicles/frota_chapada.glb', speed: 13.8, maxSpeed: 41, driverPreset: 'citizen_casual' },
                { name: 'Canis Chispa Utility 4x4', color: 0x047857, model: 'assets/vehicles/frota_chispa.glb', speed: 12.2, maxSpeed: 35, driverPreset: 'protagonist_coastal' },
                { name: 'Grotti Chuvarada GT', color: 0x9333ea, model: 'assets/vehicles/frota_chuvarada.glb', speed: 16.0, maxSpeed: 46, driverPreset: 'protagonist' },
                { name: 'Heritage Executive Sedan', color: 0x64748b, model: 'assets/vehicles/frota_ametista.glb', speed: 12.0, maxSpeed: 37, driverPreset: 'protagonist_suit' },
                { name: 'Parkside GT Roadster', color: 0x8b5cf6, model: 'assets/vehicles/frota_terral.glb', speed: 15.0, maxSpeed: 44, driverPreset: 'npc_woman' },
                { name: 'Harbor Safari SUV', color: 0x16a34a, model: 'assets/vehicles/frota_atoleiro.glb', speed: 12.8, maxSpeed: 36, driverPreset: 'protagonist_coastal' }
            ];

            this.initTraffic();
        }

        initTraffic() {
            if (!this.roads.length) return;

            const driveableRoads = this.roads.filter(r => r.type !== 'promenade_walk' && r.width >= 10.0);
            if (!driveableRoads.length) return;

            // Spawn all 26 distinct high-quality frota_*.glb NYC cars distributed across Manhattan streets
            const vehicleCount = this.vehiclePalette.length;
            const plazaRoads = driveableRoads.filter(r =>
                (Math.abs(r.z1) <= 1 && Math.abs(r.z2) <= 1 && Math.abs(r.x1) <= 115 && Math.abs(r.x2) <= 115) ||
                (Math.abs(r.x1) <= 44 && Math.abs(r.x2) <= 44 && Math.abs(r.z1) <= 90 && Math.abs(r.z2) <= 90)
            );

            for (let i = 0; i < vehicleCount; i++) {
                let roadIndex = Math.floor((i / vehicleCount) * driveableRoads.length);
                let road = driveableRoads[roadIndex];
                let tVal = (0.14 + i * 0.17) % 0.86;
                if (i < 4 && plazaRoads.length > 0) {
                    road = plazaRoads[(i * 3) % plazaRoads.length];
                    roadIndex = driveableRoads.indexOf(road);
                    tVal = i % 2 === 0 ? 0.28 : 0.72;
                }
                const typeInfo = this.vehiclePalette[i % this.vehiclePalette.length];

                const veh = {
                    id: `traffic_${i + 1}`,
                    name: typeInfo.name,
                    roadIndex: roadIndex,
                    road: road,
                    t: tVal,
                    baseSpeed: typeInfo.speed * (0.92 + (i % 3) * 0.08),
                    speed: typeInfo.speed,
                    currentSpeed: typeInfo.speed,
                    maxSpeed: typeInfo.maxSpeed || 40,
                    direction: i % 2 === 0 ? 1 : -1,
                    yOffset: 0.04,
                    chassisOffset: 0.04,
                    obb: { halfW: 1.15, halfL: 2.55, height: 1.55, roofHeight: 1.48 },
                    collisionRadius: 2.55,
                    position: new THREE.Vector3(),
                    heading: 0,
                    mesh: null,
                    headlights: [],
                    taillights: [],
                    stoppedByPlayer: false,
                    hasDriver: true,
                    driverPreset: typeInfo.driverPreset || 'citizen_casual',
                    driverExited: false,
                    isPlayerDriven: false,
                    customParked: false
                };

                this.createVehicleMesh(veh, typeInfo, i);
                this.ambientVehicles.push(veh);
                this.updateVehiclePlacementOnRoad(veh, 0.016, false);
            }
        }

        registerParkedVehicles(parkedMeshes) {
            if (!Array.isArray(parkedMeshes)) return;
            const existingMeshes = new Set(this.drivableParked.map(v => v.mesh));
            parkedMeshes.forEach((pm, idx) => {
                if (!pm || !pm.mesh || existingMeshes.has(pm.mesh)) return;
                existingMeshes.add(pm.mesh);
                if (pm.collider) pm.collider.disabled = true; // Live OBB handles collision & roof landing!
                const obb = pm.obb || { halfW: 1.18, halfL: 2.55, height: 1.58, roofHeight: 1.50 };
                this.drivableParked.push({
                    id: `parked_${this.drivableParked.length + idx + 1}`,
                    name: (pm.data && pm.data.name) || 'Stark Showcase Car',
                    mesh: pm.mesh,
                    position: pm.mesh.position,
                    heading: pm.mesh.rotation.y,
                    baseSpeed: 0,
                    currentSpeed: 0,
                    maxSpeed: 44,
                    direction: 1,
                    chassisOffset: pm.chassisOffset !== undefined ? pm.chassisOffset : 0.03,
                    yOffset: pm.mesh.position.y || 0.03,
                    obb,
                    collisionRadius: Math.max(obb.halfW, obb.halfL),
                    headlights: [],
                    taillights: [],
                    wheels: [],
                    stoppedByPlayer: false,
                    hasDriver: false,
                    driverExited: false,
                    isPlayerDriven: false,
                    customParked: true
                });
            });
        }

        createVehicleMesh(veh, typeInfo, index = 0) {
            const group = new THREE.Group();
            group.name = veh.name;

            const bodyMat = new THREE.MeshStandardMaterial({
                color: typeInfo.color,
                roughness: 0.35,
                metalness: 0.65
            });
            const cabinMat = new THREE.MeshStandardMaterial({
                color: 0x0f172a,
                roughness: 0.15,
                metalness: 0.9
            });
            const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });

            const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, 4.9), bodyMat);
            chassis.position.y = 0.62;
            chassis.castShadow = false;
            chassis.receiveShadow = false;
            group.add(chassis);

            const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.66, 2.5), cabinMat);
            cabin.position.set(0, 1.24, -0.2);
            cabin.castShadow = false;
            cabin.receiveShadow = false;
            group.add(cabin);

            const wheelGeo = new THREE.CylinderGeometry(0.40, 0.40, 0.34, 12);
            wheelGeo.rotateZ(Math.PI / 2);
            [[-1.02, 0.40, 1.45], [1.02, 0.40, 1.45], [-1.02, 0.40, -1.45], [1.02, 0.40, -1.45]].forEach(([wx, wy, wz]) => {
                const wheel = new THREE.Mesh(wheelGeo, wheelMat);
                wheel.position.set(wx, wy, wz);
                wheel.castShadow = false;
                wheel.receiveShadow = false;
                group.add(wheel);
            });

            const headMat = new THREE.MeshStandardMaterial({
                color: 0xffffff,
                emissive: 0xfef08a,
                emissiveIntensity: this.isNight ? 1.8 : 0.2
            });
            [-0.65, 0.65].forEach(hx => {
                const hl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.1), headMat);
                hl.position.set(hx, 0.62, 2.02);
                group.add(hl);
                veh.headlights.push(hl);
            });

            const tailMat = new THREE.MeshStandardMaterial({
                color: 0xdc2626,
                emissive: 0xdc2626,
                emissiveIntensity: this.isNight ? 1.5 : 0.3
            });
            [-0.65, 0.65].forEach(tx => {
                const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.1), tailMat);
                tl.position.set(tx, 0.62, -2.02);
                group.add(tl);
                veh.taillights.push(tl);
            });

            veh.mesh = group;
            this.scene.add(group);

            // Stagger GLB replacement cleanly while preserving current position, rotation & driver state
            if (this.loader && typeInfo.model && window.GTACityMap) {
                const staggerMs = 60 + (index % 8) * 90;
                setTimeout(() => {
                    const prevPos = veh.mesh ? veh.mesh.position.clone() : veh.position.clone();
                    this._mountGLBOnVehicle(typeInfo.model, veh, prevPos, veh.heading, group);
                }, staggerMs);
            }
        }

        _mountGLBOnVehicle(modelPath, veh, worldPos, headingRad = 0, placeholderGroup = null, onReady = null, mountOpts = {}) {
            if (!this.loader || !modelPath || !window.GTACityMap) return;
            window.GTACityMap.loadGLBCached(this.loader, modelPath).then(glbScene => {
                const prevPos = placeholderGroup ? placeholderGroup.position.clone() : (worldPos ? worldPos.clone() : veh.position.clone());
                const prevRotY = placeholderGroup ? placeholderGroup.rotation.y : headingRad;
                const holder = new THREE.Group();
                holder.name = veh.name || 'VehicleGLB';
                if (mountOpts.preRotateY) {
                    glbScene.rotation.y = mountOpts.preRotateY;
                }
                holder.add(glbScene);
                holder.updateMatrixWorld(true);
                let box = new THREE.Box3().setFromObject(holder);
                let size = box.getSize(new THREE.Vector3());

                // Auto-align forward axis to +Z if an unannotated vehicle GLB was exported sideways along X
                if (!mountOpts.preRotateY && !mountOpts.preserveOrientation && size.x > size.z * 1.18) {
                    glbScene.rotation.y += Math.PI / 2;
                    holder.updateMatrixWorld(true);
                    box = new THREE.Box3().setFromObject(holder);
                    size = box.getSize(new THREE.Vector3());
                }

                // Real-life vehicle dimensions: preserve raw automotive proportions (~4.7-5.8m length, ~1.45-2.04m height)
                // instead of shrinking SUVs/cars below 1.86m Hero height
                let s;
                if (mountOpts.targetLength) {
                    s = mountOpts.targetLength / (size.z || Math.max(size.x, size.y, size.z) || 1);
                } else {
                    const desiredLen = THREE.MathUtils.clamp((size.z || 4.8) * 1.05, 4.95, 5.75);
                    s = desiredLen / (size.z || 1);
                    if (size.x * s > 2.68 && !veh.isTank && !veh.isAircraft) {
                        s = Math.max(4.65 / (size.z || 1), 2.66 / (size.x || 1));
                    }
                    if (size.y * s < 1.44 && !veh.isAircraft) {
                        s = Math.min(s * 1.12, 1.46 / (size.y || 1));
                    }
                }
                holder.scale.set(s, s, s);
                holder.updateMatrixWorld(true);
                let sb = new THREE.Box3().setFromObject(holder);

                // Recenter horizontal mesh pivot onto local (0, 0) so rotated OBB matches visual bumper/sides accurately
                const centerOffX = (sb.min.x + sb.max.x) * 0.5;
                const centerOffZ = (sb.min.z + sb.max.z) * 0.5;
                if (Math.abs(centerOffX) > 0.03 || Math.abs(centerOffZ) > 0.03) {
                    glbScene.position.x -= centerOffX / s;
                    glbScene.position.z -= centerOffZ / s;
                    holder.updateMatrixWorld(true);
                    sb = new THREE.Box3().setFromObject(holder);
                }

                const sbSize = sb.getSize(new THREE.Vector3());
                const baseDeckY = (veh.deckY !== undefined) ? veh.deckY : 0.0;
                veh.chassisOffset = Math.max(0.02, -sb.min.y + 0.02);
                veh.yOffset = baseDeckY + veh.chassisOffset;
                const halfW = Math.max(0.75, sbSize.x * 0.48);
                const halfL = Math.max(1.6, sbSize.z * 0.49);
                const fullH = Math.max(1.2, sbSize.y);
                const roofH = veh.isAircraft ? fullH * 0.72 : (veh.isTank ? fullH * 0.85 : fullH * 0.96);
                veh.obb = { halfW, halfL, height: fullH, roofHeight: roofH };
                veh.collisionRadius = Math.max(halfW, halfL);

                // Bind native sculpted Farol / Lanterna materials + upgrade clearcoat car paint & collect wheels (NO shadows!)
                veh.headlights = [];
                veh.taillights = [];
                veh.wheels = [];
                glbScene.traverse(node => {
                    if (!node.isMesh || !node.material) return;
                    node.castShadow = false;
                    node.receiveShadow = false;
                    const nm = (node.name || '').toLowerCase();
                    if (nm.includes('roda') || nm.includes('wheel') || nm.includes('pneu') || nm.includes('tire')) {
                        veh.wheels.push(node);
                    }
                    const mList = Array.isArray(node.material) ? node.material : [node.material];
                    mList.forEach(mat => {
                        const mn = (mat.name || '').toLowerCase();
                        if (nm.includes('lanterna') || mn.includes('lanterna') || nm.includes('tail')) {
                            if (!mat.emissive) mat.emissive = new THREE.Color(0xdc2626);
                            else mat.emissive.setHex(0xdc2626);
                            veh.taillights.push({ material: mat });
                        } else if (nm.includes('farol') || mn.includes('farol') || nm.includes('head')) {
                            if (!mat.emissive) mat.emissive = new THREE.Color(0xfef08a);
                            else mat.emissive.setHex(0xfef08a);
                            veh.headlights.push({ material: mat });
                        } else if (!mn.includes('pneu') && !mn.includes('rubber') && !mn.includes('tire') && !mn.includes('glass') && !mn.includes('vidro')) {
                            if (!mountOpts.matteMilitary) {
                                mat.metalness = Math.max(0.55, mat.metalness || 0.58);
                                mat.roughness = Math.min(0.28, mat.roughness || 0.26);
                                if ('envMapIntensity' in mat) mat.envMapIntensity = 1.15;
                            }
                        }
                    });
                });

                holder.position.set(prevPos.x, veh.yOffset, prevPos.z);
                holder.rotation.y = prevRotY;
                veh.position.set(prevPos.x, veh.yOffset, prevPos.z);
                veh.heading = prevRotY;
                if (placeholderGroup) this.scene.remove(placeholderGroup);
                veh.mesh = holder;
                this.scene.add(holder);
                if (typeof onReady === 'function') onReady(veh);
            }).catch(() => {});
        }

        registerCustomVehicle(vehObj) {
            if (!vehObj) return null;
            this.drivableParked.push(vehObj);
            return vehObj;
        }

        getVehiclePalette() {
            return this.vehiclePalette.map((v, idx) => ({
                index: idx,
                name: v.name,
                color: v.color,
                model: v.model,
                maxSpeed: v.maxSpeed
            }));
        }

        spawnCustomDrivableCar(paletteIdxOrName, worldPos, headingRad = 0, opts = {}) {
            let idx = typeof paletteIdxOrName === 'number' ? paletteIdxOrName : 0;
            if (typeof paletteIdxOrName === 'string') {
                const q = paletteIdxOrName.toLowerCase();
                const found = this.vehiclePalette.findIndex(v => v.name.toLowerCase().includes(q) || v.model.toLowerCase().includes(q));
                if (found >= 0) idx = found;
            }
            idx = ((idx % this.vehiclePalette.length) + this.vehiclePalette.length) % this.vehiclePalette.length;
            const spec = this.vehiclePalette[idx];

            const slotKey = opts.slotKey || null;
            if (slotKey) {
                const existingIdx = this.drivableParked.findIndex(v => v.slotKey === slotKey);
                if (existingIdx >= 0) {
                    const old = this.drivableParked[existingIdx];
                    if (old.isPlayerDriven) return old; // Don't delete car while hero sits inside it
                    if (old.mesh) this.scene.remove(old.mesh);
                    this.drivableParked.splice(existingIdx, 1);
                }
            }

            const placeholder = new THREE.Group();
            placeholder.name = spec.name;
            const pMat = new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.35, metalness: 0.72 });
            const pBody = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.55, 3.85), pMat);
            pBody.position.y = 0.45;
            placeholder.add(pBody);
            placeholder.position.set(worldPos.x, worldPos.y + 0.04, worldPos.z);
            placeholder.rotation.y = headingRad;
            this.scene.add(placeholder);

            const veh = {
                id: slotKey || `custom_car_${Date.now()}_${this.drivableParked.length}`,
                slotKey,
                name: spec.name,
                paletteIndex: idx,
                deckY: worldPos.y,
                chassisOffset: 0.04,
                yOffset: worldPos.y + 0.04,
                position: new THREE.Vector3(worldPos.x, worldPos.y + 0.04, worldPos.z),
                heading: headingRad,
                baseSpeed: 0,
                currentSpeed: 0,
                maxSpeed: spec.maxSpeed || 46,
                direction: 1,
                mesh: placeholder,
                headlights: [],
                taillights: [],
                stoppedByPlayer: false,
                hasDriver: false,
                driverExited: false,
                isPlayerDriven: false,
                customParked: true,
                floorTag: opts.floorTag || '3F_SHOWROOM'
            };
            this.drivableParked.push(veh);
            this._mountGLBOnVehicle(spec.model, veh, worldPos, headingRad, placeholder, opts.onReady);
            return veh;
        }

        updateVehiclePlacementOnRoad(veh, delta = 0.016, smoothTurn = false) {
            const curRoad = veh.road;
            if (!curRoad || !veh.mesh) return;
            const rdx = curRoad.x2 - curRoad.x1;
            const rdz = curRoad.z2 - curRoad.z1;
            const angle = Math.atan2(rdx, rdz);
            const laneOffset = (curRoad.lanes >= 4 ? -2.3 : -2.2) * veh.direction;
            const curX = THREE.MathUtils.lerp(curRoad.x1, curRoad.x2, veh.t) + Math.cos(angle) * laneOffset;
            const curZ = THREE.MathUtils.lerp(curRoad.z1, curRoad.z2, veh.t) - Math.sin(angle) * laneOffset;

            veh.position.set(curX, veh.yOffset || 0.04, curZ);
            veh.mesh.position.copy(veh.position);
            veh.heading = veh.direction > 0 ? angle : angle + Math.PI;
            if (smoothTurn) {
                let diff = veh.heading - veh.mesh.rotation.y;
                diff = (diff + Math.PI) % (Math.PI * 2) - Math.PI;
                if (diff < -Math.PI) diff += Math.PI * 2;
                veh.mesh.rotation.y += diff * Math.min(1, delta * 7.5);
            } else {
                veh.mesh.rotation.y = veh.heading;
            }
        }

        update(delta, playerPos, playerVehicleMesh) {
            if (this.trafficLightManager) this.trafficLightManager.update(delta);
            if (!this.ambientVehicles.length) return;

            const driveableRoads = this.roads.filter(r => r.type !== 'promenade_walk' && r.width >= 10.0);
            if (!driveableRoads.length) return;

            const allVehicles = this.drivableParked.length
                ? this.ambientVehicles.concat(this.drivableParked)
                : this.ambientVehicles;

            for (let idx = 0; idx < this.ambientVehicles.length; idx++) {
                const veh = this.ambientVehicles[idx];
                if (!veh.mesh) continue;
                if (veh.isPlayerDriven || veh.customParked) {
                    veh.stoppedByPlayer = false;
                    continue;
                }

                const fwdX = Math.sin(veh.mesh.rotation.y);
                const fwdZ = Math.cos(veh.mesh.rotation.y);

                const myHalfL = (veh.obb && veh.obb.halfL) || 2.55;
                const myHalfW = (veh.obb && veh.obb.halfW) || 1.18;

                // 1. Reactive Hero-In-Front Braking: stop cleanly well ahead of main character (OBB bumper clearance!)
                let blockedByHero = false;
                let hardStopClear = false;
                if (playerPos && !playerVehicleMesh && playerPos.y < 3.4) {
                    const hdx = playerPos.x - veh.position.x;
                    const hdz = playerPos.z - veh.position.z;
                    const distSq = hdx * hdx + hdz * hdz;
                    if (distSq < 400.0) {
                        const fwdProj = hdx * fwdX + hdz * fwdZ;
                        const latDist = Math.abs(hdx * fwdZ - hdz * fwdX);
                        const frontDist = fwdProj - myHalfL;
                        if ((frontDist > -0.2 && frontDist < 14.5 && latDist < myHalfW + 1.65) || (distSq < (myHalfL + 1.6) * (myHalfL + 1.6) && fwdProj > -0.6)) {
                            blockedByHero = true;
                            if (frontDist > -0.4 && frontDist < 2.2 && latDist < myHalfW + 0.9) {
                                hardStopClear = true;
                            }
                        }
                    }
                }

                // 2. Forward Vehicle Queue Braking: stop smoothly behind lead cars using true bumper-to-bumper OBB length
                let blockedByTraffic = false;
                for (let j = 0; j < allVehicles.length; j++) {
                    const other = allVehicles[j];
                    if (other === veh || !other.mesh) continue;
                    const odx = other.position.x - veh.position.x;
                    const odz = other.position.z - veh.position.z;
                    const distSq = odx * odx + odz * odz;
                    if (distSq < 180.0) {
                        const oHalfL = (other.obb && other.obb.halfL) || 2.55;
                        const fwdProj = odx * fwdX + odz * fwdZ;
                        const latDist = Math.abs(odx * fwdZ - odz * fwdX);
                        const gapReq = myHalfL + oHalfL + 4.8;
                        if (fwdProj > 0.5 && fwdProj < gapReq && latDist < myHalfW + 1.45) {
                            blockedByTraffic = true;
                            break;
                        }
                    }
                }

                const wasStoppedByHero = veh.stoppedByPlayer;
                veh.stoppedByPlayer = blockedByHero;
                if (blockedByHero && !wasStoppedByHero && typeof this.onHeroBlockedCar === 'function') {
                    this.onHeroBlockedCar(veh);
                }

                // 2b. Synchronized Manhattan Traffic Light Braking (stop cleanly before Red/Amber crosswalks!)
                const blockedBySignal = this.trafficLightManager
                    ? this.trafficLightManager.shouldStopAtSignal(veh.road, veh.t, veh.direction)
                    : false;

                // Accelerate or Brake Smoothly (ABS emergency clamp prevents touching hero!)
                if (blockedByHero) {
                    veh.currentSpeed = hardStopClear ? 0 : Math.max(0, veh.currentSpeed - 95.0 * delta);
                    if (veh.currentSpeed < 0.25) veh.currentSpeed = 0;
                } else if (blockedByTraffic || blockedBySignal) {
                    veh.currentSpeed = Math.max(0, veh.currentSpeed - 28.0 * delta);
                } else {
                    veh.currentSpeed = Math.min(veh.baseSpeed, veh.currentSpeed + 14.0 * delta);
                }
                veh.speed = veh.currentSpeed;

                // Illuminate Brake Taillights & subtle suspension nose-dive when slowing or stopped!
                const brakeOn = blockedByHero || blockedByTraffic || blockedBySignal || veh.currentSpeed < veh.baseSpeed * 0.45;
                const tailTarget = brakeOn ? 2.6 : (this.isNight ? 1.5 : 0.25);
                for (let t = 0; t < veh.taillights.length; t++) {
                    if (veh.taillights[t].material) veh.taillights[t].material.emissiveIntensity = tailTarget;
                }
                const targetPitch = (brakeOn && veh.currentSpeed > 1.2) ? 0.024 : (veh.currentSpeed < veh.baseSpeed * 0.85 && !brakeOn ? -0.012 : 0.0);
                veh.mesh.rotation.x = THREE.MathUtils.lerp(veh.mesh.rotation.x || 0, targetPitch, Math.min(1, delta * 8.0));

                if (veh.currentSpeed <= 0.01) continue;
                if (veh.wheels && veh.wheels.length) {
                    const spin = veh.currentSpeed * delta * 2.4;
                    for (let w = 0; w < veh.wheels.length; w++) veh.wheels[w].rotation.x += spin;
                }

                const road = veh.road;
                const dx = road.x2 - road.x1;
                const dz = road.z2 - road.z1;
                const roadLen = Math.hypot(dx, dz) || 1;
                const step = (veh.currentSpeed * delta) / roadLen;
                veh.t += step * veh.direction;

                if (veh.t >= 1.0 || veh.t <= 0.0) {
                    const hitEnd = veh.t >= 1.0;
                    const juncX = hitEnd ? road.x2 : road.x1;
                    const juncZ = hitEnd ? road.z2 : road.z1;

                    const connected = [];
                    for (let rIdx = 0; rIdx < driveableRoads.length; rIdx++) {
                        const cand = driveableRoads[rIdx];
                        if (cand === road) continue;
                        if (Math.hypot(cand.x1 - juncX, cand.z1 - juncZ) < 12.0) {
                            connected.push({ road: cand, dir: 1, t: 0.04 });
                        } else if (Math.hypot(cand.x2 - juncX, cand.z2 - juncZ) < 12.0) {
                            connected.push({ road: cand, dir: -1, t: 0.96 });
                        }
                    }

                    if (connected.length > 0) {
                        const pick = connected[Math.floor(Math.random() * connected.length)];
                        veh.road = pick.road;
                        veh.direction = pick.dir;
                        veh.t = pick.t;
                    } else {
                        veh.direction *= -1;
                        veh.t = THREE.MathUtils.clamp(veh.t, 0.04, 0.96);
                    }
                }

                this.updateVehiclePlacementOnRoad(veh, delta, true);
            }
        }

        setNightMode(isNight) {
            this.isNight = isNight;
            const headIntensity = isNight ? 2.0 : 0.2;
            const tailIntensity = isNight ? 1.6 : 0.25;

            this.ambientVehicles.concat(this.drivableParked).forEach(veh => {
                (veh.headlights || []).forEach(hl => {
                    if (hl.material) hl.material.emissiveIntensity = headIntensity;
                });
                (veh.taillights || []).forEach(tl => {
                    if (tl.material) tl.material.emissiveIntensity = tailIntensity;
                });
            });
        }

        getNearestVehicle(pos, maxDist = 6.5) {
            if (!pos) return null;
            let closest = null;
            let minDist = maxDist;
            const pool = this.ambientVehicles.concat(this.drivableParked);
            for (let i = 0; i < pool.length; i++) {
                const veh = pool[i];
                if (!veh.mesh || veh.isPlayerDriven) continue;
                const d = Math.hypot(veh.position.x - pos.x, veh.position.z - pos.z);
                if (d < minDist && Math.abs(veh.position.y - pos.y) < 4.0) {
                    minDist = d;
                    closest = veh;
                }
            }
            return closest;
        }
    }

    // Non-Tony NPC pedestrians disabled cleanly (cars & synchronized traffic signals remain active)
    global.TrafficLightManager = TrafficLightManager;
    global.CityTrafficManager = CityTrafficManager;
})(window);
