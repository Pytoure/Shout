import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { NotificationProvider } from "./context/NotificationContext";
import { SocketProvider } from "./context/SocketContext";
import ProtectedRoute from "./components/ProtectedRoute";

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

function App() {
  return (
    <AuthProvider>
      <SocketProvider>
      <NotificationProvider>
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
        </SocketProvider>
    </AuthProvider>
  );
}

export default App;
