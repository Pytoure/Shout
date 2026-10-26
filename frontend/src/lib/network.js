// Qualité du réseau : hors ligne, connexion lente ou mode « économie de données ».
import { useEffect, useState } from "react";

const connection = typeof navigator !== "undefined" ? navigator.connection || navigator.mozConnection || navigator.webkitConnection : null;

export function isSlowNetwork() {
  if (!connection) return false;
  return Boolean(connection.saveData) || ["slow-2g", "2g"].includes(connection.effectiveType);
}

export const isOnline = () => (typeof navigator === "undefined" ? true : navigator.onLine !== false);

export function useNetwork() {
  const [state, setState] = useState(() => ({ online: isOnline(), slow: isSlowNetwork() }));
  useEffect(() => {
    const update = () => setState({ online: isOnline(), slow: isSlowNetwork() });
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    connection?.addEventListener?.("change", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      connection?.removeEventListener?.("change", update);
    };
  }, []);
  return state;
}
