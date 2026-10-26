// Console d'administration Shout : navigation latérale (desktop) ou onglets défilants (mobile).
import React, { Suspense, lazy } from "react";
import { Link, NavLink, Navigate, Route, Routes } from "react-router-dom";
import { Activity, ArrowLeft, FileText, Flag, LayoutDashboard, Megaphone, Radio, Server, Users } from "lucide-react";
import Avatar from "../../components/ui/Avatar";
import EmptyState from "../../components/ui/EmptyState";
import { LogoMark } from "../../components/ui/Logo";
import Spinner from "../../components/ui/Spinner";
import { useAuth } from "../../context/AuthContext";
import { t } from "../../i18n";
import { RoleBadge } from "./ui";

const Overview = lazy(() => import("./Overview"));
const Moderation = lazy(() => import("./Moderation"));
const UsersPage = lazy(() => import("./Users"));
const UserDetail = lazy(() => import("./UserDetail"));
const Content = lazy(() => import("./Content"));
const Live = lazy(() => import("./Live"));
const Audit = lazy(() => import("./Audit"));
const System = lazy(() => import("./System"));
const Announcements = lazy(() => import("./Announcements"));

const SECTIONS = [
  { to: "/admin", end: true, icon: LayoutDashboard, label: "Vue d'ensemble" },
  { to: "/admin/moderation", icon: Flag, label: "Modération" },
  { to: "/admin/users", icon: Users, label: "Utilisateurs" },
  { to: "/admin/content", icon: FileText, label: "Contenus" },
  { to: "/admin/live", icon: Radio, label: "Temps réel" },
  { to: "/admin/audit", icon: Activity, label: "Journal d'audit" },
  { to: "/admin/announcements", icon: Megaphone, label: "Annonces", adminOnly: true },
  { to: "/admin/system", icon: Server, label: "Système", adminOnly: true },
];

export const isStaff = (user) => user?.role === "admin" || user?.role === "moderator";

export default function AdminApp() {
  const { user } = useAuth();
  if (!isStaff(user)) {
    return (
      <div className="flex min-h-screen-d items-center justify-center">
        <EmptyState emoji="🔒" title={t("Accès réservé")} description={t("Cette console est réservée à l'équipe de modération.")} />
      </div>
    );
  }
  const isAdmin = user.role === "admin";
  const sections = SECTIONS.filter((s) => !s.adminOnly || isAdmin);

  return (
    <div className="min-h-screen-d bg-surface-2/40 lg:flex">
      {/* Navigation desktop */}
      <aside className="sticky top-0 hidden h-screen-d w-64 shrink-0 flex-col border-r border-line bg-bg px-3 py-5 lg:flex">
        <Link to="/admin" className="mb-6 flex items-center gap-2.5 px-3">
          <LogoMark size={30} />
          <span className="font-display text-[17px] font-extrabold">{t("Console Shout")}</span>
        </Link>
        <nav className="flex-1 space-y-0.5" aria-label={t("Console d'administration")}>
          {sections.map(({ to, end, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] transition ${isActive ? "bg-surface-2 font-bold text-ink" : "font-medium text-muted hover:bg-surface-2 hover:text-ink"}`
              }
            >
              <Icon size={18} /> {t(label)}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-line pt-4">
          <div className="flex items-center gap-3 px-3">
            <Avatar user={user} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold">{user.username}</p>
              <RoleBadge role={user.role} />
            </div>
          </div>
          <Link to="/" className="mt-3 flex items-center gap-2 rounded-xl px-3 py-2 text-[14px] font-medium text-muted hover:bg-surface-2 hover:text-ink">
            <ArrowLeft size={16} /> {t("Retour à Shout")}
          </Link>
        </div>
      </aside>

      {/* Navigation mobile */}
      <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Link to="/" className="btn btn-sm btn-ghost !px-2" aria-label={t("Retour à Shout")}>
            <ArrowLeft size={18} />
          </Link>
          <span className="font-display font-extrabold">{t("Console Shout")}</span>
          <Avatar user={user} size="xs" />
        </div>
        <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-2" aria-label={t("Console d'administration")}>
          {sections.map(({ to, end, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold ${isActive ? "bg-ink text-bg" : "bg-surface-2 text-muted"}`}
            >
              <Icon size={14} /> {t(label)}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-[1200px]">
          <Suspense fallback={<div className="flex justify-center py-24"><Spinner /></div>}>
            <Routes>
              <Route index element={<Overview />} />
              <Route path="moderation" element={<Moderation />} />
              <Route path="users" element={<UsersPage />} />
              <Route path="users/:id" element={<UserDetail />} />
              <Route path="content" element={<Content />} />
              <Route path="live" element={<Live />} />
              <Route path="audit" element={<Audit />} />
              {isAdmin && <Route path="announcements" element={<Announcements />} />}
              {isAdmin && <Route path="system" element={<System />} />}
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Routes>
          </Suspense>
        </div>
      </main>
    </div>
  );
}
