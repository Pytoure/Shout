import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

/** Un clic sur une notification avec l'app déjà ouverte : navigation sans recharger. */
export default function SwNavigator() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMessage = (e) => {
      if (e.data?.type === "shout:navigate" && typeof e.data.link === "string" && e.data.link.startsWith("/")) {
        navigate(e.data.link);
      }
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [navigate]);
  return null;
}
