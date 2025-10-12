// src/pages/Upload.js
import React, { useState } from "react";
import { createPost } from "../services/api"; // ton endpoint pour uploader
import { toast } from "react-toastify";

const Upload = () => {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);

  // Ajouter de nouveaux fichiers à la liste
  const handleAddFiles = (e) => {
    const selectedFiles = Array.from(e.target.files);
    setFiles((prev) => [...prev, ...selectedFiles]);
  };

  // Supprimer un fichier de la liste
  const handleRemoveFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // Upload des fichiers vers le backend
  const handleUpload = async () => {
    if (files.length === 0) return toast.warning("Aucun fichier sélectionné !");
    setUploading(true);

    try {
      for (const file of files) {
        await createPost(file, {
          onUploadProgress: (progressEvent) => {
            const percent = Math.round(
              (progressEvent.loaded * 100) / progressEvent.total
            );
            console.log(`Uploading ${file.name}: ${percent}%`);
          },
        });
      }
      toast.success("Fichiers uploadés avec succès !");
      setFiles([]); // vider la liste après upload
    } catch (err) {
      console.error(err);
      toast.error("Erreur lors de l'upload des fichiers.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="p-4 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Upload de fichiers</h1>

      <div className="mb-4">
        <input
          type="file"
          multiple
          onChange={handleAddFiles}
          className="block w-full text-sm text-gray-700 border border-gray-300 rounded p-2 cursor-pointer"
        />
      </div>

      {files.length > 0 && (
        <div className="mb-4 border rounded p-4 bg-gray-50">
          <h2 className="font-semibold mb-2">Fichiers sélectionnés :</h2>
          <ul>
            {files.map((file, index) => (
              <li
                key={index}
                className="flex justify-between items-center mb-2 bg-white p-2 rounded shadow-sm"
              >
                <span>{file.name}</span>
                <button
                  onClick={() => handleRemoveFile(index)}
                  className="text-red-500 font-bold"
                >
                  ❌
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex gap-2">
        <label className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded cursor-pointer">
          ➕ Ajouter
          <input type="file" multiple onChange={handleAddFiles} className="hidden" />
        </label>
        <button
          onClick={handleUpload}
          disabled={uploading || files.length === 0}
          className={`px-4 py-2 rounded text-white ${
            uploading || files.length === 0
              ? "bg-gray-400 cursor-not-allowed"
              : "bg-green-500 hover:bg-green-600"
          }`}
        >
          {uploading ? "Uploading..." : "Upload"}
        </button>
      </div>
    </div>
  );
};

export default Upload;
