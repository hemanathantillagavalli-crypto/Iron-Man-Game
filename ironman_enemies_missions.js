/**
 * Iron Man Enemies, Aerial Threat Squadron & Sky Hologram Flight Ring Challenge
 * Reuses fighter_f15.glb, fighter_challenger.glb, helicopter.glb, tank_rhino.glb
 */
(function (global) {
    'use strict';

    class IronManWorldMissions {
        constructor(scene, gltfLoader, audioBank, explosionSys, onScoreUpdate) {
            this.scene = scene;
            this.loader = gltfLoader;
            this.audioBank = audioBank;
            this.explosionSys = explosionSys;
            this.onScoreUpdate = onScoreUpdate;

            this.enemies = [];
            this.enemyBolts = [];
            this.score = 0;
            this.destroyedCount = 0;

            // Sky Flight Ring Time-Trial State
            this.ringsActive = false;
            this.rings = [];
            this.currentRingIdx = 0;
            this.ringTimerMs = 0;
            this.bestRingTimeMs = null;

            // Peaceful New York City mode: enemies removed; Sky Flight Ring Challenge remains active
            this.enemies = [];
            this.enemyBolts = [];
        }

        spawnThreatWave() {
            // Hostile attacks/enemies disabled — keep NYC peaceful exploration & Sky Flight Rings only
            this.clearEnemies();
        }

        getNearestTargets(origin, maxCount = 4) {
            return this.enemies
                .filter(e => e.alive)
                .map(e => ({ e, d: e.pos.distanceToSquared(origin) }))
                .sort((a, b) => a.d - b.d)
                .slice(0, maxCount)
                .map(x => x.e);
        }

        damageEnemy(enemy, dmg, explosionSys) {
            if (!enemy || !enemy.alive) return false;
            const mult = (window.activeIronManEnhancements && window.activeIronManEnhancements.overdriveActive) ? 2.0 : 1.0;
            enemy.hp -= dmg * mult;
            if (enemy.hp <= 0) {
                enemy.alive = false;
                if (enemy.mesh) {
                    this.scene.remove(enemy.mesh);
                }
                if (explosionSys) explosionSys.trigger(enemy.pos, 11.0);
                if (this.audioBank) this.audioBank.playSfx('explosion', 0.8, 80);

                this.score += enemy.scoreVal;
                this.destroyedCount++;
                if (this.onScoreUpdate) this.onScoreUpdate(this.score, this.destroyedCount, enemy.name);
            } else {
                if (explosionSys) explosionSys.trigger(enemy.pos, 2.2);
            }
            return true;
        }

        clearEnemies() {
            for (let i = 0; i < this.enemies.length; i++) {
                if (this.enemies[i].mesh) this.scene.remove(this.enemies[i].mesh);
            }
            for (let i = 0; i < this.enemyBolts.length; i++) {
                if (this.enemyBolts[i].mesh) this.scene.remove(this.enemyBolts[i].mesh);
            }
            this.enemies = [];
            this.enemyBolts = [];
        }

        checkPointHit(pt, hitRadius, dmg, explosionSys) {
            for (let i = 0; i < this.enemies.length; i++) {
                const e = this.enemies[i];
                if (!e.alive) continue;
                if (e.pos.distanceTo(pt) <= hitRadius + 1.8) {
                    return this.damageEnemy(e, dmg, explosionSys);
                }
            }
            return false;
        }

        checkRayHit(origin, dir, maxDist, dmg, explosionSys) {
            const pToE = new THREE.Vector3();
            let hitAny = false;
            for (let i = 0; i < this.enemies.length; i++) {
                const e = this.enemies[i];
                if (!e.alive) continue;
                pToE.subVectors(e.pos, origin);
                const proj = pToE.dot(dir);
                if (proj < 0 || proj > maxDist) continue;
                const closest = origin.clone().addScaledVector(dir, proj);
                if (closest.distanceTo(e.pos) <= 4.2) {
                    this.damageEnemy(e, dmg, explosionSys);
                    hitAny = true;
                }
            }
            return hitAny;
        }

        // --- Sky Hologram Flight Ring Challenge ---
        toggleSkyRings() {
            this.ringsActive = !this.ringsActive;
            this.clearRings();
            if (!this.ringsActive) return false;

            const waypoints = [
                [160, 18, -30], [140, 32, -95], [75, 48, -140], [10, 42, -95], [-20, 26, -15],
                [-10, 38, 80], [65, 52, 130], [155, 40, 115], [205, 28, 45], [175, 22, -5]
            ];
            waypoints.forEach((wp, idx) => {
                const ring = new THREE.Mesh(
                    new THREE.TorusGeometry(4.8, 0.35, 10, 32),
                    new THREE.MeshBasicMaterial({ color: idx === 0 ? 0xfbbf24 : 0x38bdf8, transparent: true, opacity: 0.85 })
                );
                ring.position.set(wp[0], wp[1], wp[2]);
                if (idx < waypoints.length - 1) {
                    ring.lookAt(waypoints[idx + 1][0], waypoints[idx + 1][1], waypoints[idx + 1][2]);
                }
                ring.visible = idx <= 1;
                this.scene.add(ring);
                this.rings.push({ mesh: ring, pos: new THREE.Vector3(wp[0], wp[1], wp[2]), cleared: false });
            });

            this.currentRingIdx = 0;
            this.ringTimerMs = 0;
            return true;
        }

        clearEnemies() {
            for (let i = 0; i < this.enemies.length; i++) {
                if (this.enemies[i].mesh) this.scene.remove(this.enemies[i].mesh);
            }
            for (let i = 0; i < this.enemyBolts.length; i++) {
                if (this.enemyBolts[i].mesh) this.scene.remove(this.enemyBolts[i].mesh);
            }
            this.enemies = [];
            this.enemyBolts = [];
        }

        clearRings() {
            this.rings.forEach(r => this.scene.remove(r.mesh));
            this.rings = [];
        }

        update(dt, suitController, colliders = null) {
            const activeColliders = colliders || window.activeBuildingColliders || null;
            // Update Enemy AI orbits & incoming fire
            let aliveCount = 0;
            for (let i = 0; i < this.enemies.length; i++) {
                const e = this.enemies[i];
                if (!e.alive) continue;
                aliveCount++;

                e.orbitAngle += e.orbitSpeed * dt;
                const prevPos = e.pos.clone();

                if (e.patrolAxis) {
                    const wave = Math.sin(e.orbitAngle);
                    if (e.patrolAxis.z !== undefined) {
                        const px = THREE.MathUtils.lerp(e.patrolAxis.x1, e.patrolAxis.x2, (wave + 1) * 0.5);
                        e.pos.set(px, e.alt, e.patrolAxis.z);
                    } else {
                        const pz = THREE.MathUtils.lerp(e.patrolAxis.z1, e.patrolAxis.z2, (wave + 1) * 0.5);
                        e.pos.set(e.patrolAxis.x, e.alt, pz);
                    }
                } else {
                    const nextX = e.center.x + Math.cos(e.orbitAngle) * e.orbitRadius;
                    const nextZ = e.center.z + Math.sin(e.orbitAngle) * e.orbitRadius;
                    const bobY = e.ground ? e.alt : e.alt + Math.sin(e.orbitAngle * 3.0) * 3.5;
                    e.pos.set(nextX, bobY, nextZ);
                }

                // Prevent enemy drones/jets/tanks from passing through Stark Tower & building walls/glass
                if (activeColliders && activeColliders.length) {
                    const eRad = e.ground ? 3.0 : 3.6;
                    for (let c = 0; c < activeColliders.length; c++) {
                        const b = activeColliders[c];
                        if (b.disabled) continue;
                        const bBot = b.minY !== undefined ? b.minY : -10;
                        const bTop = b.height !== undefined ? b.height : 3.5;
                        if (e.pos.y + 1.8 <= bBot || e.pos.y - 1.5 >= bTop) continue;
                        if (e.pos.x + eRad > b.minX && e.pos.x - eRad < b.maxX && e.pos.z + eRad > b.minZ && e.pos.z - eRad < b.maxZ) {
                            const pL = (e.pos.x + eRad) - b.minX;
                            const pR = b.maxX - (e.pos.x - eRad);
                            const pB = (e.pos.z + eRad) - b.minZ;
                            const pF = b.maxZ - (e.pos.z - eRad);
                            if (Math.min(pL, pR) <= Math.min(pB, pF)) {
                                e.pos.x = pL < pR ? b.minX - eRad : b.maxX + eRad;
                            } else {
                                e.pos.z = pB < pF ? b.minZ - eRad : b.maxZ + eRad;
                            }
                        }
                    }
                }

                if (e.mesh) {
                    e.mesh.position.copy(e.pos);
                    if (e.patrolAxis) {
                        const dWave = Math.cos(e.orbitAngle) * e.orbitSpeed;
                        if (Math.abs(dWave) > 0.0001) {
                            const dirSign = dWave >= 0 ? 1 : -1;
                            const hx = e.patrolAxis.z !== undefined ? (e.patrolAxis.x2 - e.patrolAxis.x1) * dirSign : 0;
                            const hz = e.patrolAxis.z === undefined ? (e.patrolAxis.z2 - e.patrolAxis.z1) * dirSign : 0;
                            e.mesh.rotation.y = Math.atan2(hx, hz) + (e.yawOffset || 0);
                        }
                    } else {
                        const headingVec = e.pos.clone().sub(prevPos);
                        if (headingVec.lengthSq() > 0.00001) {
                            e.mesh.rotation.y = Math.atan2(headingVec.x, headingVec.z) + (e.yawOffset || 0);
                        }
                    }
                    if (e.rotors && e.rotors.length) {
                        e.rotors.forEach(r => { r.rotation.y += dt * 16.0; });
                    }
                }

                // Shoot warning plasma bolt if player gets close
                if (suitController) {
                    const distToHero = e.pos.distanceTo(suitController.position);
                    if (distToHero < 110) {
                        e.fireCooldown -= dt;
                        if (e.fireCooldown <= 0) {
                            e.fireCooldown = 2.8 + Math.random() * 1.8;
                            const dir = suitController.position.clone().add(new THREE.Vector3(0, 1.0, 0)).sub(e.pos).normalize();
                            const bolt = new THREE.Mesh(
                                new THREE.SphereGeometry(0.24, 8, 8),
                                new THREE.MeshBasicMaterial({ color: 0xef4444 })
                            );
                            bolt.position.copy(e.pos);
                            this.scene.add(bolt);
                            this.enemyBolts.push({ mesh: bolt, vel: dir.multiplyScalar(54.0), life: 2.5 });
                        }
                    }
                }
            }

            // Clean up when all threats neutralized
            if (aliveCount === 0 && (this.enemies.length || this.enemyBolts.length)) {
                this.clearEnemies();
            }

            // Update incoming enemy bolts (blocked solidly by tower walls, glass, and buildings)
            for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
                const b = this.enemyBolts[i];
                b.life -= dt;
                b.mesh.position.addScaledVector(b.vel, dt);
                let boltBlocked = false;
                if (activeColliders && activeColliders.length) {
                    const bp = b.mesh.position;
                    for (let c = 0; c < activeColliders.length; c++) {
                        const cb = activeColliders[c];
                        if (cb.disabled) continue;
                        const bBot = cb.minY !== undefined ? cb.minY : -10;
                        const bTop = cb.height !== undefined ? cb.height : 3.5;
                        if (bp.y >= bBot && bp.y <= bTop && bp.x >= cb.minX && bp.x <= cb.maxX && bp.z >= cb.minZ && bp.z <= cb.maxZ) {
                            boltBlocked = true;
                            if (this.explosionSys) this.explosionSys.trigger(bp, 1.2);
                            break;
                        }
                    }
                }
                if (boltBlocked) {
                    this.scene.remove(b.mesh);
                    this.enemyBolts.splice(i, 1);
                    continue;
                }
                if (suitController && b.mesh.position.distanceTo(suitController.position.clone().add(new THREE.Vector3(0, 1, 0))) < 1.6) {
                    const dmgBlocked = (suitController.shieldTimer && suitController.shieldTimer > 0) ? 1.2 : 6;
                    suitController.health = Math.max(0, suitController.health - dmgBlocked);
                    if (suitController.shieldTimer > 0 && this.explosionSys) {
                        this.explosionSys.trigger(b.mesh.position, 1.4);
                    }
                    this.scene.remove(b.mesh);
                    this.enemyBolts.splice(i, 1);
                    if (suitController.health <= 0) {
                        suitController.health = 100; // Auto-repair Stark Nanotech
                        if (this.explosionSys) this.explosionSys.trigger(suitController.position.clone().add(new THREE.Vector3(0, 1.0, 0)), 4.5);
                        if (this.audioBank) this.audioBank.playSfx('pickup', 0.6, 280);
                    }
                    continue;
                }
                if (b.life <= 0) {
                    this.scene.remove(b.mesh);
                    this.enemyBolts.splice(i, 1);
                }
            }

            // Update Sky Rings Time Trial
            if (this.ringsActive && suitController && this.currentRingIdx < this.rings.length) {
                this.ringTimerMs += dt * 1000;
                const cur = this.rings[this.currentRingIdx];
                cur.mesh.rotation.z += dt * 1.4;
                if (suitController.position.distanceTo(cur.pos) < 6.5) {
                    cur.cleared = true;
                    cur.mesh.visible = false;
                    if (this.audioBank) this.audioBank.playSfx('pickup_coin', 0.65, 50);
                    this.score += 150;
                    if (this.onScoreUpdate) this.onScoreUpdate(this.score, this.destroyedCount, 'Sky Flight Ring');
                    this.currentRingIdx++;
                    if (this.currentRingIdx < this.rings.length) {
                        this.rings[this.currentRingIdx].mesh.material.color.setHex(0xfbbf24);
                        this.rings[this.currentRingIdx].mesh.visible = true;
                        if (this.currentRingIdx + 1 < this.rings.length) {
                            this.rings[this.currentRingIdx + 1].mesh.visible = true;
                        }
                    } else {
                        if (this.bestRingTimeMs === null || this.ringTimerMs < this.bestRingTimeMs) {
                            this.bestRingTimeMs = this.ringTimerMs;
                        }
                        this.ringsActive = false;
                        this.clearRings();
                    }
                }
            }
        }
    }

    global.IronManWorldMissions = IronManWorldMissions;
})(window);
