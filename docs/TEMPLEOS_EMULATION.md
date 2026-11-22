# Authentic TempleOS Emulation Architecture

> **The Sacred Tech (`ult`) — Chapter 21 Bare-Metal Hypervisor & In-Browser HolyC Virtualization**  
> *Technical Specification, Hardware Emulation Guide, Emergency Exit Safety Systems, and Open-Source Licensing*

---

## 1. Executive Summary & Architectural Overview

In **The Sacred Tech (`ult`)**, the pilgrimage across 22 chapters of systems architecture culminate at the **Altar of TempleOS** (Chapter 21). TempleOS stands as a monumental cultural and technical artifact: a monolithic, 64-bit, ring-0, identity-mapped operating system engineered from scratch by the late **Terry A. Davis (1969–2018)**. 

To bridge modern web clients with TempleOS without compromising user safety, browser sandboxing, or open-source software compliance, `ult` implements a **multi-tiered emulation and virtualization pipeline**:

```mermaid
flowchart TD
    subgraph Client ["Client Browser Runtime (ult)"]
        UI["Workspace UI (Alt+7 / Standalone templeos.html)"]
        Wizard["4-Step Emergency Exit Safety Wizard"]
        EscapeChord["Emergency Escape Chord (Ctrl+Alt+Shift+Esc/Q)"]
        HolyCJIT["In-Browser HolyC JIT Interpreter (app.js / HolyC)"]
        WASM_v86["v86 x86 WASM Emulator (BSD-2-Clause)"]
        RFB_noVNC["noVNC HTML5 RFB Client (MPL-2.0)"]
    end

    subgraph Network ["Bidirectional IPC / Networking Layer"]
        WSS["WebSocket Proxy (/ws/templeos)"]
        VNC_WS["Websockify VNC Bridge (Port 5900)"]
        TCP_Loopback["Loopback Telnet Socket (127.0.0.1:4444)"]
    end

    subgraph Host ["Host Virtualization Core (qemu_launcher.py)"]
        QEMU["QEMU x86_64 Hypervisor (GPL-2.0)"]
        MockServer["Multi-Threaded Mock HolyC Telnet Daemon"]
        DiskImg["save_data/templeos_core.img (256MB)"]
        ISO["save_data/TempleOS.ISO (Public Domain)"]
    end

    subgraph Native ["Alternative Native Tooling"]
        Aiwnios["Aiwnios HolyC WASM/C Runtime (MIT)"]
    end

    UI --> Wizard
    Wizard --> EscapeChord
    UI --> HolyCJIT
    UI --> WASM_v86
    UI --> RFB_noVNC
    
    UI <-->|JSON/Binary Frames| WSS
    RFB_noVNC <-->|RFB Protocol| VNC_WS
    
    WSS <--> TCP_Loopback
    TCP_Loopback <--> QEMU
    TCP_Loopback <--> MockServer
    
    VNC_WS <--> QEMU
    QEMU --> DiskImg
    QEMU --> ISO
    HolyCJIT -.-> Aiwnios
```

### Architectural Tiers

1. **Tier 1 (Client-Side In-Browser JIT)**: A lightweight, sandboxed JavaScript HolyC parser and JIT runner (`HolyC` engine in `client/app.js` and `client/templeos.html`). It handles basic HolyC statements, bare strings, `Print()` formatters, 64-bit integer math, loops, DolDoc commands (`Dir;`, `Type()`, `Cls`), and the `GodWord` random oracle with zero external dependencies.
2. **Tier 2 (Client-Side WASM Emulation via v86)**: Client-side x86 hardware virtualization compiled to WebAssembly. Allows running raw TempleOS ISO distributions entirely inside the browser's memory without local system installations or elevated privileges.
3. **Tier 3 (Host Hypervisor Virtualization via QEMU)**: Bare-metal x86_64 hardware emulation driven by `server/qemu_launcher.py`. Runs a full 512MB guest virtual machine with IDE disk storage, emulated VGA output (exposed optionally on VNC port 5900 via `noVNC`), and COM1 serial redirected to a loopback Telnet port (4444) bridged over WebSockets (`/ws/templeos`).
4. **Tier 4 (Native Runtime via Aiwnios)**: Standalone HolyC compilation to C/WASM via the open-source Aiwnios runtime, offering near-native execution performance for complex HolyC programs.

---

## 2. TempleOS 64-Bit Core Architecture & Hardware Model

