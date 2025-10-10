// src/pages/Upload.js
import React, { useRef, useState, useEffect } from "react";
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
  const [uploadProgress, setUploadProgress] = useState({}); // {fileName: %}

  useEffect(() => {
    return () => {
      selectedFiles.forEach((f) => f.url && URL.revokeObjectURL(f.url));
    };
  }, [selectedFiles]);

  const openGallery = () => fileInputRef.current?.click();
  const openCamera = () => cameraInputRef.current?.click();

  const handleFilesSelected = (e) => {
    const files = Array.from(e.target.files || []);
    const filtered = files.filter((file) => {
      const sizeMB = file.size / (1024 * 1024);
      if (sizeMB > MAX_FILE_SIZE_MB) {
        setError(`${file.name} trop volumineux (${Math.round(sizeMB)} Mo). Max ${MAX_FILE_SIZE_MB} Mo.`);
        return false;
      }
      return true;
    });

    const mapped = filtered.map((file) => ({
      file,
      url: URL.createObjectURL(file),
      type: file.type.startsWith("video") ? "video" : "image",
      name: file.name,
    }));

    setSelectedFiles((prev) => [...prev, ...mapped]);
    e.target.value = "";
    setError("");
  };

  const removeMedia = (index) => {
    const toRemove = selectedFiles[index];
    if (toRemove?.url) URL.revokeObjectURL(toRemove.url);
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    if (currentIndex >= selectedFiles.length - 1) setCurrentIndex(selectedFiles.length - 2 >= 0 ? selectedFiles.length - 2 : 0);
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
  const changeMedia = (direction) => {
    if (direction === "next" && currentIndex < selectedFiles.length - 1) setCurrentIndex((c) => c + 1);
    if (direction === "prev" && currentIndex > 0) setCurrentIndex((c) => c - 1);
  };

  const publishAll = async () => {
    if (selectedFiles.length === 0) return;
    setPublishing(true);
    setError("");
    setUploadProgress({});

    const token = localStorage.getItem("token");
    if (!token) {
      setError("Vous devez être connecté pour publier");
      setPublishing(false);
      return;
    }

    try {
      const uploadPromises = selectedFiles.map(async (item) => {
        let fileToSend = item.file;
        if (item.type === "video" && !item.file.type.includes("mp4")) {
          fileToSend = new File([item.file], item.file.name.split(".")[0] + ".mp4", { type: "video/mp4" });
        }

        const hashtags = tags.filter((t) => t.startsWith("#")).map((t) => t.trim());
        const emotions = tags.filter((t) => t.startsWith("@")).map((t) => t.trim());

        try {
          const result = await createPost(token, fileToSend, { hashtags, emotions, caption: caption.trim() });
          if (!result || !result._id) throw new Error("Post non créé");
          setUploadProgress((prev) => ({ ...prev, [item.name]: 100 }));
        } catch (err) {
          console.warn("Échec upload :", item.file.name, err);
          setUploadProgress((prev) => ({ ...prev, [item.name]: -1 }));
        }
      });

      await Promise.allSettled(uploadPromises);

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
      setError("Erreur serveur inattendue");
    } finally {
      setPublishing(false);
    }
  };

  // ------------------ MODE PREVIEW ------------------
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
              <span key={i} className={`px-2 py-1 rounded flex items-center gap-1 ${t.startsWith("#") ? "bg-blue-200" : "bg-pink-200"}`}>
                {t} <button onClick={() => removeTag(i)} className="text-sm">✕</button>
              </span>
            ))}
          </div>

          {error && <p className="text-red-500 mb-2">{error}</p>}

          {selectedFiles.map((f) => (
            <div key={f.name} className="mb-1 flex items-center gap-2">
              <span className="flex-1">{f.name}</span>
              <div className="flex-1 bg-gray-200 h-2 rounded overflow-hidden">
                <div
                  className={`h-full ${uploadProgress[f.name] === 100 ? "bg-green-500" : uploadProgress[f.name] === -1 ? "bg-red-500" : "bg-blue-500"}`}
                  style={{ width: `${Math.max(0, uploadProgress[f.name] || 0)}%` }}
                />
              </div>
              {uploadProgress[f.name] === 100 && <span> ✅</span>}
              {uploadProgress[f.name] === -1 && <span> ❌</span>}
            </div>
          ))}

          <div className="flex gap-2">
            <button onClick={() => changeMedia("prev")} disabled={currentIndex === 0} className="flex-1 py-2 bg-gray-200 rounded disabled:opacity-50">←</button>
            <button onClick={() => changeMedia("next")} disabled={currentIndex === selectedFiles.length - 1} className="flex-1 py-2 bg-gray-200 rounded disabled:opacity-50">→</button>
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

  // ------------------ MODE SELECTION ------------------
  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <h2 className="text-xl font-bold mb-4 text-center">Nouvelle publication</h2>

      <input ref={fileInputRef} type="file" accept="image/*,video/*" multiple style={{ display: "none" }} onChange={handleFilesSelected} />
      <input ref={cameraInputRef} type="file" accept="image/*,video/*" capture="environment" style={{ display: "none" }} onChange={handleFilesSelected} />

      <div className="grid grid-cols-3 gap-2 mb-4">
        <div onClick={openCamera} className="aspect-square flex items-center justify-center bg-gray-200 rounded-lg cursor-pointer hover:bg-gray-300 transition">
          <AiOutlineCamera className="text-3xl text-gray-600" />
        </div>

        {selectedFiles.map((fileObj, idx) => (
          <div key={idx} className="relative aspect-square rounded-lg overflow-hidden cursor-pointer" onClick={() => { setCurrentIndex(idx); setPreviewMode(true); }}>
            {fileObj.type === "image" ? (
              <img src={fileObj.url} alt={`sel-${idx}`} className="w-full h-full object-cover" />
            ) : (
              <video src={fileObj.url} className="w-full h-full object-cover" />
            )}
            <button onClick={(e) => { e.stopPropagation(); removeMedia(idx); }} className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1">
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

      {error && <p className="text-red-500 mt-2">{error}</p>}
    </div>
  );
};

export default Upload;
