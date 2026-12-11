/**
 * Iron Man Human (Tony Stark) Character Controller
 * - Powered by Three.js 0.169 + MeshoptDecoder (36k-vertex MakeHuman GLB + 6.2MB Photogrammetry Scan)
 * - Real anatomical skin, eyes, teeth, sculpted 3D hair (h_wig), casual/formal shirts
 * - Character-space restQuat skeletal solver for natural Idle, Walk, Run, Jump, Crouch, Punch, Wave & Palm Blast
 * - 65 facial morph targets with autonomous eye blinking, eye saccades, smile, smirk, talk & combat moods
 */
import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/libs/meshopt_decoder.module.js';

export const HUMAN_OUTFITS = [
    {
        id: 'casual',
        name: 'Tony Stark Black Shirt & Denim',
        shortName: 'Black Shirt',
        path: 'assets/characters/player_casual_man.glb',
        desc: 'Primary Tony Stark Character — Black Polo Shirt & Denim (Locked)'
    }
];

export const HAIR_COLORS = {
    espresso: { name: 'Stark Espresso Brown', hex: 0x3b2314 },
    jet: { name: 'Jet Black', hex: 0x16161a },
    saltpepper: { name: 'Stark Silver Fox', hex: 0x5c5855 },
    chestnut: { name: 'Warm Chestnut', hex: 0x6b3a22 }
};

export class IronManHumanController {
    constructor(scene, camera, options = {}) {
        this.scene = scene;
        this.camera = camera;
        this.embeddedMode = !!options.embeddedMode;
        this.parentGroup = options.parentGroup || scene;

        this.loader = new GLTFLoader();
        this.loader.setMeshoptDecoder(MeshoptDecoder);

        // Physics & Movement
        this.position = new THREE.Vector3(0, 0, 0);
        this.velocity = new THREE.Vector3(0, 0, 0);
        this.rotationY = 0;
        this.bodyPitch = 0;
        this.bodyRoll = 0;
        this.gravity = 21.0;
        this.isGrounded = true;
        this.kneeCompression = 0;
        this.kneeCompVel = 0;

        // Actions & Animation State
        this.forcedAction = null; // null | 'idle' | 'walk' | 'run' | 'punch' | 'repulsor' | 'wave' | 'crouch'
        this.actionTimer = 0;
        this.punchCombo = 0;
        this.stridePhase = 0;
        this.idleTime = 0;
        this.blinkTimer = 2.8;
        this.blinkProgress = 0;
        this.isBlinking = false;
        this.saccadeTimer = 1.5;
        this.eyeTargetOffset = new THREE.Vector2(0, 0);

        // Momentum & weighted locomotion
        this.moveAccel = 14.0;      // acceleration rate (walk)
        this.runAccel = 20.0;       // acceleration rate (sprint)
        this.decel = 10.0;          // deceleration when releasing keys
        this.moveFriction = 9.0;    // ground friction when idle
        this.targetSpeed = 0;       // current desired speed
        this.currentSpeed = 0;      // actual speed with inertia
        this.speedLerp = 10.0;      // speed smoothing
        this.turnSpeed = 11.0;      // rotation smoothing
        this.footPlantL = 0;        // left foot plant phase (0-1)
        this.footPlantR = 0;        // right foot plant phase (0-1)
        this.weightShift = 0;       // lateral weight shift (-1 left, +1 right)
        this.impactRecovery = 0;    // landing impact recovery timer
        this.chargePhase = 0;       // repulsor charge phase (0-1)

        // Facial Morph Engine
        this.morphTargets = {};
        this.targetMorphs = {};
        this.currentMorphs = {};
        this.currentExpression = 'smirk';
        this.talkTime = 0;

        // Customization State
        const initIdx = typeof options.outfitIndex === 'number' ? options.outfitIndex % HUMAN_OUTFITS.length : 0;
        this.currentOutfit = HUMAN_OUTFITS[initIdx];
        this.hairColorKey = options.hairColorKey || 'espresso';
        this.showSunglasses = options.showSunglasses !== undefined ? !!options.showSunglasses : false;
        this.showArcReactor = options.showArcReactor !== undefined ? !!options.showArcReactor : false;

        // Scene Nodes
        this.rootGroup = new THREE.Group();
        this.rootGroup.name = 'TonyStark_Human_Rig';
        this.parentGroup.add(this.rootGroup);
        this.model = null;
        this.baseOffset = new THREE.Vector3(0, 0, 0);
        this.bones = {};
        this.hairMaterial = null;
        this.donorHairData = null; // Uses Tony Stark's own native mesh hair/geometry only
        this.attachedHairMesh = null;
        this.glassesGroup = null;
        this.arcGroup = null;
        this.palmBurstMesh = null;
        this.palmBurstLife = 0;

        this.contactShadow = this.embeddedMode ? null : this.createContactShadow();
        if (this.contactShadow) this.scene.add(this.contactShadow);

        this.audioCtx = null;
        this.stepCooldown = 0;
        this.isReady = false;
        this.onModelLoaded = null;
        this.onStatus = null;

        // Defer async init by a microtask so onModelLoaded/onStatus callbacks are wired first
        Promise.resolve().then(() => this.init());
    }

    async init() {
        try {
            if (MeshoptDecoder && MeshoptDecoder.ready) {
                await MeshoptDecoder.ready;
            }
            if (this.onStatus) this.onStatus('Loading Tony Stark 3D character...');
            await this.loadOutfit(this.currentOutfit);
        } catch (err) {
            if (this.onStatus) this.onStatus('Init error: ' + (err && err.message ? err.message : err));
        }
    }