TempleOS is deliberately engineered to reject the defensive computing paradigms of modern operating systems. It models a modern personal computer as if it were a 64-bit Commodore 64: open, unpartitioned, and granting the programmer unrestricted dominion over physical silicon.

```
+-------------------------------------------------------------------------+
|                              TEMPLEOS KERNEL                            |
|             (Ring 0 / CPL=0 - Single Privilege Level Execution)         |
+-------------------------------------------------------------------------+
|  DolDoc Engine    |  HolyC JIT Compiler  |  Task Scheduler (Adam Task)  |
|  (Text/3D Stream) |  (Single-Pass x86)   |  (Cooperative Multitasking)  |
+-------------------+----------------------+------------------------------+
|             Identity-Mapped 64-Bit Flat Physical Memory Space           |
|                (Virtual Address == Physical Address, 1:1)               |
+-------------------------------------------------------------------------+
|                                HARDWARE                                 |
|   Intel 8042 PS/2 Kbd/Mouse  |  640x480 16-Color VGA  |  PC Speaker Chirp|
+-------------------------------------------------------------------------+
```

### 2.1 Ring-0 Only Execution (Single Privilege Level)

In standard operating systems (Linux, Windows, macOS), the CPU leverages hardware privilege rings: Ring 3 for unprivileged user-space processes and Ring 0 for the kernel. Page table flags (`U/S` bit) enforce memory isolation, and system calls require high-overhead context transitions (`syscall`, `sysenter`, or software interrupts).

In contrast, **TempleOS runs exclusively in Ring 0 (CPL = 0)**:
- **No User/Kernel Boundary**: All user code, system utilities, window managers, games, and device drivers run at Ring 0.
- **Direct Hardware I/O**: Applications can directly execute privileged x86 instructions (`IN`, `OUT`, `CLI`, `STI`, `HLT`, `LIDT`, `MOV CR3`) without syscall overhead or driver abstractions.
- **Intrinsic Port Access**: In HolyC, reading or writing to physical ports is accomplished via built-in intrinsics:
  ```c
  U8 val = InU8(0x60);     // Direct read from PS/2 data port
  OutU8(0x61, val | 0x03);  // Enable PC speaker timer gate
  ```
- **Zero Memory Protection**: There are no segmentation faults or access violations. Any pointer can read or modify any physical memory address, including page tables, interrupt descriptor tables (IDT), and kernel text segments.

### 2.2 Identity-Mapped 64-Bit Flat Memory Space

Modern operating systems utilize Virtual Memory to provide every process with an isolated 48-bit or 57-bit virtual address space mapped via multi-tier page tables (PML4/PML5), which induces Translation Lookaside Buffer (TLB) misses and page fault handling.

TempleOS uses **Identity Mapping (1:1 Virtual-to-Physical Mapping)**:
- **`Virtual Address == Physical Address`**: For all mapped RAM, pointer `0x0000000010000000` translates directly to physical RAM address `0x10000000`.
- **Zero Address Translation Overhead**: Page table paging is technically active (as required by x86_64 Long Mode), but the paging tables (PML4, PDPT, PD, PT) map identical virtual and physical addresses.
- **Zero TLB Thrashing**: Context switches do not swap CR3 register pointers, eliminating the need to flush the TLB on task yields.
- **Memory Allocation via Adam Task**:
  - Memory is allocated from a global contiguous heap rooted at the Adam Task (`Fs`).
  - Primitives: `MAlloc(bytes)`, `CAlloc(bytes)`, `Free(ptr)`.
  - Memory blocks are allocated in powers-of-two slabs or contiguous chunk lists without memory fragmentation paging overhead.

### 2.3 Cooperative Multitasking Scheduler

TempleOS deliberately avoids aggressive preemptive multi-threading to eliminate race conditions, deadlock debugging, and mutex locking overhead:
- **Voluntary Yielding**: Tasks yield control voluntarily using `Yield()`, `Sleep()`, or by waiting on I/O event message queues (`ScanMsg()`, `GetMsg()`).
- **Low-Overhead Context Switching**: A task context switch only preserves and restores CPU general-purpose registers (`R15`..`RAX`), `RFLAGS`, and the stack pointer (`RSP`). Because CR3 never changes, switching takes only tens of nanoseconds.
- **The Adam Task (`Fs`)**:
  - The Adam Task is the father of all tasks, initialized at boot on Core 0.
  - Adam compiles system symbols into a global hash table (`Fs->hash_table`). All child tasks inherit Adam’s symbol table by reference.
  - When a task queries a function or variable, it traverses its local table; if not found, it traverses upward to Adam’s table.
