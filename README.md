<p align="center">
  <img src="assets/banner.svg" alt="VoxaType Banner" width="100%" />
</p>

<p align="center">
  <a href="#features">Features</a> •
  <a href="#desktop-pet-companions">Desktop Pets</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#getting-started">Getting Started</a> •
  <a href="#privacy--security">Privacy</a> •
  <a href="#license--acknowledgments">License</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-000000?style=flat-square" alt="MIT License" />
  <img src="https://img.shields.io/badge/built%20with-Tauri%20v2%20%2B%20Rust-FF2A2A?style=flat-square" alt="Tauri v2 + Rust" />
  <img src="https://img.shields.io/badge/ASR-TinyASR%20(INT4)-000000?style=flat-square" alt="TinyASR INT4" />
  <img src="https://img.shields.io/badge/languages-75%2B-000000?style=flat-square" alt="75+ Languages" />
  <img src="https://img.shields.io/badge/privacy-100%25%20offline-000000?style=flat-square" alt="100% Offline" />
</p>

---

> [!NOTE]
> **100% On-Device & Zero Cloud:** VoxaType runs speech recognition, voice activity detection, and language identification locally on your CPU. Audio never leaves your machine.

<p align="center">
  <img src="assets/demo.gif" alt="VoxaType Demo" width="840" />
  <br />
  <sub><a href="assets/demo.mp4">Download / Watch 720p MP4 Promo</a></sub>
</p>

## Overview

