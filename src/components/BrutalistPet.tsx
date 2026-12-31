import { useEffect, useState, type MouseEvent } from "react";
import { motion } from "framer-motion";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { playUiClick } from "../utils/sfx";

export type PetId = "tape-bot" | "brutal-cat" | "keycap-buddy" | "synth-orb";

export const PET_OPTIONS: { id: PetId; code: string; name: string }[] = [
  { id: "tape-bot", code: "01", name: "TAPE-BOT" },
  { id: "brutal-cat", code: "02", name: "BRUTAL-CAT" },
  { id: "keycap-buddy", code: "03", name: "KEYCAP-BUDDY" },
  { id: "synth-orb", code: "04", name: "SYNTH-ORB" },
];

type PetMood = "normal" | "look-left" | "look-right" | "happy" | "curious";

function usePetMood(isRecording: boolean, intervalMs = 1900) {
  const [mood, setMood] = useState<PetMood>("normal");

  useEffect(() => {
    if (isRecording) return;
    const moods: PetMood[] = [
      "normal",
      "look-left",
      "normal",
      "happy",
      "look-right",
      "curious",
      "normal",
    ];
    let idx = 0;
    const timer = setInterval(() => {
      idx = (idx + 1) % moods.length;
      setMood(moods[idx]);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [isRecording, intervalMs]);

  const eyeShift =
    mood === "look-left" ? -1.8 : mood === "look-right" ? 1.8 : 0;

  return { mood, eyeShift };
}

/* -------------------------------------------------------------------------- */
/* 01 // TAPE-BOT (Exact 3D Isometric Cassette Field Recorder)                */
/* -------------------------------------------------------------------------- */
function TapeBot3D({
  isRecording,
  isBlinking,
}: {
  isRecording: boolean;
  isBlinking: boolean;
}) {
  const { mood } = usePetMood(isRecording, 2000);
  const [hovered, setHovered] = useState(false);
  const spinning = isRecording || hovered || mood === "happy";

  return (
    <motion.svg
      width="94"
      height="94"
      viewBox="0 0 120 120"
      fill="none"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      animate={
        isRecording
          ? { y: [0, 1.5, 0] }
          : mood === "happy"
          ? { y: [0, -3, 0], rotate: [0, -1.5, 1.5, 0] }
          : { y: [0, -1.2, 0] }
      }
      transition={{
        duration: isRecording ? 0.35 : 2.2,
        repeat: Infinity,
        ease: "easeInOut",
      }}
    >
      {/* Cast Floor Shadow */}
      <polygon points="24,83 78,107 104,92 50,68" fill="#000000" />

      {/* Main Isometric Extruded Shell: Top + Right Side */}
      <path
        d="M22,22 L38,14 Q42,13 47,15 L91,33 Q96,35 96,41 L96,86 Q96,91 91,94 L77,102 L22,78 Z"
        fill="#C8C8C0"
        stroke="#000000"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Top Bright Highlight Face */}
      <polygon
        points="22,22 39,14 93,35 76,43"
        fill="#FFFFFF"
        stroke="#000000"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {/* Side Switch & Button Details */}
      <polygon
        points="82,48 90,44 90,56 82,60"
        fill="#E8E8E0"
        stroke="#000000"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <polygon
        points="82,66 90,62 90,77 82,81"
        fill="#DCDCD4"
        stroke="#000000"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      {/* Red 3D REC Button Flush on Top-Right */}
      <motion.g
        animate={isRecording ? { y: 2 } : { y: 0 }}
        transition={{ duration: 0.1 }}
      >
        <polygon
          points="59,23 70,18 83,23 72,28"
          fill="#FF5252"
          stroke="#000000"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <polygon
          points="59,23 72,28 72,33 59,28"
          fill="#FF2A2A"
          stroke="#000000"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <polygon
          points="72,28 83,23 83,28 72,33"
          fill="#CC1818"
          stroke="#000000"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </motion.g>

      {/* Main Front Concrete Face */}
      <path
        d="M20,25 Q20,20 25,22 L73,41 Q78,43 78,49 L78,97 Q78,103 72,100 L25,81 Q20,79 20,73 Z"
        fill="#F2F2F0"
        stroke="#000000"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* Inner Cassette Frame */}
      <polygon
        points="25,32 72,51 72,77 25,58"
        fill="#E2E2DA"
        stroke="#000000"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />

      {/* Pitch Black Cassette Window */}
      <polygon
        points="28,36 69,53 69,71 28,54"
        fill="#111111"
        stroke="#000000"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />

      {/* Left Tape Reel Eye (centered at 0,0 via translate so rotation never drifts) */}
      <g transform="translate(39, 50) rotate(-12)">
        <ellipse
          cx="0"
          cy="0"
          rx="6.2"
          ry="7.6"
          fill="#F2F2F0"
          stroke="#000000"
          strokeWidth="1.8"
        />
        {isBlinking && !isRecording ? (
          <line x1="-4" y1="0" x2="4" y2="0" stroke="#000000" strokeWidth="2.2" />
        ) : (
          <motion.g
            animate={
              spinning
                ? { rotate: 360 }
                : mood === "look-left"
                ? { rotate: -35 }
                : mood === "look-right"
                ? { rotate: 35 }
                : { rotate: 0 }
            }
            transition={
              spinning
                ? { duration: isRecording ? 0.65 : 1.4, repeat: Infinity, ease: "linear" }
                : { duration: 0.25 }
            }
          >
            <circle cx="0" cy="0" r="2.6" fill={isRecording ? "#FF2A2A" : "#111111"} />
            <line x1="0" y1="-6" x2="0" y2="-3.2" stroke="#000000" strokeWidth="1.6" />
            <line x1="0" y1="3.2" x2="0" y2="6" stroke="#000000" strokeWidth="1.6" />
          </motion.g>
        )}
      </g>

      {/* Right Tape Reel Eye (centered at 0,0 via translate so rotation never drifts) */}
      <g transform="translate(58, 57.8) rotate(-12)">
        <ellipse
          cx="0"
          cy="0"
          rx="6.2"
          ry="7.6"
          fill="#F2F2F0"
          stroke="#000000"
          strokeWidth="1.8"
        />
        {isBlinking && !isRecording ? (
          <line x1="-4" y1="0" x2="4" y2="0" stroke="#000000" strokeWidth="2.2" />
        ) : (
          <motion.g
            animate={
              spinning
                ? { rotate: 360 }
                : mood === "look-left"
                ? { rotate: -35 }
                : mood === "look-right"
                ? { rotate: 35 }
                : { rotate: 0 }
            }
            transition={
              spinning
                ? { duration: isRecording ? 0.65 : 1.4, repeat: Infinity, ease: "linear" }
                : { duration: 0.25 }
            }
          >
            <circle cx="0" cy="0" r="2.6" fill={isRecording ? "#FF2A2A" : "#111111"} />
            <line x1="0" y1="-6" x2="0" y2="-3.2" stroke="#000000" strokeWidth="1.6" />
            <line x1="0" y1="3.2" x2="0" y2="6" stroke="#000000" strokeWidth="1.6" />
          </motion.g>
        )}
      </g>

      {/* Bottom Cassette Trapezoid Bridge */}
      <polygon
        points="31,67 66,81 62,90 35,79"
        fill="#DCDCD4"
        stroke="#000000"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="41" cy="76" r="1.5" fill="#111111" />
      <circle cx="56" cy="82" r="1.5" fill="#111111" />
    </motion.svg>
  );
}

/* -------------------------------------------------------------------------- */
/* 02 // BRUTAL-CAT (Exact 3D Isometric Cube-Cat)                             */
/* -------------------------------------------------------------------------- */
function BrutalCat3D({
  isRecording,
  isBlinking,
}: {
  isRecording: boolean;
  isBlinking: boolean;
}) {
  const { mood, eyeShift } = usePetMood(isRecording, 1900);
  const [hovered, setHovered] = useState(false);

  return (
    <motion.svg
      width="94"
      height="94"
      viewBox="0 0 120 120"
      fill="none"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      animate={
        isRecording
          ? { y: [0, -2, 0] }
          : mood === "happy"
          ? { y: [0, -3.5, 0], rotate: [0, -1.5, 1.5, 0] }
          : { y: [0, -1.2, 0] }
      }
      transition={{
        duration: isRecording ? 0.45 : 2.2,
        repeat: Infinity,
        ease: "easeInOut",
      }}
    >
      {/* Cast Floor Shadow */}
      <polygon points="16,80 58,101 98,81 56,60" fill="#000000" />

      {/* Clean 3D Isometric Wagging Tail */}
      <motion.g
        animate={
          isRecording || hovered || mood === "happy"
            ? { rotate: [-5, 7, -5] }
            : { rotate: [-2, 3, -2] }
        }
        transition={{
          duration: isRecording || hovered ? 0.4 : 1.8,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        style={{ transformBox: "fill-box", transformOrigin: "bottom left" }}
      >
        <polygon points="82,73 98,65 103,67 87,75" fill="#FFFFFF" stroke="#000000" strokeWidth="1.8" strokeLinejoin="round" />
        <polygon points="82,73 87,75 87,80 82,78" fill="#F2F2F0" stroke="#000000" strokeWidth="1.8" strokeLinejoin="round" />
        <polygon points="87,75 103,67 103,72 87,80" fill="#C8C8C0" stroke="#000000" strokeWidth="1.8" strokeLinejoin="round" />
        <polygon points="97,53 103,50 103,72 97,75" fill="#C8C8C0" stroke="#000000" strokeWidth="1.8" strokeLinejoin="round" />
        <polygon points="93,51 97,53 97,75 93,73" fill="#F2F2F0" stroke="#000000" strokeWidth="1.8" strokeLinejoin="round" />
        {/* Red 3D Cube Tip */}
        <polygon points="92,43 99,39 106,42 99,46" fill="#FF5A5A" stroke="#000000" strokeWidth="1.8" strokeLinejoin="round" />
        <polygon points="92,43 99,46 99,54 92,51" fill="#FF2A2A" stroke="#000000" strokeWidth="1.8" strokeLinejoin="round" />
        <polygon points="99,46 106,42 106,50 99,54" fill="#CC1818" stroke="#000000" strokeWidth="1.8" strokeLinejoin="round" />
      </motion.g>

      {/* Right Side Cube Face */}
      <polygon
        points="56,54 84,40 84,82 56,96"
        fill="#C8C8C0"
        stroke="#000000"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Visor Wrap on Right Side */}
      <polygon
        points="56,66 84,52 84,64 56,78"
        fill="#111111"
        stroke="#000000"
        strokeWidth="2"
      />

      {/* Top Cube Face */}
      <polygon
        points="18,40 46,26 84,40 56,54"
        fill="#FFFFFF"
        stroke="#000000"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* Front Cube Face */}
      <polygon
        points="18,40 56,54 56,96 18,82"
        fill="#F2F2F0"
        stroke="#000000"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* Recessed Pitch Black OLED Visor */}
      <polygon
        points="18,52 56,66 56,78 18,64"
        fill="#111111"
        stroke="#000000"
        strokeWidth="2"
      />

      {/* Sleek Angled Cat Eyes */}
      {isBlinking && !isRecording ? (
        <>
          <line x1="23" y1="60" x2="32" y2="63" stroke="#F2F2F0" strokeWidth="2.2" />
          <line x1="41" y1="67" x2="50" y2="70" stroke="#F2F2F0" strokeWidth="2.2" />
        </>
      ) : mood === "happy" || hovered ? (
        <>
          <polyline points="23,63 27,59 32,66" stroke="#F2F2F0" strokeWidth="2.3" fill="none" />
          <polyline points="41,70 45,66 50,73" stroke="#F2F2F0" strokeWidth="2.3" fill="none" />
        </>
      ) : (
        <motion.g animate={{ x: eyeShift }} transition={{ duration: 0.18 }}>
          <polygon
            points="23,57 32,62 32,65 23,62"
            fill={isRecording ? "#FF2A2A" : "#F2F2F0"}
          />
          <polygon
            points="41,65 50,66 50,72 41,69"
            fill={isRecording ? "#FF2A2A" : "#F2F2F0"}
          />
        </motion.g>
      )}

      {/* Red 3D Square Nose */}
      <polygon points="34,69 39,66 44,68 39,71" fill="#FF5A5A" stroke="#000000" strokeWidth="1.6" />
      <polygon points="34,69 39,71 39,77 34,75" fill="#FF2A2A" stroke="#000000" strokeWidth="1.6" />
      <polygon points="39,71 44,68 44,74 39,77" fill="#CC1818" stroke="#000000" strokeWidth="1.6" />

      {/* Crisp 3D Black Triangular Ears Seated Inside Top Face */}
      <polygon
        points="27,39 30,21 39,42"
        fill="#181818"
        stroke="#000000"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <polygon
        points="30,21 37,24 39,42"
        fill="#3A3A3A"
        stroke="#000000"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <polygon
        points="49,47 56,28 63,46"
        fill="#181818"
        stroke="#000000"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <polygon
        points="56,28 63,31 63,46"
        fill="#3A3A3A"
        stroke="#000000"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </motion.svg>
  );
}

