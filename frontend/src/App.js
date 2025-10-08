// src/App.js
import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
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
import DemandesPair from "./pages/DemandesPair";

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* Pages publiques */}
          <Route path="/" element={<Welcome />} />
          <Route path="/welcome" element={<Welcome />} />
          <Route path="/login" element={<LoginForm />} />
          <Route path="/register" element={<RegisterForm />} />
          <Route path="/post/:id" element={<PostDetail />} />
          <Route path="/shout/:id" element={<ShoutDetail />} />

          {/* Page principale après connexion */}
          <Route
            path="/landing"
            element={
              <ProtectedRoute>
                <Landing />
              </ProtectedRoute>
            }
          />

          {/* Pages protégées */}
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/createshout"
            element={
              <ProtectedRoute>
                <CreateShout />
              </ProtectedRoute>
            }
          />
          <Route
            path="/videos"
            element={
              <ProtectedRoute>
                <Videos />
              </ProtectedRoute>
            }
          />
          <Route
            path="/meconfier"
            element={
              <ProtectedRoute>
                <MeConfier />
              </ProtectedRoute>
            }
          />
          <Route
            path="/chatconfie"
            element={
              <ProtectedRoute>
                <ChatConfie />
              </ProtectedRoute>
            }
          />
          <Route
            path="/upload"
            element={
              <ProtectedRoute>
                <Upload />
              </ProtectedRoute>
            }
          />
          <Route
            path="/gem"
            element={
              <ProtectedRoute>
                <GEM />
              </ProtectedRoute>
            }
          />
          <Route
            path="/edit-profile"
            element={
              <ProtectedRoute>
                <EditProfile />
              </ProtectedRoute>
            }
          />

          {/* Nouvelle page des demandes de pair */}
          <Route
            path="/demandespair"
            element={
              <ProtectedRoute>
                <DemandesPair />
              </ProtectedRoute>
            }
          />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
