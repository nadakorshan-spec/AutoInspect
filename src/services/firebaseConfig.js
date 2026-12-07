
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

let app;
let db;
let auth;
try {
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
  db = getFirestore(app);
  auth = getAuth(app);
} catch (e) {
  console.log('Firebase init warning:', e);
}

export { db, auth };
