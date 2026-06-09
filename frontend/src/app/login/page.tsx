"use client";

import { StillHereLogo } from "@/components/StillHereLogo";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  GoogleAuthProvider,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
} from "firebase/auth";
import { auth, isFirebaseConfigured } from "@/lib/firebase";
import { hasCompletedOnboardingForUid } from "@/components/AuthContext";

/** True on any phone / tablet UA — signInWithPopup silently breaks on
 *  iOS Safari and Android Chrome due to storage-partitioned environments. */
function isMobileBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod|Android|webOS|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent,
  );
}

function buildGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.addScope("https://www.googleapis.com/auth/calendar.readonly");
  provider.addScope("https://www.googleapis.com/auth/fitness.activity.read");
  provider.addScope("https://www.googleapis.com/auth/gmail.metadata");
  provider.addScope("https://www.googleapis.com/auth/drive.metadata.readonly");
  provider.addScope("https://www.googleapis.com/auth/photoslibrary.readonly");
  return provider;
}

function GoogleIcon() {
  return (
    <svg
      aria-hidden="true"
      className="google-icon"
      viewBox="0 0 48 48"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M43.61 20.08H42V20H24v8h11.3C33.65 32.66 29.22 36 24 36c-6.63 0-12-5.37-12-12s5.37-12 12-12c3.06 0 5.84 1.15 7.96 3.04l5.66-5.66C34.05 6.05 29.27 4 24 4 12.95 4 4 12.95 4 24s8.95 20 20 20 20-8.95 20-20c0-1.34-.14-2.65-.39-3.92Z"
        fill="#FFC107"
      />
      <path
        d="m6.31 14.69 6.57 4.82C14.66 15.11 18.96 12 24 12c3.06 0 5.84 1.15 7.96 3.04l5.66-5.66C34.05 6.05 29.27 4 24 4 16.32 4 9.66 8.34 6.31 14.69Z"
        fill="#FF3D00"
      />
      <path
        d="M24 44c5.17 0 9.86-1.98 13.41-5.19l-6.19-5.24C29.21 35.09 26.72 36 24 36c-5.2 0-9.62-3.32-11.28-7.95l-6.52 5.02C9.51 39.56 16.23 44 24 44Z"
        fill="#4CAF50"
      />
      <path
        d="M43.61 20.08H42V20H24v8h11.3a12.04 12.04 0 0 1-4.09 5.57l.01-.01 6.19 5.24C36.97 39.2 44 34 44 24c0-1.34-.14-2.65-.39-3.92Z"
        fill="#1976D2"
      />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  // After a mobile signInWithRedirect, Firebase lands back here.
  // getRedirectResult() picks up the pending credential and signs the user in.
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) return;

    getRedirectResult(auth)
      .then((result) => {
        if (!result?.user) return; // no pending redirect — normal page load
        setIsSigningIn(true);
        router.replace(
          hasCompletedOnboardingForUid(result.user.uid) ? "/home" : "/onboarding/live",
        );
      })
      .catch((error: unknown) => {
        console.error("Redirect sign-in result error:", error);
        setAuthError("Google sign-in failed. Please try again.");
      });
  }, [router]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);

    if (!isFirebaseConfigured || !auth) {
      setAuthError("Google sign-in is not configured in this environment.");
      return;
    }

    const provider = buildGoogleProvider();

    try {
      setIsSigningIn(true);

      if (isMobileBrowser()) {
        // Mobile: signInWithPopup silently fails on iOS Safari / Android Chrome
        // due to storage partitioning (ITP). Use redirect flow instead;
        // the result is handled by the getRedirectResult() useEffect above.
        await signInWithRedirect(auth, provider);
        // Page navigates away — nothing below this runs.
        return;
      }

      // Desktop: popup works fine and returns immediately.
      const credential = await signInWithPopup(auth, provider);
      router.replace(
        hasCompletedOnboardingForUid(credential.user.uid) ? "/home" : "/onboarding/live",
      );
    } catch (error) {
      console.error("Google sign-in failed:", error);
      setAuthError("Google sign-in failed. Please try again or use email.");
      setIsSigningIn(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-artboard" aria-label="StillHere welcome sign in">
        <div className="paper-wash" aria-hidden="true" />

        <StillHereLogo priority />

        <h1 className="brand-title">StillHere</h1>

        <div className="welcome-copy">
          <h2>Welcome back</h2>
          <p>
            A quiet place to check in
            <br />
            with yourself.
          </p>
        </div>

        <div className="login-actions">
          {authError ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-xs font-semibold text-red-700">
              {authError}
            </p>
          ) : null}

          <button
            className="google-button"
            disabled={isSigningIn}
            onClick={handleGoogleSignIn}
            type="button"
          >
            <GoogleIcon />
            <span>{isSigningIn ? "Signing in..." : "Continue with Google"}</span>
          </button>

          <button
            className="email-button"
            onClick={() => router.push("/login/email")}
            type="button"
          >
            Sign in with Email
          </button>

          <Link className="forgot-link" href="#">
            Forgot password?
          </Link>
        </div>
      </section>
    </main>
  );
}
