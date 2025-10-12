import React, { useRef, useState, useEffect } from "react";
import { AiOutlineCamera, AiOutlineClose } from "react-icons/ai";
import { createPost } from "../services/api";

const MAX_FILE_SIZE_MB = 50;

// Suggestions pour autocomplete
const TAG_SUGGESTIONS = ["vacances", "amitié", "famille", "été", "voyage"];
const EMOTION_SUGGESTIONS = ["joie", "tristesse", "colère", "amour", "excitation"];

const Upload = () => {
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

  useEffect(() => {
    return () => selectedFiles.forEach((f) => f.url && URL.revokeObjectURL(f.url));
  }, [selectedFiles]);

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

    const formatted = validFiles.map((file) => ({
      file,
      url: URL.createObjectURL(file),
      type: file.type.startsWith("video") ? "video" : "image",
      name: file.name,
    }));

    setSelectedFiles((prev) => [...prev, ...formatted]);
    e.target.value = "";
    setError("");
  };

  const removeMedia = (index) => {
    const toRemove = selectedFiles[index];
    if (toRemove?.url) URL.revokeObjectURL(toRemove.url);
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const changeMedia = (direction) => {
    if (direction === "next" && currentIndex < selectedFiles.length - 1) setCurrentIndex((c) => c + 1);
    if (direction === "prev" && currentIndex > 0) setCurrentIndex((c) => c - 1);
  };

  const addTagEmotion = () => {
    if (!newTag.trim()) return;
    setTagEmotionPairs((prev) => [
      ...prev,
      { tag: newTag.trim(), emotion: newEmotion.trim() || null },
    ]);
    setNewTag("");
    setNewEmotion("");
    setTagSuggestions([]);
    setEmotionSuggestions([]);
  };

  const removeTagEmotion = (index) => {
    setTagEmotionPairs((prev) => prev.filter((_, i) => i !== index));
  };

  const handleTagChange = (value) => {
    setNewTag(value);
    if (value.startsWith("#")) {
      const query = value.slice(1).toLowerCase();
      setTagSuggestions(TAG_SUGGESTIONS.filter((t) => t.includes(query)));
    } else {
      setTagSuggestions([]);
    }
  };

  const handleEmotionChange = (value) => {
    setNewEmotion(value);
    if (value.startsWith("@")) {
      const query = value.slice(1).toLowerCase();
      setEmotionSuggestions(EMOTION_SUGGESTIONS.filter((e) => e.includes(query)));
    } else {
      setEmotionSuggestions([]);
    }
  };

  const selectTagSuggestion = (tag) => {
    setNewTag(`#${tag}`);
    setTagSuggestions([]); // disparaît après sélection
  };

  const selectEmotionSuggestion = (emotion) => {
    setNewEmotion(`@${emotion}`);
    setEmotionSuggestions([]); // disparaît après sélection
  };

  const publishAll = async () => {
  if (selectedFiles.length === 0) return;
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
    const formData = new FormData();
    selectedFiles.forEach((item, idx) => {
      formData.append("files", item.file); // backend attend "files" comme tableau
    });
    formData.append("caption", caption);
    formData.append(
      "tags",
      JSON.stringify(tagEmotionPairs.map((p) => ({ label: p.tag })))
    );
    formData.append(
      "emotions",
      JSON.stringify(
        tagEmotionPairs
          .filter((p) => p.emotion)
          .map((p) => ({ type: p.emotion }))
      )
    );

    // Progression globale
    await createPost(token, formData, {
      onUploadProgress: (event) => {
        const percent = Math.round((event.loaded * 100) / event.total);
        // On applique à tous les fichiers pour simplifier
        const newProgress = {};
        selectedFiles.forEach((f) => (newProgress[f.name] = percent));
        setUploadProgress(newProgress);
      },
    });

    selectedFiles.forEach((s) => s.url && URL.revokeObjectURL(s.url));
    setSelectedFiles([]);
    setCaption("");
    setTagEmotionPairs([]);
    setPreviewMode(false);
    setCurrentIndex(0);
    alert("✅ Publication terminée !");
  } catch (err) {
    console.error("Erreur publication :", err);
    setError("Erreur serveur inattendue.");
  } finally {
    setPublishing(false);
  }
};

  // ----------- MODE PREVIEW -----------
  if (previewMode && selectedFiles.length > 0) {
    const item = selectedFiles[currentIndex];
    return (
      <div className="min-h-screen bg-gray-50 p-4 flex flex-col items-center">
        <header className="w-full flex justify-between mb-4">
          <button onClick={() => setPreviewMode(false)} className="text-gray-700">
            ← Retour
          </button>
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

          {/* Champs tag + émotion responsive */}
          <div className="flex flex-col sm:flex-row gap-2 mb-3 relative">
            <input
              value={newTag}
              onChange={(e) => handleTagChange(e.target.value)}
              placeholder="Tag (#)"
              className="flex-1 p-2 border rounded"
            />
            <input
              value={newEmotion}
              onChange={(e) => handleEmotionChange(e.target.value)}
              placeholder="Émotion (@)"
              className="flex-1 p-2 border rounded"
            />
            <button onClick={addTagEmotion} className="px-3 py-2 bg-blue-600 text-white rounded">
              +
            </button>

            {/* Suggestions autocomplete */}
            {tagSuggestions.length > 0 && (
              <div className="absolute top-full left-0 bg-white border rounded mt-1 w-full z-10">
                {tagSuggestions.map((t, i) => (
                  <div
                    key={i}
                    onClick={() => selectTagSuggestion(t)}
                    className="p-2 hover:bg-gray-200 cursor-pointer"
                  >
                    #{t}
                  </div>
                ))}
              </div>
            )}
            {emotionSuggestions.length > 0 && (
              <div className="absolute top-full right-0 bg-white border rounded mt-1 w-full z-10">
                {emotionSuggestions.map((e, i) => (
                  <div
                    key={i}
                    onClick={() => selectEmotionSuggestion(e)}
                    className="p-2 hover:bg-gray-200 cursor-pointer"
                  >
                    @{e}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Liste tags ajoutés */}
          <div className="mb-2">
            {tagEmotionPairs.map((pair, i) => (
              <div key={i} className="flex justify-between items-center bg-gray-100 p-2 rounded mb-1">
                <span>
                  <strong>{pair.tag}</strong> — {pair.emotion || "Aucune émotion"}
                </span>
                <button onClick={() => removeTagEmotion(i)} className="text-red-500 text-sm">
                  Supprimer
                </button>
              </div>
            ))}
          </div>

          {error && <p className="text-red-500 mb-2">{error}</p>}

          {/* Progression upload */}
          {selectedFiles.map((f) => (
            <div key={f.name} className="mb-1 flex flex-col gap-1">
              <div className="flex justify-between items-center">
                <span className="truncate">{f.name}</span>
                {uploadProgress[f.name] >= 0 && uploadProgress[f.name] < 100 && (
                  <span className="text-sm text-gray-600">{uploadProgress[f.name]}%</span>
                )}
                {uploadProgress[f.name] === 100 && (
                  <span className="text-sm text-green-600">✔</span>
                )}
                {uploadProgress[f.name] === -1 && (
                  <span className="text-sm text-red-600">✖</span>
                )}
              </div>
              <div className="flex-1 bg-gray-200 h-2 rounded overflow-hidden">
                <div
                  className={`h-full ${
                    uploadProgress[f.name] === 100
                      ? "bg-green-500"
                      : uploadProgress[f.name] === -1
                      ? "bg-red-500"
                      : "bg-blue-500"
                  }`}
                  style={{ width: `${Math.max(0, uploadProgress[f.name] || 0)}%` }}
                />
              </div>
            </div>
          ))}

          <div className="flex gap-2 mt-3">
            <button
              onClick={() => changeMedia("prev")}
              disabled={currentIndex === 0}
              className="flex-1 py-2 bg-gray-200 rounded disabled:opacity-50"
            >
              ←
            </button>
            <button
              onClick={() => changeMedia("next")}
              disabled={currentIndex === selectedFiles.length - 1}
              className="flex-1 py-2 bg-gray-200 rounded disabled:opacity-50"
            >
              →
            </button>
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

  // ----------- MODE SELECTION -----------
  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <h2 className="text-xl font-bold mb-4 text-center">Nouvelle publication</h2>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        style={{ display: "none" }}
        onChange={handleFilesSelected}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*,video/*"
        capture="environment"
        style={{ display: "none" }}
        onChange={handleFilesSelected}
      />

      <div className="grid grid-cols-3 gap-2 mb-4">
        <div
          onClick={openCamera}
          className="aspect-square flex items-center justify-center bg-gray-200 rounded-lg cursor-pointer hover:bg-gray-300 transition"
        >
          <AiOutlineCamera className="text-3xl text-gray-600" />
        </div>

        {selectedFiles.map((fileObj, idx) => (
          <div
            key={idx}
            className="relative aspect-square rounded-lg overflow-hidden cursor-pointer"
            onClick={() => {
              setCurrentIndex(idx);
              setPreviewMode(true);
            }}
          >
            {fileObj.type === "image" ? (
              <img src={fileObj.url} alt={`sel-${idx}`} className="w-full h-full object-cover" />
            ) : (
              <video src={fileObj.url} className="w-full h-full object-cover" />
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                removeMedia(idx);
              }}
              className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1"
            >
              <AiOutlineClose />
            </button>
          </div>
        ))}

        <div
          onClick={openGallery}
          className="aspect-square flex items-center justify-center bg-gradient-to-br from-pink-500 to-yellow-400 rounded-lg cursor-pointer hover:opacity-90 transition"
        >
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
