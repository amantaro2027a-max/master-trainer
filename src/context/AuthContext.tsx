import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { ensureUserProfile, type UserProfileRecord } from '../lib/firestoreService';

interface AuthContextValue {
  user: User | null;
  profile: UserProfileRecord | null;
  loading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadProfile = async (u: User | null) => {
    if (!u) {
      setProfile(null);
      setAuthError(null);
      return;
    }
    try {
      const p = await ensureUserProfile();
      setProfile(p);
      setAuthError(null);
    } catch (err) {
      console.error('Gagal memuatkan profil pengguna:', err);
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Gagal memuatkan profil pengguna dari pangkalan data.'
      );
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      await loadProfile(u);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await loadProfile(cred.user);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal log masuk dengan Google.';
      setAuthError(msg);
      throw err;
    }
  };

  const logout = async () => {
    await signOut(auth);
    setProfile(null);
    setAuthError(null);
  };

  const refreshProfile = async () => {
    await loadProfile(user);
  };

  const clearAuthError = () => setAuthError(null);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        authError,
        clearAuthError,
        signInWithGoogle,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth mesti digunakan dalam AuthProvider');
  return ctx;
}
