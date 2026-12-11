/**
 * New York City & Interactive Stark / Avengers Tower Manhattan Map
 * Features varied NYC blocks: Short Brownstones/Brick Lofts (13-26m),
 * Tall Midtown Towers (34-76m), and Very Tall Setback/Crown Supertalls (86-112m, spires <= 124m)
 * — all strictly shorter than the 149.2m Interactive Avengers / Stark Tower centerpiece!
 */
(function (global) {
    'use strict';

    function createAvengersMetroData() {
        const nsAves = [
            { x: -190, name: '11th Ave West Side Hwy', width: 14, type: 'boulevard', lanes: 3 },
            { x: -110, name: '7th Avenue Midtown', width: 16, type: 'highway', lanes: 4 },
            { x: -42, name: 'Madison Avenue', width: 16, type: 'boulevard', lanes: 4 },
            { x: 42, name: 'Park Avenue', width: 16, type: 'boulevard', lanes: 4 },
            { x: 110, name: 'Lexington Avenue', width: 14, type: 'downtown', lanes: 2 },
            { x: 166, name: 'FDR Waterfront Drive', width: 16, type: 'highway', lanes: 4 }
        ];
        const ewStreets = [
            { z: -240, name: '59th St Columbus Ring', width: 18, type: 'highway', lanes: 4 },
            { z: -160, name: '48th Crosstown Blvd', width: 14, type: 'boulevard', lanes: 2 },
            { z: -84, name: '44th St Stark North', width: 14, type: 'boulevard', lanes: 2 },
            { z: 0, name: '42nd St — Stark Plaza Ave', width: 16, type: 'highway', lanes: 4 },
            { z: 84, name: '38th St Midtown', width: 14, type: 'boulevard', lanes: 2 },
            { z: 160, name: '34th Herald Boulevard', width: 14, type: 'downtown', lanes: 2 },
            { z: 240, name: '23rd Harbor Ring Hwy', width: 18, type: 'highway', lanes: 4 }
        ];

        const roads = [];
        let roadId = 1;

        for (let ai = 0; ai < nsAves.length; ai++) {
            const ave = nsAves[ai];
            for (let si = 0; si < ewStreets.length - 1; si++) {
                roads.push({
                    id: `metro_ns_${roadId++}`,
                    name: ave.name,
                    type: ave.type,
                    axis: 'z',
                    x1: ave.x, z1: ewStreets[si].z,
                    x2: ave.x, z2: ewStreets[si + 1].z,
                    width: ave.width,
                    lanes: ave.lanes
                });
            }
        }
        for (let si = 0; si < ewStreets.length; si++) {
            const st = ewStreets[si];
            for (let ai = 0; ai < nsAves.length - 1; ai++) {
                roads.push({
                    id: `metro_ew_${roadId++}`,
                    name: st.name,
                    type: st.type,
                    axis: 'x',
                    x1: nsAves[ai].x, z1: st.z,
                    x2: nsAves[ai + 1].x, z2: st.z,
                    width: st.width,
                    lanes: st.lanes
                });
            }
        }

        const intersections = [];
        for (let ai = 0; ai < nsAves.length; ai++) {
            for (let si = 0; si < ewStreets.length; si++) {
                intersections.push({
                    x: nsAves[ai].x,
                    z: ewStreets[si].z,
                    w: nsAves[ai].width + 0.6,
                    d: ewStreets[si].width + 0.6
                });
            }
        }

        roads.push({
            id: 'metro_promenade_walk',
            name: 'East River Waterfront Esplanade',
            type: 'promenade_walk',
            axis: 'z',
            x1: 182, z1: -260,
            x2: 182, z2: 260,
            width: 14,
            lanes: 0
        });

        // West Military Causeway linking 11th Ave (x=-190, z=0) directly into Fort Stark Military Base (-215..-415)
        roads.push({
            id: 'fort_stark_access_hwy',
            name: 'Fort Stark Military Causeway',
            type: 'highway',
            axis: 'x',
            x1: -222, z1: 0,
            x2: -190, z2: 0,
            width: 16,
            lanes: 4
        });

        const xCols = [
            { x1: -181, x2: -119, district: 'chelsea_soho' },
            { x1: -101, x2: -51, district: 'midtown_core' },
            // Central column (x = -33..+33) reserved for Interactive Stark Tower (-74..-10) & Central Memorial Park (+10..+74)
            { x1: 51, x2: 102, district: 'midtown_core' },
            { x1: 118, x2: 157, district: 'harbor_district' }
        ];
        const zRows = [
            { z1: -230, z2: -168 },
            { z1: -152, z2: -92 },
            { z1: -76, z2: -9 },
            { z1: 9, z2: 76 },
            { z1: 92, z2: 152 },
            { z1: 168, z2: 230 }
        ];

        // Carefully authored NYC height & style catalog (Realistic Manhattan scale: 28-44m midrise, 58-96m tall, 98-120m supertalls < 162.7m Stark Tower)
        const nycCatalog = {
            short: [
                { archetype: 'brownstone_row', facade: 'brownstone', minH: 28, maxH: 38, accent: 'warm' },
                { archetype: 'brick_midrise', facade: 'urban_masonry', minH: 32, maxH: 44, accent: 'warm' },
                { archetype: 'commercial_corner', facade: 'champagne_stone', minH: 30, maxH: 42, accent: 'cyan' }
            ],
            tall: [
                { archetype: 'bayfront_terrace', facade: 'silver_teal', minH: 58, maxH: 82, accent: 'cyan' },
                { archetype: 'twin_atrium', facade: 'blue_curtain', minH: 66, maxH: 92, accent: 'cyan' },
                { archetype: 'curtain_setback', facade: 'graphite_steel', minH: 62, maxH: 96, accent: 'cyan' },
                { archetype: 'art_deco', facade: 'art_deco', minH: 68, maxH: 95, accent: 'warm' },
                { archetype: 'obsidian_helipad', facade: 'obsidian_diagrid', minH: 70, maxH: 94, accent: 'cyan', helipad: true }
            ],
            veryTall: [
                { archetype: 'chrysler_crown', facade: 'champagne_stone', minH: 98, maxH: 118, accent: 'cyan' },
                { archetype: 'empire_supertall', facade: 'art_deco', minH: 102, maxH: 120, accent: 'warm' },
                { archetype: 'curtain_setback', facade: 'blue_curtain', minH: 96, maxH: 116, accent: 'cyan' },
                { archetype: 'obsidian_helipad', facade: 'obsidian_diagrid', minH: 96, maxH: 114, accent: 'cyan', helipad: true }
            ]
        };

        const sidewalkPads = [];
        const skyscrapers = [];
        let bIdx = 0;

        const pickHeight = (spec, seed) => {
            const span = Math.max(1, spec.maxH - spec.minH);
            return Math.min(120, Math.round(spec.minH + ((seed * 37) % span)));
        };

        const addTower = (cfg) => {
            skyscrapers.push({
                id: `nyc_bldg_${bIdx++}`,
                ...cfg
            });
        };

        for (let ci = 0; ci < xCols.length; ci++) {
            const col = xCols[ci];
            const bw = col.x2 - col.x1;
            const cx = (col.x1 + col.x2) / 2;

            for (let ri = 0; ri < zRows.length; ri++) {
                const row = zRows[ri];
                const bd = row.z2 - row.z1;
                const cz = (row.z1 + row.z2) / 2;
                sidewalkPads.push({ x: cx, z: cz, w: bw, d: bd });

                const nearPlaza = Math.hypot(cx, cz) < 92;
                const seed = ci * 19 + ri * 11 + 5;

                // Mix Short, Tall, and Very Tall NYC buildings so adjacent blocks vary dramatically!
                if (col.district === 'midtown_core') {
                    // Wide Midtown blocks: pair a Tall/Very-Tall Landmark with a contrasted Short Loft/Brownstone or Medium Tower!
                    const isVeryTallSlot = ((ci + ri) % 2 === 0);
                    const tier1 = isVeryTallSlot ? nycCatalog.veryTall : nycCatalog.tall;
                    const s1 = tier1[seed % tier1.length];
                    const h1 = pickHeight(s1, seed + 3);

                    const tier2 = (ri % 3 === 0) ? nycCatalog.short : nycCatalog.tall;
                    const s2 = tier2[(seed + 2) % tier2.length];
                    const h2 = pickHeight(s2, seed + 9);

                    addTower({
                        x: col.x1 + bw * 0.27,
                        z: cz - bd * 0.14,
                        w: bw * 0.43,
                        d: bd * 0.54,
                        h: h1,
                        archetype: s1.archetype,
                        facade: s1.facade,
                        front: 'x-',
                        helipad: !!s1.helipad,
                        accent: s1.accent,
                        castShadow: nearPlaza
                    });
                    addTower({
                        x: col.x1 + bw * 0.73,
                        z: cz + bd * 0.16,
                        w: bw * 0.40,
                        d: bd * 0.50,
                        h: h2,
                        archetype: s2.archetype,
                        facade: s2.facade,
                        front: 'x+',
                        helipad: !!s2.helipad,
                        accent: s2.accent,
                        castShadow: nearPlaza
                    });
                } else if (col.district === 'chelsea_soho') {
                    // Mix SoHo/Chelsea: alternate Very Tall Hudson-Yards tower, Tall loft offices & Short classic NYC Brownstones
                    const roll = (ci + ri) % 4;
                    const s1 = roll === 0
                        ? nycCatalog.veryTall[seed % nycCatalog.veryTall.length]
                        : (roll === 2 ? nycCatalog.short[seed % nycCatalog.short.length] : nycCatalog.tall[seed % nycCatalog.tall.length]);
                    const s2 = nycCatalog.short[(seed + 1) % nycCatalog.short.length];
                    addTower({
                        x: col.x1 + bw * 0.28,
                        z: cz - bd * 0.12,
                        w: bw * 0.42,
                        d: bd * 0.52,
                        h: pickHeight(s1, seed + 5),
                        archetype: s1.archetype,
                        facade: s1.facade,
                        front: 'x-',
                        helipad: !!s1.helipad,
                        accent: s1.accent,
                        castShadow: nearPlaza
                    });
                    addTower({
                        x: col.x1 + bw * 0.72,
                        z: cz + bd * 0.18,
                        w: bw * 0.40,
                        d: bd * 0.46,
                        h: pickHeight(s2, seed + 13),
                        archetype: s2.archetype,
                        facade: s2.facade,
                        front: 'x+',
                        helipad: false,
                        accent: s2.accent,
                        castShadow: nearPlaza
                    });
                } else {
                    // East River Harbor District: Shorter stepped waterfront shops, terraces & occasional mid-tall glass condo
                    const s1 = (ri % 2 === 0)
                        ? nycCatalog.tall[seed % nycCatalog.tall.length]
                        : nycCatalog.short[seed % nycCatalog.short.length];
                    const s2 = nycCatalog.short[(seed + 2) % nycCatalog.short.length];
                    addTower({
                        x: cx,
                        z: cz - bd * 0.16,
                        w: bw * 0.74,
                        d: bd * 0.42,
                        h: Math.min(68, pickHeight(s1, seed + 7)),
                        archetype: s1.archetype,
                        facade: s1.facade,
                        front: 'x+',
                        helipad: !!s1.helipad,
                        accent: s1.accent,
                        castShadow: nearPlaza
                    });
                    addTower({
                        x: cx,
                        z: cz + bd * 0.22,
                        w: bw * 0.68,
                        d: bd * 0.34,
                        h: pickHeight(s2, seed + 17),
                        archetype: s2.archetype,
                        facade: s2.facade,
                        front: 'z+',
                        helipad: false,
                        accent: s2.accent,
                        castShadow: nearPlaza
                    });
                }
            }
        }

        // Central Spine North & South of Stark Tower & Central Park (contrast Very Tall supertalls & Short NYC Brownstones)
        [
            { z1: -230, z2: -168 },
            { z1: -152, z2: -92 },
            { z1: 92, z2: 152 },
            { z1: 168, z2: 230 }
        ].forEach((row, idx) => {
            const cz = (row.z1 + row.z2) / 2;
            const bd = row.z2 - row.z1;
            sidewalkPads.push({ x: 0, z: cz, w: 66, d: bd });
            const sA = idx === 0
                ? nycCatalog.veryTall[idx % nycCatalog.veryTall.length]
                : nycCatalog.tall[(idx + 1) % nycCatalog.tall.length];
            const sB = nycCatalog.tall[(idx + 2) % nycCatalog.tall.length];
            addTower({
                x: -16, z: cz, w: 25, d: 38,
                h: pickHeight(sA, idx * 23 + 3),
                archetype: sA.archetype, facade: sA.facade, front: 'x-',
                helipad: !!sA.helipad, accent: sA.accent, castShadow: true
            });
            addTower({
                x: +16, z: cz, w: 25, d: 38,
                h: pickHeight(sB, idx * 29 + 7),
                archetype: sB.archetype, facade: sB.facade, front: 'x+',
                helipad: !!sB.helipad, accent: sB.accent, castShadow: true
            });
        });

        // Stark Plaza Sidewalk Pad (clean plaza concrete with cutout matching V3 Tower B1 footprint)
        sidewalkPads.push({
            x: 0, z: -42, w: 66, d: 66,
            cutouts: [
                { minX: -22.2, maxX: 22.2, minZ: -48.8, maxZ: -23.2 }
            ]
        });

        const props = [
            { model: 'assets/props/tree-high.glb', x: -24, z: 18, scale: 2.3 },
            { model: 'assets/props/tree-large.glb', x: 24, z: 18, scale: 8.6 },
            { model: 'assets/props/tree-high-round.glb', x: -24, z: 66, scale: 2.4 },
            { model: 'assets/props/tree-high.glb', x: 24, z: 66, scale: 2.3 },
            { model: 'assets/props/tree-crooked.glb', x: -16, z: 42, scale: 2.4 },
            { model: 'assets/props/tree-large.glb', x: 16, z: 42, scale: 8.5 },
            { model: 'assets/props/tree-high.glb', x: 174, z: -120, scale: 2.3 },
            { model: 'assets/props/tree-high-round.glb', x: 174, z: -40, scale: 2.4 },
            { model: 'assets/props/tree-high.glb', x: 174, z: 40, scale: 2.3 },
            { model: 'assets/props/tree-high-round.glb', x: 174, z: 120, scale: 2.4 },
            { model: 'assets/props/tree-high.glb', x: 174, z: 200, scale: 2.3 }
        ];

        const parked_vehicles = [
            { id: 1, name: 'Stark Garage Roadster', model_file: 'assets/vehicles/frota_brigadeiro.glb', x: -25, y: 0.05, z: -6.4, rotation: -90 },
            { id: 2, name: 'S.H.I.E.L.D. Cruiser', model_file: 'assets/vehicles/frota_agata.glb', x: 25, y: 0.05, z: 6.4, rotation: 90 },
            { id: 3, name: 'NYC Yellow Cab', model_file: 'assets/vehicles/frota_granito.glb', x: 36.2, y: 0.05, z: 28, rotation: 0 },
            { id: 4, name: 'Harbor Patrol 4x4', model_file: 'assets/vehicles/frota_atoleiro.glb', x: 160.2, y: 0.05, z: 36, rotation: 180 }
        ];

        return {
            version: '5.0-nyc-interactive-stark',
            theme: 'avengers_metro',
            spawns: {
                // Hero stands on Stark Plaza looking North (-Z) straight toward Stark Tower's motorized entrance & 149.2m spire!
                player: { x: 0, y: 0.16, z: 10, yaw: Math.PI, label: 'Stark Plaza — Interactive Avengers Tower' }
            },
            starkTower: {
                x: 0,
                y: 0,
                z: -36,
                scale: 0.72,
                rotY: 0
            },
            parkPlaza: { x: 0, z: 42, w: 66, d: 66 },
            sidewalkPads,
            intersections,
            roads,
            skyscrapers,
            glbBuildings: [],
            props,
            parked_vehicles,
            districts: [
                { id: 'stark_plaza', name: 'Interactive Stark Tower & Central Park', bounds: [-42, -84, 42, 84], color: '#38bdf8' },
                { id: 'midtown_nyc', name: 'Midtown Manhattan Skyline', bounds: [-200, -250, 158, 250], color: '#f59e0b' },
                { id: 'fort_stark_base', name: 'Fort Stark Military Base & Airfield', bounds: [-420, -140, -210, 140], color: '#22c55e' },
                { id: 'bayfront_harbor', name: 'East River Waterfront & Pier', bounds: [158, -300, 260, 300], color: '#0284c7' }
            ]
        };
    }

    global.AVENGERS_METRO_DATA = createAvengersMetroData();
})(window);
