// Auth state + the signed-in user's Firestore profile (users/{uid}).
//
// The profile is a *live* onSnapshot subscription, so when the admin approves a
// dealer in the admin panel, the dealer's app unlocks instantly without re-login.
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile as updateAuthProfile,
} from 'firebase/auth';
import { doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { auth, db } from '@/lib/firebase';
import { makeReferralCode } from '@/lib/format';
import { unregisterPush } from '@/lib/push';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  // 'loading' until we know whether someone is signed in AND have their profile.
  const [status, setStatus] = useState('loading'); // 'loading' | 'signedOut' | 'ready' | 'noProfile'
  // True while register() is between "auth user created" and "profile doc written",
  // so the brief "no profile yet" snapshot isn't shown as an error.
  const registering = useRef(false);

  useEffect(() => {
    let unsubProfile = () => {};
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      unsubProfile();
      setUser(u);
      if (!u) {
        setProfile(null);
        setStatus('signedOut');
        return;
      }
      setStatus('loading');
      unsubProfile = onSnapshot(
        doc(db, 'users', u.uid),
        (snap) => {
          if (snap.exists()) {
            setProfile({ id: snap.id, ...snap.data() });
            setStatus('ready');
          } else {
            // Right after sign-up the doc isn't written yet; register() writes it
            // immediately and this listener fires again when it lands.
            setProfile(null);
            if (!registering.current && !snap.metadata.fromCache) setStatus('noProfile');
          }
        },
        (err) => {
          console.warn('Profile listener error:', err.code);
          setStatus('noProfile');
        }
      );
    });
    return () => {
      unsubProfile();
      unsubAuth();
    };
  }, []);

  const value = useMemo(
    () => ({
      user,
      profile,
      status,

      login: (email, password) => signInWithEmailAndPassword(auth, email.trim(), password),

      /**
       * Creates the Auth user, then the users/{uid} doc.
       * Security rules only accept role 'customer' (no dealerStatus) or
       * role 'dealer' with dealerStatus 'pending'.
       */
      register: async ({ name, email, phone, password, asDealer, businessName, gstin }) => {
        registering.current = true;
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password).catch((e) => {
          registering.current = false;
          throw e;
        });
        await updateAuthProfile(cred.user, { displayName: name.trim() }).catch(() => {});
        const base = {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          address: null,
          fcmTokens: [],
          referralCode: makeReferralCode(),
          createdAt: serverTimestamp(),
        };
        const data = asDealer
          ? { ...base, role: 'dealer', dealerStatus: 'pending', businessName: businessName.trim(), gstin: (gstin || '').trim().toUpperCase() }
          : { ...base, role: 'customer' };
        try {
          await setDoc(doc(db, 'users', cred.user.uid), data);
        } catch (e) {
          // Don't leave a half-created account behind (auth user without profile).
          await cred.user.delete().catch(() => signOut(auth));
          throw e;
        } finally {
          registering.current = false;
        }
      },

      resetPassword: (email) => sendPasswordResetEmail(auth, email.trim()),

      /** Owner-editable fields only; rules reject changes to role/dealerStatus. */
      updateProfile: (fields) => updateDoc(doc(db, 'users', auth.currentUser.uid), fields),

      // Remove this phone's push token first, so the next person using this
      // phone doesn't get the previous user's order notifications.
      logout: async () => {
        await unregisterPush(auth.currentUser?.uid);
        return signOut(auth);
      },
    }),
    [user, profile, status]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
