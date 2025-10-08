// src/pages/Upload.js
import React, { useRef, useState } from "react";
import { AiOutlineCamera, AiOutlineClose } from "react-icons/ai";
import { createPost } from "../services/api";

const MAX_FILE_SIZE_MB = 50;
const MAX_TAGS = 10;

const Upload = () => {
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const [selectedFiles, setSelectedFiles] = useState([]);
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState("");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [previewMode, setPreviewMode] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");
  const [caption, setCaption] = useState("");

  const openGallery = () => fileInputRef.current?.click();
  const openCamera = () => cameraInputRef.current?.click();

  const handleFilesSelected = (e) => {
    const files = Array.from(e.target.files || []);
    const filtered = files.filter((file) => {
      const sizeMB = file.size / (1024 * 1024);
      if (sizeMB > MAX_FILE_SIZE_MB) {
        alert(`${file.name} est trop volumineux (${Math.round(sizeMB)} Mo). Max ${MAX_FILE_SIZE_MB} Mo.`);
        return false;
      }
      return true;
    });

    const mapped = filtered.map((file) => ({
      file,
      url: URL.createObjectURL(file),
      type: file.type.startsWith("video") ? "video" : "image",
    }));

    setSelectedFiles((prev) => [...prev, ...mapped]);
    if (e.target) e.target.value = "";
  };

  const removeMedia = (index) => {
    const toRemove = selectedFiles[index];
    if (toRemove?.url) URL.revokeObjectURL(toRemove.url);
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const addTag = () => {
    const val = tagInput.trim();
    if (!val) return;
    if (!val.startsWith("#") && !val.startsWith("@")) {
      setError("Chaque tag doit commencer par # ou @");
      return;
    }
    if (tags.length >= MAX_TAGS) {
      setError(`Maximum ${MAX_TAGS} tags par publication`);
      return;
    }
    setTags((prev) => [...prev, val]);
    setTagInput("");
    setError("");
  };

  const removeTag = (idx) => setTags((prev) => prev.filter((_, i) => i !== idx));
  const nextMedia = () => currentIndex < selectedFiles.length - 1 && setCurrentIndex((c) => c + 1);
  const prevMedia = () => currentIndex > 0 && setCurrentIndex((c) => c - 1);

  const publishAll = async () => {
    if (selectedFiles.length === 0) return;
    setPublishing(true);
    setError("");
    const token = localStorage.getItem("token");

    try {
      for (let i = 0; i < selectedFiles.length; i++) {
        const item = selectedFiles[i];
        let fileToSend = item.file;

        // Forcer .mp4 pour les vidéos
        if (item.type === "video" && !item.file.type.includes("mp4")) {
          fileToSend = new File([item.file], item.file.name.split(".")[0] + ".mp4", { type: "video/mp4" });
        }

        // Séparer correctement hashtags et émotions
        const hashtags = tags
          .filter((t) => t.startsWith("#"))
          .map((t) => t.trim());
        const emotions = tags
          .filter((t) => t.startsWith("@"))
          .map((t) => t.trim());

        await createPost(token, fileToSend, {
          hashtags,
          emotions,
          caption: caption.trim(),
        }).catch((err) => {
          console.warn("Upload partiel ignoré :", item.file.name, err);
        });
      }

      // Nettoyage
      selectedFiles.forEach((s) => s.url && URL.revokeObjectURL(s.url));
      setSelectedFiles([]);
      setTags([]);
      setTagInput("");
      setCaption("");
      setCurrentIndex(0);
      setPreviewMode(false);

      alert("✅ Publication terminée !");
    } catch (err) {
      console.error("Erreur inattendue :", err);
    } finally {
      setPublishing(false);
    }
  };

  if (previewMode && selectedFiles.length > 0) {
    const item = selectedFiles[currentIndex];
    return (
      <div className="min-h-screen bg-gray-50 p-4 flex flex-col items-center">
        <header className="w-full flex justify-between mb-4">
          <button onClick={() => setPreviewMode(false)} className="text-gray-700">← Retour</button>
        </header>

        {item.type === "image" ? (
          <img src={item.url} alt="preview" className="max-h-[60vh] object-contain rounded-lg" />
        ) : (
          <video src={item.url} controls className="max-h-[60vh] rounded-lg" />
        )}

        <div className="mt-4 w-full max-w-md">
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Ajouter une légende..."
            className="w-full p-2 border rounded mb-2 resize-none"
            rows={3}
          />

          <div className="flex gap-2 mb-2">
            <input
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              placeholder="#tag ou @emotion"
              className="px-2 py-1 border rounded flex-1"
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(); } }}
            />
            <button onClick={addTag} className="px-3 py-1 bg-blue-600 text-white rounded">Ajouter</button>
          </div>

          <div className="flex flex-wrap gap-2 mb-4">
            {tags.map((t, i) => (
              <span key={i} className="px-2 py-1 bg-gray-200 rounded flex items-center gap-1">
                {t}
                <button onClick={() => removeTag(i)} className="text-sm">✕</button>
              </span>
            ))}
          </div>

          {error && <p className="text-red-500 mb-2">{error}</p>}

          <div className="flex gap-2">
            <button onClick={prevMedia} disabled={currentIndex === 0} className="flex-1 py-2 bg-gray-200 rounded disabled:opacity-50">←</button>
            <button onClick={nextMedia} disabled={currentIndex === selectedFiles.length - 1} className="flex-1 py-2 bg-gray-200 rounded disabled:opacity-50">→</button>
          </div>

          <button
            onClick={publishAll}
            disabled={publishing}
            className="mt-4 w-full py-2 bg-green-600 text-white rounded"
          >
            {publishing ? "Publication..." : "Publier"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <h2 className="text-xl font-bold mb-4 text-center">Nouvelle publication</h2>

      <input ref={fileInputRef} type="file" accept="image/,video/" multiple style={{ display: "none" }} onChange={handleFilesSelected} />
      <input ref={cameraInputRef} type="file" accept="image/,video/" capture="environment" style={{ display: "none" }} onChange={handleFilesSelected} />

      <div className="grid grid-cols-3 gap-2 mb-4">
        <div onClick={openCamera} className="aspect-square flex items-center justify-center bg-gray-200 rounded-lg cursor-pointer hover:bg-gray-300 transition">
          <AiOutlineCamera className="text-3xl text-gray-600" />
        </div>

        {selectedFiles.map((fileObj, idx) => (
          <div key={idx} className="relative aspect-square rounded-lg overflow-hidden">
            {fileObj.type === "image" ? (
              <img src={fileObj.url} alt={`sel-${idx}`} className="w-full h-full object-cover" />
            ) : (
              <video src={fileObj.url} controls className="w-full h-full object-cover" />
            )}
            <button onClick={() => removeMedia(idx)} className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1">
              <AiOutlineClose />
            </button>
          </div>
        ))}

        <div onClick={openGallery} className="aspect-square flex items-center justify-center bg-gradient-to-br from-pink-500 to-yellow-400 rounded-lg cursor-pointer hover:opacity-90 transition">
          <span className="text-white font-bold text-xl">+</span>
        </div>
      </div>

      <button
        onClick={() => setPreviewMode(true)}
        disabled={selectedFiles.length === 0}
        className="w-full py-2 bg-blue-600 text-white rounded"
      >
        Suivant
      </button>
    </div>
  );
};

export default Upload;