/**
 * Iron Man Mark I (2008 Cave Prototype) Realistic PBR Armor Controller
 * - Powered by Three.js 0.169 + GLTFLoader + MeshoptDecoder
 * - Procedurally synthesizes 512px multi-channel PBR textures (Color, Roughness, Bump) for
 *   hammered/brushed scrap steel, pitted cast iron, tarnished copper pipes, aged leather straps,
 *   chrome hydraulic pistons, and hazard propellant cylinders
 * - Mounts calibrated multi-part armor assemblies directly onto the 91-bone rigged human skeleton
 *   (player_casual_man.glb) so Tony's real eyes/jaw sit behind the narrow Mark I visor eye slits
 * - Includes hinged openable faceplate [H], shell cutaway [U], live telescoping elbow pistons,
 *   articulated gauntlet fingers/wrists, heavy hydraulic walk, twin-jet flight, and hand actions [V]
 */
import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/libs/meshopt_decoder.module.js';

export const MARK1_SPECS = {
    designation: 'MARK I (Cave Prototype — Built with Scrap)',
    materials: 'Salvaged Jericho missile alloy, hammered steel, cast iron, brass/copper lines, leather harness',
    weight: '~680 kg armored load balanced via hydraulic arm/leg actuators',
    propulsion: 'Twin pressurized propellant canisters + short-burst rear jump thrusters (non-sustained flight)',
    arsenal: 'Dual forearm flamethrowers, single-shot right wrist micro-rocket, hydraulic melee pistons',
    powerCore: 'First miniaturized Palladium Arc Reactor shielded behind riveted 4-bar iron chest grate'
};

export class Mark1SuitController {
    constructor(scene, camera, options = {}) {
        this.scene = scene;
        this.camera = camera;
        this.embeddedMode = !!options.embeddedMode;
        this.parentGroup = options.parentGroup || scene;

        this.loader = new GLTFLoader();
        this.loader.setMeshoptDecoder(MeshoptDecoder);

        // Locomotion & Heavy Armor Physics
        this.position = new THREE.Vector3(0, 0, 0);
        this.velocity = new THREE.Vector3(0, 0, 0);
        this.rotationY = 0;
        this.gravity = 23.0; // Heavy armor falls decisively
        this.isGrounded = true;
        this.kneeCompression = 0;
        this.kneeCompVel = 0;
        // Zero-snapping pose interpolation state (flight joints)
        this._currTorsoPitch = 0;
        this._currHeadPitch = 0;
        this._currTorsoRoll = 0;

        // Actions & Animation Timers
        this.forcedAction = null; // null | 'walk' | 'run' | 'crouch' | 'salute'
        this.handGesture = null;
        this.handGestureTimer = 0;
        this.handFingers = { Left: null, Right: null };
        this.actionTimer = 0;
        this.stridePhase = 0;
        this.idleTime = 0;
        this.stepCooldown = 0;
        this.flameCharge = 0;       // Flamethrower charge (0-1)
        this.jumpJetTimer = 0;
        this.rocketAim = 0;         // Wrist rocket aim (0-1)
        this.punchAim = 0;          // Piston melee punch aim (0-1)
        this.overdriveCore = false;
        this.impactRecovery = 0;    // Landing impact recovery
        this._wasGrounded = true;

        // Realistic momentum & weight physics
        this.moveAccel = 6.0;       // acceleration rate (heavy armor)
        this.runAccel = 9.0;        // sprint acceleration
        this.decel = 8.0;           // deceleration when releasing keys
        this.moveFriction = 12.0;   // ground friction when idle
        this.targetSpeed = 0;       // current desired speed
        this.currentSpeed = 0;      // actual speed with inertia
        this.speedLerp = 7.0;       // speed smoothing
        this.turnSpeed = 7.0;       // rotation smoothing
        this.footPlantL = 0;        // left foot plant phase (0-1)
        this.footPlantR = 0;        // right foot plant phase (0-1)
        this.weightShift = 0;       // lateral weight shift (-1 left, +1 right)
        this.bodyLean = 0;          // torso lean during acceleration/deceleration
        this.headBob = 0;           // head vertical bob during movement
        this.chargePhase = 0;       // weapon charge phase (0-1)

        // Interactive Toggles
        this.faceplateOpen = false;
        this.faceplateAngle = 0;
        this.cutawayShell = false;

        // Blinking & Eye Saccades inside Helmet Eye Slits
        this.blinkTimer = 2.4;
        this.blinkProgress = 0;
        this.isBlinking = false;
        this.saccadeTimer = 1.5;
        this.saccadeTargetX = 0;
        this.saccadeTargetY = 0;
        this.saccadeCurX = 0;
        this.saccadeCurY = 0;
        this.morphTargets = {};

        // Scene Objects & Rig
        this.rootGroup = new THREE.Group();
        this.rootGroup.name = 'IronMan_Mark1_Rig';
        this.parentGroup.add(this.rootGroup);
        this.model = null;
        this.baseOffset = new THREE.Vector3(0, 0, 0);
        this.bones = {};

        // Dynamic Assemblies
        this.helmetVisorPivot = null;
        this.shellMeshes = [];
        this.reactorCoreMat = null;
        this.reactorLight = null;
        this.reactorRingMesh = null;
        this.pistonPairs = []; // { baseAnchor, targetAnchor, barrel, rod, baseLen }
        this.flameNozzles = [];
        this.backThrusters = [];
        this.rocketPodAnchor = null;
        this.rocketNosePreview = null;
        this.projectiles = [];
        this.particles = [];
        this.flameLight = null;

        this.materials = this.createMark1MaterialSuite();
        this.contactShadow = this.embeddedMode ? null : this.createContactShadow();
        if (this.contactShadow) this.scene.add(this.contactShadow);
        this.initParticlePool();

        this.audioCtx = null;
        this.isReady = false;
        this.onLoaded = null;
        this.onStatus = null;

        Promise.resolve().then(() => this.init());
    }

    async init() {
        try {
            if (MeshoptDecoder && MeshoptDecoder.ready) {
                await MeshoptDecoder.ready;
            }
            if (this.onStatus) this.onStatus('Forging Mark I hammered steel plates & hydraulics...');
            await this.loadHumanAndArmor();
        } catch (err) {
            console.error('Mark1 init error:', err);
            if (this.onStatus) this.onStatus('Mark I Init Error: ' + (err && err.message ? err.message : err));
        }
    }

    // --- Procedural Multi-Channel PBR Texture Synthesis ---
    createSteelTextures() {
        const size = 512;
        const cCol = document.createElement('canvas');
        const cRgh = document.createElement('canvas');
        const cBmp = document.createElement('canvas');
        cCol.width = cRgh.width = cBmp.width = size;
        cCol.height = cRgh.height = cBmp.height = size;

        const gCol = cCol.getContext('2d');
        const gRgh = cRgh.getContext('2d');
        const gBmp = cBmp.getContext('2d');

        // Base brushed gunmetal & warm oxide variation
        gCol.fillStyle = '#757d86';
        gCol.fillRect(0, 0, size, size);
        gRgh.fillStyle = '#7a7a7a'; // mid ~0.48 roughness
        gRgh.fillRect(0, 0, size, size);
        gBmp.fillStyle = '#808080';
        gBmp.fillRect(0, 0, size, size);

        // Pseudo-random seeded generator for consistent repeatable forged patina
        let seed = 1337;
        const rand = () => {
            seed = (seed * 16807) % 2147483647;
            return (seed - 1) / 2147483646;
        };

        // Hammered dimples & heat-treated mottled patches
        for (let i = 0; i < 420; i++) {
            const x = rand() * size;
            const y = rand() * size;
            const r = 6 + rand() * 24;
            const bright = rand() > 0.45;
            const grd = gCol.createRadialGradient(x, y, 0, x, y, r);
            if (rand() < 0.22) {
                // Weld/heat bronze-brown scorch tint
                grd.addColorStop(0, 'rgba(92, 58, 36, 0.24)');
                grd.addColorStop(1, 'rgba(92, 58, 36, 0)');
            } else {
                grd.addColorStop(0, bright ? 'rgba(175, 184, 194, 0.14)' : 'rgba(32, 36, 42, 0.18)');
                grd.addColorStop(1, 'rgba(0,0,0,0)');
            }
            gCol.fillStyle = grd;
            gCol.beginPath();
            gCol.arc(x, y, r, 0, Math.PI * 2);
            gCol.fill();

            // Hammered bump indentations
            const bGrd = gBmp.createRadialGradient(x, y, 0, x, y, r * 0.85);
            bGrd.addColorStop(0, bright ? 'rgba(165,165,165,0.22)' : 'rgba(85,85,85,0.25)');
            bGrd.addColorStop(1, 'rgba(128,128,128,0)');
            gBmp.fillStyle = bGrd;
            gBmp.beginPath();
            gBmp.arc(x, y, r * 0.85, 0, Math.PI * 2);
            gBmp.fill();
        }

        // Directional wire-brush & grinder scratches
        for (let i = 0; i < 1600; i++) {
            const x = rand() * size;
            const y = rand() * size;
            const len = 14 + rand() * 75;
            const ang = (rand() - 0.5) * 0.25;
            const isLight = rand() > 0.35;
            gCol.strokeStyle = isLight ? 'rgba(205, 214, 224, 0.16)' : 'rgba(24, 28, 34, 0.22)';
            gCol.lineWidth = 0.6 + rand() * 1.1;
            gCol.beginPath();
            gCol.moveTo(x, y);
            gCol.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
            gCol.stroke();

            // Fresh scratches are shinier (darker in roughness map)
            gRgh.strokeStyle = isLight ? 'rgba(55, 55, 55, 0.28)' : 'rgba(215, 215, 215, 0.24)';
            gRgh.lineWidth = 0.8 + rand() * 1.2;
            gRgh.beginPath();
            gRgh.moveTo(x, y);
            gRgh.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
            gRgh.stroke();

            gBmp.strokeStyle = isLight ? 'rgba(185,185,185,0.18)' : 'rgba(70,70,70,0.22)';
            gBmp.lineWidth = 0.8;
            gBmp.beginPath();
            gBmp.moveTo(x, y);
            gBmp.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
            gBmp.stroke();
        }

        // Torch-welded seam bands & soot border
        gCol.strokeStyle = 'rgba(22, 20, 18, 0.45)';
        gCol.lineWidth = 6;
        gCol.strokeRect(4, 4, size - 8, size - 8);
        gCol.strokeStyle = 'rgba(105, 62, 34, 0.28)';
        gCol.lineWidth = 14;
        gCol.strokeRect(10, 10, size - 20, size - 20);

        const wrap = (canvas, isSRGB) => {
            const tex = new THREE.CanvasTexture(canvas);
            tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
            tex.repeat.set(1.5, 1.5);
            tex.anisotropy = 8;
            if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
            return tex;
        };

        return {
            map: wrap(cCol, true),
            roughnessMap: wrap(cRgh, false),
            bumpMap: wrap(cBmp, false)
        };
    }