- **Multi-Core SMP (Seth Tasks)**:
  - Multiprocessing follows a master-slave design: Core 0 runs Adam and interactive user tasks.
  - Secondary cores execute lightweight slave routines ("Seth Tasks") spawned via `Spawn(&SethCoreRoutine, NULL, "SethCore")`.

### 2.4 640x480 16-Color Standard VGA Display

Terry Davis mandated a strict hardware standard for TempleOS graphics:
- **Resolution**: Exactly `640 x 480` pixels.
- **Color Depth**: Exactly 16 fixed colors (4-bit indexed palette based on EGA/VGA standard colors).
- **Philosophical Covenant**: Terry likened the 640x480 16-color limitation to God’s covenant for the Third Temple—providing an accessible, uniform aesthetic reminiscent of the Commodore 64 and preventing graphic asset bloat.

#### The 16-Color TempleOS Palette

| Index | Name | Hex Code | Purpose / Usage |
|:---:|:---|:---:|:---|
| `0` | Black | `#000000` | Borders, shadows, console background |
| `1` | Blue | `#0000AA` | Classic TempleOS desktop background |
| `2` | Green | `#00AA00` | Vector wireframe grass, tree assets |
| `3` | Cyan | `#00AAAA` | Code keywords, editor borders |
| `4` | Red | `#AA0000` | Error messages, warning banners |
| `5` | Purple | `#AA00AA` | Vector accents, special tokens |
| `6` | Brown | `#AA5500` | Earth terrain, wood structures |
| `7` | Light Gray | `#AAAAAA` | Menu bars, default text background |
| `8` | Dark Gray | `#555555` | Lowlight shadows, disabled elements |
| `9` | Light Blue | `#5555FF` | Active window borders, links |
| `10` | Light Green | `#55FF55` | Success indicators, HolyC variables |
| `11` | Light Cyan | `#55FFFF` | Function identifiers, highlights |
| `12` | Light Red | `#FF5555` | Critical alerts, laser bolts |
| `13` | Light Purple | `#FF55FF` | Sacred relics, rare tokens |
| `14` | Yellow | `#FFFF55` | Command prompt (`HolyC>`), text cursors |
| `15` | White | `#FFFFFF` | Primary console text, window titles |

#### DolDoc System
Graphics and text in TempleOS are unified into a single stream known as **DolDoc**:
- Text documents can contain embedded 3D vector meshes, clickable hypertext links, live macros, sprite graphics, and collapsible trees.
- The screen is refreshed at a constant 30–60 Hz tick by the window manager iterating through the active task list and executing each task's `DrawIt()` callback.

### 2.5 Intel 8042 PS/2 Controller & Interrupts

Input handling bypasses modern USB and Human Interface Device (HID) class drivers:
- **Legacy Controller**: Communicates directly through the Intel 8042 controller on I/O ports `0x60` (data) and `0x64` (status/command).
- **Interrupts**:
  - `IRQ 1` (`INT 0x21`): PS/2 Keyboard interrupt service routine.
  - `IRQ 12` (`INT 0x2C`): PS/2 Mouse interrupt service routine.
- **Message Queues**: Interrupt handlers translate raw scan codes directly into HolyC task message structures (`MSG_KEY_DOWN`, `MSG_KEY_UP`, `MSG_MS_MOVE`, `MSG_MS_L_DOWN`), dispatching them into task FIFO buffers without passing through kernel abstraction layers.

---

## 3. Safety Warning Wizard & Emergency Exit Chord Architecture

### 3.1 The Need for an Emergency Breakout Mechanism

When emulating an authentic bare-metal x86 operating system inside modern desktop browsers, two critical browser APIs must be engaged to provide authentic interaction:
1. **Pointer Lock API (`requestPointerLock`)**: Captures the player's mouse cursor to provide unbounded relative mouse movements for TempleOS 3D games (such as *Talons.HC* and *CastleFrankenstein.HC*).
2. **Keyboard Lock API (`navigator.keyboard.lock()`)**: Traps key events (including `Esc`, `Tab`, and functional keys) so they are processed by the virtual machine rather than triggering browser defaults.

Because TempleOS runs in Ring 0 without standard OS desktop chrome, window borders, or "close" buttons, an unbriefed player can easily feel trapped if the guest enters a tight loop or locks the input devices.

To eliminate user panic and prevent lockups, `ult` mandates a **4-Step Emergency Exit Safety Warning Wizard** before entering the VM, paired with a dedicated **4-Key Emergency Exit Chord**.

