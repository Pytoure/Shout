# Shout

**Le réseau social des émotions sincères.** Sur Shout, on dit ce qu'on ressent vraiment : un
« shout » texte ou vocal, une photo ou une vidéo, une confidence anonyme, ou simplement sa vibe du
jour. Les autres répondent par des échos, et chacun suit l'évolution de son humeur dans son
graphique émotionnel (GEM).

Application web mobile-first (installable en PWA), en français et en anglais.

---

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Stack technique](#stack-technique)
- [Structure du dépôt](#structure-du-dépôt)
- [Démarrage local](#démarrage-local)
- [Variables d'environnement](#variables-denvironnement)
- [Tests et scripts](#tests-et-scripts)
- [Déploiement](#déploiement)
- [Administration et modération](#administration-et-modération)
- [Sécurité](#sécurité)
- [Contribuer](#contribuer)
- [Licence](#licence)

## Fonctionnalités

**Exprimer**
- **Shouts** texte ou vocaux (60 s max), associés à une vibe, avec réponses (« échos »), éventuellement anonymes.
- **Photos et vidéos** façon Reels, avec légende, hashtags et vibe.
- **Vibes nuancées** : des émotions fortes (joie, tristesse, colère…), mais aussi des états intermédiaires
  (« Ni bien ni mal », « Partagé·e », « Dans le flou », « Apaisé·e », « Fatigué·e »), regroupés en
  *Ça va / Entre les deux / Pas facile*.

**Se sentir moins seul·e**
- **Me confier** : conversation anonyme avec une personne qui traverse la même chose ; les deux peuvent
  choisir de se révéler, et la conversation continue alors en message direct.
- **Cercles** : petits salons de discussion thématiques, archivés après 24 h de silence.
- **Check-in quotidien** privé, avec rappel optionnel à l'heure choisie (dans son fuseau horaire).
- **GEM** (graphique émotionnel) : l'évolution de son humeur dans le temps, partageable en image.

**Échanger**
- **Messagerie directe** façon WhatsApp : messages texte, vocaux, photos et vidéos, emojis, réponse à un
  message (glisser vers la droite sur mobile, appui long ou clic sur ordinateur), confirmations
  d'envoi / réception / lecture (✓, ✓✓, ✓✓ bleu), statut « en ligne » et « vu·e à … ».
- Confidentialité réciproque : on peut masquer ses confirmations de lecture et sa présence, et l'on ne
  voit alors plus celles des autres.
- Demandes de message, et protection des mineurs (messages entre abonnés mutuels uniquement).

**Fils**
- **« Pour toi »** classé par l'algorithme d'écho (`backend/src/services/echoRanking.js`) : résonance
  émotionnelle, mise en avant des shouts encore sans réponse, équilibre pour les personnes qui vont mal,
  diversité des auteurs, explication « Pourquoi je vois ça ? ».
- Fil photos/vidéos personnalisé (`backend/src/services/postRanking.js`).
- Fil chronologique des abonnements et filtres par vibe.

**Sécurité et bien-être**
- Signaler / bloquer partout, masquage automatique après plusieurs signalements, filtre des propos blessants.
- Page d'aide avec lignes d'écoute (`frontend/src/lib/helplines.js`, à vérifier régulièrement).
- Console d'administration et file de modération.
- Notifications regroupées, heures calmes, plafond de push, réglages par type.

## Stack technique

| Partie | Technologies |
|---|---|
| `backend/` | Node.js 22, Express 4, MongoDB (Mongoose 8), Socket.IO 4, Cloudinary (médias), Firebase Admin (push et connexion Google, optionnel), `node:test` |
| `frontend/` | React 19 (Create React App), React Router 7, Tailwind CSS 3, Framer Motion, TipTap, Recharts, socket.io-client, Firebase (push web) |
| `marketing/launch-video/` | Film de lancement entièrement généré par le code (voir son README) |

Le temps réel (messages, saisie en cours, confirmations, présence, notifications) passe par Socket.IO.
Les médias sont envoyés directement du navigateur vers Cloudinary grâce à des signatures émises par l'API,
qui n'accepte ensuite que des URL de son propre compte Cloudinary.

## Structure du dépôt

```
backend/
  src/
    server.js          point d'entrée (Express + Socket.IO)
    socket.js          temps réel : salles, présence, confirmations
    config/            environnement, MongoDB, Cloudinary, Firebase
    routes/            routes REST montées sous /api
    controllers/       logique des routes
    models/            schémas Mongoose
    services/          règles métier pures et testées (classement, messagerie, vibes…)
    middleware/        authentification, limites de débit, upload
  scripts/make-admin.js
  test/                tests node:test
frontend/
  public/              PWA : manifest, service workers
  src/
    pages/             écrans (fil, messages, conversation, GEM, check-in…)
    components/        composants par domaine (messages, mood, shout, voice…)
    context/ hooks/    état global (auth, socket, messages) et hooks
    lib/               utilitaires (format, constantes, API)
    i18n/              traductions (clés en français, en.js pour l'anglais)
marketing/launch-video/
```

## Démarrage local

**Prérequis** : Node.js 22, une base MongoDB (locale ou Atlas) et un compte Cloudinary pour les médias.
Firebase est facultatif : sans lui, les notifications push et la connexion Google sont désactivées.

```bash
# 1. Backend
cd backend
cp .env.example .env      # renseigner au minimum MONGO_URI et JWT_SECRET
npm install
npm run dev               # API sur http://localhost:5000

# 2. Frontend (autre terminal)
cd frontend
cp .env.example .env      # REACT_APP_API_URL=http://localhost:5000
npm install
npm start                 # http://localhost:3000
```

`REACT_APP_API_URL` accepte l'hôte seul (`https://mon-api.com`) ou avec `/api`.

Pour générer un `JWT_SECRET` :

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## Variables d'environnement

Les modèles sont `backend/.env.example` et `frontend/.env.example`. Les fichiers `.env` et les clés de
compte de service ne doivent **jamais** être commités (voir [Sécurité](#sécurité)).

**Backend**

| Variable | Obligatoire | Rôle |
|---|---|---|
| `MONGO_URI` | oui | Chaîne de connexion MongoDB |
| `JWT_SECRET` | oui | Signature des jetons de session (longue et aléatoire) |
| `PORT` | non | Port de l'API (5000 par défaut) |
| `NODE_ENV` | non | `production` en production |
| `FRONTEND_URL` | en prod | Origines autorisées (CORS et Socket.IO), séparées par des virgules |
| `CLOUD_NAME`, `CLOUD_API_KEY`, `CLOUD_API_SECRET` | pour les médias | Compte Cloudinary |
| `FIREBASE_SERVICE_ACCOUNT` | non | JSON du compte de service Firebase, sur une ligne ou en base64 |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | non | Alternative : chemin vers ce fichier JSON, **hors du dépôt** |
| `ADMIN_EMAILS` | non | Identifiants promus admin à leur prochaine connexion, séparés par des virgules |

**Frontend**

| Variable | Rôle |
|---|---|
| `REACT_APP_API_URL` | URL de l'API |
| `REACT_APP_FIREBASE_*` | Configuration web Firebase pour le push (toutes nécessaires pour l'activer) |

La configuration web Firebase (`apiKey`, `projectId`…) est publique par nature : elle est livrée au
navigateur. Restreignez la clé aux domaines de l'application dans la console Google Cloud.

## Tests et scripts

| Où | Commande | Effet |
|---|---|---|
| backend | `npm test` | Tests des services (classement, messagerie, confirmations, présence, vibes, fuseaux…) et garde-fou anti-secrets |
| backend | `npm run dev` / `npm start` | Lance l'API et Socket.IO (avec ou sans rechargement auto) |
| backend | `npm run make-admin -- <email ou téléphone> [admin\|moderator\|user]` | Change le rôle d'un compte |
| frontend | `npm test` | Tests unitaires (formatage, statuts de message, emojis, traductions…) |
| frontend | `npm run build` | Build de production dans `frontend/build` |

`backend/test/anonymous.test.js` a besoin d'une vraie base : il ne passe que si `MONGO_URI` et
`JWT_SECRET` sont définis.

## Déploiement

Le projet tourne sur [Render](https://render.com) :

- **API** (web service, dossier `backend`) : `npm install` puis `npm start`. Définir `MONGO_URI`,
  `JWT_SECRET`, `FRONTEND_URL`, `CLOUD_*`, et pour le push `FIREBASE_SERVICE_ACCOUNT`.
- **Frontend** (site statique, dossier `frontend`) : `npm install && npm run build`, publier `build`,
  et ajouter une règle de réécriture `/*` → `/index.html` pour le routage côté client.

## Administration et modération

- `npm run make-admin -- <identifiant>` dans `backend/`, ou `ADMIN_EMAILS` pour promouvoir un compte à
  sa prochaine connexion.
- Le lien « Modération » apparaît alors dans le menu (`/admin/moderation`).

## Sécurité

- Ne commitez jamais de `.env`, de clé privée ni de fichier `serviceAccount*.json` : ils sont ignorés
  par git, et `backend/test/noSecrets.test.js` fait échouer les tests si l'un d'eux est suivi.
- Les secrets de production se définissent uniquement dans les variables d'environnement de l'hébergeur.
- Pour signaler une faille, ouvrez une
  [alerte de sécurité privée](https://github.com/Pytoure/Shout/security/advisories/new) plutôt qu'une
  issue publique.

## Contribuer

1. Créez une branche à partir de `main`.
2. Lancez `npm test` dans `backend/` et `frontend/`, puis `CI=true npm run build` dans `frontend/`
   (les avertissements y sont traités comme des erreurs).
3. Ouvrez une pull request en décrivant le changement et comment le vérifier.

Les textes de l'interface s'écrivent en français dans le code et se traduisent dans
`frontend/src/i18n/en.js`.

## Licence

[MIT](LICENSE) © 2025 Moïse Touré
