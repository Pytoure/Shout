# Shout

Le réseau social des émotions sincères : shouts texte ou vocaux, photos/vidéos façon Reels,
conversations anonymes « Me confier » et graphique émotionnel (GEM).

| Dossier | Stack |
|---|---|
| `backend/` | Node 18+, Express, MongoDB (Mongoose), Socket.IO, Cloudinary, Firebase Admin (optionnel) |
| `frontend/` | React 19 (Create React App), Tailwind CSS, React Router 7, Framer Motion, TipTap |

## Démarrage local

```bash
# Backend
cd backend
cp .env.example .env      # puis renseigner MONGO_URI, JWT_SECRET, Cloudinary…
npm install
npm run dev               # http://localhost:5000

# Frontend
cd frontend
cp .env.example .env      # REACT_APP_API_URL=http://localhost:5000
npm install
npm start                 # http://localhost:3000
```

`REACT_APP_API_URL` accepte l'hôte seul (`https://mon-api.com`) ou avec `/api`.

## Variables d'environnement

Voir `backend/.env.example` et `frontend/.env.example`. Les fichiers `.env` et la clé
de compte de service Firebase ne doivent **jamais** être commités.

En production (Render), définir sur le service backend : `MONGO_URI`, `JWT_SECRET`,
`FRONTEND_URL` (une ou plusieurs origines séparées par des virgules), `CLOUD_*` et,
pour le push, `FIREBASE_SERVICE_ACCOUNT` (JSON sur une ligne ou base64).
Sur le site statique, ajouter une règle de réécriture `/*` → `/index.html`.

## Scripts

| Commande | Effet |
|---|---|
| `frontend: npm test` | tests unitaires (formatage, assainissement HTML, réactions) |
| `frontend: npm run build` | build de production |
| `backend: npm start` | lance l'API + Socket.IO |
