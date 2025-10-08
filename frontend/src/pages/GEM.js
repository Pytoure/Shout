// src/pages/GEM.js
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { AiOutlineArrowLeft } from "react-icons/ai";
import { useAuth } from "../context/AuthContext";
import { getUserShouts } from "../services/api";

// Mapping émotions en valeurs simples pour le graphique
const emotionScores = {
  amour: 2,
  joie: 2,
  humour: 2,
  coeur_brise: -2,
  tristesse: -2,
  depression: -3,
  colere: -2,
  jalousie: -1,
  stress: -1,
  nostalgie: -1,
  solitude: -2,
  surprise: 1,
  peur: -2,
  degout: -2,
  autre: 0,
};

const GEM = () => {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const [data, setData] = useState([]);

  useEffect(() => {
    const fetchShouts = async () => {
      try {
        const shouts = await getUserShouts(token, user._id || user.id);

        // Grouper les shouts par jour
        const grouped = {};
        shouts.forEach((s) => {
          const day = new Date(s.createdAt).toLocaleDateString("fr-FR", { weekday: "short" });
          if (!grouped[day]) grouped[day] = [];
          grouped[day].push(s);
        });

        // Calculer score moyen par jour
        const chartData = Object.entries(grouped).map(([day, shouts]) => {
          const avg = shouts.reduce((sum, s) => sum + (emotionScores[s.emotion] || 0), 0) / shouts.length;
          return { day, score: avg };
        });

        // Trier par jour de la semaine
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
    <div className="min-h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 bg-white shadow-md px-4 py-3 flex items-center gap-4 z-50">
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-full hover:bg-gray-100 transition"
          aria-label="Retour"
        >
          <AiOutlineArrowLeft className="text-2xl text-gray-700" />
        </button>
        <h1 className="text-2xl font-extrabold text-blue-600">GEM - Mon Graphique Emotionnel</h1>
      </header>

      {/* Contenu */}
      <main className="flex-1 flex flex-col items-center justify-center pt-24 px-4 pb-24">
        <div className="w-full max-w-2xl p-6 bg-white rounded-3xl shadow-lg">
          <h2 className="text-xl font-bold mb-4 text-center">Évolution de vos émotions cette semaine</h2>

          {data.length === 0 ? (
            <p className="text-gray-500 text-center">Aucun shout cette semaine pour générer le graphique.</p>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                <XAxis dataKey="day" stroke="#8884d8" />
                <YAxis stroke="#8884d8" domain={[-3, 3]} tickFormatter={`(v) => (v === 3 ? "😊" : v === 2 ? "🙂" : v === 1 ? "😐" : v === 0 ? "😶" : v === -1 ? "😕" : v === -2 ? "☹️" : "😢"))`} />
                <Tooltip
                  formatter={(value) => {
                    switch (value) {
                      case 3: return "Très positif";
                      case 2: return "Positif";
                      case 1: return "Léger positif";
                      case 0: return "Neutre";
                      case -1: return "Léger négatif";
                      case -2: return "Négatif";
                      case -3: return "Très négatif";
                      default: return "";
                    }
                  }}
                />
                <Line type="monotone" dataKey="score" stroke="#8884d8" strokeWidth={4} dot={{ r: 6 }} activeDot={{ r: 8 }} />
              </LineChart>
            </ResponsiveContainer>
          )}

          <p className="mt-4 text-gray-500 text-center text-sm">
            Vous pouvez partager ce graphique avec vos amis 🌟
          </p>
        </div>
      </main>
    </div>
  );
};

export default GEM;
