// src/pages/GEM.js
import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import html2canvas from "html2canvas";
import { AiOutlineArrowLeft, AiOutlineShareAlt } from "react-icons/ai";
import { FaTwitter } from "react-icons/fa";
import { useAuth } from "../context/AuthContext";
import { getUserShouts } from "../services/api";

const emotionScores = {
  amour: { score: 2, color: "#ff5da2" },
  joie: { score: 2, color: "#ffd166" },
  humour: { score: 2, color: "#60d394" },
  coeur_brise: { score: -2, color: "#ff7b7b" },
  tristesse: { score: -2, color: "#7da7ff" },
  depression: { score: -3, color: "#6b21a8" },
  colere: { score: -2, color: "#ff4d4f" },
  jalousie: { score: -1, color: "#7bd389" },
  stress: { score: -1, color: "#f59e0b" },
  nostalgie: { score: -1, color: "#c084fc" },
  solitude: { score: -2, color: "#94a3b8" },
  surprise: { score: 1, color: "#34d399" },
  peur: { score: -2, color: "#475569" },
  degout: { score: -2, color: "#f97316" },
  autre: { score: 0, color: "#9ca3af" },
};

const weekdays = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];

const GEM = () => {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const [data, setData] = useState([]);
  const [dominantGradient, setDominantGradient] = useState(["#ff9a9e", "#fecfef"]);
  const cardRef = useRef(null);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    const fetchShouts = async () => {
      try {
        const shouts = await getUserShouts(token, user._id || user.id);
        const grouped = {};
        shouts.forEach((s) => {
          const day = new Date(s.createdAt).toLocaleDateString("fr-FR", { weekday: "short" });
          if (!grouped[day]) grouped[day] = [];
          grouped[day].push(s);
        });

        const chartData = Object.entries(grouped).map(([day, items]) => {
          const avg = items.reduce((sum, s) => sum + (emotionScores[s.emotion]?.score || 0), 0) / items.length;
          const counts = {};
          items.forEach((s) => {
            counts[s.emotion] = (counts[s.emotion] || 0) + 1;
          });
          const dominantEmotion = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
          const color = emotionScores[dominantEmotion]?.color || "#94a3b8";
          return { day, score: Math.round(avg * 10) / 10, color };
        });

        const filled = weekdays.map((d) => chartData.find((c) => c.day === d) || { day: d, score: 0, color: "#f3f4f6" });
        setData(filled);

        const colorMap = {};
        filled.forEach((f) => {
          colorMap[f.color] = (colorMap[f.color] || 0) + 1;
        });
        const topColors = Object.entries(colorMap).sort((a, b) => b[1] - a[1]).slice(0, 2).map((c) => c[0]);
        setDominantGradient(topColors.length === 2 ? topColors : [topColors[0] || "#ff9a9e", "#fecfef"]);
      } catch (err) {
        console.error(err);
      }
    };

    fetchShouts();
  }, [user, token]);

  const shareMessage = `Mon GEM sur Shout ! ✨\nhttps://your-shout-app.example.com\n#ShoutGEM`;

  const handleShareImage = async () => {
    if (!cardRef.current) return;
    setSharing(true);
    try {
      const canvas = await html2canvas(cardRef.current, { scale: 2, backgroundColor: null, useCORS: true });
      const blob = await new Promise((res) => canvas.toBlob(res, "image/png", 0.92));
      const file = new File([blob], `GEM-${user?.username || "me"}.png`, { type: "image/png" });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "Mon GEM • Shout", text: shareMessage });
      } else {
        const url = URL.createObjectURL(blob);
        window.open(url, "_blank");
        try {
          await navigator.clipboard.writeText(shareMessage);
          alert("Image ouverte dans un nouvel onglet. Message copié !");
        } catch {
          alert("Image ouverte dans un nouvel onglet. Copie du message manuelle nécessaire.");
        }
      }
      setSharing(false);
    } catch {
      alert("Impossible de générer l'image.");
      setSharing(false);
    }
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(shareMessage);
      alert("Message copié !");
    } catch {
      alert("Impossible de copier automatiquement. Sélection manuelle : " + shareMessage);
    }
  };

  const handleShareTwitter = () => {
    const text = encodeURIComponent(shareMessage);
    const url = "https://your-shout-app.example.com";
    window.open(`https://twitter.com/intent/tweet?text=${text}&url=${encodeURIComponent(url)}`, "_blank");
  };

  const bgGradientCss = `linear-gradient(135deg, ${dominantGradient[0]} 0%, ${dominantGradient[1]} 100%)`;

  return (
    <div className="min-h-screen flex flex-col items-center" style={{ background: "linear-gradient(180deg, #fff8fb 0%, #f3f7ff 100%)" }}>
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 px-4 py-3 bg-transparent">
        <div className="max-w-4xl mx-auto flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="p-2 rounded-full bg-white shadow-sm hover:scale-95 transition">
            <AiOutlineArrowLeft className="text-2xl text-gray-700" />
          </button>
          <h1 className="text-2xl font-extrabold">GEM • Mon Graphique Emotionnel</h1>
          <div className="ml-auto flex gap-2">
            <button onClick={handleCopyMessage} className="flex items-center gap-2 px-3 py-2 bg-white rounded-full shadow hover:shadow-md transition">
              <AiOutlineShareAlt /> Copier
            </button>
            <button onClick={handleShareTwitter} className="flex items-center gap-2 px-3 py-2 bg-blue-500 text-white rounded-full shadow hover:bg-blue-600 transition">
              <FaTwitter /> Twitter
            </button>
            <button
              onClick={handleShareImage}
              className={`flex items-center gap-2 px-3 py-2 rounded-full text-white shadow transition ${sharing ? "bg-gray-400" : "bg-gradient-to-br from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"}`}
              disabled={sharing}
            >
              <AiOutlineShareAlt /> {sharing ? "Génération..." : "Partager"}
            </button>
          </div>
        </div>
      </header>

      {/* Card */}
      <main className="flex-1 w-full flex items-center justify-center pt-28 pb-20 px-4">
        <div ref={cardRef} className="w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden" style={{ background: "rgba(255,255,255,0.82)", backdropFilter: "blur(8px)", border: "1px solid rgba(255,255,255,0.6)" }}>
          <div style={{ background: bgGradientCss }} className="h-36 w-full" />
          <div className="p-6 -mt-16">
            <h2 className="text-xl font-bold mb-2">Semaine émotionnelle</h2>
            <div className="bg-gradient-to-b from-white/60 to-white/40 rounded-2xl p-4 shadow-inner">
              {data.length === 0 ? (
                <div className="p-8 text-center text-gray-500">Aucun shout cette semaine</div>
              ) : (
                <div style={{ height: 300 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="multiGrad" x1="0" y1="0" x2="1" y2="0">
                          {data.map((d, i) => (
                            <stop key={i} offset={`${(i / Math.max(1, data.length - 1)) * 100}%`} stopColor={d.color} stopOpacity={0.9} />
                          ))}
                        </linearGradient>
                        <linearGradient id="fillGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#ffffff" stopOpacity={0.18} />
                          <stop offset="100%" stopColor="#ffffff" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="6 6" stroke="rgba(15,23,42,0.04)" />
                      <XAxis dataKey="day" tick={{ fill: "#374151", fontWeight: 600 }} />
                      <YAxis domain={[-3, 3]} tick={{ fill: "#374151" }} tickFormatter={(v) => (v === 3 ? "🥰" : v === 2 ? "😊" : v === 1 ? "🙂" : v === 0 ? "😐" : v === -1 ? "😕" : v === -2 ? "☹️" : "😭")} />
                      <Tooltip contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 6px 18px rgba(15,23,42,0.12)" }} formatter={(value) => [Math.round(value * 10) / 10, "Score"]} />
                      <Area type="monotone" dataKey="score" stroke="url(#multiGrad)" strokeWidth={3.5} fill="url(#fillGrad)" dot={{ r: 6, strokeWidth: 3, stroke: "#fff" }} activeDot={{ r: 9 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default GEM;
