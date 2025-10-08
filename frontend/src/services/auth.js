// Gestion du token et de l'utilisateur connecté dans le localStorage

// Récupérer l'utilisateur connecté
export const getUserSession = () => {
  const user = localStorage.getItem("user");
  return user ? JSON.parse(user) : null;
};

// Récupérer le token
export const getToken = () => {
  return localStorage.getItem("token");
};

// Déconnexion
export const logout = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
};