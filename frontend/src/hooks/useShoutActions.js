import { useCallback } from "react";
import { toast } from "react-toastify";
import { shoutsApi } from "../lib/api";
import { useSocketEvent } from "../context/SocketContext";
import { t } from "../i18n";

/** Réaction optimiste : bascule localement avant la réponse serveur. */
export function applyReaction(shout, type, userId) {
  const prev = shout.myReaction;
  const next = prev === type ? null : type;
  const counts = { ...(shout.reactionCounts || {}) };
  const reactions = { ...(shout.reactions || {}) };
  if (prev) {
    counts[prev] = Math.max(0, (counts[prev] || 1) - 1);
    reactions[prev] = (reactions[prev] || []).filter((id) => id !== userId);
  }
  if (next) {
    counts[next] = (counts[next] || 0) + 1;
    reactions[next] = [...(reactions[next] || []), userId];
  }
  return { ...shout, myReaction: next, reactionCounts: counts, reactions };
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
      patch(shout._id, (s) => applyReaction(s, type, userId));
      try {
        const updated = await shoutsApi.react(shout._id, type);
        patch(shout._id, (s) => ({ ...s, reactions: updated.reactions, reactionCounts: updated.reactionCounts, myReaction: updated.myReaction }));
      } catch (err) {
        patch(shout._id, () => shout);
        toast.error(err.message);
      }
    },
    [patch, userId]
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
  useSocketEvent("updateReaction", ({ shoutId, reactions, reactionCounts }) => {
    patch(shoutId, (s) => ({
      ...s,
      reactions,
      reactionCounts,
      myReaction: Object.keys(reactions || {}).find((k) => reactions[k].includes(userId)) || null,
    }));
  });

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

  return { react, remove, hideAuthor };
}
