// Icône et couleur de chaque type de notification (liste et bannière).
import { Heart, MessageCircle, SmilePlus, Sparkles, UserPlus } from "lucide-react";

export const TYPE_STYLE = {
  reaction: { icon: Heart, bg: "bg-rose-500" },
  milestone: { icon: Sparkles, bg: "bg-amber-500" },
  follow: { icon: UserPlus, bg: "bg-accent" },
  message: { icon: MessageCircle, bg: "bg-emerald-500" },
  pair_request: { icon: MessageCircle, bg: "bg-emerald-500" },
  pair_accepted: { icon: MessageCircle, bg: "bg-emerald-500" },
  comment: { icon: MessageCircle, bg: "bg-accent" },
  reply: { icon: MessageCircle, bg: "bg-accent" },
  checkin: { icon: SmilePlus, bg: "bg-pink-500" },
  system: { icon: Sparkles, bg: "bg-amber-500" },
};
