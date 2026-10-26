import { Bell, Clapperboard, HeartHandshake, House } from "lucide-react";

export const NAV_ITEMS = [
  { to: "/landing", label: "Accueil", icon: House },
  { to: "/videos", label: "Vidéos", icon: Clapperboard },
  { to: "/meconfier", label: "Me confier", icon: HeartHandshake },
  { to: "/notifications", label: "Notifications", icon: Bell, badge: "notifications" },
];
