// src/App.js
import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { SocketProvider } from "./context/SocketContext";
import { NotificationProvider } from "./context/NotificationContext";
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

// ---------------------- ErrorBoundary ----------------------
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center min-h-screen">
          <h1 className="text-red-600 text-center text-lg">
            😅 Oups, une erreur est survenue. Recharge la page si nécessaire.
          </h1>
        </div>
      );
    }
    return this.props.children;
  }
}

// ---------------------- App ----------------------
function App() {
  console.log("App render", new Date().toISOString());

  return (
    <AuthProvider>
      <SocketProvider>
        <NotificationProvider>
          <ErrorBoundary>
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
                  { path: "/notifications", Component: NotificationsPage },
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
          </ErrorBoundary>
        </NotificationProvider>
      </SocketProvider>
    </AuthProvider>
  );
}

export default App;