/* -------------------------------------------------------------------------- */
/* 03 // KEYCAP-BUDDY (Exact 3D Isometric Mechanical Keycap + Switch)          */
/* -------------------------------------------------------------------------- */
function KeycapBuddy3D({
  isRecording,
  isBlinking,
}: {
  isRecording: boolean;
  isBlinking: boolean;
}) {
  const { mood, eyeShift } = usePetMood(isRecording, 1800);
  const [hovered, setHovered] = useState(false);

  return (
    <motion.svg
      width="94"
      height="94"
      viewBox="0 0 120 120"
      fill="none"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      animate={
        isRecording
          ? { y: [0, 3, 0, 2, 0] }
          : mood === "happy"
          ? { y: [0, -3.5, 0], rotate: [0, -1.5, 1.5, 0] }
          : { y: [0, -1, 0] }
      }
      transition={{
        duration: isRecording ? 0.45 : 2.1,
        repeat: Infinity,
        ease: "easeInOut",
      }}
    >
      {/* Cast Floor Shadow */}
      <polygon points="18,86 60,106 102,86 60,66" fill="#000000" />

      {/* Mechanical Switch Housing Base with Splayed Feet */}
      <polygon
        points="22,74 58,90 96,72 60,56"
        fill="#262626"
        stroke="#000000"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <polygon
        points="22,74 58,90 58,99 22,83"
        fill="#3A3A3A"
        stroke="#000000"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <polygon
        points="58,90 96,72 96,81 58,99"
        fill="#1A1A1A"
        stroke="#000000"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* 3D Switch Legs */}
      <polygon points="28,85 35,88 35,96 28,93" fill="#222222" stroke="#000000" strokeWidth="1.8" />
      <polygon points="54,96 62,96 62,103 54,103" fill="#181818" stroke="#000000" strokeWidth="1.8" />
      <polygon points="82,79 89,75 89,83 82,87" fill="#141414" stroke="#000000" strokeWidth="1.8" />

      {/* Wide Flared-Skirt Mechanical Keycap */}
      <motion.g
        animate={isRecording ? { y: 4 } : hovered ? { y: -2 } : { y: 0 }}
        whileTap={{ y: 6 }}
        transition={{ duration: 0.1 }}
      >
        {/* Right Flared Side */}
        <polygon
          points="74,40 88,33 98,70 60,88"
          fill="#C8C8C0"
          stroke="#000000"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Wide Sculpted Keycap Top Dish */}
        <polygon
          points="32,32 54,22 88,33 74,40"
          fill="#FFFFFF"
          stroke="#000000"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Red LED Switch Top Cap */}
        <polygon
          points="53,27 60,24 68,27 61,30"
          fill="#FF5A5A"
          stroke="#000000"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <polygon
          points="53,27 61,30 61,34 53,31"
          fill="#FF2A2A"
          stroke="#000000"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <polygon
          points="61,30 68,27 68,31 61,34"
          fill="#CC1818"
          stroke="#000000"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* Wide Flared Front Slope */}
        <polygon
          points="32,32 74,40 60,88 16,70"
          fill="#F2F2F0"
          stroke="#000000"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />

        {/* Wide Recessed OLED Face Screen */}
        <polygon
          points="31,42 66,49 57,76 23,64"
          fill="#111111"
          stroke="#000000"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Expressive Pixel Face inside OLED */}
        {isRecording ? (
          <g>
            <rect x="34" y="49" width="4" height="4" fill="#FF2A2A" />
            <rect x="50" y="53" width="4" height="4" fill="#FF2A2A" />
            <rect x="40" y="58" width="3" height="5" fill="#F2F2F0" />
            <rect x="44" y="57" width="3" height="7" fill="#FF2A2A" />
            <rect x="48" y="60" width="3" height="4" fill="#F2F2F0" />
          </g>
        ) : isBlinking ? (
          <g>
            <line x1="33" y1="51" x2="39" y2="53" stroke="#F2F2F0" strokeWidth="2.2" />
            <line x1="49" y1="55" x2="55" y2="57" stroke="#F2F2F0" strokeWidth="2.2" />
          </g>
        ) : mood === "happy" || hovered ? (
          <g>
            <polyline points="33,53 36,49 39,55" stroke="#F2F2F0" strokeWidth="2.2" fill="none" />
            <polyline points="49,57 52,53 55,59" stroke="#F2F2F0" strokeWidth="2.2" fill="none" />
            <rect x="41" y="58" width="6" height="2.5" fill="#FF2A2A" />
          </g>
        ) : (
          <motion.g animate={{ x: eyeShift }} transition={{ duration: 0.18 }}>
            <rect x="34" y="50" width="4" height="4" fill="#F2F2F0" />
            <rect x="50" y="54" width="4" height="4" fill="#F2F2F0" />
            <rect x="41" y="58" width="6" height="2.2" fill="#F2F2F0" />
          </motion.g>
        )}
      </motion.g>
    </motion.svg>
  );
}

