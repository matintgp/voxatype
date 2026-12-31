import { motion } from "framer-motion";

interface CaptionBoxProps {
  text: string;
  isRecording: boolean;
  isDark?: boolean;
}

export function CaptionBox({ text, isRecording, isDark = false }: CaptionBoxProps) {
  if (!text && !isRecording) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 4 }}
      transition={{ duration: 0.1, ease: "linear" }}
      className={`max-w-[360px] border-2 border-black brutal-shadow-sm px-2.5 py-1.5 ${
        isDark
          ? "bg-[#181818] text-[#F2F2F0]"
          : "bg-[#F2F2F0] text-[#000000]"
      }`}
    >
      <div
        dir="auto"
        className="text-[12px] leading-snug font-medium tracking-tight break-words whitespace-pre-wrap"
      >
        {text || (
          <span className="text-neutral-500 uppercase text-[10px] tracking-wider">
            SPEAK NOW...
          </span>
        )}
        {isRecording && (
          <span
            className="brutal-cursor"
            style={{ backgroundColor: isDark ? "#F2F2F0" : "#000000" }}
          />
        )}
      </div>
    </motion.div>
  );
}
