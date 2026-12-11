/**
 * GTA Open World - Weapons, Combat, Explosions, Animated Police NPCs, Pickups & Real Audio FX
 */
(function (global) {
    'use strict';

    const WEAPON_CATALOG = [
        { id: 'unarmed', key: '1', name: 'Fists / Unarmed', model: null, cooldown: 0.35, damage: 25, range: 2.5, sfx: null, auto: false, pellets: 0 },
        { id: 'pistol', key: '2', name: '9mm Tactical Pistol', model: 'assets/weapons/pistol.glb', cooldown: 0.28, damage: 38, range: 65, sfx: 'gun_pistol', auto: false, pellets: 1 },
        { id: 'smg', key: '3', name: 'MP5 Compact SMG', model: 'assets/weapons/smg.glb', cooldown: 0.11, damage: 24, range: 55, sfx: 'gun_pistol', auto: true, pellets: 1 },
        { id: 'rifle', key: '4', name: 'M4A1 Assault Rifle', model: 'assets/weapons/assault_rifle.glb', cooldown: 0.14, damage: 36, range: 85, sfx: 'gun_rifle', auto: true, pellets: 1 },
        { id: 'shotgun', key: '5', name: '12G Pump Shotgun', model: 'assets/weapons/shotgun.glb', cooldown: 0.72, damage: 22, range: 38, sfx: 'gun_rifle', auto: false, pellets: 5 },
        { id: 'sniper', key: '6', name: 'AWM Sniper Rifle', model: 'assets/weapons/sniper_rifle.glb', cooldown: 0.95, damage: 110, range: 160, sfx: 'gun_rifle', auto: false, pellets: 1 }
    ];

    const CHARACTER_SKINS = [
        { name: 'Tony Stark (Black Polo & Denim)', model: 'assets/characters/player_casual_man.glb' }
    ];

    // 1. Real Sound & Music Playback Manager (.mp3 / .ogg / .wav)
    class RealAudioBank {
        constructor() {
            this.muted = false;
            this.sfxPaths = {
                gun_pistol: 'assets/audio/sfx/gun_pistol.wav',
                gun_rifle: 'assets/audio/sfx/gun_rifle.wav',
                explosion: 'assets/audio/sfx/explosion.ogg',
                car_impact: 'assets/audio/sfx/car_impact.ogg',
                tire_skid: 'assets/audio/sfx/tire_skid.ogg',
                jump: 'assets/audio/sfx/jump.ogg',
                land: 'assets/audio/sfx/land.ogg',
                pickup_coin: 'assets/audio/sfx/pickup_coin.ogg'
            };
            this.musicPaths = [
                null,
                'assets/audio/music/radio_electro.mp3',
                'assets/audio/music/radio_synth.mp3',
                'assets/audio/music/radio_chill.mp3',
                'assets/audio/music/city_ambience.ogg'
            ];
            this.radioAudio = null;
            this.lastPlayed = {};
        }

        playSfx(key, volume = 0.45, cooldownMs = 60) {
            if (this.muted || !this.sfxPaths[key]) return;
            const now = performance.now();
            if (this.lastPlayed[key] && now - this.lastPlayed[key] < cooldownMs) return;
            this.lastPlayed[key] = now;
            try {
                const a = new Audio(this.sfxPaths[key]);
                a.volume = Math.max(0, Math.min(1, volume));
                a.play().catch(() => {});
            } catch (e) {}
        }

        setRadioTrack(stationIdx) {
            if (this.radioAudio) {
                try { this.radioAudio.pause(); this.radioAudio.currentTime = 0; } catch (e) {}
                this.radioAudio = null;
            }
            if (this.muted || !stationIdx || !this.musicPaths[stationIdx]) return false;
            try {
                const audio = new Audio(this.musicPaths[stationIdx]);
                audio.loop = true;
                audio.volume = 0.35;
                audio.play().catch(() => {});
                this.radioAudio = audio;
                return true;
            } catch (e) {
                return false;
            }
        }

        setMuted(muted) {
            this.muted = muted;
            if (muted && this.radioAudio) {
                try { this.radioAudio.pause(); } catch (e) {}
            } else if (!muted && this.radioAudio) {
                this.radioAudio.play().catch(() => {});
            }
        }
    }

    // 2. Realistic Procedural Volumetric Fire, Smoke, Embers & Persistent Ground Fire Pools
    class ExplosionSystem {
        constructor(scene, audioBank) {
            this.scene = scene;
            this.audioBank = audioBank;
            this.explosions = [];
            this.firePools = [];
            this.shakeRemaining = 0;
            this._fireTex = this._makeRadialTex([
                [0.0, 'rgba(255,252,230,1.0)'],
                [0.25, 'rgba(255,190,45,0.92)'],
                [0.58, 'rgba(234,62,12,0.55)'],
                [1.0, 'rgba(120,20,0,0.0)']
            ]);
            this._smokeTex = this._makeRadialTex([
                [0.0, 'rgba(42,46,54,0.78)'],
                [0.5, 'rgba(28,32,38,0.48)'],
                [1.0, 'rgba(15,18,22,0.0)']
            ]);
        }

        _makeRadialTex(stops) {
            const c = document.createElement('canvas');
            c.width = 96; c.height = 96;
            const ctx = c.getContext('2d');
            const g = ctx.createRadialGradient(48, 48, 2, 48, 48, 46);
            stops.forEach(([o, col]) => g.addColorStop(o, col));
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, 96, 96);
            const tex = new THREE.CanvasTexture(c);
            if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
            return tex;
        }

        trigger(pos, radius = 9.0, onBlast = null) {
            if (this.audioBank) this.audioBank.playSfx('explosion', 0.72, 95);
            this.shakeRemaining = Math.max(this.shakeRemaining, Math.min(0.45, radius * 0.05));
            if (this.explosions.length > 26) {
                const old = this.explosions.shift();
                this.scene.remove(old.group);
            }

            const group = new THREE.Group();
            group.position.copy(pos);

            const fireSprites = [];
            for (let i = 0; i < 4; i++) {
                const sp = new THREE.Sprite(new THREE.SpriteMaterial({
                    map: this._fireTex,
                    color: i === 0 ? 0xfff7ed : 0xf97316,
                    transparent: true,
                    opacity: 0.95,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false
                }));
                sp.position.set((Math.random() - 0.5) * radius * 0.28, 0.3 + i * 0.25, (Math.random() - 0.5) * radius * 0.28);
                sp.scale.setScalar(radius * (0.45 + Math.random() * 0.3));
                group.add(sp);
                fireSprites.push(sp);
            }

            const smokeSprites = [];
            for (let i = 0; i < 3; i++) {
                const sm = new THREE.Sprite(new THREE.SpriteMaterial({
                    map: this._smokeTex,
                    transparent: true,
                    opacity: 0.65,
                    depthWrite: false
                }));
                sm.position.set((Math.random() - 0.5) * radius * 0.32, 0.6 + i * 0.35, (Math.random() - 0.5) * radius * 0.32);
                sm.scale.setScalar(radius * 0.5);
                group.add(sm);
                smokeSprites.push(sm);
            }

            const embers = [];
            const emberGeo = new THREE.BoxGeometry(0.12, 0.12, 0.32);
            const emberMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.95 });
            for (let i = 0; i < 6; i++) {
                const em = new THREE.Mesh(emberGeo, emberMat);
                const vel = new THREE.Vector3((Math.random() - 0.5) * 14, 5 + Math.random() * 11, (Math.random() - 0.5) * 14);
                em.lookAt(vel);
                group.add(em);
                embers.push({ mesh: em, vel });
            }

            const ringGeo = new THREE.RingGeometry(0.55, 1.25, 24);
            ringGeo.rotateX(-Math.PI / 2);
            const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
                color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false
            }));
            ring.position.y = 0.2;
            group.add(ring);

            const flash = new THREE.PointLight(0xff7b1c, 7.5, Math.max(18, radius * 3.0));
            flash.position.y = 1.4;
            group.add(flash);

            this.scene.add(group);
            this.explosions.push({ group, fireSprites, smokeSprites, embers, emberMat, ring, flash, age: 0, maxAge: 1.05, radius });

            if (onBlast) onBlast(pos, radius);
        }

        triggerFireBlast(pos, radius = 3.2, duration = 3.4) {
            if (this.firePools.length >= 18) {
                const oldest = this.firePools.shift();
                this.scene.remove(oldest.group);
            }
            const group = new THREE.Group();
            group.position.copy(pos);

            const flames = [];
            for (let i = 0; i < 4; i++) {
                const sp = new THREE.Sprite(new THREE.SpriteMaterial({
                    map: this._fireTex,
                    color: i % 2 === 0 ? 0xfbbf24 : 0xf97316,
                    transparent: true,
                    opacity: 0.9,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false
                }));
                sp.position.set((Math.random() - 0.5) * radius * 0.45, 0.45 + i * 0.22, (Math.random() - 0.5) * radius * 0.45);
                sp.scale.setScalar(radius * (0.48 + Math.random() * 0.25));
                group.add(sp);
                flames.push({ sp, baseY: sp.position.y, phase: Math.random() * 6.28 });
            }
            const smoke = new THREE.Sprite(new THREE.SpriteMaterial({
                map: this._smokeTex,
                transparent: true,
                opacity: 0.55,
                depthWrite: false
            }));
            smoke.position.set(0, 1.4, 0);
            smoke.scale.setScalar(radius * 0.8);
            group.add(smoke);

            const glow = new THREE.PointLight(0xff6b1a, 3.2, 14);
            glow.position.y = 1.0;
            group.add(glow);

            this.scene.add(group);
            this.firePools.push({ group, flames, smoke, glow, age: 0, duration, radius });
        }

        update(dt) {
            if (this.shakeRemaining > 0) this.shakeRemaining = Math.max(0, this.shakeRemaining - dt);

            for (let i = this.explosions.length - 1; i >= 0; i--) {
                const ex = this.explosions[i];
                ex.age += dt;
                const t = ex.age / ex.maxAge;
                if (t >= 1.0) {
                    this.scene.remove(ex.group);
                    this.explosions.splice(i, 1);
                    continue;
                }
                const fOp = Math.max(0, 1.0 - t * 1.45);
                const fScale = ex.radius * (0.45 + t * 0.95);
                ex.fireSprites.forEach((sp, idx) => {
                    sp.material.opacity = fOp;
                    sp.scale.setScalar(fScale * (idx === 0 ? 0.72 : 1.05));
                    sp.position.y += dt * (2.6 + idx * 0.6);
                });
                const sScale = ex.radius * (0.45 + t * 1.35);
                ex.smokeSprites.forEach(sm => {
                    sm.material.opacity = Math.max(0, (1.0 - t) * 0.62);
                    sm.scale.setScalar(sScale);
                    sm.position.y += dt * 4.2;
                });
                ex.emberMat.opacity = Math.max(0, 1.0 - t * 1.2);
                ex.embers.forEach(em => {
                    em.vel.y -= 24.0 * dt;
                    em.mesh.position.addScaledVector(em.vel, dt);
                });
                ex.ring.scale.setScalar(1.0 + t * (ex.radius * 1.35));
                ex.ring.material.opacity = Math.max(0, 0.85 * (1.0 - t * 1.25));
                ex.flash.intensity = Math.max(0, 7.5 * (1.0 - t * 1.6));
            }

            for (let i = this.firePools.length - 1; i >= 0; i--) {
                const fp = this.firePools[i];
                fp.age += dt;
                const rem = 1.0 - (fp.age / fp.duration);
                if (rem <= 0) {
                    this.scene.remove(fp.group);
                    this.firePools.splice(i, 1);
                    continue;
                }
                const fade = Math.min(1.0, rem * 2.5);
                fp.flames.forEach((f, idx) => {
                    f.phase += dt * (11.0 + idx * 2.3);
                    f.sp.position.y = f.baseY + Math.abs(Math.sin(f.phase)) * 0.65;
                    const s = fp.radius * (0.42 + Math.sin(f.phase * 1.3) * 0.14) * fade;
                    f.sp.scale.set(s, s * 1.35, 1);
                    f.sp.material.opacity = 0.88 * fade;
                });
                fp.smoke.position.y = 1.2 + (fp.age % 1.4) * 1.8;
                fp.smoke.material.opacity = 0.45 * fade;
                fp.glow.intensity = (2.2 + Math.sin(fp.age * 24) * 0.9) * fade;
            }
        }
    }

    // 3. Explosive Barrels, Supply Crates & Exploration Pickups
    class WorldPropsAndPickups {
        constructor(scene, gltfLoader, cityData, explosionSys, audioBank, onScoreChange) {
            this.scene = scene;
            this.loader = gltfLoader;
            this.explosionSys = explosionSys;
            this.audioBank = audioBank;
            this.onScoreChange = onScoreChange;
            this.explosives = [];
            this.pickups = [];
            this.spawnProps(cityData);
        }

        loadModel(url, targetScale, fallbackMeshFn, cb) {
            if (!this.loader) {
                cb(fallbackMeshFn());
                return;
            }
            this.loader.load(url, (gltf) => {
                const m = gltf.scene;
                const box = new THREE.Box3().setFromObject(m);
                const sz = box.getSize(new THREE.Vector3());
                const maxD = Math.max(sz.x, sz.y, sz.z) || 1;
                const s = targetScale / maxD;
                m.scale.set(s, s, s);
                const b2 = new THREE.Box3().setFromObject(m);
                m.position.y = -b2.min.y;
                m.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
                const wrapper = new THREE.Group();
                wrapper.add(m);
                cb(wrapper);
            }, undefined, () => cb(fallbackMeshFn()));
        }

        spawnProps(cityData) {
            // Explosive Red Barrels & Supply Crates along Goubert Ave & Harbor & Landmarks
            const explosiveCoords = [
                [176, 26], [176, 56], [164, 92], [176, 130], [164, -20], [176, -65], [164, -120],
                [100, -18], [108, -22], [38, 12], [-30, 12], [-115, 25], [135, -245], [50, -390],
                [-20, 355], [164, 210], [82, 48], [-80, -45]
            ];

            explosiveCoords.forEach(([bx, bz], idx) => {
                const isBarrel = idx % 3 !== 2;
                const url = isBarrel ? 'assets/props/barrel_explosive.glb' : 'assets/props/crate_supply.glb';
                this.loadModel(url, isBarrel ? 1.25 : 1.4, () => {
                    const g = new THREE.Group();
                    const geo = isBarrel ? new THREE.CylinderGeometry(0.45, 0.45, 1.2, 12) : new THREE.BoxGeometry(1.2, 1.2, 1.2);
                    const mat = new THREE.MeshStandardMaterial({ color: isBarrel ? 0xdc2626 : 0xb45309, roughness: 0.45 });
                    const mesh = new THREE.Mesh(geo, mat);
                    mesh.position.y = 0.6;
                    g.add(mesh);
                    return g;
                }, (meshGroup) => {
                    meshGroup.position.set(bx, 0.04, bz);
                    if (isBarrel) {
                        // Add bright red hazard collar so players recognize explosive barrels immediately
                        const ring = new THREE.Mesh(
                            new THREE.TorusGeometry(0.42, 0.06, 8, 16),
                            new THREE.MeshBasicMaterial({ color: 0xef4444 })
                        );
                        ring.rotation.x = Math.PI / 2;
                        ring.position.y = 0.7;
                        meshGroup.add(ring);
                    }
                    this.scene.add(meshGroup);
                    this.explosives.push({
                        mesh: meshGroup,
                        pos: new THREE.Vector3(bx, 0.6, bz),
                        isBarrel,
                        hp: isBarrel ? 35 : 50,
                        alive: true,
                        respawnTimer: 0
                    });
                });
            });

            // Exploration Pickups (Coins & Health Medkits near landmarks and Boulevard)
            const landmarks = (cityData && cityData.landmarks) ? cityData.landmarks : [];
            const coinSpots = [
                [170, 20], [182, 0], [182, -110], [154, -40], [100, -10], [30, 0],
                [-60, -420], [-30, 360], [170, 85], [170, 150], [105, -240], [-50, -242],
                [-120, 0], [10, 240], [-190, 360], [218, 40]
            ];
            landmarks.forEach(lm => coinSpots.push([lm.x + 3.5, lm.z + 3.5]));

            coinSpots.forEach(([cx, cz], idx) => {
                const isHealth = idx % 5 === 4;
                const url = isHealth ? 'assets/props/pickup_health.glb' : 'assets/props/pickup_coin.glb';
                this.loadModel(url, isHealth ? 1.1 : 0.95, () => {
                    const mat = new THREE.MeshStandardMaterial({
                        color: isHealth ? 0x10b981 : 0xfbbf24,
                        emissive: isHealth ? 0x059669 : 0xd97706,
                        emissiveIntensity: 0.6
                    });
                    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), mat);
                    m.position.y = 0.9;
                    const g = new THREE.Group();
                    g.add(m);
                    return g;
                }, (meshGroup) => {
                    meshGroup.position.set(cx, 0.7, cz);
                    this.scene.add(meshGroup);
                    this.pickups.push({
                        mesh: meshGroup,
                        pos: new THREE.Vector3(cx, 0.9, cz),
                        type: isHealth ? 'health' : 'coin',
                        collected: false,
                        respawnTimer: 0
                    });
                });
            });
        }

        detonateProp(prop, onBlast) {
            if (!prop.alive) return;
            prop.alive = false;
            prop.mesh.visible = false;
            prop.respawnTimer = 25.0;
            this.explosionSys.trigger(prop.pos, prop.isBarrel ? 10.5 : 6.0, onBlast);
        }

        update(dt, playerPos, vehiclePos, vehicleSpeedKmh, isInVehicle, character, onBlast) {
            // 1. Explode barrels hit by high-speed vehicles
            this.explosives.forEach(prop => {
                if (!prop.alive) {
                    prop.respawnTimer -= dt;
                    if (prop.respawnTimer <= 0) {
                        prop.alive = true;
                        prop.hp = prop.isBarrel ? 35 : 50;
                        prop.mesh.visible = true;
                    }
                    return;
                }
                if (isInVehicle && vehiclePos && vehicleSpeedKmh > 65 && vehiclePos.distanceTo(prop.pos) < 2.6) {
                    this.detonateProp(prop, onBlast);
                }
            });

            // 2. Rotate & collect pickups
            const activePos = isInVehicle ? vehiclePos : playerPos;
            this.pickups.forEach(p => {
                if (p.collected) {
                    p.respawnTimer -= dt;
                    if (p.respawnTimer <= 0) {
                        p.collected = false;
                        p.mesh.visible = true;
                    }
                    return;
                }
                p.mesh.rotation.y += dt * 2.4;
                p.mesh.position.y = 0.85 + Math.sin(performance.now() * 0.004) * 0.22;

                if (activePos && activePos.distanceTo(p.pos) < 2.8) {
                    p.collected = true;
                    p.mesh.visible = false;
                    p.respawnTimer = 45.0;
                    if (this.audioBank) this.audioBank.playSfx('pickup_coin', 0.55, 50);
                    if (p.type === 'health' && character) {
                        character.health = Math.min(character.maxHealth, character.health + 45);
                        if (this.onScoreChange) this.onScoreChange(0, 'health');
                    } else {
                        if (this.onScoreChange) this.onScoreChange(250, 'coin');
                    }
                }
            });
        }
    }

    // 4. Weapon Equipping, Projectiles & Combat Manager
    class WeaponCombatManager {
        constructor(scene, gltfLoader, audioBank, explosionSys, propsManager) {
            this.scene = scene;
            this.loader = gltfLoader;
            this.audioBank = audioBank;
            this.explosionSys = explosionSys;
            this.propsManager = propsManager;

            this.currentIndex = 1; // Default to Pistol equipped
            this.equippedMesh = null;
            this.attachedWrapper = null;
            this.weaponCache = {};
            this.fireCooldown = 0;
            this.recoilOffset = 0;
            this.projectiles = [];
            this._shotDir = new THREE.Vector3();
            this._bulletGeo = new THREE.SphereGeometry(0.07, 6, 6);
            this._rocketGeo = new THREE.SphereGeometry(0.22, 8, 8);
            this._bulletMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
            this._rocketMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
            this.muzzleFlash = new THREE.PointLight(0xfbbf24, 0, 10);
            this.scene.add(this.muzzleFlash);
            this.muzzleTimer = 0;

            this.onWeaponChange = null;
            this.onEnemyHit = null;
        }

        getCurrentWeapon() {
            return WEAPON_CATALOG[this.currentIndex] || WEAPON_CATALOG[0];
        }

        attachToCharacter(character) {
            if (!character || !character.modelWrapper) return;
            this.character = character;
            this.attachedWrapper = character.modelWrapper;
            this.equipIndex(this.currentIndex);
        }

        cycleWeapon() {
            const next = (this.currentIndex + 1) % WEAPON_CATALOG.length;
            this.equipIndex(next);
        }

        equipIndex(idx) {
            if (idx < 0 || idx >= WEAPON_CATALOG.length) return;
            this.currentIndex = idx;
            const w = WEAPON_CATALOG[idx];
            if (this.character) this.character.equippedWeaponId = w.id;

            if (this.equippedMesh) {
                if (this.equippedMesh.parent) this.equippedMesh.parent.remove(this.equippedMesh);
                this.equippedMesh = null;
            }

            if (this.onWeaponChange) this.onWeaponChange(w);
            if (!w.model || !this.attachedWrapper || !this.loader) return;

            const placeWeapon = (modelScene) => {
                if (this.getCurrentWeapon().id !== w.id) return;
                const clone = modelScene.clone(true);
                const box = new THREE.Box3().setFromObject(clone);
                const sz = box.getSize(new THREE.Vector3());
                const maxD = Math.max(sz.x, sz.y, sz.z) || 1;
                const targetLen = w.id === 'pistol' ? 0.34 : (w.id === 'smg' ? 0.54 : 0.82);
                const s = targetLen / maxD;
                clone.scale.set(s, s, s);
                clone.rotation.y = Math.PI; // Barrel aligned +Z before pivot

                clone.traverse(n => { if (n.isMesh) { n.castShadow = true; } });

                const holder = new THREE.Group();
                holder.add(clone);

                if (this.character && this.character.humanRig && this.character.humanRig.rightHandSocket) {
                    holder.rotation.x = Math.PI / 2; // Barrel along -Y arm, upright when shoulder aims
                    holder.position.set(0, -0.02, 0.02);
                    this.character.humanRig.rightHandSocket.add(holder);
                } else {
                    holder.position.set(-0.28, 1.18, 0.38);
                    this.attachedWrapper.add(holder);
                }
                this.equippedMesh = holder;
            };

            if (this.weaponCache[w.model]) {
                placeWeapon(this.weaponCache[w.model]);
            } else {
                this.loader.load(w.model, (gltf) => {
                    this.weaponCache[w.model] = gltf.scene;
                    placeWeapon(gltf.scene);
                });
            }
        }

        fire(origin, dir, isVehicleWeapon = false, vehicleType = 'car', onBlast = null) {
            if (this.fireCooldown > 0) return;

            if (isVehicleWeapon) {
                const isTank = vehicleType === 'tank';
                const isJet = vehicleType === 'jet' || vehicleType === 'helicopter';
                if (!isTank && !isJet) return false;

                this.fireCooldown = isTank ? 0.95 : 0.14;
                if (this.audioBank) this.audioBank.playSfx(isTank ? 'explosion' : 'gun_rifle', isTank ? 0.65 : 0.45, 50);
                this.spawnProjectile(origin, dir, isTank ? 85.0 : 120.0, isTank ? 120 : 40, isTank, onBlast);
                return true;
            }

            const w = this.getCurrentWeapon();
            if (w.id === 'unarmed') {
                this.fireCooldown = w.cooldown;
                this.recoilOffset = 0.18;
                return false;
            }

            this.fireCooldown = w.cooldown;
            this.recoilOffset = 0.09;
            if (this.audioBank && w.sfx) this.audioBank.playSfx(w.sfx, 0.5, 45);

            this.muzzleFlash.position.copy(origin);
            this.muzzleFlash.intensity = 5.5;
            this.muzzleTimer = 0.06;

            for (let p = 0; p < w.pellets; p++) {
                const spread = w.pellets > 1 ? 0.08 : 0.01;
                this._shotDir.copy(dir);
                this._shotDir.x += (Math.random() - 0.5) * spread;
                this._shotDir.y += (Math.random() - 0.5) * spread * 0.5;
                this._shotDir.z += (Math.random() - 0.5) * spread;
                this._shotDir.normalize();
                this.spawnProjectile(origin, this._shotDir, 95.0, w.damage, false, onBlast);
            }
            return true;
        }

        spawnProjectile(origin, dir, speed, damage, isExplosive, onBlast) {
            const mesh = new THREE.Mesh(
                isExplosive ? this._rocketGeo : this._bulletGeo,
                isExplosive ? this._rocketMat : this._bulletMat
            );
            mesh.position.copy(origin);
            this.scene.add(mesh);
            this.projectiles.push({
                mesh,
                pos: origin.clone(),
                vel: dir.clone().multiplyScalar(speed),
                damage,
                isExplosive,
                age: 0,
                maxAge: isExplosive ? 2.5 : 1.1,
                onBlast
            });
        }

        update(dt, isInVehicle, policeNPCs) {
            if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
            if (this.muzzleTimer > 0) {
                this.muzzleTimer -= dt;
                if (this.muzzleTimer <= 0) this.muzzleFlash.intensity = 0;
            }
            if (this.recoilOffset > 0) {
                this.recoilOffset = Math.max(0, this.recoilOffset - dt * 0.45);
            }
            if (this.character) {
                this.character.weaponRecoil = this.recoilOffset;
            }
            if (this.equippedMesh) {
                this.equippedMesh.visible = !isInVehicle;
            }

            // Advance projectiles & resolve hits
            for (let i = this.projectiles.length - 1; i >= 0; i--) {
                const pr = this.projectiles[i];
                pr.age += dt;
                pr.pos.addScaledVector(pr.vel, dt);
                pr.mesh.position.copy(pr.pos);

                let hit = false;
                if (pr.pos.y <= 0.05) {
                    hit = true;
                }

                // Check explosive barrels & crates
                if (!hit && this.propsManager) {
                    for (const prop of this.propsManager.explosives) {
                        if (!prop.alive) continue;
                        if (pr.pos.distanceTo(prop.pos) < 1.35) {
                            prop.hp -= pr.damage;
                            hit = true;
                            if (prop.hp <= 0) {
                                this.propsManager.detonateProp(prop, pr.onBlast);
                            }
                            break;
                        }
                    }
                }

                // Check Police / Guard NPCs
                if (!hit && policeNPCs && policeNPCs.length > 0) {
                    for (const npc of policeNPCs) {
                        if (!npc.alive) continue;
                        const targetCenter = npc.pos.clone().setY(1.0);
                        if (pr.pos.distanceTo(targetCenter) < 1.1) {
                            npc.hp -= pr.damage;
                            hit = true;
                            if (npc.hp <= 0 && this.onEnemyHit) {
                                this.onEnemyHit(npc);
                            }
                            break;
                        }
                    }
                }

                if (hit && pr.isExplosive && this.explosionSys) {
                    this.explosionSys.trigger(pr.pos, 11.0, pr.onBlast);
                }

                if (hit || pr.age >= pr.maxAge) {
                    this.scene.remove(pr.mesh);
                    this.projectiles.splice(i, 1);
                }
            }
        }
    }

    // 5. Human Police Pursuit Officers (Uniformed Human + Pistol)
    class PolicePursuitSystem {
        constructor(scene, gltfLoader, audioBank) {
            this.scene = scene;
            this.loader = gltfLoader;
            this.audioBank = audioBank;
            this.units = [];
            this._toPlayer = new THREE.Vector3();
            this.pistolProto = null;
            if (this.loader) {
                this.loader.load('assets/weapons/pistol.glb', (g) => {
                    this.pistolProto = g.scene;
                }, undefined, () => {});
            }
        }

        spawnUnitNear() {
            // Non-Tony human police units disabled
        }

        handleBlast() { return 0; }

        update() {
            if (this.units.length > 0) {
                this.units.forEach(u => this.scene.remove(u.mesh));
                this.units = [];
            }
        }
    }

    global.GTACombatGameplay = {
        WEAPON_CATALOG,
        CHARACTER_SKINS,
        RealAudioBank,
        ExplosionSystem,
        WorldPropsAndPickups,
        WeaponCombatManager,
        PolicePursuitSystem
    };
})(window);
