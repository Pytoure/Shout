import React, { useState } from "react";
import BottomNav from "./BottomNav";
import CreateSheet from "./CreateSheet";
import RightRail from "./RightRail";
import Sidebar from "./Sidebar";

/**
 * Structure de l'application connectée :
 * barre latérale (desktop) · colonne centrale · rail droit (large écran) · onglets bas (mobile).
 */
export default function AppShell({ children, rail = true, wide = false, immersive = false }) {
  const [createOpen, setCreateOpen] = useState(false);

  if (immersive) {
    return (
      <div className="flex h-screen-d bg-black sm:bg-bg">
        <Sidebar onCreate={() => setCreateOpen(true)} />
        <main className="relative h-screen-d min-w-0 flex-1 bg-black">{children}</main>
        <BottomNav onCreate={() => setCreateOpen(true)} dark />
        <CreateSheet open={createOpen} onClose={() => setCreateOpen(false)} />
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen-d max-w-[1280px] justify-center">
      <Sidebar onCreate={() => setCreateOpen(true)} />
      <main
        className={`min-h-screen-d w-full min-w-0 pb-24 sm:border-x sm:border-line sm:pb-0 ${
          wide ? "max-w-[935px]" : "max-w-[600px]"
        }`}
      >
        {children}
      </main>
      {rail && !wide && <RightRail />}
      <BottomNav onCreate={() => setCreateOpen(true)} />
      <CreateSheet open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