---

### 3.2 The 4-Step Emergency Exit Safety Warning Wizard

Before launching a full-screen or focused TempleOS session, `ult` displays a high-contrast modal wizard:

```
+-------------------------------------------------------------------------+
|  ⚠️ TEMPLEOS HYPERVISOR SAFETY & EXIT WIZARD (Step 3 of 4)               |
+-------------------------------------------------------------------------+
|                                                                         |
|  You are about to enter a bare-metal 64-bit Ring 0 virtual machine.     |
|  Mouse and keyboard input will be locked to the guest OS.               |
|                                                                         |
|  EMERGENCY ESCAPE CHORD:                                                |
|  [ Ctrl ] + [ Alt ] + [ Shift ] + [ Esc ]                               |
|  (or Ctrl + Alt + Shift + Q)                                            |
|                                                                         |
|  TEST ESCAPE CHORD NOW TO PROCEED:                                      |
|  [ Press the 4 keys simultaneously in this window ]                     |
|                                                                         |
|  Status: WAITING FOR CHORD INPUT...                                     |
+-------------------------------------------------------------------------+
```

#### The Four Progressive Steps

```mermaid
flowchart LR
    S1["Step 1: Hypervisor & Sandbox Disclosure"]
    S2["Step 2: Input Grab & Pointer Lock Consent"]
    S3["Step 3: Escape Chord Rehearsal & Verification"]
    S4["Step 4: Clean Disconnect & Teardown Protocol"]

    S1 --> S2 --> S3 --> S4
```

1. **Step 1: Hypervisor & Sandbox Disclosure**
   - Discloses the virtualization tier (QEMU hypervisor on loopback port 4444, v86 client-side WASM, or local HolyC JIT).
   - Informs the user that TempleOS is an authentic single-address-space environment with cooperative scheduling.
2. **Step 2: Input Grab & Pointer Lock Consent**
   - Explains that the browser will request Pointer Lock and Keyboard Lock to capture raw PS/2 scan codes.
   - Clarifies that standard browser shortcuts (like `Ctrl+W` or back buttons) will be suppressed while inside the emulation canvas.
3. **Step 3: Escape Chord Rehearsal & Interactive Verification**
   - Displays the 4-key emergency escape chord: `Ctrl + Alt + Shift + Esc` (or `Ctrl + Alt + Shift + Q`).
   - Requires the user to **physically press the chord** inside an active test box to demonstrate muscle memory before the "Engage Altar" button is enabled.
4. **Step 4: Clean Disconnect & Teardown Protocol**
   - Assures the player that firing the emergency chord at any point will immediately:
     - Release browser Pointer Lock (`document.exitPointerLock()`).
     - Unlock the keyboard (`navigator.keyboard.unlock()`).
     - Sever the WebSocket/RFB stream.
     - Terminate or pause the WASM/QEMU guest thread.
     - Safely hot-port the player back to Outpost Zero at coordinate `(2,7)` in the overworld view.

---

### 3.3 The 4-Key Emergency Exit Chord: Technical Collision Analysis

The emergency exit chord is defined as:
$$\mathbf{Chord} = \{\text{Ctrl}\} + \{\text{Alt}\} + \{\text{Shift}\} + (\{\text{Esc}\} \lor \{\text{Q}\})$$

#### Why This Specific Chord Was Chosen

The chord was engineered following a comprehensive audit of TempleOS HolyC keyboard shortcuts, host OS shortcuts, and browser access keys to guarantee **absolute zero collision**:

