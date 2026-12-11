/**
 * Cinematic Iron Man Suit-Up Video & Assembly Cutscene System
 * Renders a 60fps multi-phase procedural video sequence on a fullscreen canvas
 * with synchronized Web Audio API mechanical, hydraulic, and arc-reactor SFX.
 */
(function (global) {
    'use strict';

    const SUIT_PALETTES = {
        mark1: {
            title: 'MARK I — CAVE PROTOTYPE',
            primary: '#64748b',
            accent: '#94a3b8',
            glow: '#f97316',
            core: '#fdba74'
        }
    };

    class SuitUpVideoPlayer {
        constructor() {
            this.overlay = null;
            this.canvas = null;
            this.ctx = null;
            this.playing = false;
            this.elapsed = 0;
            this.duration = 5.4;
            this.rafId = null;
            this.lastTs = 0;
            this.suitKey = 'mark1';
            this.onComplete = null;
            this.audioCtx = null;
            this.playedCues = new Set();
            this.sparks = [];
            this._keyHandler = null;
        }

        ensureDOM() {
            if (this.overlay) return;
            const ov = document.createElement('div');
            ov.id = 'suitup-video-overlay';
            ov.style.cssText = [
                'position:fixed', 'inset:0', 'z-index:100', 'display:none',
                'background:#020611', 'overflow:hidden', 'user-select:none'
            ].join(';');

            const canvas = document.createElement('canvas');
            canvas.id = 'suitup-video-canvas';
            canvas.style.cssText = 'width:100%;height:100%;display:block;';
            ov.appendChild(canvas);

            const skipBtn = document.createElement('button');
            skipBtn.id = 'suitup-skip-btn';
            skipBtn.textContent = 'SKIP SEQUENCE [ESC / SPACE] ⏭';
            skipBtn.style.cssText = [
                'position:absolute', 'bottom:28px', 'right:32px', 'z-index:102',
                'background:rgba(15,23,42,0.85)', 'color:#38bdf8',
                'border:1px solid rgba(56,189,248,0.5)', 'border-radius:8px',
                'padding:10px 18px', 'font-size:12px', 'font-weight:800',
                'letter-spacing:1px', 'cursor:pointer', 'backdrop-filter:blur(8px)'
            ].join(';');
            skipBtn.onclick = () => this.stop(true);
            ov.appendChild(skipBtn);

            document.body.appendChild(ov);
            this.overlay = ov;
            this.canvas = canvas;
            this.ctx = canvas.getContext('2d');
        }

        play(suitKey = 'mark1', onComplete = null, muted = false) {
            this.ensureDOM();
            if (this.playing) this.stop(false);

            this.suitKey = SUIT_PALETTES[suitKey] ? suitKey : 'mark1';
            this.onComplete = onComplete;
            this.muted = muted;
            this.elapsed = 0;
            this.playing = true;
            this.playedCues.clear();
            this.sparks = [];

            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            this.canvas.width = Math.floor(window.innerWidth * dpr);
            this.canvas.height = Math.floor(window.innerHeight * dpr);

            this.overlay.style.display = 'block';
            this.lastTs = performance.now();

            this._keyHandler = (e) => {
                if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    this.stop(true);
                }
            };
            window.addEventListener('keydown', this._keyHandler);

            this._cueSound('boot');
            const loop = (now) => {
                if (!this.playing) return;
                const dt = Math.min((now - this.lastTs) / 1000, 0.05);
                this.lastTs = now;
                this.elapsed += dt;
                this.updateCues();
                this.render(dt);
                if (this.elapsed >= this.duration) {
                    this.stop(true);
                    return;
                }
                this.rafId = requestAnimationFrame(loop);
            };
            this.rafId = requestAnimationFrame(loop);
        }

        stop(invokeCallback = true) {
            if (!this.playing) return;
            this.playing = false;
            if (this.rafId) cancelAnimationFrame(this.rafId);
            this.rafId = null;
            if (this._keyHandler) {
                window.removeEventListener('keydown', this._keyHandler);
                this._keyHandler = null;
            }
            if (this.overlay) this.overlay.style.display = 'none';
            const cb = this.onComplete;
            this.onComplete = null;
            if (invokeCallback && typeof cb === 'function') cb();
        }

        updateCues() {
            const t = this.elapsed;
            if (t >= 1.1 && !this.playedCues.has('armor1')) {
                this.playedCues.add('armor1');
                this._cueSound('clank');
                this._emitSparks(0.5, 0.48, 28);
            }
            if (t >= 2.0 && !this.playedCues.has('armor2')) {
                this.playedCues.add('armor2');
                this._cueSound('clank');
                this._emitSparks(0.5, 0.42, 34);
            }
            if (t >= 2.9 && !this.playedCues.has('reactor')) {
                this.playedCues.add('reactor');
                this._cueSound('reactor');
                this._emitSparks(0.5, 0.46, 46);
            }
            if (t >= 4.15 && !this.playedCues.has('visor')) {
                this.playedCues.add('visor');
                this._cueSound('visor');
            }
        }

        _emitSparks(nx, ny, count) {
            const w = this.canvas.width;
            const h = this.canvas.height;
            const pal = SUIT_PALETTES[this.suitKey];
            for (let i = 0; i < count; i++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = (120 + Math.random() * 420);
                this.sparks.push({
                    x: nx * w + (Math.random() - 0.5) * 90,
                    y: ny * h + (Math.random() - 0.5) * 140,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd - 60,
                    life: 0.4 + Math.random() * 0.55,
                    maxLife: 0.95,
                    color: Math.random() > 0.35 ? pal.accent : pal.glow
                });
            }
        }

        _cueSound(type) {
            if (this.muted) return;
            try {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return;
                if (!this.audioCtx) this.audioCtx = new AC();
                const ctx = this.audioCtx;
                if (ctx.state === 'suspended') ctx.resume();

                const now = ctx.currentTime;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.connect(gain);
                gain.connect(ctx.destination);

                if (type === 'boot') {
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(240, now);
                    osc.frequency.exponentialRampToValueAtTime(880, now + 0.35);
                    gain.gain.setValueAtTime(0.14, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
                    osc.start(now);
                    osc.stop(now + 0.46);
                } else if (type === 'clank') {
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(160, now);
                    osc.frequency.exponentialRampToValueAtTime(48, now + 0.16);
                    gain.gain.setValueAtTime(0.22, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
                    osc.start(now);
                    osc.stop(now + 0.19);
                } else if (type === 'reactor') {
                    osc.type = 'sawtooth';
                    osc.frequency.setValueAtTime(110, now);
                    osc.frequency.exponentialRampToValueAtTime(620, now + 0.7);
                    gain.gain.setValueAtTime(0.16, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
                    osc.start(now);
                    osc.stop(now + 0.86);
                } else if (type === 'visor') {
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(520, now);
                    osc.frequency.exponentialRampToValueAtTime(140, now + 0.22);
                    gain.gain.setValueAtTime(0.2, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
                    osc.start(now);
                    osc.stop(now + 0.26);
                }
            } catch (_) {}
        }

        render(dt) {
            const ctx = this.ctx;
            const w = this.canvas.width;
            const h = this.canvas.height;
            const t = this.elapsed;
            const pal = SUIT_PALETTES[this.suitKey];

            // Background gradient + subtle cinematic vignette
            const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
            bg.addColorStop(0, '#0c1b36');
            bg.addColorStop(0.6, '#050b18');
            bg.addColorStop(1, '#010308');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, w, h);

            // Tech grid lines
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
            ctx.lineWidth = 1;
            const gridStep = Math.max(36, Math.floor(w / 28));
            for (let x = 0; x < w; x += gridStep) {
                ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
            }
            for (let y = 0; y < h; y += gridStep) {
                ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
            }

            const cx = w * 0.5;
            const cy = h * 0.48;
            const scale = Math.min(w, h) / 720;

            // Phase progress values
            const pBoot = Math.min(1, t / 1.2);
            const pArmor = Math.max(0, Math.min(1, (t - 1.0) / 1.8));
            const pReactor = Math.max(0, Math.min(1, (t - 2.75) / 1.35));
            const pVisor = Math.max(0, Math.min(1, (t - 4.05) / 0.85));

            // Rotating holographic targeting rings behind Iron Man
            ctx.save();
            ctx.translate(cx, cy);
            [160, 220, 285].forEach((rad, idx) => {
                ctx.save();
                ctx.rotate(t * (idx % 2 === 0 ? 0.65 : -0.45) + idx);
                ctx.strokeStyle = idx === 1 ? pal.accent : pal.glow;
                ctx.globalAlpha = 0.22 + 0.18 * pBoot;
                ctx.lineWidth = 2 * scale;
                ctx.setLineDash([28 * scale, 16 * scale]);
                ctx.beginPath();
                ctx.arc(0, 0, rad * scale, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            });
            ctx.restore();

            // Stylized Iron Man Armor Assembly Silhouette
            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(scale, scale);

            // Base wireframe body
            ctx.strokeStyle = pal.glow;
            ctx.lineWidth = 2;
            ctx.globalAlpha = 0.35 + 0.55 * pBoot;
            ctx.beginPath();
            ctx.roundRect(-55, -75, 110, 150, 18); // torso
            ctx.roundRect(-34, -148, 68, 66, 22); // head
            ctx.stroke();

            // Armor Plates flying in from sides (Phase 2)
            const slideOffset = (1 - Math.pow(pArmor, 0.45)) * 280;
            if (pArmor > 0.02) {
                ctx.globalAlpha = Math.min(1, pArmor * 1.4);

                // Left & Right Pauldrons
                ctx.fillStyle = pal.primary;
                ctx.strokeStyle = pal.accent;
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.roundRect(-105 - slideOffset, -75, 48, 70, 12);
                ctx.fill(); ctx.stroke();

                ctx.beginPath();
                ctx.roundRect(57 + slideOffset, -75, 48, 70, 12);
                ctx.fill(); ctx.stroke();

                // Chest & Ab Armor
                ctx.fillStyle = pal.primary;
                ctx.beginPath();
                ctx.roundRect(-58, -78 + slideOffset * 0.3, 116, 145, 16);
                ctx.fill(); ctx.stroke();

                // Gold Accent Ribs
                ctx.fillStyle = pal.accent;
                ctx.fillRect(-42, 16 + slideOffset * 0.3, 84, 10);
                ctx.fillRect(-34, 34 + slideOffset * 0.3, 68, 8);
            }

            // Arc Reactor Ignition (Phase 3)
            const reactorR = 22 + 8 * Math.sin(t * 14) * pReactor;
            const coreAlpha = 0.2 + 0.8 * pReactor;
            const coreGrad = ctx.createRadialGradient(0, -24, 2, 0, -24, reactorR * (1 + pReactor * 1.8));
            coreGrad.addColorStop(0, '#ffffff');
            coreGrad.addColorStop(0.35, pal.core);
            coreGrad.addColorStop(0.7, pal.glow);
            coreGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.globalAlpha = coreAlpha;
            ctx.fillStyle = coreGrad;
            ctx.beginPath();
            ctx.arc(0, -24, reactorR * 2.6, 0, Math.PI * 2);
            ctx.fill();

            ctx.globalAlpha = 1;
            ctx.strokeStyle = '#e0f2fe';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, -24, 20, 0, Math.PI * 2);
            ctx.stroke();

            // Helmet & Faceplate Clamp (Phase 4)
            ctx.fillStyle = pal.primary;
            ctx.strokeStyle = pal.accent;
            ctx.beginPath();
            ctx.roundRect(-34, -148, 68, 66, 22);
            ctx.fill(); ctx.stroke();

            const visorDrop = (1 - pVisor) * 90;
            ctx.save();
            ctx.translate(0, -visorDrop);
            ctx.fillStyle = pal.accent;
            ctx.beginPath();
            ctx.roundRect(-26, -142, 52, 54, 14);
            ctx.fill();

            // Glowing Eyes
            const eyeGlow = pVisor > 0.65 ? 1 : 0.25;
            ctx.fillStyle = `rgba(224, 242, 254, ${eyeGlow})`;
            ctx.shadowColor = pal.glow;
            ctx.shadowBlur = pVisor > 0.65 ? 18 : 0;
            ctx.fillRect(-19, -121, 14, 5);
            ctx.fillRect(5, -121, 14, 5);
            ctx.restore();

            ctx.restore();

            // Sparks
            for (let i = this.sparks.length - 1; i >= 0; i--) {
                const s = this.sparks[i];
                s.life -= dt;
                if (s.life <= 0) {
                    this.sparks.splice(i, 1);
                    continue;
                }
                s.x += s.vx * dt;
                s.y += s.vy * dt;
                s.vy += 380 * dt;
                ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
                ctx.fillStyle = s.color;
                ctx.fillRect(s.x, s.y, 4 * scale, 4 * scale);
            }
            ctx.globalAlpha = 1;

            // Laser Scanline Sweep
            const scanY = ((t * 0.75) % 1) * h;
            const scanGrad = ctx.createLinearGradient(0, scanY - 24, 0, scanY + 24);
            scanGrad.addColorStop(0, 'rgba(56,189,248,0)');
            scanGrad.addColorStop(0.5, 'rgba(56,189,248,0.28)');
            scanGrad.addColorStop(1, 'rgba(56,189,248,0)');
            ctx.fillStyle = scanGrad;
            ctx.fillRect(0, scanY - 24, w, 48);

            // Cinematic Letterbox Bars + J.A.R.V.I.S. Telemetry Overlay
            const barH = Math.max(36, h * 0.08);
            ctx.fillStyle = '#010308';
            ctx.fillRect(0, 0, w, barH);
            ctx.fillRect(0, h - barH, w, barH);

            ctx.fillStyle = pal.glow;
            ctx.font = `800 ${Math.round(14 * scale)}px "Segoe UI", monospace`;
            ctx.fillText(`J.A.R.V.I.S. OS // SUIT-UP SEQUENCE :: ${pal.title}`, 28, barH * 0.64);

            const phaseLabel = t < 1.2
                ? 'PHASE 1/4: BIOMETRIC SCAN & SUBSTRATE SYNC'
                : t < 2.8
                    ? 'PHASE 2/4: TITANIUM-GOLD ALLOY ASSEMBLY'
                    : t < 4.1
                        ? `PHASE 3/4: ARC REACTOR IGNITION (${Math.round(pReactor * 100)}%)`
                        : 'PHASE 4/4: HELMET SEALED • COMBAT HUD ONLINE';

            ctx.fillStyle = '#fbbf24';
            ctx.font = `700 ${Math.round(13 * scale)}px monospace`;
            ctx.fillText(phaseLabel, 28, h - barH * 0.36);

            // Progress bar
            const pct = Math.min(1, t / this.duration);
            ctx.fillStyle = 'rgba(56,189,248,0.2)';
            ctx.fillRect(28, h - barH - 6, w - 56, 3);
            ctx.fillStyle = pal.glow;
            ctx.fillRect(28, h - barH - 6, (w - 56) * pct, 3);
        }
    }

    global.SuitUpVideoPlayer = SuitUpVideoPlayer;
})(window);
