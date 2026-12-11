/**
 * Iron Man 3D Suit Controller, Aerodynamic Flight Physics, Repulsors, Unibeam & Micro-Missiles
 * Reuses player.glb (armored vanguard + visor + Mixamo skeleton) & player_casual_man.glb (Tony Stark)
 */
(function (global) {
    'use strict';

    const SUIT_MARKS = {
        mark1: {
            name: 'MARK I (Cave Prototype — Hammered Steel)',
            isMark1Rig: true,
            armorHex: 0x64748b,
            accentHex: 0x475569,
            panelHex: 0x334155,
            visorHex: 0x334155,
            visorEmissive: 0x38bdf8,
            coreHex: 0xbae6fd,
            metalness: 0.78,
            roughness: 0.48
        }
    };

    const suitArmorTexCache = new Map();
    function getSuitArmorTextures(markKey, spec) {
        if (suitArmorTexCache.has(markKey)) return suitArmorTexCache.get(markKey);
        const S = 512;
        const cAlb = document.createElement('canvas'); cAlb.width = S; cAlb.height = S;
        const cRgh = document.createElement('canvas'); cRgh.width = S; cRgh.height = S;
        const gA = cAlb.getContext('2d'), gR = cRgh.getContext('2d');
        const colMain = '#' + new THREE.Color(spec.armorHex).getHexString();
        const colSeam = '#' + new THREE.Color(spec.panelHex || 0x1e293b).getHexString();

        gA.fillStyle = colMain;
        gA.fillRect(0, 0, S, S);
        gR.fillStyle = '#303030';
        gR.fillRect(0, 0, S, S);

        // Sleek horizontal brushed titanium alloy grain + subtle engraved panel seams (zero checkerboard!)
        for (let y = 0; y < S; y += 4) {
            const tint = ((y * 17) % 13) / 13;
            gA.fillStyle = `rgba(255,255,255,${(0.02 + tint * 0.04).toFixed(3)})`;
            gA.fillRect(0, y, S, 2);
        }
        gA.strokeStyle = colSeam;
        gA.lineWidth = 1.5;
        gA.globalAlpha = 0.35;
        for (let y = 0; y < S; y += 128) {
            gA.beginPath(); gA.moveTo(0, y); gA.lineTo(S, y); gA.stroke();
        }
        for (let x = 0; x < S; x += 128) {
            gA.beginPath(); gA.moveTo(x, 0); gA.lineTo(x, S); gA.stroke();
        }
        gA.globalAlpha = 1.0;

        const map = new THREE.CanvasTexture(cAlb);
        const roughnessMap = new THREE.CanvasTexture(cRgh);
        map.wrapS = map.wrapT = THREE.RepeatWrapping;
        roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
        map.repeat.set(2, 2);
        roughnessMap.repeat.set(2, 2);
        if ('colorSpace' in map) map.colorSpace = THREE.SRGBColorSpace;
        const out = { map, roughnessMap };
        suitArmorTexCache.set(markKey, out);
        return out;
    }

    class IronManSuitController {
        constructor(scene, camera, gltfLoader, audioBank, explosionSys, spawnCfg = null) {
            this.scene = scene;
            this.camera = camera;
            this.loader = gltfLoader;
            this.audioBank = audioBank;
            this.explosionSys = explosionSys;

            // Kinematics & Aerodynamics
            const sx = spawnCfg && typeof spawnCfg.x === 'number' ? spawnCfg.x : 0.0;
            const sy = spawnCfg && typeof spawnCfg.y === 'number' ? spawnCfg.y : 0.16;
            const sz = spawnCfg && typeof spawnCfg.z === 'number' ? spawnCfg.z : 10.0;
            const syaw = spawnCfg && typeof spawnCfg.yaw === 'number' ? spawnCfg.yaw : Math.PI;
            this.spawnPos = new THREE.Vector3(sx, sy, sz);
            this.spawnYaw = syaw;

            this.position = this.spawnPos.clone();
            this.velocity = new THREE.Vector3(0, 0, 0);
            this.rotationY = syaw;
            this.camYaw = syaw;
            this.camPitch = 0.22;
            this._camDist = 4.7;
            this._camPivotY = sy + 1.48;
            this.bodyPitch = 0;
            this.bodyRoll = 0;
            this.radius = 0.55;
            this.gravity = 22.0;

            // Flight & Suit State (Mark II + Mark I + Civilian Tony only)
            this.inArmor = true;
            this.suitMarkKey = 'mark1';
            this.flightMode = 'GROUND'; // 'GROUND' | 'HOVER' | 'CRUISE' | 'BOOST'
            this.isGrounded = true;
            this.surfaceHeight = 0.0;
            this.airTime = 0;
            this._prevYaw = 0;
            this.spaceWasPressed = false;
            this.lastSpaceTapTime = 0;
            this.handGesture = null;
            this.handGestureTimer = 0;
            this.canEquipMark1 = true;

            // Vitals & Arc Reactor Power
            this.health = 100;
            this.maxHealth = 100;
            this.energy = 100;
            this.maxEnergy = 100;
            this.kneeCompression = 0;
            this.kneeCompVel = 0;
            this.dashCooldown = 0;
            this._dashPressed = false;

            // Weapons (1: Repulsors, 2: Unibeam, 3: Micro-Missiles, 4: Napalm Flamethrower, 5: Incendiary Barrage)
            this.activeWeapon = 1;
            this.fireCooldown = 0;
            this.armAimTimer = 0;
            this.unibeamActive = false;
            this.flameActiveTimer = 0;
            this.projectiles = [];
            this.particles = [];
            this._flameSprites = [];
            this._flamePoolCursor = 0;
            this._firePoolCd = 0;
            this._lastSoundMach = false;
            this.thrusterBurstTimer = 0;
            this.lastTurnYaw = syaw;

            // Scene Visual Hierarchy
            this.modelWrapper = new THREE.Group();
            this.scene.add(this.modelWrapper);
            this.armorMesh = null;
            this.civilianMesh = null;
            this.humanController = null;
            this.mark1Controller = null;
            this.humanOutfitIdx = 0;
            this._crouching = false;
            this.activeMesh = null;
            this.canEquipMark1 = false;
            this._activeInterior = null;
            this.isDriving = false;
            this.drivenVehicle = null;
            this.driveSpeed = 0;
            this.driveYaw = 0;
            this.driveSteer = 0;
            this.suitUpAnimTimer = 0;
            this.suitUpDuration = 1.25;
            this._pendingSuitMark = null;
            this._suitUpSwapped = false;
            this._onSuitUpComplete = null;
            this.isRidingLift = false;
            this.bodyScanRing = new THREE.Mesh(
                new THREE.TorusGeometry(0.76, 0.036, 8, 32),
                new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
            );
            this.bodyScanRing.rotation.x = Math.PI / 2;
            this.bodyScanRing.visible = false;
            this.modelWrapper.add(this.bodyScanRing);

            this.armorMixer = null;
            this.armorActions = {};
            this.currentAnimName = 'Idle';
            this.bones = {};

            // Cybernetic FX Meshes & Afterburner Lights
            this.arcCoreMesh = null;
            this.arcLight = null;
            this.shoulderPods = [];
            this.gauntletStrips = [];
            this.energyShieldMesh = null;
            this.shieldTimer = 0;
            this.bootFlames = [];
            this.bootOuterFlames = [];
            this.handJetFlames = [];
            this.palmGlows = [];
            this.machCone = null;
            this.machRing = null;
            this.unibeamMesh = null;
            this.unibeamCorona = null;
            this.thrusterLight = new THREE.PointLight(0x38bdf8, 0, 14);
            this.scene.add(this.thrusterLight);
            this.muzzleLight = new THREE.PointLight(0xff7b1a, 0, 18);
            this.scene.add(this.muzzleLight);
            this.contactShadow = this.createContactShadow();
            this.scene.add(this.contactShadow);

            // Dynamic Jet Turbine & Weapon Audio Synthesizer
            this.audioCtx = null;
            this.thrusterOsc = null;
            this.thrusterNoiseNode = null;
            this.thrusterGain = null;
            this.thrusterNoiseGain = null;

            this.isReady = false;
            this.initParticles();
            this.initUnibeamMesh();
            this.initMachCone();
            this.loadModels();
        }

        createContactShadow() {
            const c = document.createElement('canvas');
            c.width = 128;
            c.height = 128;
            const ctx = c.getContext('2d');
            const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
            g.addColorStop(0, 'rgba(0,0,0,0.75)');
            g.addColorStop(0.5, 'rgba(0,0,0,0.32)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, 128, 128);
            const tex = new THREE.CanvasTexture(c);
            const mesh = new THREE.Mesh(
                new THREE.PlaneGeometry(1.7, 1.7),
                new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.8 })
            );
            mesh.rotation.x = -Math.PI / 2;
            mesh.position.y = 0.02;
            return mesh;
        }

        initMachCone() {
            const geo = new THREE.ConeGeometry(1.28, 2.8, 24, 1, true);
            geo.rotateX(Math.PI / 2);
            const mat = new THREE.MeshBasicMaterial({
                color: 0xe0f2fe,
                transparent: true,
                opacity: 0.0,
                side: THREE.DoubleSide,
                depthWrite: false
            });
            this.machCone = new THREE.Mesh(geo, mat);
            this.machCone.position.set(0, 1.0, 0.85);
            this.machCone.visible = false;
            this.modelWrapper.add(this.machCone);

            const ringGeo = new THREE.TorusGeometry(1.15, 0.08, 8, 28);
            this.machRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
                color: 0xbae6fd, transparent: true, opacity: 0.0, depthWrite: false
            }));
            this.machRing.position.set(0, 1.0, 0.45);
            this.machRing.visible = false;
            this.modelWrapper.add(this.machRing);
        }

        initUnibeamMesh() {
            const geo = new THREE.CylinderGeometry(0.14, 0.24, 90, 12, 1, true);
            geo.translate(0, 45, 0);
            geo.rotateX(Math.PI / 2);
            const mat = new THREE.MeshBasicMaterial({
                color: 0xe0f2fe,
                transparent: true,
                opacity: 0.94,
                side: THREE.DoubleSide,
                blending: THREE.AdditiveBlending,
                depthWrite: false
            });
            this.unibeamMesh = new THREE.Mesh(geo, mat);
            this.unibeamMesh.visible = false;
            this.scene.add(this.unibeamMesh);

            const coronaGeo = new THREE.CylinderGeometry(0.32, 0.56, 90, 12, 1, true);
            coronaGeo.translate(0, 45, 0);
            coronaGeo.rotateX(Math.PI / 2);
            this.unibeamCorona = new THREE.Mesh(coronaGeo, new THREE.MeshBasicMaterial({
                color: 0x38bdf8, transparent: true, opacity: 0.45, side: THREE.DoubleSide,
                blending: THREE.AdditiveBlending, depthWrite: false
            }));
            this.unibeamCorona.visible = false;
            this.scene.add(this.unibeamCorona);
        }

        initParticles() {
            const pGeo = new THREE.SphereGeometry(0.09, 6, 6);
            for (let i = 0; i < 96; i++) {
                const m = new THREE.Mesh(
                    pGeo,
                    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0 })
                );
                m.visible = false;
                this.scene.add(m);
                this.particles.push({ mesh: m, vel: new THREE.Vector3(), life: 0, maxLife: 1 });
            }

            // Pooled volumetric radial fire billboard sprites for realistic Flamethrower & Thruster fire bursts
            const fc = document.createElement('canvas');
            fc.width = 64; fc.height = 64;
            const fg = fc.getContext('2d');
            const grad = fg.createRadialGradient(32, 32, 2, 32, 32, 30);
            grad.addColorStop(0.0, 'rgba(255,252,225,1.0)');
            grad.addColorStop(0.28, 'rgba(255,175,35,0.92)');
            grad.addColorStop(0.65, 'rgba(234,58,10,0.48)');
            grad.addColorStop(1.0, 'rgba(90,10,0,0.0)');
            fg.fillStyle = grad;
            fg.fillRect(0, 0, 64, 64);
            this._fireTex = new THREE.CanvasTexture(fc);

            for (let i = 0; i < 42; i++) {
                const sp = new THREE.Sprite(new THREE.SpriteMaterial({
                    map: this._fireTex,
                    color: 0xffedd5,
                    transparent: true,
                    opacity: 0,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false
                }));
                sp.visible = false;
                this.scene.add(sp);
                this._flameSprites.push({ sprite: sp, vel: new THREE.Vector3(), life: 0, maxLife: 0.5, scale0: 0.5 });
            }
        }

        emitFlameSprite(pos, vel, scale0 = 0.75, life = 0.45, colorHex = 0xffb703) {
            const item = this._flameSprites[this._flamePoolCursor % this._flameSprites.length];
            this._flamePoolCursor = (this._flamePoolCursor + 1) % this._flameSprites.length;
            item.sprite.position.copy(pos);
            item.vel.copy(vel);
            item.life = life;
            item.maxLife = life;
            item.scale0 = scale0;
            item.sprite.material.color.setHex(colorHex);
            item.sprite.material.opacity = 0.95;
            item.sprite.scale.setScalar(scale0);
            item.sprite.visible = true;
        }

        emitParticle(pos, vel, colorHex = 0x38bdf8, life = 0.45, scale = 1.0) {
            for (let i = 0; i < this.particles.length; i++) {
                const p = this.particles[i];
                if (p.life <= 0) {
                    p.mesh.position.copy(pos);
                    p.vel.copy(vel);
                    p.life = life;
                    p.maxLife = life;
                    p.baseScale = scale;
                    p.mesh.material.color.setHex(colorHex);
                    p.mesh.material.opacity = 0.85;
                    p.mesh.scale.setScalar(scale);
                    p.mesh.visible = true;
                    return;
                }
            }
        }

        loadModels() {
            // Build fallback armor proxy
            this.buildFallbackArmor();
            this._pendingHumanRetract = false;
            this._humanCallbacks = [];
            this._mark1Loading = false;
            this.isReady = true;
        }

        mountSuitEnergyShield(handNode) {
            if (!handNode || handNode.userData._hasSuitShield) return;
            handNode.userData._hasSuitShield = true;
            const shieldGrp = new THREE.Group();
            const hexShield = new THREE.Mesh(
                new THREE.CylinderGeometry(0.42, 0.42, 0.018, 6),
                new THREE.MeshBasicMaterial({
                    color: 0x38bdf8, transparent: true, opacity: 0.44,
                    side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
                })
            );
            hexShield.rotation.x = Math.PI / 2;
            const hexRim = new THREE.Mesh(
                new THREE.TorusGeometry(0.41, 0.018, 6, 6),
                new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.88 })
            );
            shieldGrp.add(hexShield, hexRim);
            shieldGrp.position.set(0.05, -0.05, 0.14);
            shieldGrp.visible = false;
            handNode.add(shieldGrp);
            handNode.userData.energyShieldMesh = shieldGrp;
        }

        ensureHumanController(onReady = null) {
            if (this.humanController) {
                if (this.humanController.isReady && typeof onReady === 'function') onReady(this.humanController);
                else if (typeof onReady === 'function') this._humanCallbacks.push(onReady);
                return this.humanController;
            }
            if (typeof onReady === 'function') this._humanCallbacks.push(onReady);
            if (!window.IronManHumanController) return null;

            this.humanController = new window.IronManHumanController(this.scene, this.camera, {
                embeddedMode: true,
                parentGroup: this.modelWrapper,
                showSunglasses: true,
                outfitIndex: 0
            });
            this.humanController.rootGroup.visible = !this.inArmor;
            this.civilianMesh = this.humanController.rootGroup;
            this.humanController.onModelLoaded = () => {
                if (!this.inArmor || this._pendingHumanRetract) {
                    this._pendingHumanRetract = false;
                    this.setArmorActive(false);
                } else {
                    this.humanController.rootGroup.visible = false;
                }
                while (this._humanCallbacks.length) {
                    const cb = this._humanCallbacks.shift();
                    try { cb(this.humanController); } catch (e) {}
                }
            };
            return this.humanController;
        }

        ensureMark1Controller(onReady = null) {
            if (this.mark1Controller) {
                if (typeof onReady === 'function') onReady(this.mark1Controller);
                return Promise.resolve(this.mark1Controller);
            }
            if (this._mark1Loading) return this._mark1Loading;
            const loadClass = window.Mark1SuitController
                ? Promise.resolve(window.Mark1SuitController)
                : (window.ensureMark1Module ? window.ensureMark1Module() : Promise.resolve(null));
            this._mark1Loading = loadClass.then(Mark1Cls => {
                if (Mark1Cls && !this.mark1Controller) {
                    this.mark1Controller = new Mark1Cls(this.scene, this.camera, {
                        embeddedMode: true,
                        parentGroup: this.modelWrapper
                    });
                    this.mark1Controller.rootGroup.visible = this.inArmor && this.suitMarkKey === 'mark1';
                    if (this.inArmor && this.suitMarkKey === 'mark1') {
                        this.setArmorActive(true);
                    }
                }
                this._mark1Loading = null;
                if (this.mark1Controller && typeof onReady === 'function') onReady(this.mark1Controller);
                return this.mark1Controller;
            });
            return this._mark1Loading;
        }

        warmupSecondaryRigs() {
            setTimeout(() => this.ensureHumanController(), 600);
            setTimeout(() => this.ensureMark1Controller((m1) => {
                if (m1 && m1.bones && m1.bones.LeftHand) this.mountSuitEnergyShield(m1.bones.LeftHand);
            }), 1100);
        }

        buildFallbackArmor() {
            const g = new THREE.Group();
            g.userData.isFallbackProxy = true;
            const body = new THREE.Mesh(
                new THREE.CylinderGeometry(0.24, 0.2, 0.8, 16),
                new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.90, roughness: 0.18 })
            );
            body.position.y = 1.15;
            g.add(body);
            const head = new THREE.Mesh(
                new THREE.SphereGeometry(0.15, 16, 16),
                new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.92, roughness: 0.16, emissive: 0x38bdf8, emissiveIntensity: 0.22 })
            );
            head.position.y = 1.68;
            g.add(head);
            this.attachCybernetics(g);
            this.modelWrapper.add(g);
            this.armorMesh = g;
            this.setArmorActive(this.inArmor);
        }

        attachCybernetics(armorPivot, rawModel = null) {
            const targetModel = rawModel || armorPivot;
            const prevWrapRot = this.modelWrapper.rotation.y;
            const prevWrapPos = this.modelWrapper.position.clone();
            this.modelWrapper.position.set(0, 0, 0);
            this.modelWrapper.rotation.set(0, 0, 0);
            this.modelWrapper.updateMatrixWorld(true);

            this.suitOverlayMats = { accent: null, primary: null, glow: null };
            this.flightFlaps = [];

            const overlayPrimaryMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.90, roughness: 0.18 });
            const overlayAccentMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.88, roughness: 0.22 });
            const overlayGlowMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
            this.suitOverlayMats = { primary: overlayPrimaryMat, accent: overlayAccentMat, glow: overlayGlowMat };

            // Helper: mounts sculpted 3D armor attachment aligned cleanly to character world (+Z forward) into any bone!
            const mountInBoneWorldForward = (bone, worldOrigin, buildFn) => {
                const grp = new THREE.Group();
                const sScale = bone ? (bone.getWorldScale(new THREE.Vector3()).y || 1) : 1;
                const invS = 1 / sScale;
                buildFn(grp, invS);
                if (bone) {
                    const localPt = bone.worldToLocal(worldOrigin.clone());
                    const boneWQ = bone.getWorldQuaternion(new THREE.Quaternion());
                    grp.position.copy(localPt);
                    grp.quaternion.copy(boneWQ.invert());
                    bone.add(grp);
                } else {
                    grp.position.copy(worldOrigin);
                    armorPivot.add(grp);
                }
                return grp;
            };

            // Raycast front chest surface (+Z -> -Z) so Arc Reactor & Sculpted Chestplate sit flush on exterior torso!
            const ray = new THREE.Raycaster(new THREE.Vector3(0, 1.36, 1.8), new THREE.Vector3(0, 0, -1));
            const chestHits = ray.intersectObject(targetModel, true);
            const chestWorld = chestHits.length > 0
                ? chestHits[0].point.clone().add(new THREE.Vector3(0, 0, 0.012))
                : new THREE.Vector3(0, 1.36, 0.16);

            // 1. Sculpted Chest Beveled Glowing Arc Reactor Collar (tight & flush on sternum!)
            mountInBoneWorldForward(this.bones.spine2, chestWorld, (grp, invS) => {
                const outerBezel = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.082 * invS, 0.088 * invS, 0.022 * invS, 18),
                    overlayAccentMat
                );
                outerBezel.rotation.x = Math.PI / 2;
                const innerRing = new THREE.Mesh(
                    new THREE.TorusGeometry(0.062 * invS, 0.010 * invS, 8, 24),
                    overlayPrimaryMat
                );
                innerRing.position.z = 0.012 * invS;

                const coreMesh = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.052 * invS, 0.052 * invS, 0.014 * invS, 16),
                    overlayGlowMat
                );
                coreMesh.rotation.x = Math.PI / 2;
                coreMesh.position.z = 0.012 * invS;
                this.arcCoreMesh = coreMesh;

                this.arcLight = new THREE.PointLight(0x38bdf8, 1.9, 7.5);
                this.arcLight.position.z = 0.25 * invS;
                grp.add(outerBezel, innerRing, coreMesh, this.arcLight);

                // Sculpted Multi-Barrel Shoulder Micro-Missile Launcher Pods (pop up when Weapon [3] is active)
                this.shoulderPods = [];
                [-1, 1].forEach(side => {
                    const pod = new THREE.Group();
                    const housing = new THREE.Mesh(
                        new THREE.CylinderGeometry(0.048 * invS, 0.056 * invS, 0.135 * invS, 12),
                        overlayAccentMat
                    );
                    housing.rotation.x = Math.PI / 2;
                    pod.add(housing);

                    const cap = new THREE.Mesh(
                        new THREE.CylinderGeometry(0.052 * invS, 0.052 * invS, 0.016 * invS, 12),
                        overlayPrimaryMat
                    );
                    cap.rotation.x = Math.PI / 2;
                    cap.position.z = 0.068 * invS;
                    pod.add(cap);

                    [[-0.018, 0.018], [0.018, 0.018], [-0.018, -0.018], [0.018, -0.018]].forEach(([mx, my]) => {
                        const tube = new THREE.Mesh(
                            new THREE.CylinderGeometry(0.011 * invS, 0.011 * invS, 0.024 * invS, 8),
                            overlayGlowMat
                        );
                        tube.rotation.x = Math.PI / 2;
                        tube.position.set(mx * invS, my * invS, 0.072 * invS);
                        pod.add(tube);
                    });

                    pod.position.set(side * 0.175 * invS, 0.145 * invS, -0.095 * invS);
                    grp.add(pod);
                    this.shoulderPods.push({ mesh: pod, baseY: 0.145 * invS, invS });
                });
            });

            // 2. Sculpted Helmet Gold/Titanium Brow & Glowing Cyan Eye Slits (Head Bone, zero floating cheek slabs!)
            const headRay = new THREE.Raycaster(new THREE.Vector3(0, 1.69, 1.4), new THREE.Vector3(0, 0, -1));
            const headHits = headRay.intersectObject(targetModel, true);
            const headFront = headHits.length > 0
                ? headHits[0].point.clone().add(new THREE.Vector3(0, 0, 0.005))
                : new THREE.Vector3(0, 1.69, 0.11);
            mountInBoneWorldForward(this.bones.head, headFront, (grp, invS) => {
                const brow = new THREE.Mesh(new THREE.BoxGeometry(0.115 * invS, 0.022 * invS, 0.018 * invS), overlayAccentMat);
                brow.position.set(0, 0.028 * invS, 0.002 * invS);
                grp.add(brow);

                [-1, 1].forEach(side => {
                    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.036 * invS, 0.012 * invS, 0.016 * invS), overlayGlowMat);
                    eye.position.set(side * 0.032 * invS, 0.006 * invS, 0.009 * invS);
                    eye.rotation.z = side * -0.14;
                    grp.add(eye);
                });
            });

            // 5. Palm Repulsor Emitters + Stabilizer Jet Cones
            this.palmGlows = [];
            this.handJetFlames = [];
            [this.bones.leftHand, this.bones.rightHand].forEach(hand => {
                if (!hand) return;
                const invS = 1 / (hand.getWorldScale(new THREE.Vector3()).y || 1);
                const palm = new THREE.Mesh(
                    new THREE.SphereGeometry(0.055 * invS, 10, 10),
                    new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
                );
                palm.position.set(0, 0.04 * invS, 0.02 * invS);
                hand.add(palm);
                this.palmGlows.push(palm);

                const hConeGeo = new THREE.ConeGeometry(0.055 * invS, 0.42 * invS, 8);
                hConeGeo.rotateX(Math.PI);
                const hFlame = new THREE.Mesh(hConeGeo, new THREE.MeshBasicMaterial({
                    color: 0xf97316, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false
                }));
                hFlame.position.set(0, -0.18 * invS, 0.02 * invS);
                hFlame.visible = false;
                hand.add(hFlame);
                this.handJetFlames.push(hFlame);
            });

            // 5b. Forearm Repulsor Gauntlet Power Conduits + 3D Hexagonal Energy Shield
            this.gauntletStrips = [];
            [this.bones.leftForeArm, this.bones.rightForeArm].forEach(fa => {
                if (!fa) return;
                const invS = 1 / (fa.getWorldScale(new THREE.Vector3()).y || 1);
                const strip = new THREE.Mesh(
                    new THREE.BoxGeometry(0.026 * invS, 0.16 * invS, 0.026 * invS),
                    overlayGlowMat
                );
                strip.position.set(0, 0.08 * invS, 0.042 * invS);
                fa.add(strip);
                this.gauntletStrips.push(strip);
            });

            if (this.bones.leftHand) {
                const invS = 1 / (this.bones.leftHand.getWorldScale(new THREE.Vector3()).y || 1);
                const shieldGrp = new THREE.Group();
                const hexShield = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.42 * invS, 0.42 * invS, 0.018 * invS, 6),
                    new THREE.MeshBasicMaterial({
                        color: 0x38bdf8, transparent: true, opacity: 0.42,
                        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
                    })
                );
                hexShield.rotation.x = Math.PI / 2;
                const hexRim = new THREE.Mesh(
                    new THREE.TorusGeometry(0.41 * invS, 0.018 * invS, 6, 6),
                    new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.85 })
                );
                shieldGrp.add(hexShield, hexRim);
                shieldGrp.position.set(0, 0.06 * invS, 0.14 * invS);
                shieldGrp.visible = false;
                this.bones.leftHand.add(shieldGrp);
                this.energyShieldMesh = shieldGrp;
            }

            // 6. Dual-Layer Supersonic Boot Thruster Afterburners (Plasma Core + Fiery Combustion Envelope!)
            this.bootFlames = [];
            this.bootOuterFlames = [];
            [this.bones.leftFoot, this.bones.rightFoot].forEach((foot, idx) => {
                if (foot) {
                    const invS = 1 / (foot.getWorldScale(new THREE.Vector3()).y || 1);
                    const flameGeo = new THREE.ConeGeometry(0.075 * invS, 0.58 * invS, 10);
                    flameGeo.rotateX(Math.PI);
                    const flame = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({
                        color: 0xe0f2fe, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false
                    }));
                    flame.visible = false;
                    flame.position.set(0, -0.18 * invS, 0);

                    const outerGeo = new THREE.ConeGeometry(0.135 * invS, 0.88 * invS, 10);
                    outerGeo.rotateX(Math.PI);
                    const outer = new THREE.Mesh(outerGeo, new THREE.MeshBasicMaterial({
                        color: 0xf97316, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false
                    }));
                    outer.visible = false;
                    outer.position.set(0, -0.26 * invS, 0);

                    foot.add(flame, outer);
                    this.bootFlames.push(flame);
                    this.bootOuterFlames.push(outer);
                } else {
                    const fallbackFlame = new THREE.Mesh(
                        new THREE.ConeGeometry(0.09, 0.55, 10),
                        new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending })
                    );
                    fallbackFlame.rotation.x = Math.PI;
                    fallbackFlame.position.set(idx === 0 ? -0.14 : 0.14, -0.25, 0);
                    fallbackFlame.visible = false;
                    armorPivot.add(fallbackFlame);
                    this.bootFlames.push(fallbackFlame);
                }
            });

            this.modelWrapper.position.copy(prevWrapPos);
            this.modelWrapper.rotation.y = prevWrapRot;
            this.modelWrapper.updateMatrixWorld(true);
        }

        setStarkInteriorState(interiorState) {
            this._activeInterior = interiorState || null;
            this.canEquipMark1 = true;
        }

        triggerHandGesture(type = 'salute') {
            this.handGesture = type;
            this.handGestureTimer = 1.15;
            if (this.suitMarkKey === 'mark1' && this.mark1Controller && this.mark1Controller.triggerHandGesture) {
                this.mark1Controller.triggerHandGesture(type);
            }
            return type;
        }

        applySuitVariant(markKey) {
            if (!SUIT_MARKS[markKey]) return false;
            if (markKey === 'mark1' && !this.canEquipMark1) {
                return false;
            }
            this.suitMarkKey = markKey;
            const spec = SUIT_MARKS[markKey];

            if (spec.isMark1Rig) {
                this.ensureMark1Controller();
                if (this.inArmor) this.setArmorActive(true);
                return true;
            }
            if (this.inArmor) this.setArmorActive(true);
            if (!this.armorMesh) return true;

            const suitTex = getSuitArmorTextures(markKey, spec);
            if (this.suitOverlayMats) {
                if (this.suitOverlayMats.primary) {
                    this.suitOverlayMats.primary.color.setHex(spec.armorHex);
                    this.suitOverlayMats.primary.metalness = spec.metalness;
                    this.suitOverlayMats.primary.roughness = spec.roughness;
                }
                if (this.suitOverlayMats.accent) {
                    this.suitOverlayMats.accent.color.setHex(spec.accentHex || spec.armorHex);
                    this.suitOverlayMats.accent.metalness = spec.metalness;
                    this.suitOverlayMats.accent.roughness = spec.roughness;
                }
                if (this.suitOverlayMats.glow) {
                    this.suitOverlayMats.glow.color.setHex(spec.coreHex);
                }
            }

            this.armorMesh.traverse(node => {
                if (!node.isMesh || !node.material) return;
                if (node === this.arcCoreMesh || this.palmGlows.includes(node) || this.bootFlames.includes(node)) return;
                if (this.suitOverlayMats && Object.values(this.suitOverlayMats).includes(node.material)) return;
                const meshName = (node.name || '').toLowerCase();
                const mats = Array.isArray(node.material) ? node.material : [node.material];
                mats.forEach(mat => {
                    const mName = (mat.name || '').toLowerCase();
                    if (meshName.includes('visor') || mName.includes('visor')) {
                        if (mat.color) mat.color.setHex(spec.panelHex || spec.visorHex);
                        if (mat.emissive) {
                            mat.emissive.setHex(spec.visorEmissive);
                            mat.emissiveIntensity = 0.25;
                        }
                        mat.metalness = 0.92;
                        mat.roughness = 0.14;
                    } else {
                        if (mat.color) mat.color.setHex(0xffffff);
                        mat.map = suitTex.map;
                        mat.roughnessMap = suitTex.roughnessMap;
                        mat.metalness = spec.metalness;
                        mat.roughness = spec.roughness;
                    }
                    mat.needsUpdate = true;
                });
            });

            if (this.arcCoreMesh) this.arcCoreMesh.material.color.setHex(spec.coreHex);
            if (this.arcLight) this.arcLight.color.setHex(spec.coreHex);
        }

        setArmorActive(enabled) {
            this.inArmor = enabled;
            if (!enabled) this.ensureHumanController();
            const showMark1 = enabled && this.suitMarkKey === 'mark1' && !!this.mark1Controller;
            if (this.armorMesh) this.armorMesh.visible = enabled && !showMark1;
            if (this.mark1Controller) this.mark1Controller.rootGroup.visible = showMark1;
            if (this.humanController) this.humanController.rootGroup.visible = !enabled;

            if (!enabled) {
                this.activeMesh = this.humanController ? this.humanController.rootGroup : this.civilianMesh;
                if (this.flightMode !== 'GROUND') {
                    this.flightMode = 'GROUND';
                }
            } else if (showMark1) {
                this.activeMesh = this.mark1Controller.rootGroup;
            } else {
                this.activeMesh = this.armorMesh;
            }
        }

        toggleMark1Faceplate() {
            if (this.suitMarkKey === 'mark1' && this.mark1Controller && this.mark1Controller.isReady) {
                return this.mark1Controller.toggleFaceplate();
            }
            return null;
        }

        async cycleHumanOutfit() {
            // Main character is locked to the signature Tony Stark Black Shirt outfit (player_casual_man.glb).
            if (!this.humanController || !window.HUMAN_OUTFITS) return null;
            this.humanOutfitIdx = 0;
            const outfit = window.HUMAN_OUTFITS[0];
            await this.humanController.loadOutfit(outfit);
            if (!this.inArmor) {
                this.humanController.rootGroup.visible = true;
                this.activeMesh = this.humanController.rootGroup;
            }
            return `${outfit.shortName || outfit.name} (Locked)`;
        }

        startSuitUpSequence(targetMark = null, starkTower = null, onComplete = null) {
            this.initAudio();
            let chosen = targetMark || this.suitMarkKey || 'mark1';
            if (!SUIT_MARKS[chosen]) chosen = 'mark1';
            this._fallbackFromMark1 = false;
            if (this.inArmor) this.setArmorActive(false);
            this._pendingSuitMark = chosen;
            this._suitUpSwapped = false;
            this._onSuitUpComplete = onComplete;
            this.suitUpAnimTimer = this.suitUpDuration;
            this.playNanotechDeploySfx(true);
            if (starkTower && starkTower.triggerSuitUpGantry) {
                starkTower.triggerSuitUpGantry(this.position);
            }
            return true;
        }

        toggleEnergyShield() {
            if (!this.inArmor || this.isDriving) return false;
            if (this.shieldTimer > 0) {
                this.shieldTimer = 0;
                if (this.energyShieldMesh) this.energyShieldMesh.visible = false;
                return false;
            }
            if (this.energy < 10) return false;
            this.energy = Math.max(0, this.energy - 10);
            this.shieldTimer = 5.5;
            if (this.energyShieldMesh) this.energyShieldMesh.visible = true;
            this.playRepulsorSfx();
            return true;
        }

        toggleSuitDeploy() {
            this.initAudio();
            const nextState = !this.inArmor;
            if (!nextState) {
                this._pendingHumanRetract = true;
                this.ensureHumanController();
            }
            this._fallbackFromMark1 = false;
            if (!SUIT_MARKS[this.suitMarkKey]) this.suitMarkKey = 'mark1';
            this.setArmorActive(nextState);
            this.playNanotechDeploySfx(nextState);

            // Nanotech particle flash around body
            for (let i = 0; i < 12; i++) {
                this.emitParticle(
                    this.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.35 + Math.random() * 1.3, (Math.random() - 0.5) * 0.8)),
                    new THREE.Vector3((Math.random() - 0.5) * 4.5, Math.random() * 2.5, (Math.random() - 0.5) * 4.5),
                    nextState ? 0x38bdf8 : 0xfbbf24,
                    0.22,
                    0.42
                );
            }
            return nextState;
        }

        playAnimation(name, fade = 0.18) {
            if (!this.inArmor || !this.armorActions[name] || this.currentAnimName === name) return;
            const prev = this.armorActions[this.currentAnimName];
            const next = this.armorActions[name];
            next.reset().setEffectiveWeight(1).setEffectiveTimeScale(1);
            if (prev) prev.crossFadeTo(next, fade, true);
            next.play();
            this.currentAnimName = name;
        }

        // --- Audio Synthesizer ---
        initAudio() {
            if (this.audioCtx) return;
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            try {
                this.audioCtx = new AC();
                this.thrusterOsc = this.audioCtx.createOscillator();
                this.thrusterGain = this.audioCtx.createGain();
                this.thrusterOsc.type = 'sawtooth';
                this.thrusterOsc.frequency.value = 65;
                this.thrusterGain.gain.value = 0.0;
                const filter = this.audioCtx.createBiquadFilter();
                filter.type = 'lowpass';
                filter.frequency.value = 280;
                this.thrusterOsc.connect(filter);
                filter.connect(this.thrusterGain);
                this.thrusterGain.connect(this.audioCtx.destination);
                this.thrusterOsc.start();

                const buf = this.audioCtx.createBuffer(1, this.audioCtx.sampleRate * 2, this.audioCtx.sampleRate);
                const ch = buf.getChannelData(0);
                for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
                const noiseSrc = this.audioCtx.createBufferSource();
                noiseSrc.buffer = buf;
                noiseSrc.loop = true;
                this.thrusterNoiseFilter = this.audioCtx.createBiquadFilter();
                this.thrusterNoiseFilter.type = 'bandpass';
                this.thrusterNoiseFilter.frequency.value = 420;
                this.thrusterNoiseFilter.Q.value = 0.8;
                this.thrusterNoiseGain = this.audioCtx.createGain();
                this.thrusterNoiseGain.gain.value = 0;
                noiseSrc.connect(this.thrusterNoiseFilter);
                this.thrusterNoiseFilter.connect(this.thrusterNoiseGain);
                this.thrusterNoiseGain.connect(this.audioCtx.destination);
                noiseSrc.start();
                this.thrusterNoiseNode = noiseSrc;
            } catch (e) {}
        }

        updateThrusterAudio(speed, active) {
            if (!this.audioCtx || !this.thrusterGain || (this.audioBank && this.audioBank.muted)) {
                if (this.thrusterGain) this.thrusterGain.gain.value = 0;
                if (this.thrusterNoiseGain) this.thrusterNoiseGain.gain.value = 0;
                return;
            }
            const targetGain = active ? Math.min(0.14, 0.04 + speed * 0.0014) : 0;
            const targetFreq = 65 + Math.min(185, speed * 2.2);
            this.thrusterGain.gain.setTargetAtTime(targetGain, this.audioCtx.currentTime, 0.06);
            this.thrusterOsc.frequency.setTargetAtTime(targetFreq, this.audioCtx.currentTime, 0.06);
            if (this.thrusterNoiseGain && this.thrusterNoiseFilter) {
                const nGain = active ? Math.min(0.11, 0.02 + speed * 0.0015) : 0;
                this.thrusterNoiseGain.gain.setTargetAtTime(nGain, this.audioCtx.currentTime, 0.06);
                this.thrusterNoiseFilter.frequency.setTargetAtTime(320 + Math.min(1600, speed * 18), this.audioCtx.currentTime, 0.08);
            }
        }

        playRepulsorSfx() {
            this.initAudio();
            if (!this.audioCtx || (this.audioBank && this.audioBank.muted)) return;
            try {
                const now = this.audioCtx.currentTime;
                const osc = this.audioCtx.createOscillator();
                const gain = this.audioCtx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(1150, now);
                osc.frequency.exponentialRampToValueAtTime(140, now + 0.19);
                gain.gain.setValueAtTime(0.22, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
                osc.connect(gain);
                gain.connect(this.audioCtx.destination);
                osc.start();
                osc.stop(now + 0.21);
            } catch (e) {}
        }

        playUnibeamSfx() {
            this.initAudio();
            if (!this.audioCtx || (this.audioBank && this.audioBank.muted)) return;
            try {
                const now = this.audioCtx.currentTime;
                const osc = this.audioCtx.createOscillator();
                const gain = this.audioCtx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(220, now);
                osc.frequency.linearRampToValueAtTime(520, now + 0.14);
                gain.gain.setValueAtTime(0.16, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
                osc.connect(gain);
                gain.connect(this.audioCtx.destination);
                osc.start();
                osc.stop(now + 0.26);
            } catch (e) {}
        }

        playNanotechDeploySfx(equip) {
            if (!this.audioCtx || (this.audioBank && this.audioBank.muted)) return;
            try {
                const now = this.audioCtx.currentTime;
                const osc = this.audioCtx.createOscillator();
                const gain = this.audioCtx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(equip ? 260 : 720, now);
                osc.frequency.exponentialRampToValueAtTime(equip ? 940 : 210, now + 0.24);
                gain.gain.setValueAtTime(0.18, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
                osc.connect(gain);
                gain.connect(this.audioCtx.destination);
                osc.start();
                osc.stop(now + 0.28);
            } catch (e) {}
        }

        // --- Weapons Firing ---
        getAimRayDirection() {
            const dir = new THREE.Vector3();
            this.camera.getWorldDirection(dir);
            return dir.normalize();
        }

        getWorldBoneOrigin(bone, fallbackOffset) {
            if (bone && this.inArmor) {
                const wp = new THREE.Vector3();
                bone.getWorldPosition(wp);
                return wp;
            }
            return this.position.clone().add(fallbackOffset);
        }

        raycastEnvironment(origin, dir, colliders, maxDist = 90) {
            let bestT = maxDist;
            let hit = false;
            if (dir.y < -0.005 && origin.y > 0.05) {
                const tg = (0.05 - origin.y) / dir.y;
                if (tg > 0 && tg < bestT) { bestT = tg; hit = true; }
            }
            if (colliders && colliders.length) {
                for (let step = 3; step <= maxDist; step += 2.2) {
                    if (step >= bestT) break;
                    const px = origin.x + dir.x * step;
                    const py = origin.y + dir.y * step;
                    const pz = origin.z + dir.z * step;
                    for (let i = 0; i < colliders.length; i++) {
                        const b = colliders[i];
                        if (b.disabled) continue;
                        const bBot = b.minY !== undefined ? b.minY : -10;
                        const bTop = b.height !== undefined ? b.height : 3.5;
                        if (px >= b.minX && px <= b.maxX && pz >= b.minZ && pz <= b.maxZ && py >= bBot && py <= bTop) {
                            bestT = step;
                            hit = true;
                            break;
                        }
                    }
                    if (hit) break;
                }
            }
            return { hit, dist: bestT, point: origin.clone().addScaledVector(dir, bestT) };
        }

        // Attack systems removed per user direction (no offensive fire/animations; pure flight, walk, vehicles & shield)
        fireActiveWeapon() {
            return;
        }

        updateProjectilesAndParticles(dt, enemyManager, colliders) {
            if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
            if (this.armAimTimer > 0) this.armAimTimer = Math.max(0, this.armAimTimer - dt);
            if (this.flameActiveTimer > 0) this.flameActiveTimer = Math.max(0, this.flameActiveTimer - dt);
            if (this._firePoolCd > 0) this._firePoolCd = Math.max(0, this._firePoolCd - dt);
            if (this.muzzleLight && this.muzzleLight.intensity > 0.05) {
                this.muzzleLight.intensity = Math.max(0, this.muzzleLight.intensity - dt * 22.0);
            }
            if (this.unibeamActive && this.fireCooldown <= 0.01) {
                this.unibeamActive = false;
                this.unibeamMesh.visible = false;
                if (this.unibeamCorona) this.unibeamCorona.visible = false;
            }

            for (let i = 0; i < this._flameSprites.length; i++) {
                const fs = this._flameSprites[i];
                if (fs.life <= 0) continue;
                fs.life -= dt;
                if (fs.life <= 0) {
                    fs.sprite.visible = false;
                    continue;
                }
                const prog = 1.0 - (fs.life / fs.maxLife);
                fs.vel.y += 6.5 * dt;
                fs.vel.multiplyScalar(Math.max(0, 1.0 - 1.35 * dt));
                fs.sprite.position.addScaledVector(fs.vel, dt);
                fs.sprite.position.y = Math.max(0.22, fs.sprite.position.y);
                fs.sprite.scale.setScalar(fs.scale0 * (1.0 + prog * 2.8));
                fs.sprite.material.opacity = Math.max(0, (1.0 - prog) * 0.92);
                fs.sprite.material.color.setHex(prog < 0.35 ? 0xfbbf24 : (prog < 0.72 ? 0xf97316 : 0xb91c1c));
            }

            for (let i = this.projectiles.length - 1; i >= 0; i--) {
                const p = this.projectiles[i];
                p.life -= dt;
                if (p.life <= 0) {
                    this.scene.remove(p.mesh);
                    this.projectiles.splice(i, 1);
                    continue;
                }

                if (p.gravity) p.vel.y -= p.gravity * dt;

                if (p.type === 'missile' && p.target && p.target.alive) {
                    const toTarget = p.target.pos.clone().sub(p.mesh.position).normalize();
                    const desiredVel = toTarget.multiplyScalar(84.0);
                    p.vel.lerp(desiredVel, Math.min(1, dt * 6.5));
                    p.mesh.lookAt(p.mesh.position.clone().add(p.vel));
                }

                const step = p.vel.clone().multiplyScalar(dt);
                const stepLen = step.length();
                const subSteps = Math.max(1, Math.min(12, Math.ceil(stepLen / 0.65)));
                let hit = false;

                for (let sub = 1; sub <= subSteps && !hit; sub++) {
                    p.mesh.position.addScaledVector(step, 1 / subSteps);

                    if (enemyManager && enemyManager.checkPointHit(p.mesh.position, p.type === 'repulsor' ? 2.2 : 4.2, p.damage, this.explosionSys)) {
                        hit = true;
                        break;
                    }
                    if (window.cityTrafficRef) {
                        const carPool = (window.cityTrafficRef.ambientVehicles || []).concat(window.cityTrafficRef.drivableParked || []);
                        for (let vc = 0; vc < carPool.length; vc++) {
                            const cv = carPool[vc];
                            if (!cv || !cv.mesh || cv.isPlayerDriven) continue;
                            const cvY = (cv.position ? cv.position.y : 0) + 1.0;
                            const rHit = (cv.collisionRadius || 2.1) + 0.6;
                            if (Math.abs(p.mesh.position.y - cvY) < 2.2 &&
                                Math.hypot(p.mesh.position.x - cv.position.x, p.mesh.position.z - cv.position.z) <= rHit) {
                                hit = true;
                                if (cv.currentSpeed !== undefined) cv.currentSpeed = 0;
                                if (this.explosionSys) {
                                    const r = p.type === 'firebomb' ? 8.2 : (p.type === 'missile' ? 6.5 : 3.2);
                                    this.explosionSys.trigger(p.mesh.position, r);
                                }
                                break;
                            }
                        }
                        if (hit) break;
                    }
                    if (p.mesh.position.y <= 0.15) {
                        hit = true;
                        if (this.explosionSys) {
                            const r = p.type === 'firebomb' ? 8.8 : (p.type === 'missile' ? 7.2 : 3.4);
                            this.explosionSys.trigger(p.mesh.position, r);
                            if ((p.type === 'firebomb' || p.type === 'missile') && this.explosionSys.triggerFireBlast) {
                                this.explosionSys.triggerFireBlast(p.mesh.position, p.type === 'firebomb' ? 4.4 : 2.6, 3.8);
                            }
                        }
                        break;
                    }
                    if (colliders) {
                        for (let c = 0; c < colliders.length; c++) {
                            const b = colliders[c];
                            if (b.disabled) continue;
                            const bBot = b.minY !== undefined ? b.minY : -10;
                            const maxY = b.height !== undefined ? b.height : 4.0;
                            if (p.mesh.position.y >= bBot && p.mesh.position.y <= maxY &&
                                p.mesh.position.x >= b.minX && p.mesh.position.x <= b.maxX &&
                                p.mesh.position.z >= b.minZ && p.mesh.position.z <= b.maxZ) {
                                hit = true;
                                if (this.explosionSys) {
                                    const r = p.type === 'firebomb' ? 8.2 : (p.type === 'missile' ? 6.5 : 3.0);
                                    this.explosionSys.trigger(p.mesh.position, r);
                                    if (p.type === 'firebomb' && this.explosionSys.triggerFireBlast) {
                                        this.explosionSys.triggerFireBlast(p.mesh.position, 4.0, 3.5);
                                    }
                                }
                                break;
                            }
                        }
                    }
                }

                if (p.type === 'firebomb') {
                    this.emitFlameSprite(p.mesh.position, new THREE.Vector3((Math.random() - 0.5) * 2, 2.2, (Math.random() - 0.5) * 2), 0.75, 0.32, 0xf97316);
                } else if (p.type === 'missile') {
                    this.emitFlameSprite(p.mesh.position, new THREE.Vector3(0, 1.2, 0), 0.45, 0.28, 0xfbbf24);
                    this.emitParticle(p.mesh.position, new THREE.Vector3(0, 0.6, 0), 0x475569, 0.42, 1.3);
                } else if (Math.random() < 0.7) {
                    this.emitParticle(p.mesh.position, new THREE.Vector3(0, 0.3, 0), 0x38bdf8, 0.18, 0.68);
                }

                if (hit) {
                    this.scene.remove(p.mesh);
                    this.projectiles.splice(i, 1);
                }
            }

            // Update particles
            for (let i = 0; i < this.particles.length; i++) {
                const pt = this.particles[i];
                if (pt.life > 0) {
                    pt.life -= dt;
                    if (pt.life <= 0) {
                        pt.mesh.visible = false;
                        continue;
                    }
                    pt.mesh.position.addScaledVector(pt.vel, dt);
                    const prog = pt.life / pt.maxLife;
                    pt.mesh.material.opacity = prog * 0.82;
                    pt.mesh.scale.setScalar((0.35 + (1 - prog) * 0.85) * (pt.baseScale || 1.0));
                }
            }
        }

        enterVehicle(veh) {
            if (!veh || !veh.mesh) return false;
            this.isDriving = true;
            this.drivenVehicle = veh;
            veh.isPlayerDriven = true;
            veh.stoppedByPlayer = false;
            veh.currentSpeed = 0;
            this.driveSpeed = 0;
            this.driveSteer = 0;
            this.driveYaw = veh.mesh.rotation.y || veh.heading || 0;
            this.flightMode = 'GROUND';
            this.velocity.set(0, 0, 0);
            this.position.copy(veh.position);
            this.modelWrapper.visible = false;
            if (this.contactShadow) this.contactShadow.visible = false;
            this.camYaw = this.driveYaw;
            this.camPitch = 0.22;
            return true;
        }

        exitVehicle() {
            const veh = this.drivenVehicle;
            this.isDriving = false;
            this.drivenVehicle = null;
            this.driveSpeed = 0;
            this.velocity.set(0, 0, 0);
            if (veh) {
                veh.isPlayerDriven = false;
                veh.customParked = true;
                veh.currentSpeed = 0;
                const yaw = veh.mesh ? veh.mesh.rotation.y : this.driveYaw;
                const leftX = Math.cos(yaw) * 2.05;
                const leftZ = -Math.sin(yaw) * 2.05;
                const deckY = veh.position.y + 0.06;
                this.position.set(veh.position.x + leftX, deckY, veh.position.z + leftZ);
            }
            this.modelWrapper.visible = true;
            if (this.contactShadow) this.contactShadow.visible = true;
            this.isGrounded = true;
            return veh;
        }

        updateDriving(dt, keys, colliders) {
            const veh = this.drivenVehicle;
            if (!veh || !veh.mesh) {
                this.exitVehicle();
                return;
            }
            const throttle = ((keys['w'] || keys['arrowup']) ? 1 : 0) - ((keys['s'] || keys['arrowdown']) ? 1 : 0);
            const steerIn = ((keys['a'] || keys['arrowleft']) ? 1 : 0) - ((keys['d'] || keys['arrowright']) ? 1 : 0);
            const boost = !!(keys['shift'] || keys['r']);
            const handbrake = !!keys[' '];

            const topFwd = (veh.maxSpeed || 40) * (boost ? 1.28 : 1.0);
            const accel = boost ? 34.0 : 22.0;

            if (handbrake && !veh.isAircraft) {
                const drop = 44.0 * dt;
                this.driveSpeed = Math.abs(this.driveSpeed) <= drop ? 0 : this.driveSpeed - Math.sign(this.driveSpeed) * drop;
            } else if (throttle > 0) {
                this.driveSpeed = Math.min(topFwd, this.driveSpeed + accel * dt);
            } else if (throttle < 0) {
                const brk = this.driveSpeed > 0.5 ? 36.0 : 16.0;
                this.driveSpeed = Math.max(-13.5, this.driveSpeed - brk * dt);
            } else {
                const drag = 1.45;
                this.driveSpeed *= Math.max(0, 1 - drag * dt);
                if (Math.abs(this.driveSpeed) < 0.08) this.driveSpeed = 0;
            }

            this.driveSteer = THREE.MathUtils.lerp(this.driveSteer, steerIn, Math.min(1, dt * 10.0));
            if (Math.abs(this.driveSpeed) > 0.35) {
                const speedFactor = THREE.MathUtils.clamp(Math.abs(this.driveSpeed) / 7.5, 0.25, 1.0);
                const dirSign = this.driveSpeed >= 0 ? 1 : -1;
                const dYaw = this.driveSteer * 2.25 * speedFactor * dirSign * dt;
                this.driveYaw += dYaw;
                // Gentle chase-camera assist when steering
                let camDiff = this.driveYaw - this.camYaw;
                while (camDiff < -Math.PI) camDiff += Math.PI * 2;
                while (camDiff > Math.PI) camDiff -= Math.PI * 2;
                this.camYaw += camDiff * Math.min(1, dt * 2.4);
            }

            const fwdX = Math.sin(this.driveYaw);
            const fwdZ = Math.cos(this.driveYaw);
            const rawNextX = THREE.MathUtils.clamp(veh.position.x + fwdX * this.driveSpeed * dt, -485, 485);
            const rawNextZ = THREE.MathUtils.clamp(veh.position.z + fwdZ * this.driveSpeed * dt, -485, 485);
            const myOBB = veh.obb || { halfW: 1.15, halfL: 2.55, height: 1.65 };
            const myHalfW = myOBB.halfW || 1.15;
            const myHalfL = myOBB.halfL || 2.55;
            const myH = myOBB.height || 1.65;
            const cosYaw = Math.cos(this.driveYaw);
            const sinYaw = Math.sin(this.driveYaw);
            const effHalfX = Math.abs(cosYaw) * myHalfW + Math.abs(sinYaw) * myHalfL;
            const effHalfZ = Math.abs(sinYaw) * myHalfW + Math.abs(cosYaw) * myHalfL;
            const curY = veh.position.y;
            let groundDeckY = 0.0;
            const ddx = rawNextX - veh.position.x;
            const ddz = rawNextZ - veh.position.z;
            const driveDist = Math.hypot(ddx, ddz);
            const steps = Math.max(1, Math.min(36, Math.ceil(driveDist / 0.25)));
            let nx = veh.position.x;
            let nz = veh.position.z;

            for (let s = 1; s <= steps; s++) {
                nx += ddx / steps;
                nz += ddz / steps;
                if (colliders && colliders.length) {
                    for (let pass = 0; pass < 2; pass++) {
                        for (let i = 0; i < colliders.length; i++) {
                            const b = colliders[i];
                            if (b.disabled) continue;
                            const bBot = b.minY !== undefined ? b.minY : -10;
                            const bTop = b.height !== undefined ? b.height : 3.5;

                            // Track deck/rooftop/helipad surface beneath the vehicle (strict <= 0.35m step-up tolerance)
                            if (nx > b.minX - 0.5 && nx < b.maxX + 0.5 && nz > b.minZ - 0.5 && nz < b.maxZ + 0.5) {
                                if (curY >= bTop - 0.35) {
                                    groundDeckY = Math.max(groundDeckY, bTop);
                                    continue;
                                }
                            }

                            // Solid horizontal collision using exact rotated OBB envelope overlapping vehicle height band
                            if (bBot >= curY + myH + 0.15 || bTop <= curY + 0.22) continue;
                            if (nx + effHalfX > b.minX && nx - effHalfX < b.maxX && nz + effHalfZ > b.minZ && nz - effHalfZ < b.maxZ) {
                                const penL = (nx + effHalfX) - b.minX;
                                const penR = b.maxX - (nx - effHalfX);
                                const penB = (nz + effHalfZ) - b.minZ;
                                const penF = b.maxZ - (nz - effHalfZ);
                                if (Math.min(penL, penR) <= Math.min(penB, penF)) {
                                    nx = penL < penR ? b.minX - effHalfX - 0.01 : b.maxX + effHalfX + 0.01;
                                } else {
                                    nz = penB < penF ? b.minZ - effHalfZ - 0.01 : b.maxZ + effHalfZ + 0.01;
                                }
                                this.driveSpeed *= 0.25;
                            }
                        }
                    }
                }
            }

            const clearance = veh.chassisOffset !== undefined ? veh.chassisOffset : (veh.yOffset || 0.04);
            const targetCarY = groundDeckY + clearance;
            let ny = curY > targetCarY + 0.35 ? Math.max(targetCarY, curY - 24.0 * dt) : targetCarY;
            if (veh.isAircraft) {
                const airClimb = handbrake ? 22.0 : (keys['control'] ? -18.0 : 0);
                if (airClimb !== 0) {
                    ny = THREE.MathUtils.clamp(curY + airClimb * dt, targetCarY, 180);
                } else if (curY > targetCarY + 0.25) {
                    ny = Math.max(targetCarY, curY - (Math.abs(this.driveSpeed) > 8 ? 0.5 : 4.5) * dt);
                }
            }

            // Vehicle-to-vehicle solid OBB collision push-out (bumper length + side width respected accurately!)
            if (window.cityTrafficRef) {
                const b5 = window.activeStarkTower && window.activeStarkTower.boundary5m;
                const inTower = b5 &&
                    this.position.x >= b5.minX && this.position.x <= b5.maxX &&
                    this.position.z >= b5.minZ && this.position.z <= b5.maxZ;
                if (inTower) {
                    // No vehicle-to-vehicle collisions inside Stark Tower
                } else {
                    const carPool = (window.cityTrafficRef.ambientVehicles || []).concat(window.cityTrafficRef.drivableParked || []);
                for (let c = 0; c < carPool.length; c++) {
                    const other = carPool[c];
                    if (!other || other === veh || !other.mesh) continue;
                    const oY = other.position ? other.position.y : 0;
                    const oOBB = other.obb || { halfW: 1.15, halfL: 2.55, height: 1.65 };
                    if (Math.abs(ny - oY) > Math.max(myH, oOBB.height || 1.65) + 0.6) continue;

                    const oYaw = other.mesh.rotation ? other.mesh.rotation.y : (other.heading || 0);
                    const oFwdX = Math.sin(oYaw), oFwdZ = Math.cos(oYaw);
                    const oRightX = oFwdZ, oRightZ = -oFwdX;
                    const dYaw = this.driveYaw - oYaw;
                    const projW = Math.abs(Math.cos(dYaw)) * myHalfW + Math.abs(Math.sin(dYaw)) * myHalfL;
                    const projL = Math.abs(Math.sin(dYaw)) * myHalfW + Math.abs(Math.cos(dYaw)) * myHalfL;

                    const odx = nx - other.position.x;
                    const odz = nz - other.position.z;
                    const lx = odx * oRightX + odz * oRightZ;
                    const lz = odx * oFwdX + odz * oFwdZ;
                    const limW = (oOBB.halfW || 1.15) + projW;
                    const limL = (oOBB.halfL || 2.55) + projL;
                    if (Math.abs(lx) < limW && Math.abs(lz) < limL) {
                        const penW = limW - Math.abs(lx);
                        const penL = limL - Math.abs(lz);
                        let clx = lx, clz = lz;
                        if (penW <= penL) {
                            clx = (lx >= 0 ? 1 : -1) * (limW + 0.02);
                        } else {
                            clz = (lz >= 0 ? 1 : -1) * (limL + 0.02);
                        }
                        nx = other.position.x + oRightX * clx + oFwdX * clz;
                        nz = other.position.z + oRightZ * clx + oFwdZ * clz;
                        this.driveSpeed *= 0.45;
                    }
                }
            }
            }

            if (veh.wheels && veh.wheels.length && Math.abs(this.driveSpeed) > 0.05) {
                const spin = this.driveSpeed * dt * 2.4;
                for (let w = 0; w < veh.wheels.length; w++) veh.wheels[w].rotation.x += spin;
            }

            veh.position.set(nx, ny, nz);
            veh.mesh.position.copy(veh.position);
            veh.mesh.rotation.y = this.driveYaw;
            const targetPitch = (handbrake || throttle < 0) && Math.abs(this.driveSpeed) > 1.5
                ? 0.032 * Math.sign(this.driveSpeed)
                : (throttle > 0 && boost ? -0.024 : (throttle > 0 ? -0.012 : 0));
            veh.mesh.rotation.x = THREE.MathUtils.lerp(veh.mesh.rotation.x || 0, targetPitch, Math.min(1, dt * 8.5));
            veh.mesh.rotation.z = -this.driveSteer * 0.045 * Math.min(1, Math.abs(this.driveSpeed) / 14);
            veh.heading = this.driveYaw;
            veh.currentSpeed = this.driveSpeed;

            if (boost && throttle > 0 && Math.random() < 0.65) {
                const exhaustPos = new THREE.Vector3(
                    veh.position.x - fwdX * 2.1,
                    veh.position.y + 0.35,
                    veh.position.z - fwdZ * 2.1
                );
                this.emitFlameSprite(exhaustPos, new THREE.Vector3(-fwdX * 3.0, 0.7, -fwdZ * 3.0), 0.36, 0.18, 0x38bdf8);
            }

            const braking = handbrake || throttle < 0;
            if (veh.taillights) {
                const ti = braking ? 2.6 : 0.35;
                veh.taillights.forEach(tl => { if (tl.material) tl.material.emissiveIntensity = ti; });
            }

            this.position.copy(veh.position);
            this.rotationY = this.driveYaw;
            this.velocity.set(fwdX * this.driveSpeed, 0, fwdZ * this.driveSpeed);
            this.surfaceHeight = groundDeckY;
            this.isGrounded = true;
            this.updateCamera(dt, colliders);
        }

        // --- Core Physics Update ---
        update(dt, keys, colliders, enemyManager, fireHeld) {
            if (!this.isReady) return;
            dt = Math.min(dt, 0.05);

            // Real Suit-Up Sequence progression (laser scan sweep + convergent sparks + armor lock-in)
            if (this.suitUpAnimTimer > 0) {
                this.suitUpAnimTimer -= dt;
                const p = THREE.MathUtils.clamp(1.0 - (this.suitUpAnimTimer / this.suitUpDuration), 0, 1);
                if (this.bodyScanRing) {
                    this.bodyScanRing.visible = true;
                    this.bodyScanRing.position.y = 0.14 + Math.sin(p * Math.PI) * 1.72;
                    this.bodyScanRing.scale.setScalar(0.92 + Math.sin(p * Math.PI * 3) * 0.10);
                }
                if (Math.random() < 0.85) {
                    const ang = Math.random() * Math.PI * 2;
                    const startPos = this.position.clone().add(new THREE.Vector3(Math.cos(ang) * 1.4, 0.4 + Math.random() * 1.2, Math.sin(ang) * 1.4));
                    const inVel = this.position.clone().add(new THREE.Vector3(0, 1.15, 0)).sub(startPos).multiplyScalar(3.2);
                    this.emitParticle(startPos, inVel, p > 0.55 ? 0xfbbf24 : 0x38bdf8, 0.25, 0.42);
                }
                if (p >= 0.56 && !this._suitUpSwapped) {
                    this._suitUpSwapped = true;
                    const tgt = this._pendingSuitMark || 'mark85';
                    this.applySuitVariant(tgt);
                    this.setArmorActive(true);
                }
                if (this.suitUpAnimTimer <= 0) {
                    this.suitUpAnimTimer = 0;
                    if (this.bodyScanRing) this.bodyScanRing.visible = false;
                    if (typeof this._onSuitUpComplete === 'function') {
                        const cb = this._onSuitUpComplete;
                        this._onSuitUpComplete = null;
                        cb(this.suitMarkKey);
                    }
                }
            } else if (this.bodyScanRing && this.bodyScanRing.visible) {
                this.bodyScanRing.visible = false;
            }

            if (this.isRidingLift) {
                this.velocity.set(0, 0, 0);
                this.isGrounded = true;
                this.updateVisualPoseAndFX(dt);
                this.updateCamera(dt);
                return;
            }

            if (this.isDriving && this.drivenVehicle) {
                this.updateDriving(dt, keys, colliders);
                return;
            }

            // Energy auto-regeneration
            if (!this.unibeamActive) {
                this.energy = Math.min(this.maxEnergy, this.energy + 18.0 * dt);
            }

            if (fireHeld) {
                this.fireActiveWeapon(enemyManager, colliders);
            }
            this.updateProjectilesAndParticles(dt, enemyManager, colliders);

            // Input vectors relative to camera
            const fwdInput = ((keys['w'] || keys['arrowup']) ? 1 : 0) - ((keys['s'] || keys['arrowdown']) ? 1 : 0);
            const strInput = ((keys['d'] || keys['arrowright']) ? 1 : 0) - ((keys['a'] || keys['arrowleft']) ? 1 : 0);
            const ascendPressed = !!(keys[' '] || keys['j']);
            const descendPressed = !!keys['c']; // Strict C key for crouch/descend (X dedicated to Tower Defense)
            this._crouching = descendPressed && this.flightMode === 'GROUND';
            const boostPressed = !!(keys['shift'] || keys['r']);
            this._boostPressed = boostPressed;
            if (this.handGestureTimer > 0) {
                this.handGestureTimer = Math.max(0, this.handGestureTimer - dt);
                if (this.handGestureTimer <= 0) this.handGesture = null;
            }

            if (this.thrusterBurstTimer > 0) this.thrusterBurstTimer = Math.max(0, this.thrusterBurstTimer - dt);
            if (ascendPressed && !this.spaceWasPressed && this.inArmor) {
                const now = performance.now();
                if (now - this.lastSpaceTapTime < 360 || !this.isGrounded) {
                    if (this.flightMode === 'GROUND') {
                        this.flightMode = 'HOVER';
                        this.velocity.y = Math.max(this.velocity.y, 13.5);
                        this.isGrounded = false;
                        this.thrusterBurstTimer = 0.45;
                        this.initAudio();
                        for (let b = 0; b < 8; b++) {
                            const a = (b / 8) * Math.PI * 2;
                            this.emitFlameSprite(
                                this.position.clone().add(new THREE.Vector3(Math.cos(a) * 0.35, 0.25, Math.sin(a) * 0.35)),
                                new THREE.Vector3(Math.cos(a) * 4.5, 1.5, Math.sin(a) * 4.5),
                                0.65, 0.38, 0xfbbf24
                            );
                        }
                    }
                }
                this.lastSpaceTapTime = now;
            }
            this.spaceWasPressed = ascendPressed;

            // Holding Ascend past apex also engages armor flight seamlessly
            if (this.inArmor && ascendPressed && !this.isGrounded && this.airTime > 0.25 && this.flightMode === 'GROUND') {
                this.flightMode = 'HOVER';
            }

            const camFwd = new THREE.Vector3();
            this.camera.getWorldDirection(camFwd);
            camFwd.y = 0;
            if (camFwd.lengthSq() > 0.0001) camFwd.normalize();
            else camFwd.set(0, 0, -1);
            const camRight = new THREE.Vector3(-camFwd.z, 0, camFwd.x);

            const moveDir = new THREE.Vector3()
                .addScaledVector(camFwd, fwdInput)
                .addScaledVector(camRight, strInput);
            const hasMoveInput = moveDir.lengthSq() > 0.001;
            if (hasMoveInput) moveDir.normalize();

            // Combat dash (Q) for suit modes
            this.dashCooldown = Math.max(0, this.dashCooldown - dt);
            if (this.inArmor && !this.isDriving && keys['q'] && !this._dashPressed && this.dashCooldown <= 0) {
                const dashDir = hasMoveInput ? moveDir.clone() : camFwd.clone();
                if (dashDir.lengthSq() < 0.001) dashDir.set(0, 0, -1);
                dashDir.normalize();
                this.velocity.addScaledVector(dashDir, this.flightMode === 'GROUND' ? 24.0 : 42.0);
                this.dashCooldown = 1.6;
                if (this.audioBank) this.audioBank.playSfx('jump', 0.5, 260);
                for (let i = 0; i < 12; i++) {
                    const a = (i / 12) * Math.PI * 2;
                    this.emitFlameSprite(this.position.clone().add(new THREE.Vector3(Math.cos(a) * 0.5, 0.6, Math.sin(a) * 0.5)), dashDir.clone().multiplyScalar(-3.0), 0.55, 0.28, 0xfbbf24);
                }
            }
            this._dashPressed = !!keys['q'];

            const speed2D = Math.hypot(this.velocity.x, this.velocity.z);

            if (this.flightMode === 'GROUND') {
                // Ground Physics (crisp acceleration + immediate responsive braking)
                if (this.isGrounded) {
                    const baseForce = this.suitMarkKey === 'mark1' ? 54.0 : 62.0;
                    const targetForce = boostPressed ? (this.suitMarkKey === 'mark1' ? 98.0 : 118.0) : baseForce;
                    if (hasMoveInput) {
                        this.velocity.addScaledVector(moveDir, targetForce * dt);
                        const targetYaw = Math.atan2(moveDir.x, moveDir.z);
                        this.turnToward(targetYaw, dt * 15.0);
                    }
                    const damp = hasMoveInput ? 6.5 : 10.5;
                    this.velocity.x *= Math.max(0, 1 - damp * dt);
                    this.velocity.z *= Math.max(0, 1 - damp * dt);

                    if (ascendPressed) {
                        this.velocity.y = this.inArmor ? (this.suitMarkKey === 'mark1' ? 10.4 : 11.4) : 7.8;
                        this.isGrounded = false;
                        this.airTime = 0.01;
                        if (this.audioBank) this.audioBank.playSfx('jump', 0.45, 200);
                    }
                } else {
                    if (hasMoveInput) {
                        this.velocity.addScaledVector(moveDir, 20.0 * dt);
                        const targetYaw = Math.atan2(moveDir.x, moveDir.z);
                        this.turnToward(targetYaw, dt * 9.0);
                    }
                    this.velocity.y -= this.gravity * dt;
                    this.airTime += dt;
                }
            } else {
                // Iron Man Flight Mode (GROUNDED -> HOVER -> CRUISE_FLIGHT -> SUPERSONIC_BOOST)
                if (!this.inArmor) {
                    this.flightMode = 'GROUND';
                } else {
                    const wantsCruise = hasMoveInput && (boostPressed || speed2D > 19.0);
                    if (boostPressed && hasMoveInput) this.flightMode = 'BOOST';
                    else if (wantsCruise) this.flightMode = 'CRUISE';
                    else this.flightMode = 'HOVER';

                    const thrust = this.flightMode === 'BOOST' ? 165.0 : (this.flightMode === 'CRUISE' ? 95.0 : 52.0);
                    if (hasMoveInput) {
                        this.velocity.addScaledVector(moveDir, thrust * dt);
                        const targetYaw = Math.atan2(moveDir.x, moveDir.z);
                        this.turnToward(targetYaw, dt * (this.flightMode === 'BOOST' ? 6.0 : 10.0));
                        // Banking roll proportional to yaw angular velocity (max ±35°)
                        const yawDelta = targetYaw - this.rotationY;
                        const yawRate = (yawDelta - (this._prevYaw || 0)) / dt;
                        this._prevYaw = yawDelta;
                        const bankTarget = THREE.MathUtils.clamp(yawRate * 0.5, -0.61, 0.61);
                        this.bodyRoll = THREE.MathUtils.lerp(this.bodyRoll, bankTarget, 1 - Math.exp(-8 * dt));
                    } else {
                        this.bodyRoll = THREE.MathUtils.lerp(this.bodyRoll, 0, 1 - Math.exp(-8 * dt));
                    }

                    // Exponential air drag (frame-rate independent)
                    const drag = this.flightMode === 'BOOST' ? 1.9 : 2.8;
                    this.velocity.x *= Math.exp(-drag * dt);
                    this.velocity.z *= Math.exp(-drag * dt);

                    // Vertical Lift & Dive Control
                    if (ascendPressed) {
                        this.velocity.y = THREE.MathUtils.lerp(this.velocity.y, boostPressed ? 34.0 : 20.0, 1 - Math.exp(-5 * dt));
                    } else if (descendPressed) {
                        this.velocity.y = THREE.MathUtils.lerp(this.velocity.y, -28.0, 1 - Math.exp(-5.5 * dt));
                    } else if (this.flightMode === 'BOOST' && fwdInput > 0) {
                        // Match slight camera climb/dive pitch when flying fast
                        const camDir3D = new THREE.Vector3();
                        this.camera.getWorldDirection(camDir3D);
                        this.velocity.y = THREE.MathUtils.lerp(this.velocity.y, camDir3D.y * 26.0, 1 - Math.exp(-3 * dt));
                    } else {
                        // Stabilized hover altitude hold
                        this.velocity.y = THREE.MathUtils.lerp(this.velocity.y, 0, 1 - Math.exp(-7 * dt));
                    }
                    this.airTime += dt;
                }
            }

            // Integrate Next Position & Resolve Building / Rooftop / Interior Colliders (Proper Swept & Anti-Ejection Physics!)
            const prevY = this.position.y;
            const rawNextX = THREE.MathUtils.clamp(this.position.x + this.velocity.x * dt, -485, 485);
            const rawNextZ = THREE.MathUtils.clamp(this.position.z + this.velocity.z * dt, -485, 485);
            let nextY = Math.min(260, prevY + this.velocity.y * dt);

            const underFoot = (window.activeStarkTower && window.activeStarkTower.isUndergroundFootprint)
                ? window.activeStarkTower.isUndergroundFootprint(rawNextX, rawNextZ, prevY)
                : false;
            let roofSurfaceY = underFoot ? -12.0 : 0.0;
            const playerHeadH = 1.92;

            const dxTotal = rawNextX - this.position.x;
            const dzTotal = rawNextZ - this.position.z;
            const moveDist = Math.hypot(dxTotal, dzTotal);
            const steps = Math.max(1, Math.min(48, Math.ceil(moveDist / 0.22)));
            let nextX = this.position.x;
            let nextZ = this.position.z;

            for (let s = 1; s <= steps; s++) {
                nextX += dxTotal / steps;
                nextZ += dzTotal / steps;
                if (colliders && colliders.length > 0) {
                    for (let pass = 0; pass < 2; pass++) {
                        for (let i = 0; i < colliders.length; i++) {
                            const b = colliders[i];
                            if (b.disabled) continue;
                            const bBot = b.minY !== undefined ? b.minY : -10.0;
                            const bTop = b.height !== undefined ? b.height : 3.5;
                            const effR = b.isStair ? Math.min(this.radius, 0.16) : this.radius;
                            const inFootprint = (
                                nextX + effR > b.minX && nextX - effR < b.maxX &&
                                nextZ + effR > b.minZ && nextZ - effR < b.maxZ
                            );
                            if (!inFootprint) continue;

                            // 1. Standing on top, stepping onto smooth stair tread (<= 0.72m rise per step), or fast swept dive landing onto deck
                            const refY = b.isStair ? Math.max(prevY, roofSurfaceY) : prevY;
                            const stepAllowance = b.isStair ? 0.72 : 0.28;
                            if (refY >= bTop - stepAllowance || (refY >= bTop - 0.14 && nextY <= bTop + 0.12)) {
                                roofSurfaceY = Math.max(roofSurfaceY, bTop);
                                continue;
                            }

                            // 2. Overhead ceiling/lintel/arch slab strictly above waist height -> clamp vertically only, NEVER eject sideways!
                            if (bBot >= prevY + 0.95) {
                                if (nextY + playerHeadH > bBot) {
                                    nextY = Math.max(roofSurfaceY, bBot - playerHeadH - 0.02);
                                    if (this.velocity.y > 0) this.velocity.y = 0;
                                }
                                continue;
                            }

                            // 3. Solid horizontal Minimum-Translation-Vector push-out (stops tunneling & wall/glass clipping)
                            const penLeft = (nextX + this.radius) - b.minX;
                            const penRight = b.maxX - (nextX - this.radius);
                            const penBack = (nextZ + this.radius) - b.minZ;
                            const penFront = b.maxZ - (nextZ - this.radius);
                             if (Math.min(penLeft, penRight) <= Math.min(penBack, penFront)) {
                                 nextX = penLeft < penRight ? b.minX - this.radius - 0.006 : b.maxX + this.radius + 0.006;
                                 this.velocity.x = 0;
                             } else {
                                 nextZ = penBack < penFront ? b.minZ - this.radius - 0.006 : b.maxZ + this.radius + 0.006;
                                 this.velocity.z = 0;
                             }
                        }
                    }
                }
            }

            // Real-life OBB collision & walkable roof/hood/wing surfaces for ALL cars, SUVs, tanks, jets & helicopters!
            if (window.cityTrafficRef) {
                const b5 = window.activeStarkTower && window.activeStarkTower.boundary5m;
                const inTower = b5 &&
                    this.position.x >= b5.minX && this.position.x <= b5.maxX &&
                    this.position.z >= b5.minZ && this.position.z <= b5.maxZ;
                if (inTower) {
                    // No collisions between character and cars inside Stark Tower
                } else {
                    const carPool = (window.cityTrafficRef.ambientVehicles || []).concat(window.cityTrafficRef.drivableParked || []);
                const pR = Math.max(0.32, this.radius * 0.72);
                for (let c = 0; c < carPool.length; c++) {
                    const cv = carPool[c];
                    if (!cv || !cv.mesh || cv.isPlayerDriven) continue;
                    const cPos = cv.position || cv.mesh.position;
                    const cYaw = cv.mesh.rotation ? cv.mesh.rotation.y : (cv.heading || 0);
                    const obb = cv.obb || { halfW: 1.15, halfL: 2.55, height: 1.55, roofHeight: 1.48 };
                    const fwdX = Math.sin(cYaw), fwdZ = Math.cos(cYaw);
                    const rightX = fwdZ, rightZ = -fwdX;

                    const cdx = nextX - cPos.x;
                    const cdz = nextZ - cPos.z;
                    const lx = cdx * rightX + cdz * rightZ;
                    const lz = cdx * fwdX + cdz * fwdZ;
                    const limW = (obb.halfW || 1.15) + pR;
                    const limL = (obb.halfL || 2.55) + pR;
                    if (Math.abs(lx) >= limW || Math.abs(lz) >= limL) continue;

                    const baseY = cPos.y - (cv.chassisOffset !== undefined ? cv.chassisOffset : 0.02);
                    const topWalkY = baseY + (obb.roofHeight || obb.height || 1.50);
                    const fullTopY = baseY + (obb.height || 1.60);

                    if (prevY >= topWalkY - 0.36 || (prevY >= topWalkY - 0.56 && this.velocity.y < 0)) {
                        roofSurfaceY = Math.max(roofSurfaceY, topWalkY);
                        continue;
                    }
                    if (nextY >= fullTopY + 0.05 || nextY + playerHeadH <= baseY + 0.05) continue;

                    const penW = limW - Math.abs(lx);
                    const penL = limL - Math.abs(lz);
                    let clx = lx, clz = lz;
                    if (penW <= penL) {
                        clx = (lx >= 0 ? 1 : -1) * (limW + 0.01);
                    } else {
                        clz = (lz >= 0 ? 1 : -1) * (limL + 0.01);
                    }
                    nextX = cPos.x + rightX * clx + fwdX * clz;
                    nextZ = cPos.z + rightZ * clx + fwdZ * clz;
                }
            }
            }

            this.surfaceHeight = roofSurfaceY;
            if (nextY <= roofSurfaceY) {
                const impactVy = Math.abs(this.velocity.y);
                if (!this.isGrounded && impactVy > 4.0) {
                    this.kneeCompression = Math.min(0.32, impactVy * 0.025);
                    this.kneeCompVel = -impactVy * 0.2;
                    if (impactVy > 15.0 && this.inArmor) {
                        // Superhero Landing Shockwave!
                        if (this.explosionSys) {
                            this.explosionSys.trigger(new THREE.Vector3(nextX, roofSurfaceY + 0.1, nextZ), 5.5);
                        }
                        if (this.audioBank) this.audioBank.playSfx('land', 0.75, 250);
                    }
                }
                nextY = roofSurfaceY;
                this.velocity.y = 0;
                this.isGrounded = true;
                this.airTime = 0;
                if (this.flightMode !== 'GROUND' && descendPressed) {
                    this.flightMode = 'GROUND';
                }
            } else {
                this.isGrounded = false;
            }

            this.position.set(nextX, nextY, nextZ);

            this.updateVisualPoseAndFX(dt);
            this.updateCamera(dt, colliders);
        }

        turnToward(targetYaw, factor) {
            let diff = targetYaw - this.rotationY;
            diff = (diff + Math.PI) % (Math.PI * 2) - Math.PI;
            if (diff < -Math.PI) diff += Math.PI * 2;
            const prevRoll = -THREE.MathUtils.clamp(diff * 0.72, -0.68, 0.68);
            this.bodyRoll = THREE.MathUtils.lerp(this.bodyRoll, prevRoll, Math.min(1, factor));
            this.rotationY += diff * Math.min(1, factor);
        }

        updateVisualPoseAndFX(dt) {
            const speed2D = Math.hypot(this.velocity.x, this.velocity.z);
            const totalSpeed = this.velocity.length();

            if (this.kneeCompression > 0.001 || Math.abs(this.kneeCompVel) > 0.001) {
                const f = -38.0 * this.kneeCompression - 9.0 * this.kneeCompVel;
                this.kneeCompVel += f * dt;
                this.kneeCompression = Math.max(0, this.kneeCompression + this.kneeCompVel * dt);
            }

            const climbAngle = Math.atan2(this.velocity.y, Math.max(8, speed2D));
            let targetPitch = 0;
            if (this.flightMode === 'BOOST') {
                targetPitch = THREE.MathUtils.clamp(1.32 - climbAngle * 0.65, 0.25, 1.48);
            } else if (this.flightMode === 'CRUISE') {
                targetPitch = THREE.MathUtils.clamp(0.45 + (speed2D - 12) * 0.028 - climbAngle * 0.45, 0.12, 1.15);
            } else if (this.flightMode === 'HOVER') {
                targetPitch = THREE.MathUtils.clamp(speed2D * 0.016 - this.velocity.y * 0.008, -0.18, 0.36);
            } else if (speed2D > 8) {
                targetPitch = 0.14;
            }

            this.bodyPitch = THREE.MathUtils.lerp(this.bodyPitch, targetPitch, Math.min(1, dt * 8.0));
            if (this.flightMode === 'GROUND') {
                this.bodyRoll = THREE.MathUtils.lerp(this.bodyRoll, 0, Math.min(1, dt * 10));
            }

            this.modelWrapper.position.set(this.position.x, this.position.y - this.kneeCompression, this.position.z);
            this.modelWrapper.rotation.set(0, this.rotationY, 0);
            if (this.activeMesh) {
                this.activeMesh.rotation.x = this.bodyPitch;
                this.activeMesh.rotation.z = this.bodyRoll;
            }

            const isMark1Active = this.inArmor && this.suitMarkKey === 'mark1' && this.mark1Controller && this.mark1Controller.isReady;
            const isCustomRigActive = isMark1Active;
            const isFlying = this.inArmor && (this.flightMode !== 'GROUND' || (!this.isGrounded && this.velocity.y > 0));

            if (!this.inArmor && this.humanController && this.humanController.isReady) {
                this.humanController.syncEmbedded(dt, {
                    speed2D,
                    isGrounded: this.isGrounded,
                    isCrouching: !!this._crouching,
                    bodyPitch: this.bodyPitch * 0.25,
                    bodyRoll: 0
                });
            } else if (isMark1Active) {
                this.mark1Controller.syncEmbedded(dt, {
                    speed2D,
                    isGrounded: this.isGrounded,
                    isCrouching: !!this._crouching,
                    bodyPitch: this.bodyPitch,
                    bodyRoll: this.bodyRoll,
                    rotationY: this.rotationY,
                    aimDir: this.getAimRayDirection(),
                    isFlying,
                    flightMode: this.flightMode,
                    isSprinting: !!this._boostPressed,
                    shieldTimer: this.shieldTimer,
                    handGesture: this.handGesture,
                    activeWeapon: this.activeWeapon,
                    fireHeld: false
                });
                const m1Hand = this.mark1Controller.bones && this.mark1Controller.bones.LeftHand;
                if (m1Hand && !m1Hand.userData._hasSuitShield) this.mountSuitEnergyShield(m1Hand);
                const m1Shield = m1Hand && m1Hand.userData.energyShieldMesh;
                if (this.shieldTimer > 0) {
                    this.shieldTimer -= dt;
                    if (m1Shield) {
                        m1Shield.visible = true;
                        m1Shield.rotation.z += dt * 1.8;
                        const sPulse = 0.96 + Math.sin(performance.now() * 0.015) * 0.06;
                        m1Shield.scale.setScalar(sPulse);
                    }
                } else if (m1Shield) {
                    m1Shield.visible = false;
                }
            } else if (this.inArmor) {
                if (this.flightMode !== 'GROUND') {
                    this.playAnimation('Idle', 0.25);
                } else if (speed2D > 11.0) {
                    this.playAnimation('Run', 0.12);
                } else if (speed2D > 0.8) {
                    this.playAnimation('Walk', 0.14);
                } else {
                    this.playAnimation('Idle', 0.22);
                }
                if (this.armorMixer) this.armorMixer.update(dt);

                if (this.flightFlaps && this.flightFlaps.length) {
                    const openTarget = this.flightMode === 'BOOST' ? 0.86 : (this.flightMode === 'CRUISE' ? 0.56 : 0.08);
                    this.flightFlaps.forEach(fl => {
                        fl.pivot.rotation.x = THREE.MathUtils.lerp(fl.pivot.rotation.x, -openTarget, Math.min(1, dt * 8));
                    });
                }

                // Shoulder Micro-Missile Pods deploy when Weapon [3] is selected
                if (this.shoulderPods && this.shoulderPods.length) {
                    const deploy = this.activeWeapon === 3 ? 1 : 0;
                    this.shoulderPods.forEach(sp => {
                        const targetY = sp.baseY + deploy * 0.048 * sp.invS;
                        sp.mesh.position.y = THREE.MathUtils.lerp(sp.mesh.position.y, targetY, Math.min(1, dt * 10));
                        sp.mesh.rotation.x = THREE.MathUtils.lerp(sp.mesh.rotation.x, deploy * 0.22, Math.min(1, dt * 10));
                    });
                }

                // 3D Hexagonal Energy Shield timer & shimmer
                if (this.shieldTimer > 0) {
                    this.shieldTimer -= dt;
                    if (this.energyShieldMesh) {
                        this.energyShieldMesh.visible = true;
                        this.energyShieldMesh.rotation.z += dt * 1.8;
                        const sPulse = 0.96 + Math.sin(performance.now() * 0.015) * 0.06;
                        this.energyShieldMesh.scale.setScalar(sPulse);
                    }
                    if (this.shieldTimer <= 0 && this.energyShieldMesh) {
                        this.energyShieldMesh.visible = false;
                    }
                } else if (this.energyShieldMesh) {
                    this.energyShieldMesh.visible = false;
                }

                if (this.bones.head) {
                    this.bones.head.rotation.x = -this.bodyPitch * 0.72;
                }
                if (this.suitUpAnimTimer > 0) {
                    if (this.bones.leftArm) {
                        this.bones.leftArm.rotation.z = -0.55;
                        this.bones.leftArm.rotation.x = -0.35;
                    }
                    if (this.bones.rightArm) {
                        this.bones.rightArm.rotation.z = 0.55;
                        this.bones.rightArm.rotation.x = -0.35;
                    }
                } else if (this.flightMode !== 'GROUND') {
                    const palmStabilize = this.flightMode === 'BOOST' ? 0.14 : 0.32;
                    if (this.bones.leftArm) {
                        this.bones.leftArm.rotation.z = -palmStabilize;
                        this.bones.leftArm.rotation.x = this.flameActiveTimer > 0 ? -1.42 : 0.28;
                    }
                    if (this.bones.rightArm) {
                        this.bones.rightArm.rotation.z = palmStabilize;
                        this.bones.rightArm.rotation.x = (this.armAimTimer > 0 || this.flameActiveTimer > 0) ? -1.45 : 0.28;
                    }
                } else if (this.armAimTimer > 0 || this.flameActiveTimer > 0 || this.shieldTimer > 0) {
                    if ((this.armAimTimer > 0 || this.flameActiveTimer > 0) && this.bones.rightArm) this.bones.rightArm.rotation.x = -1.45;
                    if ((this.flameActiveTimer > 0 || this.shieldTimer > 0) && this.bones.leftArm) {
                        this.bones.leftArm.rotation.x = -1.25;
                        this.bones.leftArm.rotation.z = -0.25;
                    }
                }
            }

            const bootLen = this.flightMode === 'BOOST' ? 2.6 : (this.flightMode === 'CRUISE' ? 1.65 : 0.98);
            const flicker = 0.84 + Math.random() * 0.34;
            this.bootFlames.forEach(f => {
                f.visible = isFlying && !isCustomRigActive;
                if (f.visible) {
                    f.scale.set(1, bootLen * flicker, 1);
                    f.material.color.setHex(this.flightMode === 'BOOST' ? 0xe0f2fe : 0x7dd3fc);
                }
            });
            this.bootOuterFlames.forEach(f => {
                f.visible = isFlying && !isCustomRigActive;
                if (f.visible) {
                    f.scale.set(1 + (this.flightMode === 'BOOST' ? 0.28 : 0), bootLen * 1.25 * (0.8 + Math.random() * 0.35), 1);
                    f.material.color.setHex(this.flightMode === 'BOOST' ? 0xff7b1a : 0xfbbf24);
                }
            });
            this.handJetFlames.forEach(hf => {
                hf.visible = isFlying && !isCustomRigActive && (this.flightMode === 'HOVER' || this.flightMode === 'BOOST');
                if (hf.visible) {
                    hf.scale.set(1, (this.flightMode === 'BOOST' ? 1.5 : 0.9) * flicker, 1);
                }
            });

            if (this.thrusterLight) {
                this.thrusterLight.position.copy(this.position).add(new THREE.Vector3(0, 0.25, 0));
                this.thrusterLight.intensity = isFlying ? (this.flightMode === 'BOOST' ? 4.8 : 2.5) : 0;
                this.thrusterLight.color.setHex(this.flightMode === 'BOOST' ? 0xff9f1c : 0x38bdf8);
            }

            if (isFlying) {
                const backDir = new THREE.Vector3(-Math.sin(this.rotationY), -Math.sin(this.bodyPitch) * 0.4, -Math.cos(this.rotationY)).normalize();
                const emitPos = this.position.clone().add(new THREE.Vector3(0, this.flightMode === 'BOOST' ? 0.85 : 0.25, 0)).addScaledVector(backDir, 0.72);
                if (this.flightMode === 'BOOST') {
                    this.emitFlameSprite(emitPos, backDir.clone().multiplyScalar(8.0), 0.75, 0.24, 0xfbbf24);
                    this.emitParticle(emitPos, backDir.clone().multiplyScalar(5.0), 0xbae6fd, 0.32, 0.95);
                } else if (Math.random() < 0.55) {
                    this.emitParticle(emitPos, backDir.clone().multiplyScalar(4.0), 0x38bdf8, 0.3, 0.85);
                }
            }

            const isMach = this.inArmor && this.flightMode === 'BOOST' && totalSpeed > 36;
            if (isMach && !this._lastSoundMach && this.audioBank) {
                this.audioBank.playSfx('explosion', 0.38, 600);
            }
            this._lastSoundMach = isMach;
            if (this.machCone) {
                this.machCone.visible = isMach;
                if (isMach) {
                    this.machCone.material.opacity = THREE.MathUtils.lerp(this.machCone.material.opacity, 0.34, dt * 6);
                }
            }
            if (this.machRing) {
                this.machRing.visible = isMach;
                if (isMach) {
                    const pulse = 1.0 + Math.sin(performance.now() * 0.018) * 0.14;
                    this.machRing.scale.setScalar(pulse);
                    this.machRing.material.opacity = 0.42;
                }
            }

            this.palmGlows.forEach(p => {
                p.scale.setScalar((this.armAimTimer > 0 || this.flameActiveTimer > 0) ? 1.85 : 0.85);
            });

            if (this.contactShadow) {
                this.contactShadow.position.set(this.position.x, this.surfaceHeight + 0.02, this.position.z);
                const alt = Math.max(0, this.position.y - this.surfaceHeight);
                const sc = THREE.MathUtils.lerp(1.0, 2.2, Math.min(1, alt / 25));
                this.contactShadow.scale.set(sc, sc, 1);
                this.contactShadow.material.opacity = THREE.MathUtils.lerp(0.8, 0.12, Math.min(1, alt / 35));
            }

            this.updateThrusterAudio(totalSpeed, isFlying);
        }

        adjustCameraLook(dx, dy) {
            this.camYaw -= dx * 0.0028;
            this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0024, -0.85, 1.05);
        }

        updateCamera(dt, colliders = null) {
            const isFast = this.flightMode === 'BOOST' || this.flightMode === 'CRUISE';
            const indoor = this._activeInterior;
            const drivenVeh = this.isDriving ? this.drivenVehicle : null;
            const baseDist = this.isDriving
                ? (drivenVeh && drivenVeh.isAircraft ? 15.5 : (drivenVeh && drivenVeh.isTank ? 9.2 : 6.5))
                : (this.isRidingLift ? 2.45 : (indoor ? 2.75 : (isFast ? 6.2 : 4.7)));

            const targetPivotY = this.position.y + (this.isDriving ? (drivenVeh && drivenVeh.isAircraft ? 2.15 : 1.62) : 1.48);
            if (!Number.isFinite(this._camPivotY) || Math.abs(targetPivotY - this._camPivotY) > 4.0) {
                this._camPivotY = targetPivotY;
            } else {
                this._camPivotY = THREE.MathUtils.lerp(
                    this._camPivotY,
                    targetPivotY,
                    Math.min(1, dt * (this.flightMode === 'GROUND' ? 14.0 : 22.0))
                );
            }
            const pivot = new THREE.Vector3(this.position.x, this._camPivotY, this.position.z);

            const cosP = Math.cos(this.camPitch);
            const rx = -Math.sin(this.camYaw) * cosP * baseDist;
            const ry = Math.sin(this.camPitch) * baseDist;
            const rz = -Math.cos(this.camYaw) * cosP * baseDist;

            const underFoot = (window.activeStarkTower && window.activeStarkTower.isUndergroundFootprint)
                ? window.activeStarkTower.isUndergroundFootprint(pivot.x, pivot.z, this.position.y)
                : false;
            let minCamY = underFoot ? this.surfaceHeight + 0.35 : Math.max(0.42, this.surfaceHeight + 0.42);

            let hitFrac = 1.0;
            if (ry < -0.001 && pivot.y + ry < minCamY) {
                hitFrac = Math.min(hitFrac, Math.max(0.18, (minCamY - pivot.y) / ry));
            }
            if (indoor && indoor.camMaxY && ry > 0.001 && pivot.y + ry > indoor.camMaxY) {
                hitFrac = Math.min(hitFrac, Math.max(0.18, (indoor.camMaxY - pivot.y) / ry));
            }

            // Continuous exact 3D slab ray-AABB sweep (zero discrete step jumps or wall flickering!)
            if (colliders && colliders.length && !this.isRidingLift) {
                const invX = Math.abs(rx) > 1e-6 ? 1.0 / rx : 1e9;
                const invY = Math.abs(ry) > 1e-6 ? 1.0 / ry : 1e9;
                const invZ = Math.abs(rz) > 1e-6 ? 1.0 / rz : 1e9;
                const pad = 0.24;

                const curCamX = pivot.x + rx;
                const curCamZ = pivot.z + rz;

                for (let i = 0; i < colliders.length; i++) {
                    const b = colliders[i];
                    if (b.disabled || b.isGate || b.isLift) continue;
                    const rawBot = b.minY !== undefined ? b.minY : -10;
                    const rawTop = b.height !== undefined ? b.height : 3.5;
                    if (b.isStair) {
                        if (rawTop <= pivot.y + 1.95 && rawTop >= this.position.y - 2.5 &&
                            curCamX >= b.minX - 0.3 && curCamX <= b.maxX + 0.3 &&
                            curCamZ >= b.minZ - 0.3 && curCamZ <= b.maxZ + 0.3) {
                            minCamY = Math.max(minCamY, rawTop + 0.42);
                        }
                        if (rawTop <= pivot.y + 0.35) continue;
                    }
                    const bBot = rawBot - 0.14;
                    const bTop = rawTop + 0.14;
                    if ((bTop - bBot) <= 2.1 && (b.maxX - b.minX) < 1.3 && (b.maxZ - b.minZ) < 1.3) continue;

                    const bx0 = b.minX - pad, bx1 = b.maxX + pad;
                    const bz0 = b.minZ - pad, bz1 = b.maxZ + pad;
                    if (pivot.x > bx0 && pivot.x < bx1 && pivot.y > bBot && pivot.y < bTop && pivot.z > bz0 && pivot.z < bz1) {
                        continue;
                    }

                    let tMin = 0.0;
                    let tMax = hitFrac;

                    if (Math.abs(rx) <= 1e-6) {
                        if (pivot.x <= bx0 || pivot.x >= bx1) continue;
                    } else {
                        const tx1 = (bx0 - pivot.x) * invX;
                        const tx2 = (bx1 - pivot.x) * invX;
                        tMin = Math.max(tMin, Math.min(tx1, tx2));
                        tMax = Math.min(tMax, Math.max(tx1, tx2));
                        if (tMin > tMax) continue;
                    }

                    if (Math.abs(ry) <= 1e-6) {
                        if (pivot.y <= bBot || pivot.y >= bTop) continue;
                    } else {
                        const ty1 = (bBot - pivot.y) * invY;
                        const ty2 = (bTop - pivot.y) * invY;
                        tMin = Math.max(tMin, Math.min(ty1, ty2));
                        tMax = Math.min(tMax, Math.max(ty1, ty2));
                        if (tMin > tMax) continue;
                    }

                    if (Math.abs(rz) <= 1e-6) {
                        if (pivot.z <= bz0 || pivot.z >= bz1) continue;
                    } else {
                        const tz1 = (bz0 - pivot.z) * invZ;
                        const tz2 = (bz1 - pivot.z) * invZ;
                        tMin = Math.max(tMin, Math.min(tz1, tz2));
                        tMax = Math.min(tMax, Math.max(tz1, tz2));
                        if (tMin > tMax) continue;
                    }

                    if (tMin > 0.0 && tMin < hitFrac) {
                        hitFrac = tMin;
                    }
                }
            }

            const targetDist = Math.max(0.72, baseDist * (hitFrac < 0.999 ? Math.max(0.14, hitFrac - 0.025) : 1.0));
            if (!Number.isFinite(this._camDist) || Math.abs(targetDist - this._camDist) > 22) {
                this._camDist = targetDist;
            } else {
                const distRate = targetDist < this._camDist ? 22.0 : 6.5;
                this._camDist = THREE.MathUtils.lerp(this._camDist, targetDist, Math.min(1, dt * distRate));
            }
            const distFrac = this._camDist / (baseDist || 1);
            const finX = pivot.x + rx * distFrac;
            const finZ = pivot.z + rz * distFrac;
            if (colliders && colliders.length && !this.isRidingLift) {
                for (let i = 0; i < colliders.length; i++) {
                    const b = colliders[i];
                    if (b.disabled || !b.isStair) continue;
                    const bTop = b.height !== undefined ? b.height : 3.5;
                    if (bTop <= pivot.y + 1.95 && bTop >= this.position.y - 2.5 &&
                        finX >= b.minX - 0.3 && finX <= b.maxX + 0.3 &&
                        finZ >= b.minZ - 0.3 && finZ <= b.maxZ + 0.3) {
                        minCamY = Math.max(minCamY, bTop + 0.42);
                    }
                }
            }
            const desiredPos = new THREE.Vector3(
                finX,
                Math.max(minCamY, pivot.y + ry * distFrac),
                finZ
            );
            if (indoor && indoor.camMaxY) desiredPos.y = Math.min(desiredPos.y, indoor.camMaxY);

            if (this.camera.position.distanceTo(desiredPos) > 25) {
                this.camera.position.copy(desiredPos);
            } else {
                this.camera.position.lerp(desiredPos, Math.min(1, dt * 18.0));
            }
            // Clamp camera height above ground terrain so it never clips under the street mesh
            const groundY = this.surfaceHeight || 0;
            if (this.camera.position.y < groundY + 0.6) {
                this.camera.position.y = groundY + 0.6;
            }
            const climbLookBias = this.flightMode !== 'GROUND' ? THREE.MathUtils.clamp(this.velocity.y * 0.16, -6, 8) : 0;
            const lookAhead = new THREE.Vector3(
                pivot.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * 28.0,
                pivot.y - Math.sin(this.camPitch) * 28.0 + climbLookBias,
                pivot.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * 28.0
            );
            this.camera.lookAt(lookAhead);

            const targetFov = this.flightMode === 'BOOST' ? 82 : (this.flightMode === 'CRUISE' ? 63 : 60);
            if (Math.abs(this.camera.fov - targetFov) > 0.1) {
                this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, dt * 5.0);
                this.camera.updateProjectionMatrix();
            }
        }
    }

    global.IronManSuitController = IronManSuitController;
    global.IRONMAN_SUIT_MARKS = SUIT_MARKS;
})(window);