| Shortcut Combination | Conflict / Usage in TempleOS & System | Verdict |
|:---|:---|:---:|
| `F1` .. `F12` | TempleOS standard shortcuts:<br>• `F1`: Master Help Doc<br>• `F2`: File Manager (`Dir;`)<br>• `F3`: GodWord Random Oracle<br>• `F4`: Auto-complete lookup<br>• `F5`: JIT Compile & Run current buffer<br>• `F6`: PC Speaker chirp / GodSong melody<br>• `F7`: FlightSim 3D Launcher<br>• `F8`: Castle Frankenstein 3D Launcher<br>• `F9`: AfterEgypt Launcher | ❌ **Collision** |
| `Ctrl + Alt + C` | TempleOS Break/Cls: Interrupts and kills the current running task | ❌ **Collision** |
| `Ctrl + Alt + X` | TempleOS Task Exit: Destroys current window and unlinks task | ❌ **Collision** |
| `Ctrl + Alt + T` | TempleOS Terminal Spawn: Spawns new user shell under Adam | ❌ **Collision** |
| `Esc` | TempleOS Doc Save & Exit: Commits DolDoc buffer and exits | ❌ **Collision** |
| `Shift + Esc` | TempleOS Doc Abort: Aborts DolDoc editor without saving changes | ❌ **Collision** |
| `Ctrl + Esc` | Windows Host: Opens Start Menu | ❌ **Host Conflict** |
| `Alt + Tab` / `Cmd + Tab`| Host OS Window Switching | ❌ **Host Conflict** |
| `Ctrl + C` / `Ctrl + Z` | Standard POSIX terminal interrupt/suspend signals | ❌ **Conflict** |
| **`Ctrl + Alt + Shift + Esc`** | **Unbound in TempleOS, HolyC, Windows, macOS, X11, and Browsers** | ✅ **Zero Collision** |
| **`Ctrl + Alt + Shift + Q`** | **Unbound secondary escape chord (comfortable on one hand)** | ✅ **Zero Collision** |

#### DOM Capture-Phase Implementation

The emergency exit listener attaches to the global `window` object on the **capture phase** (`capture: true`), intercepting key strokes before the virtual machine's canvas or WASM runtime can consume them:

```javascript
// High-priority capture-phase emergency escape listener
window.addEventListener("keydown", function(event) {
    const isEscapeChord = (
        event.ctrlKey &&
        event.altKey &&
        event.shiftKey &&
        (event.key === "Escape" || event.key === "q" || event.key === "Q")
    );

    if (isEscapeChord) {
        // Halt event propagation immediately
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();

        // 1. Release pointer and keyboard lock
        if (document.pointerLockElement) {
            document.exitPointerLock();
        }
        if (navigator.keyboard && navigator.keyboard.unlock) {
            navigator.keyboard.unlock();
        }

        // 2. Teardown active WebSocket bridges
        if (window.templeosSocket) {
            window.templeosSocket.close();
            window.templeosSocket = null;
        }

        // 3. Return player to Outpost Zero Overworld
        console.warn("🚨 EMERGENCY EXIT CHORD TRIGGERED: Safely exiting TempleOS...");
        hotPortToOutpostZero();
    }
}, { capture: true, passive: false });
```

---

## 4. Open-Source Tooling Landscape & Licensing Matrix

The TempleOS virtualization stack in `ult` orchestrates several foundational open-source technologies. Each component has been vetted for licensing compatibility and cleanroom boundary separation:

```
+-------------------------------------------------------------------------------------------+
|                                    OPEN-SOURCE ECOSYSTEM                                  |
+----------------------+----------------------+----------------------+----------------------+
|       TempleOS       |       Aiwnios        |         QEMU         |    noVNC / v86       |
|  (Terry A. Davis)    |    (Alec Murphy)     |   (Fabrice Bellard)  | (Open Source Teams)  |
|    Public Domain     |     MIT License      |       GPL-2.0        |   MPL-2.0 / BSD-2C   |
+----------------------+----------------------+----------------------+----------------------+
```

### 4.1 Component Breakdown

#### 1. TempleOS (Terry A. Davis, 1969–2018)
- **License**: **Public Domain**
- **Description**: Terry A. Davis explicitly uncopyrighted TempleOS, dedicating all source code, documentation, graphics, and music to the public domain with zero restrictions, royalties, or legal encumbrances.
- **Repository / Artifact**: Original distribution ISOs (`TempleOS.ISO`, ~17MB).

#### 2. Aiwnios HolyC Compiler & Runtime
- **License**: **MIT License**
- **Description**: An open-source, modern HolyC compiler, C/WASM runtime, and POSIX compatibility environment developed by Alec Murphy. Aiwnios permits native execution of HolyC applications on modern Linux, Windows, macOS, and WebAssembly without emulating the underlying x86 hardware.
- **Role in `ult`**: Powers fast, headless validation of HolyC compilation checksums and standalone non-virtualized HolyC execution.

#### 3. QEMU Hardware Hypervisor
- **License**: **GPL-2.0**
- **Description**: Industry-standard machine emulator and virtualizer founded by Fabrice Bellard. In `ult`, `qemu-system-x86_64` provides hardware-accurate full virtualization of x86_64 CPU instructions, 512MB RAM, IDE drive storage, and serial port emulation.
- **Process Isolation**: QEMU runs as an independent external process spawned by `server/qemu_launcher.py`. Communication occurs strictly over standard network sockets (`telnet:127.0.0.1:4444` and VNC `127.0.0.1:5900`), maintaining a clean license boundary that prevents GPL contamination of host or client game source code.

