// backend/src/server.js
const express = require("express");
const dotenv = require("dotenv");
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
const notificationRoutes = require("./routes/notificationRoutes");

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

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, DELETE, OPTIONS"
  );
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization"
  );
  res.setHeader("Access-Control-Allow-Credentials", "true");

  if (req.method === "OPTIONS") return res.sendStatus(200);
  next();
});

// -------------------- DOSSIER AUDIO PUBLIC --------------------
app.use("/uploads/audio", express.static(path.join(__dirname, "uploads/audio")));

// -------------------- ROUTES API --------------------
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/shouts", shoutRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/confide", confideRoutes);
app.use("/api/notifications", notificationRoutes);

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

// -------------------- GESTION DES ERREURS --------------------
app.use((req, res) => res.status(404).json({ message: "Route introuvable" }));
app.use((err, req, res, next) => {
  console.error("Erreur serveur:", err);
  res.status(500).json({ message: "Erreur serveur", error: err.message });
});

// -------------------- SOCKET.IO --------------------
const { Server } = require("socket.io");
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

io.on("connection", (socket) => {
  console.log("🟢 Utilisateur connecté :", socket.id);

  socket.on("joinRoom", (roomId) => {
    socket.join(roomId);
    console.log(`💡 Socket joined room: ${roomId}`);
  });

  socket.on("leaveRoom", (roomId) => {
    socket.leave(roomId);
    console.log(`💡 Socket left room: ${roomId}`);
  });

  socket.on("sendMessage", (msg) => {
    io.to(msg.roomId).emit("newMessage", msg);
  });

  socket.on("anonymityRequested", (data) => {
    io.to(data.receiverId).emit("anonymityRequested", data);
  });

  socket.on("anonymityRevealed", (data) => {
    io.to(data.receiverId).emit("anonymityRevealed", data);
  });

  socket.on("disconnect", () => {
    console.log("🔴 Utilisateur déconnecté :", socket.id);
  });
});

// -------------------- LANCEMENT SERVEUR --------------------
const PORT = process.env.PORT || 5000;
server.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 Server + Socket.IO running on http://0.0.0.0:${PORT}`);
});

module.exports = { app, server, io };
