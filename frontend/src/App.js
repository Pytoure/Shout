import React, { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Slide, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import { AuthProvider, useAuth } from "./context/AuthContext";
import { SocketProvider } from "./context/SocketContext";
import { NotificationProvider } from "./context/NotificationContext";
import { MessagesProvider } from "./context/MessagesContext";
import ErrorBoundary from "./components/ErrorBoundary";
import ProtectedRoute, { PublicOnlyRoute } from "./components/ProtectedRoute";
import Splash from "./components/Splash";
import SwNavigator from "./components/SwNavigator";
import NetworkBanner from "./components/NetworkBanner";
import NotificationBanner from "./components/notifications/NotificationBanner";

// Découpage par page : chaque écran est chargé à la demande.
const Welcome = lazy(() => import("./pages/Welcome"));
const LoginForm = lazy(() => import("./components/LoginForm"));
const RegisterForm = lazy(() => import("./components/RegisterForm"));
const Landing = lazy(() => import("./pages/Landing"));
const Videos = lazy(() => import("./pages/Videos"));
const CreateShout = lazy(() => import("./pages/CreateShout"));
const Upload = lazy(() => import("./pages/Upload"));
const Profile = lazy(() => import("./pages/Profile"));
const EditProfile = lazy(() => import("./pages/EditProfile"));
const MeConfier = lazy(() => import("./pages/MeConfier"));
const ChatConfie = lazy(() => import("./pages/ChatConfie"));
const GEM = lazy(() => import("./pages/GEM"));
const NotificationsPage = lazy(() => import("./pages/NotificationsPage"));
const ShoutDetail = lazy(() => import("./pages/ShoutDetail"));
const PostDetail = lazy(() => import("./pages/PostDetail"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Help = lazy(() => import("./pages/Help"));
const Settings = lazy(() => import("./pages/Settings"));
const Checkin = lazy(() => import("./pages/Checkin"));
const Messages = lazy(() => import("./pages/Messages"));
const NewMessage = lazy(() => import("./pages/NewMessage"));
const Conversation = lazy(() => import("./pages/Conversation"));
const Circles = lazy(() => import("./pages/Circles"));
const CircleRoom = lazy(() => import("./pages/CircleRoom"));
const AdminApp = lazy(() => import("./pages/admin/AdminApp"));

const protectedRoutes = [
  ["/landing", Landing],
  ["/videos", Videos],
  ["/createshout", CreateShout],
  ["/upload", Upload],
  ["/profile", Profile],
  ["/u/:id", Profile],
  ["/edit-profile", EditProfile],
  ["/tchatche", MeConfier],
  ["/meconfier", MeConfier], // ancienne adresse (liens et notifications déjà envoyés)
  ["/chatconfie", ChatConfie],
  ["/meteo", GEM],
  ["/gem", GEM], // ancienne adresse
  ["/notifications", NotificationsPage],
  ["/settings", Settings],
  ["/checkin", Checkin],
  ["/messages", Messages],
  ["/messages/new", NewMessage],
  ["/messages/:id", Conversation],
  ["/cercles", Circles],
  ["/cercles/:id", CircleRoom],
  ["/admin/*", AdminApp],
];

// Une fois connecté, on précharge pendant les temps morts les écrans les plus visités :
// changer d'onglet devient instantané, même sur un réseau lent.
function RoutePrefetch() {
  const { user } = useAuth();
  useEffect(() => {
    if (!user) return;
    const run = () =>
      [
        () => import("./pages/Landing"),
        () => import("./pages/NotificationsPage"),
        () => import("./pages/Messages"),
        () => import("./pages/Conversation"),
        () => import("./pages/Profile"),
        () => import("./pages/ShoutDetail"),
        () => import("./pages/Videos"),
        () => import("./pages/CreateShout"),
      ].reduce((p, load) => p.then(() => load().catch(() => {})), Promise.resolve());
    const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 1500));
    const cancel = window.cancelIdleCallback || clearTimeout;
    const id = idle(run, { timeout: 4000 });
    return () => cancel(id);
  }, [user]);
  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <SocketProvider>
          <NotificationProvider>
            <MessagesProvider>
            <BrowserRouter>
              <SwNavigator />
              <RoutePrefetch />
              <NetworkBanner />
              <NotificationBanner />
              <Suspense fallback={<Splash />}>
                <Routes>
                  <Route path="/" element={<PublicOnlyRoute><Welcome /></PublicOnlyRoute>} />
                  <Route path="/welcome" element={<Navigate to="/" replace />} />
                  <Route path="/login" element={<PublicOnlyRoute><LoginForm /></PublicOnlyRoute>} />
                  <Route path="/register" element={<PublicOnlyRoute><RegisterForm /></PublicOnlyRoute>} />

                  {/* Pages partageables, visibles sans compte */}
                  <Route path="/shout/:id" element={<ShoutDetail />} />
                  <Route path="/post/:id" element={<PostDetail />} />
                  <Route path="/aide" element={<Help />} />

                  {protectedRoutes.map(([path, Page]) => (
                    <Route key={path} path={path} element={<ProtectedRoute><Page /></ProtectedRoute>} />
                  ))}

                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
            </MessagesProvider>
            <ToastContainer
              position="top-center"
              autoClose={2800}
              hideProgressBar
              closeOnClick
              newestOnTop
              transition={Slide}
              limit={3}
            />
          </NotificationProvider>
        </SocketProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