#### 4. noVNC HTML5 RFB/VNC Client
- **License**: **MPL-2.0 (Mozilla Public License 2.0)**
- **Description**: Open-source JavaScript VNC client rendering standard RFB (Remote FrameBuffer) streams into an HTML5 Canvas.
- **Role in `ult`**: Streams the raw 640x480 16-color VGA framebuffer from QEMU to the web browser when `ZEUS_TEMPLEOS_VNC=1` is enabled.

#### 5. v86 x86 WebAssembly Emulator
- **License**: **BSD-2-Clause**
- **Description**: A pure JavaScript and WebAssembly x86 PC emulator developed by Fabian Hemmer. Emulates a Pentium-class CPU, 8042 keyboard controller, VGA controller, and IDE storage inside the browser sandbox.
- **Role in `ult`**: Provides a zero-install fallback option allowing players to boot TempleOS directly on client hardware without running local servers or installing hypervisors.

---

### 4.2 Architectural & Licensing Comparison Matrix

| Component | License | Execution Environment | Hardware Emulated | Audio Support | Input Method | Primary Use Case in `ult` |
|:---|:---:|:---:|:---:|:---:|:---:|:---|
| **TempleOS Core** | **Public Domain** | Bare-metal x86_64 | Native PC Hardware | PC Speaker (Timer 2) | PS/2 Keyboard & Mouse | Original operating system image & HolyC libraries |
| **Aiwnios** | **MIT** | Native POSIX / WASM | None (C ABI Translation) | Host Audio ALSA/Pulse | Host Terminal / SDL2 | Headless HolyC script parsing & high-speed benchmarks |
| **QEMU** | **GPL-2.0** | Host Server Daemon | Full x86_64, IDE, VGA, COM1 | PC Speaker / AC97 | Emulated 8042 PS/2 | Tier 3 authoritative Chapter 21 Altar VM |
| **noVNC** | **MPL-2.0** | Browser DOM Canvas | None (RFB Client) | WebAudio (via bridge) | DOM Keydown / Mouse | Graphical 640x480 VNC viewer for QEMU desktop |
| **v86** | **BSD-2-Clause**| Client Browser WASM | x86 CPU, 8042, VGA, IDE | WebAudio PC Speaker | DOM Canvas Events | In-browser standalone zero-install HolyC desktop |
| **HolyC JIT (`app.js`)** | **MIT (Cleanroom)**| Client Browser JS | None (Pure JS Evaluator) | WebAudio Synthesizer | HTML Input Box | Instant interactive terminal (Alt+7 / Outpost Zero) |

---

## 5. Hot-Porting into TempleOS from Outpost Zero

### 5.1 In-Game Lore & Context

In *The Sacred Tech*, players begin at **Outpost Zero** (Map 0), the sanctuary at the edge of the digitized wastes. Here, survivors study the lost technologies of bare-metal computing before embarking across 22 chapters of compilation, memory layouts, neural tensors, and distributed state machines.

The physical embodiment of the HolyC compiler is the **Deity Terry Shrine**, situated at map coordinates `(2, 7)`.

```
Outpost Zero Map Grid (20x15):
(0,0)  ....................  (19,0)
.      🌲  🏠  🌲  🌲  🌲       .
.      🌲  [2,7]  🌲  🌲       .
.          🏛️ Deity Terry      .
.          Shrine              .
.                              .
(0,14) ....................  (19,14)
```

---

### 5.2 Hot-Port Vectors

Players can hot-port directly into TempleOS through two seamless mechanisms:

```mermaid
sequenceDiagram
    autonumber
    actor Player
    participant Overworld as Outpost Zero (Map 0)
    participant UI as Workspace Tab Strip
    participant Bridge as WebSocket Bridge (/ws/templeos)
    participant VM as TempleOS Kernel (QEMU / Mock)

    alt Vector A: Deity Terry Shrine Interaction
        Player->>Overworld: Navigate to coordinate (2,7)
        Player->>Overworld: Press SPACE / Click on Shrine [🏛️]
        Overworld->>Player: Display Inscription: "Run your own server. Own your own weights."
        Player->>Overworld: Select Dialogue Option: "Commune with Altar (Hot-Port)"
        Overworld->>UI: activateWorkspaceTab("templeos")
    else Vector B: Direct Hotkey Access
        Player->>UI: Press Keyboard Shortcut [Alt + 7]
        UI->>UI: activateWorkspaceTab("templeos")
    end

    UI->>Bridge: Open WebSocket (ws://localhost:8000/ws/templeos)
    Bridge->>VM: Connect TCP Loopback (127.0.0.1:4444)
    VM-->>Bridge: Emit Banner: "--- Terry's Sanctuary: Headless TempleOS Altar ---"
    Bridge-->>UI: Stream Telnet stdout into #templeos-output
    UI-->>Player: Display Live HolyC Prompt (HolyC>)
```

