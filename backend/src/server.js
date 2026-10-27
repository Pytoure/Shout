// backend/src/server.js
const env = require("./config/env"); // doit être chargé en premier
const express = require("express");
const helmet = require("helmet");
const morgan = require("morgan");
const cors = require("cors");
const compression = require("compression");
const http = require("http");
const mongoose = require("mongoose");
const multer = require("multer");
const connectDB = require("./config/db");
const { initializeSocket } = require("./socket");

const app = express();
const server = http.createServer(app);

connectDB();
require("./services/adminBootstrap").promoteBootstrapAdmins();
require("./services/follows").repairFollowGraph().catch((err) => console.error("❌ Réparation des abonnements :", err.message));
// Regroupement des anciennes publications multi-médias, puis recalcul des compteurs de commentaires.
require("./services/postGroups").regroupSplitPosts()
  .catch((err) => console.error("❌ Regroupement des carrousels :", err.message))
  .then(() => require("./services/postComments").repairCommentCounts())
  .catch((err) => console.error("❌ Réparation des compteurs de commentaires :", err.message));
initializeSocket(server);
require("./services/checkinScheduler").startCheckinScheduler();
require("./services/circleScheduler").startCircleScheduler();

// -------------------- MIDDLEWARES --------------------
app.set("trust proxy", 1); // Render / reverse proxy
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(
  cors({
    origin: (origin, cb) => {
      const allowed = !origin || env.allowedOrigins.includes(origin.replace(/\/$/, ""));
      // Rend visible dans les logs une FRONTEND_URL mal configurée.
      if (!allowed) console.warn(`⚠️  CORS : origine refusée « ${origin} ». Ajoute-la à FRONTEND_URL.`);
      cb(null, allowed);
    },
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization", "X-Shout-Lang"],
  })
);
// Réponses compressées : gros gain sur les réseaux mobiles lents.
app.use(compression({ threshold: 1024 }));
app.use(require("./services/messages").localizeMessages);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(morgan(env.isProd ? "tiny" : "dev"));

// -------------------- ROUTES API --------------------
app.get("/", (req, res) => res.send("🚀 API Shout opérationnelle"));
app.get("/api/health", (req, res) =>
  res.json({ status: "ok", db: mongoose.connection.readyState === 1 ? "up" : "down" })
);

// Liens de partage enrichis (aperçus WhatsApp, Instagram…) : hors de /api, pages publiques
const share = require("./controllers/shareController");
app.get("/s/:kind/:id", share.sharePage);
app.get("/og/:kind/:id", share.ogImage);

app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/users", require("./routes/userRoutes"));
app.use("/api/shouts", require("./routes/shoutRoutes"));
app.use("/api/posts", require("./routes/postRoutes"));
app.use("/api/confide", require("./routes/confideRoutes"));
app.use("/api/notifications", require("./routes/notificationRoutes"));
app.use("/api/conversations", require("./routes/conversationRoutes"));
app.use("/api/mood", require("./routes/moodRoutes"));
app.use("/api/admin", require("./routes/adminRoutes"));
app.use("/api/voice", require("./routes/voiceRoutes"));
app.use("/api/circles", require("./routes/circleRoutes"));
app.post("/api/feed/not-interested", require("./middleware/authMiddleware").protect, require("./controllers/engagementController").notInterested);
app.use("/api", require("./routes/commentRoutes"));
app.use("/api", require("./routes/moderationRoutes"));

// -------------------- ERREURS --------------------
app.use((req, res) => res.status(404).json({ message: "Route introuvable" }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  let status = err.status || err.statusCode || 500;
  let message = err.message;

  if (err instanceof multer.MulterError) {
    status = 400;
    message = err.code === "LIMIT_FILE_SIZE" ? "Fichier trop volumineux" : "Fichier invalide";
  } else if (err.name === "ValidationError") {
    status = 400;
    message = Object.values(err.errors)[0]?.message || "Données invalides";
  } else if (err.name === "CastError") {
    status = 404;
    message = "Ressource introuvable";
  } else if (err.code === 11000) {
    status = 409;
    message = "Cette valeur est déjà utilisée";
  }

  if (status >= 500) {
    console.error("❌ Erreur serveur:", err);
    message = "Une erreur est survenue, réessaie plus tard";
  }
  res.status(status).json({ message });
});

// -------------------- LANCEMENT --------------------
server.listen(env.port, "0.0.0.0", () => {
  console.log(`🚀 Server + Socket.IO sur http://0.0.0.0:${env.port}`);
  console.log(`🌐 Origines autorisées : ${env.allowedOrigins.join(", ")}`);
});

module.exports = { app, server };