    createLeatherTextures() {
        const size = 256;
        const cCol = document.createElement('canvas');
        const cBmp = document.createElement('canvas');
        cCol.width = cBmp.width = size;
        cCol.height = cBmp.height = size;
        const gCol = cCol.getContext('2d');
        const gBmp = cBmp.getContext('2d');

        gCol.fillStyle = '#472a18';
        gCol.fillRect(0, 0, size, size);
        gBmp.fillStyle = '#808080';
        gBmp.fillRect(0, 0, size, size);

        let seed = 9021;
        const rand = () => {
            seed = (seed * 16807) % 2147483647;
            return (seed - 1) / 2147483646;
        };
        for (let i = 0; i < 1800; i++) {
            const x = rand() * size;
            const y = rand() * size;
            const r = 1 + rand() * 3.5;
            gCol.fillStyle = rand() > 0.5 ? 'rgba(88, 55, 33, 0.22)' : 'rgba(26, 14, 8, 0.26)';
            gCol.fillRect(x, y, r, r);
            gBmp.fillStyle = rand() > 0.5 ? 'rgba(170,170,170,0.22)' : 'rgba(75,75,75,0.22)';
            gBmp.fillRect(x, y, r, r);
        }

        const texC = new THREE.CanvasTexture(cCol);
        texC.wrapS = texC.wrapT = THREE.RepeatWrapping;
        texC.colorSpace = THREE.SRGBColorSpace;
        const texB = new THREE.CanvasTexture(cBmp);
        texB.wrapS = texB.wrapT = THREE.RepeatWrapping;
        return { map: texC, bumpMap: texB };
    }

    createHazardTankTexture() {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const g = c.getContext('2d');
        g.fillStyle = '#424b46';
        g.fillRect(0, 0, 256, 256);

        // Worn industrial hazard bands around fuel cylinders
        g.fillStyle = '#8c3b20';
        g.fillRect(0, 52, 256, 24);
        g.fillStyle = '#a17c26';
        g.fillRect(0, 82, 256, 10);

        for (let i = 0; i < 420; i++) {
            g.fillStyle = i % 3 === 0 ? 'rgba(20,22,24,0.34)' : 'rgba(155,162,168,0.14)';
            g.fillRect((i * 73) % 256, (i * 137) % 256, 8, 3);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    createMark1MaterialSuite() {
        const steelTex = this.createSteelTextures();
        const leatherTex = this.createLeatherTextures();
        const tankTex = this.createHazardTankTexture();

        return {
            steelPlate: new THREE.MeshStandardMaterial({
                map: steelTex.map,
                roughnessMap: steelTex.roughnessMap,
                bumpMap: steelTex.bumpMap,
                bumpScale: 0.015,
                metalness: 0.87,
                roughness: 1.0,
                envMapIntensity: 1.05
            }),
            steelBevel: new THREE.MeshStandardMaterial({
                color: 0x8b949e,
                roughnessMap: steelTex.roughnessMap,
                bumpMap: steelTex.bumpMap,
                bumpScale: 0.009,
                metalness: 0.90,
                roughness: 0.72,
                envMapIntensity: 1.15
            }),
            darkIron: new THREE.MeshStandardMaterial({
                color: 0x2d3239,
                roughnessMap: steelTex.roughnessMap,
                bumpMap: steelTex.bumpMap,
                bumpScale: 0.02,
                metalness: 0.76,
                roughness: 0.9,
                envMapIntensity: 0.75
            }),
            rivetStud: new THREE.MeshStandardMaterial({
                color: 0x9ca3af,
                metalness: 0.92,
                roughness: 0.34,
                envMapIntensity: 1.1
            }),
            brassCopper: new THREE.MeshStandardMaterial({
                color: 0xb66e38,
                bumpMap: steelTex.bumpMap,
                bumpScale: 0.008,
                metalness: 0.90,
                roughness: 0.36,
                envMapIntensity: 1.0
            }),
            chromePiston: new THREE.MeshStandardMaterial({
                color: 0xd1d5db,
                metalness: 0.96,
                roughness: 0.20,
                envMapIntensity: 1.2
            }),
            leatherStrap: new THREE.MeshStandardMaterial({
                map: leatherTex.map,
                bumpMap: leatherTex.bumpMap,
                bumpScale: 0.012,
                metalness: 0.04,
                roughness: 0.88,
                envMapIntensity: 0.22
            }),
            hazardTank: new THREE.MeshStandardMaterial({
                map: tankTex,
                roughnessMap: steelTex.roughnessMap,
                bumpMap: steelTex.bumpMap,
                bumpScale: 0.012,
                metalness: 0.74,
                roughness: 0.88,
                envMapIntensity: 0.85
            }),
            darkLiner: new THREE.MeshStandardMaterial({
                color: 0x111316,
                metalness: 0.1,
                roughness: 0.95
            }),
            missileRed: new THREE.MeshStandardMaterial({
                color: 0x991b1b,
                metalness: 0.65,
                roughness: 0.42
            })
        };
    }

    createContactShadow() {
        const c = document.createElement('canvas');
        c.width = 128;
        c.height = 128;
        const ctx = c.getContext('2d');
        const g = ctx.createRadialGradient(64, 64, 12, 64, 64, 60);
        g.addColorStop(0, 'rgba(0,0,0,0.82)');
        g.addColorStop(0.55, 'rgba(0,0,0,0.42)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
        const tex = new THREE.CanvasTexture(c);
        const m = new THREE.Mesh(
            new THREE.PlaneGeometry(1.75, 1.75),
            new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.9 })
        );
        m.rotation.x = -Math.PI / 2;
        m.position.y = 0.004;
        return m;
    }

    initParticlePool() {
        // Soft radial fire/smoke CanvasTexture sprite for realistic AdditiveBlending flames
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 64;
        const g = c.getContext('2d');
        const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
        grd.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
        grd.addColorStop(0.28, 'rgba(255, 210, 110, 0.85)');
        grd.addColorStop(0.65, 'rgba(249, 115, 22, 0.35)');
        grd.addColorStop(1, 'rgba(220, 38, 38, 0.0)');
        g.fillStyle = grd;
        g.fillRect(0, 0, 64, 64);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;

        const poolCount = this.embeddedMode ? 72 : 160;
        for (let i = 0; i < poolCount; i++) {
            const mat = new THREE.SpriteMaterial({
                map: tex,
                color: 0xffffff,
                transparent: true,
                opacity: 0,
                blending: THREE.AdditiveBlending,
                depthWrite: false
            });
            const s = new THREE.Sprite(mat);
            s.visible = false;
            this.scene.add(s);
            this.particles.push({ mesh: s, vel: new THREE.Vector3(), life: 0, maxLife: 1, grow: 0.9 });
        }
    }

    emitParticle(pos, vel, colorHex, life, startScale, grow = 0.85) {
        for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles[i];
            if (p.life <= 0) {
                p.mesh.position.copy(pos);
                p.vel.copy(vel);
                p.life = life;
                p.maxLife = life;
                p.grow = grow;
                p.mesh.material.color.setHex(colorHex);
                p.mesh.material.opacity = 0.95;
                p.mesh.scale.setScalar(startScale);
                p.mesh.visible = true;
                return;
            }
        }
    }

    loadHumanAndArmor() {
        return new Promise((resolve) => {
            this.loader.load('assets/characters/player_casual_man.glb', (gltf) => {
                try {
                    const model = gltf.scene;
                    model.updateMatrixWorld(true);

                    // Normalize human core height to 1.82m standing upright facing +Z
                    const rawBox = new THREE.Box3().setFromObject(model);
                    const rawSize = rawBox.getSize(new THREE.Vector3());
                    const scale = 1.82 / (rawSize.y || 1);
                    model.scale.setScalar(scale);
                    model.updateMatrixWorld(true);

                    const scaledBox = new THREE.Box3().setFromObject(model);
                    this.baseOffset.set(
                        -(scaledBox.min.x + scaledBox.max.x) / 2,
                        -scaledBox.min.y,
                        -(scaledBox.min.z + scaledBox.max.z) / 2
                    );
                    model.position.copy(this.baseOffset);
                    model.updateMatrixWorld(true);

                    model.traverse(node => {
                        if (node.isMesh) {
                            node.castShadow = false;
                            node.receiveShadow = false;
                            // Keep eyes shiny corneal, keep skin/clothing matte under armor
                            if (node.material) {
                                const mats = Array.isArray(node.material) ? node.material : [node.material];
                                const mn = (node.name || '').toLowerCase();
                                const newMats = mats.map(m => {
                                    if (mn.includes('eye')) {
                                        m.roughness = 0.12;
                                        m.metalness = 0.0;
                                        return m;
                                    }
                                    return new THREE.MeshPhysicalMaterial({
                                        map: m.map || null,
                                        normalMap: m.normalMap || null,
                                        normalScale: m.normalMap ? new THREE.Vector2(0.3, 0.3) : new THREE.Vector2(1, 1),
                                        color: 0xb8b2ac, // Slightly darkened soot/cave undersuit tone
                                        roughness: 0.94,
                                        metalness: 0.0,
                                        specularIntensity: 0.08,
                                        ior: 1.32,
                                        envMapIntensity: 0.08
                                    });
                                });
                                node.material = Array.isArray(node.material) ? newMats : newMats[0];
                            }

                            if (node.morphTargetDictionary && node.morphTargetInfluences) {
                                for (const rawName in node.morphTargetDictionary) {
                                    const clean = rawName.replace('h_expressions.', '');
                                    if (!this.morphTargets[clean]) this.morphTargets[clean] = [];
                                    this.morphTargets[clean].push({
                                        mesh: node,
                                        index: node.morphTargetDictionary[rawName]
                                    });
                                }
                            }
                        }

                        if (node.isBone || node.name) {
                            const bn = node.name;
                            if (['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftEye', 'RightEye',
                                'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
                                'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
                                'LeftUpLeg', 'LeftLeg', 'LeftFoot',
                                'RightUpLeg', 'RightLeg', 'RightFoot'].includes(bn)) {
                                this.bones[bn] = node;
                            }
                        }
                    });

                    this.model = model;
                    this.rootGroup.add(this.model);

                    this.calibrateSkeletonAxes();
                    this.attachMark1Armor();

                    // Start in calm relaxed heavy armor idle
                    this.animateBody(0.016, 0, false);

                    this.isReady = true;
                    if (this.onLoaded) this.onLoaded(this);
                    resolve(true);
                } catch (err) {
                    console.error('Mark1 setup error:', err);
                    if (this.onStatus) this.onStatus('Setup error: ' + err.message);
                    this.isReady = true;
                    resolve(false);
                }
            }, undefined, (err) => {
                console.error('Mark1 load error:', err);
                if (this.onStatus) this.onStatus('Load error: ' + err);
                this.isReady = true;
                resolve(false);
            });
        });
    }

    calibrateSkeletonAxes() {
        if (!this.model) return;
        this.model.updateMatrixWorld(true);
        const modelWorldQuat = this.model.getWorldQuaternion(new THREE.Quaternion());

        Object.values(this.bones).forEach(bone => {
            if (!bone || !bone.parent) return;
            bone.userData.restQuat = bone.quaternion.clone();
            const parentWorldQuat = bone.parent.getWorldQuaternion(new THREE.Quaternion());
            const relParent = modelWorldQuat.clone().invert().multiply(parentWorldQuat);
            const invRelParent = relParent.clone().invert();
            bone.userData.axisX = new THREE.Vector3(1, 0, 0).applyQuaternion(invRelParent).normalize();
            bone.userData.axisY = new THREE.Vector3(0, 1, 0).applyQuaternion(invRelParent).normalize();
            bone.userData.axisZ = new THREE.Vector3(0, 0, 1).applyQuaternion(invRelParent).normalize();
        });

        // Bulkier Mark 1 shoulder/gauntlet clearance (~17 deg outward from hips)
        this.computeArmRelaxDelta('LeftArm', 'LeftForeArm', +1);
        this.computeArmRelaxDelta('RightArm', 'RightForeArm', -1);
    }

