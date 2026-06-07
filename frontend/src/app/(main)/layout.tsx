"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LayoutDashboard, User } from "lucide-react";
import type { LucideIcon } from "lucide-react";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

const navItems: NavItem[] = [
  { href: "/home", label: "Check-in", icon: Home },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/profile", label: "Profile", icon: User },
];

export default function MainLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="app-viewport">
      <main className="app-frame">
        {children}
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
