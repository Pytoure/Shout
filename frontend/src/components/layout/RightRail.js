import React from "react";
import { Link } from "react-router-dom";
import { ChartSpline, HeartHandshake, ShieldCheck } from "lucide-react";

export default function RightRail() {
  return (
    <aside className="sticky top-0 hidden h-screen-d w-[340px] shrink-0 flex-col gap-4 overflow-y-auto px-6 py-4 lg:flex">
      <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-pink-500/10 via-orange-400/10 to-amber-300/10 p-5">
        <HeartHandshake className="mb-3 text-pink-500" size={28} />
        <h2 className="font-display text-lg font-bold">Besoin de parler ?</h2>
        <p className="mt-1 text-[15px] text-muted">
          Échange en toute confidentialité avec quelqu'un qui ressent la même chose que toi.
        </p>
        <Link to="/meconfier" className="btn btn-primary btn-md mt-4">Me confier</Link>
      </div>

      <div className="card p-5">
        <ChartSpline className="mb-3 text-accent" size={26} />
        <h2 className="font-display text-lg font-bold">Ton GEM</h2>
        <p className="mt-1 text-[15px] text-muted">Visualise l'évolution de ta météo émotionnelle sur la semaine.</p>
        <Link to="/gem" className="btn btn-outline btn-md mt-4">Voir mon GEM</Link>
      </div>

      <div className="flex items-start gap-3 px-1 text-[13px] text-subtle">
        <ShieldCheck size={16} className="mt-0.5 shrink-0" />
        <p>Les conversations « Me confier » sont anonymes par défaut et s'effacent automatiquement après 24 h.</p>
      </div>
      <p className="px-1 text-[13px] text-subtle">© {new Date().getFullYear()} Shout · Human first social media</p>
    </aside>
  );
}
