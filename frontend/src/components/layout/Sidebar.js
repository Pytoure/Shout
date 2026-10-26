import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { ChartSpline, Ellipsis, LifeBuoy, LogOut, Settings, ShieldCheck, SquarePlus, UserRound } from "lucide-react";
import { t } from "../../i18n";
import { useMessages } from "../../context/MessagesContext";
import { useAuth } from "../../context/AuthContext";
import { useNotifications } from "../../context/NotificationContext";
import Avatar from "../ui/Avatar";
import Logo, { LogoMark } from "../ui/Logo";
import { NAV_ITEMS } from "./navItems";

const linkClass = ({ isActive }) =>
  `group flex items-center gap-4 rounded-full p-3 text-[17px] transition hover:bg-surface-2 xl:pr-6 ${
    isActive ? "font-bold" : "font-normal"
  }`;

function Badge({ count }) {
  if (!count) return null;
  return (
    <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[11px] font-bold text-white ring-2 ring-bg">
      {count > 99 ? "99+" : count}
    </span>
  );
}

export default function Sidebar({ onCreate }) {
  const { user, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const { total: messagesCount } = useMessages();
  const badges = { notifications: unreadCount, messages: messagesCount };
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <aside className="sticky top-0 hidden h-screen-d shrink-0 flex-col justify-between px-3 py-4 sm:flex sm:w-[84px] xl:w-[260px]">
      <div className="flex flex-col items-center gap-1 xl:items-stretch">
        <button onClick={() => navigate("/landing")} className="mb-4 rounded-full p-2 xl:px-3" aria-label={t("Accueil")}>
          <span className="xl:hidden"><LogoMark size={34} /></span>
          <span className="hidden xl:inline-flex"><Logo /></span>
        </button>

        {NAV_ITEMS.map(({ to, label, icon: Icon, badge }) => (
          <NavLink key={to} to={to} className={linkClass} title={label}>
            {({ isActive }) => (
              <>
                <span className="relative">
                  <Icon size={26} strokeWidth={isActive ? 2.4 : 1.8} />
                  {badge && <Badge count={badges[badge]} />}
                </span>
                <span className="hidden xl:inline">{label}</span>
              </>
            )}
          </NavLink>
        ))}

        <NavLink to="/profile" className={linkClass} title={t("Profil")}>
          {({ isActive }) => (
            <>
              <span className={`rounded-full ${isActive ? "ring-2 ring-ink ring-offset-2 ring-offset-bg" : ""}`}>
                <Avatar user={user} size="xs" className="!h-[26px] !w-[26px]" />
              </span>
              <span className="hidden xl:inline">{t("Profil")}</span>
            </>
          )}
        </NavLink>

        <button onClick={onCreate} className="btn btn-spark mt-4 h-[52px] w-[52px] p-0 xl:w-full" title={t("Créer")}>
          <SquarePlus size={24} className="xl:hidden" />
          <span className="hidden text-[16px] xl:inline">{t("Créer")}</span>
        </button>
      </div>

      <div className="relative">
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
            <div className="absolute bottom-16 left-0 z-50 w-64 overflow-hidden rounded-2xl border border-line bg-surface py-2 shadow-pop">
              {[
                { to: "/edit-profile", icon: UserRound, label: t("Modifier le profil") },
                { to: "/gem", icon: ChartSpline, label: t("Mon GEM émotionnel") },
                { to: "/settings", icon: Settings, label: t("Paramètres") },
                { to: "/aide", icon: LifeBuoy, label: t("Besoin d'aide ?") },
                ...(user?.role === "admin" || user?.role === "moderator" ? [{ to: "/admin", icon: ShieldCheck, label: t("Console d'administration") }] : []),
              ].map(({ to, icon: Icon, label }) => (
                <button key={to} className="flex w-full items-center gap-3 px-4 py-3 text-left font-medium hover:bg-surface-2" onClick={() => { setMenuOpen(false); navigate(to); }}>
                  <Icon size={19} /> {label}
                </button>
              ))}
              <div className="my-1 border-t border-line" />
              <button className="flex w-full items-center gap-3 px-4 py-3 text-left font-medium text-danger hover:bg-surface-2" onClick={logout}>
                <LogOut size={19} /> {t("Se déconnecter")}
              </button>
            </div>
          </>
        )}
        <button
          onClick={() => setMenuOpen((o) => !o)}
          className="flex w-full items-center justify-center gap-3 rounded-full p-2.5 transition hover:bg-surface-2 xl:justify-start"
          aria-label={t("Menu du compte")}
        >
          <Avatar user={user} size="md" />
          <span className="hidden min-w-0 flex-1 text-left xl:block">
            <span className="block truncate text-[15px] font-bold">{user?.username}</span>
            <span className="block truncate text-sm text-muted">{t("Mon compte")}</span>
          </span>
          <Ellipsis size={18} className="hidden xl:block" />
        </button>
      </div>
    </aside>
  );
}
