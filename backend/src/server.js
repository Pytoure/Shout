// server.js
const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const http = require("http");
const path = require("path");
const connectDB = require("./config/db");

// Routes
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const shoutRoutes = require("./routes/shoutRoutes");
const postRoutes = require("./routes/postRoutes");
const confideRoutes = require("./routes/confideRoutes");

// Socket helper
const { initializeSocket } = require("./socket");

dotenv.config();

// -------------------- CONNEXION DB --------------------
connectDB();

const app = express();
const server = http.createServer(app);

// -------------------- MIDDLEWARES --------------------
app.use(helmet());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan("dev"));

// -------------------- CORS --------------------
const allowedOrigins = [
  process.env.FRONTEND_URL || "https://shout-frontend-3xlt.onrender.com",
  "http://localhost:3000",
];

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin) return callback(null, true); // postman ou navigateur direct
      if (allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error("Le CORS n'accepte pas cet origin."), false);
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: false,
  })
);

// -------------------- DOSSIER AUDIO PUBLIC --------------------
app.use("/uploads/audio", express.static(path.join(__dirname, "uploads/audio")));

// -------------------- ROUTES API --------------------
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/shouts", shoutRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/confide", confideRoutes);

// -------------------- FRONTEND BUILD (Render) --------------------
if (process.env.NODE_ENV === "production") {
  const buildPath = path.join(__dirname, "../frontend/build");
  app.use(express.static(buildPath));

  app.get("*", (req, res) => {
    res.sendFile(path.join(buildPath, "index.html"));
  });
}

// -------------------- TEST ROUTE --------------------
app.get("/", (req, res) => res.send("🚀 API Shout fonctionne avec Socket.IO !"));

// -------------------- ERREURS --------------------
app.use((req, res) => res.status(404).json({ message: "Route introuvable" }));
app.use((err, req, res, next) => {
  console.error("Erreur serveur:", err);
  res.status(500).json({ message: "Erreur serveur", error: err.message });
});

// -------------------- SOCKET.IO --------------------
const io = initializeSocket(server);

// -------------------- LANCEMENT SERVEUR --------------------
const PORT = process.env.PORT || 5000;
server.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 Server + Socket.IO running on http://0.0.0.0:${PORT}`);
});
