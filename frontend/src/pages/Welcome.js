import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { AudioLines, HeartHandshake, ShieldCheck } from "lucide-react";
import Logo from "../components/ui/Logo";
import { t } from "../i18n";

const FEATURES = [
  { icon: AudioLines, title: t("Shoute ce que tu ressens"), text: t("En texte ou à voix haute, chaque émotion a sa place.") },
  { icon: HeartHandshake, title: t("Confie-toi en anonyme"), text: t("Échange avec quelqu'un qui vit la même chose, sans jugement.") },
  { icon: ShieldCheck, title: t("Pensé pour ta sérénité"), text: t("Conversations éphémères effacées après 24 h.") },
];

const FLOATING = [
  { emoji: "❤️", text: t("Je crois que je suis enfin heureuse"), x: "-left-6", y: "top-10", d: 0 },
  { emoji: "😰", text: t("Partiels demain… quelqu'un d'autre stresse ?"), x: "-right-10", y: "top-40", d: 0.4 },
  { emoji: "🥀", text: t("L'été dernier me manque"), x: "left-4", y: "bottom-16", d: 0.8 },
];

export default function Welcome() {
  return (
    <div className="relative min-h-screen-d overflow-hidden">
      <div className="pointer-events-none absolute -left-40 -top-40 h-[480px] w-[480px] rounded-full bg-pink-500/20 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-[520px] w-[520px] rounded-full bg-amber-400/20 blur-[120px]" />

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <Link to="/login" className="btn btn-ghost btn-md">{t("Se connecter")}</Link>
      </header>

      <main className="relative z-10 mx-auto grid max-w-6xl items-center gap-12 px-6 pb-16 pt-6 lg:grid-cols-2 lg:pt-16">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-1 text-[13px] font-semibold text-muted backdrop-blur">
            <span className="h-2 w-2 rounded-full bg-success" /> {t("100 % anonyme si tu le souhaites")}
          </span>
          <h1 className="mt-6 font-display text-[44px] font-extrabold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
            {t("Dis-le.")}<br />
            <span className="text-spark">{t("Haut et fort.")}</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg text-muted sm:text-xl">
            {t("Shout est le réseau social des émotions sincères. Partage ce que tu vis, trouve du soutien et connecte-toi à des gens qui te comprennent vraiment.")}
          </p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Link to="/register" className="btn btn-spark btn-lg h-14 px-8 text-[17px]">{t("Créer un compte")}</Link>
            <Link to="/login" className="btn btn-outline btn-lg h-14 px-8 text-[17px]">{t("J'ai déjà un compte")}</Link>
          </div>
          <p className="mt-4 text-[13px] text-subtle">{t("Gratuit · Sans publicité · Dès 13 ans")}</p>
        </motion.div>

        <motion.div
          className="relative mx-auto w-full max-w-[420px]"
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.1 }}
        >
          <div className="relative aspect-[4/5] overflow-hidden rounded-[40px] shadow-pop ring-1 ring-black/5">
            <img src="/shout.vision.png" alt="" className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
          </div>
          {FLOATING.map((b) => (
            <motion.div
              key={b.text}
              className={`absolute ${b.x} ${b.y} flex max-w-[240px] items-center gap-2 rounded-2xl border border-line bg-surface/90 px-3.5 py-2.5 text-[13px] font-medium shadow-card backdrop-blur-md`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: [0, -8, 0] }}
              transition={{ opacity: { delay: 0.6 + b.d }, y: { duration: 5, repeat: Infinity, delay: b.d, ease: "easeInOut" } }}
            >
              <span className="text-lg">{b.emoji}</span>
              {b.text}
            </motion.div>
          ))}
        </motion.div>
      </main>

      <section className="relative z-10 mx-auto grid max-w-6xl gap-4 px-6 pb-20 sm:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <div key={title} className="card p-6">
            <Icon className="text-pink-500" size={26} />
            <h3 className="mt-4 font-display text-lg font-bold">{title}</h3>
            <p className="mt-1 text-[15px] text-muted">{text}</p>
          </div>
        ))}
      </section>

      <footer className="relative z-10 border-t border-line py-6 text-center text-[13px] text-subtle">
        © {new Date().getFullYear()} Shout — {t("Human first social media")}
      </footer>
    </div>
  );
}
