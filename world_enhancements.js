/**
 * GTA Open World - Visual, Shader, PBR, Audio SFX & Gamepad Enhancements
 * Inspired by Three.js Docs, Shadertoy / Book of Shaders, PolyHaven PBR, sfxr.me, and MDN Web Game APIs.
 */
(function (global) {
    'use strict';

    // 1. PMREM Environment Reflection Generator (Day & Night HDR-like IBL)
    class EnvReflectionSystem {
        constructor(renderer, scene) {
            this.renderer = renderer;
            this.scene = scene;
            this.pmrem = new THREE.PMREMGenerator(renderer);
            this.pmrem.compileEquirectangularShader();
            this.dayEnv = null;
            this.nightEnv = null;
            this.buildEnvironments();
        }

        buildEnvironments() {
            // Balanced Manhattan Horizon Studio IBL (zenith sky + warm sun + city skyline contrast + dark asphalt bounce)
            const dayScene = new THREE.Scene();
            dayScene.background = new THREE.Color(0x3b82f6);

            const sunSphere = new THREE.Mesh(
                new THREE.SphereGeometry(5.5, 16, 16),
                new THREE.MeshBasicMaterial({ color: 0xfff3d6 })
            );
            sunSphere.position.set(22, 34, 18);
            dayScene.add(sunSphere);

            const skyZenith = new THREE.Mesh(
                new THREE.PlaneGeometry(140, 140),
                new THREE.MeshBasicMaterial({ color: 0x1e40af, side: THREE.DoubleSide })
            );
            skyZenith.rotation.x = Math.PI / 2;
            skyZenith.position.y = 32;
            dayScene.add(skyZenith);

            const groundAsphalt = new THREE.Mesh(
                new THREE.PlaneGeometry(140, 140),
                new THREE.MeshBasicMaterial({ color: 0x111827, side: THREE.DoubleSide })
            );
            groundAsphalt.rotation.x = Math.PI / 2;
            groundAsphalt.position.y = -12;
            dayScene.add(groundAsphalt);

            // Ringed Manhattan horizon skyline silhouette panels for crisp specular contrast on titanium, gold & car paint
            const towerDarkMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
            const towerLitMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1 });
            for (let i = 0; i < 16; i++) {
                const a = (i / 16) * Math.PI * 2;
                const r = 34;
                const h = 14 + (i % 4) * 5;
                const b = new THREE.Mesh(new THREE.BoxGeometry(5.2, h, 3.0), i % 3 === 0 ? towerLitMat : towerDarkMat);
                b.position.set(Math.cos(a) * r, -6 + h * 0.5, Math.sin(a) * r);
                b.rotation.y = -a + Math.PI / 2;
                dayScene.add(b);
            }

            this.dayEnv = this.pmrem.fromScene(dayScene, 0.035).texture;
            this.scene.environment = this.dayEnv;
        }

        _buildNightEnv() {
            if (this.nightEnv) return this.nightEnv;
            // Night moonlight + cyan/amber city neon reflections (lazy on first night mode toggle)
            const nightScene = new THREE.Scene();
            nightScene.background = new THREE.Color(0x070d1a);
            const moonSphere = new THREE.Mesh(
                new THREE.SphereGeometry(3, 16, 16),
                new THREE.MeshBasicMaterial({ color: 0xcbd5e1 })
            );
            moonSphere.position.set(-20, 28, -15);
            nightScene.add(moonSphere);

            const neonCyan = new THREE.Mesh(
                new THREE.BoxGeometry(30, 4, 2),
                new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
            );
            neonCyan.position.set(0, 2, 25);
            nightScene.add(neonCyan);

            const neonAmber = new THREE.Mesh(
                new THREE.BoxGeometry(30, 4, 2),
                new THREE.MeshBasicMaterial({ color: 0xf59e0b })
            );
            neonAmber.position.set(25, 2, 0);
            nightScene.add(neonAmber);

            this.nightEnv = this.pmrem.fromScene(nightScene, 0.04).texture;
            return this.nightEnv;
        }

        setNightMode(isNight) {
            this.scene.environment = isNight ? this._buildNightEnv() : this.dayEnv;
        }
    }

    // 2. Custom GLSL Ocean & Sky Dome Shaders (Shadertoy / Book of Shaders)
    class OceanAndSkyShaders {
        constructor(scene) {
            this.scene = scene;
            this.isNight = false;
            this.time = 0;
            this.skyUniforms = null;
            this.oceanUniforms = null;
            this.buildSkyDome();
            this.buildAnimatedOcean();
        }

        buildSkyDome() {
            this.skyUniforms = {
                uTime: { value: 0 },
                uNightMix: { value: 0.0 },
                uSunDir: { value: new THREE.Vector3(0.45, 0.65, 0.35).normalize() }
            };

            const skyMat = new THREE.ShaderMaterial({
                side: THREE.BackSide,
                depthWrite: false,
                uniforms: this.skyUniforms,
                vertexShader: `
                    varying vec3 vWorldPos;
                    void main() {
                        vec4 wp = modelMatrix * vec4(position, 1.0);
                        vWorldPos = wp.xyz;
                        gl_Position = projectionMatrix * viewMatrix * wp;
                    }
                `,
                fragmentShader: `
                    uniform float uNightMix;
                    uniform vec3 uSunDir;
                    varying vec3 vWorldPos;

                    void main() {
                        vec3 dir = normalize(vWorldPos);
                        float h = clamp(dir.y, 0.0, 1.0);

                        vec3 dayZenith = vec3(0.18, 0.52, 0.88);
                        vec3 dayHorizon = vec3(0.68, 0.87, 0.96);
                        vec3 nightZenith = vec3(0.02, 0.04, 0.09);
                        vec3 nightHorizon = vec3(0.07, 0.12, 0.22);

                        vec3 zenith = mix(dayZenith, nightZenith, uNightMix);
                        vec3 horizon = mix(dayHorizon, nightHorizon, uNightMix);
                        vec3 col = mix(horizon, zenith, pow(h, 0.55));

                        // Sun / Moon disc & atmospheric glow
                        float sunDot = max(dot(dir, uSunDir), 0.0);
                        vec3 sunCol = mix(vec3(1.0, 0.94, 0.78), vec3(0.75, 0.85, 1.0), uNightMix);
                        col += sunCol * pow(sunDot, 24.0) * 0.45;
                        col += sunCol * smoothstep(0.996, 0.999, sunDot) * 1.4;

                        gl_FragColor = vec4(col, 1.0);
                    }
                `
            });

            const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 16), skyMat);
            this.scene.add(skyDome);
        }

        buildAnimatedOcean() {
            this.oceanUniforms = {
                uTime: { value: 0 },
                uNightMix: { value: 0.0 },
                uSunDir: { value: new THREE.Vector3(0.45, 0.65, 0.35).normalize() }
            };

            const oceanMat = new THREE.ShaderMaterial({
                transparent: true,
                uniforms: this.oceanUniforms,
                vertexShader: `
                    uniform float uTime;
                    varying vec3 vWorldPos;
                    varying float vWaveHeight;

                    void main() {
                        vec3 pos = position;
                        vec4 wp = modelMatrix * vec4(pos, 1.0);
                        float w1 = sin(wp.x * 0.14 + uTime * 1.8) * cos(wp.z * 0.11 + uTime * 1.3) * 0.22;
                        float w2 = sin(wp.x * 0.31 - uTime * 2.2 + wp.z * 0.18) * 0.09;
                        pos.z += (w1 + w2); // Plane is rotated -PI/2 on X, so local Z is world Y
                        vWaveHeight = w1 + w2;
                        wp = modelMatrix * vec4(pos, 1.0);
                        vWorldPos = wp.xyz;
                        gl_Position = projectionMatrix * viewMatrix * wp;
                    }
                `,
                fragmentShader: `
                    uniform float uTime;
                    uniform float uNightMix;
                    uniform vec3 uSunDir;
                    varying vec3 vWorldPos;
                    varying float vWaveHeight;

                    void main() {
                        vec3 viewDir = normalize(cameraPosition - vWorldPos);
                        vec3 approxNormal = normalize(vec3(
                            sin(vWorldPos.x * 0.25 + uTime * 2.0) * 0.12,
                            1.0,
                            cos(vWorldPos.z * 0.22 + uTime * 1.7) * 0.12
                        ));

                        float fresnel = pow(1.0 - max(dot(viewDir, approxNormal), 0.0), 3.0);

                        vec3 deepDay = vec3(0.02, 0.26, 0.46);
                        vec3 shallowDay = vec3(0.06, 0.54, 0.68);
                        vec3 deepNight = vec3(0.01, 0.06, 0.14);
                        vec3 shallowNight = vec3(0.03, 0.15, 0.26);

                        vec3 deepCol = mix(deepDay, deepNight, uNightMix);
                        vec3 shallowCol = mix(shallowDay, shallowNight, uNightMix);
                        vec3 waterCol = mix(deepCol, shallowCol, clamp(vWaveHeight * 2.0 + 0.5, 0.0, 1.0));

                        // Sky reflection & sun specular glint
                        vec3 reflSky = mix(vec3(0.55, 0.82, 0.96), vec3(0.06, 0.12, 0.24), uNightMix);
                        waterCol = mix(waterCol, reflSky, fresnel * 0.55);

                        vec3 halfVec = normalize(uSunDir + viewDir);
                        float spec = pow(max(dot(approxNormal, halfVec), 0.0), 72.0);
                        waterCol += vec3(1.0, 0.95, 0.85) * spec * mix(0.95, 0.25, uNightMix);

                        // Shoreline foam near Rock Beach (x ~ 226..242)
                        float shoreDist = abs(vWorldPos.x - 226.0);
                        float foam = smoothstep(14.0, 0.0, shoreDist) * (0.45 + 0.55 * sin(vWorldPos.z * 0.25 + uTime * 3.0));
                        waterCol = mix(waterCol, vec3(0.92, 0.96, 1.0), clamp(foam * 0.65, 0.0, 0.75));

                        gl_FragColor = vec4(waterCol, 0.94);
                    }
                `
            });

            const oceanGeo = new THREE.PlaneGeometry(550, 1200, 48, 64);
            const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
            oceanMesh.rotation.x = -Math.PI / 2;
            oceanMesh.position.set(493, -0.55, 0);
            this.scene.add(oceanMesh);
        }

        setNightMode(isNight) {
            this.isNight = isNight;
        }

        update(dt) {
            this.time += dt;
            const targetMix = this.isNight ? 1.0 : 0.0;
            if (this.skyUniforms) {
                this.skyUniforms.uTime.value = this.time;
                this.skyUniforms.uNightMix.value = THREE.MathUtils.lerp(this.skyUniforms.uNightMix.value, targetMix, 0.05);
            }
            if (this.oceanUniforms) {
                this.oceanUniforms.uTime.value = this.time;
                this.oceanUniforms.uNightMix.value = THREE.MathUtils.lerp(this.oceanUniforms.uNightMix.value, targetMix, 0.05);
            }
        }
    }

    // 3. Procedural PBR Asphalt Bump/Roughness Map (PolyHaven / AmbientCG style)
    function createAsphaltPBRTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, 256, 256);

        for (let i = 0; i < 4500; i++) {
            const x = (i * 73) % 256;
            const y = (i * 137) % 256;
            const v = 90 + ((i * 29) % 85);
            ctx.fillStyle = `rgb(${v},${v},${v})`;
            ctx.fillRect(x, y, 2, 2);
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(90, 90);
        return tex;
    }

    // 4. Procedural Engine RPM & SFX Synthesizer (sfxr.me / Web Audio API)
    class AudioSFXEngine {
        constructor() {
            this.ctx = null;
            this.muted = false;
            this.engineOsc = null;
            this.engineFilter = null;
            this.engineGain = null;
            this.lastCrashTime = 0;
            this.lastScreechTime = 0;
        }

        ensureCtx() {
            if (this.muted) return null;
            if (!this.ctx) {
                const AudioContext = window.AudioContext || window.webkitAudioContext;
                if (!AudioContext) return null;
                this.ctx = new AudioContext();
            }
            if (this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
            return this.ctx;
        }

        startEngine() {
            const ctx = this.ensureCtx();
            if (!ctx || this.engineOsc) return;

            this.engineOsc = ctx.createOscillator();
            this.engineFilter = ctx.createBiquadFilter();
            this.engineGain = ctx.createGain();

            this.engineOsc.type = 'sawtooth';
            this.engineOsc.frequency.value = 55;
            this.engineFilter.type = 'lowpass';
            this.engineFilter.frequency.value = 220;
            this.engineGain.gain.value = 0.035;

            this.engineOsc.connect(this.engineFilter);
            this.engineFilter.connect(this.engineGain);
            this.engineGain.connect(ctx.destination);
            this.engineOsc.start();
        }

        stopEngine() {
            if (this.engineOsc) {
                try { this.engineOsc.stop(); this.engineOsc.disconnect(); } catch (e) {}
                this.engineOsc = null;
                this.engineFilter = null;
                this.engineGain = null;
            }
        }

        updateEngine(rpm, vType, isNitro) {
            if (this.muted || !this.ctx || !this.engineOsc) return;
            const isAir = ['jet', 'plane', 'helicopter', 'jetpack'].includes(vType);
            const isElectric = ['hoverboard', 'hoverbike', 'scooter'].includes(vType);

            let baseFreq = 42 + (rpm / 8500) * 145;
            if (isAir) baseFreq = 120 + (rpm / 8500) * 280;
            if (isElectric) baseFreq = 180 + (rpm / 8500) * 240;
            if (isNitro) baseFreq *= 1.25;

            this.engineOsc.type = isElectric ? 'sine' : (isAir ? 'triangle' : 'sawtooth');
            this.engineOsc.frequency.setTargetAtTime(baseFreq, this.ctx.currentTime, 0.05);
            this.engineFilter.frequency.setTargetAtTime(isNitro ? 950 : 280 + (rpm / 8500) * 450, this.ctx.currentTime, 0.05);
            this.engineGain.gain.setTargetAtTime(isNitro ? 0.06 : 0.032, this.ctx.currentTime, 0.05);
        }

        playCrash() {
            const now = performance.now();
            if (now - this.lastCrashTime < 350) return;
            this.lastCrashTime = now;
            const ctx = this.ensureCtx();
            if (!ctx) return;

            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(140, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(32, ctx.currentTime + 0.22);
            gain.gain.setValueAtTime(0.14, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.25);
        }

        playDriftScreech() {
            const now = performance.now();
            if (now - this.lastScreechTime < 280) return;
            this.lastScreechTime = now;
            const ctx = this.ensureCtx();
            if (!ctx) return;

            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(920, ctx.currentTime);
            osc.frequency.linearRampToValueAtTime(1180, ctx.currentTime + 0.14);
            gain.gain.setValueAtTime(0.035, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.19);
        }

        toggleMute() {
            this.muted = !this.muted;
            if (this.muted) this.stopEngine();
            return this.muted;
        }
    }

    // 5. Gamepad API Poller (MDN Games)
    class GamepadInputHandler {
        constructor() {
            this.connected = false;
            this.prevInteract = false;
            window.addEventListener('gamepadconnected', () => { this.connected = true; });
            window.addEventListener('gamepaddisconnected', () => { this.connected = false; });
        }

        poll(keys, onInteract) {
            const pads = navigator.getGamepads ? navigator.getGamepads() : [];
            const gp = pads && pads[0];
            if (!gp) return null;
            this.connected = true;

            const deadzone = 0.18;
            const lx = Math.abs(gp.axes[0]) > deadzone ? gp.axes[0] : 0;
            const throttle = gp.buttons[7] ? gp.buttons[7].value : 0; // RT
            const brake = gp.buttons[6] ? gp.buttons[6].value : 0;    // LT

            keys['gp_left'] = lx < -deadzone;
            keys['gp_right'] = lx > deadzone;
            keys['gp_up'] = throttle > 0.2 || gp.axes[1] < -0.35;
            keys['gp_down'] = brake > 0.2 || gp.axes[1] > 0.35;
            keys['gp_boost'] = !!(gp.buttons[1] && gp.buttons[1].pressed); // B / Circle
            keys['gp_space'] = !!(gp.buttons[0] && gp.buttons[0].pressed); // A / Cross

            const interactNow = !!(gp.buttons[2] && gp.buttons[2].pressed); // X / Square
            if (interactNow && !this.prevInteract && onInteract) {
                onInteract();
            }
            this.prevInteract = interactNow;
            return { lx, throttle, brake };
        }
    }

    // 6. LocalStorage Best Race Time Persistence
    const RaceStorage = {
        KEY: 'gta_pondy_best_race_ms',
        getBestMs() {
            try {
                const v = localStorage.getItem(this.KEY);
                return v ? parseFloat(v) : null;
            } catch (e) { return null; }
        },
        saveIfBest(ms) {
            try {
                const prev = this.getBestMs();
                if (prev === null || ms < prev) {
                    localStorage.setItem(this.KEY, String(ms));
                    return true;
                }
            } catch (e) {}
            return false;
        },
        formatMs(ms) {
            if (ms === null || isNaN(ms)) return '--:--.-';
            const sec = ms / 1000;
            const m = Math.floor(sec / 60);
            const s = (sec % 60).toFixed(1);
            return `${String(m).padStart(2, '0')}:${String(s).padStart(4, '0')}`;
        }
    };

    global.GTAEnhancements = {
        EnvReflectionSystem,
        OceanAndSkyShaders,
        createAsphaltPBRTexture,
        AudioSFXEngine,
        GamepadInputHandler,
        RaceStorage
    };
})(window);
