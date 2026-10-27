import { useCallback } from "react";
import { toast } from "react-toastify";
import { shoutsApi } from "../lib/api";
import { sendOrQueue } from "../lib/outbox";
import { notifyQueued } from "../lib/offlineToast";
import { vibrate } from "../lib/sound";
import { useSocketEvent } from "../context/SocketContext";
import { t } from "../i18n";

/** Réaction optimiste : bascule localement avant la réponse serveur. */
export function applyReaction(shout, type) {
  const prev = shout.myReaction;
  const next = prev === type ? null : type;
  const counts = { ...(shout.reactionCounts || {}) };
  if (prev) counts[prev] = Math.max(0, (counts[prev] || 1) - 1);
  if (next) counts[next] = (counts[next] || 0) + 1;
  return { ...shout, myReaction: next, reactionCounts: counts };
}

/**
 * Actions communes sur une liste de shouts (réagir, supprimer) + synchro temps réel.
 * @param {Function} setItems - setter de la liste (ou d'un tableau d'un seul shout)
 */
export default function useShoutActions(setItems, userId) {
  const patch = useCallback(
    (id, fn) => setItems((list) => list.map((s) => (s._id === id ? fn(s) : s))),
    [setItems]
  );

  const react = useCallback(
    async (shout, type) => {
      if (shout.myReaction !== type) vibrate(10); // retour haptique sur la réaction
      patch(shout._id, (s) => applyReaction(s, type));
      try {
        const { queued, data: updated } = await sendOrQueue({ method: "post", url: `/shouts/react/${shout._id}`, data: { reactionType: type } });
        if (queued) return notifyQueued();
        patch(shout._id, (s) => ({ ...s, reactionCounts: updated.reactionCounts, myReaction: updated.myReaction }));
      } catch (err) {
        patch(shout._id, () => shout);
        toast.error(err.message);
      }
    },
    [patch]
  );

  const remove = useCallback(
    async (shout) => {
      setItems((list) => list.filter((s) => s._id !== shout._id));
      try {
        await shoutsApi.remove(shout._id);
        toast(t("Shout supprimé"));
      } catch (err) {
        toast.error(err.message);
      }
    },
    [setItems]
  );

  // Compteurs mis à jour par les autres utilisateurs.
  // Compteurs mis à jour par les autres utilisateurs (ma propre réaction ne change pas).
  useSocketEvent("updateReaction", ({ shoutId, reactionCounts }) => patch(shoutId, (s) => ({ ...s, reactionCounts })));

  useSocketEvent("shoutDeleted", ({ shoutId }) => setItems((list) => list.filter((s) => s._id !== shoutId)));

  // Nombre d'échos mis à jour en direct.
  useSocketEvent("shoutStats", ({ shoutId, delta }) =>
    patch(shoutId, (s) => ({ ...s, commentsCount: Math.max(0, (s.commentsCount || 0) + (delta || 0)) }))
  );

  // Après un blocage : on retire tous les shouts de la personne.
  const hideAuthor = useCallback(
    (authorId) => setItems((list) => list.filter((s) => (s.user?._id || s.user?.id) !== authorId)),
    [setItems]
  );

  // « Pas intéressé » : le shout disparaît tout de suite.
  const dismiss = useCallback((shout) => setItems((list) => list.filter((s) => s._id !== shout._id)), [setItems]);

  return { react, remove, hideAuthor, dismiss };
}
