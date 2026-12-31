import { useEffect, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { BrutalistBar } from "./components/BrutalistBar";
import { BrutalistPet, type PetId } from "./components/BrutalistPet";
import { CaptionBox } from "./components/CaptionBox";
import { SettingsWindow } from "./components/SettingsWindow";

interface CaptionUpdate {
  text: string;
  is_final: boolean;
  lang: string;
}

const BAR_COUNT = 20;
const LANG_MODES = ["AUTO", "FA", "EN", "AR"];

export function App() {
  const isSettingsView =
    new URLSearchParams(window.location.search).get("view") === "settings";

  const [isExpanded, setIsExpanded] = useState(false);
  const [petId, setPetId] = useState<PetId>(
    () => (localStorage.getItem("voxatype_pet") as PetId) || "keycap-buddy"
  );
  const [theme, setTheme] = useState<"light" | "dark">(
    () => (localStorage.getItem("voxatype_theme") as "light" | "dark") || "light"
  );
  const [autoHide, setAutoHide] = useState(
    () => localStorage.getItem("voxatype_autohide") !== "false"
  );
  const [autoCollapse, setAutoCollapse] = useState(
    () => localStorage.getItem("voxatype_autocollapse") === "true"
  );
  const [isRecording, setIsRecording] = useState(false);
  const [langIdx, setLangIdx] = useState(0);
  const [detectedLang, setDetectedLang] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [levels, setLevels] = useState<number[]>(() =>
    Array.from({ length: BAR_COUNT }, () => 0.12)
  );

  const hideTimerRef = useRef<number | null>(null);
  const behaviorRef = useRef({ autoHide, autoCollapse });
  behaviorRef.current = { autoHide, autoCollapse };

  useEffect(() => {
    if (isSettingsView) return;

    const clearTimers = () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };

    const unlistenState = listen<boolean>("recording-state", (event) => {
      setIsRecording(event.payload);
      if (event.payload) {
        clearTimers();
        setIsExpanded(true);
        setErrorMsg(null);
        setDetectedLang(null);
        setCaption("");
      } else if (behaviorRef.current.autoHide || behaviorRef.current.autoCollapse) {
        clearTimers();
        hideTimerRef.current = window.setTimeout(() => {
          if (behaviorRef.current.autoHide) setCaption("");
          if (behaviorRef.current.autoCollapse) setIsExpanded(false);
        }, 3000);
      }
    });

    const unlistenLevels = listen<number[]>("audio-levels", (event) => {
      setLevels(event.payload.slice(0, BAR_COUNT));
    });

    const unlistenCaption = listen<CaptionUpdate>("caption-update", (event) => {
      setCaption(event.payload.text);
      if (event.payload.lang) {
        setDetectedLang(event.payload.lang);
      }
      if (event.payload.is_final && (behaviorRef.current.autoHide || behaviorRef.current.autoCollapse)) {
        clearTimers();
        hideTimerRef.current = window.setTimeout(() => {
          if (behaviorRef.current.autoHide) setCaption("");
          if (behaviorRef.current.autoCollapse) setIsExpanded(false);
        }, 3000);
      }
    });

    const unlistenError = listen<string>("audio-error", (event) => {
      setErrorMsg(event.payload);
      setIsExpanded(true);
    });

    const unlistenPet = listen<PetId>("pet-changed", (event) => {
      setPetId(event.payload);
      localStorage.setItem("voxatype_pet", event.payload);
    });

    const unlistenTheme = listen<"light" | "dark">("theme-changed", (event) => {
      setTheme(event.payload);
      localStorage.setItem("voxatype_theme", event.payload);
    });

    const unlistenBehavior = listen<[boolean, boolean]>(
      "caption-behavior-changed",
      (event) => {
        const [hide, collapse] = event.payload;
        setAutoHide(hide);
        setAutoCollapse(collapse);
      }
    );

    return () => {
      clearTimers();
      unlistenState.then((fn) => fn());
      unlistenLevels.then((fn) => fn());
      unlistenCaption.then((fn) => fn());
      unlistenError.then((fn) => fn());
      unlistenPet.then((fn) => fn());
      unlistenTheme.then((fn) => fn());
      unlistenBehavior.then((fn) => fn());
    };
  }, [isSettingsView]);

  if (isSettingsView) {
    return <SettingsWindow />;
  }

  const activeLangLabel =
    LANG_MODES[langIdx] === "AUTO" && detectedLang
      ? detectedLang
      : LANG_MODES[langIdx];

  const handleToggleRecord = async () => {
    try {
      await invoke<boolean>("toggle_recording");
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleCycleLang = async () => {
    const nextIdx = (langIdx + 1) % LANG_MODES.length;
    setLangIdx(nextIdx);
    setDetectedLang(null);
    await invoke("set_lang_pref", { lang: LANG_MODES[nextIdx].toLowerCase() });
  };

  const displayCaption = errorMsg ? `ERR: ${errorMsg}` : caption;
  const isDark = theme === "dark";

  return (
    <main className="w-screen h-screen flex flex-col items-center justify-end pb-3 px-3 bg-transparent">
      <div className="flex flex-col items-center gap-1.5">
        <AnimatePresence>
          {isExpanded && (
            <CaptionBox text={displayCaption} isRecording={isRecording} isDark={isDark} />
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {isExpanded ? (
            <BrutalistBar
              key="bar"
              isRecording={isRecording}
              levels={levels}
              lang={activeLangLabel}
              isDark={isDark}
              onToggleRecord={handleToggleRecord}
              onCycleLang={handleCycleLang}
              onOpenSettings={() => invoke("open_settings_window")}
              onCollapseToPet={() => setIsExpanded(false)}
            />
          ) : (
            <BrutalistPet
              key="pet"
              petId={petId}
              isRecording={isRecording}
              onExpand={() => setIsExpanded(true)}
            />
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}

export default App;
