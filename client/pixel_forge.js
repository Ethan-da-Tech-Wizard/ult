// ==============================================================================
// Program: pixel_forge.js
// Programmer: Ethan-da-Tech-Wizard
// Purpose: Cleanroom 16-bit procedural tile atlas and sprite engine for 'ult' (The Sacred Tech).
//          Generates textured 32x32 tiles across 4 distinct biomes (Town, Interior, Overworld, Cave),
//          4-directional 32x32 animated character walk cycles, and 64x64 shopkeeper portrait busts.
//          100% cleanroom procedural rasterizer using public domain DB32 harmonized color palette.
// ==============================================================================

(function() {
    'use strict';

    // DawnBringer 32 (DB32) Public Domain Palette
    const DB32 = {
        black: '#000000', darkNavy: '#222034', deepPurple: '#45283c', darkBrown: '#663931',
        brown: '#8f563b', ochre: '#df7126', peach: '#d9a066', beige: '#eec39a',
        darkYellow: '#fbf236', lime: '#99e550', green: '#6abe30', darkGreen: '#37946e',
        deepGreen: '#4b692f', shadowGreen: '#524b24', darkBlue: '#323c39', navy: '#3f3f74',
        midBlue: '#306082', skyBlue: '#4682b4', cyan: '#76428a', purple: '#ac3232',
        lightCyan: '#639bff', paleBlue: '#5fcde4', iceWhite: '#cbdbfc', white: '#ffffff',
        lightGray: '#9badb7', midGray: '#847e87', darkGray: '#696a6a', slate: '#595652',
        red: '#d95763', crimson: '#d77bba', violet: '#76428a'
    };

    const TILE_SIZE = 32;

    function createOffscreenCanvas(width, height) {
        if (typeof document !== 'undefined') {
            const c = document.createElement('canvas');
            c.width = width;
            c.height = height;
            return c;
        }
        // Headless Node mock
        return {
            width, height,
            getContext: () => ({
                fillStyle: '', strokeStyle: '', lineWidth: 1,
                fillRect: () => {}, strokeRect: () => {}, clearRect: () => {},
                beginPath: () => {}, moveTo: () => {}, lineTo: () => {}, stroke: () => {}, fill: () => {},
                arc: () => {}, drawImage: () => {}
            })
        };
    }

    const tileCache = {};
    const spriteCache = {};
    const portraitCache = {};
    let customPlayerSprites = null;

    // Pseudo-random deterministic hash for organic texture noise
    function noise(x, y, seed = 42) {
        let n = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453;
        return n - Math.floor(n);
    }

    // --- PROCEDURAL TILE GENERATORS ---

    function generateOverworldFloor(ctx) {
        ctx.fillStyle = '#2d6a4f';
        ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
        for (let y = 0; y < TILE_SIZE; y += 2) {
            for (let x = 0; x < TILE_SIZE; x += 2) {
                const val = noise(x, y, 101);
                if (val > 0.8) {
                    ctx.fillStyle = '#52b788';
                    ctx.fillRect(x, y, 2, 2);
                } else if (val > 0.6) {
                    ctx.fillStyle = '#40916c';
                    ctx.fillRect(x, y, 2, 2);
                } else if (val < 0.15) {
                    ctx.fillStyle = '#1b4332';
                    ctx.fillRect(x, y, 2, 2);
                }
            }
        }
        // Random grass blade tufts
        ctx.fillStyle = '#74c69d';
        ctx.fillRect(8, 10, 2, 6);
        ctx.fillRect(6, 12, 2, 4);
        ctx.fillRect(22, 18, 2, 6);
        ctx.fillRect(24, 20, 2, 4);
        // Little yellow wild flower
        ctx.fillStyle = '#fbf236';
        ctx.fillRect(14, 22, 2, 2);
    }

    function generateOverworldWall(ctx) {
        ctx.fillStyle = '#495057';
        ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
        // Crag rock layering
        ctx.fillStyle = '#343a40';
        ctx.fillRect(0, 0, TILE_SIZE, 4);
        ctx.fillRect(0, 16, TILE_SIZE, 3);
        ctx.fillRect(14, 4, 3, 12);
        ctx.fillRect(28, 4, 3, 12);
        ctx.fillStyle = '#6c757d';
        ctx.fillRect(0, 4, TILE_SIZE, 2);
        ctx.fillRect(0, 19, TILE_SIZE, 2);
        // Cracks and moss highlights
        ctx.fillStyle = '#2d6a4f';
        ctx.fillRect(4, 26, 6, 4);
        ctx.fillRect(18, 10, 5, 3);
    }

    function generateTownFloor(ctx) {
        // Cobblestone paving
        ctx.fillStyle = '#6c757d';
        ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
        const stoneW = 10, stoneH = 6;
        for (let row = 0; row < TILE_SIZE; row += stoneH) {
            const shift = (Math.floor(row / stoneH) % 2) * (stoneW / 2);
            for (let col = -stoneW; col < TILE_SIZE + stoneW; col += stoneW) {
                const x = col + shift;
                const y = row;
                // Mortar boundary
                ctx.fillStyle = '#343a40';
                ctx.strokeRect(x, y, stoneW, stoneH);
                // Highlight on top-left of each stone
                ctx.fillStyle = '#adb5bd';
                ctx.fillRect(x + 1, y + 1, stoneW - 2, 1);
                ctx.fillRect(x + 1, y + 1, 1, stoneH - 2);
                // Shadow on bottom-right
                ctx.fillStyle = '#495057';
                ctx.fillRect(x + stoneW - 2, y + 1, 1, stoneH - 2);
                ctx.fillRect(x + 1, y + stoneH - 2, stoneW - 2, 1);
            }
        }
    }

    function generateTownWall(ctx) {
        // Hewn timber and stone fortress wall
        ctx.fillStyle = '#4a2810'; // Timber frame
        ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
        // Stone blocks inside wood frame
        ctx.fillStyle = '#8d99ae';
        ctx.fillRect(4, 4, 11, 11);
        ctx.fillRect(17, 4, 11, 11);
        ctx.fillRect(4, 17, 11, 11);
        ctx.fillRect(17, 17, 11, 11);
        // Slate roof trim on top
        ctx.fillStyle = '#2b2d42';
        ctx.fillRect(0, 0, TILE_SIZE, 4);
        ctx.fillStyle = '#edf2f4';
        ctx.fillRect(0, 4, TILE_SIZE, 1);
    }

    function generateCaveFloor(ctx) {
        // Dark subterranean basalt floor with cracks
        ctx.fillStyle = '#1a1a24';
        ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
        for (let y = 0; y < TILE_SIZE; y += 2) {
            for (let x = 0; x < TILE_SIZE; x += 2) {
                const val = noise(x, y, 777);
                if (val > 0.85) {
                    ctx.fillStyle = '#2c2b3d';
                    ctx.fillRect(x, y, 2, 2);
                } else if (val < 0.12) {
                    ctx.fillStyle = '#0f0e17';
                    ctx.fillRect(x, y, 2, 2);
                }
            }
        }
        // Glowing cyan crystal vein
        ctx.fillStyle = '#48cae4';
        ctx.fillRect(12, 14, 2, 2);
        ctx.fillRect(14, 16, 2, 3);
        ctx.fillRect(16, 18, 3, 2);
    }

    function generateCaveWall(ctx) {
        // Jagged cavern rock wall
        ctx.fillStyle = '#161a1d';
        ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = '#0b090a';
        ctx.fillRect(0, 0, TILE_SIZE, 6);
        ctx.fillStyle = '#2f3e46';
        ctx.fillRect(2, 6, 12, 10);
        ctx.fillRect(16, 8, 14, 9);
        ctx.fillRect(4, 18, 24, 10);
        // Highlights
        ctx.fillStyle = '#52796f';
        ctx.fillRect(2, 6, 12, 2);
        ctx.fillRect(16, 8, 14, 2);
        ctx.fillRect(4, 18, 24, 2);
    }

    function generateInteriorFloor(ctx) {
        // Parquet polished wood planks with crimson carpet strip
        ctx.fillStyle = '#854d0e';
        ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
        for (let y = 0; y < TILE_SIZE; y += 8) {
            ctx.fillStyle = '#5c330a';
            ctx.fillRect(0, y, TILE_SIZE, 1);
            for (let x = (y % 16 === 0 ? 0 : 8); x < TILE_SIZE; x += 16) {
                ctx.fillStyle = '#5c330a';
                ctx.fillRect(x, y, 1, 8);
            }
        }
        // Subtle wood grain highlights
        ctx.fillStyle = '#a16207';
        ctx.fillRect(2, 2, 12, 1);
        ctx.fillRect(18, 10, 10, 1);
        ctx.fillRect(4, 18, 8, 1);
        ctx.fillRect(16, 26, 12, 1);
    }

    function generateInteriorWall(ctx) {
        // Bookshelf and mahogany paneling
        ctx.fillStyle = '#451a03';
        ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
        // Shelf recesses
        ctx.fillStyle = '#1c0a00';
        ctx.fillRect(2, 4, 28, 10);
        ctx.fillRect(2, 16, 28, 12);
        // Books (various DB32 colors)
        const bookColors = ['#d95763', '#4682b4', '#6abe30', '#fbf236', '#ac3232', '#639bff'];
        let bx = 4;
        while (bx < 28) {
            const bWidth = 2 + Math.floor(noise(bx, 4) * 2);
            ctx.fillStyle = bookColors[Math.floor(noise(bx, 1) * bookColors.length)];
            ctx.fillRect(bx, 6, bWidth, 8);
            bx += bWidth + 1;
        }
        bx = 4;
        while (bx < 28) {
            const bWidth = 2 + Math.floor(noise(bx, 16) * 2);
            ctx.fillStyle = bookColors[Math.floor(noise(bx, 7) * bookColors.length)];
            ctx.fillRect(bx, 18, bWidth, 10);
            bx += bWidth + 1;
        }
    }

    function generateWaterTile(ctx, animFrame = 0) {
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
        // Animated wave ripples
        const offset = (animFrame % 4) * 4;
        ctx.fillStyle = '#38bdf8';
        for (let row = 4; row < TILE_SIZE; row += 8) {
            const y = row;
            const x = (offset + row * 2) % TILE_SIZE;
            ctx.fillRect(x, y, 6, 2);
            ctx.fillRect((x + 16) % TILE_SIZE, y, 5, 2);
        }
        // White foam crests
        ctx.fillStyle = '#ffffff';
        ctx.fillRect((offset + 6) % TILE_SIZE, 12, 3, 1);
        ctx.fillRect((offset + 22) % TILE_SIZE, 20, 3, 1);
    }

    function generatePortalTile(ctx, animFrame = 0) {
        // Swirling magical purple portal
        ctx.fillStyle = '#180828';
        ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
        const radius = 12 + Math.sin(animFrame * 0.8) * 2;
        ctx.fillStyle = '#7c3aed';
        ctx.beginPath();
        ctx.arc(16, 16, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#c084fc';
        ctx.beginPath();
        ctx.arc(16, 16, radius * 0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(16, 16, radius * 0.3, 0, Math.PI * 2);
        ctx.fill();
    }

    function generateAltarTile(ctx) {
        // Golden terminal monolith
        ctx.fillStyle = '#78350f';
        ctx.fillRect(4, 4, 24, 24);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(6, 6, 20, 20);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(8, 8, 16, 16);
        // Glowing green phosphor screen
        ctx.fillStyle = '#052e16';
        ctx.fillRect(10, 10, 12, 10);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(12, 12, 8, 2);
        ctx.fillRect(12, 15, 5, 2);
    }

    function generateChestTile(ctx, opened = false) {
        ctx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
        if (!opened) {
            // Closed chest
            ctx.fillStyle = '#78350f'; // Dark wood
            ctx.fillRect(6, 10, 20, 16);
            ctx.fillStyle = '#b45309'; // Body
            ctx.fillRect(7, 11, 18, 14);
            ctx.fillStyle = '#fbbf24'; // Brass banding
            ctx.fillRect(6, 10, 20, 3);
            ctx.fillRect(9, 10, 3, 16);
            ctx.fillRect(20, 10, 3, 16);
            // Keyhole latch
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(15, 17, 2, 4);
        } else {
            // Opened chest
            ctx.fillStyle = '#451a03';
            ctx.fillRect(6, 14, 20, 12);
            ctx.fillStyle = '#1e293b'; // Dark interior
            ctx.fillRect(8, 14, 16, 6);
            ctx.fillStyle = '#fbbf24'; // Open lid angled up
            ctx.fillRect(6, 7, 20, 5);
        }
    }

    // --- 4-DIRECTIONAL 32x32 CHARACTER SPRITE GENERATOR ---

    // Harmonized DB32 color palettes for all 4 party member archetypes
    const PARTY_PALETTES = [
        // 0: Optimizer (Silicon Automaton / Kernel Knight)
        { skin: '#fed7aa', cape: '#4338ca', armor: '#94a3b8', visor: '#38bdf8', boot: '#334155', hair: '#d97706', belt: '#64748b' },
        // 1: Architect (Data Architect / Carbon Sentinel)
        { skin: '#d9a066', cape: '#059669', armor: '#334155', visor: '#10b981', boot: '#1e293b', hair: '#94a3b8', belt: '#475569' },
        // 2: Orchestrator (Compiler Elf / Mystic Wizard)
        { skin: '#fde047', cape: '#b91c1c', armor: '#7f1d1d', visor: '#fbbf24', boot: '#451a03', hair: '#fef08a', belt: '#d97706' },
        // 3: PromptEng (Neuron Cyborg / Void Scout)
        { skin: '#c4b5fd', cape: '#6b21a8', armor: '#3b0764', visor: '#a855f7', boot: '#1e1b4b', hair: '#06b6d4', belt: '#9333ea' }
    ];

    function generatePlayerSprite(facing, frame, partyIndex = 0) {
        const canvas = createOffscreenCanvas(TILE_SIZE, TILE_SIZE);
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);

        const pal = PARTY_PALETTES[partyIndex % PARTY_PALETTES.length] || PARTY_PALETTES[0];
        const skinColor = pal.skin;
        const capeColor = pal.cape;
        const armorColor = pal.armor;
        const visorColor = pal.visor;
        const bootColor = pal.boot;
        const hairColor = pal.hair;

        // Bob up and down slightly on walk steps
        const bob = (frame === 1 || frame === 3) ? 1 : 0;
        const legShift = (frame === 1) ? -2 : (frame === 3) ? 2 : 0;

        if (facing === 'down') {
            // Caped Pilgrim / Kernel-Knight facing front
            // Cape back
            ctx.fillStyle = capeColor;
            ctx.fillRect(8, 10 + bob, 16, 14);

            // Legs / Boots
            ctx.fillStyle = bootColor;
            ctx.fillRect(10 + legShift, 24, 4, 6);
            ctx.fillRect(18 - legShift, 24, 4, 6);

            // Armor Torso
            ctx.fillStyle = armorColor;
            ctx.fillRect(10, 12 + bob, 12, 12);
            ctx.fillStyle = pal.belt || '#64748b';
            ctx.fillRect(10, 22 + bob, 12, 2); // Belt

            // Arms
            ctx.fillStyle = skinColor;
            ctx.fillRect(7, 14 + bob - legShift, 3, 7);
            ctx.fillRect(22, 14 + bob + legShift, 3, 7);

            // Head / Helmet
            ctx.fillStyle = armorColor;
            ctx.fillRect(10, 4 + bob, 12, 9);
            // Visor slit
            ctx.fillStyle = visorColor;
            ctx.fillRect(12, 8 + bob, 8, 3);
            // Crest
            ctx.fillStyle = hairColor;
            ctx.fillRect(14, 1 + bob, 4, 3);

        } else if (facing === 'up') {
            // Facing away
            ctx.fillStyle = bootColor;
            ctx.fillRect(10 + legShift, 24, 4, 6);
            ctx.fillRect(18 - legShift, 24, 4, 6);

            // Cape covers full back
            ctx.fillStyle = capeColor;
            ctx.fillRect(8, 10 + bob, 16, 14);
            ctx.fillStyle = pal.belt || '#312e81';
            ctx.fillRect(10, 12 + bob, 12, 12);

            // Helmet back
            ctx.fillStyle = armorColor;
            ctx.fillRect(10, 4 + bob, 12, 9);
            ctx.fillStyle = hairColor;
            ctx.fillRect(14, 1 + bob, 4, 5);

            // Hands swing
            ctx.fillStyle = armorColor;
            ctx.fillRect(7, 13 + bob + legShift, 3, 6);
            ctx.fillRect(22, 13 + bob - legShift, 3, 6);

        } else if (facing === 'left') {
            // Facing Left Profile
            ctx.fillStyle = bootColor;
            ctx.fillRect(12 + legShift, 24, 4, 6);
            ctx.fillRect(16 - legShift, 24, 4, 6);

            // Cape side
            ctx.fillStyle = capeColor;
            ctx.fillRect(16, 11 + bob, 6, 13);

            // Torso
            ctx.fillStyle = armorColor;
            ctx.fillRect(11, 12 + bob, 9, 12);

            // Arm / Shield
            ctx.fillStyle = pal.belt || '#e2e8f0';
            ctx.fillRect(9, 14 + bob + legShift, 5, 8);

            // Head
            ctx.fillStyle = armorColor;
            ctx.fillRect(10, 4 + bob, 10, 9);
            ctx.fillStyle = visorColor;
            ctx.fillRect(8, 8 + bob, 4, 3);
            ctx.fillStyle = hairColor;
            ctx.fillRect(12, 1 + bob, 4, 3);

        } else if (facing === 'right') {
            // Facing Right Profile
            ctx.fillStyle = bootColor;
            ctx.fillRect(12 - legShift, 24, 4, 6);
            ctx.fillRect(16 + legShift, 24, 4, 6);

            // Cape side
            ctx.fillStyle = capeColor;
            ctx.fillRect(10, 11 + bob, 6, 13);

            // Torso
            ctx.fillStyle = armorColor;
            ctx.fillRect(12, 12 + bob, 9, 12);

            // Sword / Arm
            ctx.fillStyle = pal.belt || '#cbd5e1';
            ctx.fillRect(18, 14 + bob - legShift, 5, 8);

            // Head
            ctx.fillStyle = armorColor;
            ctx.fillRect(12, 4 + bob, 10, 9);
            ctx.fillStyle = visorColor;
            ctx.fillRect(20, 8 + bob, 4, 3);
            ctx.fillStyle = hairColor;
            ctx.fillRect(16, 1 + bob, 4, 3);
        }

        return canvas;
    }

    // --- 64x64 SHOPKEEPER PORTRAITS ---

    function generateShopkeeperPortrait(role = "smith") {
        const canvas = createOffscreenCanvas(64, 64);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#1e1b4b'; // Background frame
        ctx.fillRect(0, 0, 64, 64);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.strokeRect(2, 2, 60, 60);

        if (role === "smith") {
            // Compiler Smith: Bearded master with welding goggles
            ctx.fillStyle = '#78350f'; // Leather apron
            ctx.fillRect(14, 42, 36, 20);
            ctx.fillStyle = '#fed7aa'; // Neck & face
            ctx.fillRect(26, 36, 12, 8);
            ctx.fillRect(20, 16, 24, 22);
            // Thick beard
            ctx.fillStyle = '#451a03';
            ctx.fillRect(18, 28, 28, 14);
            ctx.fillRect(22, 40, 20, 6);
            // Goggles
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(18, 20, 28, 7);
            ctx.fillStyle = '#38bdf8'; // Glowing blue lenses
            ctx.fillRect(22, 21, 8, 5);
            ctx.fillRect(34, 21, 8, 5);
            // Cap
            ctx.fillStyle = '#334155';
            ctx.fillRect(18, 12, 28, 6);
        } else {
            // Scribe Cassia: Scholar with spectacles and hood
            ctx.fillStyle = '#312e81'; // Robes
            ctx.fillRect(14, 40, 36, 22);
            ctx.fillStyle = '#fed7aa'; // Face
            ctx.fillRect(22, 18, 20, 22);
            // Hood
            ctx.fillStyle = '#4338ca';
            ctx.fillRect(18, 12, 28, 8);
            ctx.fillRect(18, 18, 5, 22);
            ctx.fillRect(41, 18, 5, 22);
            // Spectacles
            ctx.fillStyle = '#d97706';
            ctx.strokeRect(25, 24, 6, 6);
            ctx.strokeRect(33, 24, 6, 6);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(27, 26, 2, 2);
            ctx.fillRect(35, 26, 2, 2);
        }

        return canvas;
    }

    // --- PUBLIC API ---

    const PixelForge = {
        init() {
            // Pre-bake all static biome tiles into offscreen buffers
            const biomes = ['overworld', 'town', 'cave', 'interior'];
            biomes.forEach(biome => {
                tileCache[`${biome}_floor`] = createOffscreenCanvas(TILE_SIZE, TILE_SIZE);
                tileCache[`${biome}_wall`] = createOffscreenCanvas(TILE_SIZE, TILE_SIZE);

                const fCtx = tileCache[`${biome}_floor`].getContext('2d');
                const wCtx = tileCache[`${biome}_wall`].getContext('2d');

                if (biome === 'town') {
                    generateTownFloor(fCtx);
                    generateTownWall(wCtx);
                } else if (biome === 'interior') {
                    generateInteriorFloor(fCtx);
                    generateInteriorWall(wCtx);
                } else if (biome === 'cave') {
                    generateCaveFloor(fCtx);
                    generateCaveWall(wCtx);
                } else {
                    generateOverworldFloor(fCtx);
                    generateOverworldWall(wCtx);
                }
            });

            // Animated water frames (4 frames)
            for (let f = 0; f < 4; f++) {
                tileCache[`water_${f}`] = createOffscreenCanvas(TILE_SIZE, TILE_SIZE);
                generateWaterTile(tileCache[`water_${f}`].getContext('2d'), f);
                tileCache[`portal_${f}`] = createOffscreenCanvas(TILE_SIZE, TILE_SIZE);
                generatePortalTile(tileCache[`portal_${f}`].getContext('2d'), f);
            }

            // Altar and Chest
            tileCache['altar'] = createOffscreenCanvas(TILE_SIZE, TILE_SIZE);
            generateAltarTile(tileCache['altar'].getContext('2d'));
            tileCache['chest_closed'] = createOffscreenCanvas(TILE_SIZE, TILE_SIZE);
            generateChestTile(tileCache['chest_closed'].getContext('2d'), false);
            tileCache['chest_opened'] = createOffscreenCanvas(TILE_SIZE, TILE_SIZE);
            generateChestTile(tileCache['chest_opened'].getContext('2d'), true);

            // Pre-bake 4-directional player walk cycles for all 4 party archetypes
            ['down', 'up', 'left', 'right'].forEach(dir => {
                for (let f = 0; f < 4; f++) {
                    for (let p = 0; p < 4; p++) {
                        spriteCache[`player_${dir}_${f}_${p}`] = generatePlayerSprite(dir, f, p);
                    }
                    spriteCache[`player_${dir}_${f}`] = spriteCache[`player_${dir}_${f}_0`];
                }
            });

            // Pre-bake portraits
            portraitCache['smith'] = generateShopkeeperPortrait('smith');
            portraitCache['cassia'] = generateShopkeeperPortrait('cassia');
        },

        getTile(biome, tileId, animFrame = 0, isOpened = false) {
            if (tileId === 0) return tileCache[`${biome}_floor`] || tileCache['overworld_floor'];
            if (tileId === 1) return tileCache[`${biome}_wall`] || tileCache['overworld_wall'];
            if (tileId === 5) return tileCache[`water_${animFrame % 4}`];
            if (tileId === 6) return tileCache[`portal_${animFrame % 4}`];
            if (tileId === 4) return tileCache['altar'];
            if (tileId === 3) return isOpened ? tileCache['chest_opened'] : tileCache['chest_closed'];
            return tileCache[`${biome}_floor`] || tileCache['overworld_floor'];
        },

        setCustomPlayerSprite(frames) {
            customPlayerSprites = frames;
        },

        getCustomPlayerSprite() {
            return customPlayerSprites;
        },

        clearCustomPlayerSprite() {
            customPlayerSprites = null;
        },

        getPlayerSprite(facing = 'down', frame = 0, partyIndex = 0) {
            if (partyIndex === 0 && customPlayerSprites) {
                const key = `player_${facing}_${frame % 4}`;
                if (customPlayerSprites[key]) return customPlayerSprites[key];
                const shortKey = `${facing}_${frame % 4}`;
                if (customPlayerSprites[shortKey]) return customPlayerSprites[shortKey];
                if (customPlayerSprites['down_0']) return customPlayerSprites['down_0'];
                if (customPlayerSprites['player_down_0']) return customPlayerSprites['player_down_0'];
            }
            const key = `player_${facing}_${frame % 4}_${partyIndex % 4}`;
            return spriteCache[key] || spriteCache[`player_${facing}_${frame % 4}`] || spriteCache['player_down_0'];
        },

        getPortrait(role = 'smith') {
            return portraitCache[role] || portraitCache['smith'];
        }
    };

    if (typeof window !== 'undefined') {
        window.PixelForge = PixelForge;
        PixelForge.init();
    }
    if (typeof module !== 'undefined' && module.exports) {
        PixelForge.init();
        module.exports = PixelForge;
    }
})();
