// Firebase client setup for the web build (`npx expo start`, then press w).
// On web, getAuth() already persists the session in the browser (IndexedDB),
// so no AsyncStorage adapter is needed. Native uses firebase.native.js.
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

import { firebaseConfig } from './firebaseConfig';

export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
export const db = getFirestore(app);