#### Vector A: Deity Terry Shrine at Map Coordinates `(2, 7)`
- **Location**: Coordinate `x = 2`, `y = 7` on Map 0 (`client/app.js:975`).
- **Entity**:
  ```javascript
  "2,7": {
      name: "Deity Terry Shrine",
      sprite: "🏛️",
      dialogue: "This is a Shrine of Terry the Divine Compiler. Long ago, he spoke directly to the bare metal, bypassing the monopolies' closed servers entirely. The shrine hums with raw 64-bit energy. Leave an offering of clean code.",
      options: [
          { text: "Inspect Shrine", reply: "The stone altar hums. A loopback connection is active on port 4444. An inscription reads: 'God said he speaks to me through the random number generator. I'm honestly not ruling it out.' — Terry, 2005" },
          { text: "Pray at shrine", reply: "You offer a perfectly formatted function with comprehensive docstrings. The shrine glows warmly. A single gold coin materializes from ring-0 memory. Terry approves." },
          { text: "Read inscriptions", reply: "'Run your own server. Own your own weights. If you need 800 dependencies to print Hello World, you have failed as a civilization.'" },
          { text: "Commune with Altar", action: "hotport_templeos" }
      ]
  }
  ```
- Selecting the altar connection triggers `activateWorkspaceTab("templeos")`, hot-porting the player directly to the compilation console while saving the player's overworld coordinate.

#### Vector B: Alt+7 Workspace Tab & UI Quick Access
- **Keybinding**: Pressing `Alt + 7` anywhere in the interface switches workspace focus directly to `#pane-templeos` via `activateWorkspaceTab("templeos")`.
- **URL Parameter Direct Boot**: Navigating to `/?tab=templeos` or `/#templeos` automatically activates the TempleOS terminal on initial page load.
- **Prologue Quick Access**: The opening narrative dialogue includes a direct `[🕊️ Open HolyC / TempleOS]` button that skips narrative text and hot-ports directly into the virtual shell.
- **Standalone Mode**: Clicking `[🖥️ Fullscreen Desktop ↗]` opens `client/templeos.html`, an isolated full-screen 640x480 desktop window equipped with preset application selectors (FlightSim, CastleFrankenstein, AfterEgypt, GodWord).

---

### 5.3 Serial WebSocket Handshake & Execution Pipeline

When the TempleOS tab activates:
1. `initTempleOSWebSocket()` connects to `/ws/templeos`.
2. The FastAPI backend (`server/main.py:730`) establishes an asynchronous TCP stream to loopback port `127.0.0.1:4444`.
3. If QEMU is running on `save_data/templeos_core.img`, input lines are transmitted as raw ASCII bytes into COM1; if running without QEMU, the backend multi-threaded mock server (`server/qemu_launcher.py`) intercepts the code.
4. Input lines are verified using HolyC lexical heuristics (`looks_like_holyc(code)`), and evaluated with deterministic 16-bit summation checksums (`holyc_checksum(code)`):
   $$\text{Checksum} = \left(\sum_{i=1}^{N} \text{byte}_i\right) \pmod{65536}$$
5. The compiler output and checksum strings are streamed back through the WebSocket and appended into the DOM container (`#templeos-output`).

---

## 6. Verification, Validation, and Test Suite

To maintain the architectural integrity of the TempleOS virtualization stack, `ult` includes automated tests spanning honesty verification, HolyC grammar validation, and narrative consistency.

### 6.1 Test Matrix

```
+-------------------------------------------------------------------------+
|                         ULT AUTOMATED TEST SUITE                        |
+-----------------------------------+-------------------------------------+
| Test File                         | Verification Scope                  |
+-----------------------------------+-------------------------------------+
| tests/test_holyc_interpreter.js   | In-browser HolyC parser, Print,     |
|                                   | math, loops, Dir, GodWord oracle    |
+-----------------------------------+-------------------------------------+
| tests/test_build_templeos_img_    | Validates script transparency;      |
| honesty.py                        | guarantees honest disk banner text  |
+-----------------------------------+-------------------------------------+
| tests/test_narrative_integrity.py | Validates 22 compilation gates,     |
|                                   | TempleOS demo apps & shrine wiring  |
+-----------------------------------+-------------------------------------+
```

