import React, { useEffect, useState, useMemo, useRef } from "react";
import Layout from "../components/Layout";
import { motion, AnimatePresence } from "framer-motion";
import { RiPlayFill, RiPauseFill, RiSkipBackFill, RiSkipForwardFill, RiCheckLine, RiAddLine } from "react-icons/ri";
import { getShouts, addReaction, followUser, unfollowUser } from "../services/api";
import { useSocket } from "../context/SocketContext";

// Couleurs Premium adaptées (Moins agressives, plus profondes)
const emotionThemes = {
  amour: { gradient: "from-[#FF9A9E] to-[#FECFEF]", text: "text-rose-900", icon: "❤️" },
  joie: { gradient: "from-[#FDEB71] to-[#F8D800]", text: "text-yellow-900", icon: "😂" },
  tristesse: { gradient: "from-[#A1C4FD] to-[#C2E9FB]", text: "text-blue-900", icon: "😢" },
  depression: { gradient: "from-[#2C3E50] to-[#000000]", text: "text-slate-100", icon: "🖤" },
  colere: { gradient: "from-[#F83600] to-[#F9D423]", text: "text-white", icon: "😡" },
  nostalgie: { gradient: "from-[#E6E9F0] to-[#EEF1F5]", text: "text-slate-700", icon: "🥀" },
  solitude: { gradient: "from-[#6A85B6] to-[#BAC8E0]", text: "text-slate-900", icon: "🌌" },
  // ... ajouter les autres avec cette logique de noms clairs
};

const Landing = () => {
  const [shouts, setShouts] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [followingUsers, setFollowingUsers] = useState({});
  const { socket } = useSocket();
  const userId = localStorage.getItem("userId");
  const token = localStorage.getItem("token");

  // --- LOGIQUE SOCKET & DATA (Simplifiée pour la clarté) ---
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const data = await getShouts(token);
        setShouts(data);
        const follows = {};
        data.forEach(s => follows[s.user?._id] = !!s.user?.isFollowed);
        setFollowingUsers(follows);
      } finally { setLoading(false); }
    };
    fetchInitialData();
  }, [token]);

  // --- COMPOSANT SHOUT INDIVIDUEL (L'unité de design) ---
  const ShoutCard = ({ shout }) => {
    const theme = emotionThemes[shout.emotion] || { gradient: "from-slate-100 to-slate-200", text: "text-slate-800" };
    const [isPlaying, setIsPlaying] = useState(false);
    const audioRef = useRef(null);

    return (
      <motion.div 
        className={`relative w-full h-[100dvh] snap-start flex flex-col justify-center px-6 lg:px-24 overflow-hidden bg-gradient-to-br ${theme.gradient}`}
      >
        {/* Background Subtle Animation (Cercle de lumière qui suit le shout) */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[60%] bg-white/20 blur-[120px] rounded-full" />

        <div className="relative z-10 max-w-2xl mx-auto w-full">
          
          {/* Header du Shout (Auteur) */}
          <div className="flex items-center gap-4 mb-8">
            <div className="relative">
              <img src={shout.user?.avatar || "/default-avatar.png"} className="w-14 h-14 rounded-2xl object-cover border-2 border-white/50 shadow-lg" alt="avatar" />
              <button 
                onClick={() => {/* follow logic */}}
                className={`absolute -bottom-2 -right-2 w-6 h-6 rounded-lg flex items-center justify-center shadow-md transition-all ${followingUsers[shout.user?._id] ? "bg-green-500 text-white" : "bg-white text-blue-600"}`}
              >
                {followingUsers[shout.user?._id] ? <RiCheckLine /> : <RiAddLine />}
              </button>
            </div>
            <div>
              <h3 className={`font-bold text-lg ${theme.text}`}>{shout.user?.username || "Anonyme"}</h3>
              <span className={`text-xs opacity-60 ${theme.text}`}>Il y a 2 heures • {shout.emotion}</span>
            </div>
          </div>

          {/* Contenu Principal */}
          <div className={`text-2xl md:text-4xl font-medium leading-tight mb-12 ${theme.text}`}>
            <div dangerouslySetInnerHTML={{ __html: shout.content }} className="drop-shadow-sm" />
          </div>

          {/* Player Audio Premium (si présent) */}
          {shout.audio && (
            <div className="bg-white/20 backdrop-blur-md rounded-[32px] p-6 mb-12 border border-white/30">
              <div className="flex items-center justify-between mb-4">
                <span className={`text-sm font-bold ${theme.text}`}>Message Vocal</span>
                <span className={`text-xs opacity-70 ${theme.text}`}>0:45</span>
              </div>
              <div className="flex items-center gap-6">
                <button className={`text-2xl ${theme.text}`}><RiSkipBackFill /></button>
                <button 
                  onClick={() => setIsPlaying(!isPlaying)}
                  className="w-16 h-16 bg-white rounded-full flex items-center justify-center text-3xl shadow-xl active:scale-90 transition-transform text-blue-600"
                >
                  {isPlaying ? <RiPauseFill /> : <RiPlayFill className="ml-1" />}
                </button>
                <button className={`text-2xl ${theme.text}`}><RiSkipForwardFill /></button>
                {/* Waveform stylisé */}
                <div className="flex-1 flex items-end gap-[2px] h-8 opacity-50">
                   {[...Array(20)].map((_, i) => (
                     <div key={i} className={`flex-1 bg-current rounded-full`} style={{ height: `${Math.random() * 100}%` }} />
                   ))}
                </div>
              </div>
            </div>
          )}

          {/* Interactions (Horizontal on Mobile, Vertical on Desktop) */}
          <div className="flex items-center gap-3">
            {['like', 'empathie', 'compassion', 'soutien'].map((type) => (
              <button 
                key={type}
                className="flex-1 flex flex-col items-center gap-1 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-sm rounded-2xl transition-all active:scale-95 border border-white/10"
              >
                <span className="text-xl">{type === 'like' ? '💖' : type === 'empathie' ? '🤗' : '🙏'}</span>
                <span className={`text-[10px] font-bold uppercase tracking-widest ${theme.text}`}>12</span>
              </button>
            ))}
          </div>
        </div>
      </motion.div>
    );
  };

  return (
    <Layout>
      {/* Barre de Filtres Flottante (Style Pill) */}
      <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[100] w-full max-w-md px-6">
        <div className="flex gap-2 overflow-x-auto pb-4 no-scrollbar">
          {["all", "joie", "tristesse", "amour"].map((cat) => (
            <button
              key={cat}
              onClick={() => setFilter(cat)}
              className={`px-6 py-2 rounded-full whitespace-nowrap text-xs font-bold transition-all shadow-lg ${filter === cat ? "bg-[#081C44] text-white scale-105" : "bg-white/80 backdrop-blur-md text-slate-600"}`}
            >
              {cat.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Feed Principal : Scroll Snap obligatoire */}
      <div className="h-[100dvh] w-full overflow-y-scroll snap-y snap-mandatory no-scrollbar">
        {shouts.map((shout) => (
          <ShoutCard key={shout._id} shout={shout} />
        ))}
      </div>
    </Layout>
  );
};

export default Landing;