// Firebase configuration for AutoInspect.
// FOLLOW THE INSTRUCTOR'S LESSON 13 PATTERN:
// - initializeApp once
// - export Firestore db and Auth
//
// IMPORTANT: Replace the placeholder values below with your own Firebase web app config.
// How to get these values:
// 1. Go to https://console.firebase.google.com and create/open your project.
// 2. Add a Web app (</>) if you don't have one.
// 3. Copy the firebaseConfig object from Project Settings > General > Your apps.
// 4. Enable Firestore Database (Build > Firestore Database > Create database).
// 5. Enable Anonymous Authentication (Build > Authentication > Sign-in method > Anonymous).
// 6. Set Firestore rules for development/testing (see README.md for recommended rules).
//
// DO NOT commit real private keys to a public repo. For a class project, this client
// config is acceptable when protected by proper Firestore rules.

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: 'AIzaSyAoUZPhZEoXRF73Ly75ih4KLOKZaMKqtoU',
  authDomain: 'autoinspect-1d8e4.firebaseapp.com',
  projectId: 'autoinspect-1d8e4',
  storageBucket: 'autoinspect-1d8e4.firebasestorage.app',
  messagingSenderId: '1020223381618',
  appId: '1:1020223381618:web:d7dc836faabcd7eceee2eb',
};

// A small helper so the app can show a friendly message when config is missing.
export const isFirebaseConfigured =
  firebaseConfig.apiKey !== 'YOUR_API_KEY' &&
  firebaseConfig.projectId !== 'YOUR_PROJECT_ID';

// Initialize Firebase only once (same pattern as the instructor's lesson).
// Wrapped in try/catch so the app can still run (SQLite + camera) when config is missing.
let app;
let db;
let auth;
try {
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
  db = getFirestore(app);
  auth = getAuth(app);
} catch (e) {
  // If config is invalid, exports remain undefined and screens show a friendly message.
  console.log('Firebase init warning:', e);
}

export { db, auth };
