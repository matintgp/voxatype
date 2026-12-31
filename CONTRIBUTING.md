# Contributing to VoxaType

Thank you for considering contributing to **VoxaType**! Contributions of all kinds—bug reports, feature suggestions, UI/UX refinements, documentation improvements, and pull requests—are warmly welcomed.

---

## Ways to Contribute

- **Report Bugs:** Open a [Bug Report](https://github.com/matintgp/voxatype/issues/new?template=bug_report.yml) with your OS, VoxaType version, and steps to reproduce.
- **Suggest Features:** Open a [Feature Request](https://github.com/matintgp/voxatype/issues/new?template=feature_request.yml) describing the use case.
- **Submit Pull Requests:** Fix bugs, improve performance, or add new capabilities cleanly.

---

## Local Development Setup

### Prerequisites
- **[Rust](https://rustup.rs/)** (stable)
- **[Node.js](https://nodejs.org/)** (v20+)
- **[Tauri v2 Prerequisites](https://v2.tauri.app/start/prerequisites/)** for your OS

### Steps
```bash
# 1. Fork and clone the repository
git clone https://github.com/<your-username>/voxatype.git
cd voxatype

# 2. Install frontend dependencies
npm install

# 3. Run in development mode
npm run tauri dev
```

### Before Opening a Pull Request
1. Verify the TypeScript & Vite production build passes:
   ```bash
   npm run build
   ```
2. Verify the Rust backend compiles without errors:
   ```bash
   cargo check --manifest-path src-tauri/Cargo.toml
   ```
3. Keep changes focused, clean, and well-documented.
4. Keep the UI copy global and neutral (English by default, supporting all languages uniformly).

---

## Code of Conduct

Be respectful, constructive, and welcoming to everyone in issues and pull requests.
