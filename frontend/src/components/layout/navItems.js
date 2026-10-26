import { Bell, Clapperboard, HeartHandshake, House, Send, UsersRound } from "lucide-react";
import { t } from "../../i18n";

export const NAV_ITEMS = [
  { to: "/landing", label: t("Accueil"), icon: House },
  { to: "/videos", label: t("Vidéos"), icon: Clapperboard },
  { to: "/meconfier", label: t("Me confier"), icon: HeartHandshake },
  { to: "/cercles", label: t("Cercles"), icon: UsersRound },
  { to: "/messages", label: t("Messages"), icon: Send, badge: "messages" },
  { to: "/notifications", label: t("Notifications"), icon: Bell, badge: "notifications" },
];
