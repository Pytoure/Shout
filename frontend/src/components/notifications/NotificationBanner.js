// Bannière de notification dans l'app (comme iOS) : une seule à la fois, mise à jour en place quand
// d'autres arrivent (« +2 »), touchable pour ouvrir, glisser vers le haut pour fermer.
// Rien ne s'affiche si on regarde déjà l'écran concerné.
import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Bell } from "lucide-react";
import { useNotifications } from "../../context/NotificationContext";
import { notificationText } from "../../lib/notificationText";
import { TYPE_STYLE } from "../../lib/notificationStyle";
import { t } from "../../i18n";
import Avatar from "../ui/Avatar";

const SHOW_MS = 4500;

/** L'écran actuel montre déjà ce dont parle la notification. */
export function alreadyThere(link, pathname) {
  if (pathname.startsWith("/notifications")) return true;
  if (!link) return false;
  const path = link.split(/[?#]/)[0];
  return path.length > 1 && pathname === path;
}

export default function NotificationBanner() {
  const { banner, dismissBanner, markRead } = useNotifications();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const hidden = !banner || alreadyThere(banner.notif.link, pathname);

  useEffect(() => {
    if (!banner) return undefined;
    const timer = setTimeout(dismissBanner, SHOW_MS);
    return () => clearTimeout(timer);
  }, [banner, dismissBanner]);

  const open = () => {
    const { notif, extra } = banner;
    dismissBanner();
    if (extra > 0) return navigate("/notifications");
    markRead(notif._id);
    navigate(notif.link || "/notifications");
  };

  const notif = banner?.notif;
  const style = notif && (TYPE_STYLE[notif.type] || TYPE_STYLE.system);
  const Icon = style?.icon;

  return createPortal(
    <AnimatePresence>
      {!hidden && (
        <motion.div
          key="banner"
          className="fixed inset-x-0 top-0 z-[300] flex justify-center px-3 pt-[calc(env(safe-area-inset-top)+10px)]"
          initial={{ y: -120, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -120, opacity: 0 }}
          transition={{ type: "spring", damping: 26, stiffness: 340 }}
          drag="y"
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0.7, bottom: 0.1 }}
          onDragEnd={(_, info) => info.offset.y < -30 && dismissBanner()}
        >
          <button
            onClick={open}
            className="glass flex w-full max-w-md items-center gap-3 rounded-2xl border border-line px-3.5 py-3 text-left shadow-pop"
            role="status"
            aria-live="polite"
          >
            <span className="relative shrink-0">
              {notif.senderId ? (
                <Avatar user={notif.senderId} size="md" />
              ) : (
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2"><Bell size={19} /></span>
              )}
              <span className={`absolute -bottom-0.5 -right-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full text-white ring-2 ring-surface ${style.bg}`}>
                <Icon size={10} strokeWidth={2.6} fill={notif.type === "reaction" ? "currentColor" : "none"} />
              </span>
            </span>
            <span className="line-clamp-2 min-w-0 flex-1 text-[14px] leading-snug">{notificationText(notif)}</span>
            {banner.extra > 0 && (
              <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[12px] font-bold text-white" aria-label={t("{n} autres notifications", { n: banner.extra })}>
                +{banner.extra}
              </span>
            )}
          </button>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