---

### 6.2 Running the Test Suite

Execute all verification tests directly from the repository root:

```bash
# 1. Verify in-browser HolyC JavaScript/JIT execution
node tests/test_holyc_interpreter.js

# 2. Run TempleOS image provisioning honesty regression test
python3 tests/test_build_templeos_img_honesty.py

# 3. Verify narrative integrity, interactive apps, and chapter gates
python3 -m pytest tests/test_narrative_integrity.py

# 4. Run the complete test battery in one command
node tests/test_holyc_interpreter.js && \
python3 tests/test_build_templeos_img_honesty.py && \
python3 -m pytest tests/test_narrative_integrity.py
```

#### Expected Test Outputs

```
PASS test_holyc_interpreter
PASS test_build_templeos_img_honesty
============================= test session starts ==============================
platform darwin -- Python 3.9.6, pytest-8.4.2, pluggy-1.6.0
rootdir: /Users/admin/github_fleet/ult
collected 4 items

tests/test_narrative_integrity.py ....                                   [100%]

============================== 4 passed in 0.02s ===============================
```

---

### 6.3 Detailed Test Descriptions

#### 1. In-Browser HolyC JIT Unit Test (`tests/test_holyc_interpreter.js`)
Validates that the client-side JavaScript HolyC interpreter faithfully evaluates authentic HolyC idioms:
- **Bare Strings**: Validates that `"Divine OS\n";` prints cleanly without requiring an explicit `printf` call.
- **Formatted Strings**: Tests `Print("Val: %d, Str: %s\n", 42, "Sacred");` variable interpolation.
- **64-Bit Variable Declarations**: Ensures types `I64`, `U0`, `F64`, and `U8` parse correctly without JavaScript runtime errors.
- **Loop Summation**: Verifies arithmetic loop iteration (`for (I64 i = 1; i <= 10; i++)`).
- **Oracle & DolDoc Primitives**: Tests that `GodWord;` generates valid random vocabulary strings and `Dir;` lists the virtual file tree.

#### 2. Disk Image Honesty Test (`tests/test_build_templeos_img_honesty.py`)
A regression test that checks `setup/build_templeos_img.sh`:
- Prevents misleading claims: Asserts that the script clearly informs the user that it creates an unpartitioned, blank 256MB disk and downloads the ISO, rather than claiming to have installed TempleOS headlessly without manual user intervention.
- Ensures developer trust and prevents silent boot failures.

#### 3. Narrative & Application Integrity Test (`tests/test_narrative_integrity.py`)
- Verifies that all TempleOS demo programs (*Talons 3D Flight Simulator*, *Castle Frankenstein 3D*, *AfterEgypt*, *GodWord Oracle*, *GodSong*) are properly registered and runnable in the workspace.
- Validates that NPC dialogue dictionaries properly reference the Deity Terry Shrine and serial bridge endpoints.

---

## 7. Troubleshooting & Operational Runbook

### Issue: "TempleOS core image not found at save_data/templeos_core.img"
- **Cause**: QEMU image has not been built yet.
- **Resolution**: This is the default expected state. The server automatically activates the in-process multi-threaded HolyC mock server on port 4444. If authentic QEMU virtualization is desired:
  ```bash
  # Download ISO and allocate 256MB disk
  ./setup/build_templeos_img.sh
  
  # Boot QEMU interactively to complete TempleOS installation
  qemu-system-x86_64 -m 512M -cdrom save_data/TempleOS.ISO -hda save_data/templeos_core.img -boot d
  ```

### Issue: "Serial bridge connection refused on port 4444"
- **Cause**: Port 4444 is already bound by another daemon or blocked by host firewall.
- **Resolution**: Check active listening sockets:
  ```bash
  # Check if port 4444 is held
  lsof -i :4444
  
  # Restart the ult server stack
  python3 server/main.py
  ```

### Issue: "Browser cursor is locked in TempleOS window"
- **Cause**: Pointer Lock API engaged by 3D demo.
- **Resolution**: Press the **4-Key Emergency Escape Chord**:
  $$\mathbf{Ctrl} + \mathbf{Alt} + \mathbf{Shift} + \mathbf{Esc}$$
  or click the top navigation bar to release pointer lock and return to Outpost Zero.
