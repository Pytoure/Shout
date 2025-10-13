// src/pages/CreateShout.js
import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { AiOutlineArrowLeft } from "react-icons/ai";
import { createShout } from "../services/api";
import BottomNav from "../components/BottomNav";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Bold from "@tiptap/extension-bold";
import Italic from "@tiptap/extension-italic";
import Underline from "@tiptap/extension-underline";
import Strike from "@tiptap/extension-strike";
import TextAlign from "@tiptap/extension-text-align";
import { FontSize, TextStyle } from "@tiptap/extension-text-style";

// Couleurs et fonts par émotion
const emotionColors = {
  amour: { gradient: "from-pink-300 to-red-400", font: "font-serif" },
  coeur_brise: { gradient: "from-gray-300 to-gray-500", font: "font-sans" },
  joie: { gradient: "from-yellow-200 to-yellow-400", font: "font-sans" },
  tristesse: { gradient: "from-blue-200 to-blue-400", font: "font-serif" },
  depression: { gradient: "from-gray-700 to-black", font: "font-mono" },
  colere: { gradient: "from-red-400 to-red-600", font: "font-sans" },
  jalousie: { gradient: "from-green-200 to-green-400", font: "font-sans" },
  stress: { gradient: "from-purple-200 to-purple-400", font: "font-sans" },
  nostalgie: { gradient: "from-pink-100 to-purple-200", font: "font-serif" },
  solitude: { gradient: "from-gray-200 to-gray-400", font: "font-mono" },
  surprise: { gradient: "from-orange-200 to-orange-400", font: "font-sans" },
  humour: { gradient: "from-yellow-300 to-orange-300", font: "font-sans" },
  peur: { gradient: "from-indigo-200 to-indigo-400", font: "font-mono" },
  degout: { gradient: "from-green-300 to-green-500", font: "font-sans" },
  autre: { gradient: "from-gray-100 to-gray-300", font: "font-sans" },
};

const emotions = [
  { value: "amour", label: "❤️ Amour" },
  { value: "coeur_brise", label: "💔 Cœur brisé" },
  { value: "joie", label: "😂 Joie" },
  { value: "tristesse", label: "😢 Tristesse" },
  { value: "depression", label: "🖤 Dépression" },
  { value: "colere", label: "😡 Colère" },
  { value: "jalousie", label: "🟢 Jalousie" },
  { value: "stress", label: "😰 Stress" },
  { value: "nostalgie", label: "🥀 Nostalgie" },
  { value: "solitude", label: "🌌 Solitude" },
  { value: "surprise", label: "😲 Surprise" },
  { value: "humour", label: "🤣 Humour" },
  { value: "peur", label: "😱 Peur" },
  { value: "degout", label: "🤢 Dégoût" },
  { value: "autre", label: "✨ Autre" },
];

const categories = [
  { value: "confession", label: "🙏 Confession" },
  { value: "campus life", label: "🏫 Campus" },
  { value: "humour", label: "🤣 Humour" },
  { value: "quotidien", label: "🌍 Quotidien" },
  { value: "amitié", label: "🤝 Amitié" },
];

const fontSizes = ["14px", "16px", "18px", "20px", "24px", "30px"];

const MAX_AUDIO_SIZE_MB = 50; // respecter la limite backend

