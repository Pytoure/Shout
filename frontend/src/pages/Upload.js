// src/pages/Upload.js
import React, { useRef, useState, useEffect, useCallback } from "react";
import { AiOutlineCamera, AiOutlineClose, AiOutlineLeft, AiOutlineRight, AiOutlineMoon, AiOutlineSun } from "react-icons/ai";
import { motion, AnimatePresence } from "framer-motion";
import { createPost } from "../services/api";

/**
 * Upload.js
 * - Framer Motion powered UI
 * - Uses previewMode, openGallery, openCamera, changeMedia
 * - Autosave (localStorage) for caption & tag/emotion metadata
 * - Dark mode (prefers-color-scheme) + manual toggle
 * - Full accessibility: keyboard navigation, labels
 *
 * Important: we DO NOT persist File objects to localStorage (only metadata).
 */

/* ------------ constants ------------ */
const MAX_FILE_SIZE_MB = 50;
const TAG_SUGGESTIONS = ["vacances", "amitié", "famille", "été", "voyage", "sport", "plage"];
const EMOTION_SUGGESTIONS = ["joie", "tristesse", "colère", "amour", "excitation", "calme", "fierté"];

const LS_KEYS = {
  CAPTION: "upload_caption_v1",
  TAG_PAIRS: "upload_tagPairs_v1",
  NEW_TAG: "upload_newTag_v1",
  NEW_EMOTION: "upload_newEmotion_v1",
  THEME: "upload_theme_v1",
};

/* ------------ framer variants ------------ */
const mediaVariants = {
  initial: { opacity: 0, scale: 0.98 },
  animate: { opacity: 1, scale: 1, transition: { duration: 0.22, ease: "easeOut" } },
  exit: { opacity: 0, scale: 0.98, transition: { duration: 0.18, ease: "easeIn" } },
};

const suggestionVariants = {
  hidden: { opacity: 0, y: -8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.12 } },
};

/* ------------ helper utilities ------------ */
const formatFileSizeMB = (bytes) => Math.round((bytes / (1024 * 1024)) * 10) / 10;

const safeGetLS = (key, fallback) => {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
};

const safeSetLS = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignored
  }
};

