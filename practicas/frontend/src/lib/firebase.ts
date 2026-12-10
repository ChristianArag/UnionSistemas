/**
 * Firebase SDK initialization.
 * Supports both NEXT_PUBLIC_FIREBASE_* and VITE_FIREBASE_* prefixes.
 */
import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || process.env.VITE_FIREBASE_APP_ID,
};

function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.apiKey !== "");
}

let _app: FirebaseApp | null = null;
let _auth: Auth | null = null;
let _db: Firestore | null = null;

function getApp(): FirebaseApp | null {
  if (!isFirebaseConfigured()) return null;
  if (!_app) {
    try {
      _app = getApps().length ? getApps()[0]! : initializeApp(firebaseConfig);
    } catch (err) {
      console.warn("Error inicializando Firebase app:", err);
      return null;
    }
  }
  return _app;
}

function getFirebaseAuth(): Auth | null {
  if (_auth) return _auth;
  const app = getApp();
  if (!app) return null;
  try {
    _auth = getAuth(app);
  } catch (err) {
    console.warn("Error inicializando Firebase auth:", err);
    return null;
  }
  return _auth;
}

export function getFirestore_(): Firestore | null {
  if (_db) return _db;
  const app = getApp();
  if (!app) return null;
  try {
    _db = getFirestore(app);
  } catch (err) {
    console.warn("Error inicializando Firestore:", err);
    return null;
  }
  return _db;
}

export const auth = {
  get instance() { return getFirebaseAuth(); },
};

export const db = {
  get instance() { return getFirestore_(); },
};