const CreateShout = () => {
  const navigate = useNavigate();
  const token = localStorage.getItem("token");

  const [emotion, setEmotion] = useState("amour");
  const [category, setCategory] = useState("confession");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [bgGradient, setBgGradient] = useState(emotionColors[emotion].gradient);
  const [fontClass, setFontClass] = useState(emotionColors[emotion].font);
  const [fontSize, setFontSize] = useState("16px");

  // Audio states
  const [recording, setRecording] = useState(false);
  const [audioURL, setAudioURL] = useState(null);
  const [audioBlob, setAudioBlob] = useState(null);
  const [timer, setTimer] = useState(0);
  const maxDuration = 60; // secondes
  const mediaRecorderRef = useRef(null);
  const timerRef = useRef(null);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Bold,
      Italic,
      Underline,
      Strike,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TextStyle,
      FontSize.configure({ types: ["textStyle"], sizes: fontSizes }),
    ],
    content: "",
    autofocus: "end",
  });

  useEffect(() => {
    setBgGradient(emotionColors[emotion].gradient);
    setFontClass(emotionColors[emotion].font);
  }, [emotion]);

  useEffect(() => {
    if (editor) {
      try {
        editor.chain().focus().setFontSize(fontSize).run();
      } catch (err) {
        console.warn("Editor not ready", err);
      }
    }
  }, [fontSize, editor]);

  // Audio recording
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      const chunks = [];

      mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: "audio/webm" });

        // Vérifier la taille max
        if (blob.size / 1024 / 1024 > MAX_AUDIO_SIZE_MB) {
          setError(`Audio trop lourd (> ${MAX_AUDIO_SIZE_MB} Mo)`);
          return;
        }

        setAudioBlob(blob);
        setAudioURL(URL.createObjectURL(blob));
      };

      mediaRecorder.start();
      setRecording(true);
      setTimer(0);

      timerRef.current = setInterval(() => {
        setTimer((prev) => {
          if (prev >= maxDuration - 1) stopRecording();
          return prev + 1;
        });
      }, 1000);
    } catch (err) {
      console.error("Microphone inaccessible", err);
      setError("Impossible d'accéder au micro");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach((track) => track.stop());
    }
    setRecording(false);
    clearInterval(timerRef.current);
  };

  const deleteAudio = () => {
    setAudioBlob(null);
    setAudioURL(null);
    setTimer(0);
  };

  const handleSubmit = async () => {
    setError("");
    setSuccess("");

    if (!editor) return setError("Éditeur non disponible");

    const contentText = editor.getText().trim();
    if (!contentText && !audioBlob) {
      setError("Veuillez écrire ou enregistrer quelque chose avant de publier !");
      return;
    }

    try {
      const formData = new FormData();
      if (contentText) formData.append("content", editor.getHTML());
      formData.append("emotion", emotion);
      formData.append("category", category);
      if (audioBlob)
        formData.append("audio", audioBlob, "recording.webm"); // nom correct et type géré par Axios

      // ⚠️ Envoi sécurisé FormData
      await createShout(token, formData);

      setSuccess("✅ Shout publié avec succès !");
      editor.commands.setContent("");
      setEmotion("amour");
      setCategory("confession");
      setFontSize("16px");
      deleteAudio();
    } catch (err) {
      console.error(err);
      setError(err.message || "Erreur serveur lors de la création du shout");
    }
  };

  const styleButtonClass = (isActive) =>
    `px-2 py-1 border rounded text-sm font-semibold transition-colors ${
      isActive ? "bg-gray-800 text-white" : "hover:bg-gray-200"
    }`;

  return (
    <div className={`flex flex-col min-h-screen bg-gradient-to-br ${bgGradient}`}>
      {/* HEADER */}
      <header className="fixed top-0 left-0 right-0 z-50 flex items-center gap-1 px-2 py-2 bg-white shadow-md overflow-x-auto">
        <button
          onClick={() => navigate(-1)}
          className="p-1 rounded hover:bg-gray-200 flex-shrink-0"
        >
          <AiOutlineArrowLeft className="text-xl text-gray-700" />
        </button>

        <span className="text-xs sm:text-sm md:text-base font-bold text-blue-600 whitespace-nowrap truncate">
          Shouter
        </span>

        <select
          value={emotion}
          onChange={(e) => setEmotion(e.target.value)}
          className="text-xs sm:text-sm md:text-base rounded border p-1"
        >
          {emotions.map((emo) => (
            <option key={emo.value} value={emo.value}>
              {emo.label}
            </option>
          ))}
        </select>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="text-xs sm:text-sm md:text-base rounded border p-1"
        >
          {categories.map((cat) => (
            <option key={cat.value} value={cat.value}>
              {cat.label}
            </option>
          ))}
        </select>

        <select
          value={fontSize}
          onChange={(e) => setFontSize(e.target.value)}
          className="text-xs sm:text-sm md:text-base rounded border p-1"
        >
          {fontSizes.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </header>

      {/* ÉDITEUR */}
      <main className="flex-1 pt-16 pb-24 px-2 sm:px-4 overflow-auto">
        <div className={`flex flex-col h-full max-w-4xl mx-auto ${fontClass}`}>
          {error && <p className="text-red-500 mb-2">{error}</p>}
          {success && <p className="text-green-500 mb-2">{success}</p>}

          {/* TOOLBAR */}
          <div className="flex gap-1 mb-2 sticky top-0 bg-white p-1 z-10 rounded-md shadow-sm flex-wrap overflow-x-auto">
            <button
              onClick={() => editor?.chain().focus().toggleBold().run()}
              className={styleButtonClass(editor?.isActive("bold"))}
            >
              <b>B</b>
            </button>
            <button
              onClick={() => editor?.chain().focus().toggleItalic().run()}
              className={styleButtonClass(editor?.isActive("italic"))}
            >
              <em>I</em>
            </button>
            <button
              onClick={() => editor?.chain().focus().toggleUnderline().run()}
              className={styleButtonClass(editor?.isActive("underline"))}
            >
              <u>U</u>
            </button>
            <button
              onClick={() => editor?.chain().focus().toggleStrike().run()}
              className={styleButtonClass(editor?.isActive("strike"))}
            >
              S
            </button>
            <button
              onClick={() => editor?.chain().focus().setTextAlign("left").run()}
              className={styleButtonClass(editor?.isActive({ textAlign: "left" }))}
            >
              ←
            </button>
            <button
              onClick={() => editor?.chain().focus().setTextAlign("center").run()}
              className={styleButtonClass(editor?.isActive({ textAlign: "center" }))}
            >
              C
            </button>
            <button
              onClick={() => editor?.chain().focus().setTextAlign("right").run()}
              className={styleButtonClass(editor?.isActive({ textAlign: "right" }))}
            >
              →
            </button>
          </div>

          <EditorContent
            editor={editor}
            className="flex-1 min-h-[50vh] md:min-h-[60vh] p-4 rounded-lg bg-white focus:outline-none text-xl md:text-2xl overflow-auto"
          />

          {/* AUDIO CONTROLS */}
          <div className="mt-4 flex flex-col gap-2 bg-white p-2 rounded-lg shadow-sm">
            {!recording && !audioURL && (
              <button
                onClick={startRecording}
                className="py-2 px-4 bg-red-500 text-white rounded-lg hover:scale-105 transition-transform"
              >
                🎤 Commencer l'enregistrement
              </button>
            )}

            {recording && (
              <button
                onClick={stopRecording}
                className="py-2 px-4 bg-gray-800 text-white rounded-lg hover:scale-105 transition-transform"
              >
                ⏹ Arrêter ({timer}s / {maxDuration}s)
              </button>
            )}

            {audioURL && (
              <div className="flex flex-col gap-2">
                <audio controls src={audioURL} className="w-full" />
                <div className="flex gap-2">
                  <button
                    onClick={startRecording}
                    className="flex-1 py-2 px-4 bg-yellow-500 text-white rounded-lg hover:scale-105 transition-transform"
                  >
                    🔄 Réenregistrer
                  </button>
                  <button
                    onClick={deleteAudio}
                    className="flex-1 py-2 px-4 bg-gray-300 text-gray-700 rounded-lg hover:scale-105 transition-transform"
                  >
                    ❌ Supprimer audio
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* BOUTONS ACTION */}
          <div className="flex gap-2 mt-4 flex-wrap">
            <button
              onClick={handleSubmit}
              className="flex-1 py-3 rounded-2xl bg-gradient-to-br from-pink-500 to-yellow-400 text-white font-semibold hover:scale-105 transition-transform"
            >
              🚀 Publier
            </button>
            <button
              onClick={() => navigate("/profile")}
              className="flex-1 py-3 rounded-2xl bg-gray-200 text-gray-700 font-medium hover:bg-gray-300 transition"
            >
              ⬅️ Profil
            </button>
          </div>
        </div>
      </main>

      <BottomNav active="create" />
    </div>
  );
};

export default CreateShout;
