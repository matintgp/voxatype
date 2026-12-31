import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { playRecordCue, playUiClick } from "../utils/sfx";

export interface VoiceNote {
  id: string;
  title: string;
  category: string;
  content: string;
  updatedAt: string;
}

const DEFAULT_CATEGORIES = ["GENERAL", "WORK", "IDEAS", "TASKS"];

interface NotesTabProps {
  isDark: boolean;
}

export function NotesTab({ isDark }: NotesTabProps) {
  const [notes, setNotes] = useState<VoiceNote[]>(() => {
    try {
      const raw = localStorage.getItem("voxatype_notes");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [categories, setCategories] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem("voxatype_note_cats");
      return raw ? JSON.parse(raw) : DEFAULT_CATEGORIES;
    } catch {
      return DEFAULT_CATEGORIES;
    }
  });

  const [activeCat, setActiveCat] = useState<string>("ALL");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [newCatInput, setNewCatInput] = useState("");
  const [showNewCat, setShowNewCat] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const [noteLangIdx, setNoteLangIdx] = useState(0);
  const [liveTail, setLiveTail] = useState("");
  const NOTE_LANGS = ["AUTO", "EN", "FA", "AR"];

  useEffect(() => {
    localStorage.setItem("voxatype_notes", JSON.stringify(notes));
  }, [notes]);

  useEffect(() => {
    localStorage.setItem("voxatype_note_cats", JSON.stringify(categories));
  }, [categories]);

  // Listen to live ASR updates when dictating directly inside a note
  useEffect(() => {
    if (!editingId) return;

    const unlistenState = listen<boolean>("recording-state", (e) => {
      setIsDictating(e.payload);
      if (!e.payload) setLiveTail("");
    });

    const unlistenCaption = listen<{ text: string; is_final: boolean }>(
      "caption-update",
      (e) => {
        if (e.payload.is_final) {
          const finalChunk = e.payload.text.trim();
          if (finalChunk) {
            setNotes((prev) =>
              prev.map((n) =>
                n.id === editingId
                  ? {
                      ...n,
                      content: n.content
                        ? `${n.content.trimEnd()} ${finalChunk}`
                        : finalChunk,
                      updatedAt: new Date().toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      }),
                    }
                  : n
              )
            );
          }
          setLiveTail("");
        } else {
          setLiveTail(e.payload.text);
        }
      }
    );

    return () => {
      unlistenState.then((fn) => fn());
      unlistenCaption.then((fn) => fn());
    };
  }, [editingId]);

  const handleNewNote = () => {
    playUiClick();
    const cat = activeCat === "ALL" ? categories[0] || "GENERAL" : activeCat;
    const note: VoiceNote = {
      id: `${Date.now()}`,
      title: `NOTE // ${notes.length + 1}`,
      category: cat,
      content: "",
      updatedAt: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
    setNotes((prev) => [note, ...prev]);
    setEditingId(note.id);
  };

  const handleDelete = (id: string) => {
    playUiClick();
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const handleStartRename = (note: VoiceNote) => {
    playUiClick();
    setRenamingId(note.id);
    setRenameDraft(note.title);
  };

  const handleCommitRename = (id: string) => {
    const trimmed = renameDraft.trim();
    if (trimmed) {
      setNotes((prev) =>
        prev.map((n) => (n.id === id ? { ...n, title: trimmed } : n))
      );
    }
    setRenamingId(null);
  };

  const handleAddCategory = () => {
    playUiClick();
    const clean = newCatInput.trim().toUpperCase();
    if (clean && !categories.includes(clean)) {
      setCategories((prev) => [...prev, clean]);
      setActiveCat(clean);
    }
    setNewCatInput("");
    setShowNewCat(false);
  };

  const handleToggleDictate = async () => {
    playRecordCue(!isDictating);
    // Temporarily disable global OS auto-typing while dictating inside the Notes editor
    await invoke("set_auto_type", { enabled: false });
    await invoke<boolean>("toggle_recording");
  };

  const handleCloseEditor = async () => {
    playUiClick();
    if (isDictating) {
      await invoke<boolean>("toggle_recording");
    }
    await invoke("set_auto_type", { enabled: true });
    setEditingId(null);
  };

  const cardClass = isDark
    ? "border-2 border-black bg-[#202020]"
    : "border-2 border-black bg-white";
  const subHeaderClass = isDark
    ? "px-2.5 py-1.5 border-b-2 border-black bg-[#2A2A2A] text-[11px] font-bold tracking-wider"
    : "px-2.5 py-1.5 border-b-2 border-black bg-[#E5E5E0] text-[11px] font-bold tracking-wider";

  const activeNote = notes.find((n) => n.id === editingId) || null;
  const filteredNotes =
    activeCat === "ALL" ? notes : notes.filter((n) => n.category === activeCat);

  if (activeNote) {
    return (
      <div className={`${cardClass} flex flex-col h-full`}>
        {/* Editor Header */}
        <div className={`${subHeaderClass} flex items-center justify-between gap-2`}>
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleCloseEditor}
              className="border-2 border-black px-2 py-0.5 text-[10px] font-bold bg-[#F2F2F0] text-black hover:bg-black hover:text-white brutal-3d-key cursor-pointer outline-none"
            >
              [← BACK]
            </button>
            <span className="truncate font-bold">{activeNote.title}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <select
              value={activeNote.category}
              onChange={(e) => {
                playUiClick();
                const nextCat = e.target.value;
                setNotes((prev) =>
                  prev.map((n) =>
                    n.id === activeNote.id ? { ...n, category: nextCat } : n
                  )
                );
              }}
              className="border-2 border-black px-1.5 py-0.5 text-[10px] font-bold bg-[#F2F2F0] text-black outline-none cursor-pointer"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={async () => {
                playUiClick();
                const next = (noteLangIdx + 1) % NOTE_LANGS.length;
                setNoteLangIdx(next);
                await invoke("set_lang_pref", {
                  lang: NOTE_LANGS[next].toLowerCase(),
                });
              }}
              title="Switch / Auto-Detect Language"
              className="border-2 border-black px-1.5 py-0.5 text-[10px] font-bold bg-[#F2F2F0] text-black hover:bg-black hover:text-white cursor-pointer outline-none"
            >
              {NOTE_LANGS[noteLangIdx]}
            </button>

            <button
              type="button"
              onClick={handleToggleDictate}
              className={`border-2 border-black px-2 py-0.5 text-[10px] font-bold brutal-3d-key cursor-pointer outline-none ${
                isDictating
                  ? "bg-[#111111] text-white"
                  : "bg-[#FF2A2A] text-white hover:bg-black"
              }`}
            >
              {isDictating ? "[■ STOP]" : "[● VOICE]"}
            </button>
          </div>
        </div>

        {/* Live Voice Preview Strip */}
        {isDictating && (
          <div className="px-2.5 py-1 border-b-2 border-black bg-[#FF2A2A] text-white text-[10px] font-bold flex items-center gap-2">
            <span className="w-2 h-2 bg-white inline-block animate-pulse" />
            <span dir="auto" className="truncate">
              {liveTail || "LISTENING... SPEAK TO APPEND TO THIS NOTE"}
            </span>
          </div>
        )}

        {/* Textarea */}
        <textarea
          dir="auto"
          value={activeNote.content}
          onChange={(e) => {
            const val = e.target.value;
            setNotes((prev) =>
              prev.map((n) =>
                n.id === activeNote.id
                  ? {
                      ...n,
                      content: val,
                      updatedAt: new Date().toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      }),
                    }
                  : n
              )
            );
          }}
          placeholder="Type here or click [● VOICE] to dictate directly into this note..."
          className={`flex-1 w-full p-3 text-[12px] leading-relaxed resize-none outline-none ${
            isDark ? "bg-[#181818] text-[#F2F2F0]" : "bg-white text-black"
          }`}
        />

        {/* Footer */}
        <div
          className={`px-2.5 py-1.5 border-t-2 border-black flex items-center justify-between text-[10px] ${
            isDark ? "bg-[#242424]" : "bg-[#E5E5E0]"
          }`}
        >
          <span>UPDATED: {activeNote.updatedAt}</span>
          <button
            type="button"
            onClick={() => {
              playUiClick();
              navigator.clipboard.writeText(activeNote.content);
            }}
            className="border-2 border-black px-2 py-0.5 font-bold bg-[#F2F2F0] text-black hover:bg-black hover:text-white cursor-pointer outline-none"
          >
            [COPY TEXT]
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      {/* Category Filter Bar + New Note */}
      <div className={`${cardClass} p-2 flex flex-col gap-2`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {["ALL", ...categories].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  playUiClick();
                  setActiveCat(cat);
                }}
                className={`border-2 border-black px-2 py-0.5 text-[10px] font-bold cursor-pointer outline-none ${
                  activeCat === cat
                    ? "bg-black text-[#F2F2F0]"
                    : "bg-[#F2F2F0] text-black hover:bg-[#E5E5E0]"
                }`}
              >
                {cat}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                playUiClick();
                setShowNewCat((v) => !v);
              }}
              className="border-2 border-black px-1.5 py-0.5 text-[10px] font-bold bg-[#F2F2F0] text-black hover:bg-black hover:text-white cursor-pointer outline-none"
            >
              [+CAT]
            </button>
          </div>

          <button
            type="button"
            onClick={handleNewNote}
            className="border-2 border-black px-2.5 py-1 text-[10px] font-bold bg-[#FF2A2A] text-white hover:bg-black brutal-3d-key cursor-pointer outline-none shrink-0"
          >
            [+ NEW NOTE]
          </button>
        </div>

        {showNewCat && (
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newCatInput}
              onChange={(e) => setNewCatInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddCategory()}
              placeholder="NEW CATEGORY NAME..."
              className="flex-1 border-2 border-black px-2 py-1 text-[11px] font-bold bg-[#F2F2F0] text-black outline-none"
            />
            <button
              type="button"
              onClick={handleAddCategory}
              className="border-2 border-black px-2.5 py-1 text-[10px] font-bold bg-black text-white cursor-pointer outline-none"
            >
              [ADD]
            </button>
          </div>
        )}
      </div>

      {/* Notes List */}
      <div className={cardClass}>
        <div className={subHeaderClass}>
          SAVED NOTES ({filteredNotes.length})
        </div>
        {filteredNotes.length === 0 ? (
          <div className="px-3 py-4 text-[11px] opacity-70">
            NO NOTES IN THIS CATEGORY. CLICK [+ NEW NOTE] TO WRITE OR DICTATE.
          </div>
        ) : (
          <div className="divide-y-2 divide-black max-h-[290px] overflow-y-auto">
            {filteredNotes.map((note) => (
              <div key={note.id} className="p-2.5 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  {renamingId === note.id ? (
                    <input
                      autoFocus
                      type="text"
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onBlur={() => handleCommitRename(note.id)}
                      onKeyDown={(e) => e.key === "Enter" && handleCommitRename(note.id)}
                      className="flex-1 border-2 border-black px-1.5 py-0.5 text-[11px] font-bold bg-[#F2F2F0] text-black outline-none"
                    />
                  ) : (
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="border border-black px-1 text-[9px] font-bold bg-[#E5E5E0] text-black shrink-0">
                        {note.category}
                      </span>
                      <span className="text-[12px] font-bold truncate">
                        {note.title}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        playUiClick();
                        setEditingId(note.id);
                      }}
                      className="border-2 border-black px-1.5 py-0.5 text-[9px] font-bold bg-[#F2F2F0] text-black hover:bg-black hover:text-white cursor-pointer outline-none"
                    >
                      [EDIT]
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartRename(note)}
                      className="border-2 border-black px-1.5 py-0.5 text-[9px] font-bold bg-[#F2F2F0] text-black hover:bg-black hover:text-white cursor-pointer outline-none"
                    >
                      [REN]
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(note.id)}
                      className="border-2 border-black px-1.5 py-0.5 text-[9px] font-bold bg-[#F2F2F0] text-black hover:bg-[#FF2A2A] hover:text-white cursor-pointer outline-none"
                    >
                      [DEL]
                    </button>
                  </div>
                </div>

                <div
                  dir="auto"
                  className="text-[11px] opacity-75 truncate"
                >
                  {note.content || "(Empty note)"}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
