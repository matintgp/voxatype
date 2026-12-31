import { useEffect, useState, type MouseEvent } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { PET_OPTIONS, PetArtwork, type PetId } from "./BrutalistPet";
import { NotesTab } from "./NotesTab";
import { isSfxMuted, playUiClick, setSfxMuted } from "../utils/sfx";

interface ModelPackInfo {
  id: string;
  label: string;
  langs: string[];
  size_mb: number;
  installed: boolean;
}

interface DownloadProgress {
  pack_id: string;
  percent: number;
  status: string;
}

type SettingsTab = "general" | "notes" | "hub" | "history";

const HOTKEY_OPTIONS = [
  { id: "alt+space", label: "ALT + SPACE" },
  { id: "ctrl+shift+space", label: "CTRL + SHIFT + SPACE" },
  { id: "ctrl+alt+v", label: "CTRL + ALT + V" },
  { id: "f9", label: "F9" },
];

export function SettingsWindow() {
  const [tab, setTab] = useState<SettingsTab>("general");
  const [selectedPet, setSelectedPet] = useState<PetId>(
    () => (localStorage.getItem("voxatype_pet") as PetId) || "keycap-buddy"
  );
  const [theme, setTheme] = useState<"light" | "dark">(
    () => (localStorage.getItem("voxatype_theme") as "light" | "dark") || "light"
  );
  const [packs, setPacks] = useState<ModelPackInfo[]>([]);
  const [activePack, setActivePack] = useState("en-fa");
  const [autoType, setAutoType] = useState(true);
  const [voiceCmds, setVoiceCmds] = useState(true);
  const [sfxMuted, setSfxMutedState] = useState(() => isSfxMuted());
  const [autostart, setAutostart] = useState(false);
  const [autoHide, setAutoHide] = useState(
    () => localStorage.getItem("voxatype_autohide") !== "false"
  );
  const [autoCollapse, setAutoCollapse] = useState(
    () => localStorage.getItem("voxatype_autocollapse") === "true"
  );
  const [hotkeyId, setHotkeyId] = useState("alt+space");
  const [hotkeyMode, setHotkeyMode] = useState<"toggle" | "ptt">("toggle");
  const [devices, setDevices] = useState<string[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<string>("");
  const [history, setHistory] = useState<string[]>([]);
  const [downloading, setDownloading] = useState<Record<string, DownloadProgress>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const refreshData = async () => {
    try {
      const [p, h, devs, autoRun] = await Promise.all([
        invoke<ModelPackInfo[]>("list_model_packs"),
        invoke<string[]>("get_history"),
        invoke<string[]>("list_input_devices"),
        invoke<boolean>("get_autostart_enabled"),
      ]);
      setPacks(p);
      setHistory(h);
      setDevices(devs);
      setAutostart(autoRun);
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  useEffect(() => {
    refreshData();

    const unlistenProgress = listen<DownloadProgress>("download-progress", (e) => {
      setDownloading((prev) => ({
        ...prev,
        [e.payload.pack_id]: e.payload,
      }));
    });

    const unlistenCaption = listen("caption-update", () => {
      invoke<string[]>("get_history").then(setHistory).catch(() => {});
    });

    return () => {
      unlistenProgress.then((fn) => fn());
      unlistenCaption.then((fn) => fn());
    };
  }, []);

  const isDark = theme === "dark";

  const handleSelectPet = async (petId: PetId) => {
    playUiClick();
    setSelectedPet(petId);
    localStorage.setItem("voxatype_pet", petId);
    await invoke("set_pet_style", { petId });
  };

  const handleToggleTheme = async () => {
    playUiClick();
    const next = isDark ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("voxatype_theme", next);
    await invoke("set_theme_mode", { theme: next });
  };

  const handleDownload = async (packId: string) => {
    playUiClick();
    setErrorMsg(null);
    try {
      const updated = await invoke<ModelPackInfo[]>("download_model_pack", { packId });
      setPacks(updated);
      setActivePack(packId);
      await invoke("set_active_pack", { packId });
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleSelectPack = async (packId: string) => {
    playUiClick();
    setActivePack(packId);
    await invoke("set_active_pack", { packId });
  };

  const handleToggleAutoType = async () => {
    playUiClick();
    const next = !autoType;
    setAutoType(next);
    await invoke("set_auto_type", { enabled: next });
  };

  const handleToggleVoiceCmds = async () => {
    playUiClick();
    const next = !voiceCmds;
    setVoiceCmds(next);
    await invoke("set_voice_commands", { enabled: next });
  };

  const handleToggleMute = () => {
    const nextMuted = !sfxMuted;
    setSfxMuted(nextMuted);
    setSfxMutedState(nextMuted);
    if (!nextMuted) playUiClick();
  };

  const handleToggleAutostart = async () => {
    playUiClick();
    const next = !autostart;
    try {
      await invoke("set_autostart_enabled", { enabled: next });
      setAutostart(next);
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleCaptionBehavior = async (nextHide: boolean, nextCollapse: boolean) => {
    playUiClick();
    setAutoHide(nextHide);
    setAutoCollapse(nextCollapse);
    localStorage.setItem("voxatype_autohide", String(nextHide));
    localStorage.setItem("voxatype_autocollapse", String(nextCollapse));
    await invoke("set_caption_behavior", {
      autoHide: nextHide,
      autoCollapse: nextCollapse,
    });
  };

  const handleHotkeyChange = async (nextId: string, nextMode: "toggle" | "ptt") => {
    playUiClick();
    setHotkeyId(nextId);
    setHotkeyMode(nextMode);
    try {
      await invoke("set_hotkey_config", { shortcutId: nextId, mode: nextMode });
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleDeviceChange = async (devName: string) => {
    playUiClick();
    setSelectedDevice(devName);
    await invoke("set_input_device", { device: devName || null });
  };

  const cardClass = isDark ? "border-2 border-black bg-[#202020]" : "border-2 border-black bg-white";
  const subHeaderClass = isDark
    ? "px-2.5 py-1.5 border-b-2 border-black bg-[#2A2A2A] text-[11px] font-bold tracking-wider"
    : "px-2.5 py-1.5 border-b-2 border-black bg-[#E5E5E0] text-[11px] font-bold tracking-wider";

  return (
    <div className={`w-screen h-screen p-2 bg-transparent flex ${isDark ? "brutal-dark" : ""}`}>
      <div
        className={`w-full h-full border-2 border-black brutal-3d-surface flex flex-col overflow-hidden ${
          isDark ? "bg-[#161616] text-[#F2F2F0]" : "bg-[#F2F2F0] text-black"
        }`}
      >
        {/* Title Bar */}
        <div
          onMouseDown={(e: MouseEvent<HTMLDivElement>) => {
            if ((e.target as HTMLElement).closest("button")) return;
            getCurrentWindow().startDragging().catch(() => {});
          }}
          className={`flex items-center justify-between px-3 py-1.5 border-b-2 border-black cursor-grab active:cursor-grabbing ${
            isDark ? "bg-[#222222]" : "bg-[#E5E5E0]"
          }`}
        >
          <div className="flex items-center gap-2 font-bold text-[12px] tracking-wider">
            <span className="w-2.5 h-2.5 bg-[#FF2A2A] border border-black inline-block" />
            <span>VOXATYPE // SETTINGS</span>
          </div>
          <button
            type="button"
            onClick={() => {
              playUiClick();
              invoke("hide_settings_window");
            }}
            className="border-2 border-black px-2 py-0.5 text-[11px] font-bold bg-[#F2F2F0] text-black hover:bg-[#FF2A2A] hover:text-white brutal-3d-key cursor-pointer outline-none"
          >
            [X]
          </button>
        </div>

        {/* Brutalist Tabs */}
        <div className="grid grid-cols-4 border-b-2 border-black text-[10px] font-bold tracking-wider">
          <button
            type="button"
            onClick={() => {
              playUiClick();
              setTab("general");
            }}
            className={`py-2 border-r-2 border-black cursor-pointer outline-none transition-colors ${
              tab === "general"
                ? isDark
                  ? "bg-[#161616] text-[#F2F2F0]"
                  : "bg-[#F2F2F0] text-black"
                : isDark
                ? "bg-[#242424] text-neutral-400 hover:bg-[#2E2E2E]"
                : "bg-[#D8D8D0] text-neutral-700 hover:bg-[#EAEAE4]"
            }`}
          >
            [GENERAL]
          </button>
          <button
            type="button"
            onClick={() => {
              playUiClick();
              setTab("notes");
            }}
            className={`py-2 border-r-2 border-black cursor-pointer outline-none transition-colors ${
              tab === "notes"
                ? isDark
                  ? "bg-[#161616] text-[#F2F2F0]"
                  : "bg-[#F2F2F0] text-black"
                : isDark
                ? "bg-[#242424] text-neutral-400 hover:bg-[#2E2E2E]"
                : "bg-[#D8D8D0] text-neutral-700 hover:bg-[#EAEAE4]"
            }`}
          >
            [NOTES]
          </button>
          <button
            type="button"
            onClick={() => {
              playUiClick();
              setTab("hub");
            }}
            className={`py-2 border-r-2 border-black cursor-pointer outline-none transition-colors ${
              tab === "hub"
                ? isDark
                  ? "bg-[#161616] text-[#F2F2F0]"
                  : "bg-[#F2F2F0] text-black"
                : isDark
                ? "bg-[#242424] text-neutral-400 hover:bg-[#2E2E2E]"
                : "bg-[#D8D8D0] text-neutral-700 hover:bg-[#EAEAE4]"
            }`}
          >
            [MODELS]
          </button>
          <button
            type="button"
            onClick={() => {
              playUiClick();
              setTab("history");
            }}
            className={`py-2 cursor-pointer outline-none transition-colors ${
              tab === "history"
                ? isDark
                  ? "bg-[#161616] text-[#F2F2F0]"
                  : "bg-[#F2F2F0] text-black"
                : isDark
                ? "bg-[#242424] text-neutral-400 hover:bg-[#2E2E2E]"
                : "bg-[#D8D8D0] text-neutral-700 hover:bg-[#EAEAE4]"
            }`}
          >
            [HISTORY]
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
          {errorMsg && (
            <div className="border-2 border-black bg-[#FF2A2A] text-white px-2.5 py-1.5 text-[11px] font-bold">
              ERR: {errorMsg}
            </div>
          )}

          {tab === "general" && (
            <>
              {/* 2x2 Pet Selector */}
              <div className={cardClass}>
                <div className={subHeaderClass}>
                  DESKTOP PET CHARACTER
                </div>
                <div className="grid grid-cols-2 gap-2 p-2.5">
                  {PET_OPTIONS.map((pet) => {
                    const isSelected = selectedPet === pet.id;
                    return (
                      <button
                        key={pet.id}
                        type="button"
                        onClick={() => handleSelectPet(pet.id)}
                        className={`border-2 border-black p-2 flex flex-col items-center gap-1.5 cursor-pointer outline-none brutal-3d-key ${
                          isSelected
                            ? isDark
                              ? "bg-[#2E2E2E] shadow-[inset_0_0_0_2px_#FF2A2A]"
                              : "bg-[#E9E9E2] shadow-[inset_0_0_0_2px_#FF2A2A]"
                            : isDark
                            ? "bg-[#181818] hover:bg-[#262626]"
                            : "bg-[#F2F2F0] hover:bg-white"
                        }`}
                      >
                        <PetArtwork
                          petId={pet.id}
                          isRecording={false}
                          isBlinking={false}
                          size={60}
                        />
                        <div className="w-full flex items-center justify-between text-[10px] font-bold border-t-2 border-black pt-1">
                          <span>
                            {pet.code} // {pet.name}
                          </span>
                          {isSelected && (
                            <span className="bg-[#FF2A2A] text-white px-1">ON</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Hotkey & Input Microphone */}
              <div className={`${cardClass} divide-y-2 divide-black`}>
                <div className={subHeaderClass}>HOTKEY & MICROPHONE</div>
                <div className="p-2.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold">SHORTCUT</span>
                  <select
                    value={hotkeyId}
                    onChange={(e) => handleHotkeyChange(e.target.value, hotkeyMode)}
                    className="border-2 border-black px-2 py-1 text-[11px] font-bold bg-[#F2F2F0] text-black outline-none cursor-pointer"
                  >
                    {HOTKEY_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="p-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold">TRIGGER MODE</div>
                    <div className="text-[10px] opacity-70">
                      {hotkeyMode === "ptt" ? "HOLD TO RECORD" : "PRESS TO START / STOP"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleHotkeyChange(hotkeyId, hotkeyMode === "toggle" ? "ptt" : "toggle")
                    }
                    className="border-2 border-black px-2.5 py-1 text-[11px] font-bold bg-[#F2F2F0] text-black hover:bg-black hover:text-white brutal-3d-key cursor-pointer outline-none"
                  >
                    {hotkeyMode === "ptt" ? "[PUSH-TO-TALK]" : "[TOGGLE]"}
                  </button>
                </div>

                <div className="p-2.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold">MICROPHONE</span>
                  <select
                    value={selectedDevice}
                    onChange={(e) => handleDeviceChange(e.target.value)}
                    className="max-w-[220px] border-2 border-black px-2 py-1 text-[11px] font-bold bg-[#F2F2F0] text-black outline-none cursor-pointer truncate"
                  >
                    <option value="">SYSTEM DEFAULT</option>
                    {devices.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Behavior, Theme & System Controls */}
              <div className={`${cardClass} divide-y-2 divide-black`}>
                <div className={subHeaderClass}>BEHAVIOR & SYSTEM</div>

                <div className="p-2.5 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold">AUTO-TYPE INTO ACTIVE APP</div>
                    <div className="text-[10px] opacity-70">TYPE DIRECTLY AT CURSOR</div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleAutoType}
                    className={`border-2 border-black px-3 py-1 text-[11px] font-bold brutal-3d-key cursor-pointer outline-none ${
                      autoType ? "bg-black text-[#F2F2F0]" : "bg-[#F2F2F0] text-black"
                    }`}
                  >
                    {autoType ? "[ON]" : "[OFF]"}
                  </button>
                </div>

                <div className="p-2.5 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold">VOICE COMMANDS</div>
                    <div className="text-[10px] opacity-70">
                      "NEW LINE" • "UNDO" (OR IN YOUR LANGUAGE)
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleVoiceCmds}
                    className={`border-2 border-black px-3 py-1 text-[11px] font-bold brutal-3d-key cursor-pointer outline-none ${
                      voiceCmds ? "bg-black text-[#F2F2F0]" : "bg-[#F2F2F0] text-black"
                    }`}
                  >
                    {voiceCmds ? "[ON]" : "[OFF]"}
                  </button>
                </div>

                <div className="p-2.5 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold">AUTO-HIDE CAPTION (3S)</div>
                    <div className="text-[10px] opacity-70">CLEAR BOX AFTER TYPING</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCaptionBehavior(!autoHide, autoCollapse)}
                    className={`border-2 border-black px-3 py-1 text-[11px] font-bold brutal-3d-key cursor-pointer outline-none ${
                      autoHide ? "bg-black text-[#F2F2F0]" : "bg-[#F2F2F0] text-black"
                    }`}
                  >
                    {autoHide ? "[ON]" : "[OFF]"}
                  </button>
                </div>

                <div className="p-2.5 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold">AUTO-COLLAPSE TO PET</div>
                    <div className="text-[10px] opacity-70">MINIMIZE BAR AFTER DICTATION</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCaptionBehavior(autoHide, !autoCollapse)}
                    className={`border-2 border-black px-3 py-1 text-[11px] font-bold brutal-3d-key cursor-pointer outline-none ${
                      autoCollapse ? "bg-black text-[#F2F2F0]" : "bg-[#F2F2F0] text-black"
                    }`}
                  >
                    {autoCollapse ? "[ON]" : "[OFF]"}
                  </button>
                </div>

                <div className="p-2.5 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold">SOUND EFFECTS</div>
                    <div className="text-[10px] opacity-70">CLICKS & RECORDING CUES</div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    className={`border-2 border-black px-3 py-1 text-[11px] font-bold brutal-3d-key cursor-pointer outline-none ${
                      !sfxMuted ? "bg-black text-[#F2F2F0]" : "bg-[#FF2A2A] text-white"
                    }`}
                  >
                    {sfxMuted ? "[MUTED]" : "[ON]"}
                  </button>
                </div>

                <div className="p-2.5 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold">APPEARANCE THEME</div>
                    <div className="text-[10px] opacity-70">LIGHT OR DARK MODE</div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleTheme}
                    className="border-2 border-black px-3 py-1 text-[11px] font-bold bg-[#F2F2F0] text-black hover:bg-black hover:text-white brutal-3d-key cursor-pointer outline-none"
                  >
                    {isDark ? "[DARK]" : "[LIGHT]"}
                  </button>
                </div>

                <div className="p-2.5 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold">LAUNCH AT WINDOWS STARTUP</div>
                    <div className="text-[10px] opacity-70">AUTO-RUN IN BACKGROUND</div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleAutostart}
                    className={`border-2 border-black px-3 py-1 text-[11px] font-bold brutal-3d-key cursor-pointer outline-none ${
                      autostart ? "bg-black text-[#F2F2F0]" : "bg-[#F2F2F0] text-black"
                    }`}
                  >
                    {autostart ? "[ON]" : "[OFF]"}
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === "notes" && <NotesTab isDark={isDark} />}

          {tab === "hub" && (
            <div className={cardClass}>
              <div className={subHeaderClass}>
                TINYASR LANGUAGE PACKS (~35 MB / INT4)
              </div>
              <div className="divide-y-2 divide-black">
                {packs.map((pack) => {
                  const prog = downloading[pack.id];
                  const isBusy = prog && prog.percent < 100;
                  const isActive = activePack === pack.id && pack.installed;

                  return (
                    <div
                      key={pack.id}
                      className="px-2.5 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[12px] font-bold truncate">{pack.label}</div>
                        <div className="text-[10px] opacity-70">
                          {pack.id.toUpperCase()} • {pack.size_mb} MB
                          {isBusy ? ` • ${prog.status}` : ""}
                        </div>
                      </div>

                      {pack.installed ? (
                        <button
                          type="button"
                          onClick={() => handleSelectPack(pack.id)}
                          className={`border-2 border-black px-2.5 py-1 text-[11px] font-bold brutal-3d-key cursor-pointer outline-none ${
                            isActive
                              ? "bg-[#FF2A2A] text-white"
                              : "bg-[#F2F2F0] text-black hover:bg-black hover:text-white"
                          }`}
                        >
                          {isActive ? "[ACTIVE]" : "[USE]"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={Boolean(isBusy)}
                          onClick={() => handleDownload(pack.id)}
                          className="border-2 border-black px-2.5 py-1 text-[11px] font-bold bg-[#F2F2F0] text-black hover:bg-black hover:text-white disabled:opacity-50 brutal-3d-key cursor-pointer outline-none"
                        >
                          {isBusy ? `${prog.percent}%` : "[DOWNLOAD]"}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === "history" && (
            <div className={cardClass}>
              <div className={subHeaderClass}>RECENT TRANSCRIPTIONS</div>
              {history.length === 0 ? (
                <div className="px-2.5 py-3 text-[11px] opacity-70">
                  NO TRANSCRIPTIONS YET. PRESS YOUR HOTKEY TO SPEAK.
                </div>
              ) : (
                <div className="divide-y-2 divide-black max-h-[340px] overflow-y-auto">
                  {history.map((item, idx) => (
                    <div
                      key={idx}
                      className="px-2.5 py-2 flex items-center justify-between gap-2"
                    >
                      <span dir="auto" className="text-[12px] truncate flex-1">
                        {item}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          playUiClick();
                          navigator.clipboard.writeText(item);
                        }}
                        className="border-2 border-black px-2 py-0.5 text-[10px] font-bold bg-[#F2F2F0] text-black hover:bg-black hover:text-white cursor-pointer outline-none"
                      >
                        [COPY]
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