    createContactShadow() {
        const c = document.createElement('canvas');
        c.width = 128;
        c.height = 128;
        const ctx = c.getContext('2d');
        const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
        g.addColorStop(0, 'rgba(0,0,0,0.72)');
        g.addColorStop(0.5, 'rgba(0,0,0,0.34)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
        const tex = new THREE.CanvasTexture(c);
        const m = new THREE.Mesh(
            new THREE.PlaneGeometry(1.35, 1.35),
            new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.85 })
        );
        m.rotation.x = -Math.PI / 2;
        m.position.y = 0.004;
        return m;
    }

    /* Donor human GLB removed: Tony Stark uses player_casual_man.glb exclusively */

    async loadOutfit(outfitObj) {
        this.isReady = false;
        this.currentOutfit = outfitObj;

        return new Promise((resolve) => {
            this.loader.load(outfitObj.path, (gltf) => {
                try {
                    // Clean old model
                    while (this.rootGroup.children.length > 0) {
                        this.rootGroup.remove(this.rootGroup.children[0]);
                    }
                this.bones = {};
                this.morphTargets = {};
                this.targetMorphs = {};
                this.currentMorphs = {};
                this.hairMaterial = null;
                this.attachedHairMesh = null;
                this.glassesGroup = null;
                this.arcGroup = null;

                const model = gltf.scene;
                model.updateMatrixWorld(true);

                // Normalize human stature to realistic 1.82m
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

                let hasNativeHair = false;

                model.traverse(node => {
                    if (node.isMesh) {
                        node.castShadow = true;
                        node.receiveShadow = true;

                        if (node.name === 'h_wig') {
                            hasNativeHair = true;
                        }

                        if (node.morphTargetDictionary && node.morphTargetInfluences) {
                            for (const rawName in node.morphTargetDictionary) {
                                const clean = rawName.replace('h_expressions.', '');
                                if (!this.morphTargets[clean]) this.morphTargets[clean] = [];
                                this.morphTargets[clean].push({
                                    mesh: node,
                                    index: node.morphTargetDictionary[rawName]
                                });
                                this.targetMorphs[clean] = 0;
                                this.currentMorphs[clean] = 0;
                            }
                        }

                        if (node.material) {
                            const mats = Array.isArray(node.material) ? node.material : [node.material];
                            mats.forEach(m => {
                                if (m.map) {
                                    m.map.colorSpace = THREE.SRGBColorSpace;
                                    m.map.anisotropy = 8;
                                    m.map.needsUpdate = true;
                                }
                                if (node.name === 'h_wig' || (m.name && m.name.toLowerCase().includes('hair'))) {
                                    this.hairMaterial = m;
                                    m.roughness = 0.65;
                                    m.metalness = 0.05;
                                } else if (node.name && node.name.includes('eye')) {
                                    m.roughness = 0.12;
                                    m.metalness = 0.05;
                                } else {
                                    m.roughness = THREE.MathUtils.clamp(m.roughness || 0.62, 0.45, 0.85);
                                }
                                m.needsUpdate = true;
                            });
                        }
                    }

                    // Collect anatomical rig bones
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

                    // Attach donor 3D hair onto Head bone for casual/street outfits lacking native h_wig
                    if (hasNativeHair && !this.donorHairData && this.bones.Head) {
                        let wig = null;
                        model.traverse(n => { if (n.name === 'h_wig' && n.isMesh) wig = n; });
                        if (wig && wig.geometry) {
                            const baked = wig.geometry.clone();
                            const headInv = this.bones.Head.matrixWorld.clone().invert();
                            baked.applyMatrix4(headInv.multiply(wig.matrixWorld));
                            baked.computeBoundingBox();
                            baked.computeVertexNormals();
                            const mat = wig.material ? wig.material.clone() : new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.65 });
                            this.donorHairData = { geometry: baked, material: mat };
                        }
                    } else if (!hasNativeHair && this.bones.Head && this.donorHairData) {
                        const clonedMat = this.donorHairData.material.clone();
                        // Keep donor long wig detached on short-haired shirts unless outfit is business
                        this.hairMaterial = clonedMat;
                        this.attachedHairMesh = new THREE.Mesh(this.donorHairData.geometry, clonedMat);
                        this.attachedHairMesh.name = 'attached_stark_hair';
                        this.attachedHairMesh.castShadow = true;
                        this.attachedHairMesh.receiveShadow = true;
                        this.attachedHairMesh.visible = false;
                        this.bones.Head.add(this.attachedHairMesh);
                    }

                    this.model = model;
                    this.rootGroup.add(this.model);

                    // Enforce realistic matte cloth/skin PBR shading & wet corneal eyes
                    this.tuneRealisticMaterials();

                    // Calibrate character-space rest quaternions & arm relaxation angles
                    this.calibrateSkeletonAxes();
                    this.attachStarkAccessories();
                    this.setHairColor(this.hairColorKey);
                    this.setExpression(this.currentExpression);

                    this.isReady = true;
                    if (this.onModelLoaded) this.onModelLoaded(this);
                    resolve(true);
                } catch (err) {
                    console.error('Setup error after loading human GLB:', err);
                    if (this.onStatus) this.onStatus('Setup error: ' + (err && err.message ? err.message : err));
                    this.isReady = true;
                    resolve(false);
                }
            }, undefined, (err) => {
                console.error('Failed loading human GLB:', err);
                if (this.onStatus) this.onStatus('Load error: ' + (err && err.message ? err.message : err));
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
            const relParentQuat = modelWorldQuat.clone().invert().multiply(parentWorldQuat);
            const invRelParent = relParentQuat.clone().invert();

            // Character-space axes mapped into bone's parent coordinate frame:
            // X: Rightward (rotates forward/back like walking leg/arm pitch or head nod)
            // Y: Upward (rotates yaw like head left/right turn or torso twist)
            // Z: Forward (rotates sideways roll like lowering arms toward hips)
            bone.userData.axisX = new THREE.Vector3(1, 0, 0).applyQuaternion(invRelParent).normalize();
            bone.userData.axisY = new THREE.Vector3(0, 1, 0).applyQuaternion(invRelParent).normalize();
            bone.userData.axisZ = new THREE.Vector3(0, 0, 1).applyQuaternion(invRelParent).normalize();
        });

        // Measure initial LeftArm & RightArm bind direction so we cleanly lower arms from T/A pose to relaxed stance
        this.computeArmRelaxDelta('LeftArm', 'LeftForeArm', +1);
        this.computeArmRelaxDelta('RightArm', 'RightForeArm', -1);
    }

    computeArmRelaxDelta(upperName, foreName, sideSign) {
        const upper = this.bones[upperName];
        const fore = this.bones[foreName];
        if (!upper || !fore) return;
        const pUpper = new THREE.Vector3();
        const pFore = new THREE.Vector3();
        upper.getWorldPosition(pUpper);
        fore.getWorldPosition(pFore);
        const armDirWorld = pFore.sub(pUpper).normalize();
        const invModelQuat = this.model.getWorldQuaternion(new THREE.Quaternion()).invert();
        const armDirModel = armDirWorld.applyQuaternion(invModelQuat).normalize();

        // Target natural resting arm vector (~7 degrees out from hips instead of stiff A-pose)
        const targetDown = new THREE.Vector3(sideSign * 0.13, -0.99, 0.04).normalize();
        const dot = THREE.MathUtils.clamp(armDirModel.dot(targetDown), -1, 1);
        const angle = Math.acos(dot);

        const rotAxisModel = new THREE.Vector3().crossVectors(armDirModel, targetDown);
        if (rotAxisModel.lengthSq() > 0.0001 && upper.parent) {
            rotAxisModel.normalize();
            const parentWorldQuat = upper.parent.getWorldQuaternion(new THREE.Quaternion());
            const relParent = invModelQuat.clone().multiply(parentWorldQuat);
            const axisInParent = rotAxisModel.applyQuaternion(relParent.invert()).normalize();
            upper.userData.relaxAngle = angle;
            upper.userData.relaxAxis = axisInParent;
        } else {
            upper.userData.relaxAngle = 0;
        }
    }

    rotateBoneCharSpace(bone, pitchX = 0, yawY = 0, rollZ = 0, applyRelaxArm = false) {
        if (!bone || !bone.userData.restQuat) return;
        const q = bone.userData.restQuat.clone();

        if (applyRelaxArm && bone.userData.relaxAngle && bone.userData.relaxAxis) {
            const qRelax = new THREE.Quaternion().setFromAxisAngle(bone.userData.relaxAxis, bone.userData.relaxAngle);
            q.premultiply(qRelax);
        }
        if (Math.abs(pitchX) > 0.0001 && bone.userData.axisX) {
            const qx = new THREE.Quaternion().setFromAxisAngle(bone.userData.axisX, pitchX);
            q.premultiply(qx);
        }
        if (Math.abs(yawY) > 0.0001 && bone.userData.axisY) {
            const qy = new THREE.Quaternion().setFromAxisAngle(bone.userData.axisY, yawY);
            q.premultiply(qy);
        }
        if (Math.abs(rollZ) > 0.0001 && bone.userData.axisZ) {
            const qz = new THREE.Quaternion().setFromAxisAngle(bone.userData.axisZ, rollZ);
            q.premultiply(qz);
        }
        bone.quaternion.copy(q);
    }

    tuneRealisticMaterials() {
        if (!this.model) return;
        this.model.traverse(child => {
            if (!child.isMesh || !child.material) return;
            const oldMats = Array.isArray(child.material) ? child.material : [child.material];
            const meshName = (child.name || '').toLowerCase();
            const newMats = oldMats.map(m => {
                const matName = (m.name || '').toLowerCase();
                if (meshName.includes('eye') || matName.includes('eye') || matName.includes('cornea')) {
                    m.roughness = 0.10;
                    m.metalness = 0.0;
                    m.envMapIntensity = 0.5;
                    m.needsUpdate = true;
                    return m;
                }
                if (meshName.includes('teeth') || matName.includes('teeth')) {
                    m.roughness = 0.34;
                    m.metalness = 0.0;
                    m.envMapIntensity = 0.25;
                    m.needsUpdate = true;
                    return m;
                }
                const isHair = meshName.includes('wig') || meshName.includes('hair') || matName.includes('hair');
                const phys = new THREE.MeshPhysicalMaterial({
                    name: m.name || '',
                    color: m.color ? m.color.clone() : new THREE.Color(0xffffff),
                    map: m.map || null,
                    normalMap: m.normalMap || null,
                    normalScale: m.normalMap ? new THREE.Vector2(0.32, 0.32) : new THREE.Vector2(1, 1),
                    aoMap: m.aoMap || null,
                    aoMapIntensity: m.aoMapIntensity !== undefined ? m.aoMapIntensity : 1.0,
                    emissive: m.emissive ? m.emissive.clone() : new THREE.Color(0x000000),
                    emissiveMap: m.emissiveMap || null,
                    roughness: isHair ? 0.90 : 0.94,
                    metalness: 0.0,
                    specularIntensity: isHair ? 0.05 : 0.09,
                    ior: 1.32,
                    envMapIntensity: 0.06,
                    side: m.side,
                    transparent: !!m.transparent,
                    opacity: m.opacity !== undefined ? m.opacity : 1.0
                });
                if (isHair) this.hairMaterial = phys;
                return phys;
            });
            child.material = Array.isArray(child.material) ? newMats : newMats[0];
        });
    }

    attachStarkAccessories() {
        if (!this.model) return;
        this.model.updateMatrixWorld(true);

        // 1. Sleek Shirt Arc Reactor (raycasted flush against sternum surface so never buried or floating)
        const attachBone = this.bones.Spine2 || this.model;
        const arcGrp = new THREE.Group();
        const sScale = attachBone.getWorldScale(new THREE.Vector3()).y || 1;
        const inv = 1 / sScale;
        const ring = new THREE.Mesh(
            new THREE.TorusGeometry(0.028 * inv, 0.0045 * inv, 12, 28),
            new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.88, roughness: 0.24 })
        );
        const core = new THREE.Mesh(
            new THREE.CircleGeometry(0.023 * inv, 24),
            new THREE.MeshBasicMaterial({ color: 0xbae6fd })
        );
        core.position.z = 0.0015 * inv;
        arcGrp.add(ring, core);

        // Raycast from front of chest onto mesh surface at sternum height (y = 1.38)
        const raycaster = new THREE.Raycaster(
            new THREE.Vector3(0, 1.38, 1.5),
            new THREE.Vector3(0, 0, -1)
        );
        const hits = raycaster.intersectObject(this.model, true);
        if (hits.length > 0 && this.bones.Spine2) {
            const worldChestPos = hits[0].point.clone().add(new THREE.Vector3(0, 0, 0.004));
            const localChest = this.bones.Spine2.worldToLocal(worldChestPos);
            const spineQuat = this.bones.Spine2.getWorldQuaternion(new THREE.Quaternion());
            const modelQuat = this.model.getWorldQuaternion(new THREE.Quaternion());
            arcGrp.position.copy(localChest);
            arcGrp.quaternion.copy(spineQuat.invert().multiply(modelQuat));
        } else if (this.bones.Spine2) {
            arcGrp.position.set(0, 0.06 * inv, 0.14 * inv);
        } else {
            arcGrp.position.set(0, 1.38, 0.15);
        }
        arcGrp.visible = this.showArcReactor;
        attachBone.add(arcGrp);
        this.arcGroup = arcGrp;

        // 2. Tony Stark Rounded Aviator Glasses (orthonormal world->Head basis conversion so level across both eyes)
        if (this.bones.Head && this.bones.LeftEye && this.bones.RightEye) {
            const lPos = new THREE.Vector3();
            const rPos = new THREE.Vector3();
            this.bones.LeftEye.getWorldPosition(lPos);
            this.bones.RightEye.getWorldPosition(rPos);
            const midWorld = lPos.clone().add(rPos).multiplyScalar(0.5);
            const eyeDist = lPos.distanceTo(rPos) || 0.064;

            const modelQuat = this.model.getWorldQuaternion(new THREE.Quaternion());
            const modelUp = new THREE.Vector3(0, 1, 0).applyQuaternion(modelQuat).normalize();
            const modelFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(modelQuat).normalize();

            const xAxis = lPos.clone().sub(rPos).normalize();
            const zAxis = new THREE.Vector3().crossVectors(xAxis, modelUp).normalize();
            if (zAxis.dot(modelFwd) < 0) zAxis.negate();
            const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();

            const basisQuat = new THREE.Quaternion().setFromRotationMatrix(
                new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis)
            );
            const headWorldQuat = this.bones.Head.getWorldQuaternion(new THREE.Quaternion());
            const headScale = this.bones.Head.getWorldScale(new THREE.Vector3()).y || 1;
            const gInv = 1 / headScale;

            const glasses = new THREE.Group();
            const frameMat = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.9, roughness: 0.22 });
            const lensMat = new THREE.MeshPhysicalMaterial({
                color: 0x0284c7,
                metalness: 0.08,
                roughness: 0.06,
                transparent: true,
                opacity: 0.36
            });

            const lensGeo = new THREE.CircleGeometry(0.0165 * gInv, 24);
            const rimGeo = new THREE.TorusGeometry(0.017 * gInv, 0.0013 * gInv, 8, 24);
            const halfSpan = (eyeDist * 0.53) * gInv;

            [-1, 1].forEach(side => {
                const rim = new THREE.Mesh(rimGeo, frameMat);
                rim.position.set(side * halfSpan, -0.001 * gInv, 0.001 * gInv);
                const lens = new THREE.Mesh(lensGeo, lensMat);
                lens.position.set(side * halfSpan, -0.001 * gInv, 0);
                glasses.add(rim, lens);

                // Slender temple arm toward ear
                const arm = new THREE.Mesh(
                    new THREE.BoxGeometry(0.0015 * gInv, 0.0016 * gInv, 0.098 * gInv),
                    frameMat
                );
                arm.position.set(side * (halfSpan + 0.017 * gInv), 0.003 * gInv, -0.049 * gInv);
                glasses.add(arm);
            });

            // Thin metallic nose bridge seated forward cleanly over nasal ridge
            const bridge = new THREE.Mesh(
                new THREE.BoxGeometry(0.018 * gInv, 0.0018 * gInv, 0.0018 * gInv),
                frameMat
            );
            bridge.position.set(0, 0.004 * gInv, 0.002 * gInv);
            glasses.add(bridge);

            // Position on nose bridge slightly forward from cornea without clipping nose
            const noseWorldPos = midWorld.clone()
                .addScaledVector(zAxis, 0.031)
                .addScaledVector(yAxis, -0.002);
            glasses.position.copy(this.bones.Head.worldToLocal(noseWorldPos));
            glasses.quaternion.copy(headWorldQuat.clone().invert().multiply(basisQuat));
            glasses.visible = this.showSunglasses;
            this.bones.Head.add(glasses);
            this.glassesGroup = glasses;
        }

        // 3. Palm Repulsor Burst Sphere (bare-hand Stark tech pulse)
        if (!this.palmBurstMesh) {
            this.palmBurstMesh = new THREE.Mesh(
                new THREE.SphereGeometry(0.14, 14, 14),
                new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.9 })
            );
            this.palmBurstMesh.visible = false;
            this.scene.add(this.palmBurstMesh);
        }
    }

    setHairColor(key) {
        this.hairColorKey = key;
        const entry = HAIR_COLORS[key] || HAIR_COLORS.espresso;
        if (this.hairMaterial) {
            this.hairMaterial.color.setHex(entry.hex);
            this.hairMaterial.needsUpdate = true;
        }
    }

    toggleSunglasses() {
        this.showSunglasses = !this.showSunglasses;
        if (this.glassesGroup) this.glassesGroup.visible = this.showSunglasses;
        return this.showSunglasses;
    }

    toggleArcReactor() {
        this.showArcReactor = !this.showArcReactor;
        if (this.arcGroup) this.arcGroup.visible = this.showArcReactor;
        return this.showArcReactor;
    }

    // --- 65 Facial Morph Target Expressions ---
    setExpression(expr) {
        this.currentExpression = expr;
        for (const k in this.targetMorphs) this.targetMorphs[k] = 0;

        switch (expr) {
            case 'smirk':
                this.setMorph('RsmileClose_h', 0.72);
                this.setMorph('LsmileClose_h', 0.36);
                this.setMorph('RbrowUp_h', 0.32);
                this.setMorph('Rsquint_h', 0.22);
                break;
            case 'smile':
                this.setMorph('RsmileOpen_h', 0.82);
                this.setMorph('LsmileOpen_h', 0.82);
                this.setMorph('Rsquint_h', 0.30);
                this.setMorph('Lsquint_h', 0.30);
                this.setMorph('RbrowUp_h', 0.22);
                this.setMorph('LbrowUp_h', 0.22);
                break;
            case 'fierce':
                this.setMorph('RbrowDown_h', 0.88);
                this.setMorph('LbrowDown_h', 0.88);
                this.setMorph('RRbrowDown_h', 0.65);
                this.setMorph('LLbrowDown_h', 0.65);
                this.setMorph('Rsquint_h', 0.55);
                this.setMorph('Lsquint_h', 0.55);
                this.setMorph('JawCompress_h', 0.55);
                break;
            case 'shout':
                this.setMorph('Shout_h', 0.85);
                this.setMorph('MouthOpen_h', 0.80);
                this.setMorph('RbrowUp_h', 0.78);
                this.setMorph('LbrowUp_h', 0.78);
                this.setMorph('ReyeOpen_h', 0.45);
                this.setMorph('LeyeOpen_h', 0.45);
                break;
            case 'exhausted':
                this.setMorph('MouthOpen_h', 0.52);
                this.setMorph('Rsad_h', 0.45);
                this.setMorph('Lsad_h', 0.45);
                this.setMorph('Rsquint_h', 0.32);
                this.setMorph('Lsquint_h', 0.32);
                break;
            case 'pain':
                this.setMorph('Rdisgust_h', 0.82);
                this.setMorph('Ldisgust_h', 0.82);
                this.setMorph('Rsquint_h', 0.88);
                this.setMorph('Lsquint_h', 0.88);
                this.setMorph('JawCompress_h', 0.70);
                break;
            case 'talk':
                this.setMorph('RsmileClose_h', 0.25);
                this.setMorph('LsmileClose_h', 0.25);
                this.setMorph('RbrowUp_h', 0.25);
                this.setMorph('LbrowUp_h', 0.25);
                break;
            case 'neutral':
            default:
                this.setMorph('RsmileClose_h', 0.08);
                this.setMorph('LsmileClose_h', 0.08);
                break;
        }
    }

    setMorph(name, val) {
        if (name in this.targetMorphs) {
            this.targetMorphs[name] = val;
        }
    }

    updateFacial(dt) {
        // Periodic autonomous blinking
        this.blinkTimer -= dt;
        if (this.blinkTimer <= 0) {
            this.isBlinking = true;
            this.blinkProgress = 0;
            this.blinkTimer = 2.6 + Math.random() * 2.4;
        }
        let blinkVal = 0;
        if (this.isBlinking) {
            this.blinkProgress += dt / 0.16;
            if (this.blinkProgress >= 1.0) {
                this.isBlinking = false;
            } else {
                blinkVal = Math.sin(this.blinkProgress * Math.PI);
            }
        }

        // Animated speech mouth shapes when expression === 'talk'
        if (this.currentExpression === 'talk') {
            this.talkTime += dt * 7.5;
            this.setMorph('MouthOpen_h', 0.2 + Math.max(0, Math.sin(this.talkTime)) * 0.42);
            this.setMorph('AE_AA_h', Math.max(0, Math.sin(this.talkTime * 0.7)) * 0.45);
            this.setMorph('UH_OO_h', Math.max(0, Math.cos(this.talkTime * 1.1)) * 0.4);
            this.setMorph('MPB_Up_h', Math.max(0, -Math.sin(this.talkTime * 1.3)) * 0.3);
        }

        const lerpRate = Math.min(1.0, 12.0 * dt);
        for (const name in this.targetMorphs) {
            const target = this.targetMorphs[name];
            const cur = THREE.MathUtils.lerp(this.currentMorphs[name] || 0, target, lerpRate);
            this.currentMorphs[name] = cur;

            const targets = this.morphTargets[name];
            if (!targets) continue;
            const applied = (name === 'ReyeClose_h' || name === 'LeyeClose_h') ? Math.max(cur, blinkVal) : cur;
            for (let i = 0; i < targets.length; i++) {
                targets[i].mesh.morphTargetInfluences[targets[i].index] = applied;
            }
        }

        // Subtle realistic eye saccades
        this.saccadeTimer -= dt;
        if (this.saccadeTimer <= 0) {
            this.saccadeTimer = 1.4 + Math.random() * 2.0;
            this.eyeTargetOffset.set((Math.random() - 0.5) * 0.08, (Math.random() - 0.5) * 0.04);
        }
        if (this.bones.LeftEye && this.bones.RightEye) {
            this.rotateBoneCharSpace(this.bones.LeftEye, this.eyeTargetOffset.y, this.eyeTargetOffset.x, 0);
            this.rotateBoneCharSpace(this.bones.RightEye, this.eyeTargetOffset.y, this.eyeTargetOffset.x, 0);
        }
    }

    // --- Interactive Actions ---
    triggerAction(actionName) {
        this.initAudio();
        if (actionName === 'jump') {
            if (this.isGrounded) {
                this.velocity.y = 7.8;
                this.isGrounded = false;
                this.forcedAction = null;
                this.playTone(180, 320, 0.14, 'triangle', 0.15);
            }
            return;
        }
        if (actionName === 'punch') {
            this.forcedAction = 'punch';
            this.actionTimer = 0.5;
            this.punchCombo = (this.punchCombo + 1) % 2;
            this.setExpression('fierce');
            this.playTone(240, 75, 0.14, 'sine', 0.24);
            return;
        }
        if (actionName === 'repulsor') {
            this.forcedAction = 'repulsor';
            this.actionTimer = 1.0;
            this.chargePhase = 0;
            this.setExpression('fierce');
            this.playTone(1100, 160, 0.2, 'sine', 0.22);
            if (this.palmBurstMesh) {
                const wp = new THREE.Vector3();
                if (this.bones.RightHand) {
                    this.bones.RightHand.getWorldPosition(wp);
                } else {
                    const fwdX = Math.sin(this.rotationY);
                    const fwdZ = Math.cos(this.rotationY);
                    wp.set(this.position.x - fwdZ * 0.26 + fwdX * 0.36, this.position.y + 1.32, this.position.z + fwdX * 0.26 + fwdZ * 0.36);
                }
                this.palmBurstMesh.position.copy(wp);
                this.palmBurstMesh.scale.setScalar(1.0);
                this.palmBurstMesh.visible = true;
                this.palmBurstLife = 0.25;
            }
            return;
        }
        if (actionName === 'wave') {
            this.forcedAction = 'wave';
            this.actionTimer = 1.8;
            this.setExpression('smile');
            return;
        }
        // Continuous toggle poses: idle / walk / run / crouch
        this.forcedAction = (actionName === 'idle') ? null : actionName;
    }

    initAudio() {
        if (this.audioCtx) return;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
            try { this.audioCtx = new AC(); } catch (e) {}
        }
    }

    playTone(f1, f2, dur, type = 'triangle', vol = 0.14) {
        if (!this.audioCtx) return;
        try {
            const now = this.audioCtx.currentTime;
            const osc = this.audioCtx.createOscillator();
            const g = this.audioCtx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(f1, now);
            osc.frequency.exponentialRampToValueAtTime(f2, now + dur);
            g.gain.setValueAtTime(vol, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + dur);
            osc.connect(g);
            g.connect(this.audioCtx.destination);
            osc.start();
            osc.stop(now + dur + 0.02);
        } catch (e) {}
    }

    update(dt, keys) {
        if (!this.isReady || !this.model) return;
        dt = Math.min(dt, 0.05);

        this.updateFacial(dt);

        if (this.palmBurstLife > 0) {
            this.palmBurstLife -= dt;
            if (this.palmBurstMesh) {
                if (this.palmBurstLife <= 0) {
                    this.palmBurstMesh.visible = false;
                } else {
                    const s = 1 + (0.25 - this.palmBurstLife) * 8;
                    this.palmBurstMesh.scale.setScalar(s);
                    this.palmBurstMesh.material.opacity = this.palmBurstLife * 3.5;
                }
            }
        }

        // Input handling
        const fwd = ((keys['w'] || keys['arrowup']) ? 1 : 0) - ((keys['s'] || keys['arrowdown']) ? 1 : 0);
        const str = ((keys['d'] || keys['arrowright']) ? 1 : 0) - ((keys['a'] || keys['arrowleft']) ? 1 : 0);
        const wantsSprint = !!(keys['shift'] || keys['r']);
        const wantsJump = !!(keys[' '] || keys['j']);
        const wantsCrouch = !!(keys['c'] || keys['x']) || this.forcedAction === 'crouch';

        if (keys['q'] || keys['v']) {
            keys['q'] = false;
            keys['v'] = false;
            this.triggerAction('punch');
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

        // Weighted locomotion with momentum & inertia
        if (!hasMove) {
            if (this.forcedAction === 'walk') this.targetSpeed = 3.8;
            else if (this.forcedAction === 'run') this.targetSpeed = 8.8;
            else this.targetSpeed = 0;
        } else {
            if (this.forcedAction === 'walk' || this.forcedAction === 'run') this.forcedAction = null;
            moveDir.normalize();
            const targetSpd = wantsCrouch ? 2.4 : (wantsSprint ? 9.5 : 4.6);
            this.targetSpeed = targetSpd;
        }

        // Apply acceleration/deceleration (inertia)
        const accel = wantsSprint ? this.runAccel : this.moveAccel;
        const decel = hasMove ? 0 : this.decel;
        const moveRate = hasMove ? accel : decel;
        if (Math.abs(this.targetSpeed - this.currentSpeed) < 0.01) {
            this.currentSpeed = this.targetSpeed;
        } else {
            const dir = this.targetSpeed > this.currentSpeed ? 1 : -1;
            this.currentSpeed += dir * moveRate * dt;
            if ((dir > 0 && this.currentSpeed > this.targetSpeed) || (dir < 0 && this.currentSpeed < this.targetSpeed)) {
                this.currentSpeed = this.targetSpeed;
            }
        }

        // Turn toward move direction with smoothing
        if (hasMove || this.currentSpeed > 0.1) {
            const targetYaw = Math.atan2(moveDir.x, moveDir.z);
            let diff = targetYaw - this.rotationY;
            diff = (diff + Math.PI) % (Math.PI * 2) - Math.PI;
            if (diff < -Math.PI) diff += Math.PI * 2;
            this.rotationY += diff * Math.min(1, dt * this.turnSpeed);
        }

        // Apply velocity with current speed (inertia)
        const speed = Math.max(0, this.currentSpeed);
        this.velocity.x = moveDir.x * speed;
        this.velocity.z = moveDir.z * speed;

        // Lateral weight shift during turns
        if (hasMove) {
            const turnAmount = Math.abs(diff || 0);
            this.weightShift = THREE.MathUtils.lerp(this.weightShift, Math.sin(diff) * 0.6, dt * 6);
        } else {
            this.weightShift = THREE.MathUtils.lerp(this.weightShift, 0, dt * 6);
        }

        // Foot planting phases based on stride
        if (this.isGrounded && speed > 0.35) {
            const footRate = wantsSprint ? 14.0 : 8.0;
            this.footPlantL = (Math.sin(this.stridePhase * 0.5) + 1) * 0.5;
            this.footPlantR = (Math.cos(this.stridePhase * 0.5) + 1) * 0.5;
        } else {
            this.footPlantL = THREE.MathUtils.lerp(this.footPlantL, 0, dt * 5);
            this.footPlantR = THREE.MathUtils.lerp(this.footPlantR, 0, dt * 5);
        }

        if (wantsJump && this.isGrounded && !wantsCrouch) {
            this.velocity.y = 7.8;
            this.isGrounded = false;
            this.initAudio();
            this.playTone(170, 310, 0.14, 'triangle', 0.15);
        }
        if (!this.isGrounded) {
            this.velocity.y -= this.gravity * dt;
        }

        this.position.x = THREE.MathUtils.clamp(this.position.x + this.velocity.x * dt, -26, 26);
        this.position.z = THREE.MathUtils.clamp(this.position.z + this.velocity.z * dt, -26, 26);
        this.position.y += this.velocity.y * dt;

        if (this.position.y <= 0) {
            if (!this.isGrounded && Math.abs(this.velocity.y) > 3.5) {
                const impact = Math.abs(this.velocity.y);
                this.kneeCompression = Math.min(0.24, impact * 0.025);
                this.kneeCompVel = -impact * 0.16;
                this.impactRecovery = 0.4;
                this.playTone(95, 30, 0.16, 'sine', 0.22);
            }
            this.position.y = 0;
            this.velocity.y = 0;
            this.isGrounded = true;
        }

        // Knee spring recovery
        if (this.kneeCompression > 0.001 || Math.abs(this.kneeCompVel) > 0.001) {
            const f = -36.0 * this.kneeCompression - 8.5 * this.kneeCompVel;
            this.kneeCompVel += f * dt;
            this.kneeCompression = Math.max(0, this.kneeCompression + this.kneeCompVel * dt);
        }

        // Impact recovery decay
        if (this.impactRecovery > 0) {
            this.impactRecovery -= dt;
        }

        if (this.actionTimer > 0) {
            this.actionTimer -= dt;
            if (this.actionTimer <= 0 && ['punch', 'repulsor', 'wave'].includes(this.forcedAction)) {
                this.forcedAction = null;
                this.chargePhase = 0;
                this.setExpression('smirk');
            }
        }

        // Charge phase for repulsor (ramps up during action)
        if (this.forcedAction === 'repulsor') {
            this.chargePhase = Math.min(1, this.chargePhase + dt / 0.5);
        } else {
            this.chargePhase = Math.max(0, this.chargePhase - dt / 0.3);
        }

        const speed2D = Math.max(0, Math.hypot(this.velocity.x, this.velocity.z));
        this.animateBody(dt, speed2D, wantsCrouch);

        // Position root & shadow
        this.rootGroup.position.set(this.position.x, this.position.y - this.kneeCompression, this.position.z);
        this.rootGroup.rotation.y = this.rotationY;

        if (this.contactShadow) {
            this.contactShadow.position.set(this.position.x, 0.004, this.position.z);
            const sc = THREE.MathUtils.lerp(1.0, 0.55, Math.min(1, this.position.y / 3.0));
            this.contactShadow.scale.set(sc, sc, 1);
            this.contactShadow.material.opacity = THREE.MathUtils.lerp(0.85, 0.2, Math.min(1, this.position.y / 3.0));
        }
    }

    animateBody(dt, speed2D, isCrouching) {
        this.idleTime += dt;
        const isRunning = speed2D > 5.8;
        const isMoving = speed2D > 0.35;
        const speedRatio = Math.min(1, speed2D / 9.5);

        let pelvisDip = 0;
        let torsoPitch = 0;
        let torsoYaw = 0;
        let headPitch = 0;
        let headYaw = 0;

        let lLegX = 0, rLegX = 0, lKneeX = 0, rKneeX = 0;
        let lArmX = 0, rArmX = 0, lElbowX = -0.18, rElbowX = -0.18;
        let lArmRoll = 0, rArmRoll = 0;

        // Impact recovery: crouch slightly on landing, then recover
        const impactW = Math.max(0, Math.min(1, this.impactRecovery / 0.4));
        if (impactW > 0) {
            pelvisDip += 0.14 * impactW;
            torsoPitch += 0.12 * impactW;
            lKneeX += 0.25 * impactW;
            rKneeX += 0.25 * impactW;
        }

        if (!this.isGrounded) {
            // Mid-air athletic jump pose
            lLegX = -0.35; rLegX = 0.28;
            lKneeX = 0.65; rKneeX = 0.45;
            lArmX = -0.45; rArmX = 0.25;
            lElbowX = -0.5; rElbowX = -0.4;
        } else if (isCrouching) {
            pelvisDip = 0.24;
            torsoPitch = 0.32;
            lLegX = -0.72; rLegX = -0.62;
            lKneeX = 1.15; rKneeX = 1.05;
            lArmX = 0.25; rArmX = -0.35;
            lElbowX = -0.65; rElbowX = -0.55;
        } else if (isMoving) {
            const cadence = isRunning ? 12.2 : 7.2;
            this.stridePhase += dt * cadence;
            const amp = isRunning ? 0.68 : 0.42;
            const swing = Math.sin(this.stridePhase) * amp;

            // Weighted pelvis bob based on speed
            pelvisDip = -Math.abs(Math.sin(this.stridePhase)) * (isRunning ? 0.055 : 0.028) * speedRatio;
            torsoPitch = isRunning ? 0.22 : 0.07;
            torsoPitch += this.weightShift * 0.08;
            torsoYaw = Math.cos(this.stridePhase) * 0.08 * speedRatio;

            lLegX = swing;
            rLegX = -swing;
            lKneeX = Math.max(0.05, -swing * 1.15 + 0.16);
            rKneeX = Math.max(0.05, swing * 1.15 + 0.16);

            // Arm swing scales with speed, with elbow bend in run
            lArmX = -swing * 0.72 * speedRatio;
            rArmX = swing * 0.72 * speedRatio;
            lElbowX = isRunning ? -1.05 : -0.42;
            rElbowX = isRunning ? -1.05 : -0.42;
            lArmRoll = this.weightShift * 0.15;
            rArmRoll = -this.weightShift * 0.15;

            this.stepCooldown -= dt;
            if (this.stepCooldown <= 0 && !demoIsActive(this) && !this.embeddedMode) {
                this.stepCooldown = isRunning ? 0.28 : 0.46;
                this.playTone(135, 42, 0.07, 'triangle', isRunning ? 0.1 : 0.06);
            }
        } else {
            // Natural standing Idle with organic breathing, micro weight shifts & head glances
            const breathFreq = this.currentExpression === 'exhausted' ? 4.2 : 2.1;
            const breath = Math.sin(this.idleTime * breathFreq) * (this.currentExpression === 'exhausted' ? 0.035 : 0.014);
            torsoPitch = breath + this.weightShift * 0.05;
            headYaw = Math.sin(this.idleTime * 0.65) * 0.12 + this.weightShift * 0.08;
            headPitch = Math.sin(this.idleTime * 0.45) * 0.04;
            lLegX = 0.02 + this.weightShift * 0.03;
            rLegX = -0.02 - this.weightShift * 0.03;
            lElbowX = -0.22;
            rElbowX = -0.22;
        }

        // Expressive emotion head tilts
        if (this.currentExpression === 'smirk' || this.currentExpression === 'smile') headPitch -= 0.05;
        else if (this.currentExpression === 'fierce') headPitch += 0.08;
        else if (this.currentExpression === 'exhausted') headPitch += 0.12;

        // Upper-body combat / Stark action overrides
        if (this.forcedAction === 'punch') {
            // Punch: wind-up (0-0.25s), snap (0.25-0.35s), recovery (0.35-0.5s)
            const t = this.actionTimer / 0.5;
            let p = 0;
            if (t < 0.25) {
                p = t / 0.25; // wind-up
            } else if (t < 0.35) {
                p = 1.0; // impact hold
            } else {
                p = 1.0 - (t - 0.35) / 0.15; // recovery
            }
            p = Math.max(0, p);
            if (this.punchCombo === 0) {
                torsoYaw = -0.45 * p;
                rArmX = -1.55 * p;
                rElbowX = -0.12 * (1 - p);
                lArmX = -0.55 * p;
                lElbowX = -1.15 * p;
                torsoPitch = 0.1 * p;
            } else {
                torsoYaw = 0.45 * p;
                lArmX = -1.55 * p;
                lElbowX = -0.12 * (1 - p);
                rArmX = -0.55 * p;
                rElbowX = -1.15 * p;
                torsoPitch = 0.1 * p;
            }
            headPitch = -0.08 * p;
        } else if (this.forcedAction === 'repulsor') {
            // Repulsor: charge (0-0.4s), hold/fire (0.4-0.7s), retract (0.7-1.0s)
            const t = this.actionTimer / 1.0;
            const charge = this.chargePhase;
            let aim = 0;
            if (t < 0.4) aim = t / 0.4; // charge up
            else if (t < 0.7) aim = 1.0; // hold
            else aim = 1.0 - (t - 0.7) / 0.3; // retract

            const armAim = aim * charge;
            torsoYaw = -0.3 * armAim;
            torsoPitch = -0.08 * armAim;
            rArmX = -1.55 * armAim;
            rElbowX = -0.05 * armAim;
            lArmX = 0.18 * armAim;
            lElbowX = -0.42 * armAim;
            headYaw = -0.06 * armAim;
        } else if (this.forcedAction === 'wave') {
            const waveOsc = Math.sin(this.idleTime * 11.0) * 0.25;
            rArmX = -0.35;
            rArmRoll = -1.75 + waveOsc;
            rElbowX = -0.85;
            headYaw = 0.08;
        }

        this.model.position.set(this.baseOffset.x, this.baseOffset.y - pelvisDip, this.baseOffset.z);

        // Fallback whole-body organic kinematics for rigid photogrammetry scans (0 bones)
        if (!this.bones.RightArm) {
            this.model.rotation.set(0, 0, 0);
            this.model.scale.setScalar(1.0);
            if (isCrouching) {
                this.model.scale.set(1.04, 0.78, 1.04);
            } else if (isMoving) {
                const cad = isRunning ? 12.2 : 7.2;
                this.model.position.y += Math.abs(Math.sin(this.stridePhase || this.idleTime * cad)) * (isRunning ? 0.055 : 0.025) * speedRatio;
                this.model.rotation.x = isRunning ? 0.14 : 0.05;
                this.model.rotation.z = Math.cos(this.stridePhase || this.idleTime * cad) * 0.045 * speedRatio;
            } else if (this.forcedAction === 'punch' || this.forcedAction === 'repulsor') {
                const p = Math.sin((this.actionTimer / (this.forcedAction === 'punch' ? 0.5 : 1.0)) * Math.PI);
                this.model.position.z += 0.14 * p;
                this.model.rotation.x = 0.1 * p;
                this.model.rotation.y = -0.25 * p;
            } else if (this.forcedAction === 'wave') {
                this.model.rotation.z = Math.sin(this.idleTime * 8.0) * 0.05;
            } else {
                const breathScale = 1 + Math.sin(this.idleTime * 2.1) * 0.008;
                this.model.scale.set(breathScale, 1.0, breathScale);
                this.model.rotation.y = Math.sin(this.idleTime * 0.6) * 0.08;
            }
            return;
        }

        // Apply exact character-space bone rotations
        this.rotateBoneCharSpace(this.bones.Spine1, torsoPitch * 0.6, torsoYaw * 0.6, this.weightShift * 0.1);
        this.rotateBoneCharSpace(this.bones.Spine2, torsoPitch * 0.4, torsoYaw * 0.4, this.weightShift * 0.08);
        this.rotateBoneCharSpace(this.bones.Head, headPitch, headYaw, 0);

        this.rotateBoneCharSpace(this.bones.LeftUpLeg, lLegX, 0, 0);
        this.rotateBoneCharSpace(this.bones.RightUpLeg, rLegX, 0, 0);
        this.rotateBoneCharSpace(this.bones.LeftLeg, lKneeX, 0, 0);
        this.rotateBoneCharSpace(this.bones.RightLeg, rKneeX, 0, 0);

        this.rotateBoneCharSpace(this.bones.LeftArm, lArmX, 0, lArmRoll, true);
        this.rotateBoneCharSpace(this.bones.RightArm, rArmX, 0, rArmRoll, true);
        this.rotateBoneCharSpace(this.bones.LeftForeArm, lElbowX, 0, 0);
        this.rotateBoneCharSpace(this.bones.RightForeArm, rElbowX, 0, 0);
    }

    syncEmbedded(dt, state = {}) {
        if (!this.isReady || !this.model) return;
        dt = Math.min(dt, 0.05);
        this.updateFacial(dt);

        if (this.palmBurstLife > 0 && this.palmBurstMesh) {
            this.palmBurstLife -= dt;
            if (this.palmBurstLife <= 0) {
                this.palmBurstMesh.visible = false;
            } else {
                const s = 1 + (0.25 - this.palmBurstLife) * 8;
                this.palmBurstMesh.scale.setScalar(s);
                this.palmBurstMesh.material.opacity = this.palmBurstLife * 3.5;
            }
        }

        this.isGrounded = state.isGrounded !== false;
        if (this.actionTimer > 0) {
            this.actionTimer -= dt;
            if (this.actionTimer <= 0 && ['punch', 'repulsor', 'wave'].includes(this.forcedAction)) {
                this.forcedAction = null;
                this.chargePhase = 0;
                this.setExpression('smirk');
            }
        }

        // Charge phase for repulsor (ramps up during action)
        if (this.forcedAction === 'repulsor') {
            this.chargePhase = Math.min(1, this.chargePhase + dt / 0.5);
        } else {
            this.chargePhase = Math.max(0, this.chargePhase - dt / 0.3);
        }

        this.animateBody(dt, state.speed2D || 0, !!state.isCrouching);
        this.rootGroup.rotation.set(state.bodyPitch || 0, 0, state.bodyRoll || 0);
    }

    getTelemetry() {
        return {
            speed: Math.hypot(this.velocity.x, this.velocity.z),
            morphCount: Object.keys(this.morphTargets).length,
            hasBones: !!this.bones.RightArm,
            hasHair: !!this.hairMaterial,
            expression: this.currentExpression,
            isBlinking: this.isBlinking
        };
    }
}

function demoIsActive(ctrl) {
    return ctrl.forcedAction === 'walk' || ctrl.forcedAction === 'run';
}
