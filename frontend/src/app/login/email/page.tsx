"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, Lock, Mail } from "lucide-react";
import { StillHereLogo } from "@/components/StillHereLogo";

export default function EmailLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push("/onboarding/live");
  };

  return (
    <main className="login-page">
      <section className="login-artboard" aria-label="Sign in with email">
        <div className="paper-wash" aria-hidden="true" />

        <Link aria-label="Back" className="emaillogin-back" href="/login">
          <ChevronLeft size={24} strokeWidth={2.4} />
        </Link>

        <div className="emaillogin-content">
          <StillHereLogo className="emaillogin-logo" priority />
          <h1 className="emaillogin-title">Sign in</h1>
          <p className="emaillogin-sub">Welcome back. Please enter your details.</p>

          <form className="emaillogin-form" onSubmit={submit}>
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
                />
              </span>
            </label>

            <Link className="emaillogin-forgot" href="#">
              Forgot password?
            </Link>

            <button className="emaillogin-submit" type="submit">
              Sign in
            </button>
          </form>

          <p className="emaillogin-signup">
            Don&apos;t have an account? <Link href="#">Create one</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
