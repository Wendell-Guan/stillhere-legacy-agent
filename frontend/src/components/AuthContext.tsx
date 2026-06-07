"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth, isFirebaseConfigured } from "@/lib/firebase";
import { useRouter, usePathname } from "next/navigation";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  token: string | null;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  token: null,
  logout: async () => {},
});

const publicPaths = new Set([
  "/",
  "/login",
  "/login/email",
  "/auth/verify",
  "/legacy-portal",
  "/verify-death",
]);

const isAuthDemoMode = process.env.NEXT_PUBLIC_AUTH_DEMO_MODE === "true";

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(
    isFirebaseConfigured && !isAuthDemoMode,
  );
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (isAuthDemoMode || !isFirebaseConfigured || !auth) {
      sessionStorage.removeItem("firebase_id_token");
      return;
    }

    let settled = false;
    const loadingTimeout = window.setTimeout(() => {
      if (!settled) {
        setLoading(false);
      }
    }, 5000);

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      settled = true;
      window.clearTimeout(loadingTimeout);

      if (currentUser) {
        setUser(currentUser);
        try {
          const idToken = await currentUser.getIdToken(true);
          setToken(idToken);
          // Keep token updated in sessionStorage for easier non-hook sync
          sessionStorage.setItem("firebase_id_token", idToken);
        } catch (error) {
          console.error("Error getting user ID token:", error);
          setToken(null);
          sessionStorage.removeItem("firebase_id_token");
        }
      } else {
        setUser(null);
        setToken(null);
        sessionStorage.removeItem("firebase_id_token");
      }
      setLoading(false);
    });

    return () => {
      settled = true;
      window.clearTimeout(loadingTimeout);
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (isAuthDemoMode) return;
    if (!isFirebaseConfigured) return;
    if (loading) return;

    const isPublicPath = publicPaths.has(pathname);

    if (!user && !isPublicPath) {
      router.push("/login");
    } else if (user && isPublicPath) {
      router.push("/home");
    }
  }, [user, loading, pathname, router]);

  const logout = async () => {
    setLoading(true);
    try {
      await auth?.signOut();
      setUser(null);
      setToken(null);
      sessionStorage.removeItem("firebase_id_token");
      router.replace("/login");
    } catch (error) {
      console.error("Error signing out:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, token, logout }}>
      {loading ? (
        <div className="flex items-center justify-center min-h-[100dvh] bg-[#fffaf4]">
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-[#8a6df1] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-gray-500 font-medium">Loading StillHere...</p>
          </div>
        </div>
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