**VoxaType** is a fast, ultra-lightweight desktop voice-to-text, live dictation, and voice notes application powered by [`TinyASR`](https://github.com/dkaraush/tinyasr) (INT4 quantized Zipformer models) and **Tauri v2**.

Instead of shipping multi-gigabyte models, VoxaType downloads only the modular **~30–38 MB** language packs you need alongside a **~4 MB** spoken language identifier (`TinyLID`). Trigger it from any application with a global hotkey, speak naturally in **75+ languages**, and watch your words stream live and type directly at your cursor—or capture thoughts inside the built-in **Voice Notes Pad**.

---

## Features

| Category | Capabilities |
| :--- | :--- |
| **Multilingual ASR** | 75+ languages & script variants • Automatic spoken language detection (`AUTO` via `TinyLID`) • Built-in Silero VAD |
| **Live Auto-Typing** | Streams text directly at your OS cursor in any app (browsers, chat, IDEs, editors) with full Unicode & RTL/LTR support |
| **Voice Notes Pad** | Built-in `[NOTES]` workspace with create, edit, rename (`[REN]`), delete (`[DEL]`), custom categories (`[+CAT]`), and direct `[● VOICE]` dictation |
| **Voice Commands** | Say `"New line"` / `"Enter"` or `"Undo"` / `"Scratch that"` (or the equivalent in your spoken language) |
| **Hotkeys & Modes** | `Alt + Space`, `Ctrl + Shift + Space`, `Ctrl + Alt + V`, or `F9` • Switch between **`[TOGGLE]`** and **`[PUSH-TO-TALK]`** |
| **Customization** | 4 animated Desktop Pets • Light & Dark themes • Microphone selector • Auto-hide caption (3s) • Auto-collapse • Mute SFX • Launch at startup |

---

## Desktop Pet Companions

When idle, VoxaType tucks into a compact, draggable **Desktop Pet** so it stays out of your way. Click the pet to expand the floating bar, or press your global hotkey from anywhere.

<table>
  <tr>
    <td align="center" width="25%">
      <img src="assets/pet-tape-bot.svg" width="84" alt="01 // TAPE-BOT" /><br />
      <strong>01 // TAPE-BOT</strong><br />
      <sub>Spinning cassette reel eyes</sub>
    </td>
    <td align="center" width="25%">
      <img src="assets/pet-brutal-cat.svg" width="84" alt="02 // BRUTAL-CAT" /><br />
      <strong>02 // BRUTAL-CAT</strong><br />
      <sub>Animated ears &amp; wagging tail</sub>
    </td>
    <td align="center" width="25%">
      <img src="assets/pet-keycap-buddy.svg" width="84" alt="03 // KEYCAP-BUDDY" /><br />
      <strong>03 // KEYCAP-BUDDY</strong><br />
      <sub>Tactile mechanical switch</sub>
    </td>
    <td align="center" width="25%">
      <img src="assets/pet-synth-orb.svg" width="84" alt="04 // SYNTH-ORB" /><br />
      <strong>04 // SYNTH-ORB</strong><br />
      <sub>Pocket synth &amp; matrix face</sub>
    </td>
  </tr>
</table>

---

## Architecture

```mermaid
flowchart LR
    A["Global Hotkey / Pet"] --> B["cpal Capture (16 kHz Mono)"]
    B --> C["Live RMS Waveform (60fps)"]
    B --> D["Speech Gate + Silero VAD"]
    D --> E["TinyLID (~4 MB)"]
    E --> F["TinyASR INT4 (~35 MB)"]
    F --> G["Caption Box / Notes Pad"]
    F --> H["OS Unicode Auto-Typer (enigo)"]
```

<details>
<summary><strong>Tech Stack &amp; Project Structure</strong> (click to expand)</summary>

### Tech Stack
| Layer | Technology |
| :--- | :--- |
| **Desktop Shell** | [Tauri v2](https://v2.tauri.app/) (Frameless transparent windows, System Tray, Global Shortcuts, Autostart) |
| **Backend & ASR** | [Rust](https://www.rust-lang.org/) + [`dkaraush/tinyasr`](https://github.com/dkaraush/tinyasr) |
| **Audio & Input** | [`cpal`](https://github.com/RustAudio/cpal) (16 kHz mono capture) + [`enigo`](https://github.com/enigo-rs/enigo) (OS-level Unicode typing) |
| **Model Downloads** | `ureq` + `flate2` (On-demand `.gz` decompression from Hugging Face) |
| **Frontend UI** | React 19 + TypeScript + Tailwind CSS v4 + Framer Motion + Web Audio API SFX |

### Project Structure
```text
├── assets/                    # Banner, mascot logo & pet showcase SVGs
├── docs/                      # Technical specification & roadmap
├── src/                       # React + TypeScript frontend
│   ├── components/
│   │   ├── BrutalistBar.tsx   # Floating control bar & live waveform
│   │   ├── BrutalistPet.tsx   # 4 interactive desktop pet characters
│   │   ├── CaptionBox.tsx     # Live streaming transcription overlay
│   │   ├── NotesTab.tsx       # Built-in categorized voice & text notes
│   │   └── SettingsWindow.tsx # Tabbed settings, model hub & history
│   └── utils/sfx.ts           # Zero-dependency Web Audio tactile SFX
├── src-tauri/                 # Rust backend & Tauri v2 configuration
│   └── src/
│       ├── asr.rs             # TinyASR streaming, TinyLID & voice commands
│       ├── audio.rs           # cpal 16 kHz capture & device selection
│       ├── models.rs          # Hugging Face model downloader & gunzip
│       ├── typer.rs           # OS Unicode typing & key simulation
│       └── lib.rs             # Tauri commands, tray, hotkeys & autostart
├── LICENSE                    # MIT License
└── README.md
```

</details>

---

## Getting Started

### One-Command Install (Recommended)

**Windows (PowerShell):**
```powershell
irm https://raw.githubusercontent.com/matintgp/voxatype/main/install.ps1 | iex
```

**macOS & Linux:**
```bash
curl -fsSL https://raw.githubusercontent.com/matintgp/voxatype/main/install.sh | bash
```
> Both installers fetch the latest release for your OS, install VoxaType, and place a shortcut icon on your Desktop.

<details>
<summary><strong>Build from Source (Developers)</strong></summary>

#### Prerequisites
- **[Rust](https://rustup.rs/)** (stable toolchain)
- **[Node.js](https://nodejs.org/)** (v20+)
- [Tauri v2 prerequisites](https://v2.tauri.app/start/prerequisites/) (WebView2 on Windows, pre-installed on Windows 10/11)

#### Run in Development
```bash
git clone https://github.com/matintgp/voxatype.git
cd voxatype
npm install
npm run tauri dev
```

#### Build Production Installer
```bash
npm run tauri build
```
Compiled binaries and platform installers (`.exe` / `.msi` on Windows, `.dmg` on macOS, `.AppImage` / `.deb` on Linux) are output to `src-tauri/target/release/bundle/`.

</details>

> [!TIP]
> **Quick Start:** Click the Desktop Pet $\rightarrow$ open **Settings (`⚙`)** $\rightarrow$ **`[MODELS]`** $\rightarrow$ download any ~35 MB language pack and click **`[USE]`**. Focus any app and press **`Alt + Space`** to dictate!

---

## Privacy & Security

- **100% Local Processing:** No audio recordings, transcripts, or telemetry ever leave your device.
- **On-Demand Model Downloads:** Network requests only occur when you explicitly click **`[DOWNLOAD]`** in `[MODELS]` to fetch open-source weights from Hugging Face.
- **Local Storage:** Models are stored locally (`%LOCALAPPDATA%/VoxaType/models` on Windows); notes and preferences stay on your machine.

---

## License & Acknowledgments

<p align="center">
  <img src="assets/logo.png" alt="VoxaType Logo" width="84" />
</p>

- **VoxaType** source code is licensed under the [MIT License](LICENSE).
- Speech recognition powered by **[TinyASR](https://github.com/dkaraush/tinyasr)** & **[TelegramMessenger/TinyASR](https://huggingface.co/TelegramMessenger/TinyASR)** (Apache 2.0 License) and **Silero VAD**.
- Built with **[Tauri v2](https://v2.tauri.app/)**.