/* -------------------------------------------------------------------------- */
/* 04 // SYNTH-ORB (Exact 3D Isometric Pocket Radio / Synth)                  */
/* -------------------------------------------------------------------------- */
function SynthOrb3D({
  isRecording,
  isBlinking,
}: {
  isRecording: boolean;
  isBlinking: boolean;
}) {
  const { mood, eyeShift } = usePetMood(isRecording, 2000);
  const [hovered, setHovered] = useState(false);

  return (
    <motion.svg
      width="94"
      height="94"
      viewBox="0 0 120 120"
      fill="none"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      animate={
        isRecording
          ? { y: [0, -2, 0] }
          : mood === "happy"
          ? { y: [0, -3.5, 0], rotate: [0, -1.5, 1.5, 0] }
          : { y: [0, -1, 0] }
      }
      transition={{
        duration: isRecording ? 0.4 : 2.3,
        repeat: Infinity,
        ease: "easeInOut",
      }}
    >
      {/* Cast Floor Shadow */}
      <polygon points="24,84 68,106 102,88 58,66" fill="#000000" />

      {/* Red Telescoping Antenna */}
      <motion.g
        animate={
          isRecording || hovered
            ? { rotate: 6 }
            : mood === "curious"
            ? { rotate: -10 }
            : { rotate: 0 }
        }
        transition={{ duration: 0.25 }}
        style={{ transformBox: "fill-box", transformOrigin: "center" }}
      >
        <line x1="76" y1="30" x2="54" y2="11" stroke="#000000" strokeWidth="5.5" strokeLinecap="round" />
        <line x1="76" y1="30" x2="54" y2="11" stroke="#FF2A2A" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="54" cy="11" r="3.5" fill="#FF2A2A" stroke="#000000" strokeWidth="1.8" />
      </motion.g>

      {/* Right Side Extrusion */}
      <path
        d="M66,44 L86,34 Q90,36 90,42 L90,84 Q90,90 84,93 L66,102 Z"
        fill="#C8C8C0"
        stroke="#000000"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Rotary Encoder Knobs on Right Side */}
      <ellipse cx="81" cy="57" rx="4.5" ry="5.5" fill="#F2F2F0" stroke="#000000" strokeWidth="1.8" />
      <ellipse cx="81" cy="74" rx="4.5" ry="5.5" fill="#FF2A2A" stroke="#000000" strokeWidth="1.8" />

      {/* Top Extrusion */}
      <path
        d="M24,28 L44,18 Q48,17 53,19 L86,34 Q90,36 86,38 L66,48 L24,30 Z"
        fill="#FFFFFF"
        stroke="#000000"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* Main Front Rounded Concrete Body */}
      <path
        d="M22,32 Q22,27 27,29 L63,44 Q68,46 68,52 L68,97 Q68,103 62,100 L27,84 Q22,82 22,76 Z"
        fill="#F2F2F0"
        stroke="#000000"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* Matrix OLED Screen */}
      <polygon
        points="27,38 62,53 62,73 27,58"
        fill="#111111"
        stroke="#000000"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* OLED Matrix Eyes / Visualizer */}
      {isRecording ? (
        <g>
          <rect x="33" y="48" width="3" height="8" fill="#FF2A2A" />
          <rect x="39" y="46" width="3" height="12" fill="#F2F2F0" />
          <rect x="45" y="50" width="3" height="9" fill="#FF2A2A" />
          <rect x="51" y="51" width="3" height="11" fill="#F2F2F0" />
        </g>
      ) : isBlinking ? (
        <g>
          <line x1="33" y1="49" x2="39" y2="51.5" stroke="#F2F2F0" strokeWidth="2" />
          <line x1="49" y1="56" x2="55" y2="58.5" stroke="#F2F2F0" strokeWidth="2" />
        </g>
      ) : mood === "happy" || hovered ? (
        <g>
          <polyline points="33,51 36,47 39,53" stroke="#F2F2F0" strokeWidth="2" fill="none" />
          <polyline points="49,57 52,53 55,59" stroke="#F2F2F0" strokeWidth="2" fill="none" />
        </g>
      ) : (
        <motion.g animate={{ x: eyeShift }} transition={{ duration: 0.18 }}>
          <rect x="34" y="48" width="3.5" height="4" fill="#F2F2F0" />
          <rect x="50" y="55" width="3.5" height="4" fill="#F2F2F0" />
          <line x1="41" y1="57" x2="48" y2="60" stroke="#FF2A2A" strokeWidth="2" />
        </motion.g>
      )}

      {/* Perforated Speaker Grille Matrix */}
      {[0, 1, 2].map((row) =>
        [0, 1, 2, 3, 4, 5].map((col) => {
          const cx = 29 + col * 5.6;
          const cy = 65 + col * 2.3 + row * 5.2;
          return (
            <circle
              key={`${row}-${col}`}
              cx={cx}
              cy={cy}
              r="1.4"
              fill={isRecording && (row + col) % 3 === 0 ? "#FF2A2A" : "#111111"}
            />
          );
        })
      )}
    </motion.svg>
  );
}

