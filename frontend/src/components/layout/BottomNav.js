import React from "react";
import { NavLink } from "react-router-dom";
import { Clapperboard, HeartHandshake, House, Plus } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import Avatar from "../ui/Avatar";
import { t } from "../../i18n";

const Tab = ({ to, label, icon: Icon }) => (
  <NavLink to={to} aria-label={label} className="flex flex-1 items-center justify-center py-3">
    {({ isActive }) => <Icon size={26} strokeWidth={isActive ? 2.5 : 1.8} />}
  </NavLink>
);

export default function BottomNav({ onCreate, dark = false }) {
  const { user } = useAuth();
  return (
    <nav
      className={`fixed inset-x-0 bottom-0 z-50 border-t pb-safe sm:hidden ${
        dark ? "border-white/10 bg-black text-white" : "glass border-line"
      }`}
    >
      <div className="flex items-center">
        <Tab to="/landing" label={t("Accueil")} icon={House} />
        <Tab to="/videos" label={t("Vidéos")} icon={Clapperboard} />
        <div className="flex flex-1 items-center justify-center">
          <button
            onClick={onCreate}
            aria-label={t("Créer")}
            className="flex h-9 w-12 items-center justify-center rounded-xl bg-spark text-white shadow-md shadow-pink-500/30 transition active:scale-90"
          >
            <Plus size={22} strokeWidth={2.6} />
          </button>
        </div>
        <Tab to="/meconfier" label={t("Me confier")} icon={HeartHandshake} />
        <NavLink to="/profile" aria-label={t("Profil")} className="flex flex-1 items-center justify-center py-3">
          {({ isActive }) => (
            <span className={`rounded-full ${isActive ? (dark ? "ring-2 ring-white" : "ring-2 ring-ink") : ""}`}>
              <Avatar user={user} size="xs" className="!h-[26px] !w-[26px]" />
            </span>
          )}
        </NavLink>
      </div>
    </nav>
  );
}