    computeArmRelaxDelta(upperName, foreName, sideSign) {
        const upper = this.bones[upperName];
        const fore = this.bones[foreName];
        if (!upper || !fore) return;
        const pU = new THREE.Vector3();
        const pF = new THREE.Vector3();
        upper.getWorldPosition(pU);
        fore.getWorldPosition(pF);
        const armDirWorld = pF.sub(pU).normalize();
        const invModelQuat = this.model.getWorldQuaternion(new THREE.Quaternion()).invert();
        const armDirModel = armDirWorld.applyQuaternion(invModelQuat).normalize();

        const targetDown = new THREE.Vector3(sideSign * 0.28, -0.958, 0.05).normalize();
        const angle = Math.acos(THREE.MathUtils.clamp(armDirModel.dot(targetDown), -1, 1));
        const rotAxis = new THREE.Vector3().crossVectors(armDirModel, targetDown);
        if (rotAxis.lengthSq() > 0.0001 && upper.parent) {
            rotAxis.normalize();
            const parentQuat = upper.parent.getWorldQuaternion(new THREE.Quaternion());
            const relParent = invModelQuat.clone().multiply(parentQuat);
            upper.userData.relaxAngle = angle;
            upper.userData.relaxAxis = rotAxis.applyQuaternion(relParent.invert()).normalize();
        } else {
            upper.userData.relaxAngle = 0;
        }
    }

    rotateBoneCharSpace(bone, pitchX = 0, yawY = 0, rollZ = 0, applyRelaxArm = false) {
        if (!bone || !bone.userData.restQuat) return;
        const q = bone.userData.restQuat.clone();
        if (applyRelaxArm && bone.userData.relaxAngle && bone.userData.relaxAxis) {
            q.premultiply(new THREE.Quaternion().setFromAxisAngle(bone.userData.relaxAxis, bone.userData.relaxAngle));
        }
        if (Math.abs(pitchX) > 0.0001 && bone.userData.axisX) {
            q.premultiply(new THREE.Quaternion().setFromAxisAngle(bone.userData.axisX, pitchX));
        }
        if (Math.abs(yawY) > 0.0001 && bone.userData.axisY) {
            q.premultiply(new THREE.Quaternion().setFromAxisAngle(bone.userData.axisY, yawY));
        }
        if (Math.abs(rollZ) > 0.0001 && bone.userData.axisZ) {
            q.premultiply(new THREE.Quaternion().setFromAxisAngle(bone.userData.axisZ, rollZ));
        }
        bone.quaternion.copy(q);
    }

    // --- Calibrated Metric-Space Mount onto Any Rolled/Scaled Mixamo Bone ---
    createBoneMount(bone, worldOrigin, worldUpY, worldFwdZ) {
        const mount = new THREE.Group();
        const yAxis = worldUpY.clone().normalize();
        const zAxis = worldFwdZ.clone().addScaledVector(yAxis, -worldFwdZ.dot(yAxis)).normalize();
        const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis).normalize();

