// Admin auth: Firebase email/password, then check users/{uid}.role == 'admin'.
// Non-admins are signed straight back out.
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { createContext, useContext, useEffect, useState } from 'react';

import { auth, db } from './firebase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(
    () =>
      onAuthStateChanged(auth, async (user) => {
        if (!user) {
          setAdmin(null);
          setLoading(false);
          return;
        }
        try {
          const snap = await getDoc(doc(db, 'users', user.uid));
          if (snap.exists() && snap.data().role === 'admin') {
            setAdmin({ uid: user.uid, email: user.email, ...snap.data() });
          } else {
            await signOut(auth);
            setAdmin(null);
          }
        } finally {
          setLoading(false);
        }
      }),
    []
  );

  const login = async (email, password) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    const snap = await getDoc(doc(db, 'users', cred.user.uid));
    if (!snap.exists() || snap.data().role !== 'admin') {
      await signOut(auth);
      throw new Error('This account is not an admin.');
    }
  };

  return (
    <AuthContext.Provider value={{ admin, loading, login, logout: () => signOut(auth) }}>{children}</AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
