import type { MouseEvent } from "react";
import { motion } from "framer-motion";
import { Settings } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { playRecordCue, playUiClick } from "../utils/sfx";

interface BrutalistBarProps {
  isRecording: boolean;
  levels: number[];
  lang: string;
  isDark?: boolean;
  onToggleRecord: () => void;
  onCycleLang: () => void;
  onOpenSettings: () => void;
  onCollapseToPet: () => void;
}

export function BrutalistBar({
  isRecording,
  levels,
  lang,
  isDark = false,
  onToggleRecord,
  onCycleLang,
  onOpenSettings,
  onCollapseToPet,
}: BrutalistBarProps) {
  const handleMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    getCurrentWindow().startDragging().catch(() => {});
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.94, y: 8 }}
      transition={{ duration: 0.12, ease: "linear" }}
      onMouseDown={handleMouseDown}
      className={`${
        isDark ? "brutal-dark bg-[#181818] text-[#F2F2F0]" : "bg-[#F2F2F0] text-black"
      } inline-flex items-stretch border-2 border-black brutal-3d-surface h-[40px] select-none cursor-grab active:cursor-grabbing`}
    >
      {/* Left: Record / Stop Button */}
      <button
        type="button"
        onClick={() => {
          playRecordCue(!isRecording);
          onToggleRecord();
        }}
        title="Start / Stop Recording"
        className={`flex items-center gap-1.5 px-2.5 border-r-2 border-black font-bold text-[11px] tracking-wider brutal-3d-key cursor-pointer outline-none focus:outline-none ${
          isRecording
            ? "bg-[#111111] text-white hover:bg-[#FF2A2A]"
            : "bg-[#FF2A2A] text-white hover:bg-black"
        }`}
      >
        <span
          className={`w-2 h-2 inline-block border border-black ${
            isRecording ? "bg-[#FF2A2A] animate-pulse" : "bg-white"
          }`}
        />
        <span>{isRecording ? "STOP" : "REC"}</span>
      </button>

      {/* Center: 3D Stepped Geometric Waveform (Draggable) */}
      <div
        className={`flex items-center justify-center gap-[2px] px-2.5 border-r-2 border-black min-w-[116px] ${
          isDark
            ? "bg-[#101010] shadow-[inset_1px_1px_0px_#000000]"
            : "bg-[#E8E8E3] shadow-[inset_1px_1px_0px_#C6C6BE]"
        }`}
      >
        {levels.map((lvl, idx) => {
          const heightPx = Math.max(3, Math.min(22, Math.round(lvl * 22)));
          const isAccent = isRecording && (idx % 4 === 1 || lvl > 0.65);
          return (
            <div
              key={idx}
              style={{ height: `${heightPx}px` }}
              className={`w-[3px] transition-[height] duration-75 ease-linear shadow-[1px_1px_0px_rgba(0,0,0,0.35)] ${
                isAccent
                  ? "bg-[#FF2A2A]"
                  : isDark
                  ? "bg-[#F2F2F0]"
                  : "bg-black"
              }`}
            />
          );
        })}
      </div>

      {/* Right 1: Language Micro-Badge */}
      <button
        type="button"
        onClick={() => {
          playUiClick();
          onCycleLang();
        }}
        title="Switch / Auto-Detect Language"
        className={`px-2 border-r-2 border-black flex items-center justify-center transition-colors cursor-pointer outline-none focus:outline-none brutal-3d-key ${
          isDark
            ? "hover:bg-[#F2F2F0] hover:text-black"
            : "hover:bg-black hover:text-[#F2F2F0]"
        }`}
      >
        <span className="border-[1.5px] border-current px-1 py-[1px] text-[10px] font-bold leading-none">
          {lang}
        </span>
      </button>

      {/* Right 2: Settings Icon Only */}
      <button
        type="button"
        onClick={() => {
          playUiClick();
          onOpenSettings();
        }}
        title="Settings & Model Hub"
        className={`px-2.5 border-r-2 border-black flex items-center justify-center transition-colors cursor-pointer outline-none focus:outline-none brutal-3d-key ${
          isDark
            ? "bg-[#1E1E1E] hover:bg-[#F2F2F0] hover:text-black"
            : "bg-[#F2F2F0] hover:bg-black hover:text-[#F2F2F0]"
        }`}
      >
        <Settings className="w-3.5 h-3.5 stroke-[2.2]" />
      </button>

      {/* Right 3: Minimize to 3D Pet */}
      <button
        type="button"
        onClick={() => {
          playUiClick();
          onCollapseToPet();
        }}
        title="Minimize to Pet"
        className={`px-2.5 font-bold text-[12px] transition-colors cursor-pointer outline-none focus:outline-none brutal-3d-key ${
          isDark
            ? "bg-[#262626] hover:bg-[#F2F2F0] hover:text-black"
            : "bg-[#E5E5DF] hover:bg-black hover:text-[#F2F2F0]"
        }`}
      >
        —
      </button>
    </motion.div>
  );
}
