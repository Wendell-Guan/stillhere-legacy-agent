"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { BookOpen, Home, User } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { StillHereDataProvider } from "@/components/StillHereDataContext";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

const navItems: NavItem[] = [
  { href: "/home", label: "Check-in", icon: Home },
  { href: "/journal", label: "Journal", icon: BookOpen },
  { href: "/profile", label: "Profile", icon: User },
];

export default function MainLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const lastPinged = useRef<string>("");

  // Agent 5: ping backend on every page navigation (throttled server-side)
  useEffect(() => {
    if (lastPinged.current === pathname) return;
    lastPinged.current = pathname ?? "";
    const token = sessionStorage.getItem("firebase_id_token") ?? "";
    if (!token) return;
    fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000"}/api/activity/ping`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ eventType: "page_view", page: pathname }),
    }).catch(() => {});
  }, [pathname]);

  return (
    <div className="app-viewport">
      <main className="app-frame">
        <StillHereDataProvider>
          {children}
        </StillHereDataProvider>
        <nav aria-label="Primary" className="bottom-nav">
          {navItems.map(({ href, label, icon: Icon }) => {
            const isActive = pathname === href || pathname?.startsWith(`${href}/`);
            return (
              <Link
                aria-current={isActive ? "page" : undefined}
                className="bottom-nav-link"
                href={href}
                key={href}
              >
                <span className={isActive ? "bottom-nav-icon active" : "bottom-nav-icon"}>
                  <Icon size={23} strokeWidth={2.4} />
                </span>
                <span className="bottom-nav-label">{label}</span>
              </Link>
            );
          })}
        </nav>
      </main>
    </div>
  );
}
