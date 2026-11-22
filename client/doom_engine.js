// ==============================================================================
// File: client/doom_engine.js
// Author: Antigravity & Ethan-da-Tech-Wizard
// Purpose: Lightweight, 100% self-contained client-side HTML5 Canvas 3D DOOM engine
//          for 'ult' (The Sacred Tech) Outpost Zero Arcade cabinet.
// Features:
//  - Classic 320x200 DDA raycasting with wall texturing, floor/ceiling flats,
//    diminishing lighting falloff, and dynamic muzzle flash illumination.
//  - Sliding vertical blast doors with sound and proximity opening.
//  - 2.5D Billboarded sprites: Zombiemen, Imps (with fireballs), explosive barrels,
//    medikits, ammo boxes, and armor vests.
//  - True DOOM controls: WASD / Arrows, Space / Ctrl (Fire), 1/2 (Weapons), E/Space (Doors).
//  - Weapon bobbing, muzzle flash, recoil, and classic DOOM status bar with animated Doomguy face.
//  - WebAudio 8-bit procedural sound effects (shotgun, pistol, door, imp growl, explosion, etc.).
//  - Clean lifecycle (init, start, stop, destroy) with unhijacked exit handler.
// ==============================================================================

(function(root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.DoomEngine = factory();
    }
})(typeof window !== 'undefined' ? window : this, function() {
    'use strict';

    // Resolution constants (Classic DOOM Mode 13h VGA 320x200 aspect)
    const SCREEN_WIDTH = 320;
    const SCREEN_HEIGHT = 200;
    const HUD_HEIGHT = 32;
    const VIEW_HEIGHT = SCREEN_HEIGHT - HUD_HEIGHT; // 168 px 3D viewport
    const TEX_SIZE = 64;
    const FOV = Math.PI / 3; // 60 degrees

    // ==========================================================================
    // 1. PROCEDURAL SOUND SYNTHESIZER (WebAudio API)
    // ==========================================================================
    class DoomAudio {
        constructor() {
            this.ctx = null;
            this.muted = false;
            this.volume = 0.7;
        }

        initContext() {
            if (this.ctx) return;
            try {
                const AudioCtx = (typeof window !== 'undefined') &&
                    (window.AudioContext || window.webkitAudioContext);
                if (AudioCtx) {
                    this.ctx = (typeof window !== 'undefined' && window.audioCtx) || new AudioCtx();
                }
            } catch (e) {
                // AudioContext not available (e.g. headless)
                this.ctx = null;
            }
        }

        resume() {
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
        }

        playTone(freq, type, duration, gainStart = 0.5, gainEnd = 0.01) {
            this.initContext();
            if (!this.ctx || this.muted) return;
            this.resume();
            try {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                const now = this.ctx.currentTime;
                osc.type = type;
                osc.frequency.setValueAtTime(freq, now);
                gain.gain.setValueAtTime(gainStart * this.volume, now);
                gain.gain.exponentialRampToValueAtTime(Math.max(0.001, gainEnd * this.volume), now + duration);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + duration);
            } catch (e) {}
        }

        playNoise(duration, lowPassFreq = 1000, gainStart = 0.6) {
            this.initContext();
            if (!this.ctx || this.muted) return;
            this.resume();
            try {
                const sampleRate = this.ctx.sampleRate;
                const bufferSize = Math.floor(sampleRate * duration);
                const buffer = this.ctx.createBuffer(1, bufferSize, sampleRate);
                const data = buffer.getChannelData(0);
                for (let i = 0; i < bufferSize; i++) {
                    data[i] = Math.random() * 2 - 1;
                }

                const noise = this.ctx.createBufferSource();
                noise.buffer = buffer;

                const filter = this.ctx.createBiquadFilter();
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(lowPassFreq, this.ctx.currentTime);

                const gain = this.ctx.createGain();
                const now = this.ctx.currentTime;
                gain.gain.setValueAtTime(gainStart * this.volume, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

                noise.connect(filter);
                filter.connect(gain);
                gain.connect(this.ctx.destination);

                noise.start(now);
            } catch (e) {}
        }

        playPistol() {
            // Snappy shot: short burst of filtered noise + fast pitch drop
            this.playNoise(0.12, 1800, 0.4);
            this.initContext();
            if (!this.ctx || this.muted) return;
            try {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                const now = this.ctx.currentTime;
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(440, now);
                osc.frequency.exponentialRampToValueAtTime(60, now + 0.1);
                gain.gain.setValueAtTime(0.3 * this.volume, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.1);
            } catch (e) {}
        }

        playShotgun() {
            // Massive shotgun blast + metallic pump 0.4s later
            this.playNoise(0.28, 900, 0.7);
            this.initContext();
            if (!this.ctx || this.muted) return;
            try {
                // Bass thump
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                const now = this.ctx.currentTime;
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(140, now);
                osc.frequency.exponentialRampToValueAtTime(30, now + 0.25);
                gain.gain.setValueAtTime(0.6 * this.volume, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.25);

                // Pump action click after 0.35s
                setTimeout(() => {
                    this.playTone(800, 'square', 0.04, 0.2);
                    setTimeout(() => {
                        this.playTone(600, 'square', 0.04, 0.25);
                    }, 120);
                }, 350);
            } catch (e) {}
        }

        playDoor() {
            // Heavy pneumatic door sliding sound
            this.playNoise(0.5, 450, 0.3);
            this.playTone(90, 'sawtooth', 0.5, 0.25, 0.05);
        }

        playDemonGrowl() {
            // Low demonic gutteral sound
            this.initContext();
            if (!this.ctx || this.muted) return;
            this.resume();
            try {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                const now = this.ctx.currentTime;
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(110, now);
                osc.frequency.linearRampToValueAtTime(80, now + 0.2);
                osc.frequency.linearRampToValueAtTime(95, now + 0.4);
                osc.frequency.exponentialRampToValueAtTime(40, now + 0.6);
                gain.gain.setValueAtTime(0.35 * this.volume, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.6);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.6);
            } catch (e) {}
        }

        playDemonPain() {
            this.playTone(160, 'sawtooth', 0.15, 0.3, 0.05);
        }

        playDemonDeath() {
            this.initContext();
            if (!this.ctx || this.muted) return;
            this.resume();
            try {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                const now = this.ctx.currentTime;
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(180, now);
                osc.frequency.exponentialRampToValueAtTime(40, now + 0.5);
                gain.gain.setValueAtTime(0.4 * this.volume, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.5);
            } catch (e) {}
        }

        playPlayerPain() {
            this.playTone(130, 'square', 0.12, 0.4, 0.05);
        }

        playItemPickup() {
            // Bright cheerful 3-tone arpeggio
            this.playTone(523, 'triangle', 0.08, 0.3);
            setTimeout(() => this.playTone(659, 'triangle', 0.08, 0.3), 70);
            setTimeout(() => this.playTone(784, 'triangle', 0.12, 0.35), 140);
        }

        playExplosion() {
            this.playNoise(0.6, 500, 0.8);
            this.playTone(80, 'triangle', 0.5, 0.7, 0.01);
        }
    }

    // ==========================================================================
    // 2. PROCEDURAL TEXTURES & SPRITES (100% Client-Side DB32 Palette)
    // ==========================================================================
    // Color helper: pack RGBA into Uint32 (Little Endian: 0xAABBGGRR)
    function rgba(r, g, b, a = 255) {
        return (a << 24) | (b << 16) | (g << 8) | r;
    }

    class TextureAtlas {
        constructor() {
            this.textures = [];
            this.flats = [];
            this.generateTextures();
            this.generateFlats();
        }

        generateTextures() {
            // Texture 0: Empty / air
            this.textures[0] = new Uint32Array(TEX_SIZE * TEX_SIZE);

            // Texture 1: E1M1 Tech Brick / Starbrick (Brown/stone industrial wall)
            const t1 = new Uint32Array(TEX_SIZE * TEX_SIZE);
            for (let y = 0; y < TEX_SIZE; y++) {
                for (let x = 0; x < TEX_SIZE; x++) {
                    const row = Math.floor(y / 16);
                    const shift = (row % 2) * 16;
                    const bx = (x + shift) % 32;
                    const by = y % 16;
                    const isMortar = bx === 0 || by === 0;
                    const noise = (Math.sin(x * 12.3 + y * 7.7) * 43758.5453) % 1;
                    const baseLum = 100 + Math.floor(noise * 30);
                    if (isMortar) {
                        t1[y * TEX_SIZE + x] = rgba(40, 32, 28);
                    } else if (bx === 1 || by === 1) {
                        t1[y * TEX_SIZE + x] = rgba(baseLum + 20, Math.floor(baseLum * 0.75) + 15, Math.floor(baseLum * 0.55));
                    } else {
                        // Rivets at corners
                        const isRivet = (bx === 4 || bx === 28) && (by === 4 || by === 12);
                        if (isRivet) {
                            t1[y * TEX_SIZE + x] = rgba(190, 160, 130);
                        } else {
                            t1[y * TEX_SIZE + x] = rgba(baseLum, Math.floor(baseLum * 0.72), Math.floor(baseLum * 0.52));
                        }
                    }
                }
            }
            this.textures[1] = t1;

            // Texture 2: COMPTALL (Computer server racks with blinking LEDs)
            const t2 = new Uint32Array(TEX_SIZE * TEX_SIZE);
            for (let y = 0; y < TEX_SIZE; y++) {
                for (let x = 0; x < TEX_SIZE; x++) {
                    const isBorder = x === 0 || x === TEX_SIZE - 1 || y === 0 || y === TEX_SIZE - 1 || y === 32;
                    if (isBorder) {
                        t2[y * TEX_SIZE + x] = rgba(30, 35, 45);
                    } else {
                        // Screen terminal or LED bank
                        if (y >= 8 && y <= 24 && x >= 8 && x <= 56) {
                            // Oscilloscope screen
                            const wave = Math.sin((x - 8) * 0.3) * 6 + 16;
                            if (Math.abs(y - wave) < 1.2) {
                                t2[y * TEX_SIZE + x] = rgba(50, 255, 80);
                            } else {
                                t2[y * TEX_SIZE + x] = rgba(10, 30, 20);
                            }
                        } else if (y >= 36 && y <= 56) {
                            // LED matrix
                            const ledX = Math.floor(x / 4) % 2;
                            const ledY = Math.floor(y / 4) % 2;
                            if (ledX === 0 && ledY === 0) {
                                const ledColor = ((x * 7 + y * 13) % 5);
                                if (ledColor === 0) t2[y * TEX_SIZE + x] = rgba(255, 40, 40);
                                else if (ledColor === 1) t2[y * TEX_SIZE + x] = rgba(40, 255, 60);
                                else if (ledColor === 2) t2[y * TEX_SIZE + x] = rgba(255, 200, 30);
                                else t2[y * TEX_SIZE + x] = rgba(40, 150, 255);
                            } else {
                                t2[y * TEX_SIZE + x] = rgba(25, 28, 35);
                            }
                        } else {
                            t2[y * TEX_SIZE + x] = rgba(45, 50, 60);
                        }
                    }
                }
            }
            this.textures[2] = t2;

            // Texture 3: TEKGREN (Military green riveted plating with yellow hazard stripes)
            const t3 = new Uint32Array(TEX_SIZE * TEX_SIZE);
            for (let y = 0; y < TEX_SIZE; y++) {
                for (let x = 0; x < TEX_SIZE; x++) {
                    if (y >= 52) {
                        // Hazard chevron stripe at base
                        const stripe = Math.floor((x + y) / 8) % 2;
                        t3[y * TEX_SIZE + x] = (stripe === 0) ? rgba(230, 190, 20) : rgba(20, 20, 20);
                    } else {
                        const panelEdge = (x % 32 === 0) || (y % 26 === 0);
                        if (panelEdge) {
                            t3[y * TEX_SIZE + x] = rgba(25, 45, 30);
                        } else {
                            const isRivet = ((x % 32 === 4 || x % 32 === 28) && (y % 26 === 4 || y % 26 === 22));
                            if (isRivet) {
                                t3[y * TEX_SIZE + x] = rgba(130, 175, 140);
                            } else {
                                const noise = ((x ^ y) & 7) * 3;
                                t3[y * TEX_SIZE + x] = rgba(55 + noise, 95 + noise, 65 + noise);
                            }
                        }
                    }
                }
            }
            this.textures[3] = t3;

            // Texture 4: RED BRICK / GOTHIC STONE (Dark Hell Keep)
            const t4 = new Uint32Array(TEX_SIZE * TEX_SIZE);
            for (let y = 0; y < TEX_SIZE; y++) {
                for (let x = 0; x < TEX_SIZE; x++) {
                    const row = Math.floor(y / 16);
                    const shift = (row % 2) * 16;
                    const bx = (x + shift) % 32;
                    const by = y % 16;
                    const isMortar = bx === 0 || by === 0;
                    if (isMortar) {
                        t4[y * TEX_SIZE + x] = rgba(30, 15, 15);
                    } else {
                        const noise = ((x * 17 + y * 31) % 25);
                        t4[y * TEX_SIZE + x] = rgba(135 + noise, 35 + Math.floor(noise * 0.4), 30 + Math.floor(noise * 0.4));
                    }
                }
            }
            this.textures[4] = t4;

            // Texture 5: SLIDING AIRLOCK BLAST DOOR (DOOR3)
            const t5 = new Uint32Array(TEX_SIZE * TEX_SIZE);
            for (let y = 0; y < TEX_SIZE; y++) {
                for (let x = 0; x < TEX_SIZE; x++) {
                    const isOuter = x < 4 || x >= 60 || y < 4 || y >= 60;
                    if (isOuter) {
                        t5[y * TEX_SIZE + x] = rgba(40, 45, 50);
                    } else {
                        // Central locking seam
                        if (x === 31 || x === 32) {
                            t5[y * TEX_SIZE + x] = rgba(15, 15, 20);
                        } else if (y === 30 || y === 34) {
                            t5[y * TEX_SIZE + x] = rgba(30, 30, 35);
                        } else {
                            // Brushed steel ribs + caution center
                            if (y >= 26 && y <= 38 && x >= 20 && x <= 44) {
                                // Red indicator light / access pad
                                t5[y * TEX_SIZE + x] = rgba(220, 40, 30);
                            } else {
                                const rib = (y % 8 === 0) ? -20 : 0;
                                const lum = 90 + rib + (x % 4);
                                t5[y * TEX_SIZE + x] = rgba(lum, lum + 5, lum + 10);
                            }
                        }
                    }
                }
            }
            this.textures[5] = t5;

            // Texture 6: EXIT SIGN / RED TELEPORT DOOR
            const t6 = new Uint32Array(TEX_SIZE * TEX_SIZE);
            for (let y = 0; y < TEX_SIZE; y++) {
                for (let x = 0; x < TEX_SIZE; x++) {
                    if (y >= 10 && y <= 24 && x >= 14 && x <= 50) {
                        // Illuminated "EXIT" sign
                        t6[y * TEX_SIZE + x] = rgba(255, 30, 30);
                    } else {
                        const panel = (x % 16 === 0 || y % 16 === 0);
                        t6[y * TEX_SIZE + x] = panel ? rgba(25, 20, 20) : rgba(70, 60, 65);
                    }
                }
            }
            this.textures[6] = t6;
        }

        generateFlats() {
            // Flat 0: Floor - Octagonal dark slate
            const f0 = new Uint32Array(TEX_SIZE * TEX_SIZE);
            for (let y = 0; y < TEX_SIZE; y++) {
                for (let x = 0; x < TEX_SIZE; x++) {
                    const gridX = x % 16;
                    const gridY = y % 16;
                    const isBorder = (gridX === 0 || gridY === 0);
                    if (isBorder) {
                        f0[y * TEX_SIZE + x] = rgba(25, 25, 30);
                    } else {
                        const n = ((x * 13 + y * 29) % 15);
                        f0[y * TEX_SIZE + x] = rgba(60 + n, 62 + n, 68 + n);
                    }
                }
            }
            this.flats[0] = f0;

            // Flat 1: Ceiling - Dark metallic with fluorescent light recessed strips
            const f1 = new Uint32Array(TEX_SIZE * TEX_SIZE);
            for (let y = 0; y < TEX_SIZE; y++) {
                for (let x = 0; x < TEX_SIZE; x++) {
                    // Recessed light fixture in center
                    if (x >= 20 && x <= 44 && y >= 24 && y <= 40) {
                        f1[y * TEX_SIZE + x] = rgba(220, 235, 255);
                    } else if (x >= 18 && x <= 46 && y >= 22 && y <= 42) {
                        f1[y * TEX_SIZE + x] = rgba(100, 110, 130);
                    } else {
                        const n = ((x ^ y) & 3) * 4;
                        f1[y * TEX_SIZE + x] = rgba(35 + n, 38 + n, 42 + n);
                    }
                }
            }
            this.flats[1] = f1;

            // Flat 2: Slime / Toxic Nukage (Bubbling radioactive green acid)
            const f2 = new Uint32Array(TEX_SIZE * TEX_SIZE);
            for (let y = 0; y < TEX_SIZE; y++) {
                for (let x = 0; x < TEX_SIZE; x++) {
                    const wave = Math.sin(x * 0.2) + Math.cos(y * 0.2);
                    const n = Math.floor(wave * 20);
                    f2[y * TEX_SIZE + x] = rgba(40 + n, 200 + n, 30);
                }
            }
            this.flats[2] = f2;
        }
    }

    // ==========================================================================
    // 3. SPRITE GENERATOR (Enemies, Barrels, Pickups, Weapons, Doomguy Face)
    // ==========================================================================
    class SpriteAtlas {
        constructor() {
            this.sprites = {};
            this.generateAll();
        }

        generateAll() {
            this.sprites.barrel = this.createBarrel();
            this.sprites.medikit = this.createMedikit();
            this.sprites.ammo = this.createAmmo();
            this.sprites.armor = this.createArmor();
            this.sprites.zombieman_walk = this.createZombiemanWalk();
            this.sprites.zombieman_attack = this.createZombiemanAttack();
            this.sprites.zombieman_dead = this.createZombiemanDead();
            this.sprites.imp_walk = this.createImpWalk();
            this.sprites.imp_attack = this.createImpAttack();
            this.sprites.imp_dead = this.createImpDead();
            this.sprites.fireball = this.createFireball();
            this.sprites.explosion = this.createExplosion();
        }

        createBarrel() {
            const w = 32, h = 32;
            const data = new Uint32Array(w * h);
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const cx = x - 16, cy = y - 18;
                    // Cylinder barrel shape
                    if (Math.abs(cx) <= 10 && y >= 6 && y <= 30) {
                        // Hazard radioactive ribs
                        const rib = (y === 8 || y === 18 || y === 28);
                        const isWaste = (y === 6 && Math.abs(cx) <= 8);
                        if (isWaste) {
                            data[y * w + x] = rgba(60, 255, 40); // Glowing green toxic sludge rim
                        } else if (rib) {
                            data[y * w + x] = rgba(30, 45, 30);
                        } else {
                            const shade = 10 - Math.abs(cx);
                            data[y * w + x] = rgba(50 + shade * 6, 85 + shade * 8, 45 + shade * 5);
                        }
                    }
                }
            }
            return { w, h, data };
        }

        createMedikit() {
            const w = 32, h = 32;
            const data = new Uint32Array(w * h);
            for (let y = 14; y < 28; y++) {
                for (let x = 8; x < 24; x++) {
                    const isCross = (x >= 14 && x <= 17 && y >= 17 && y <= 25) ||
                                    (y >= 20 && y <= 22 && x >= 11 && x <= 20);
                    if (isCross) {
                        data[y * w + x] = rgba(230, 30, 30);
                    } else if (x === 8 || x === 23 || y === 14 || y === 27) {
                        data[y * w + x] = rgba(180, 180, 190);
                    } else {
                        data[y * w + x] = rgba(240, 240, 245);
                    }
                }
            }
            return { w, h, data };
        }

        createAmmo() {
            const w = 32, h = 32;
            const data = new Uint32Array(w * h);
            for (let y = 16; y < 29; y++) {
                for (let x = 8; x < 24; x++) {
                    const isLatch = (x >= 14 && x <= 17 && y >= 20 && y <= 23);
                    if (isLatch) {
                        data[y * w + x] = rgba(220, 200, 50); // Brass lock
                    } else if (x === 8 || x === 23 || y === 16 || y === 28) {
                        data[y * w + x] = rgba(30, 55, 30);
                    } else {
                        data[y * w + x] = rgba(60, 110, 60); // Green ammo box
                    }
                }
            }
            return { w, h, data };
        }

        createArmor() {
            const w = 32, h = 32;
            const data = new Uint32Array(w * h);
            for (let y = 10; y < 26; y++) {
                for (let x = 8; x < 24; x++) {
                    const neck = (y < 14 && (x < 11 || x > 20));
                    if (!neck) {
                        const edge = x === 8 || x === 23 || y === 25;
                        data[y * w + x] = edge ? rgba(20, 70, 90) : rgba(50, 160, 210); // Blue security armor
                    }
                }
            }
            return { w, h, data };
        }

        createZombiemanWalk() {
            const w = 32, h = 32;
            const data = new Uint32Array(w * h);
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    // Head (pale sickly green-gray)
                    if (y >= 4 && y <= 10 && x >= 12 && x <= 19) {
                        const isEye = (y === 6 && (x === 14 || x === 17));
                        data[y * w + x] = isEye ? rgba(255, 0, 0) : rgba(150, 165, 140);
                    }
                    // Torso (brown/tan shredded uniform)
                    else if (y >= 11 && y <= 21 && x >= 10 && x <= 21) {
                        data[y * w + x] = rgba(115, 95, 70);
                    }
                    // Legs / boots
                    else if (y >= 22 && y <= 30 && ((x >= 11 && x <= 14) || (x >= 17 && x <= 20))) {
                        data[y * w + x] = rgba(40, 40, 45);
                    }
                }
            }
            return { w, h, data };
        }

        createZombiemanAttack() {
            const w = 32, h = 32;
            const data = new Uint32Array(w * h);
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    if (y >= 4 && y <= 10 && x >= 12 && x <= 19) {
                        data[y * w + x] = (y === 6 && (x === 14 || x === 17)) ? rgba(255, 40, 0) : rgba(160, 175, 145);
                    } else if (y >= 11 && y <= 21 && x >= 10 && x <= 21) {
                        data[y * w + x] = rgba(115, 95, 70);
                    } else if (y >= 22 && y <= 30 && ((x >= 11 && x <= 14) || (x >= 17 && x <= 20))) {
                        data[y * w + x] = rgba(40, 40, 45);
                    }
                    // Extended arm with pistol + muzzle flash
                    else if (y >= 13 && y <= 16 && x >= 22 && x <= 27) {
                        data[y * w + x] = rgba(60, 60, 60);
                    } else if (y >= 11 && y <= 18 && x >= 28 && x <= 31) {
                        data[y * w + x] = rgba(255, 230, 40); // Muzzle flash
                    }
                }
            }
            return { w, h, data };
        }

        createZombiemanDead() {
            const w = 32, h = 32;
            const data = new Uint32Array(w * h);
            for (let y = 20; y < 32; y++) {
                for (let x = 4; x < 28; x++) {
                    const noise = ((x ^ y) & 3);
                    data[y * w + x] = (noise === 0) ? rgba(180, 20, 20) : rgba(90, 75, 55);
                }
            }
            return { w, h, data };
        }

        createImpWalk() {
            const w = 32, h = 32;
            const data = new Uint32Array(w * h);
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    // Imp horns / head (brown demonic)
                    if (y >= 2 && y <= 10 && x >= 11 && x <= 20) {
                        const isHorn = (y <= 5 && (x === 11 || x === 20));
                        const isEye = (y === 6 && (x === 14 || x === 17));
                        if (isHorn) data[y * w + x] = rgba(190, 170, 140);
                        else if (isEye) data[y * w + x] = rgba(255, 30, 10);
                        else data[y * w + x] = rgba(120, 75, 50);
                    }
                    // Muscular brown torso with spikes
                    else if (y >= 11 && y <= 21 && x >= 9 && x <= 22) {
                        const isSpike = (x === 9 || x === 22) && (y === 12 || y === 16);
                        data[y * w + x] = isSpike ? rgba(210, 190, 160) : rgba(110, 65, 40);
                    }
                    // Claws / legs
                    else if (y >= 22 && y <= 31 && ((x >= 10 && x <= 14) || (x >= 17 && x <= 21))) {
                        data[y * w + x] = rgba(90, 55, 35);
                    }
                }
            }
            return { w, h, data };
        }

        createImpAttack() {
            const w = 32, h = 32;
            const data = new Uint32Array(w * h);
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    if (y >= 2 && y <= 10 && x >= 11 && x <= 20) {
                        const isEye = (y === 6 && (x === 14 || x === 17));
                        data[y * w + x] = isEye ? rgba(255, 255, 0) : rgba(130, 80, 55);
                    } else if (y >= 11 && y <= 21 && x >= 9 && x <= 22) {
                        data[y * w + x] = rgba(115, 70, 45);
                    } else if (y >= 22 && y <= 31 && ((x >= 10 && x <= 14) || (x >= 17 && x <= 21))) {
                        data[y * w + x] = rgba(90, 55, 35);
                    }
                    // Glowing fireball held in claws
                    else if (y >= 10 && y <= 18 && x >= 22 && x <= 30) {
                        const dist = Math.hypot(x - 26, y - 14);
                        if (dist <= 4) {
                            data[y * w + x] = (dist <= 2) ? rgba(255, 255, 180) : rgba(255, 120, 20);
                        }
                    }
                }
            }
            return { w, h, data };
        }

        createImpDead() {
            const w = 32, h = 32;
            const data = new Uint32Array(w * h);
            for (let y = 22; y < 32; y++) {
                for (let x = 4; x < 28; x++) {
                    data[y * w + x] = ((x + y) % 3 === 0) ? rgba(170, 30, 20) : rgba(95, 60, 40);
                }
            }
            return { w, h, data };
        }

        createFireball() {
            const w = 16, h = 16;
            const data = new Uint32Array(w * h);
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const d = Math.hypot(x - 8, y - 8);
                    if (d <= 7) {
                        if (d <= 3) data[y * w + x] = rgba(255, 255, 200);
                        else if (d <= 5) data[y * w + x] = rgba(255, 140, 20);
                        else data[y * w + x] = rgba(220, 40, 10);
                    }
                }
            }
            return { w, h, data };
        }

        createExplosion() {
            const w = 32, h = 32;
            const data = new Uint32Array(w * h);
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const d = Math.hypot(x - 16, y - 16);
                    if (d <= 14) {
                        if (d <= 6) data[y * w + x] = rgba(255, 255, 220);
                        else if (d <= 10) data[y * w + x] = rgba(255, 150, 30);
                        else data[y * w + x] = rgba(200, 40, 20);
                    }
                }
            }
            return { w, h, data };
        }
    }

    // ==========================================================================
    // 4. MAP & LEVEL DESIGN (E1M1 Inspired: Outpost Zero Arcade Edition)
    // ==========================================================================
    // 0 = Air, 1 = Starbrick, 2 = Computer Wall, 3 = Tekgren, 4 = Red Brick,
    // 5 = Sliding Blast Door, 6 = Exit Room
    const DEFAULT_MAP = [
        [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
        [1,0,0,0,1,0,0,0,0,1,0,0,2,2,2,0,0,0,0,1],
        [1,0,0,0,5,0,0,0,0,5,0,0,2,0,2,0,0,0,0,1],
        [1,0,0,0,1,0,0,0,0,1,0,0,2,0,2,0,0,0,0,1],
        [1,1,5,1,1,1,1,0,1,1,1,1,1,0,1,1,5,1,1,1],
        [1,0,0,0,0,0,1,0,1,0,0,0,0,0,0,1,0,0,0,1],
        [1,0,0,0,0,0,5,0,5,0,0,0,0,0,0,5,0,0,0,1],
        [1,0,0,0,0,0,1,0,1,0,0,0,0,0,0,1,0,0,0,1],
        [1,1,1,0,1,1,1,0,1,1,1,0,1,1,1,1,1,0,1,1],
        [1,3,3,0,3,3,3,0,3,3,3,0,3,3,3,4,4,0,4,1],
        [1,3,0,0,0,0,3,0,3,0,0,0,0,0,3,4,0,0,0,1],
        [1,3,0,0,0,0,5,0,5,0,0,0,0,0,5,4,0,0,0,1],
        [1,3,0,0,0,0,3,0,3,0,0,0,0,0,3,4,0,0,0,1],
        [1,3,3,5,3,3,3,0,3,3,3,5,3,3,3,4,4,5,4,1],
        [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,6,1],
        [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
    ];

    // ==========================================================================
    // 5. CORE DOOM RAYCASTING ENGINE
    // ==========================================================================
    class DoomEngine {
        constructor() {
            this.canvas = null;
            this.ctx = null;
            this.buffer = null; // Uint32Array for 320x200
            this.imageData = null;

            this.audio = new DoomAudio();
            this.textureAtlas = new TextureAtlas();
            this.spriteAtlas = new SpriteAtlas();

            this.map = DEFAULT_MAP.map(row => [...row]);
            this.mapWidth = this.map[0].length;
            this.mapHeight = this.map.length;

            // Z-buffer for 1D column depths
            this.zBuffer = new Float32Array(SCREEN_WIDTH);

            // Doors tracked with dynamic states
            this.doors = {};
            this.initDoors();

            // Player state
            this.player = {
                x: 2.5,
                y: 2.5,
                angle: 0.0,
                health: 100,
                armor: 25,
                weapons: {
                    1: { name: 'Pistol', ammo: 50, maxAmmo: 200, cooldown: 0.28 },
                    2: { name: 'Shotgun', ammo: 16, maxAmmo: 50, cooldown: 0.85 }
                },
                activeWeapon: 2, // Start with shotgun for pure fun!
                fireTimer: 0,
                recoil: 0,
                muzzleFlash: 0,
                bobTimer: 0,
                bobX: 0,
                bobY: 0,
                faceState: 'normal',
                faceTimer: 0,
                message: 'E1M1: OUTPOST ZERO // LOADED',
                messageTimer: 3.0
            };

            // Sprite list
            this.sprites = [];
            this.initSprites();

            // Input tracking
            this.keys = {};
            this.boundKeyDown = null;
            this.boundKeyUp = null;

            // Loop state
            this.running = false;
            this.paused = false;
            this.rafId = null;
            this.lastTime = 0;

            // Callbacks
            this.onExitCallback = null;
        }

        initDoors() {
            for (let y = 0; y < this.mapHeight; y++) {
                for (let x = 0; x < this.mapWidth; x++) {
                    if (this.map[y][x] === 5) {
                        this.doors[`${x},${y}`] = {
                            x, y,
                            state: 'closed', // 'closed', 'opening', 'open', 'closing'
                            offset: 0.0,     // 0.0 = fully closed, 1.0 = fully open
                            stayTimer: 0
                        };
                    }
                }
            }
        }

        initSprites() {
            this.sprites = [
                // Barrels
                { type: 'barrel', x: 7.5, y: 2.5, hp: 15, radius: 0.35, state: 'idle' },
                { type: 'barrel', x: 2.5, y: 7.5, hp: 15, radius: 0.35, state: 'idle' },
                { type: 'barrel', x: 13.5, y: 2.5, hp: 15, radius: 0.35, state: 'idle' },
                { type: 'barrel', x: 17.5, y: 6.5, hp: 15, radius: 0.35, state: 'idle' },

                // Pickups
                { type: 'medikit', x: 7.5, y: 6.5, radius: 0.4, state: 'idle' },
                { type: 'ammo', x: 13.5, y: 6.5, radius: 0.4, state: 'idle' },
                { type: 'armor', x: 2.5, y: 12.5, radius: 0.4, state: 'idle' },
                { type: 'medikit', x: 10.5, y: 10.5, radius: 0.4, state: 'idle' },

                // Enemies
                { type: 'zombieman', x: 9.5, y: 2.5, hp: 20, radius: 0.4, state: 'idle', animTimer: 0, attackTimer: 0 },
                { type: 'zombieman', x: 14.5, y: 7.5, hp: 20, radius: 0.4, state: 'idle', animTimer: 0, attackTimer: 0 },
                { type: 'imp', x: 13.5, y: 11.5, hp: 40, radius: 0.4, state: 'idle', animTimer: 0, attackTimer: 0 },
                { type: 'imp', x: 17.5, y: 12.5, hp: 40, radius: 0.4, state: 'idle', animTimer: 0, attackTimer: 0 },
                { type: 'zombieman', x: 3.5, y: 10.5, hp: 20, radius: 0.4, state: 'idle', animTimer: 0, attackTimer: 0 }
            ];
        }

        mount(canvasElement, options = {}) {
            this.canvas = canvasElement;
            if (this.canvas) {
                this.canvas.width = SCREEN_WIDTH;
                this.canvas.height = SCREEN_HEIGHT;
                this.ctx = this.canvas.getContext('2d', { alpha: false });
                if (this.ctx && this.ctx.createImageData) {
                    this.imageData = this.ctx.createImageData(SCREEN_WIDTH, SCREEN_HEIGHT);
                    this.buffer = new Uint32Array(this.imageData.data.buffer);
                } else {
                    // Fallback buffer for headless testing
                    this.buffer = new Uint32Array(SCREEN_WIDTH * SCREEN_HEIGHT);
                }
            } else {
                this.buffer = new Uint32Array(SCREEN_WIDTH * SCREEN_HEIGHT);
            }

            if (options.onExit) {
                this.onExitCallback = options.onExit;
            }

            this.bindEvents();
        }

        bindEvents() {
            this.boundKeyDown = (e) => {
                if (!this.running || this.paused) return;

                // Doom control keys to capture
                const doomKeys = [
                    'KeyW', 'KeyA', 'KeyS', 'KeyD',
                    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
                    'Space', 'ControlLeft', 'ControlRight',
                    'Digit1', 'Digit2', 'KeyE', 'Escape'
                ];

                if (doomKeys.includes(e.code) || doomKeys.includes(e.key)) {
                    e.preventDefault();
                    e.stopPropagation();
                }

                if (e.key === 'Escape' || e.code === 'Escape') {
                    this.exit();
                    return;
                }

                this.keys[e.code] = true;
                this.keys[e.key] = true;

                // Weapon switching
                if (e.code === 'Digit1' || e.key === '1') {
                    this.player.activeWeapon = 1;
                    this.setMessage('WEAPON: PISTOL');
                } else if (e.code === 'Digit2' || e.key === '2') {
                    this.player.activeWeapon = 2;
                    this.setMessage('WEAPON: SHOTGUN');
                }

                // Door interaction
                if (e.code === 'KeyE' || e.key === 'e' || e.key === 'E' || e.code === 'Space' || e.key === ' ') {
                    this.tryOpenDoor();
                }
            };

            this.boundKeyUp = (e) => {
                this.keys[e.code] = false;
                this.keys[e.key] = false;
            };

            if (typeof window !== 'undefined') {
                window.addEventListener('keydown', this.boundKeyDown, true);
                window.addEventListener('keyup', this.boundKeyUp, true);
            }
        }

        unbindEvents() {
            if (typeof window !== 'undefined') {
                if (this.boundKeyDown) window.removeEventListener('keydown', this.boundKeyDown, true);
                if (this.boundKeyUp) window.removeEventListener('keyup', this.boundKeyUp, true);
            }
            this.keys = {};
        }

        start() {
            if (this.running) return;
            this.running = true;
            this.paused = false;
            this.lastTime = (typeof performance !== 'undefined' ? performance.now() : Date.now());

            const loop = (time) => {
                if (!this.running) return;
                const dt = Math.min((time - this.lastTime) / 1000, 0.1);
                this.lastTime = time;

                if (!this.paused) {
                    this.update(dt);
                    this.render();
                }

                if (typeof requestAnimationFrame !== 'undefined') {
                    this.rafId = requestAnimationFrame(loop);
                }
            };

            if (typeof requestAnimationFrame !== 'undefined') {
                this.rafId = requestAnimationFrame(loop);
            }
        }

        stop() {
            this.running = false;
            if (this.rafId && typeof cancelAnimationFrame !== 'undefined') {
                cancelAnimationFrame(this.rafId);
                this.rafId = null;
            }
        }

        destroy() {
            this.stop();
            this.unbindEvents();
            this.canvas = null;
            this.ctx = null;
            this.buffer = null;
        }

        exit() {
            this.stop();
            this.unbindEvents();
            if (this.onExitCallback) {
                this.onExitCallback();
            }
        }

        setMessage(text, duration = 2.5) {
            this.player.message = text;
            this.player.messageTimer = duration;
        }

        setFace(state, duration = 0.6) {
            this.player.faceState = state;
            this.player.faceTimer = duration;
        }

        tryOpenDoor() {
            // Find door directly in front of player
            const checkDist = 1.2;
            const targetX = Math.floor(this.player.x + Math.cos(this.player.angle) * checkDist);
            const targetY = Math.floor(this.player.y + Math.sin(this.player.angle) * checkDist);

            const door = this.doors[`${targetX},${targetY}`];
            if (door && (door.state === 'closed' || door.state === 'closing')) {
                door.state = 'opening';
                door.stayTimer = 3.5;
                this.audio.playDoor();
                this.setMessage('DOOR OPENING');
            }
        }

        // ======================================================================
        // 6. UPDATE & SIMULATION
        // ======================================================================
        update(dt) {
            if (this.player.health <= 0) {
                this.setMessage('YOU DIED. PRESS ESC TO RETURN.', 5.0);
                return;
            }

            // Controls
            const moveSpeed = 3.2 * dt;
            const rotSpeed = 2.4 * dt;

            let moveX = 0;
            let moveY = 0;
            let isMoving = false;

            // Rotation
            if (this.keys['ArrowLeft'] || this.keys['KeyA']) {
                this.player.angle -= rotSpeed;
            }
            if (this.keys['ArrowRight'] || this.keys['KeyD']) {
                this.player.angle += rotSpeed;
            }

            // Movement
            const cos = Math.cos(this.player.angle);
            const sin = Math.sin(this.player.angle);

            if (this.keys['ArrowUp'] || this.keys['KeyW']) {
                moveX += cos * moveSpeed;
                moveY += sin * moveSpeed;
                isMoving = true;
            }
            if (this.keys['ArrowDown'] || this.keys['KeyS']) {
                moveX -= cos * moveSpeed;
                moveY -= sin * moveSpeed;
                isMoving = true;
            }

            // Collision resolution
            if (isMoving) {
                const newX = this.player.x + moveX;
                const newY = this.player.y + moveY;
                const r = 0.25; // Player bounding radius

                if (!this.isSolid(newX + (moveX > 0 ? r : -r), this.player.y)) {
                    this.player.x = newX;
                }
                if (!this.isSolid(this.player.x, newY + (moveY > 0 ? r : -r))) {
                    this.player.y = newY;
                }

                // Weapon bobbing
                this.player.bobTimer += dt * 10;
                this.player.bobX = Math.sin(this.player.bobTimer) * 7;
                this.player.bobY = Math.abs(Math.cos(this.player.bobTimer)) * 5;
            } else {
                this.player.bobX *= 0.8;
                this.player.bobY *= 0.8;
            }

            // Fire weapon
            if (this.player.fireTimer > 0) {
                this.player.fireTimer -= dt;
            }
            if (this.player.muzzleFlash > 0) {
                this.player.muzzleFlash -= dt * 10;
            }

            const firePressed = this.keys['Space'] || this.keys['ControlLeft'] || this.keys['ControlRight'];
            if (firePressed && this.player.fireTimer <= 0) {
                this.fireWeapon();
            }

            // Doors update
            for (const key in this.doors) {
                const d = this.doors[key];
                if (d.state === 'opening') {
                    d.offset += dt * 1.5;
                    if (d.offset >= 1.0) {
                        d.offset = 1.0;
                        d.state = 'open';
                    }
                } else if (d.state === 'open') {
                    d.stayTimer -= dt;
                    if (d.stayTimer <= 0) {
                        // Check if player is standing in door before closing
                        const distToPlayer = Math.hypot(this.player.x - (d.x + 0.5), this.player.y - (d.y + 0.5));
                        if (distToPlayer > 0.8) {
                            d.state = 'closing';
                            this.audio.playDoor();
                        }
                    }
                } else if (d.state === 'closing') {
                    d.offset -= dt * 1.5;
                    if (d.offset <= 0.0) {
                        d.offset = 0.0;
                        d.state = 'closed';
                    }
                }
            }

            // Sprites / AI update
            this.updateSprites(dt);

            // Message timer
            if (this.player.messageTimer > 0) {
                this.player.messageTimer -= dt;
            }

            // Face timer
            if (this.player.faceTimer > 0) {
                this.player.faceTimer -= dt;
                if (this.player.faceTimer <= 0) {
                    this.player.faceState = 'normal';
                }
            }
        }

        isSolid(x, y) {
            const mx = Math.floor(x);
            const my = Math.floor(y);
            if (mx < 0 || mx >= this.mapWidth || my < 0 || my >= this.mapHeight) return true;
            const tile = this.map[my][mx];
            if (tile === 0) return false;
            if (tile === 5) {
                // Blast door
                const door = this.doors[`${mx},${my}`];
                return door ? door.offset < 0.85 : true;
            }
            return true;
        }

        fireWeapon() {
            const weapon = this.player.weapons[this.player.activeWeapon];
            if (weapon.ammo <= 0) {
                this.setMessage('NO AMMO!');
                return;
            }

            weapon.ammo--;
            this.player.fireTimer = weapon.cooldown;
            this.player.muzzleFlash = 1.0;
            this.player.recoil = 8;
            this.setFace('firing', 0.3);

            if (this.player.activeWeapon === 1) {
                // Pistol: 1 bullet hitscan
                this.audio.playPistol();
                this.traceBullet(this.player.angle, 15);
            } else {
                // Shotgun: 7 pellets spread
                this.audio.playShotgun();
                const spreads = [-0.07, -0.04, -0.02, 0, 0.02, 0.04, 0.07];
                for (const sp of spreads) {
                    this.traceBullet(this.player.angle + sp, 12);
                }
            }
        }

        traceBullet(angle, damage) {
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);
            const maxDist = 16.0;
            let hit = null;
            let minDist = maxDist;

            // Check enemy / barrel hitscan
            for (const s of this.sprites) {
                if (s.state === 'dead' || s.type === 'medikit' || s.type === 'ammo' || s.type === 'armor') continue;
                // Line to circle distance
                const dx = s.x - this.player.x;
                const dy = s.y - this.player.y;
                const dot = dx * cos + dy * sin;
                if (dot > 0 && dot < minDist) {
                    const perpDist = Math.abs(dx * (-sin) + dy * cos);
                    if (perpDist <= s.radius + 0.1) {
                        minDist = dot;
                        hit = s;
                    }
                }
            }

            if (hit) {
                hit.hp -= damage;
                if (hit.type === 'barrel') {
                    if (hit.hp <= 0) this.explodeBarrel(hit);
                } else if (hit.type === 'zombieman' || hit.type === 'imp') {
                    this.audio.playDemonPain();
                    if (hit.hp <= 0) {
                        hit.state = 'dead';
                        this.audio.playDemonDeath();
                        this.setFace('evil', 0.8);
                        this.setMessage(`KILLED ${hit.type.toUpperCase()}!`);
                    }
                }
            }
        }

        explodeBarrel(barrel) {
            barrel.state = 'dead';
            this.audio.playExplosion();
            this.setMessage('BARREL EXPLOSION!');

            // Splash damage
            const blastRadius = 3.0;
            for (const s of this.sprites) {
                if (s === barrel || s.state === 'dead') continue;
                const d = Math.hypot(s.x - barrel.x, s.y - barrel.y);
                if (d < blastRadius) {
                    s.hp -= Math.floor((1 - d / blastRadius) * 60);
                    if (s.hp <= 0) {
                        s.state = 'dead';
                        this.audio.playDemonDeath();
                    }
                }
            }

            // Damage player if nearby
            const playerDist = Math.hypot(this.player.x - barrel.x, this.player.y - barrel.y);
            if (playerDist < blastRadius) {
                const dmg = Math.floor((1 - playerDist / blastRadius) * 45);
                this.damagePlayer(dmg);
            }
        }

        damagePlayer(amount) {
            if (this.player.armor > 0) {
                const absorbed = Math.min(this.player.armor, Math.floor(amount * 0.6));
                this.player.armor -= absorbed;
                amount -= absorbed;
            }
            this.player.health = Math.max(0, this.player.health - amount);
            this.audio.playPlayerPain();
            this.setFace('pain', 0.5);

            if (this.player.health <= 0) {
                this.setFace('dead', 999);
            }
        }

        updateSprites(dt) {
            for (const s of this.sprites) {
                // Pickups
                if (s.state !== 'dead' && (s.type === 'medikit' || s.type === 'ammo' || s.type === 'armor')) {
                    const dist = Math.hypot(this.player.x - s.x, this.player.y - s.y);
                    if (dist < 0.6) {
                        if (s.type === 'medikit' && this.player.health < 100) {
                            this.player.health = Math.min(100, this.player.health + 25);
                            s.state = 'dead';
                            this.audio.playItemPickup();
                            this.setMessage('PICKED UP A MEDIKIT (+25 HP)');
                            this.setFace('evil', 0.5);
                        } else if (s.type === 'ammo') {
                            this.player.weapons[1].ammo = Math.min(this.player.weapons[1].maxAmmo, this.player.weapons[1].ammo + 20);
                            this.player.weapons[2].ammo = Math.min(this.player.weapons[2].maxAmmo, this.player.weapons[2].ammo + 8);
                            s.state = 'dead';
                            this.audio.playItemPickup();
                            this.setMessage('PICKED UP AMMO');
                        } else if (s.type === 'armor' && this.player.armor < 100) {
                            this.player.armor = Math.min(100, this.player.armor + 50);
                            s.state = 'dead';
                            this.audio.playItemPickup();
                            this.setMessage('PICKED UP ARMOR (+50)');
                        }
                    }
                    continue;
                }

                // Enemies
                if (s.type === 'zombieman' || s.type === 'imp') {
                    if (s.state === 'dead') continue;

                    const dx = this.player.x - s.x;
                    const dy = this.player.y - s.y;
                    const dist = Math.hypot(dx, dy);

                    // Wake up / chase player
                    if (dist < 8.0) {
                        if (s.state === 'idle') {
                            s.state = 'chase';
                            if (s.type === 'imp') this.audio.playDemonGrowl();
                        }
                    }

                    if (s.state === 'chase') {
                        // Move toward player if not too close
                        if (dist > 2.0) {
                            const angle = Math.atan2(dy, dx);
                            const speed = (s.type === 'imp' ? 1.4 : 1.1) * dt;
                            const nextX = s.x + Math.cos(angle) * speed;
                            const nextY = s.y + Math.sin(angle) * speed;
                            if (!this.isSolid(nextX, s.y)) s.x = nextX;
                            if (!this.isSolid(s.x, nextY)) s.y = nextY;
                        }

                        // Attack timer
                        s.attackTimer = (s.attackTimer || 0) + dt;
                        if (s.attackTimer >= 1.8 && dist < 7.0) {
                            s.attackTimer = 0;
                            s.state = 'attack';
                            if (s.type === 'zombieman') {
                                this.audio.playPistol();
                                this.damagePlayer(8);
                            } else {
                                this.audio.playDemonGrowl();
                                this.damagePlayer(14);
                            }
                            setTimeout(() => {
                                if (s.state === 'attack') s.state = 'chase';
                            }, 400);
                        }
                    }
                }
            }
        }

        // ======================================================================
        // 7. 3D RENDER LOOP (DDA Raycaster + Flats + Sprites + HUD)
        // ======================================================================
        render() {
            if (!this.buffer) return;

            // 1. Raycast Walls & Flats
            this.renderWorld();

            // 2. Render Billboarded Sprites
            this.renderSprites();

            // 3. Render Weapon Viewmodel
            this.renderWeapon();

            // 4. Render DOOM Status Bar HUD
            this.renderHUD();

            // Push pixel buffer to canvas
            if (this.ctx && this.imageData) {
                this.ctx.putImageData(this.imageData, 0, 0);
            }
        }

        renderWorld() {
            const buf = this.buffer;
            const px = this.player.x;
            const py = this.player.y;
            const pa = this.player.angle;
            const muzzleBonus = Math.floor(this.player.muzzleFlash * 120);

            // Half height of 3D view
            const halfView = VIEW_HEIGHT / 2;

            // Pre-fill ceiling and floor flats
            const ceilFlat = this.textureAtlas.flats[1];
            const floorFlat = this.textureAtlas.flats[0];

            for (let y = 0; y < VIEW_HEIGHT; y++) {
                const isFloor = y > halfView;
                const flat = isFloor ? floorFlat : ceilFlat;
                const p = isFloor ? (y - halfView) : (halfView - y);
                const rowDist = (halfView / p) * 1.0;

                // Lighting falloff by distance
                const falloff = Math.max(0.15, Math.min(1.0, 1.2 - rowDist * 0.15));

                const rayDirX0 = Math.cos(pa - FOV / 2);
                const rayDirY0 = Math.sin(pa - FOV / 2);
                const rayDirX1 = Math.cos(pa + FOV / 2);
                const rayDirY1 = Math.sin(pa + FOV / 2);

                const floorStepX = (rowDist * (rayDirX1 - rayDirX0)) / SCREEN_WIDTH;
                const floorStepY = (rowDist * (rayDirY1 - rayDirY0)) / SCREEN_WIDTH;

                let floorX = px + rowDist * rayDirX0;
                let floorY = py + rowDist * rayDirY0;

                for (let x = 0; x < SCREEN_WIDTH; x++) {
                    const tx = Math.floor((floorX * TEX_SIZE)) & (TEX_SIZE - 1);
                    const ty = Math.floor((floorY * TEX_SIZE)) & (TEX_SIZE - 1);
                    const color = flat[ty * TEX_SIZE + tx];

                    // Apply shade
                    const r = Math.min(255, Math.floor(((color & 0xFF) * falloff) + muzzleBonus));
                    const g = Math.min(255, Math.floor((((color >> 8) & 0xFF) * falloff) + muzzleBonus));
                    const b = Math.min(255, Math.floor((((color >> 16) & 0xFF) * falloff) + muzzleBonus));
                    buf[y * SCREEN_WIDTH + x] = rgba(r, g, b);

                    floorX += floorStepX;
                    floorY += floorStepY;
                }
            }

            // Raycast vertical wall columns
            for (let x = 0; x < SCREEN_WIDTH; x++) {
                const rayAngle = (pa - FOV / 2) + (x / SCREEN_WIDTH) * FOV;
                const rayDirX = Math.cos(rayAngle);
                const rayDirY = Math.sin(rayAngle);

                let mapX = Math.floor(px);
                let mapY = Math.floor(py);

                const deltaDistX = Math.abs(1 / (rayDirX || 0.0001));
                const deltaDistY = Math.abs(1 / (rayDirY || 0.0001));

                let stepX, stepY;
                let sideDistX, sideDistY;

                if (rayDirX < 0) {
                    stepX = -1;
                    sideDistX = (px - mapX) * deltaDistX;
                } else {
                    stepX = 1;
                    sideDistX = (mapX + 1.0 - px) * deltaDistX;
                }

                if (rayDirY < 0) {
                    stepY = -1;
                    sideDistY = (py - mapY) * deltaDistY;
                } else {
                    stepY = 1;
                    sideDistY = (mapY + 1.0 - py) * deltaDistY;
                }

                let hit = 0;
                let side = 0;
                let isDoor = false;

                // DDA loop
                while (hit === 0) {
                    if (sideDistX < sideDistY) {
                        sideDistX += deltaDistX;
                        mapX += stepX;
                        side = 0;
                    } else {
                        sideDistY += deltaDistY;
                        mapY += stepY;
                        side = 1;
                    }

                    if (mapX < 0 || mapX >= this.mapWidth || mapY < 0 || mapY >= this.mapHeight) {
                        hit = 1;
                        break;
                    }

                    const tile = this.map[mapY][mapX];
                    if (tile > 0) {
                        if (tile === 5) {
                            // Door check: sliding offset
                            const door = this.doors[`${mapX},${mapY}`];
                            const offset = door ? door.offset : 0.0;
                            if (offset < 0.95) {
                                hit = tile;
                                isDoor = true;
                            }
                        } else {
                            hit = tile;
                        }
                    }
                }

                // Calculate distance projected on camera direction
                let perpWallDist;
                if (side === 0) {
                    perpWallDist = (mapX - px + (1 - stepX) / 2) / rayDirX;
                } else {
                    perpWallDist = (mapY - py + (1 - stepY) / 2) / rayDirY;
                }

                // Fish-eye correction
                perpWallDist *= Math.cos(rayAngle - pa);
                this.zBuffer[x] = perpWallDist;

                // Wall height on screen
                const lineHeight = Math.floor(VIEW_HEIGHT / (perpWallDist || 0.001));
                const drawStart = Math.max(0, -lineHeight / 2 + halfView);
                const drawEnd = Math.min(VIEW_HEIGHT - 1, lineHeight / 2 + halfView);

                // Texture coordinates
                let wallX;
                if (side === 0) wallX = py + perpWallDist * rayDirY;
                else wallX = px + perpWallDist * rayDirX;
                wallX -= Math.floor(wallX);

                let texX = Math.floor(wallX * TEX_SIZE);
                if (side === 0 && rayDirX > 0) texX = TEX_SIZE - texX - 1;
                if (side === 1 && rayDirY < 0) texX = TEX_SIZE - texX - 1;

                // Sliding door texture offset
                if (isDoor) {
                    const door = this.doors[`${mapX},${mapY}`];
                    if (door) {
                        texX = Math.floor((wallX - door.offset) * TEX_SIZE);
                        if (texX < 0) continue; // Ray passes through open gap
                    }
                }

                const texture = this.textureAtlas.textures[hit] || this.textureAtlas.textures[1];

                // Lighting falloff with distance
                let shade = Math.max(0.1, Math.min(1.0, 1.3 - perpWallDist * 0.12));
                if (side === 1) shade *= 0.75; // Shading for perpendicular walls

                const step = TEX_SIZE / lineHeight;
                let texPos = (drawStart - halfView + lineHeight / 2) * step;

                for (let y = drawStart; y < drawEnd; y++) {
                    const texY = Math.floor(texPos) & (TEX_SIZE - 1);
                    texPos += step;
                    const col = texture[texY * TEX_SIZE + texX];

                    const r = Math.min(255, Math.floor(((col & 0xFF) * shade) + muzzleBonus));
                    const g = Math.min(255, Math.floor((((col >> 8) & 0xFF) * shade) + muzzleBonus));
                    const b = Math.min(255, Math.floor((((col >> 16) & 0xFF) * shade) + muzzleBonus));

                    buf[y * SCREEN_WIDTH + x] = rgba(r, g, b);
                }
            }
        }

        renderSprites() {
            const buf = this.buffer;
            const px = this.player.x;
            const py = this.player.y;
            const pa = this.player.angle;
            const halfView = VIEW_HEIGHT / 2;

            // Sort sprites by distance (Painter's algorithm)
            const sorted = this.sprites.map(s => {
                const dist = Math.hypot(s.x - px, s.y - py);
                return { s, dist };
            }).sort((a, b) => b.dist - a.dist);

            for (const { s, dist } of sorted) {
                if (dist < 0.2) continue;

                // Get sprite pixel data
                let spriteData = null;
                if (s.type === 'barrel') {
                    spriteData = (s.state === 'dead') ? this.spriteAtlas.sprites.explosion : this.spriteAtlas.sprites.barrel;
                } else if (s.type === 'medikit') {
                    if (s.state !== 'dead') spriteData = this.spriteAtlas.sprites.medikit;
                } else if (s.type === 'ammo') {
                    if (s.state !== 'dead') spriteData = this.spriteAtlas.sprites.ammo;
                } else if (s.type === 'armor') {
                    if (s.state !== 'dead') spriteData = this.spriteAtlas.sprites.armor;
                } else if (s.type === 'zombieman') {
                    if (s.state === 'dead') spriteData = this.spriteAtlas.sprites.zombieman_dead;
                    else if (s.state === 'attack') spriteData = this.spriteAtlas.sprites.zombieman_attack;
                    else spriteData = this.spriteAtlas.sprites.zombieman_walk;
                } else if (s.type === 'imp') {
                    if (s.state === 'dead') spriteData = this.spriteAtlas.sprites.imp_dead;
                    else if (s.state === 'attack') spriteData = this.spriteAtlas.sprites.imp_attack;
                    else spriteData = this.spriteAtlas.sprites.imp_walk;
                }

                if (!spriteData) continue;

                // Transform sprite position to camera space
                const spriteX = s.x - px;
                const spriteY = s.y - py;

                // Angle to sprite relative to player
                let spriteAngle = Math.atan2(spriteY, spriteX) - pa;
                while (spriteAngle < -Math.PI) spriteAngle += Math.PI * 2;
                while (spriteAngle > Math.PI) spriteAngle -= Math.PI * 2;

                if (Math.abs(spriteAngle) > FOV) continue;

                // Screen coordinates
                const screenX = Math.floor((SCREEN_WIDTH / 2) + Math.tan(spriteAngle) * (SCREEN_WIDTH / 2));
                const spriteHeight = Math.floor(VIEW_HEIGHT / dist);
                const spriteWidth = spriteHeight;

                const drawStartY = Math.max(0, -Math.floor(spriteHeight / 2) + halfView);
                const drawEndY = Math.min(VIEW_HEIGHT - 1, Math.floor(spriteHeight / 2) + halfView);
                const drawStartX = Math.max(0, Math.floor(screenX - spriteWidth / 2));
                const drawEndX = Math.min(SCREEN_WIDTH - 1, Math.floor(screenX + spriteWidth / 2));

                const shade = Math.max(0.15, Math.min(1.0, 1.2 - dist * 0.12));

                for (let stripe = drawStartX; stripe < drawEndX; stripe++) {
                    if (dist < this.zBuffer[stripe]) {
                        const texX = Math.floor(((stripe - (screenX - spriteWidth / 2)) * spriteData.w) / spriteWidth);

                        for (let y = drawStartY; y < drawEndY; y++) {
                            const d = y - halfView + spriteHeight / 2;
                            const texY = Math.floor((d * spriteData.h) / spriteHeight);
                            if (texX >= 0 && texX < spriteData.w && texY >= 0 && texY < spriteData.h) {
                                const col = spriteData.data[texY * spriteData.w + texX];
                                const alpha = (col >> 24) & 0xFF;
                                if (alpha > 50) {
                                    const r = Math.floor((col & 0xFF) * shade);
                                    const g = Math.floor(((col >> 8) & 0xFF) * shade);
                                    const b = Math.floor(((col >> 16) & 0xFF) * shade);
                                    buf[y * SCREEN_WIDTH + stripe] = rgba(r, g, b);
                                }
                            }
                        }
                    }
                }
            }
        }

        renderWeapon() {
            const buf = this.buffer;
            const weaponType = this.player.activeWeapon;
            const bx = Math.floor(this.player.bobX);
            const by = Math.floor(this.player.bobY) + Math.floor(this.player.recoil);
            this.player.recoil *= 0.85;

            // Draw Weapon Sprite at screen bottom-center
            const centerX = Math.floor(SCREEN_WIDTH / 2) + bx;
            const baseY = VIEW_HEIGHT + by;

            if (weaponType === 1) {
                // Pistol Viewmodel
                this.drawPistolViewmodel(centerX, baseY);
            } else {
                // Shotgun Viewmodel
                this.drawShotgunViewmodel(centerX, baseY);
            }

            // Draw Muzzle Flash Flame if active
            if (this.player.muzzleFlash > 0.1) {
                const flashH = Math.floor(this.player.muzzleFlash * 28);
                const flashW = Math.floor(this.player.muzzleFlash * 24);
                const fx = centerX - Math.floor(flashW / 2);
                const fy = baseY - 50 - flashH;

                for (let y = Math.max(0, fy); y < Math.min(VIEW_HEIGHT, fy + flashH); y++) {
                    for (let x = Math.max(0, fx); x < Math.min(SCREEN_WIDTH, fx + flashW); x++) {
                        buf[y * SCREEN_WIDTH + x] = rgba(255, 230, 80);
                    }
                }
            }
        }

        drawPistolViewmodel(cx, cy) {
            const buf = this.buffer;
            // Sleek pistol barrel & slide
            for (let y = cy - 40; y < cy; y++) {
                for (let x = cx - 8; x <= cx + 8; x++) {
                    if (y >= 0 && y < VIEW_HEIGHT && x >= 0 && x < SCREEN_WIDTH) {
                        const edge = x === cx - 8 || x === cx + 8;
                        const lum = edge ? 35 : 85 + (x - cx) * 3;
                        buf[y * SCREEN_WIDTH + x] = rgba(lum, lum + 5, lum + 8);
                    }
                }
            }
            // Glove / hand holding pistol
            for (let y = cy - 16; y < cy; y++) {
                for (let x = cx - 18; x <= cx + 18; x++) {
                    if (y >= 0 && y < VIEW_HEIGHT && x >= 0 && x < SCREEN_WIDTH) {
                        buf[y * SCREEN_WIDTH + x] = rgba(135, 95, 65); // Brown leather glove
                    }
                }
            }
        }

        drawShotgunViewmodel(cx, cy) {
            const buf = this.buffer;
            // Double barrel pump shotgun
            for (let y = cy - 55; y < cy; y++) {
                for (let x = cx - 14; x <= cx + 14; x++) {
                    if (y >= 0 && y < VIEW_HEIGHT && x >= 0 && x < SCREEN_WIDTH) {
                        const barrelSeam = (x === cx);
                        const isPump = (y > cy - 25);
                        if (isPump) {
                            // Ribbed wooden or polymer pump handle
                            const rib = (y % 4 === 0) ? 40 : 100;
                            buf[y * SCREEN_WIDTH + x] = rgba(rib, Math.floor(rib * 0.7), 35);
                        } else if (barrelSeam) {
                            buf[y * SCREEN_WIDTH + x] = rgba(20, 20, 25);
                        } else {
                            const d = Math.abs(x - cx);
                            const lum = 70 + (14 - d) * 4;
                            buf[y * SCREEN_WIDTH + x] = rgba(lum, lum, lum + 5);
                        }
                    }
                }
            }
            // Hands holding pump & grip
            for (let y = cy - 22; y < cy; y++) {
                for (let x = cx - 24; x <= cx - 12; x++) {
                    if (y >= 0 && y < VIEW_HEIGHT && x >= 0 && x < SCREEN_WIDTH) {
                        buf[y * SCREEN_WIDTH + x] = rgba(140, 100, 70);
                    }
                }
            }
        }

        // ======================================================================
        // 8. DOOM STATUS BAR HUD (Health, Armor, Ammo, Doomguy Face, Messages)
        // ======================================================================
        renderHUD() {
            const buf = this.buffer;
            const startY = VIEW_HEIGHT;

            // Gray/industrial status bar background with bevel border
            for (let y = startY; y < SCREEN_HEIGHT; y++) {
                for (let x = 0; x < SCREEN_WIDTH; x++) {
                    const isBorder = (y === startY || y === SCREEN_HEIGHT - 1 || x === 0 || x === SCREEN_WIDTH - 1);
                    if (isBorder) {
                        buf[y * SCREEN_WIDTH + x] = rgba(30, 30, 35);
                    } else {
                        buf[y * SCREEN_WIDTH + x] = rgba(55, 60, 65);
                    }
                }
            }

            // Draw classic stat panels
            // 1. AMMO: [x: 10 to 60]
            this.drawHudPanel(8, startY + 4, 52, 24, 'AMMO', `${this.player.weapons[this.player.activeWeapon].ammo}`);

            // 2. HEALTH: [x: 66 to 126]
            this.drawHudPanel(64, startY + 4, 60, 24, 'HEALTH', `${this.player.health}%`);

            // 3. DOOMGUY FACE: [x: 136 to 184]
            this.drawDoomguyFace(144, startY + 4);

            // 4. ARMOR: [x: 194 to 254]
            this.drawHudPanel(196, startY + 4, 60, 24, 'ARMOR', `${this.player.armor}%`);

            // 5. WEAPON INDICATOR: [x: 260 to 312]
            const wepName = this.player.activeWeapon === 2 ? 'SHOTGUN' : 'PISTOL';
            this.drawHudPanel(260, startY + 4, 52, 24, 'ARMS', wepName);

            // Top message line in 3D viewport if active
            if (this.player.messageTimer > 0) {
                this.drawTextMessage(10, 8, this.player.message);
            }
        }

        drawHudPanel(x, y, w, h, label, value) {
            const buf = this.buffer;
            // Dark recessed panel
            for (let py = y; py < y + h; py++) {
                for (let px = x; px < x + w; px++) {
                    const border = (px === x || px === x + w - 1 || py === y || py === y + h - 1);
                    buf[py * SCREEN_WIDTH + px] = border ? rgba(25, 25, 30) : rgba(15, 18, 20);
                }
            }
        }

        drawDoomguyFace(cx, cy) {
            const buf = this.buffer;
            const w = 24, h = 24;
            const hp = this.player.health;

            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const px = cx + x;
                    const py = cy + y;
                    if (px < 0 || px >= SCREEN_WIDTH || py < 0 || py >= SCREEN_HEIGHT) continue;

                    // Frame border
                    if (x === 0 || x === w - 1 || y === 0 || y === h - 1) {
                        buf[py * SCREEN_WIDTH + px] = rgba(25, 25, 30);
                        continue;
                    }

                    // Face skin / hair
                    const isHair = y <= 5 && (x >= 4 && x <= 19);
                    const isEye = (y === 9 && (x === 8 || x === 15));
                    const isMouth = (y === 16 && (x >= 9 && x <= 14));
                    const isBlood = (hp < 50 && ((x === 6 && y === 12) || (x === 17 && y === 14)));

                    if (isHair) {
                        buf[py * SCREEN_WIDTH + px] = rgba(80, 50, 30);
                    } else if (isEye) {
                        if (this.player.faceState === 'evil') {
                            buf[py * SCREEN_WIDTH + px] = rgba(255, 220, 0); // Grin eyes
                        } else if (hp <= 0) {
                            buf[py * SCREEN_WIDTH + px] = rgba(180, 30, 20); // Dead X eyes
                        } else {
                            buf[py * SCREEN_WIDTH + px] = rgba(40, 100, 220); // Blue eyes
                        }
                    } else if (isMouth) {
                        if (this.player.faceState === 'evil') {
                            buf[py * SCREEN_WIDTH + px] = rgba(240, 240, 240); // Evil grin teeth
                        } else if (hp < 20) {
                            buf[py * SCREEN_WIDTH + px] = rgba(80, 20, 20); // Grimace
                        } else {
                            buf[py * SCREEN_WIDTH + px] = rgba(120, 60, 50);
                        }
                    } else if (isBlood) {
                        buf[py * SCREEN_WIDTH + px] = rgba(200, 30, 30);
                    } else {
                        buf[py * SCREEN_WIDTH + px] = (hp > 0) ? rgba(225, 175, 135) : rgba(130, 130, 130);
                    }
                }
            }
        }

        drawTextMessage(x, y, text) {
            // Drawn directly onto canvas via ctx in browser, or into pixel buffer
            if (this.ctx) {
                this.ctx.fillStyle = '#facc15';
                this.ctx.font = '10px monospace';
                this.ctx.fillText(text, x, y + 10);
            }
        }
    }

    return DoomEngine;
});
