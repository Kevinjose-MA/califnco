// Firebase client setup for Android/iOS (Expo Go and builds).
// Metro picks this file on native and firebase.js on web.
//
// - Config comes from EXPO_PUBLIC_* env vars (mobile/.env). These are public by
//   design (they ship inside every app); Firestore security rules protect the data.
// - Auth uses AsyncStorage persistence so the user stays logged in after the app
//   is closed. getReactNativePersistence only exists in firebase/auth's React
//   Native build, which is why the web version lives in a separate file.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, getReactNativePersistence, initializeAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

import { firebaseConfig } from './firebaseConfig';

// Guard against re-initialising during Fast Refresh.
const isFirstInit = getApps().length === 0;
export const app = isFirstInit ? initializeApp(firebaseConfig) : getApp();

export const auth = isFirstInit
  ? initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) })
  : getAuth(app);

export const db = getFirestore(app);
