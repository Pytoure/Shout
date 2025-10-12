// src/pages/GEM.js
import React, { useEffect, useState } from "react";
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
import { motion } from "framer-motion";
import { AiOutlineArrowLeft } from "react-icons/ai";
import { useAuth } from "../context/AuthContext";
import { getUserShouts } from "../services/api";

// Scores et couleurs associées
const emotionScores = {
  amour: { score: 2, color: "#ff5da2" },
  joie: { score: 2, color: "#facc15" },
  humour: { score: 2, color: "#10b981" },
  coeur_brise: { score: -2, color: "#ef4444" },
  tristesse: { score: -2, color: "#3b82f6" },
  depression: { score: -3, color: "#1e3a8a" },
  colere: { score: -2, color: "#b91c1c" },
  jalousie: { score: -1, color: "#84cc16" },
  stress: { score: -1, color: "#f59e0b" },
  nostalgie: { score: -1, color: "#a855f7" },
  solitude: { score: -2, color: "#64748b" },
  surprise: { score: 1, color: "#0ea5e9" },
  peur: { score: -2, color: "#475569" },
  degout: { score: -2, color: "#78350f" },
  autre: { score: 0, color: "#9ca3af" },
};

const GEM = () => {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const [data, setData] = useState([]);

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

        const chartData = Object.entries(grouped).map(([day, shouts]) => {
          const avg =
            shouts.reduce((sum, s) => sum + (emotionScores[s.emotion]?.score || 0), 0) /
            shouts.length;
          const dominantColor =
            shouts[0] && emotionScores[shouts[0].emotion]
              ? emotionScores[shouts[0].emotion].color
              : "#94a3b8";
          return { day, score: avg, color: dominantColor };
        });

        const weekdays = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];
        chartData.sort((a, b) => weekdays.indexOf(a.day) - weekdays.indexOf(b.day));

        setData(chartData);
      } catch (err) {
        console.error(err);
      }
    };
    fetchShouts();
  }, [user, token]);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-indigo-50 to-white">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 bg-white/80 backdrop-blur-md shadow-sm px-4 py-3 flex items-center gap-4 z-50">
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-full hover:bg-gray-100 transition"
          aria-label="Retour"
        >
          <AiOutlineArrowLeft className="text-2xl text-gray-700" />
        </button>
        <h1 className="text-2xl font-extrabold text-indigo-600">GEM • Graphique Émotionnel</h1>
      </header>

      {/* Contenu principal */}
      <main className="flex-1 flex flex-col items-center justify-center pt-24 px-4 pb-24">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="w-full max-w-3xl p-6 bg-white rounded-3xl shadow-xl"
        >
          <h2 className="text-xl font-bold mb-6 text-center text-gray-800">
            Évolution émotionnelle de votre semaine 🌈
          </h2>

          {data.length === 0 ? (
            <p className="text-gray-500 text-center">
              Aucun shout cette semaine pour générer le graphique.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={350}>
              <AreaChart data={data}>
                <defs>
                  {data.map((d, i) => (
                    <linearGradient id={`color${i}`} key={i} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={d.color} stopOpacity={0.8} />
                      <stop offset="95%" stopColor={d.color} stopOpacity={0.1} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day" tick={{ fill: "#64748b" }} />
                <YAxis
                  domain={[-3, 3]}
                  tickFormatter={(v) =>
                    v === 3
                      ? "😊"
                      : v === 2
                      ? "🙂"
                      : v === 1
                      ? "😐"
                      : v === 0
                      ? "😶"
                      : v === -1
                      ? "😕"
                      : v === -2
                      ? "☹️"
                      : "😢"
                  }
                />
                <Tooltip
                  formatter={(value) => {
                    if (value >= 2) return "Émotions positives 🌟";
                    if (value >= 0) return "Émotions neutres 😌";
                    return "Émotions négatives 💭";
                  }}
                  labelStyle={{ color: "#4f46e5" }}
                  contentStyle={{ borderRadius: "12px", borderColor: "#e0e7ff" }}
                />
                <Area
                  type="monotone"
                  dataKey="score"
                  stroke="#6366f1"
                  fillOpacity={1}
                  fill="url(#color0)"
                  strokeWidth={3}
                  dot={{ r: 5, stroke: "#fff", strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}

          <p className="mt-6 text-gray-500 text-center text-sm">
            Partagez votre humeur de la semaine sur vos réseaux 💫
          </p>
        </motion.div>
      </main>
    </div>
  );
};

export default GEM;
