"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, Lock, Mail } from "lucide-react";
import { StillHereLogo } from "@/components/StillHereLogo";
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { auth, isFirebaseConfigured } from "@/lib/firebase";

export default function EmailLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSignUp, setIsSignUp] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!isFirebaseConfigured || !auth) {
      setError("Firebase Auth is not configured for this environment.");
      return;
    }

    try {
      if (isSignUp) {
        await createUserWithEmailAndPassword(auth, email, password);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (err: unknown) {
      console.error("Authentication failed:", err);
      let message = "Authentication failed.";
      if (err instanceof FirebaseError) {
        message = err.message;
        if (err.code === "auth/invalid-credential") {
          message = "Invalid email or password.";
        } else if (err.code === "auth/weak-password") {
          message = "Password should be at least 6 characters.";
        } else if (err.code === "auth/email-already-in-use") {
          message = "This email is already registered. Please sign in instead.";
        }
      }
      setError(message);
    }
  };

  return (
    <main className="login-page">
      <section className="login-artboard" aria-label={isSignUp ? "Sign up" : "Sign in"}>
        <div className="paper-wash" aria-hidden="true" />

        <Link aria-label="Back" className="emaillogin-back" href="/login">
          <ChevronLeft size={24} strokeWidth={2.4} />
        </Link>

        <div className="emaillogin-content">
          <StillHereLogo className="emaillogin-logo" priority />
          <h1 className="emaillogin-title">{isSignUp ? "Sign up" : "Sign in"}</h1>
          <p className="emaillogin-sub">
            {isSignUp ? "Create a new account to get started." : "Welcome back. Please enter your details."}
          </p>

          <form className="emaillogin-form" onSubmit={submit}>
            {error && (
              <div className="text-red-500 text-xs font-semibold text-center bg-red-50 p-2 rounded border border-red-200 mb-4">
                {error}
              </div>
            )}

            <label className="emaillogin-field">
              <span className="emaillogin-label">Email</span>
              <span className="emaillogin-input">
                <Mail size={20} strokeWidth={2} />
                <input
                  autoComplete="email"
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  type="email"
                  value={email}
                  required
                />
              </span>
            </label>

            <label className="emaillogin-field">
              <span className="emaillogin-label">Password</span>
              <span className="emaillogin-input">
                <Lock size={20} strokeWidth={2} />
                <input
                  autoComplete="current-password"
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  type="password"
                  value={password}
                  required
                />
              </span>
            </label>

            {!isSignUp && (
              <Link className="emaillogin-forgot" href="#">
                Forgot password?
              </Link>
            )}

            <button className="emaillogin-submit" type="submit">
              {isSignUp ? "Sign up" : "Sign in"}
            </button>
          </form>

          <p className="emaillogin-signup">
            {isSignUp ? (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setIsSignUp(false);
                    setError(null);
                  }}
                  style={{
                    color: "#8a6df1",
                    fontWeight: "600",
                    background: "transparent",
                    border: "none",
                    padding: 0,
                    cursor: "pointer",
                    textDecoration: "underline"
                  }}
                >
                  Sign in
                </button>
              </>
            ) : (
              <>
                Don&apos;t have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setIsSignUp(true);
                    setError(null);
                  }}
                  style={{
                    color: "#8a6df1",
                    fontWeight: "600",
                    background: "transparent",
                    border: "none",
                    padding: 0,
                    cursor: "pointer",
                    textDecoration: "underline"
                  }}
                >
                  Create one
                </button>
              </>
            )}
          </p>
        </div>
      </section>
    </main>
  );
}