        const basisQuat = new THREE.Quaternion().setFromRotationMatrix(
            new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis)
        );
        const boneQuat = bone.getWorldQuaternion(new THREE.Quaternion());
        const boneScale = bone.getWorldScale(new THREE.Vector3()).y || 1;

        mount.position.copy(bone.worldToLocal(worldOrigin.clone()));
        mount.quaternion.copy(boneQuat.clone().invert().multiply(basisQuat));
        mount.scale.setScalar(1 / boneScale);
        bone.add(mount);
        return mount;
    }

    addRivetRow(parent, points, radius = 0.0055, normalAxis = 'z') {
        const rGeo = new THREE.CylinderGeometry(radius, radius * 1.15, radius * 0.9, 8);
        if (normalAxis === 'z') rGeo.rotateX(Math.PI / 2);
        else if (normalAxis === 'x') rGeo.rotateZ(Math.PI / 2);
        points.forEach(([x, y, z, rx = 0, ry = 0]) => {
            const stud = new THREE.Mesh(rGeo, this.materials.rivetStud);
            stud.position.set(x, y, z);
            if (rx) stud.rotation.x = rx;
            if (ry) stud.rotation.y = ry;
            stud.castShadow = false;
            parent.add(stud);
        });
    }

    addShellMesh(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], isShell = true) {
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(pos[0], pos[1], pos[2]);
        mesh.rotation.set(rot[0], rot[1], rot[2]);
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        parent.add(mesh);
        if (isShell) this.shellMeshes.push(mesh);
        return mesh;
    }

    /**
     * Generates a true solid, beveled curved steel plate arc centered around +Z (theta=0),
     * avoiding CylinderGeometry partial-arc pie-slice wedges completely.
     */
    createCurvedPlateGeo(rInner, rOuter, height, thetaStart, thetaLength, segs = 20, bevel = 0.0035) {
        const shape = new THREE.Shape();
        for (let i = 0; i <= segs; i++) {
            const a = thetaStart + (i / segs) * thetaLength;
            const x = rOuter * Math.sin(a);
            const y = -rOuter * Math.cos(a);
            if (i === 0) shape.moveTo(x, y);
            else shape.lineTo(x, y);
        }
        for (let i = segs; i >= 0; i--) {
            const a = thetaStart + (i / segs) * thetaLength;
            shape.lineTo(rInner * Math.sin(a), -rInner * Math.cos(a));
        }
        shape.closePath();

        const geo = new THREE.ExtrudeGeometry(shape, {
            depth: Math.max(0.005, height - bevel * 2),
            bevelEnabled: bevel > 0,
            bevelThickness: bevel,
            bevelSize: bevel,
            bevelSegments: 2,
            curveSegments: segs
        });
        geo.translate(0, 0, -(height - bevel * 2) / 2);
        geo.rotateX(-Math.PI / 2);

        // Rescale UVs to realistic metal brushed-grain density
        const uv = geo.attributes.uv;
        if (uv) {
            for (let i = 0; i < uv.count; i++) {
                uv.setXY(i, uv.getX(i) * 3.2, uv.getY(i) * 3.2);
            }
            uv.needsUpdate = true;
        }
        geo.computeVertexNormals();
        return geo;
    }

    attachMark1Armor() {
        if (!this.model) return;
        this.model.updateMatrixWorld(true);

        const modelQuat = this.model.getWorldQuaternion(new THREE.Quaternion());
        const modelUp = new THREE.Vector3(0, 1, 0).applyQuaternion(modelQuat).normalize();
        const modelFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(modelQuat).normalize();
        const wp = (b) => {
            const v = new THREE.Vector3();
            b.getWorldPosition(v);
            return v;
        };

        // 1. HELMET & HINGED EYE-SLIT FACEPLATE (Head bone)
        if (this.bones.Head && this.bones.LeftEye && this.bones.RightEye) {
            const lEye = wp(this.bones.LeftEye);
            const rEye = wp(this.bones.RightEye);
            const eyeMid = lEye.clone().add(rEye).multiplyScalar(0.5);
            const skullCenter = eyeMid.clone()
                .addScaledVector(modelFwd, -0.062)
                .addScaledVector(modelUp, 0.012);

            const headMount = this.createBoneMount(this.bones.Head, skullCenter, modelUp, modelFwd);

            // Inner dark padding strictly along back & side walls (NEVER across front eyes!)
            this.addShellMesh(
                headMount,
                this.createCurvedPlateGeo(0.114, 0.120, 0.165, Math.PI * 0.36, Math.PI * 1.28, 22, 0.001),
                this.materials.darkLiner,
                [0, -0.025, -0.002], [0, 0, 0], false
            );

            // Outer hammered steel skull dome + welded top center spine crest
            this.addShellMesh(
                headMount,
                new THREE.SphereGeometry(0.129, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
                this.materials.steelPlate,
                [0, 0.044, -0.002]
            );
            this.addShellMesh(
                headMount,
                new THREE.BoxGeometry(0.024, 0.015, 0.185),
                this.materials.steelBevel,
                [0, 0.168, -0.012]
            );

            // Solid beveled steel rear & temple shell (open cleanly at front for hinged mask)
            this.addShellMesh(
                headMount,
                this.createCurvedPlateGeo(0.120, 0.130, 0.185, Math.PI * 0.36, Math.PI * 1.28, 24, 0.003),
                this.materials.steelPlate,
                [0, -0.036, -0.002]
            );

            // Ear hinge bolts & temple comms canisters
            [-1, 1].forEach(side => {
                this.addShellMesh(
                    headMount,
                    new THREE.CylinderGeometry(0.027, 0.027, 0.022, 14),
                    this.materials.darkIron,
                    [side * 0.130, -0.012, 0.006], [0, 0, Math.PI / 2]
                );
                this.addShellMesh(
                    headMount,
                    new THREE.CylinderGeometry(0.013, 0.013, 0.030, 10),
                    this.materials.rivetStud,
                    [side * 0.135, -0.012, 0.006], [0, 0, Math.PI / 2]
                );
            });

            // Curved steel neck gorget collar (solid beveled ring around back/sides, low enough to clear chin)
            this.addShellMesh(
                headMount,
                this.createCurvedPlateGeo(0.110, 0.128, 0.048, Math.PI * 0.28, Math.PI * 1.44, 22, 0.003),
                this.materials.darkIron,
                [0, -0.150, -0.004]
            );

            // Hinged Iron Faceplate (pivots upward cleanly from brow bar without any internal pie-wedges)
            const visorPivot = new THREE.Group();
            visorPivot.position.set(0, 0.068, 0.105);
            headMount.add(visorPivot);
            this.helmetVisorPivot = visorPivot;

            const mask = new THREE.Group();
            mask.position.set(0, -0.068, -0.105);
            visorPivot.add(mask);

            // 1. Brow shield plate above eye slits
            this.addShellMesh(
                mask,
                this.createCurvedPlateGeo(0.124, 0.133, 0.066, -Math.PI * 0.34, Math.PI * 0.68, 20, 0.003),
                this.materials.steelPlate,
                [0, 0.032, 0.002]
            );
            // Raised welded brow trim bar
            this.addShellMesh(
                mask,
                this.createCurvedPlateGeo(0.130, 0.137, 0.013, -Math.PI * 0.32, Math.PI * 0.64, 18, 0.002),
                this.materials.steelBevel,
                [0, 0.004, 0.003]
            );

            // 2. Nose-bridge pillar & outer cheek bars leaving clean open horizontal eye slits
            this.addShellMesh(
                mask,
                new THREE.BoxGeometry(0.022, 0.026, 0.014),
                this.materials.steelPlate,
                [0, -0.012, 0.129]
            );
            [-1, 1].forEach(side => {
                this.addShellMesh(
                    mask,
                    this.createCurvedPlateGeo(0.124, 0.133, 0.028, side * 0.25 * Math.PI - 0.12, 0.24, 6, 0.002),
                    this.materials.steelPlate,
                    [0, -0.012, 0.002]
                );
            });

            // 3. Lower jaw/mouth shield + chin guard + dark breather vents
            this.addShellMesh(
                mask,
                this.createCurvedPlateGeo(0.123, 0.132, 0.096, -Math.PI * 0.34, Math.PI * 0.68, 20, 0.003),
                this.materials.steelPlate,
                [0, -0.072, 0.002]
            );
            this.addShellMesh(
                mask,
                this.createCurvedPlateGeo(0.118, 0.128, 0.024, -Math.PI * 0.24, Math.PI * 0.48, 16, 0.003),
                this.materials.darkIron,
                [0, -0.122, 0.004]
            );
            for (let b = -1.5; b <= 1.5; b += 1) {
                this.addShellMesh(
                    mask,
                    new THREE.BoxGeometry(0.007, 0.024, 0.012),
                    this.materials.darkLiner,
                    [b * 0.016, -0.068, 0.131]
                );
            }
            this.addRivetRow(mask, [
                [-0.080, 0.048, 0.105, 0, -0.6], [-0.040, 0.054, 0.126, 0, -0.3],
                [0.040, 0.054, 0.126, 0, 0.3], [0.080, 0.048, 0.105, 0, 0.6],
                [-0.086, -0.068, 0.102, 0, -0.65], [0.086, -0.068, 0.102, 0, 0.65],
                [-0.054, -0.100, 0.116, 0, -0.4], [0.054, -0.100, 0.116, 0, 0.4]
            ], 0.0045);
        }

        // 2. HEAVY CHEST BOILERPLATE, PROTECTED ARC REACTOR GRATE, BACKPACK & HARNESS (Spine2 & Spine1)
        if (this.bones.Spine2 && this.bones.Spine1) {
            const pS1 = wp(this.bones.Spine1);
            const pS2 = wp(this.bones.Spine2);
            const pNeck = this.bones.Neck ? wp(this.bones.Neck) : pS2.clone().addScaledVector(modelUp, 0.18);
            const chestMid = pS2.clone().lerp(pNeck, 0.40);
            const spineDir = pNeck.clone().sub(pS1).normalize();

            const chestMount = this.createBoneMount(this.bones.Spine2, chestMid, spineDir, modelFwd);

            // Solid beveled curved front & back torso cuirass shells (no internal shirt/skin poking!)
            const breastFront = this.createCurvedPlateGeo(0.188, 0.202, 0.305, -Math.PI * 0.46, Math.PI * 0.92, 26, 0.005);
            const breastMesh = this.addShellMesh(chestMount, breastFront, this.materials.steelPlate, [0, -0.025, 0.022]);
            breastMesh.scale.set(1.14, 1.0, 0.92);

            const breastBack = this.createCurvedPlateGeo(0.185, 0.198, 0.295, Math.PI * 0.56, Math.PI * 0.88, 22, 0.004);
            const backMesh = this.addShellMesh(chestMount, breastBack, this.materials.darkIron, [0, -0.025, 0.0]);
            backMesh.scale.set(1.12, 1.0, 0.88);

            // Welded center sternum plate seam bar & lower chest rim
            this.addShellMesh(chestMount, new THREE.BoxGeometry(0.022, 0.285, 0.018), this.materials.steelBevel, [0, -0.025, 0.204]);
            this.addShellMesh(
                chestMount,
                this.createCurvedPlateGeo(0.118, 0.145, 0.032, Math.PI * 0.32, Math.PI * 1.36, 20, 0.004),
                this.materials.darkIron,
                [0, 0.125, -0.005]
            );

            // RECESSED MARK I PALLADIUM ARC REACTOR BEHIND PROTECTIVE 4-BAR IRON GRATE
            const arcGrp = new THREE.Group();
            arcGrp.position.set(0, 0.015, 0.208);
            chestMount.add(arcGrp);

            this.addShellMesh(arcGrp, new THREE.CylinderGeometry(0.064, 0.068, 0.024, 24), this.materials.darkIron, [0, 0, -0.004], [Math.PI / 2, 0, 0], false);
            this.addShellMesh(arcGrp, new THREE.CylinderGeometry(0.048, 0.048, 0.022, 20), this.materials.darkLiner, [0, 0, -0.001], [Math.PI / 2, 0, 0], false);
            this.addShellMesh(arcGrp, new THREE.TorusGeometry(0.036, 0.006, 10, 20), this.materials.brassCopper, [0, 0, 0.006], [0, 0, 0], false);

            this.reactorCoreMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd });
            const glowCore = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.0055, 8, 20), this.reactorCoreMat);
            glowCore.position.z = 0.008;
            const innerDisc = new THREE.Mesh(new THREE.CircleGeometry(0.017, 16), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
            innerDisc.position.z = 0.007;
            arcGrp.add(glowCore, innerDisc);
            this.reactorRingMesh = glowCore;

            this.reactorLight = new THREE.PointLight(0x7dd3fc, 0.65, 1.2);
            this.reactorLight.position.set(0, 0, 0.08);
            arcGrp.add(this.reactorLight);

            // Dynamic flame thrower point light (attached to right palm, activates when charging)
            this.flameLight = new THREE.PointLight(0xff6b00, 0, 6.0);
            this.flameLight.position.set(0, 0, 0.10);
            arcGrp.add(this.flameLight);

            // Protective 4-bar iron cross-grate bolted over the core
            [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4].forEach(ang => {
                const bar = new THREE.Mesh(new THREE.BoxGeometry(0.0065, 0.104, 0.006), this.materials.darkIron);
                bar.position.z = 0.014;
                bar.rotation.z = ang;
                bar.castShadow = true;
                arcGrp.add(bar);
            });
            this.addShellMesh(arcGrp, new THREE.TorusGeometry(0.056, 0.007, 8, 22), this.materials.darkIron, [0, 0, 0.013], [0, 0, 0], false);

            // Chest perimeter rivets (flanking the outer curved breastplate clearly)
            this.addRivetRow(chestMount, [
                [-0.145, 0.085, 0.158], [0.145, 0.085, 0.158],
                [-0.182, 0.0, 0.125], [0.182, 0.0, 0.125],
                [-0.165, -0.095, 0.135], [0.165, -0.095, 0.135],
                [-0.085, -0.140, 0.186], [0.085, -0.140, 0.186]
            ], 0.0065);

            // CONTOURED LEATHER HARNESS STRAPS (proudly hugging outside breastplate curves)
            [-1, 1].forEach(side => {
                const strapCurve = new THREE.CatmullRomCurve3([
                    new THREE.Vector3(side * 0.092, 0.135, 0.165),
                    new THREE.Vector3(side * 0.120, 0.072, 0.198),
                    new THREE.Vector3(side * 0.105, -0.025, 0.214),
                    new THREE.Vector3(side * 0.086, -0.140, 0.198)
                ]);
                this.addShellMesh(
                    chestMount,
                    new THREE.TubeGeometry(strapCurve, 14, 0.012, 6, false),
                    this.materials.leatherStrap,
                    [0, 0, 0], [0, 0, 0], false
                );
                // Brass keeper buckle resting proudly over leather strap
                this.addShellMesh(
                    chestMount,
                    new THREE.BoxGeometry(0.036, 0.024, 0.020),
                    this.materials.brassCopper,
                    [side * 0.116, 0.056, 0.198],
                    [0, side * -0.42, side * 0.12],
                    false
                );
            });

            // REAR BACKPACK PROPELLANT CYLINDERS, COPPER PIPES & JUMP THRUSTERS
            const backPack = new THREE.Group();
            backPack.position.set(0, -0.02, -0.175);
            chestMount.add(backPack);

            this.addShellMesh(backPack, new THREE.BoxGeometry(0.28, 0.30, 0.075), this.materials.darkIron, [0, 0.01, -0.02]);
            this.addShellMesh(backPack, new THREE.CylinderGeometry(0.065, 0.065, 0.18, 16), this.materials.steelPlate, [0, 0.02, -0.065]);
            this.addShellMesh(backPack, new THREE.TorusGeometry(0.04, 0.01, 8, 16), this.materials.brassCopper, [0, 0.02, -0.098]);

            [-1, 1].forEach(side => {
                const tankGrp = new THREE.Group();
                tankGrp.position.set(side * 0.115, 0.01, -0.085);
                tankGrp.rotation.z = -side * 0.10;
                backPack.add(tankGrp);

                this.addShellMesh(tankGrp, new THREE.CylinderGeometry(0.056, 0.056, 0.28, 18), this.materials.hazardTank, [0, 0, 0]);
                this.addShellMesh(tankGrp, new THREE.SphereGeometry(0.056, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), this.materials.steelPlate, [0, 0.14, 0]);
                this.addShellMesh(tankGrp, new THREE.CylinderGeometry(0.018, 0.022, 0.04, 12), this.materials.brassCopper, [0, 0.20, 0]);
                this.addShellMesh(tankGrp, new THREE.CylinderGeometry(0.061, 0.061, 0.016, 16), this.materials.darkIron, [0, 0.07, 0]);
                this.addShellMesh(tankGrp, new THREE.CylinderGeometry(0.061, 0.061, 0.016, 16), this.materials.darkIron, [0, -0.07, 0]);

                const curve = new THREE.CatmullRomCurve3([
                    new THREE.Vector3(0, 0.18, 0),
                    new THREE.Vector3(side * 0.04, 0.22, 0.09),
                    new THREE.Vector3(side * 0.075, 0.11, 0.19),
                    new THREE.Vector3(side * 0.05, -0.04, 0.25)
                ]);
                this.addShellMesh(tankGrp, new THREE.TubeGeometry(curve, 16, 0.0085, 8, false), this.materials.brassCopper);

                const nozzle = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.028, 0.048, 0.11, 14, 1, true),
                    this.materials.darkIron
                );
                nozzle.position.set(0, -0.185, -0.02);
                nozzle.rotation.x = 0.28;
                nozzle.castShadow = true;
                tankGrp.add(nozzle);

                const exhaustCore = new THREE.Mesh(
                    new THREE.ConeGeometry(0.055, 0.42, 12),
                    new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.9, depthWrite: false })
                );
                exhaustCore.position.set(0, -0.24, 0);
                exhaustCore.rotation.x = Math.PI;
                exhaustCore.visible = false;
                nozzle.add(exhaustCore);
                this.backThrusters.push({ nozzle, flameMesh: exhaustCore });
            });

            // Abdomen Curved Rib Lames & Fitted Heavy Waist Belt on Spine1
            const abMount = this.createBoneMount(this.bones.Spine1, pS1.clone().lerp(pS2, 0.45), spineDir, modelFwd);
            [-0.048, 0.012, 0.072].forEach((yOff, idx) => {
                const r = 0.188 - idx * 0.003;
                const lame = this.createCurvedPlateGeo(r - 0.012, r, 0.058, -Math.PI * 0.50, Math.PI * 1.00, 22, 0.003);
                const m = this.addShellMesh(abMount, lame, idx === 1 ? this.materials.darkIron : this.materials.steelPlate, [0, yOff, 0.020]);
                m.scale.set(1.10, 1, 0.90);
            });
            const belt = this.addShellMesh(abMount, new THREE.CylinderGeometry(0.168, 0.168, 0.044, 24), this.materials.leatherStrap, [0, -0.095, 0.008], [0, 0, 0], false);
            belt.scale.set(1.02, 1, 0.80);
            this.addShellMesh(abMount, new THREE.BoxGeometry(0.068, 0.052, 0.022), this.materials.steelBevel, [0, -0.095, 0.145], [0, 0, 0], false);

            // Pelvis / Hips Iron Groin Plate
            if (this.bones.Hips) {
                const hipsMount = this.createBoneMount(this.bones.Hips, wp(this.bones.Hips), modelUp, modelFwd);
                this.addShellMesh(
                    hipsMount,
                    this.createCurvedPlateGeo(0.110, 0.122, 0.125, -Math.PI * 0.24, Math.PI * 0.48, 14, 0.004),
                    this.materials.darkIron,
                    [0, -0.075, 0.055]
                );
            }
        }

        // 3. SHOULDERS, BICEPS, TELEMETRY HYDRAULIC PISTONS, GAUNTLETS, FLAMETHROWERS & WRIST ROCKET
        ['Left', 'Right'].forEach((sideName, sIdx) => {
            const sign = sIdx === 0 ? +1 : -1;
            const upperB = this.bones[`${sideName}Arm`];
            const foreB = this.bones[`${sideName}ForeArm`];
            const handB = this.bones[`${sideName}Hand`];
            if (!upperB || !foreB || !handB) return;

            const pU = wp(upperB);
            const pF = wp(foreB);
            const pH = wp(handB);

            const upperLen = pU.distanceTo(pF) || 0.28;
            const foreLen = pF.distanceTo(pH) || 0.25;
            const upperDir = pU.clone().sub(pF).normalize();
            const foreDir = pF.clone().sub(pH).normalize();

            const upperMid = pU.clone().lerp(pF, 0.5);
            const upperMount = this.createBoneMount(upperB, upperMid, upperDir, modelFwd);

            // Heavy riveted Shoulder Pauldron dome + beveled under-cuff
            const pauldron = this.addShellMesh(
                upperMount,
                new THREE.SphereGeometry(0.106, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
                this.materials.steelPlate,
                [sign * 0.015, upperLen * 0.42, 0],
                [0, 0, -sign * 0.45]
            );
            pauldron.scale.set(1.05, 0.92, 1.15);
            this.addShellMesh(
                upperMount,
                this.createCurvedPlateGeo(0.084, 0.096, 0.078, -Math.PI * 0.4, Math.PI * 1.1, 16, 0.003),
                this.materials.darkIron,
                [sign * 0.01, upperLen * 0.22, 0],
                [0, sideName === 'Left' ? -0.4 : 0.4, 0]
            );

            // Bicep steel cuff + leather strap around sleeve
            this.addShellMesh(
                upperMount,
                this.createCurvedPlateGeo(0.066, 0.075, upperLen * 0.46, -Math.PI * 0.55, Math.PI * 1.15, 16, 0.003),
                this.materials.steelPlate,
                [sign * 0.006, -upperLen * 0.05, 0],
                [0, sign * Math.PI * 0.45, 0]
            );
            this.addShellMesh(upperMount, new THREE.TorusGeometry(0.064, 0.010, 6, 18), this.materials.leatherStrap, [0, -upperLen * 0.08, 0], [Math.PI / 2, 0, 0], false);

            // Heavy Forearm Gauntlet + Dorsal Hand Armor
            const foreMid = pF.clone().lerp(pH, 0.5);
            const foreMount = this.createBoneMount(foreB, foreMid, foreDir, modelFwd);
            this.addShellMesh(
                foreMount,
                new THREE.CylinderGeometry(0.068, 0.060, foreLen * 0.88, 18),
                this.materials.steelPlate,
                [0, 0, 0]
            );
            this.addShellMesh(foreMount, new THREE.BoxGeometry(0.018, foreLen * 0.80, 0.025), this.materials.steelBevel, [sign * 0.062, 0, 0.01]);
            this.addRivetRow(foreMount, [
                [sign * 0.056, foreLen * 0.25, 0.032],
                [sign * 0.056, 0, 0.032],
                [sign * 0.056, -foreLen * 0.25, 0.032]
            ], 0.0045, 'x');

            const handMid = pH.clone().addScaledVector(foreDir, -0.05);
            const handMount = this.createBoneMount(handB, handMid, foreDir, modelFwd);
            this.addShellMesh(
                handMount,
                new THREE.BoxGeometry(0.028, 0.084, 0.072),
                this.materials.darkIron,
                [sign * 0.022, 0, 0.004]
            );

            // Articulated Hammered-Steel Finger & Thumb Gauntlet Assembly (Zero Attack Hardware)
            const fingerPositions = [-0.024, -0.008, 0.009, 0.025];
            const fingerGroupList = [];
            fingerPositions.forEach((fz, fIdx) => {
                const knuckle = new THREE.Group();
                knuckle.position.set(sign * 0.012, -0.042, fz);
                knuckle.rotation.z = sign * 0.16;
                handMount.add(knuckle);

                const proxLen = fIdx === 1 ? 0.036 : 0.032;
                this.addShellMesh(knuckle, new THREE.BoxGeometry(0.014, proxLen, 0.012), this.materials.steelPlate, [0, -proxLen * 0.5, 0], [0, 0, 0], false);

                const distPivot = new THREE.Group();
                distPivot.position.set(0, -proxLen, 0);
                distPivot.rotation.z = sign * 0.22;
                knuckle.add(distPivot);
                this.addShellMesh(distPivot, new THREE.BoxGeometry(0.012, 0.026, 0.010), this.materials.darkIron, [0, -0.013, 0], [0, 0, 0], false);
                fingerGroupList.push({ knuckle, distPivot, fIdx });
            });
            const thumbPivot = new THREE.Group();
            thumbPivot.position.set(sign * -0.004, -0.018, 0.042);
            thumbPivot.rotation.set(-0.35, 0, sign * 0.24);
            handMount.add(thumbPivot);
            this.addShellMesh(thumbPivot, new THREE.BoxGeometry(0.015, 0.036, 0.014), this.materials.steelBevel, [0, -0.018, 0], [0, 0, 0], false);
            this.handFingers[sideName] = { sign, fingers: fingerGroupList, thumb: thumbPivot };

            // RETRACTABLE FLAMETHROWER NOZZLE on Right Gauntlet (deploys forward when charging)
            const flameNozzleMount = new THREE.Group();
            flameNozzleMount.position.set(sign * 0.020, 0, foreLen * 0.42);
            handMount.add(flameNozzleMount);
            const flameNozzle = new THREE.Mesh(
                new THREE.CylinderGeometry(0.014, 0.022, 0.045, 10),
                this.materials.darkIron
            );
            flameNozzle.rotation.x = Math.PI / 2;
            flameNozzle.position.y = -0.025;
            flameNozzle.visible = false;
            flameNozzleMount.add(flameNozzle);
            this.flameNozzles.push({ mount: flameNozzleMount, mesh: flameNozzle, side: sideName, sign });

            const flameTipGlow = new THREE.Mesh(
                new THREE.CylinderGeometry(0.006, 0.018, 0.012, 8),
                new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.85 })
            );
            flameTipGlow.position.set(0, -0.048, 0);
            flameTipGlow.visible = false;
            flameNozzleMount.add(flameTipGlow);

            // Hydraulic Wrist Stabilizer Collar on Forearm
            this.addShellMesh(foreMount, new THREE.CylinderGeometry(0.072, 0.072, 0.028, 16), this.materials.brassCopper, [0, -foreLen * 0.38, 0]);

            // LIVE TELESCOPING HYDRAULIC ELBOW PISTON
            const pBase = new THREE.Group();
            pBase.position.set(sign * 0.072, upperLen * 0.16, -0.025);
            upperMount.add(pBase);
            const barrel = new THREE.Mesh(
                new THREE.CylinderGeometry(0.013, 0.013, 0.14, 10),
                this.materials.darkIron
            );
            barrel.geometry.translate(0, 0.07, 0);
            barrel.geometry.rotateX(Math.PI / 2);
            pBase.add(barrel);

            const rod = new THREE.Mesh(
                new THREE.CylinderGeometry(0.007, 0.007, 0.18, 8),
                this.materials.chromePiston
            );
            rod.geometry.translate(0, 0.09, 0);
            rod.geometry.rotateX(Math.PI / 2);
            pBase.add(rod);

            const pTarget = new THREE.Object3D();
            pTarget.position.set(sign * 0.068, -foreLen * 0.05, -0.022);
            foreMount.add(pTarget);
            this.pistonPairs.push({ baseAnchor: pBase, targetAnchor: pTarget, rod, barrel });
        });

        // 4. HEAVY THIGH PLATES, LEATHER LEG STRAPS, KNEE HINGES, GREAVES & THRUSTER BOOTS
        ['Left', 'Right'].forEach((sideName, sIdx) => {
            const sign = sIdx === 0 ? +1 : -1;
            const upLeg = this.bones[`${sideName}UpLeg`];
            const knee = this.bones[`${sideName}Leg`];
            const foot = this.bones[`${sideName}Foot`];
            if (!upLeg || !knee || !foot) return;

            const pHip = wp(upLeg);
            const pKnee = wp(knee);
            const pFoot = wp(foot);

            const thighLen = pHip.distanceTo(pKnee) || 0.42;
            const shinLen = pKnee.distanceTo(pFoot) || 0.40;
            const thighDir = pHip.clone().sub(pKnee).normalize();
            const shinDir = pKnee.clone().sub(pFoot).normalize();

            const thighMount = this.createBoneMount(upLeg, pHip.clone().lerp(pKnee, 0.52), thighDir, modelFwd);
            this.addShellMesh(
                thighMount,
                this.createCurvedPlateGeo(0.086, 0.098, thighLen * 0.72, -Math.PI * 0.38, Math.PI * 0.76, 18, 0.0035),
                this.materials.steelPlate,
                [sign * 0.020, 0, 0.012],
                [0, sign * 0.26, 0]
            );
            this.addShellMesh(
                thighMount,
                this.createCurvedPlateGeo(0.084, 0.092, 0.020, -Math.PI * 0.42, Math.PI * 0.84, 16, 0.002),
                this.materials.leatherStrap,
                [sign * 0.020, thighLen * 0.18, 0.014],
                [0, sign * 0.26, 0], false
            );
            this.addShellMesh(
                thighMount,
                this.createCurvedPlateGeo(0.080, 0.088, 0.020, -Math.PI * 0.42, Math.PI * 0.84, 16, 0.002),
                this.materials.leatherStrap,
                [sign * 0.020, -thighLen * 0.18, 0.014],
                [0, sign * 0.26, 0], false
            );

            const shinMount = this.createBoneMount(knee, pKnee.clone().lerp(pFoot, 0.50), shinDir, modelFwd);
            this.addShellMesh(
                shinMount,
                new THREE.SphereGeometry(0.082, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
                this.materials.steelBevel,
                [0, shinLen * 0.48, 0.032],
                [Math.PI * 0.45, 0, 0]
            );
            this.addShellMesh(
                shinMount,
                new THREE.CylinderGeometry(0.086, 0.076, shinLen * 0.86, 18),
                this.materials.steelPlate,
                [0, -0.01, 0.005]
            );
            this.addShellMesh(shinMount, new THREE.BoxGeometry(0.02, shinLen * 0.76, 0.022), this.materials.steelBevel, [0, -0.01, 0.082]);
            this.addRivetRow(shinMount, [
                [-0.045, shinLen * 0.28, 0.070], [0.045, shinLen * 0.28, 0.070],
                [-0.045, 0, 0.070], [0.045, 0, 0.070],
                [-0.045, -shinLen * 0.28, 0.064], [0.045, -shinLen * 0.28, 0.064]
            ], 0.005);

            const bootPos = pFoot.clone().addScaledVector(modelUp, -0.025).addScaledVector(modelFwd, 0.045);
            const bootMount = this.createBoneMount(foot, bootPos, modelUp, modelFwd);
            this.addShellMesh(bootMount, new THREE.BoxGeometry(0.118, 0.092, 0.235), this.materials.darkIron, [0, 0, 0]);
            this.addShellMesh(bootMount, new THREE.CylinderGeometry(0.056, 0.060, 0.11, 14), this.materials.steelPlate, [0, 0.015, 0.06], [Math.PI / 2, 0, 0]);
            this.addShellMesh(bootMount, new THREE.BoxGeometry(0.128, 0.026, 0.25), this.materials.darkLiner, [0, -0.045, 0], [0, 0, 0], false);
        });
    }

    updatePistons() {
        if (!this.pistonPairs.length) return;
        const targetPos = new THREE.Vector3();
        const basePos = new THREE.Vector3();
        this.pistonPairs.forEach(pair => {
            pair.targetAnchor.getWorldPosition(targetPos);
            pair.baseAnchor.getWorldPosition(basePos);
            const dist = basePos.distanceTo(targetPos);
            pair.baseAnchor.lookAt(targetPos);
            const stretch = Math.max(0.4, dist / 0.18);
            pair.rod.scale.set(1, 1, stretch);
        });
    }

    // --- Interactive Controls & Combat Weapons ---
    toggleFaceplate() {
        this.faceplateOpen = !this.faceplateOpen;
        this.initAudio();
        this.playServoClang(this.faceplateOpen ? 290 : 180, 0.16);
        return this.faceplateOpen;
    }

    toggleCutaway() {
        this.cutawayShell = !this.cutawayShell;
        this.shellMeshes.forEach(m => {
            m.visible = !this.cutawayShell;
        });
        return this.cutawayShell;
    }

    setOverdrive(on) {
        this.overdriveCore = !!on;
        if (this.reactorCoreMat) {
            this.reactorCoreMat.color.setHex(on ? 0xe0f2fe : 0xbae6fd);
        }
        if (this.reactorLight) {
            this.reactorLight.intensity = on ? 1.55 : 0.75;
        }
    }

    triggerHandGesture(type = 'salute') {
        this.initAudio();
        this.handGesture = type;
        this.handGestureTimer = 1.15;
        this.playServoClang(240, 0.16, 0.14);
        return type;
    }

    triggerAction(actionName) {
        this.initAudio();
        if (actionName === 'jump') {
            if (this.isGrounded) {
                this.velocity.y = 9.2;
                const fwdX = Math.sin(this.rotationY);
                const fwdZ = Math.cos(this.rotationY);
                this.velocity.x += fwdX * 3.2;
                this.velocity.z += fwdZ * 3.2;
                this.isGrounded = false;
                this.jumpJetTimer = 0.65;
                this.forcedAction = null;
                this.playFlameWhoosh(0.55);
            }
            return;
        }
        if (actionName === 'salute' || actionName === 'flex') {
            return this.triggerHandGesture(actionName);
        }
        // Continuous toggle poses: idle / walk / run / crouch
        this.forcedAction = (actionName === 'idle') ? null : actionName;
    }

    // --- Synthesized Industrial Servo / Flame / Heavy Iron Step Audio ---
    initAudio() {
        if (this.audioCtx) return;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
            try { this.audioCtx = new AC(); } catch (e) {}
        }
    }

    playServoClang(freq = 120, dur = 0.12, vol = 0.16) {
        if (!this.audioCtx) return;
        try {
            const now = this.audioCtx.currentTime;
            const osc = this.audioCtx.createOscillator();
            const g = this.audioCtx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, now);
            osc.frequency.exponentialRampToValueAtTime(Math.max(28, freq * 0.35), now + dur);
            g.gain.setValueAtTime(vol, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + dur);
            osc.connect(g);
            g.connect(this.audioCtx.destination);
            osc.start();
            osc.stop(now + dur + 0.02);
        } catch (e) {}
    }

    playFlameWhoosh(dur = 0.8) {
        if (!this.audioCtx) return;
        try {
            const sr = this.audioCtx.sampleRate;
            const len = Math.floor(sr * dur);
            const buf = this.audioCtx.createBuffer(1, len, sr);
            const data = buf.getChannelData(0);
            for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1);
            const src = this.audioCtx.createBufferSource();
            src.buffer = buf;

            const filt = this.audioCtx.createBiquadFilter();
            filt.type = 'lowpass';
            filt.frequency.value = 520;

            const g = this.audioCtx.createGain();
            const now = this.audioCtx.currentTime;
            g.gain.setValueAtTime(0.18, now);
            g.gain.exponentialRampToValueAtTime(0.002, now + dur);

            src.connect(filt);
            filt.connect(g);
            g.connect(this.audioCtx.destination);
            src.start();
        } catch (e) {}
    }

    updateFacialInsideMask(dt) {
        this.blinkTimer -= dt;
        if (this.blinkTimer <= 0) {
            this.isBlinking = true;
            this.blinkProgress = 0;
            this.blinkTimer = 2.0 + Math.random() * 3.0;
        }
        let blinkVal = 0;
        if (this.isBlinking) {
            this.blinkProgress += dt / 0.14;
            if (this.blinkProgress >= 1.0) this.isBlinking = false;
            else blinkVal = Math.sin(this.blinkProgress * Math.PI);
        }

        // Eye saccades: eyes dart around inside the helmet visor slits
        this.saccadeTimer = (this.saccadeTimer || 0) - dt;
        if (this.saccadeTimer <= 0) {
            this.saccadeTargetX = (Math.random() - 0.5) * 0.30;
            this.saccadeTargetY = (Math.random() - 0.5) * 0.15;
            this.saccadeTimer = 1.2 + Math.random() * 2.0;
        }
        this.saccadeCurX = THREE.MathUtils.lerp(this.saccadeCurX || 0, this.saccadeTargetX || 0, dt * 4);
        this.saccadeCurY = THREE.MathUtils.lerp(this.saccadeCurY || 0, this.saccadeTargetY || 0, dt * 4);

        // Combat/intensity brow: lower brows when moving or weapon charged
        const intensity = Math.max(this.flameCharge, this.rocketAim, this.punchAim, this.isMoving ? 0.3 : 0);
        const browVal = 0.45 + intensity * 0.25;

        const setM = (name, val) => {
            const t = this.morphTargets[name];
            if (!t) return;
            for (let i = 0; i < t.length; i++) t[i].mesh.morphTargetInfluences[t[i].index] = val;
        };
        setM('ReyeClose_h', blinkVal);
        setM('LeyeClose_h', blinkVal);
        setM('RbrowDown_h', browVal);
        setM('LbrowDown_h', browVal);
        // Eye look-around morphs (if available on the rig)
        setM('ReyeLookLeft_h', Math.max(0, -this.saccadeCurX) * 0.5);
        setM('ReyeLookRight_h', Math.max(0, this.saccadeCurX) * 0.5);
        setM('LeyeLookLeft_h', Math.max(0, -this.saccadeCurX) * 0.5);
        setM('LeyeLookRight_h', Math.max(0, this.saccadeCurX) * 0.5);
        setM('ReyeLookUp_h', Math.max(0, this.saccadeCurY) * 0.4);
        setM('ReyeLookDown_h', Math.max(0, -this.saccadeCurY) * 0.4);
        setM('LeyeLookUp_h', Math.max(0, this.saccadeCurY) * 0.4);
        setM('LeyeLookDown_h', Math.max(0, -this.saccadeCurY) * 0.4);
    }

    update(dt, keys) {
        if (!this.isReady || !this.model) return;
        dt = Math.min(dt, 0.05);

        this.updateFacialInsideMask(dt);

        // Smooth faceplate open/close hinge motion
        if (this.helmetVisorPivot) {
            const tgtAng = this.faceplateOpen ? -1.18 : 0.0;
            this.faceplateAngle = THREE.MathUtils.lerp(this.faceplateAngle, tgtAng, Math.min(1, dt * 9));
            this.helmetVisorPivot.rotation.x = this.faceplateAngle;
        }

        // Arc reactor dynamic glow: pulse with overdrive, breath when idle, surge when weapons charged
        if (this.reactorCoreMat && this.reactorLight) {
            const weaponCharge = Math.max(this.flameCharge, this.rocketAim, this.punchAim);
            const basePulse = Math.sin(this.idleTime * 2.5) * 0.08 + 0.92;
            const overdriveBoost = this.overdriveCore ? 0.45 : 0;
            const weaponSurge = weaponCharge * 0.30;
            const coreIntensity = basePulse + overdriveBoost + weaponSurge;
            this.reactorCoreMat.color.setHex(
                this.overdriveCore ? 0xe0f2fe : 0xbae6fd
            );
            this.reactorLight.intensity = 0.65 + coreIntensity * 0.35;
            this.reactorLight.distance = 1.2 + weaponCharge * 1.5;
        }

        // Flame thrower dynamic light: flicker when charged/firing
        if (this.flameLight && this.flameCharge > 0.05) {
            const flameFlicker = Math.sin(this.idleTime * 18) * 0.15 + 0.85;
            this.flameLight.intensity = this.flameCharge * 2.0 * flameFlicker;
            this.flameLight.distance = 4.0 + this.flameCharge * 3.0;
            this.flameLight.visible = true;
        } else if (this.flameLight) {
            this.flameLight.visible = false;
        }

        // Handle Action Keys (Key 'K' safe)
        const fwd = ((keys['w'] || keys['arrowup']) ? 1 : 0) - ((keys['s'] || keys['arrowdown']) ? 1 : 0);
        const str = ((keys['d'] || keys['arrowright']) ? 1 : 0) - ((keys['a'] || keys['arrowleft']) ? 1 : 0);
        const wantsSprint = !!(keys['shift'] || keys['r']);
        const wantsJump = !!(keys[' '] || keys['j']);
        const wantsCrouch = !!keys['c'] || this.forcedAction === 'crouch';

        if (keys['v']) {
            keys['v'] = false;
            this.triggerHandGesture('salute');
        }

        const camFwd = new THREE.Vector3();
        this.camera.getWorldDirection(camFwd);
        camFwd.y = 0;
        if (camFwd.lengthSq() > 0.001) camFwd.normalize();
        else camFwd.set(0, 0, -1);
        const camRight = new THREE.Vector3(-camFwd.z, 0, camFwd.x);

        const moveDir = new THREE.Vector3()
            .addScaledVector(camFwd, fwd)
            .addScaledVector(camRight, str);
        const hasMove = moveDir.lengthSq() > 0.001;

        let demoSpeed = 0;
        if (!hasMove) {
            if (this.forcedAction === 'walk') demoSpeed = 2.6;
            else if (this.forcedAction === 'run') demoSpeed = 5.4;
            // Heavy armor friction: slow to a halt with weight
            this.currentSpeed = THREE.MathUtils.lerp(this.currentSpeed, 0, dt * this.moveFriction);
            this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, 0, dt * this.decel);
            this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, 0, dt * this.decel);
            // Weight shift returns to center when standing still
            this.weightShift = THREE.MathUtils.lerp(this.weightShift, 0, dt * 4);
            this.bodyLean = THREE.MathUtils.lerp(this.bodyLean, 0, dt * 6);
        } else {
            if (this.forcedAction === 'walk' || this.forcedAction === 'run') this.forcedAction = null;
            moveDir.normalize();
            const targetSpd = wantsCrouch ? 1.6 : (wantsSprint ? 5.8 : 2.8);
            const accel = wantsSprint ? this.runAccel : this.moveAccel;
            this.targetSpeed = targetSpd;
            this.currentSpeed = THREE.MathUtils.lerp(this.currentSpeed, targetSpd, dt * accel);
            this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, moveDir.x * this.currentSpeed, dt * this.speedLerp);
            this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, moveDir.z * this.currentSpeed, dt * this.speedLerp);

            const targetYaw = Math.atan2(moveDir.x, moveDir.z);
            let diff = targetYaw - this.rotationY;
            diff = (diff + Math.PI) % (Math.PI * 2) - Math.PI;
            if (diff < -Math.PI) diff += Math.PI * 2;
            this.rotationY += diff * Math.min(1, dt * this.turnSpeed);

            // Lateral weight shift during turns (lean into turn)
            this.weightShift = THREE.MathUtils.lerp(this.weightShift, Math.sin(diff) * 0.8, dt * 6);
            // Body lean forward during acceleration, back during deceleration
            const accelFactor = wantsSprint ? 0.35 : (wantsCrouch ? 0.25 : 0.18);
            this.bodyLean = THREE.MathUtils.lerp(this.bodyLean, moveDir.z * accelFactor, dt * 8);
        }

        if (!hasMove && this.isGrounded) {
            this.velocity.x *= Math.max(0, 1 - this.moveFriction * dt);
            this.velocity.z *= Math.max(0, 1 - this.moveFriction * dt);
        }

        if (wantsJump && this.isGrounded && !wantsCrouch) {
            this.triggerAction('jump');
        }
        if (!this.isGrounded) {
            this.velocity.y -= this.gravity * dt;
        }

        this.position.x = THREE.MathUtils.clamp(this.position.x + this.velocity.x * dt, -24, 24);
        this.position.z = THREE.MathUtils.clamp(this.position.z + this.velocity.z * dt, -24, 24);
        this.position.y += this.velocity.y * dt;

        if (this.position.y <= 0) {
            if (!this.isGrounded && Math.abs(this.velocity.y) > 2.5) {
                const impact = Math.abs(this.velocity.y);
                this.kneeCompression = Math.min(0.32, impact * 0.035);
                this.kneeCompVel = -impact * 0.20;
                this.impactRecovery = Math.min(0.8, impact * 0.12);
                this.playServoClang(64, 0.28, 0.32);
                // Heavy steel boot landing dust cloud
                for (let i = 0; i < 16; i++) {
                    const ang = (i / 16) * Math.PI * 2;
                    this.emitParticle(
                        new THREE.Vector3(this.position.x, 0.05, this.position.z),
                        new THREE.Vector3(Math.cos(ang) * (1.4 + Math.random()), 0.7 + Math.random(), Math.sin(ang) * (1.4 + Math.random())),
                        0x9ca3af, 0.55, 0.9, 2.6
                    );
                }
            }
            this.position.y = 0;
            this.velocity.y = 0;
            this.isGrounded = true;
        }

        if (this.kneeCompression > 0.001 || Math.abs(this.kneeCompVel) > 0.001) {
            const f = -30.0 * this.kneeCompression - 7.5 * this.kneeCompVel;
            this.kneeCompVel += f * dt;
            this.kneeCompression = Math.max(0, this.kneeCompression + this.kneeCompVel * dt);
        }

        if (this.actionTimer > 0) {
            this.actionTimer -= dt;
            if (this.actionTimer <= 0 && ['flame', 'rocket', 'punch'].includes(this.forcedAction)) {
                this.forcedAction = null;
            }
        }

        // Update Jump-Jet rear thruster flames
        if (this.jumpJetTimer > 0) this.jumpJetTimer -= dt;
        this.backThrusters.forEach(t => {
            const on = this.jumpJetTimer > 0;
            t.flameMesh.visible = on;
            if (on) {
                t.flameMesh.scale.set(0.9 + Math.random() * 0.35, 0.85 + Math.random() * 0.6, 0.9 + Math.random() * 0.35);
            }
        });

        const speed2D = Math.max(demoSpeed, Math.hypot(this.velocity.x, this.velocity.z));
        this.animateBody(dt, speed2D, wantsCrouch);

        // Retractable flamethrower nozzle deployment + flame particles when charging
        const flameActive = this.flameCharge > 0.05;
        this.flameNozzles.forEach(nz => {
            const deployW = THREE.MathUtils.lerp(0, 1, this.flameCharge);
            nz.mount.position.y = -0.025 + deployW * 0.02;
            nz.mesh.visible = flameActive;
            const glow = nz.mount.children[1];
            if (glow) glow.visible = flameActive;
            if (flameActive && Math.random() < 0.15) {
                const handPos = this.bones.RightHand
                    ? new THREE.Vector3().setFromMatrixPosition(this.bones.RightHand.matrixWorld)
                    : this.position.clone();
                this.emitParticle(
                    handPos.clone(),
                    new THREE.Vector3((Math.random() - 0.5) * 0.4, -1.5 - Math.random() * 1.0, (Math.random() - 0.5) * 0.4),
                    0xffaa00, 0.25 + Math.random() * 0.2, 0.15 + Math.random() * 0.15, 1.2
                );
                this.emitParticle(
                    handPos.clone(),
                    new THREE.Vector3((Math.random() - 0.5) * 0.3, -0.8 - Math.random() * 0.5, (Math.random() - 0.5) * 0.3),
                    0xff4500, 0.35 + Math.random() * 0.2, 0.10 + Math.random() * 0.10, 1.0
                );
            }
        });

        this.rootGroup.position.set(this.position.x, this.position.y - this.kneeCompression, this.position.z);
        this.rootGroup.rotation.y = this.rotationY;

        if (this.contactShadow) {
            this.contactShadow.position.set(this.position.x, 0.004, this.position.z);
            const sc = THREE.MathUtils.lerp(1.0, 0.45, Math.min(1, this.position.y / 3.5));
            this.contactShadow.scale.set(sc, sc, 1);
            this.contactShadow.material.opacity = THREE.MathUtils.lerp(0.9, 0.18, Math.min(1, this.position.y / 3.5));
        }

        // Update Particle Pool
        for (let i = 0; i < this.particles.length; i++) {
            const pt = this.particles[i];
            if (pt.life <= 0) continue;
            pt.life -= dt;
            if (pt.life <= 0) {
                pt.mesh.visible = false;
            } else {
                pt.mesh.position.addScaledVector(pt.vel, dt);
                const ratio = pt.life / pt.maxLife;
                pt.mesh.material.opacity = ratio * 0.88;
                pt.mesh.scale.addScalar(dt * pt.grow);
            }
        }
    }

    animateBody(dt, speed2D, isCrouching, extraState = {}) {
        this.idleTime += dt;
        const isFlying = !!extraState.isFlying;
        const flightMode = extraState.flightMode || 'GROUND';
        const bodyRoll = extraState.bodyRoll || 0;
        const isSprinting = !!extraState.isSprinting || speed2D > 4.2;
        const shieldTimer = extraState.shieldTimer || 0;
        const gesture = extraState.handGesture || this.handGesture;
        const isRunning = speed2D > 4.2;
        const isMoving = speed2D > 0.35;

        let pelvisDip = 0;
        let torsoPitch = 0;
        let torsoYaw = 0;
        let torsoRoll = 0;
        let headPitch = 0;
        let headYaw = 0;

        let lLegX = 0, rLegX = 0, lKneeX = 0, rKneeX = 0;
        let lArmX = 0, rArmX = 0, lElbowX = -0.28, rElbowX = -0.28;
        let lArmRoll = 0, rArmRoll = 0;
        let lHandPitch = 0, rHandPitch = 0;
        let lCurl = 0.32, rCurl = 0.32;

        if (isFlying) {
            if (flightMode === 'BOOST') {
                // Supersonic boost: body pitched horizontal, head counter-tilted to look forward
                lLegX = 0.08; rLegX = 0.10;
                lKneeX = 0.10; rKneeX = 0.12;
                lArmX = 0.35; rArmX = 0.35;
                lArmRoll = 0.15; rArmRoll = -0.15;
                lElbowX = -0.15; rElbowX = -0.15;
                lHandPitch = 0.20; rHandPitch = 0.20;
                torsoPitch = 1.05;
                headPitch = -1.15;
                lCurl = 0.08; rCurl = 0.08;
            } else if (flightMode === 'CRUISE') {
                // Cruise flight: pitched toward horizontal, head counter-tilted
                lLegX = 0.08; rLegX = 0.14;
                lKneeX = 0.14; rKneeX = 0.20;
                lArmX = 0.28; rArmX = 0.28;
                lArmRoll = 0.24; rArmRoll = -0.24;
                lElbowX = -0.22; rElbowX = -0.22;
                lHandPitch = 0.18; rHandPitch = 0.18;
                torsoPitch = 0.85;
                headPitch = -0.95;
                lCurl = 0.10; rCurl = 0.10;
            } else {
                // Hover: slight forward tilt (10°), knees bent (15°), arms down/out (25°), vertical bobbing
                const hoverBob = Math.sin(this.idleTime * 2.2) * 0.025;
                lLegX = 0.17; rLegX = 0.17;
                lKneeX = 0.26; rKneeX = 0.26;
                lArmX = -0.44; rArmX = -0.44;
                lArmRoll = 0.44; rArmRoll = -0.44;
                lElbowX = -0.44; rElbowX = -0.44;
                lHandPitch = -0.22; rHandPitch = -0.22;
                torsoPitch = 0.17 + hoverBob;
                headPitch = -0.10;
                lCurl = 0.08; rCurl = 0.08;
            }
            // Banking roll into turns (±35° max)
            torsoRoll = bodyRoll;
        } else if (!this.isGrounded) {
            lLegX = -0.25; rLegX = 0.22;
            lKneeX = 0.52; rKneeX = 0.36;
            lArmX = -0.35; rArmX = -0.35;
            lArmRoll = 0.24; rArmRoll = -0.24;
            lElbowX = -0.5; rElbowX = -0.5;
            torsoPitch = 0.14;
            lCurl = 0.18; rCurl = 0.18;
        } else if (isCrouching) {
            pelvisDip = 0.22;
            torsoPitch = 0.28;
            lLegX = -0.68; rLegX = -0.58;
            lKneeX = 1.08; rKneeX = 0.98;
            lArmX = 0.15; rArmX = -0.22;
            lElbowX = -0.55; rElbowX = -0.55;
            lCurl = 0.72; rCurl = 0.72;
        } else if (isMoving) {
            const cadence = isRunning ? 10.2 : 6.2;
            this.stridePhase += dt * cadence;
            const amp = isRunning ? 0.60 : 0.40;
            const swing = Math.sin(this.stridePhase) * amp;

            pelvisDip = Math.abs(Math.sin(this.stridePhase)) * (isRunning ? 0.065 : 0.038);
            torsoPitch = isRunning ? 0.18 : 0.08;
            torsoPitch += this.bodyLean * 0.35;
            torsoYaw = Math.cos(this.stridePhase) * 0.12;
            torsoRoll = Math.sin(this.stridePhase) * 0.055;
            headPitch = Math.abs(Math.sin(this.stridePhase * 2)) * (isRunning ? 0.05 : 0.025);

            lLegX = swing;
            rLegX = -swing;
            lKneeX = Math.max(0.06, -swing * 1.20 + 0.20);
            rKneeX = Math.max(0.06, swing * 1.20 + 0.20);

            lArmX = -swing * 0.85;
            rArmX = swing * 0.85;
            lElbowX = isRunning ? -0.72 : -0.48;
            rElbowX = isRunning ? -0.72 : -0.48;
            lArmRoll = swing * 0.12;
            rArmRoll = -swing * 0.12;
            lHandPitch = -0.12; rHandPitch = -0.12;
            lCurl = isSprinting ? 0.80 : 0.40;
            rCurl = isSprinting ? 0.80 : 0.40;

            this.footPlantL = Math.max(0, Math.sin(this.stridePhase));
            this.footPlantR = Math.max(0, Math.sin(this.stridePhase + Math.PI));

            this.stepCooldown -= dt;
            if (this.stepCooldown <= 0 && !['walk', 'run'].includes(this.forcedAction) && !this.embeddedMode) {
                this.stepCooldown = isRunning ? 0.34 : 0.56;
                this.playServoClang(isRunning ? 78 : 86, 0.12, 0.18);
            }
        } else {
            const breathCycle = this.idleTime * 1.6;
            const breath = Math.sin(breathCycle) * 0.020;
            const breath2 = Math.sin(breathCycle * 0.7 + 1.0) * 0.010;
            torsoPitch = breath + breath2;
            headYaw = Math.sin(this.idleTime * 0.45) * 0.05;
            headPitch = Math.sin(this.idleTime * 0.7) * 0.015;
            lLegX = 0.04; rLegX = -0.04;
            lElbowX = -0.30; rElbowX = -0.30;
            lCurl = 0.30 + Math.sin(this.idleTime * 1.4) * 0.03;
            rCurl = 0.30 + Math.sin(this.idleTime * 1.4 + 0.6) * 0.03;
            this.weightShift = THREE.MathUtils.lerp(this.weightShift, Math.sin(this.idleTime * 0.9) * 0.15, dt * 2);
        }

        // Optional Defense Shield [G] pose on Left Gauntlet
        if (shieldTimer > 0) {
            lArmX = -1.24;
            lElbowX = -0.24;
            lArmRoll = 0.24;
            lHandPitch = -0.48;
            lCurl = 0.06;
        }
        // Expressive Armored Hand Action [V] pose on Right Gauntlet
        if (gesture === 'salute' || gesture === 'flex' || this.handGestureTimer > 0) {
            const pulse = Math.sin(this.idleTime * 7.5);
            const gestureW = Math.min(1, this.handGestureTimer / 1.15);
            rArmX = THREE.MathUtils.lerp(rArmX, -1.20, gestureW);
            rElbowX = THREE.MathUtils.lerp(rElbowX, -0.65, gestureW);
            rArmRoll = THREE.MathUtils.lerp(rArmRoll, -0.22, gestureW);
            rHandPitch = THREE.MathUtils.lerp(rHandPitch, pulse * 0.16, gestureW);
            rCurl = THREE.MathUtils.lerp(rCurl, pulse > 0 ? 0.06 : 0.80, gestureW);
        }

        // Landing impact: heavy armored knee compression on touchdown
        const impactW = Math.max(0, Math.min(1, this.impactRecovery / 0.8));
        if (impactW > 0) {
            lKneeX += 0.50 * impactW;
            rKneeX += 0.50 * impactW;
            pelvisDip += 0.14 * impactW;
            torsoPitch += 0.12 * impactW;
            headPitch += 0.08 * impactW;
        }

        // Flamethrower aim (Weapon 4): right palm thrust forward with flame charge
        const flameW = this.flameCharge;
        if (flameW > 0.05) {
            rArmX = THREE.MathUtils.lerp(rArmX, -1.58, flameW);
            rElbowX = THREE.MathUtils.lerp(rElbowX, -0.04, flameW);
            rHandPitch = THREE.MathUtils.lerp(rHandPitch, -0.10, flameW);
            rCurl = THREE.MathUtils.lerp(rCurl, 0.02, flameW);
            torsoYaw = 0.16 * flameW;
            torsoPitch += 0.05 * flameW;
        }

        // Wrist Rocket aim (Weapon 3): right arm drives forward on fire
        const rocketW = this.rocketAim;
        if (rocketW > 0.05) {
            rArmX = THREE.MathUtils.lerp(rArmX, -1.68, rocketW);
            rElbowX = THREE.MathUtils.lerp(rElbowX, -0.02, rocketW);
            rHandPitch = THREE.MathUtils.lerp(rHandPitch, 0.0, rocketW);
            rCurl = THREE.MathUtils.lerp(rCurl, 0.02, rocketW);
            torsoPitch = -0.10 * rocketW;
        }

        // Piston Melee Punch aim (Weapon 5): right arm snaps forward on impact
        const punchW = this.punchAim;
        if (punchW > 0.05) {
            const snap = Math.sin(punchW * Math.PI);
            rArmX = THREE.MathUtils.lerp(rArmX, -1.78 * snap, punchW);
            rElbowX = THREE.MathUtils.lerp(rElbowX, -0.10 * (1 - snap), punchW);
            rCurl = THREE.MathUtils.lerp(rCurl, 0.92 * snap, punchW);
            torsoYaw = 0.28 * snap;
            torsoPitch = 0.14 * snap;
        }

        this.model.position.set(this.baseOffset.x, this.baseOffset.y - pelvisDip, this.baseOffset.z);

        // Zero-snapping: interpolate all flight joint angles every frame
        const poseLerp = 1 - Math.exp(-8 * dt);
        this._currTorsoPitch = THREE.MathUtils.lerp(this._currTorsoPitch, torsoPitch, poseLerp);
        this._currHeadPitch = THREE.MathUtils.lerp(this._currHeadPitch, headPitch, poseLerp);
        this._currTorsoRoll = THREE.MathUtils.lerp(this._currTorsoRoll, torsoRoll, poseLerp);

        this.rotateBoneCharSpace(this.bones.Spine1, this._currTorsoPitch * 0.6, torsoYaw * 0.6, this._currTorsoRoll * 0.5);
        this.rotateBoneCharSpace(this.bones.Spine2, this._currTorsoPitch * 0.4, torsoYaw * 0.4, this._currTorsoRoll * 0.5);
        this.rotateBoneCharSpace(this.bones.Head, this._currHeadPitch, headYaw, 0);

        this.rotateBoneCharSpace(this.bones.LeftUpLeg, lLegX, 0, 0);
        this.rotateBoneCharSpace(this.bones.RightUpLeg, rLegX, 0, 0);
        this.rotateBoneCharSpace(this.bones.LeftLeg, lKneeX, 0, 0);
        this.rotateBoneCharSpace(this.bones.RightLeg, rKneeX, 0, 0);

        this.rotateBoneCharSpace(this.bones.LeftArm, lArmX, 0, lArmRoll, true);
        this.rotateBoneCharSpace(this.bones.RightArm, rArmX, 0, rArmRoll, true);
        this.rotateBoneCharSpace(this.bones.LeftForeArm, lElbowX, 0, 0);
        this.rotateBoneCharSpace(this.bones.RightForeArm, rElbowX, 0, 0);
        this.rotateBoneCharSpace(this.bones.LeftHand, lHandPitch, 0, 0);
        this.rotateBoneCharSpace(this.bones.RightHand, rHandPitch, 0, 0);

        // Animate Articulated Iron Gauntlet Fingers & Thumb
        const applyHandCurl = (sideKey, curl) => {
            const hf = this.handFingers && this.handFingers[sideKey];
            if (!hf || !hf.fingers) return;
            const sgn = hf.sign;
            const rLerp = Math.min(1, dt * 12);
            hf.fingers.forEach(f => {
                const kTgt = sgn * (0.08 + curl * (0.62 + f.fIdx * 0.08));
                const dTgt = sgn * (0.12 + curl * 0.85);
                f.knuckle.rotation.z = THREE.MathUtils.lerp(f.knuckle.rotation.z, kTgt, rLerp);
                f.distPivot.rotation.z = THREE.MathUtils.lerp(f.distPivot.rotation.z, dTgt, rLerp);
            });
            if (hf.thumb) {
                hf.thumb.rotation.z = THREE.MathUtils.lerp(hf.thumb.rotation.z, sgn * (0.14 + curl * 0.55), rLerp);
            }
        };
        applyHandCurl('Left', lCurl);
        applyHandCurl('Right', rCurl);

        this.model.updateMatrixWorld(true);
        this.updatePistons();
    }

    syncEmbedded(dt, state = {}) {
        if (!this.isReady || !this.model) return;
        dt = Math.min(dt, 0.05);
        this.updateFacialInsideMask(dt);

        if (this.handGestureTimer > 0) {
            this.handGestureTimer = Math.max(0, this.handGestureTimer - dt);
            if (this.handGestureTimer <= 0) this.handGesture = null;
        }

        if (this.helmetVisorPivot) {
            const tgtAng = this.faceplateOpen ? -1.18 : 0.0;
            this.faceplateAngle = THREE.MathUtils.lerp(this.faceplateAngle, tgtAng, Math.min(1, dt * 9));
            this.helmetVisorPivot.rotation.x = this.faceplateAngle;
        }

        this.isGrounded = state.isGrounded !== false;
        const isFlying = !!state.isFlying;
        const flightMode = state.flightMode || 'GROUND';
        const activeWeapon = state.activeWeapon || 0;
        const fireHeld = !!state.fireHeld;

        // Flamethrower charge (Weapon 4): right palm forward with flame buildup
        if (activeWeapon === 4 && fireHeld && this.flameCharge < 1) {
            this.flameCharge = Math.min(1, this.flameCharge + dt / 0.5);
        } else if (!(activeWeapon === 4 && fireHeld)) {
            this.flameCharge = Math.max(0, this.flameCharge - dt / 0.35);
        }

        // Wrist Rocket aim (Weapon 3): right arm thrust forward on fire
        if (activeWeapon === 3 && fireHeld && this.rocketAim < 1) {
            this.rocketAim = Math.min(1, this.rocketAim + dt / 0.35);
        } else if (!(activeWeapon === 3 && fireHeld)) {
            this.rocketAim = Math.max(0, this.rocketAim - dt / 0.3);
        }

        // Piston Melee Punch aim (Weapon 5): right arm drives forward on impact frame
        if (activeWeapon === 5 && fireHeld && this.punchAim < 1) {
            this.punchAim = Math.min(1, this.punchAim + dt / 0.25);
        } else if (!(activeWeapon === 5 && fireHeld)) {
            this.punchAim = Math.max(0, this.punchAim - dt / 0.2);
        }

        // Detect landing impact for heavy armored knee compression
        if (isGrounded && !this._wasGrounded) {
            this.impactRecovery = 0.5;
        }
        this._wasGrounded = isGrounded;
        if (this.impactRecovery > 0) {
            this.impactRecovery = Math.max(0, this.impactRecovery - dt);
        }

        this.backThrusters.forEach(t => {
            const on = isFlying || this.jumpJetTimer > 0;
            t.flameMesh.visible = on;
            if (on) {
                const yLen = (flightMode === 'BOOST' ? 1.85 : (isFlying ? 1.35 : 0.90)) + Math.random() * 0.55;
                t.flameMesh.scale.set(0.9 + Math.random() * 0.35, yLen, 0.9 + Math.random() * 0.35);
            }
        });
        if (this.jumpJetTimer > 0) this.jumpJetTimer -= dt;

        this.animateBody(dt, state.speed2D || 0, !!state.isCrouching, state);
        this.rootGroup.rotation.set(state.bodyPitch || 0, 0, state.bodyRoll || 0);

        for (let i = 0; i < this.particles.length; i++) {
            const pt = this.particles[i];
            if (pt.life <= 0) continue;
            pt.life -= dt;
            if (pt.life <= 0) {
                pt.mesh.visible = false;
            } else {
                pt.mesh.position.addScaledVector(pt.vel, dt);
                const ratio = pt.life / pt.maxLife;
                pt.mesh.material.opacity = ratio * 0.88;
                pt.mesh.scale.addScalar(dt * pt.grow);
            }
        }
    }

    getTelemetry() {
        return {
            speed: Math.hypot(this.velocity.x, this.velocity.z),
            faceplateOpen: this.faceplateOpen,
            cutaway: this.cutawayShell,
            pistons: this.pistonPairs.length,
            activeParticles: this.particles.filter(p => p.life > 0).length
        };
    }
}
