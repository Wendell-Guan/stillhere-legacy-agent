"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LayoutDashboard, User } from "lucide-react";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const navItems = [
    { href: "/home", label: "Check-in", icon: Home },
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/profile", label: "Profile", icon: User },
  ];

  return (
    <div className="bg-[#fffaf4] min-h-[100dvh] flex justify-center">
      <main className="relative w-full max-w-[430px] min-h-[100dvh] bg-[#fbf2e7] shadow-2xl flex flex-col pb-[82px]">
        {children}
        <nav className="fixed bottom-0 w-full max-w-[430px] h-[82px] bg-white/92 backdrop-blur-md rounded-t-[30px] shadow-[0_-12px_30px_rgba(79,67,121,0.08)] grid grid-cols-3 gap-2 px-10 pt-3 pb-3 z-50" aria-label="Primary">
          {navItems.map(({ href, label, icon: Icon }) => {
            const isActive = pathname?.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center justify-center gap-1 text-[12px] font-bold no-underline transition-colors ${isActive ? "text-[#8a6df1]" : "text-[#6f7280]"}`}
              >
                <span className={`flex items-center justify-center w-9 h-9 rounded-full transition-all ${isActive ? "bg-gradient-to-b from-[#a98df8] to-[#7c62ea] shadow-[0_8px_18px_rgba(123,91,224,0.3)] text-white" : "text-inherit"}`}>
                  <Icon size={23} strokeWidth={2.4} />
                </span>
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </main>
    </div>
  );
}
