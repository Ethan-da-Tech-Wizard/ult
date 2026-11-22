// ==============================================================================
// Program: sprite_studio.js
// Programmer: Ethan-da-Tech-Wizard & Antigravity
// Purpose: In-browser Pixel Art Sprite Studio & Archetype Procedural Randomizer
//          for 'ult' (The Sacred Tech). Features a 16x16 / 32x32 canvas editor,
//          DawnBringer 32 (DB32) palette picker, pencil/eraser/bucket/dropper/undo tools,
//          modular procedural archetype randomizer (skin, hair, armor, weapons, accessories),
//          4-directional walk cycle generator, and 1-click live game injection!
// ==============================================================================

(function() {
    'use strict';

    // DawnBringer 32 (DB32) Official Harmonized Palette
    const DB32_PALETTE = [
        { name: "Black", hex: "#000000" },
        { name: "Dark Navy", hex: "#222034" },
        { name: "Deep Purple", hex: "#45283c" },
        { name: "Dark Brown", hex: "#663931" },
        { name: "Brown", hex: "#8f563b" },
        { name: "Ochre / Rust", hex: "#df7126" },
        { name: "Peach / Tan", hex: "#d9a066" },
        { name: "Beige / Light Skin", hex: "#eec39a" },
        { name: "Dark Yellow / Gold", hex: "#fbf236" },
        { name: "Lime Green", hex: "#99e550" },
        { name: "Leaf Green", hex: "#6abe30" },
        { name: "Dark Green", hex: "#37946e" },
        { name: "Deep Forest", hex: "#4b692f" },
        { name: "Shadow Brown-Green", hex: "#524b24" },
        { name: "Dark Teal Slate", hex: "#323c39" },
        { name: "Navy Blue", hex: "#3f3f74" },
        { name: "Mid Steel Blue", hex: "#306082" },
        { name: "Sky Azure Blue", hex: "#4682b4" },
        { name: "Pale Cyan", hex: "#5fcde4" },
        { name: "Ice White / Pale Silver", hex: "#cbdbfc" },
        { name: "Pure White", hex: "#ffffff" },
        { name: "Light Slate Gray", hex: "#9badb7" },
        { name: "Mid Gray", hex: "#847e87" },
        { name: "Dark Charcoal Gray", hex: "#696a6a" },
        { name: "Slate Earth", hex: "#595652" },
        { name: "Violet / Plum", hex: "#76428a" },
        { name: "Royal Crimson", hex: "#ac3232" },
        { name: "Bright Red", hex: "#d95763" },
        { name: "Pink / Rose", hex: "#d77bba" },
        { name: "Olive Moss", hex: "#8f974a" },
        { name: "Bronze / Mustard", hex: "#8a6f30" },
        { name: "Neon Cyber Blue", hex: "#639bff" }
    ];

    // Helper: Create canvas for browser or headless Node mock
    function createOffscreen(width, height) {
        if (typeof document !== 'undefined') {
            const c = document.createElement('canvas');
            c.width = width;
            c.height = height;
            return c;
        }
        return {
            width, height,
            _pixels: Array(height).fill(null).map(() => Array(width).fill(null)),
            getContext: function() {
                const self = this;
                return {
                    fillStyle: '#000000',
                    fillRect: function(x, y, w, h) {
                        for (let dy = 0; dy < h; dy++) {
                            for (let dx = 0; dx < w; dx++) {
                                const px = Math.floor(x + dx);
                                const py = Math.floor(y + dy);
                                if (py >= 0 && py < self.height && px >= 0 && px < self.width) {
                                    self._pixels[py][px] = this.fillStyle;
                                }
                            }
                        }
                    },
                    clearRect: function(x, y, w, h) {
                        for (let dy = 0; dy < h; dy++) {
                            for (let dx = 0; dx < w; dx++) {
                                const px = Math.floor(x + dx);
                                const py = Math.floor(y + dy);
                                if (py >= 0 && py < self.height && px >= 0 && px < self.width) {
                                    self._pixels[py][px] = null;
                                }
                            }
                        }
                    },
                    drawImage: function() {}
                };
            },
            toDataURL: function() {
                return 'data:image/png;base64,mockPngData';
            }
        };
    }

    // ==============================================================================
    // CORE SPRITE MODEL
    // ==============================================================================

    class SpriteCanvas {
        constructor(size = 32) {
            this.size = size; // 16 or 32
            this.grid = this.createEmptyGrid(size);
            this.history = [];
            this.historyMax = 30;
            this.currentTool = 'pencil'; // pencil, eraser, bucket, dropper
            this.currentColor = '#eec39a'; // Default beige/peach
            this.showGrid = true;
            this.zoom = 1;
            this.isMouseDown = false;
            this.pushHistory();
        }

        createEmptyGrid(size) {
            const grid = [];
            for (let y = 0; y < size; y++) {
                grid.push(new Array(size).fill(null));
            }
            return grid;
        }

        setSize(newSize) {
            if (newSize !== 16 && newSize !== 32) return;
            if (this.size === newSize) return;

            const oldGrid = this.grid;
            const oldSize = this.size;
            this.size = newSize;
            this.grid = this.createEmptyGrid(newSize);

            // Resample / copy centered
            if (oldSize === 16 && newSize === 32) {
                // Upscale 2x
                for (let y = 0; y < 16; y++) {
                    for (let x = 0; x < 16; x++) {
                        const col = oldGrid[y][x];
                        if (col) {
                            this.grid[y * 2][x * 2] = col;
                            this.grid[y * 2 + 1][x * 2] = col;
                            this.grid[y * 2][x * 2 + 1] = col;
                            this.grid[y * 2 + 1][x * 2 + 1] = col;
                        }
                    }
                }
            } else if (oldSize === 32 && newSize === 16) {
                // Downsample 2x
                for (let y = 0; y < 16; y++) {
                    for (let x = 0; x < 16; x++) {
                        this.grid[y][x] = oldGrid[y * 2][x * 2];
                    }
                }
            }
            this.pushHistory();
        }

        getPixel(x, y) {
            if (x < 0 || x >= this.size || y < 0 || y >= this.size) return null;
            return this.grid[y][x];
        }

        setPixel(x, y, color) {
            if (x < 0 || x >= this.size || y < 0 || y >= this.size) return false;
            if (this.grid[y][x] === color) return false;
            this.grid[y][x] = color;
            return true;
        }

        clear() {
            this.grid = this.createEmptyGrid(this.size);
            this.pushHistory();
        }

        pushHistory() {
            // Push deep copy of grid
            const snapshot = this.grid.map(row => [...row]);
            this.history.push(snapshot);
            if (this.history.length > this.historyMax) {
                this.history.shift();
            }
        }

        undo() {
            if (this.history.length > 1) {
                this.history.pop(); // Remove current state
                const prev = this.history[this.history.length - 1];
                this.grid = prev.map(row => [...row]);
                return true;
            }
            return false;
        }

        // Flood Fill (Breadth-First Search)
        floodFill(startX, startY, targetColor) {
            if (startX < 0 || startX >= this.size || startY < 0 || startY >= this.size) return;
            const originalColor = this.grid[startY][startX];
            if (originalColor === targetColor) return;

            const queue = [[startX, startY]];
            const visited = new Uint8Array(this.size * this.size);

            while (queue.length > 0) {
                const [cx, cy] = queue.pop();
                const idx = cy * this.size + cx;
                if (visited[idx]) continue;
                visited[idx] = 1;

                if (this.grid[cy][cx] === originalColor) {
                    this.grid[cy][cx] = targetColor;

                    if (cx > 0) queue.push([cx - 1, cy]);
                    if (cx < this.size - 1) queue.push([cx + 1, cy]);
                    if (cy > 0) queue.push([cx, cy - 1]);
                    if (cy < this.size - 1) queue.push([cx, cy + 1]);
                }
            }
            this.pushHistory();
        }

        // Render current grid to an HTML5 canvas or offscreen buffer
        renderToCanvas(targetCanvas = null, scale = 1) {
            const canvas = targetCanvas || createOffscreen(this.size * scale, this.size * scale);
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            for (let y = 0; y < this.size; y++) {
                for (let x = 0; x < this.size; x++) {
                    const color = this.grid[y][x];
                    if (color) {
                        ctx.fillStyle = color;
                        ctx.fillRect(x * scale, y * scale, scale, scale);
                    }
                }
            }
            return canvas;
        }

        // Serialization
        serializeToHexArray() {
            return {
                version: 1,
                size: this.size,
                pixels: this.grid.map(row => [...row])
            };
        }

        serializeToCompactJson() {
            return JSON.stringify(this.serializeToHexArray());
        }

        loadFromHexArray(data) {
            if (!data || !data.pixels || !Array.isArray(data.pixels)) return false;
            const newSize = data.size || data.pixels.length;
            this.size = newSize;
            this.grid = data.pixels.map(row => [...row]);
            this.pushHistory();
            return true;
        }

        loadFromJson(jsonString) {
            try {
                const data = JSON.parse(jsonString);
                return this.loadFromHexArray(data);
            } catch (e) {
                return false;
            }
        }
    }

    // ==============================================================================
    // PROCEDURAL ARCHETYPE TEMPLATES
    // ==============================================================================

    const ARCHETYPES = {
        // Base Skin & Stances
        stances: {
            human: {
                id: 'human',
                name: 'Human Pioneer',
                skinColor: '#eec39a', // DB32 beige
                skinShadow: '#d9a066', // DB32 peach
                eyeColor: '#222034',
                render(grid, size) {
                    // Head: oval 12x10 centered around x=16, y=6
                    fillRect(grid, 11, 4, 10, 9, this.skinColor);
                    fillRect(grid, 10, 6, 12, 6, this.skinColor);
                    // Eyes
                    setPixel(grid, 13, 8, this.eyeColor);
                    setPixel(grid, 18, 8, this.eyeColor);
                    // Neck & Torso base
                    fillRect(grid, 14, 13, 4, 3, this.skinShadow);
                    fillRect(grid, 11, 15, 10, 9, this.skinColor);
                    // Arms
                    fillRect(grid, 8, 16, 3, 7, this.skinColor);
                    fillRect(grid, 21, 16, 3, 7, this.skinColor);
                    // Legs
                    fillRect(grid, 11, 24, 4, 6, '#334155'); // default boot
                    fillRect(grid, 17, 24, 4, 6, '#334155');
                }
            },
            elf: {
                id: 'elf',
                name: 'Compiler Elf',
                skinColor: '#cbdbfc', // Pale porcelain
                skinShadow: '#9badb7',
                eyeColor: '#5fcde4', // Glowing cyan eyes
                render(grid, size) {
                    // Head: slender 10x10 centered at x=16, y=5
                    fillRect(grid, 12, 4, 8, 9, this.skinColor);
                    fillRect(grid, 11, 6, 10, 6, this.skinColor);
                    // Arched pointed ears!
                    setPixel(grid, 9, 6, this.skinColor);
                    setPixel(grid, 8, 5, this.skinColor);
                    setPixel(grid, 22, 6, this.skinColor);
                    setPixel(grid, 23, 5, this.skinColor);
                    // Glowing cyan eyes
                    setPixel(grid, 13, 7, this.eyeColor);
                    setPixel(grid, 18, 7, this.eyeColor);
                    // Slender neck & torso
                    fillRect(grid, 14, 13, 4, 3, this.skinShadow);
                    fillRect(grid, 12, 15, 8, 9, this.skinColor);
                    // Slender agile arms
                    fillRect(grid, 9, 16, 3, 8, this.skinColor);
                    fillRect(grid, 20, 16, 3, 8, this.skinColor);
                    // Agile boots
                    fillRect(grid, 12, 24, 3, 7, '#3f3f74');
                    fillRect(grid, 17, 24, 3, 7, '#3f3f74');
                }
            },
            automaton: {
                id: 'automaton',
                name: 'Silicon Automaton',
                skinColor: '#d9a066', // Bronze brass chassis
                skinShadow: '#8f563b',
                eyeColor: '#639bff', // Glowing central ocular lens
                render(grid, size) {
                    // Metallic rectangular chassis head
                    fillRect(grid, 10, 4, 12, 9, this.skinColor);
                    drawRectOutline(grid, 10, 4, 12, 9, '#8f563b');
                    // Rivets
                    setPixel(grid, 11, 5, '#fbf236');
                    setPixel(grid, 20, 5, '#fbf236');
                    // Ocular visor lens
                    fillRect(grid, 13, 7, 6, 3, '#222034');
                    fillRect(grid, 14, 8, 4, 1, this.eyeColor);
                    setPixel(grid, 15, 8, '#ffffff');
                    // Hydraulic neck
                    fillRect(grid, 14, 13, 4, 3, '#696a6a');
                    // Torso chassis
                    fillRect(grid, 10, 15, 12, 9, this.skinColor);
                    drawRectOutline(grid, 10, 15, 12, 9, this.skinShadow);
                    // Glowing power core
                    fillRect(grid, 14, 18, 4, 3, '#639bff');
                    setPixel(grid, 15, 19, '#ffffff');
                    // Jointed arms
                    fillRect(grid, 7, 16, 3, 7, this.skinShadow);
                    fillRect(grid, 22, 16, 3, 7, this.skinShadow);
                    // Piston legs
                    fillRect(grid, 11, 24, 4, 6, '#696a6a');
                    fillRect(grid, 17, 24, 4, 6, '#696a6a');
                }
            },
            cyborg: {
                id: 'cyborg',
                name: 'Neuron Cyborg',
                skinColor: '#8f563b', // Warm carbon skin
                skinShadow: '#663931',
                eyeColor: '#5fcde4', // Neon cyber-optic
                render(grid, size) {
                    // Split head: Left side organic, Right side titanium cyberware
                    fillRect(grid, 11, 4, 5, 9, this.skinColor);
                    fillRect(grid, 16, 4, 5, 9, '#9badb7'); // Titanium
                    // Left natural eye, Right glowing HUD optic
                    setPixel(grid, 13, 8, '#222034');
                    fillRect(grid, 17, 7, 3, 3, '#222034');
                    setPixel(grid, 18, 8, this.eyeColor);
                    // Cyber conduit across temple
                    setPixel(grid, 19, 5, '#5fcde4');
                    setPixel(grid, 20, 6, '#5fcde4');
                    // Torso: Carbon chest with cybernetic exo-plate
                    fillRect(grid, 11, 15, 5, 9, this.skinColor);
                    fillRect(grid, 16, 15, 5, 9, '#9badb7');
                    fillRect(grid, 17, 18, 3, 2, '#38bdf8'); // Bio-monitor
                    // Left arm organic, right arm bionic chrome
                    fillRect(grid, 8, 16, 3, 7, this.skinColor);
                    fillRect(grid, 21, 16, 3, 7, '#9badb7');
                    setPixel(grid, 22, 19, '#5fcde4'); // Arm circuit
                    // Combat greaves
                    fillRect(grid, 11, 24, 4, 6, '#323c39');
                    fillRect(grid, 17, 24, 4, 6, '#323c39');
                }
            }
        },

        // Hairstyles & Helms
        helms: {
            knight_visor: {
                id: 'knight_visor',
                name: 'Knight Visor',
                render(grid, size) {
                    // Steel helmet shell
                    fillRect(grid, 10, 2, 12, 11, '#9badb7');
                    drawRectOutline(grid, 10, 2, 12, 11, '#696a6a');
                    // Crimson feather crest
                    fillRect(grid, 14, 0, 4, 3, '#ac3232');
                    setPixel(grid, 15, 0, '#d95763');
                    // Visor slit
                    fillRect(grid, 12, 7, 8, 3, '#222034');
                    fillRect(grid, 13, 8, 6, 1, '#5fcde4'); // Glowing azure slit
                }
            },
            wizard_hood: {
                id: 'wizard_hood',
                name: 'Wizard Cowl',
                render(grid, size) {
                    // Pointed deep cowl draped over shoulders
                    fillRect(grid, 14, 1, 4, 2, '#4338ca');
                    fillRect(grid, 12, 2, 8, 3, '#4338ca');
                    fillRect(grid, 9, 4, 14, 9, '#4338ca');
                    // Deep shadow concealing face
                    fillRect(grid, 12, 6, 8, 5, '#1e1b4b');
                    // Glowing mystic eyes beneath the shadow
                    setPixel(grid, 14, 8, '#fbf236');
                    setPixel(grid, 17, 8, '#fbf236');
                    // Cowl folds over neck
                    fillRect(grid, 8, 12, 16, 3, '#312e81');
                }
            },
            rogue_bandana: {
                id: 'rogue_bandana',
                name: 'Rogue Bandana',
                render(grid, size) {
                    // Crimson headband
                    fillRect(grid, 10, 4, 12, 3, '#ac3232');
                    fillRect(grid, 10, 3, 12, 1, '#d95763'); // Highlight
                    // Bandana knot and fluttering tails on left
                    fillRect(grid, 8, 5, 2, 2, '#ac3232');
                    fillRect(grid, 7, 7, 2, 4, '#ac3232');
                    setPixel(grid, 6, 10, '#d95763');
                    // Disheveled dark rogue locks underneath
                    fillRect(grid, 11, 1, 10, 3, '#222034');
                }
            },
            wild_curls: {
                id: 'wild_curls',
                name: 'Wild Curls',
                render(grid, size) {
                    // Golden heroic flowing curls
                    fillRect(grid, 9, 2, 14, 5, '#df7126');
                    fillRect(grid, 8, 5, 4, 9, '#df7126');
                    fillRect(grid, 20, 5, 4, 9, '#df7126');
                    // Highlights
                    fillRect(grid, 12, 1, 8, 2, '#fbf236');
                    setPixel(grid, 8, 8, '#fbf236');
                    setPixel(grid, 23, 8, '#fbf236');
                }
            },
            circlet: {
                id: 'circlet',
                name: 'Golden Diadem',
                render(grid, size) {
                    // Sleek golden circlet with central jewel
                    fillRect(grid, 10, 4, 12, 2, '#fbf236');
                    setPixel(grid, 15, 3, '#639bff'); // Arcane sapphire
                    setPixel(grid, 16, 3, '#639bff');
                    // Neat parted hair
                    fillRect(grid, 11, 2, 10, 2, '#663931');
                }
            },
            bald_none: {
                id: 'bald_none',
                name: 'No Helm (Natural)',
                render(grid, size) {
                    // Simple short cropped dark hair
                    fillRect(grid, 11, 3, 10, 2, '#45283c');
                }
            }
        },

        // Armor / Robes / Tunics
        armors: {
            plate_cuirass: {
                id: 'plate_cuirass',
                name: 'Plate Cuirass',
                render(grid, size) {
                    // Steel breastplate with gold trim
                    fillRect(grid, 10, 14, 12, 10, '#9badb7');
                    drawRectOutline(grid, 10, 14, 12, 10, '#696a6a');
                    // Golden trim along gorget and center ridge
                    fillRect(grid, 11, 14, 10, 2, '#fbf236');
                    fillRect(grid, 15, 15, 2, 8, '#fbf236');
                    // Steel Pauldrons (shoulders)
                    fillRect(grid, 7, 14, 4, 4, '#9badb7');
                    fillRect(grid, 21, 14, 4, 4, '#9badb7');
                    // Armored belt & fauld
                    fillRect(grid, 10, 22, 12, 2, '#524b24');
                    setPixel(grid, 15, 22, '#fbf236');
                    setPixel(grid, 16, 22, '#fbf236');
                }
            },
            mystic_robes: {
                id: 'mystic_robes',
                name: 'Mystic Robes',
                render(grid, size) {
                    // Flowing dark indigo robes draping to calves
                    fillRect(grid, 10, 14, 12, 13, '#3f3f74');
                    // Runic cyan embroidery along chest and hem
                    fillRect(grid, 15, 14, 2, 10, '#5fcde4');
                    fillRect(grid, 9, 25, 14, 2, '#5fcde4');
                    // Broad wizard sash
                    fillRect(grid, 10, 20, 12, 2, '#df7126');
                    // Wide draping sleeves
                    fillRect(grid, 7, 15, 4, 8, '#306082');
                    fillRect(grid, 21, 15, 4, 8, '#306082');
                }
            },
            scout_tunic: {
                id: 'scout_tunic',
                name: 'Scout Tunic',
                render(grid, size) {
                    // Studded brown leather brigandine
                    fillRect(grid, 10, 14, 12, 9, '#8f563b');
                    drawRectOutline(grid, 10, 14, 12, 9, '#663931');
                    // Cross belts
                    setPixel(grid, 11, 15, '#eec39a');
                    setPixel(grid, 13, 17, '#eec39a');
                    setPixel(grid, 15, 19, '#fbf236'); // Brass buckle
                    setPixel(grid, 17, 21, '#eec39a');
                    // Dark leather belt
                    fillRect(grid, 10, 22, 12, 2, '#45283c');
                }
            },
            cyber_vest: {
                id: 'cyber_vest',
                name: 'Cyber-Weave Vest',
                render(grid, size) {
                    // Stealth black nano-fiber vest
                    fillRect(grid, 10, 14, 12, 10, '#222034');
                    // Pulsing neon lime circuitry
                    fillRect(grid, 12, 15, 2, 7, '#99e550');
                    fillRect(grid, 18, 15, 2, 7, '#99e550');
                    fillRect(grid, 13, 18, 6, 1, '#99e550');
                    // Reinforced collar
                    fillRect(grid, 11, 13, 10, 2, '#323c39');
                }
            }
        },

        // Weapons
        weapons: {
            broadsword: {
                id: 'broadsword',
                name: 'Iron Broadsword',
                render(grid, size) {
                    // Held in right hand (screen right, x=24..26)
                    // Golden crossguard & pommel
                    fillRect(grid, 23, 16, 5, 2, '#fbf236');
                    fillRect(grid, 25, 18, 1, 3, '#663931'); // grip
                    setPixel(grid, 25, 21, '#fbf236'); // pommel
                    // Steel blade pointing upward
                    fillRect(grid, 24, 4, 3, 12, '#cbdbfc');
                    fillRect(grid, 25, 2, 1, 3, '#ffffff'); // tip glint
                    setPixel(grid, 24, 8, '#9badb7'); // fuller
                }
            },
            crystal_staff: {
                id: 'crystal_staff',
                name: 'Crystal Staff',
                render(grid, size) {
                    // Carved wooden staff shaft
                    fillRect(grid, 24, 7, 2, 21, '#663931');
                    // Golden mounting prongs
                    fillRect(grid, 23, 5, 4, 3, '#df7126');
                    // Floating arcane diamond crystal
                    fillRect(grid, 23, 1, 4, 4, '#5fcde4');
                    setPixel(grid, 24, 2, '#ffffff');
                    setPixel(grid, 25, 2, '#639bff');
                }
            },
            twin_daggers: {
                id: 'twin_daggers',
                name: 'Twin Daggers',
                render(grid, size) {
                    // Left dagger (pointing down)
                    fillRect(grid, 6, 17, 3, 2, '#df7126');
                    fillRect(grid, 7, 19, 1, 6, '#cbdbfc');
                    // Right dagger (pointing forward)
                    fillRect(grid, 23, 17, 3, 2, '#df7126');
                    fillRect(grid, 24, 19, 1, 6, '#cbdbfc');
                    setPixel(grid, 7, 24, '#ffffff');
                    setPixel(grid, 24, 24, '#ffffff');
                }
            },
            tower_shield: {
                id: 'tower_shield',
                name: 'Tower Shield',
                render(grid, size) {
                    // Fortified heraldic kite shield on left arm (x=4..10, y=14..27)
                    fillRect(grid, 4, 13, 7, 14, '#306082');
                    drawRectOutline(grid, 4, 13, 7, 14, '#9badb7');
                    // Golden heraldic cross / boss
                    fillRect(grid, 5, 18, 5, 2, '#fbf236');
                    fillRect(grid, 6, 15, 3, 8, '#fbf236');
                    setPixel(grid, 7, 19, '#ffffff');
                }
            },
            unarmed: {
                id: 'unarmed',
                name: 'Unarmed',
                render(grid, size) {
                    // Clenched martial fists
                    fillRect(grid, 7, 21, 3, 3, '#d9a066');
                    fillRect(grid, 22, 21, 3, 3, '#d9a066');
                }
            }
        },

        // Accessories
        accessories: {
            royal_cape: {
                id: 'royal_cape',
                name: 'Royal Cape',
                render(grid, size) {
                    // Dramatic billowing mantle behind shoulders and calves
                    fillRect(grid, 8, 12, 16, 16, '#4338ca');
                    fillRect(grid, 7, 14, 18, 14, '#312e81');
                    fillRect(grid, 6, 20, 20, 8, '#222034');
                    // Golden cloak clasps at neck
                    setPixel(grid, 10, 13, '#fbf236');
                    setPixel(grid, 21, 13, '#fbf236');
                }
            },
            quiver: {
                id: 'quiver',
                name: 'Archer Quiver',
                render(grid, size) {
                    // Slung leather arrow quiver on back
                    fillRect(grid, 21, 9, 4, 12, '#663931');
                    // Fletched arrow nocks sticking out
                    setPixel(grid, 22, 7, '#fbf236');
                    setPixel(grid, 23, 6, '#fbf236');
                    setPixel(grid, 24, 7, '#cbdbfc');
                }
            },
            satchel: {
                id: 'satchel',
                name: 'Alchemist Satchel',
                render(grid, size) {
                    // Leather potion hip satchel with glowing flask
                    fillRect(grid, 21, 20, 5, 5, '#8f563b');
                    drawRectOutline(grid, 21, 20, 5, 5, '#45283c');
                    // Glowing mana potion vial
                    fillRect(grid, 19, 21, 2, 4, '#5fcde4');
                    setPixel(grid, 19, 20, '#eec39a'); // Cork stopper
                }
            },
            none: {
                id: 'none',
                name: 'None',
                render(grid, size) {}
            }
        }
    };

    // Helper drawing primitives for grids
    function fillRect(grid, x, y, w, h, color) {
        const size = grid.length;
        for (let dy = 0; dy < h; dy++) {
            for (let dx = 0; dx < w; dx++) {
                const px = x + dx;
                const py = y + dy;
                if (px >= 0 && px < size && py >= 0 && py < size) {
                    grid[py][px] = color;
                }
            }
        }
    }

    function setPixel(grid, x, y, color) {
        const size = grid.length;
        if (x >= 0 && x < size && y >= 0 && y < size) {
            grid[y][x] = color;
        }
    }

    function drawRectOutline(grid, x, y, w, h, color) {
        fillRect(grid, x, y, w, 1, color);
        fillRect(grid, x, y + h - 1, w, 1, color);
        fillRect(grid, x, y, 1, h, color);
        fillRect(grid, x + w - 1, y, 1, h, color);
    }

    // ==============================================================================
    // 4-DIRECTIONAL WALK CYCLE GENERATOR
    // ==============================================================================

    function generateWalkCycleFrames(sourceGrid, size = 32) {
        // Generates 4 directions x 4 animation frames
        const frames = {};
        const directions = ['down', 'up', 'left', 'right'];

        directions.forEach(dir => {
            for (let f = 0; f < 4; f++) {
                const key = `player_${dir}_${f}`;
                const shortKey = `${dir}_${f}`;
                const canvas = createOffscreen(size, size);
                const ctx = canvas.getContext('2d');
                ctx.clearRect(0, 0, size, size);

                // Bob & stride offsets
                const bob = (f === 1 || f === 3) ? 1 : 0;
                const stride = (f === 1) ? -2 : (f === 3) ? 2 : 0;

                // Render customized transformation
                for (let y = 0; y < size; y++) {
                    for (let x = 0; x < size; x++) {
                        let color = sourceGrid[y][x];
                        if (!color) continue;

                        let destX = x;
                        let destY = y;

                        if (dir === 'down') {
                            // Forward facing: head & torso bob; feet / legs stride
                            if (y >= 22) {
                                // Lower legs & boots
                                if (x < size / 2) {
                                    destX += stride;
                                } else {
                                    destX -= stride;
                                }
                            } else {
                                destY += bob;
                            }
                        } else if (dir === 'up') {
                            // Facing away: flip horizontal symmetry slightly and hide front face details
                            // If this was an eye or face pixel, shade it as back of head/helmet
                            if (y >= 6 && y <= 10 && x >= 12 && x <= 19) {
                                color = sourceGrid[4][14] || '#45283c'; // Use top of head color
                            }
                            if (y >= 22) {
                                if (x < size / 2) destX += stride;
                                else destX -= stride;
                            } else {
                                destY += bob;
                            }
                        } else if (dir === 'left') {
                            // Profile facing left
                            // Compress horizontal bounds and shift toward left
                            const mid = size / 2;
                            destX = Math.floor(mid + (x - mid) * 0.7 - 2);
                            if (y >= 22) {
                                destX += (f === 1) ? -3 : (f === 3) ? 3 : 0;
                            } else {
                                destY += bob;
                            }
                        } else if (dir === 'right') {
                            // Profile facing right
                            const mid = size / 2;
                            destX = Math.floor(mid + (x - mid) * 0.7 + 2);
                            if (y >= 22) {
                                destX += (f === 1) ? 3 : (f === 3) ? -3 : 0;
                            } else {
                                destY += bob;
                            }
                        }

                        if (destX >= 0 && destX < size && destY >= 0 && destY < size) {
                            ctx.fillStyle = color;
                            ctx.fillRect(destX, destY, 1, 1);
                        }
                    }
                }

                frames[key] = canvas;
                frames[shortKey] = canvas;
            }
        });

        return frames;
    }

    // ==============================================================================
    // SPRITE STUDIO CONTROLLER
    // ==============================================================================

    const SpriteStudio = {
        model: new SpriteCanvas(32),
        currentArchetype: {
            stance: 'human',
            helm: 'knight_visor',
            armor: 'plate_cuirass',
            weapon: 'broadsword',
            accessory: 'royal_cape'
        },
        animInterval: null,
        animFrame: 0,
        animDir: 'down',
        selectedPartyIndex: 0,

        init() {
            // Assemble initial archetype
            this.assembleArchetype();

            if (typeof document !== 'undefined') {
                this.bindUI();
                this.startWalkPreview();
            }
        },

        // Randomly selects mix-and-match archetype components
        randomizeArchetype() {
            const pickRandom = obj => {
                const keys = Object.keys(obj);
                return keys[Math.floor(Math.random() * keys.length)];
            };

            this.currentArchetype = {
                stance: pickRandom(ARCHETYPES.stances),
                helm: pickRandom(ARCHETYPES.helms),
                armor: pickRandom(ARCHETYPES.armors),
                weapon: pickRandom(ARCHETYPES.weapons),
                accessory: pickRandom(ARCHETYPES.accessories)
            };

            this.assembleArchetype();
            this.updateDropdowns();
            return this.currentArchetype;
        },

        // Stamps the currently chosen archetype components onto the editor grid
        assembleArchetype() {
            const size = this.model.size;
            // Clear model
            this.model.clear();
            const grid = this.model.grid;

            // 1. Back accessories (cape, quiver)
            const acc = ARCHETYPES.accessories[this.currentArchetype.accessory];
            if (acc && acc.render) acc.render(grid, size);

            // 2. Base Stance & Skin
            const st = ARCHETYPES.stances[this.currentArchetype.stance];
            if (st && st.render) st.render(grid, size);

            // 3. Armor / Robes / Tunics
            const arm = ARCHETYPES.armors[this.currentArchetype.armor];
            if (arm && arm.render) arm.render(grid, size);

            // 4. Hairstyles & Helms
            const helm = ARCHETYPES.helms[this.currentArchetype.helm];
            if (helm && helm.render) helm.render(grid, size);

            // 5. Front Weapons / Shield / Accessories
            const wep = ARCHETYPES.weapons[this.currentArchetype.weapon];
            if (wep && wep.render) wep.render(grid, size);

            // Save history snapshot
            this.model.pushHistory();

            if (typeof document !== 'undefined') {
                this.render();
            }
        },

        // Injects the current sprite and generated walk cycles into the running game
        applyToLeadPartyMember() {
            // Generate full 4-directional 4-frame walk cycle canvases
            const walkCanvases = generateWalkCycleFrames(this.model.grid, this.model.size);

            // 1. Register with PixelForge
            if (typeof window !== 'undefined' && window.PixelForge) {
                window.PixelForge.setCustomPlayerSprite(walkCanvases);
            }

            // 2. Update Lead Party Member in running player party
            if (typeof window !== 'undefined' && window.player && window.player.party) {
                const partyIndex = this.selectedPartyIndex || 0;
                const member = window.player.party[partyIndex];
                if (member) {
                    member.customSprite = walkCanvases;
                    member.customArchetype = { ...this.currentArchetype };
                }
            }

            // 3. Immediately redraw map canvas
            if (typeof window !== 'undefined' && typeof window.drawMap === 'function') {
                window.drawMap();
            }

            // 4. Play audio and show toast indicator
            if (typeof window !== 'undefined') {
                if (typeof window.playSfx === 'function') {
                    window.playSfx('level_up');
                }
                const msg = `Applied custom sprite to ${window.player?.party?.[this.selectedPartyIndex]?.name || 'Lead Party Member'}!`;
                if (typeof window.showAutosaveIndicator === 'function') {
                    window.showAutosaveIndicator(msg);
                }
                const statusEl = document.getElementById('studio-status-msg');
                if (statusEl) {
                    statusEl.innerText = `✅ ${msg} Walk around the game world to see your custom hero in action!`;
                    statusEl.style.color = '#38bdf8';
                }
            }
            return walkCanvases;
        },

        // Export PNG Data URL
        exportPng(scale = 1) {
            const canvas = this.model.renderToCanvas(null, scale);
            return canvas.toDataURL('image/png');
        },

        // Trigger file download in browser
        downloadPng(filename = 'hero_sprite.png', scale = 4) {
            if (typeof document === 'undefined') return;
            const dataUrl = this.exportPng(scale);
            const a = document.createElement('a');
            a.href = dataUrl;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        },

        // Export compact Hex JSON string
        exportHexCode() {
            return this.model.serializeToCompactJson();
        },

        // Import compact Hex JSON string
        importHexCode(hexStr) {
            const success = this.model.loadFromJson(hexStr);
            if (success && typeof document !== 'undefined') {
                this.render();
            }
            return success;
        },

        // --- DOM / UI BINDINGS ---

        bindUI() {
            const canvas = document.getElementById('studio-canvas');
            if (!canvas) return;

            const ctx = canvas.getContext('2d');

            // Mouse drawing handlers
            const getCanvasCoords = e => {
                const rect = canvas.getBoundingClientRect();
                const scaleX = canvas.width / rect.width;
                const scaleY = canvas.height / rect.height;
                const x = Math.floor((e.clientX - rect.left) * scaleX / (canvas.width / this.model.size));
                const y = Math.floor((e.clientY - rect.top) * scaleY / (canvas.height / this.model.size));
                return [x, y];
            };

            const applyToolAt = (x, y) => {
                if (this.model.currentTool === 'pencil') {
                    this.model.setPixel(x, y, this.model.currentColor);
                    this.render();
                } else if (this.model.currentTool === 'eraser') {
                    this.model.setPixel(x, y, null);
                    this.render();
                } else if (this.model.currentTool === 'bucket') {
                    this.model.floodFill(x, y, this.model.currentColor);
                    this.render();
                } else if (this.model.currentTool === 'dropper') {
                    const picked = this.model.getPixel(x, y);
                    if (picked) {
                        this.setCurrentColor(picked);
                        this.setTool('pencil');
                    }
                }
            };

            canvas.addEventListener('mousedown', e => {
                this.model.isMouseDown = true;
                const [x, y] = getCanvasCoords(e);
                applyToolAt(x, y);
            });

            window.addEventListener('mouseup', () => {
                if (this.model.isMouseDown) {
                    this.model.isMouseDown = false;
                    this.model.pushHistory();
                }
            });

            canvas.addEventListener('mousemove', e => {
                if (!this.model.isMouseDown) return;
                if (this.model.currentTool === 'bucket' || this.model.currentTool === 'dropper') return;
                const [x, y] = getCanvasCoords(e);
                applyToolAt(x, y);
            });

            // Palette picker setup
            this.buildPaletteUI();

            // Tools buttons
            ['pencil', 'eraser', 'bucket', 'dropper'].forEach(tool => {
                const btn = document.getElementById(`tool-btn-${tool}`);
                if (btn) {
                    btn.addEventListener('click', () => this.setTool(tool));
                }
            });

            const clearBtn = document.getElementById('tool-btn-clear');
            if (clearBtn) clearBtn.addEventListener('click', () => {
                this.model.clear();
                this.render();
            });

            const undoBtn = document.getElementById('tool-btn-undo');
            if (undoBtn) undoBtn.addEventListener('click', () => {
                this.model.undo();
                this.render();
            });

            const gridToggleBtn = document.getElementById('tool-btn-grid');
            if (gridToggleBtn) gridToggleBtn.addEventListener('click', () => {
                this.model.showGrid = !this.model.showGrid;
                gridToggleBtn.classList.toggle('active', this.model.showGrid);
                this.render();
            });

            // Dimension selectors (16x16 / 32x32)
            const dim16Btn = document.getElementById('dim-btn-16');
            const dim32Btn = document.getElementById('dim-btn-32');
            if (dim16Btn && dim32Btn) {
                dim16Btn.addEventListener('click', () => {
                    this.model.setSize(16);
                    dim16Btn.classList.add('active');
                    dim32Btn.classList.remove('active');
                    this.render();
                });
                dim32Btn.addEventListener('click', () => {
                    this.model.setSize(32);
                    dim32Btn.classList.add('active');
                    dim16Btn.classList.remove('active');
                    this.render();
                });
            }

            // Archetype Randomizer Button
            const randBtn = document.getElementById('randomize-archetype-btn');
            if (randBtn) {
                randBtn.addEventListener('click', () => {
                    this.randomizeArchetype();
                    if (typeof window !== 'undefined' && window.playSfx) window.playSfx('select');
                });
            }

            // Archetype Dropdown Selectors
            ['stance', 'helm', 'armor', 'weapon', 'accessory'].forEach(slot => {
                const select = document.getElementById(`select-archetype-${slot}`);
                if (select) {
                    // Populate options from ARCHETYPES
                    select.innerHTML = '';
                    const group = ARCHETYPES[slot === 'stance' ? 'stances' : slot === 'helm' ? 'helms' : slot === 'armor' ? 'armors' : slot === 'weapon' ? 'weapons' : 'accessories'];
                    Object.values(group).forEach(item => {
                        const opt = document.createElement('option');
                        opt.value = item.id;
                        opt.textContent = item.name;
                        select.appendChild(opt);
                    });

                    select.addEventListener('change', () => {
                        this.currentArchetype[slot] = select.value;
                        this.assembleArchetype();
                    });
                }
            });

            // Apply to Lead Party Member button
            const applyBtn = document.getElementById('apply-to-lead-btn');
            if (applyBtn) {
                applyBtn.addEventListener('click', () => {
                    this.applyToLeadPartyMember();
                });
            }

            // Party Member selector dropdown
            const partySelect = document.getElementById('studio-party-select');
            if (partySelect) {
                partySelect.addEventListener('change', () => {
                    this.selectedPartyIndex = parseInt(partySelect.value || '0', 10);
                });
            }

            // Export PNG
            const exportPngBtn = document.getElementById('export-png-btn');
            if (exportPngBtn) {
                exportPngBtn.addEventListener('click', () => {
                    this.downloadPng('hero_sprite_32x32.png', 4);
                });
            }

            // Export Hex Code
            const exportHexBtn = document.getElementById('export-hex-btn');
            const hexIO = document.getElementById('studio-hex-io');
            if (exportHexBtn && hexIO) {
                exportHexBtn.addEventListener('click', () => {
                    const json = this.exportHexCode();
                    hexIO.value = json;
                    if (navigator.clipboard) {
                        navigator.clipboard.writeText(json).catch(() => {});
                    }
                    const statusEl = document.getElementById('studio-status-msg');
                    if (statusEl) {
                        statusEl.innerText = `📋 Sprite JSON / Hex copied to clipboard!`;
                        statusEl.style.color = '#99e550';
                    }
                });
            }

            // Import Hex Code
            const importHexBtn = document.getElementById('import-hex-btn');
            if (importHexBtn && hexIO) {
                importHexBtn.addEventListener('click', () => {
                    const success = this.importHexCode(hexIO.value.trim());
                    const statusEl = document.getElementById('studio-status-msg');
                    if (statusEl) {
                        if (success) {
                            statusEl.innerText = `✅ Successfully imported custom sprite!`;
                            statusEl.style.color = '#99e550';
                        } else {
                            statusEl.innerText = `❌ Invalid JSON / Hex sprite data.`;
                            statusEl.style.color = '#d95763';
                        }
                    }
                });
            }

            this.updateDropdowns();
            this.render();
        },

        buildPaletteUI() {
            const container = document.getElementById('studio-db32-palette');
            if (!container) return;

            container.innerHTML = '';
            DB32_PALETTE.forEach(c => {
                const swatch = document.createElement('div');
                swatch.className = 'palette-swatch';
                swatch.style.backgroundColor = c.hex;
                swatch.title = `${c.name} (${c.hex})`;
                if (c.hex.toLowerCase() === this.model.currentColor.toLowerCase()) {
                    swatch.classList.add('selected');
                }
                swatch.addEventListener('click', () => {
                    this.setCurrentColor(c.hex);
                });
                container.appendChild(swatch);
            });
        },

        setCurrentColor(hex) {
            this.model.currentColor = hex;
            const preview = document.getElementById('current-color-preview');
            const label = document.getElementById('current-color-label');
            if (preview) preview.style.backgroundColor = hex;
            if (label) label.innerText = hex.toUpperCase();

            // Update swatch selection
            const swatches = document.querySelectorAll('.palette-swatch');
            swatches.forEach(s => {
                const isSelected = s.style.backgroundColor.toLowerCase() === hex.toLowerCase();
                s.classList.toggle('selected', isSelected);
            });
        },

        setTool(toolName) {
            this.model.currentTool = toolName;
            ['pencil', 'eraser', 'bucket', 'dropper'].forEach(t => {
                const btn = document.getElementById(`tool-btn-${t}`);
                if (btn) btn.classList.toggle('active', t === toolName);
            });
        },

        updateDropdowns() {
            if (typeof document === 'undefined') return;
            ['stance', 'helm', 'armor', 'weapon', 'accessory'].forEach(slot => {
                const select = document.getElementById(`select-archetype-${slot}`);
                if (select && this.currentArchetype[slot]) {
                    select.value = this.currentArchetype[slot];
                }
            });
        },

        startWalkPreview() {
            if (this.animInterval) clearInterval(this.animInterval);
            this.animInterval = setInterval(() => {
                this.animFrame = (this.animFrame + 1) % 4;
                this.renderPreviews();
            }, 180);
        },

        render() {
            const canvas = document.getElementById('studio-canvas');
            if (!canvas) return;

            const ctx = canvas.getContext('2d');
            const size = this.model.size;
            const cellSize = canvas.width / size;

            ctx.clearRect(0, 0, canvas.width, canvas.height);

            // Draw checkerboard transparency background
            const checkSize = cellSize;
            for (let y = 0; y < size; y++) {
                for (let x = 0; x < size; x++) {
                    ctx.fillStyle = ((x + y) % 2 === 0) ? '#1e293b' : '#0f172a';
                    ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
                }
            }

            // Draw Sprite Pixels
            for (let y = 0; y < size; y++) {
                for (let x = 0; x < size; x++) {
                    const color = this.model.grid[y][x];
                    if (color) {
                        ctx.fillStyle = color;
                        ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
                    }
                }
            }

            // Draw Grid Lines if enabled
            if (this.model.showGrid) {
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
                ctx.lineWidth = 1;
                for (let i = 0; i <= size; i++) {
                    ctx.beginPath();
                    ctx.moveTo(i * cellSize, 0);
                    ctx.lineTo(i * cellSize, canvas.height);
                    ctx.stroke();

                    ctx.beginPath();
                    ctx.moveTo(0, i * cellSize);
                    ctx.lineTo(canvas.width, i * cellSize);
                    ctx.stroke();
                }
            }

            this.renderPreviews();
        },

        renderPreviews() {
            const p1x = document.getElementById('preview-1x');
            const p2x = document.getElementById('preview-2x');
            const p4x = document.getElementById('preview-4x');
            const pWalk = document.getElementById('preview-walk');

            // 1x, 2x, 4x static previews
            if (p1x) this.model.renderToCanvas(p1x, 1);
            if (p2x) this.model.renderToCanvas(p2x, 2);
            if (p4x) this.model.renderToCanvas(p4x, 4);

            // Animated Walk Preview
            if (pWalk) {
                const walkFrames = generateWalkCycleFrames(this.model.grid, this.model.size);
                const frameCanvas = walkFrames[`${this.animDir}_${this.animFrame}`];
                if (frameCanvas) {
                    const ctx = pWalk.getContext('2d');
                    ctx.clearRect(0, 0, pWalk.width, pWalk.height);
                    ctx.drawImage(frameCanvas, 0, 0, pWalk.width, pWalk.height);
                }
            }
        },

        onTabActivated() {
            this.render();
            // Refresh party member options from live game
            const partySelect = document.getElementById('studio-party-select');
            if (partySelect && typeof window !== 'undefined' && window.player && window.player.party) {
                partySelect.innerHTML = '';
                window.player.party.forEach((char, idx) => {
                    const opt = document.createElement('option');
                    opt.value = idx;
                    opt.textContent = `${idx === 0 ? '👑 ' : ''}${char.name} (${char.class})`;
                    partySelect.appendChild(opt);
                });
                partySelect.value = this.selectedPartyIndex;
            }
        }
    };

    // Export module
    if (typeof window !== 'undefined') {
        window.DB32_PALETTE = DB32_PALETTE;
        window.ARCHETYPES = ARCHETYPES;
        window.generateWalkCycleFrames = generateWalkCycleFrames;
        window.SpriteStudio = SpriteStudio;
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            DB32_PALETTE,
            ARCHETYPES,
            SpriteCanvas,
            generateWalkCycleFrames,
            SpriteStudio
        };
    }
})();
