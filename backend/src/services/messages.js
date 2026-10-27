// Traduction des messages renvoyés par l'API (le français sert de clé).
const EN = {
  "Ton commentaire est vide": "Your comment is empty",
  "Commentaire introuvable": "Comment not found",
  "Commentaire supprimé": "Comment deleted",
  "Doucement 🙂 attends un peu avant de commenter à nouveau": "Easy 🙂 wait a moment before commenting again",
  "La connexion avec Google n'est pas encore disponible": "Sign in with Google isn't available yet",
  "Connexion Google invalide, réessaie": "Google sign-in failed, please try again",
  "Ton compte Google n'a pas d'adresse e-mail vérifiée": "Your Google account has no verified email address",
  "Ton nom doit faire entre 2 et 30 caractères": "Your name must be 2 to 30 characters",
  "Aucun enregistrement reçu": "No recording received",
  "Trop de messages vocaux, réessaie dans quelques minutes": "Too many voice messages, try again in a few minutes",
  "Message vocal invalide": "Invalid voice message",
  "Cercle introuvable": "Circle not found",
  "Le nom du cercle doit faire entre 3 et 60 caractères": "The circle name must be 3 to 60 characters",
  "200 caractères maximum pour la description": "200 characters maximum for the description",
  "Tu as déjà 3 cercles actifs. Ferme-en un pour en créer un nouveau.": "You already have 3 active circles. Close one to create a new one.",
  "Ce cercle est fermé": "This circle is closed",
  "Tu ne peux plus rejoindre ce cercle": "You can no longer join this circle",
  "Ce cercle est complet": "This circle is full",
  "Tu as quitté le cercle": "You left the circle",
  "Rejoins le cercle pour lire la discussion": "Join the circle to read the conversation",
  "Rejoins le cercle pour participer": "Join the circle to take part",
  "L'hôte t'a rendu muet pour le moment": "The host has muted you for now",
  "1000 caractères maximum": "1,000 characters maximum",
  "Message introuvable": "Message not found",
  "Message supprimé": "Message deleted",
  "Membre introuvable": "Member not found",
  "Membre retiré du cercle": "Member removed from the circle",
  "Membre rendu muet pour 1 heure": "Member muted for 1 hour",
  "Le membre peut de nouveau écrire": "The member can write again",
  "Cercle mis à jour": "Circle updated",
  "Cercle fermé": "Circle closed",
  "Trop de cercles créés, réessaie plus tard": "Too many circles created, try again later",
  "Doucement 🙂 laisse un peu de place aux autres": "Easy 🙂 leave some room for others",
  "Ce compte a été désactivé": "This account has been disabled",
  "Ton compte est temporairement suspendu": "Your account is temporarily suspended",
  "Indique une raison": "Please give a reason",
  "Seul un admin peut désactiver définitivement un compte": "Only an admin can permanently disable an account",
  "Compte désactivé": "Account disabled",
  "Compte suspendu": "Account suspended",
  "Compte réactivé": "Account restored",
  "Rôle invalide": "Invalid role",
  "Tu ne peux pas modifier ton propre rôle": "You can't change your own role",
  "Rôle mis à jour": "Role updated",
  "Contenus masqués": "Content hidden",
  "Action invalide": "Invalid action",
  "Contenu mis à jour": "Content updated",
  "Le message doit faire entre 1 et 280 caractères": "The message must be 1 to 280 characters",
  "Annonce envoyée": "Announcement sent",
  "2000 caractères maximum": "2,000 characters maximum",
  "500 caractères maximum": "500 characters maximum",
  "Action impossible": "This action isn't possible",
  "Action non autorisée": "You're not allowed to do this",
  "Attends que cette personne accepte ta demande pour envoyer d'autres messages": "Wait for this person to accept your request before sending more messages",
  "Aucun fichier envoyé": "No file was sent",
  "Aucune demande à accepter": "There's no request to accept",
  "Authentification requise": "Please sign in",
  "Cette personne n'accepte que les messages des personnes qu'elle suit": "This person only accepts messages from people they follow",
  "Cette personne ne reçoit pas de messages privés": "This person doesn't accept direct messages",
  "Cette valeur est déjà utilisée": "This value is already in use",
  "Choisis une raison": "Please choose a reason",
  "Contenu introuvable": "Content not found",
  "Conversation introuvable": "Conversation not found",
  "Conversation masquée": "Conversation hidden",
  "Conversation terminée": "This conversation has ended",
  "Demande refusée": "Request declined",
  "Destinataire invalide": "Invalid recipient",
  "Doucement 🙂 attends un peu avant de répondre à nouveau": "Easy 🙂 wait a moment before replying again",
  "Déconnexion réussie": "Signed out",
  "Envoi de médias indisponible": "Media upload is unavailable",
  "Fichier invalide": "Invalid file",
  "Fichier trop volumineux": "File too large",
  "Identifiant et mot de passe requis": "Email/phone and password are required",
  "Identifiant ou mot de passe incorrect": "Incorrect email/phone or password",
  "Impossible d'envoyer le message": "Couldn't send the message",
  "Impossible d'envoyer un message à cette personne": "You can't message this person",
  "Impossible de se suivre soi-même": "You can't follow yourself",
  "L'auteur a désactivé les échos sur ce shout": "The author turned off echoes on this shout",
  "Le mot de passe doit contenir au moins 6 caractères": "Password must be at least 6 characters",
  "Le nom doit contenir au moins 2 caractères": "Name must be at least 2 characters",
  "Merci, notre équipe va examiner ce signalement": "Thank you, our team will review this report",
  "Merci, nous avons déjà reçu ton signalement": "Thanks, we've already received your report",
  "Message vide": "Empty message",
  "Médias invalides": "Invalid media",
  "Nom d'utilisateur, identifiant et mot de passe sont requis": "Username, email/phone and password are required",
  "Notification introuvable": "Notification not found",
  "Notification supprimée": "Notification deleted",
  "Post introuvable": "Post not found",
  "Pour protéger les mineurs, vous devez vous suivre mutuellement pour échanger en privé": "To protect minors, you must follow each other to message privately",
  "Profil mis à jour": "Profile updated",
  "Publication supprimée": "Post deleted",
  "Ressource introuvable": "Not found",
  "Route introuvable": "Not found",
  "Session expirée, reconnecte-toi": "Session expired, please sign in again",
  "Session invalide, reconnecte-toi": "Invalid session, please sign in again",
  "Shout introuvable": "Shout not found",
  "Shout supprimé": "Shout deleted",
  "Signalement introuvable": "Report not found",
  "Signalement invalide": "Invalid report",
  "Signalement traité": "Report handled",
  "Ton message contient des propos blessants. Shout est un espace bienveillant.": "Your message contains hurtful language. Shout is a kind space.",
  "Ton écho est vide": "Your echo is empty",
  "Toutes les notifications sont lues": "All notifications marked as read",
  "Trop de nouvelles conversations, réessaie plus tard": "Too many new conversations, try again later",
  "Trop de signalements, réessaie plus tard": "Too many reports, try again later",
  "Trop de tentatives, réessaie dans quelques minutes": "Too many attempts, try again in a few minutes",
  "Tu dois avoir au moins 13 ans pour rejoindre Shout": "You must be at least 13 to join Shout",
  "Tu envoies trop de messages, patiente un instant": "You're sending too many messages, wait a moment",
  "Tu ne peux pas te signaler toi-même": "You can't report yourself",
  "Type de réaction invalide": "Invalid reaction",
  "Type de fichier non autorisé": "File type not allowed",
  "URL d'avatar invalide": "Invalid avatar URL",
  "Un compte existe déjà avec cet identifiant": "An account already exists with this email/phone",
  "Une erreur est survenue, réessaie plus tard": "Something went wrong, please try again later",
  "Utilisateur introuvable": "User not found",
  "Écho introuvable": "Echo not found",
  "Écho supprimé": "Echo deleted",
  "Écris quelque chose ou enregistre un audio avant de publier": "Write something or record audio before posting",
  "Émotion invalide": "Invalid emotion",
  "Données invalides": "Invalid data",
  "Les notifications push ne sont pas configurées sur le serveur": "Push notifications aren't configured on the server",
  "Aucun appareil enregistré pour les notifications": "No device registered for notifications",
};

const langOf = (req) => {
  const explicit = req.headers["x-shout-lang"];
  if (explicit) return explicit === "en" ? "en" : "fr";
  return /^en\b/i.test(req.headers["accept-language"] || "") ? "en" : "fr";
};

const translate = (lang, message) => {
  if (lang !== "en" || typeof message !== "string") return message;
  if (EN[message]) return EN[message];
  if (message.startsWith("Type de fichier non autorisé")) return message.replace("Type de fichier non autorisé", EN["Type de fichier non autorisé"]);
  return message;
};

// Traduit automatiquement le champ `message` de toutes les réponses JSON.
const localizeMessages = (req, res, next) => {
  const lang = langOf(req);
  req.lang = lang;
  const json = res.json.bind(res);
  res.json = (body) => {
    if (body && typeof body.message === "string") body = { ...body, message: translate(lang, body.message) };
    return json(body);
  };
  next();
};

module.exports = { translate, localizeMessages, langOf, EN };
