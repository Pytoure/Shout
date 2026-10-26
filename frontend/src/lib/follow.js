// Suivre / ne plus suivre, depuis n'importe quel écran (profil, vidéos, publication).
// Le résultat est diffusé à toute l'app pour que chaque compteur reste juste, y compris le mien.
import { readCache, writeCache } from "./cache";
import { notifyQueued } from "./offlineToast";
import { sendOrQueue } from "./outbox";

export const FOLLOW_EVENT = "shout:follow";

function patchCache(key, patch) {
  const cached = readCache(key)?.data;
  if (cached) writeCache(key, { ...cached, ...patch });
}

/** @returns {Promise<{ queued:boolean, following?:boolean, followersCount?:number, followingCount?:number }>} */
export async function toggleFollow(userId) {
  const { queued, data } = await sendOrQueue({ method: "post", url: `/users/follow/${userId}` });
  if (queued) {
    notifyQueued();
    return { queued: true };
  }
  const result = { userId, following: data.following, followersCount: data.followersCount, followingCount: data.followingCount };
  patchCache(`profile:${userId}`, { isFollowing: result.following, followersCount: result.followersCount });
  if (typeof result.followingCount === "number") patchCache("profile:me", { followingCount: result.followingCount });
  window.dispatchEvent(new CustomEvent(FOLLOW_EVENT, { detail: result }));
  return { queued: false, ...result };
}
