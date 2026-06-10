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

const onboardedKey = (uid: string) => `stillhere_onboarded_${uid}`;
export const isDemoAuthMode = process.env.NEXT_PUBLIC_AUTH_DEMO_MODE === "true";

export const markOnboarded = (uid: string) => {
  try {
    localStorage.setItem(onboardedKey(uid), "1");
  } catch {
    // ignore storage errors (private mode, etc.)
  }
};

export const clearOnboarded = (uid: string) => {
  try {
    localStorage.removeItem(onboardedKey(uid));
  } catch {
    // ignore storage errors (private mode, etc.)
  }
};

export const hasCompletedOnboardingForUid = (uid: string): boolean => {
  try {
    return Boolean(localStorage.getItem(onboardedKey(uid)));
  } catch {
    return false;
  }
};

// Decide whether a signed-in user should land on /home or be sent through onboarding.
// Source of truth is the explicit completion flag set when the user reaches the
// onboarding success screen. No flag => they have not finished onboarding yet.
const hasCompletedOnboarding = (user: User): boolean => {
  return hasCompletedOnboardingForUid(user.uid);
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(isFirebaseConfigured && !isDemoAuthMode);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (isDemoAuthMode) {
      sessionStorage.removeItem("firebase_id_token");
      sessionStorage.removeItem("firebase_uid");
      return;
    }

    if (!isFirebaseConfigured || !auth) {
      sessionStorage.removeItem("firebase_id_token");
      sessionStorage.removeItem("firebase_uid");
      return;
    }

    // Helper to refresh and store the token
    const refreshToken = async (currentUser: User) => {
      const idToken = await currentUser.getIdToken(true);
      setToken(idToken);
      sessionStorage.setItem("firebase_id_token", idToken);
      sessionStorage.setItem("firebase_uid", currentUser.uid);
      return idToken;
    };

    let refreshInterval: ReturnType<typeof setInterval> | null = null;

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      // Clear any previous refresh timer
      if (refreshInterval) clearInterval(refreshInterval);

      if (currentUser) {
        setUser(currentUser);
        try {
          const idToken = await refreshToken(currentUser);
          // Agent 5: record login event (fire-and-forget)
          fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000"}/api/activity/ping`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
            body: JSON.stringify({ eventType: "login", page: window.location.pathname }),
          }).catch(() => {});

          // Firebase tokens expire after 60 min — refresh every 50 min proactively
          refreshInterval = setInterval(async () => {
            try {
              await refreshToken(currentUser);
            } catch {
              // If refresh fails the user will get a 401 on next request
            }
          }, 50 * 60 * 1000);
        } catch (error) {
          console.error("Error getting user ID token:", error);
          setToken(null);
          sessionStorage.removeItem("firebase_id_token");
          sessionStorage.removeItem("firebase_uid");
        }
      } else {
        setUser(null);
        setToken(null);
        sessionStorage.removeItem("firebase_id_token");
        sessionStorage.removeItem("firebase_uid");
      }
      setLoading(false);
    });

    return () => {
      unsubscribe();
      if (refreshInterval) clearInterval(refreshInterval);
    };
  }, []);

  useEffect(() => {
    if (isDemoAuthMode) return;
    if (!isFirebaseConfigured) return;
    if (loading) return;

    const isPublicPath = publicPaths.has(pathname);

    if (!user && !isPublicPath) {
      router.push("/login");
    } else if (user && isPublicPath) {
      // First-time users go through onboarding; returning users go home.
      router.push(hasCompletedOnboarding(user) ? "/home" : "/onboarding/start");
    }
  }, [user, loading, pathname, router]);

  const logout = async () => {
    setLoading(true);
    try {
      if (isDemoAuthMode) {
        setUser(null);
        setToken(null);
        sessionStorage.removeItem("firebase_id_token");
        sessionStorage.removeItem("firebase_uid");
        router.push("/login");
        return;
      }

      await auth?.signOut();
      router.push("/login");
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