interface PetArtworkProps {
  petId: PetId;
  isRecording: boolean;
  isBlinking: boolean;
  size?: number;
}

export function PetArtwork({
  petId,
  isRecording,
  isBlinking,
  size = 94,
}: PetArtworkProps) {
  const scale = size / 94;

  return (
    <div
      style={{
        transform: `scale(${scale})`,
        transformOrigin: "center",
      }}
      className="flex items-center justify-center"
    >
      {petId === "tape-bot" && (
        <TapeBot3D isRecording={isRecording} isBlinking={isBlinking} />
      )}
      {petId === "brutal-cat" && (
        <BrutalCat3D isRecording={isRecording} isBlinking={isBlinking} />
      )}
      {petId === "keycap-buddy" && (
        <KeycapBuddy3D isRecording={isRecording} isBlinking={isBlinking} />
      )}
      {petId === "synth-orb" && (
        <SynthOrb3D isRecording={isRecording} isBlinking={isBlinking} />
      )}
    </div>
  );
}

interface BrutalistPetProps {
  petId: PetId;
  isRecording: boolean;
  onExpand: () => void;
}

export function BrutalistPet({ petId, isRecording, onExpand }: BrutalistPetProps) {
  const [isBlinking, setIsBlinking] = useState(false);
  const [dragMoved, setDragMoved] = useState(false);

  useEffect(() => {
    const loop = setInterval(() => {
      setIsBlinking(true);
      setTimeout(() => setIsBlinking(false), 140);
    }, 3200);
    return () => clearInterval(loop);
  }, []);

  const handleMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    setDragMoved(false);
    const startX = e.clientX;
    const startY = e.clientY;

    const onMove = (ev: globalThis.MouseEvent) => {
      if (Math.abs(ev.clientX - startX) > 4 || Math.abs(ev.clientY - startY) > 4) {
        setDragMoved(true);
        window.removeEventListener("mousemove", onMove);
        getCurrentWindow().startDragging().catch(() => {});
      }
    };

    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0, y: 10 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      exit={{ scale: 0.85, opacity: 0, y: 8 }}
      whileTap={{ scale: 0.94, y: 2 }}
      transition={{ duration: 0.14, ease: "easeOut" }}
      onMouseDown={handleMouseDown}
      onClick={() => {
        if (!dragMoved) {
          playUiClick();
          onExpand();
        }
      }}
      title="Click to open VoxaType // Drag to move"
      className="select-none cursor-pointer flex flex-col items-center"
    >
      <PetArtwork petId={petId} isRecording={isRecording} isBlinking={isBlinking} size={74} />
    </motion.div>
  );
}
