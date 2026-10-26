// Application Firebase partagée (push et connexion Google). La configuration web est publique.
export const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY || "AIzaSyAL_49ePsFhSvWbgq_kJuwMY0SHTgcFS48",
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN || "shout-40db8.firebaseapp.com",
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID || "shout-40db8",
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET || "shout-40db8.appspot.com",
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID || "510513184215",
  appId: process.env.REACT_APP_FIREBASE_APP_ID || "1:510513184215:web:eb961f90fd1e77ced55f92",
};

/** Chargé à la demande pour ne pas alourdir le premier affichage. */
export async function getFirebaseApp() {
  const { initializeApp, getApps } = await import("firebase/app");
  return getApps()[0] || initializeApp(firebaseConfig);
}
