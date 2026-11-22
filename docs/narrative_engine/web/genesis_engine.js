/**
 * Genesis Narrative Boot Engine for 'The Sacred Tech' (ult)
 * Manages the interactive terminal boot sequence:
 * Void -> Wireframe Grid -> Vector Light -> 16-Color Terrain -> Audio Synthesis -> Living Party
 */

class GenesisEngine {
    constructor(canvasEl, terminalContainerEl, options = {}) {
        this.canvas = canvasEl;
        this.ctx = canvasEl ? canvasEl.getContext('2d') : null;
        this.terminal = terminalContainerEl;
        this.options = options;
        this.currentStage = 0;
        this.audioCtx = null;
        this.bgmOscillator = null;
        this.bgmGain = null;
        this.isComplete = false;

        this.stages = [
            {
                id: 0,
                name: "Unallocated Void",
                command: "init_realm()",
                prompt: "0x00000000 [NULL_PTR] > ",
                hint: "Allocate primary framebuffer in VRAM: type 'init_realm()'",
                aliases: ["init_realm()", "init_realm", "realm.init()", "boot()"],
                narrative: "Before the first instruction was fetched, the universe was an unchecked null pointer. And the Architect spoke, allocating the bounds of being."
            },
            {
                id: 1,
                name: "The Genesis of Light",
                command: "light.enable()",
                prompt: "0xA0000000 [VRAM_READY] > ",
                hint: "Engage monochrome luminance shading matrix: type 'light.enable()'",
                aliases: ["light.enable()", "light.enable", "light()", "render_pipeline.enable()"],
                narrative: "Let there be luminescence. The formula Y = 0.299R + 0.587G + 0.114B pierces the thermal noise, separating signal from dark."
            },
            {
                id: 2,
                name: "Materialization of the Terrain",
                command: "world.materialize(\"overworld\")",
                prompt: "0xA0000000 [VECTOR_ILLUM] > ",
                hint: "Map texture atlas and 16-color palette to terrain: type 'world.materialize(\"overworld\")'",
                aliases: [
                    "world.materialize(\"overworld\")",
                    "world.materialize('overworld')",
                    "world.materialize(overworld)",
                    "materialize()"
                ],
                narrative: "The abstract formulas condense into stone, timber, and moss. Memory cells commit to silicon: reality is no longer a concept, but a landscape."
            },
            {
                id: 3,
                name: "Harmonic Oscillation",
                command: "audio.synthesize(\"polyphonic_square\")",
                prompt: "0xA0000000 [WORLD_RENDERED] > ",
                hint: "Energize the 8-bit sound chip oscillators and sync APU clock: type 'audio.synthesize(\"polyphonic_square\")'",
                aliases: [
                    "audio.synthesize(\"polyphonic_square\")",
                    "audio.synthesize('polyphonic_square')",
                    "audio.synthesize()",
                    "sound.enable()"
                ],
                narrative: "The clock cycle begins its heartbeat. The silence of the void is broken by the sacred interval of the oscillators."
            },
            {
                id: 4,
                name: "Binding of the Apprentices",
                command: "bind_party([\"Kernel-Knight\", \"SQL-Seer\"])",
                prompt: "0xA0000000 [APU_ACTIVE] > ",
                hint: "Instantiate and bind the apprentice consciousness: type 'bind_party([\"Kernel-Knight\", \"SQL-Seer\"])'",
                aliases: [
                    "bind_party([\"Kernel-Knight\", \"SQL-Seer\"])",
                    "bind_party(['Kernel-Knight', 'SQL-Seer'])",
                    "bind_party([\"Knight\", \"Seer\"])",
                    "bind_party(['Knight', 'Seer'])",
                    "bind_party()"
                ],
                narrative: "You stand booted upon the soil of Outpost Zero. Abbott Posix gasps: 'The terminal... it took input! You have compiled standard output back into creation!'"
            }
        ];
    }

    /**
     * Initializes the Genesis state and attaches terminal event listeners.
     */
    init() {
        this.renderCanvas();
        this.renderTerminalUI();
    }

