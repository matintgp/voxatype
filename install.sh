#!/usr/bin/env bash
set -euo pipefail

REPO="matintgp/voxatype"
API_URL="https://api.github.com/repos/${REPO}/releases/latest"

echo ""
echo "VOXATYPE // INSTALLER"
echo "Fetching latest release from GitHub (${REPO})..."

OS="$(uname -s)"
RELEASE_JSON="$(curl -fsSL "$API_URL")"

if [ "$OS" = "Darwin" ]; then
  DMG_URL="$(echo "$RELEASE_JSON" | grep -Eo 'https://[^"]+\.dmg' | head -n 1)"
  if [ -z "$DMG_URL" ]; then
    echo "Error: No macOS .dmg asset found in latest release." >&2
    exit 1
  fi
  TMP_DMG="/tmp/VoxaType.dmg"
  echo "Downloading macOS installer..."
  curl -fsSL "$DMG_URL" -o "$TMP_DMG"
  MOUNT_POINT="$(hdiutil attach "$TMP_DMG" -nobrowse | grep -Eo '/Volumes/.*' | head -n 1)"
  cp -R "${MOUNT_POINT}/VoxaType.app" /Applications/
  hdiutil detach "$MOUNT_POINT" >/dev/null
  rm -f "$TMP_DMG"
  ln -sf "/Applications/VoxaType.app" "$HOME/Desktop/VoxaType.app"
  echo "Installed to /Applications/VoxaType.app and linked on Desktop!"
  open "/Applications/VoxaType.app"

elif [ "$OS" = "Linux" ]; then
  APPIMAGE_URL="$(echo "$RELEASE_JSON" | grep -Eo 'https://[^"]+\.AppImage' | head -n 1)"
  if [ -z "$APPIMAGE_URL" ]; then
    echo "Error: No Linux .AppImage asset found in latest release." >&2
    exit 1
  fi
  mkdir -p "$HOME/.local/bin" "$HOME/.local/share/applications" "$HOME/.local/share/icons" "$HOME/Desktop"
  BIN_PATH="$HOME/.local/bin/voxatype"
  ICON_PATH="$HOME/.local/share/icons/voxatype.png"

  echo "Downloading VoxaType AppImage..."
  curl -fsSL "$APPIMAGE_URL" -o "$BIN_PATH"
  chmod +x "$BIN_PATH"

  curl -fsSL "https://raw.githubusercontent.com/${REPO}/main/assets/logo.png" -o "$ICON_PATH" || true

  DESKTOP_ENTRY="[Desktop Entry]
Name=VoxaType
Comment=Offline Multilingual Voice-to-Text & Voice Notes
Exec=${BIN_PATH}
Icon=${ICON_PATH}
Terminal=false
Type=Application
Categories=Utility;AudioVideo;"

  echo "$DESKTOP_ENTRY" > "$HOME/.local/share/applications/voxatype.desktop"
  echo "$DESKTOP_ENTRY" > "$HOME/Desktop/voxatype.desktop"
  chmod +x "$HOME/Desktop/voxatype.desktop"
  echo "Installed to ${BIN_PATH} and added Desktop shortcut!"
  nohup "$BIN_PATH" >/dev/null 2>&1 &
else
  echo "Unsupported OS: $OS. On Windows, run install.ps1 in PowerShell." >&2
  exit 1
fi
