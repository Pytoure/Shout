// Conversation « Me confier » en cours, conservée le temps de la session de l'onglet.
const KEY = "confideRoom";

export const confideRoom = {
  get() {
    try {
      return JSON.parse(sessionStorage.getItem(KEY));
    } catch {
      return null;
    }
  },
  set(room) {
    sessionStorage.setItem(KEY, JSON.stringify(room));
  },
  clear() {
    sessionStorage.removeItem(KEY);
  },
};
