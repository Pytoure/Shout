import React, { useEffect } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { NotificationProvider } from "./context/NotificationContext";
import ProtectedRoute from "./components/ProtectedRoute";
import socket from "./services/socket"; // ton socket.js déjà configuré

// Pages
import PostDetail from "./pages/PostDetail";
import ShoutDetail from "./pages/ShoutDetail";
import Welcome from "./pages/Welcome";
import Landing from "./pages/Landing";
import LoginForm from "./components/LoginForm";
import RegisterForm from "./components/RegisterForm";
import Profile from "./pages/Profile";
import CreateShout from "./pages/CreateShout";
import Videos from "./pages/Videos";
import MeConfier from "./pages/MeConfier";
import ChatConfie from "./pages/ChatConfie";
import Upload from "./pages/Upload";
import GEM from "./pages/GEM";
import EditProfile from "./pages/EditProfile";
import NotificationsPage from "./pages/NotificationsPage";

// -------------------- Hook pour gérer le socket --------------------
const SocketManager = () => {
  const { user } = useAuth();

  useEffect(() => {
    // Si un utilisateur est stocké localement, connecte le socket
    const storedUser = JSON.parse(localStorage.getItem("user"));
    if (storedUser && !socket.connected) {
      socket.connect();
      socket.emit("userConnected", storedUser);
    }
  }, []);

  useEffect(() => {
    // Connexion automatique après login
    if (user && !socket.connected) {
      socket.connect();
      socket.emit("userConnected", user);
    }
  }, [user]);

  return null;
};

function App() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <SocketManager />
        <Router>
          <Routes>
            {/* Pages publiques */}
            <Route path="/" element={<Welcome />} />
            <Route path="/welcome" element={<Welcome />} />
            <Route path="/login" element={<LoginForm />} />
            <Route path="/register" element={<RegisterForm />} />
            <Route path="/post/:id" element={<PostDetail />} />
            <Route path="/shout/:id" element={<ShoutDetail />} />

            {/* Pages protégées */}
            {[
              { path: "/landing", Component: Landing },
              { path: "/profile", Component: Profile },
              { path: "/createshout", Component: CreateShout },
              { path: "/videos", Component: Videos },
              { path: "/meconfier", Component: MeConfier },
              { path: "/chatconfie", Component: ChatConfie },
              { path: "/upload", Component: Upload },
              { path: "/gem", Component: GEM },
              { path: "/edit-profile", Component: EditProfile },
              { path: "/NotificationsPage", Component: NotificationsPage },
            ].map(({ path, Component }) => (
              <Route
                key={path}
                path={path}
                element={
                  <ProtectedRoute>
                    <Component />
                  </ProtectedRoute>
                }
              />
            ))}
          </Routes>
        </Router>
      </NotificationProvider>
    </AuthProvider>
  );
}

export default App;
