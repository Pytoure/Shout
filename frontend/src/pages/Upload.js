/* eslint-disable no-unused-vars */
// src/pages/Upload.js
import React, { useRef, useState, useEffect } from "react";
import { AiOutlineCamera, AiOutlineClose } from "react-icons/ai";
import { createPost } from "../services/api";
import { motion, AnimatePresence } from "framer-motion";

const MAX_FILE_SIZE_MB = 50;
const TAG_SUGGESTIONS = ["vacances", "amitié", "famille", "été", "voyage", "sport", "plage"];
const EMOTION_SUGGESTIONS = ["joie", "tristesse", "colère", "amour", "excitation", "calme", "fierté"];

export default function Upload() {
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const [selectedFiles, setSelectedFiles] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [previewMode, setPreviewMode] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");
  const [caption, setCaption] = useState("");
  const [tagEmotionPairs, setTagEmotionPairs] = useState([]);
  const [newTag, setNewTag] = useState("");
  const [newEmotion, setNewEmotion] = useState("");
  const [uploadProgress, setUploadProgress] = useState({});
  const [tagSuggestions, setTagSuggestions] = useState([]);
  const [emotionSuggestions, setEmotionSuggestions] = useState([]);
  const [activeTagSuggestionIndex, setActiveTagSuggestionIndex] = useState(-1);
  const [activeEmotionSuggestionIndex, setActiveEmotionSuggestionIndex] = useState(-1);

  // Cleanup object URLs
  useEffect(() => {
    return () => {
      selectedFiles.forEach((f) => f.url && URL.revokeObjectURL(f.url));
    };
  }, [selectedFiles]);

  /** FILE HANDLING **/
  const openGallery = () => fileInputRef.current?.click();
  const openCamera = () => cameraInputRef.current?.click();

  const handleFilesSelected = (e) => {
    const files = Array.from(e.target.files || []);
    const validFiles = files.filter((file) => {
      const sizeMB = file.size / (1024 * 1024);
      if (sizeMB > MAX_FILE_SIZE_MB) {
        setError(`${file.name} est trop volumineux (${Math.round(sizeMB)} Mo). Max : ${MAX_FILE_SIZE_MB} Mo.`);
        return false;
      }
      return true;
    });

    const mappedFiles = validFiles.map((file) => ({
      file,
      url: URL.createObjectURL(file),
      type: file.type.startsWith("video") ? "video" : "image",
      name: file.name,
    }));

    setSelectedFiles((prev) => [...prev, ...mappedFiles]);
    e.target.value = "";
    setError("");
  };

  const removeMedia = (index) => {
    const toRemove = selectedFiles[index];
    if (toRemove?.url) URL.revokeObjectURL(toRemove.url);
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    if (index === currentIndex && currentIndex > 0) setCurrentIndex((c) => c - 1);
  };

  const changeMedia = (dir) => {
    if (dir === "next" && currentIndex < selectedFiles.length - 1) setCurrentIndex((c) => c + 1);
    if (dir === "prev" && currentIndex > 0) setCurrentIndex((c) => c - 1);
  };

  /** TAG & EMOTION HANDLERS **/
  const normalizeTagInput = (value) => value ? (value.startsWith("#") ? value.trim() : `#${value.trim()}`) : "";
  const normalizeEmotionInput = (value) => value ? (value.startsWith("@") ? value.trim() : `@${value.trim()}`) : "";

  const handleTagChange = (raw) => {
    setNewTag(raw);
    const q = raw.replace(/^#/, "").toLowerCase();
    setTagSuggestions(q ? TAG_SUGGESTIONS.filter((t) => t.toLowerCase().includes(q)).slice(0, 6) : []);
    setActiveTagSuggestionIndex(-1);
  };

  const handleEmotionChange = (raw) => {
    setNewEmotion(raw);
    const q = raw.replace(/^@/, "").toLowerCase();
    setEmotionSuggestions(q ? EMOTION_SUGGESTIONS.filter((e) => e.toLowerCase().includes(q)).slice(0, 6) : []);
    setActiveEmotionSuggestionIndex(-1);
  };

  const pickTagSuggestion = (s) => { setNewTag(`#${s}`); setTagSuggestions([]); setActiveTagSuggestionIndex(-1); };
  const pickEmotionSuggestion = (s) => { setNewEmotion(`@${s}`); setEmotionSuggestions([]); setActiveEmotionSuggestionIndex(-1); };

  const addTagEmotion = () => {
    const tag = normalizeTagInput(newTag);
    const emotion = newEmotion ? normalizeEmotionInput(newEmotion) : null;
    if (!tag || tag === "#") { setError("Tag invalide"); return; }
    setTagEmotionPairs((prev) => [...prev, { tag, emotion }]);
    setNewTag(""); setNewEmotion(""); setTagSuggestions([]); setEmotionSuggestions([]); setError("");
  };

  const removeTagEmotion = (i) => setTagEmotionPairs((prev) => prev.filter((_, idx) => idx !== i));

  /** KEYBOARD NAVIGATION **/
  const onTagKeyDown = (e) => {
    if (!tagSuggestions.length) return;
    if (e.key === "ArrowDown") setActiveTagSuggestionIndex((s) => Math.min(s + 1, tagSuggestions.length - 1));
    else if (e.key === "ArrowUp") setActiveTagSuggestionIndex((s) => Math.max(s - 1, 0));
    else if (e.key === "Enter") { e.preventDefault(); if (activeTagSuggestionIndex >= 0) pickTagSuggestion(tagSuggestions[activeTagSuggestionIndex]); else addTagEmotion(); }
  };

  const onEmotionKeyDown = (e) => {
    if (!emotionSuggestions.length) return;
    if (e.key === "ArrowDown") setActiveEmotionSuggestionIndex((s) => Math.min(s + 1, emotionSuggestions.length - 1));
    else if (e.key === "ArrowUp") setActiveEmotionSuggestionIndex((s) => Math.max(s - 1, 0));
    else if (e.key === "Enter") { e.preventDefault(); if (activeEmotionSuggestionIndex >= 0) pickEmotionSuggestion(emotionSuggestions[activeEmotionSuggestionIndex]); else addTagEmotion(); }
  };

  /** PUBLISH **/
  const publishAll = async () => {
    if (!selectedFiles.length) return;
    setPublishing(true); setError(""); setUploadProgress({});
    const token = localStorage.getItem("token");
    if (!token) { setError("Utilisateur non connecté."); setPublishing(false); return; }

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
        } catch (err) { console.error(err); setUploadProgress((prev) => ({ ...prev, [item.name]: -1 })); }
      });

      await Promise.allSettled(tasks);
      selectedFiles.forEach((s) => s.url && URL.revokeObjectURL(s.url));
      setSelectedFiles([]); setCaption(""); setTagEmotionPairs([]); setNewTag(""); setNewEmotion(""); setPreviewMode(false); setCurrentIndex(0);
      alert("✅ Publication terminée !");
    } catch { setError("Erreur serveur inattendue."); }
    finally { setPublishing(false); }
  };

  /** FRAMER MOTION ANIMATIONS **/
  const mediaVariants = {
    initial: { opacity: 0, scale: 0.95 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.95 },
  };

  const suggestionVariants = { hidden: { opacity: 0, y: -10 }, visible: { opacity: 1, y: 0 } };

  return (
    <div className="min-h-screen bg-gray-50 p-6 flex justify-center">
      <div className="w-full max-w-6xl grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* LEFT: Media selection */}
        <div className="flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold">Nouvelle publication</h2>
            <span className="text-gray-500">{selectedFiles.length} médias</span>
          </div>

          <div className="rounded-xl border border-dashed border-gray-200 p-4 flex-1 flex flex-col items-center justify-center relative">
            {!selectedFiles.length ? (
              <div className="text-center">
                <p className="text-gray-600 mb-4">Ajoute une photo ou une vidéo</p>
                <div className="flex gap-3 justify-center">
                  <button onClick={openGallery} className="px-4 py-2 bg-indigo-600 text-white rounded-md">Parcourir</button>
                  <button onClick={openCamera} className="px-4 py-2 bg-white border rounded-md flex items-center gap-2">
                    <AiOutlineCamera /> Appareil
                  </button>
                </div>
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedFiles[currentIndex]?.url}
                  variants={mediaVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="w-full h-80 flex items-center justify-center relative cursor-pointer"
                  onClick={() => setPreviewMode(true)}
                >
                  {selectedFiles[currentIndex].type === "image" ? (
                    <img src={selectedFiles[currentIndex].url} alt="preview" className="max-h-72 object-contain rounded-lg" />
                  ) : (
                    <video src={selectedFiles[currentIndex].url} controls className="max-h-72 rounded-lg" />
                  )}
                  {selectedFiles.length > 1 && (
                    <>
                      <button onClick={(e) => { e.stopPropagation(); changeMedia("prev"); }} className="absolute left-2 top-1/2 -translate-y-1/2 bg-white/80 rounded-full p-1">◀</button>
                      <button onClick={(e) => { e.stopPropagation(); changeMedia("next"); }} className="absolute right-2 top-1/2 -translate-y-1/2 bg-white/80 rounded-full p-1">▶</button>
                    </>
                  )}
                </motion.div>
              </AnimatePresence>
            )}

            <input ref={fileInputRef} type="file" accept="image/*,video/*" multiple onChange={handleFilesSelected} className="hidden" />
            <input ref={cameraInputRef} type="file" accept="image/*,video/*" capture="environment" onChange={handleFilesSelected} className="hidden" />
          </div>
        </div>

        {/* RIGHT: Editor */}
        <div className="flex flex-col gap-4">
          {/* Caption */}
          <div className="bg-white rounded-lg p-4 shadow-sm">
            <label className="block text-sm font-medium text-gray-600 mb-1">Légende</label>
            <textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={4} placeholder="Écris une légende..." className="w-full p-3 border rounded-md resize-none focus:outline-none focus:ring-2 focus:ring-indigo-200" />
          </div>

          {/* Tags & Emotions */}
          <div className="bg-white rounded-lg p-4 shadow-sm relative">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-gray-700">Tags & Émotions</h3>
              <div className="text-xs text-gray-500">{tagEmotionPairs.length} ajoutés</div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 relative">
              <input value={newTag} onChange={(e) => handleTagChange(e.target.value)} onKeyDown={onTagKeyDown} placeholder="Tag (ex: #vacances)" className="col-span-1 p-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-200" />
              <input value={newEmotion} onChange={(e) => handleEmotionChange(e.target.value)} onKeyDown={onEmotionKeyDown} placeholder="Émotion (ex: @joie)" className="col-span-1 p-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-200" />
              <button onClick={addTagEmotion} className="col-span-1 bg-indigo-600 text-white rounded-md px-3">Ajouter</button>

              {/* Suggestions avec animation */}
              <AnimatePresence>
                {tagSuggestions.length > 0 && (
                  <motion.div initial="hidden" animate="visible" exit="hidden" variants={suggestionVariants} className="absolute left-0 top-full mt-1 w-full md:w-1/2 bg-white border rounded shadow z-20">
                    {tagSuggestions.map((s, i) => (
                      <div key={s} onClick={() => pickTagSuggestion(s)} className={`px-3 py-2 cursor-pointer ${i === activeTagSuggestionIndex ? "bg-indigo-50" : "hover:bg-gray-50"}`}>#{s}</div>
                    ))}
                  </motion.div>
                )}
                {emotionSuggestions.length > 0 && (
                  <motion.div initial="hidden" animate="visible" exit="hidden" variants={suggestionVariants} className="absolute right-0 top-full mt-1 w-full md:w-1/2 bg-white border rounded shadow z-20">
                    {emotionSuggestions.map((s, i) => (
                      <div key={s} onClick={() => pickEmotionSuggestion(s)} className={`px-3 py-2 cursor-pointer ${i === activeEmotionSuggestionIndex ? "bg-indigo-50" : "hover:bg-gray-50"}`}>@{s}</div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Added pairs */}
            <div className="mt-3 space-y-2">
              {tagEmotionPairs.map((p, i) => (
                <div key={i} className="flex items-center justify-between bg-gray-50 p-2 rounded">
                  <div className="text-sm"><span className="font-medium">{p.tag}</span> <span className="ml-2 text-gray-500">{p.emotion || "Aucune émotion"}</span></div>
                  <button onClick={() => removeTagEmotion(i)} className="text-xs text-red-500 px-2">Supprimer</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Preview Mode Fullscreen */}
      <AnimatePresence>
        {previewMode && selectedFiles.length > 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
            <div className="relative w-full max-w-4xl h-full flex items-center justify-center">
              <button onClick={() => setPreviewMode(false)} className="absolute top-4 right-4 text-white text-2xl z-50"><AiOutlineClose /></button>
              <AnimatePresence mode="wait">
                <motion.div key={selectedFiles[currentIndex].url} variants={mediaVariants} initial="initial" animate="animate" exit="exit" className="w-full h-full flex items-center justify-center">
                  {selectedFiles[currentIndex].type === "image" ? (
                    <img src={selectedFiles[currentIndex].url} alt="preview" className="max-h-full max-w-full object-contain rounded-lg" />
                  ) : (
                    <video src={selectedFiles[currentIndex].url} controls className="max-h-full max-w-full rounded-lg" />
                  )}
                  {selectedFiles.length > 1 && (
                    <>
                      <button onClick={() => changeMedia("prev")} className="absolute left-2 top-1/2 -translate-y-1/2 bg-white/20 text-white rounded-full p-2 text-xl">◀</button>
                      <button onClick={() => changeMedia("next")} className="absolute right-2 top-1/2 -translate-y-1/2 bg-white/20 text-white rounded-full p-2 text-xl">▶</button>
                    </>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