/* ------------ component ------------ */
export default function Upload() {
  // refs for file inputs
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  // media & preview
  const [selectedFiles, setSelectedFiles] = useState([]); // { file, url, type, name, id }
  const [currentIndex, setCurrentIndex] = useState(0);
  const [previewMode, setPreviewMode] = useState(false);

  // state: publishing, errors
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");

  // post metadata
  const [caption, setCaption] = useState(() => safeGetLS(LS_KEYS.CAPTION, ""));
  const [tagEmotionPairs, setTagEmotionPairs] = useState(() => safeGetLS(LS_KEYS.TAG_PAIRS, [])); // [{tag:'#x', emotion:'@y'}]
  const [newTag, setNewTag] = useState(() => safeGetLS(LS_KEYS.NEW_TAG, ""));
  const [newEmotion, setNewEmotion] = useState(() => safeGetLS(LS_KEYS.NEW_EMOTION, ""));

  // progress & suggestions
  const [uploadProgress, setUploadProgress] = useState({}); // { filename: percent }
  const [tagSuggestions, setTagSuggestions] = useState([]);
  const [emotionSuggestions, setEmotionSuggestions] = useState([]);
  const [activeTagSuggestionIndex, setActiveTagSuggestionIndex] = useState(-1);
  const [activeEmotionSuggestionIndex, setActiveEmotionSuggestionIndex] = useState(-1);

  // theme (dark mode)
  const prefersDark = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const [theme, setTheme] = useState(() => safeGetLS(LS_KEYS.THEME, prefersDark ? "dark" : "light"));

  /* ------------- effects ------------- */

  // apply theme to document
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    safeSetLS(LS_KEYS.THEME, theme);
  }, [theme]);

  // cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      selectedFiles.forEach((f) => f.url && URL.revokeObjectURL(f.url));
    };
  }, [selectedFiles]);

  // autosave caption & tags/emotions to localStorage (debounced-ish)
  useEffect(() => {
    const t = setTimeout(() => safeSetLS(LS_KEYS.CAPTION, caption), 350);
    return () => clearTimeout(t);
  }, [caption]);

  useEffect(() => {
    const t = setTimeout(() => safeSetLS(LS_KEYS.TAG_PAIRS, tagEmotionPairs), 350);
    return () => clearTimeout(t);
  }, [tagEmotionPairs]);

  useEffect(() => {
    const t = setTimeout(() => safeSetLS(LS_KEYS.NEW_TAG, newTag), 350);
    return () => clearTimeout(t);
  }, [newTag]);

  useEffect(() => {
    const t = setTimeout(() => safeSetLS(LS_KEYS.NEW_EMOTION, newEmotion), 350);
    return () => clearTimeout(t);
  }, [newEmotion]);

  /* ------------- file handling ------------- */

  // open gallery
  const openGallery = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  // open camera
  const openCamera = useCallback(() => {
    cameraInputRef.current?.click();
  }, []);

  const handleFilesSelected = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) {
      e.target.value = "";
      return;
    }

    const valid = files.filter((file) => {
      const sizeMB = file.size / (1024 * 1024);
      if (sizeMB > MAX_FILE_SIZE_MB) {
        setError(`${file.name} est trop volumineux (${formatFileSizeMB(file.size)} Mo). Max : ${MAX_FILE_SIZE_MB} Mo.`);
        return false;
      }
      return true;
    });

    const mapped = valid.map((file, i) => ({
      id: `${Date.now()}_${file.name}_${i}`,
      file,
      url: URL.createObjectURL(file),
      type: file.type.startsWith("video") ? "video" : "image",
      name: file.name,
      size: file.size,
    }));

    setSelectedFiles((p) => {
      // keep previous plus new
      const next = [...p, ...mapped];
      return next;
    });

    // set currentIndex to first new if none selected
    setCurrentIndex((prev) => (selectedFiles.length === 0 ? 0 : prev));
    e.target.value = "";
    setError("");
  };

  const removeMedia = (index) => {
    const toRemove = selectedFiles[index];
    if (toRemove?.url) URL.revokeObjectURL(toRemove.url);
    setSelectedFiles((p) => {
      const next = p.filter((_, i) => i !== index);
      return next;
    });
    setUploadProgress((prev) => {
      const copy = { ...prev };
      if (toRemove) delete copy[toRemove.name];
      return copy;
    });
    // adjust index
    setCurrentIndex((c) => {
      if (index < c) return c - 1;
      if (index === c && c > 0) return c - 1;
      return c > 0 ? Math.min(c, selectedFiles.length - 2) : 0;
    });
  };

  // changeMedia used for preview navigation (needs to be used to remove ESLint warning)
  const changeMedia = (dir) => {
    if (dir === "next" && currentIndex < selectedFiles.length - 1) setCurrentIndex((c) => c + 1);
    else if (dir === "prev" && currentIndex > 0) setCurrentIndex((c) => c - 1);
  };

  /* ------------- tag & emotion helpers ------------- */
  const normalizeTagInput = (value) => {
    if (!value) return "";
    let v = value.trim();
    if (!v.startsWith("#")) v = `#${v}`;
    return v;
  };
  const normalizeEmotionInput = (value) => {
    if (!value) return "";
    let v = value.trim();
    if (!v.startsWith("@")) v = `@${v}`;
    return v;
  };

  const handleTagChange = (raw) => {
    setNewTag(raw);
    const q = raw.startsWith("#") ? raw.slice(1).toLowerCase() : raw.toLowerCase();
    if (!q) {
      setTagSuggestions([]);
      setActiveTagSuggestionIndex(-1);
      return;
    }
    setTagSuggestions(TAG_SUGGESTIONS.filter((t) => t.toLowerCase().includes(q)).slice(0, 8));
    setActiveTagSuggestionIndex(-1);
  };

  const handleEmotionChange = (raw) => {
    setNewEmotion(raw);
    const q = raw.startsWith("@") ? raw.slice(1).toLowerCase() : raw.toLowerCase();
    if (!q) {
      setEmotionSuggestions([]);
      setActiveEmotionSuggestionIndex(-1);
      return;
    }
    setEmotionSuggestions(EMOTION_SUGGESTIONS.filter((e) => e.toLowerCase().includes(q)).slice(0, 8));
    setActiveEmotionSuggestionIndex(-1);
  };

  const pickTagSuggestion = (s) => {
    setNewTag(`#${s}`);
    setTagSuggestions([]);
    setActiveTagSuggestionIndex(-1);
  };
  const pickEmotionSuggestion = (s) => {
    setNewEmotion(`@${s}`);
    setEmotionSuggestions([]);
    setActiveEmotionSuggestionIndex(-1);
  };

  const addTagEmotion = () => {
    const tag = normalizeTagInput(newTag);
    const emotion = newEmotion ? normalizeEmotionInput(newEmotion) : null;
    if (!tag || tag === "#") {
      setError("Tag invalide");
      return;
    }
    setTagEmotionPairs((p) => [...p, { tag, emotion }]);
    setNewTag("");
    setNewEmotion("");
    setTagSuggestions([]);
    setEmotionSuggestions([]);
    setError("");
  };

  const removeTagEmotion = (i) => setTagEmotionPairs((p) => p.filter((_, idx) => idx !== i));

  /* ------------- keyboard navigation for suggestions ------------- */
  const onTagKeyDown = (e) => {
    if (tagSuggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveTagSuggestionIndex((s) => Math.min(s + 1, tagSuggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveTagSuggestionIndex((s) => Math.max(s - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeTagSuggestionIndex >= 0) pickTagSuggestion(tagSuggestions[activeTagSuggestionIndex]);
      else addTagEmotion();
    }
  };

  const onEmotionKeyDown = (e) => {
    if (emotionSuggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveEmotionSuggestionIndex((s) => Math.min(s + 1, emotionSuggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveEmotionSuggestionIndex((s) => Math.max(s - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeEmotionSuggestionIndex >= 0) pickEmotionSuggestion(emotionSuggestions[activeEmotionSuggestionIndex]);
      else addTagEmotion();
    }
  };

  /* ------------- publish ------------- */
  const publishAll = async () => {
    if (selectedFiles.length === 0) {
      setError("Aucun fichier sélectionné.");
      return;
    }
    setPublishing(true);
    setError("");
    setUploadProgress({});

    const token = localStorage.getItem("token");
    if (!token) {
      setError("Utilisateur non connecté.");
      setPublishing(false);
      return;
    }

    try {
      const tasks = selectedFiles.map(async (item) => {
        try {
          await createPost(token, item.file, {
            caption,
            tagEmotionPairs,
            onUploadProgress: (evt) => {
              if (!evt?.loaded || !evt?.total) return;
              const percent = Math.round((evt.loaded * 100) / evt.total);
              setUploadProgress((prev) => ({ ...prev, [item.name]: percent }));
            },
          });
          setUploadProgress((prev) => ({ ...prev, [item.name]: 100 }));
        } catch (err) {
          console.error("Upload error", err);
          setUploadProgress((prev) => ({ ...prev, [item.name]: -1 }));
        }
      });

      await Promise.allSettled(tasks);

      // cleanup urls & reset
      selectedFiles.forEach((s) => s.url && URL.revokeObjectURL(s.url));
      setSelectedFiles([]);
      setCaption("");
      setTagEmotionPairs([]);
      setNewTag("");
      setNewEmotion("");
      setPreviewMode(false);
      setCurrentIndex(0);
      safeSetLS(LS_KEYS.CAPTION, "");
      safeSetLS(LS_KEYS.TAG_PAIRS, []);
      safeSetLS(LS_KEYS.NEW_TAG, "");
      safeSetLS(LS_KEYS.NEW_EMOTION, "");
      alert("✅ Publication terminée !");
    } catch (err) {
      console.error(err);
      setError("Erreur serveur inattendue.");
    } finally {
      setPublishing(false);
    }
  };

  /* ------------- preview mode keyboard & gestures ------------- */
  useEffect(() => {
    if (!previewMode) return;
    const onKey = (e) => {
      if (e.key === "Escape") setPreviewMode(false);
      if (e.key === "ArrowRight") changeMedia("next");
      if (e.key === "ArrowLeft") changeMedia("prev");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewMode, currentIndex, selectedFiles.length]);

  // simple touch swipe handlers for preview
  const touchStartRef = useRef(null);
  const touchMoveRef = useRef(null);

  const onTouchStart = (e) => {
    touchStartRef.current = e.touches?.[0]?.clientX || null;
    touchMoveRef.current = null;
  };

  const onTouchMove = (e) => {
    touchMoveRef.current = e.touches?.[0]?.clientX || null;
  };

  const onTouchEnd = () => {
    if (touchStartRef.current == null || touchMoveRef.current == null) return;
    const diff = touchStartRef.current - touchMoveRef.current;
    const threshold = 50;
    if (diff > threshold) changeMedia("next");
    else if (diff < -threshold) changeMedia("prev");
    touchStartRef.current = null;
    touchMoveRef.current = null;
  };

  /* ------------- small UI helpers ------------- */
  const fileCountBadge = selectedFiles.length > 0 ? (
    <span className="ml-2 inline-block bg-indigo-600 text-white text-xs px-2 py-0.5 rounded-full" aria-hidden>
      {selectedFiles.length}
    </span>
  ) : null;

  /* ------------ render ------------ */
  return (
    <div className="min-h-screen p-6 bg-gradient-to-b from-white to-gray-50 dark:from-gray-900 dark:to-gray-800">
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* ---------- Left: media gallery / selection ---------- */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100">Nouvelle publication</h2>
              <div className="text-sm text-gray-500 dark:text-gray-300">Ajoute des photos ou vidéos, ajoute tags & émotions</div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
                aria-label="Toggle theme"
                className="p-2 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-200"
                title="Changer le thème"
              >
                {theme === "dark" ? <AiOutlineSun /> : <AiOutlineMoon />}
              </button>

              <div className="text-sm text-gray-500 dark:text-gray-300 flex items-center gap-2">
                Médias {fileCountBadge}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-dashed border-gray-200 dark:border-gray-700 p-4 flex-1 flex flex-col items-center justify-center relative">
            {selectedFiles.length === 0 ? (
              <div className="text-center">
                <p className="text-gray-600 dark:text-gray-300 mb-4">Ajoute une photo ou une vidéo</p>
                <div className="flex gap-3 justify-center">
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    onClick={openGallery}
                    className="px-4 py-2 bg-indigo-600 text-white rounded-md shadow flex items-center gap-2"
                    aria-label="Ouvrir la galerie"
                  >
                    Parcourir
                  </motion.button>

                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    onClick={openCamera}
                    className="px-4 py-2 bg-white border rounded-md shadow-sm flex items-center gap-2 text-gray-700 dark:text-gray-200"
                    aria-label="Ouvrir l'appareil"
                  >
                    <AiOutlineCamera size={18} />
                    Appareil
                  </motion.button>
                </div>

                <div className="mt-4 text-xs text-gray-400 dark:text-gray-400">
                  Taille max par fichier : {MAX_FILE_SIZE_MB} Mo. Formats acceptés: images & vidéos.
                </div>
              </div>
            ) : (
              <div className="w-full h-80 flex items-center justify-center relative">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={selectedFiles[currentIndex]?.id || "empty"}
                    variants={mediaVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="w-full h-full flex items-center justify-center cursor-pointer"
                    onClick={() => setPreviewMode(true)}
                  >
                    {selectedFiles[currentIndex].type === "image" ? (
                      <img src={selectedFiles[currentIndex].url} alt={`preview-${currentIndex}`} className="max-h-72 object-contain rounded-lg" />
                    ) : (
                      <video src={selectedFiles[currentIndex].url} controls className="max-h-72 rounded-lg" />
                    )}
                  </motion.div>
                </AnimatePresence>

                {/* navigation arrows when multiple */}
                {selectedFiles.length > 1 && (
                  <>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        changeMedia("prev");
                      }}
                      aria-label="Précédent"
                      className="absolute left-3 top-1/2 -translate-y-1/2 bg-white/90 dark:bg-black/40 p-2 rounded-full shadow"
                    >
                      <AiOutlineLeft />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        changeMedia("next");
                      }}
                      aria-label="Suivant"
                      className="absolute right-3 top-1/2 -translate-y-1/2 bg-white/90 dark:bg-black/40 p-2 rounded-full shadow"
                    >
                      <AiOutlineRight />
                    </button>
                  </>
                )}
              </div>
            )}

            {/* hidden inputs */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              multiple
              onChange={handleFilesSelected}
              className="hidden"
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*,video/*"
              capture="environment"
              onChange={handleFilesSelected}
              className="hidden"
            />
          </div>

          {/* thumbnails */}
          <div className="flex gap-2 overflow-x-auto py-2">
            {selectedFiles.map((f, idx) => (
              <div
                key={f.id}
                onClick={() => {
                  setCurrentIndex(idx);
                  setPreviewMode(true);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    setCurrentIndex(idx);
                    setPreviewMode(true);
                  }
                }}
                className={`relative w-20 h-20 rounded-lg overflow-hidden cursor-pointer flex-shrink-0 border ${idx === currentIndex ? "ring-2 ring-indigo-400" : "border-gray-200 dark:border-gray-700"}`}
                aria-label={`Aperçu ${f.name}`}
              >
                {f.type === "image" ? (
                  <img src={f.url} alt={`thumb-${idx}`} className="w-full h-full object-cover" />
                ) : (
                  <video src={f.url} className="w-full h-full object-cover" />
                )}

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    removeMedia(idx);
                  }}
                  className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1 text-xs"
                  title="Supprimer"
                  aria-label={`Supprimer ${f.name}`}
                >
                  <AiOutlineClose />
                </button>

                <div className="absolute left-1 bottom-1 bg-black/60 text-white text-[10px] px-1 rounded">
                  {Math.max(0, Math.round((f.size / 1024) / 10) / 100)} MB
                </div>
              </div>
            ))}
          </div>

          {/* actions */}
          <div className="flex gap-3 mt-2">
            <button
              onClick={() => setPreviewMode(true)}
              disabled={selectedFiles.length === 0}
              className="flex-1 py-2 bg-indigo-600 text-white rounded-md shadow disabled:opacity-50"
            >
              Éditer & Publier
            </button>

            <button
              onClick={() => {
                // quick clear
                selectedFiles.forEach((s) => s.url && URL.revokeObjectURL(s.url));
                setSelectedFiles([]);
                setCaption("");
                setTagEmotionPairs([]);
                safeSetLS(LS_KEYS.CAPTION, "");
                safeSetLS(LS_KEYS.TAG_PAIRS, []);
              }}
              className="py-2 px-4 bg-white border rounded-md"
            >
              Réinitialiser
            </button>
          </div>

          {error && <div className="text-red-500 text-sm mt-2">{error}</div>}
        </div>

        {/* ---------- Right: editor / metadata ---------- */}
        <div className="flex flex-col gap-4">
          <div className="bg-white dark:bg-gray-900 rounded-lg p-4 shadow-sm">
            <label htmlFor="caption" className="block text-sm font-medium text-gray-600 dark:text-gray-300 mb-1">Légende</label>
            <textarea
              id="caption"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={4}
              placeholder="Écris une légende..."
              className="w-full p-3 border rounded-md resize-none focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-100"
            />
            <div className="text-xs text-gray-400 mt-2">Astuce: ta légende est sauvegardée automatiquement localement.</div>
          </div>

          <div className="bg-white dark:bg-gray-900 rounded-lg p-4 shadow-sm relative">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-200">Tags & Émotions</h3>
              <div className="text-xs text-gray-500 dark:text-gray-400">{tagEmotionPairs.length} ajoutés</div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 relative">
              <input
                aria-label="Tag"
                value={newTag}
                onChange={(e) => handleTagChange(e.target.value)}
                onKeyDown={onTagKeyDown}
                placeholder="Tag (ex: #vacances)"
                className="col-span-1 p-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-100"
              />
              <input
                aria-label="Emotion"
                value={newEmotion}
                onChange={(e) => handleEmotionChange(e.target.value)}
                onKeyDown={onEmotionKeyDown}
                placeholder="Émotion (ex: @joie)"
                className="col-span-1 p-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-100"
              />
              <button
                onClick={addTagEmotion}
                className="col-span-1 bg-indigo-600 text-white rounded-md px-3"
                aria-label="Ajouter tag et émotion"
              >
                Ajouter
              </button>

              {/* Tag suggestions */}
              <AnimatePresence>
                {tagSuggestions.length > 0 && (
                  <motion.div initial="hidden" animate="visible" exit="hidden" variants={suggestionVariants} className="absolute left-0 top-full mt-1 w-full md:w-1/2 bg-white dark:bg-gray-800 border dark:border-gray-700 rounded shadow z-20">
                    {tagSuggestions.map((s, i) => (
                      <div
                        key={s}
                        onClick={() => pickTagSuggestion(s)}
                        className={`px-3 py-2 cursor-pointer ${i === activeTagSuggestionIndex ? "bg-indigo-50 dark:bg-indigo-900/30" : "hover:bg-gray-50 dark:hover:bg-gray-700"}`}
                      >
                        #{s}
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Emotion suggestions */}
              <AnimatePresence>
                {emotionSuggestions.length > 0 && (
                  <motion.div initial="hidden" animate="visible" exit="hidden" variants={suggestionVariants} className="absolute right-0 top-full mt-1 w-full md:w-1/2 bg-white dark:bg-gray-800 border dark:border-gray-700 rounded shadow z-20">
                    {emotionSuggestions.map((s, i) => (
                      <div
                        key={s}
                        onClick={() => pickEmotionSuggestion(s)}
                        className={`px-3 py-2 cursor-pointer ${i === activeEmotionSuggestionIndex ? "bg-indigo-50 dark:bg-indigo-900/30" : "hover:bg-gray-50 dark:hover:bg-gray-700"}`}
                      >
                        @{s}
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* list of added pairs */}
            <div className="mt-3 space-y-2">
              {tagEmotionPairs.map((p, i) => (
                <div key={`${p.tag}_${i}`} className="flex items-center justify-between bg-gray-50 dark:bg-gray-800 p-2 rounded">
                  <div className="text-sm">
                    <span className="font-medium text-gray-800 dark:text-gray-100">{p.tag}</span>
                    <span className="ml-2 text-gray-500 dark:text-gray-400">{p.emotion || "Aucune émotion"}</span>
                  </div>
                  <button onClick={() => removeTagEmotion(i)} className="text-xs text-red-500 px-2">Supprimer</button>
                </div>
              ))}
            </div>
          </div>

          {/* progress & publish */}
          <div className="bg-white dark:bg-gray-900 rounded-lg p-4 shadow-sm flex-1 flex flex-col justify-between">
            <div>
              <h4 className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">Aperçu des uploads</h4>
              <div className="space-y-2">
                {selectedFiles.length === 0 && <div className="text-sm text-gray-400 dark:text-gray-400">Pas de fichier sélectionné</div>}
                {selectedFiles.map((f) => (
                  <div key={f.id} className="flex items-center gap-3">
                    <div className="flex-1 text-sm truncate">{f.name}</div>
                    <div className="w-40 bg-gray-200 dark:bg-gray-800 h-2 rounded overflow-hidden">
                      <div
                        className={`h-full ${uploadProgress[f.name] === 100 ? "bg-green-500" : uploadProgress[f.name] === -1 ? "bg-red-500" : "bg-indigo-500"}`}
                        style={{ width: `${Math.max(0, uploadProgress[f.name] || 0)}%` }}
                      />
                    </div>
                    <div className="w-12 text-xs text-right">{uploadProgress[f.name] > 0 ? `${uploadProgress[f.name]}%` : ""}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                onClick={publishAll}
                disabled={publishing || selectedFiles.length === 0}
                className="flex-1 py-2 bg-green-600 text-white rounded-md shadow disabled:opacity-50"
              >
                {publishing ? "Publication..." : "Publier tout"}
              </button>
              <button
                onClick={() => {
                  setSelectedFiles([]);
                  setCaption("");
                  setTagEmotionPairs([]);
                  safeSetLS(LS_KEYS.CAPTION, "");
                  safeSetLS(LS_KEYS.TAG_PAIRS, []);
                }}
                className="py-2 px-4 bg-white border rounded-md"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ---------- Preview Mode Fullscreen (animated) ---------- */}
      <AnimatePresence>
        {previewMode && selectedFiles.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div
              className="absolute inset-0 bg-black/80"
              onClick={() => setPreviewMode(false)}
              aria-hidden
            />

            <div
              className="relative w-full max-w-5xl max-h-full rounded-md overflow-hidden"
              onTouchStart={onTouchStart}
              onTouchMove={onTouchMove}
              onTouchEnd={onTouchEnd}
            >
              <button
                onClick={() => setPreviewMode(false)}
                aria-label="Fermer preview"
                className="absolute z-50 top-4 right-4 text-white bg-black/40 rounded-full p-2"
              >
                <AiOutlineClose size={20} />
              </button>

              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedFiles[currentIndex]?.id}
                  variants={mediaVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="w-full h-[80vh] flex items-center justify-center bg-black"
                >
                  {selectedFiles[currentIndex].type === "image" ? (
                    <img src={selectedFiles[currentIndex].url} alt={`preview-full-${currentIndex}`} className="max-h-[80vh] max-w-full object-contain" />
                  ) : (
                    <video src={selectedFiles[currentIndex].url} controls className="max-h-[80vh] max-w-full" />
                  )}
                </motion.div>
              </AnimatePresence>

              {/* Prev / Next */}
              {selectedFiles.length > 1 && (
                <>
                  <button
                    onClick={(e) => { e.stopPropagation(); changeMedia("prev"); }}
                    className="absolute left-3 top-1/2 -translate-y-1/2 bg-white/10 text-white rounded-full p-3"
                    aria-label="Précédent"
                  >
                    <AiOutlineLeft size={20} />
                  </button>

                  <button
                    onClick={(e) => { e.stopPropagation(); changeMedia("next"); }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 bg-white/10 text-white rounded-full p-3"
                    aria-label="Suivant"
                  >
                    <AiOutlineRight size={20} />
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