    /**
     * Processes command entered by the player in the terminal prompt.
     */
    processCommand(inputRaw) {
        const input = inputRaw.trim();
        const stage = this.stages[this.currentStage];

        if (!input) return { status: "empty" };

        if (input.toLowerCase() === "help") {
            return {
                status: "help",
                output: `Available foundation command: ${stage.command}\n${stage.hint}`
            };
        }

        // Match command or aliases
        const isMatch = stage.aliases.some(alias => 
            input.toLowerCase() === alias.toLowerCase() || 
            input.replace(/[\s"']/g, '').toLowerCase() === alias.replace(/[\s"']/g, '').toLowerCase()
        );

        if (isMatch) {
            this.executeStageTransition(this.currentStage);
            return {
                status: "success",
                narrative: stage.narrative,
                nextStage: this.currentStage
            };
        } else {
            return {
                status: "error",
                output: `CommandNotFound: '${input}' is unmapped in register table.\nHint: ${stage.hint}`
            };
        }
    }

    /**
     * Executes visual and acoustic side-effects for each stage.
     */
    executeStageTransition(stageIdx) {
        switch (stageIdx) {
            case 0: // init_realm() -> Wireframe Grid
                this.playDegaussSound();
                this.flashCRT();
                this.currentStage = 1;
                break;
            case 1: // light.enable() -> Phosphor Vector Ruins
                this.playCapacitorWhistle();
                this.currentStage = 2;
                break;
            case 2: // world.materialize() -> 16-Color Tiles
                this.playRelayClick();
                this.currentStage = 3;
                break;
            case 3: // audio.synthesize() -> Polyphonic WebAudio arpeggio
                this.playPolyphonicBootChime();
                this.currentStage = 4;
                break;
            case 4: // bind_party() -> Sprites spawn, Abbott Posix awakens
                this.playVictoryJingle();
                this.isComplete = true;
                if (typeof this.options.onGenesisComplete === "function") {
                    setTimeout(() => this.options.onGenesisComplete(), 2000);
                }
                break;
        }
        this.renderCanvas();
    }

    /**
     * Renders progressive visual layers onto the HTML5 Canvas.
     */
    renderCanvas() {
        if (!this.ctx || !this.canvas) return;
        const w = this.canvas.width;
        const h = this.canvas.height;

        // Stage 0: Pure black void
        if (this.currentStage === 0) {
            this.ctx.fillStyle = "#050508";
            this.ctx.fillRect(0, 0, w, h);
            // Blinking terminal cursor in the center of the void
            this.ctx.fillStyle = "#00ff66";
            this.ctx.font = "12px monospace";
            this.ctx.fillText("0x00000000 :: _", 40, 50);
            return;
        }

        // Stage 1: Green phosphor wireframe grid
        if (this.currentStage === 1) {
            this.ctx.fillStyle = "#050a06";
            this.ctx.fillRect(0, 0, w, h);
            this.ctx.strokeStyle = "rgba(0, 255, 102, 0.25)";
            this.ctx.lineWidth = 1;
            const step = 20;
            for (let x = 0; x < w; x += step) {
                this.ctx.beginPath();
                this.ctx.moveTo(x, 0);
                this.ctx.lineTo(x, h);
                this.ctx.stroke();
            }
            for (let y = 0; y < h; y += step) {
                this.ctx.beginPath();
                this.ctx.moveTo(0, y);
                this.ctx.lineTo(w, y);
                this.ctx.stroke();
            }
            return;
        }

        // Stage 2: Vector wireframe geometry of Outpost Zero
        if (this.currentStage === 2) {
            this.ctx.fillStyle = "#050a06";
            this.ctx.fillRect(0, 0, w, h);
            this.ctx.strokeStyle = "#33ff77";
            this.ctx.lineWidth = 1.5;

            // Draw wireframe temple altar & pillars
            this.ctx.strokeRect(100, 80, 240, 160); // Bunker walls
            this.ctx.strokeRect(180, 120, 80, 40);  // Terminal altar
            // Wireframe pine trees
            for (let tx of [40, 70, 360, 400]) {
                this.ctx.beginPath();
                this.ctx.moveTo(tx, 220);
                this.ctx.lineTo(tx + 15, 160);
                this.ctx.lineTo(tx + 30, 220);
                this.ctx.closePath();
                this.ctx.stroke();
            }
            return;
        }

        // Stage 3 & 4: 16-Color Materialized Overworld
        if (this.currentStage >= 3) {
            // Earth & Grass base
            this.ctx.fillStyle = "#2d4a22"; // Rich moss green
            this.ctx.fillRect(0, 0, w, h);

            // Cobblestone altar floor
            this.ctx.fillStyle = "#4a4e5a";
            this.ctx.fillRect(100, 80, 240, 160);

            // Altar stone pedestal
            this.ctx.fillStyle = "#7a8296";
            this.ctx.fillRect(180, 120, 80, 40);

            // Glowing terminal screen on altar
            this.ctx.fillStyle = "#00ff66";
            this.ctx.fillRect(205, 128, 30, 20);

            // Pine trees in color
            for (let tx of [40, 70, 360, 400]) {
                this.ctx.fillStyle = "#1b3317";
                this.ctx.beginPath();
                this.ctx.moveTo(tx, 220);
                this.ctx.lineTo(tx + 15, 160);
                this.ctx.lineTo(tx + 30, 220);
                this.ctx.fill();
            }

            // Stage 4: Light pulses from torches
            if (this.currentStage >= 4) {
                this.ctx.fillStyle = "rgba(255, 180, 50, 0.4)";
                this.ctx.beginPath();
                this.ctx.arc(140, 100, 25, 0, Math.PI * 2);
                this.ctx.arc(300, 100, 25, 0, Math.PI * 2);
                this.ctx.fill();
            }

            // Living World: Sprites spawn
            if (this.isComplete) {
                // Hero 1 (Kernel-Knight)
                this.ctx.fillStyle = "#3b82f6";
                this.ctx.fillRect(190, 175, 16, 24);
                // Hero 2 (SQL-Seer)
                this.ctx.fillStyle = "#8b5cf6";
                this.ctx.fillRect(230, 175, 16, 24);
                // Abbott Posix
                this.ctx.fillStyle = "#eab308";
                this.ctx.fillRect(210, 95, 16, 24);
            }
        }
    }

    /**
     * WebAudio Synthesizer: 60Hz hum + degauss pop.
     */
    playDegaussSound() {
        try {
            const AudioClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioClass) return;
            this.audioCtx = this.audioCtx || new AudioClass();
            const now = this.audioCtx.currentTime;

            // Frequency drop snap
            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(180, now);
            osc.frequency.exponentialRampToValueAtTime(35, now + 0.25);
            gain.gain.setValueAtTime(0.4, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);

            osc.connect(gain);
            gain.connect(this.audioCtx.destination);
            osc.start(now);
            osc.stop(now + 0.3);
        } catch (e) {
            console.warn("Audio unavailable in environment:", e);
        }
    }

    /**
     * WebAudio Synthesizer: High-frequency capacitor charge whistle.
     */
    playCapacitorWhistle() {
        try {
            if (!this.audioCtx) return;
            const now = this.audioCtx.currentTime;
            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(1200, now);
            osc.frequency.exponentialRampToValueAtTime(4800, now + 0.4);
            gain.gain.setValueAtTime(0.15, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

            osc.connect(gain);
            gain.connect(this.audioCtx.destination);
            osc.start(now);
            osc.stop(now + 0.45);
        } catch (e) {}
    }

    /**
     * WebAudio Synthesizer: Metallic relay latch click.
     */
    playRelayClick() {
        try {
            if (!this.audioCtx) return;
            const now = this.audioCtx.currentTime;
            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();
            osc.type = "square";
            osc.frequency.setValueAtTime(80, now);
            gain.gain.setValueAtTime(0.5, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

            osc.connect(gain);
            gain.connect(this.audioCtx.destination);
            osc.start(now);
            osc.stop(now + 0.08);
        } catch (e) {}
    }

    /**
     * WebAudio Synthesizer: Polyphonic arpeggiated boot chord (C3 -> G3 -> C4 -> Eb4).
     */
    playPolyphonicBootChime() {
        try {
            if (!this.audioCtx) return;
            const freqs = [130.81, 196.00, 261.63, 311.13];
            const now = this.audioCtx.currentTime;

            freqs.forEach((freq, idx) => {
                const osc = this.audioCtx.createOscillator();
                const gain = this.audioCtx.createGain();
                osc.type = "triangle";
                osc.frequency.value = freq;

                const start = now + (idx * 0.12);
                gain.gain.setValueAtTime(0, start);
                gain.gain.linearRampToValueAtTime(0.2, start + 0.05);
                gain.gain.exponentialRampToValueAtTime(0.001, start + 1.2);

                osc.connect(gain);
                gain.connect(this.audioCtx.destination);
                osc.start(start);
                osc.stop(start + 1.3);
            });
        } catch (e) {}
    }

    /**
     * WebAudio Synthesizer: Level-up victory flourish.
     */
    playVictoryJingle() {
        try {
            if (!this.audioCtx) return;
            const melody = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];
            const now = this.audioCtx.currentTime;

            melody.forEach((freq, idx) => {
                const osc = this.audioCtx.createOscillator();
                const gain = this.audioCtx.createGain();
                osc.type = "square";
                osc.frequency.value = freq;

                const start = now + (idx * 0.08);
                gain.gain.setValueAtTime(0.2, start);
                gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);

                osc.connect(gain);
                gain.connect(this.audioCtx.destination);
                osc.start(start);
                osc.stop(start + 0.3);
            });
        } catch (e) {}
    }

    /**
     * Visual CRT phosphor flash on primary allocation.
     */
    flashCRT() {
        if (!this.ctx || !this.canvas) return;
        this.ctx.fillStyle = "#ffffff";
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        setTimeout(() => this.renderCanvas(), 60);
    }

    renderTerminalUI() {
        // Hooks into DOM if terminal element is provided
        if (!this.terminal) return;
        const stage = this.stages[this.currentStage];
        this.terminal.innerHTML = `
            <div class="genesis-terminal-box" style="font-family: monospace; font-size: 11px; color: #00ff66;">
                <p style="color: #888;">[GENESIS.BOOT :: Stage ${this.currentStage}/4: ${stage.name}]</p>
                <p style="color: #4ade80;">Prompt: ${stage.hint}</p>
                <div style="display: flex; align-items: center; margin-top: 8px;">
                    <span style="color: #eab308; margin-right: 6px;">${stage.prompt}</span>
                    <input type="text" id="genesis-input" style="background: transparent; border: none; outline: none; color: #fff; font-family: monospace; font-size: 11px; flex: 1;" placeholder="${stage.command}" autofocus />
                </div>
            </div>
        `;

        const inputEl = this.terminal.querySelector("#genesis-input");
        if (inputEl) {
            inputEl.addEventListener("keydown", (e) => {
                if (e.key === "Enter") {
                    const result = this.processCommand(inputEl.value);
                    if (result.status === "success") {
                        this.renderTerminalUI();
                    } else if (result.status === "error") {
                        alert(result.output);
                    }
                }
            });
        }
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { GenesisEngine };
}
