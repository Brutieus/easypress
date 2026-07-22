"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "./ui";
import { cn } from "@/lib/utils";
import {
  Flame,
  LayoutGrid,
  Plus,
  Settings,
  LogOut,
  Inbox,
} from "lucide-react";

export function AppShell({
  companyName,
  userName,
  role,
  pendingRequestCount = 0,
  canCreate = true,
  showRequests = false,
  children,
}: {
  companyName: string;
  userName: string;
  role: string | null;
  pendingRequestCount?: number;
  /** Always true for logged-in users (private recipes). */
  canCreate?: boolean;
  showRequests?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    await fetch("/api/auth/sign-out", { method: "POST" });
    router.push("/sign-in");
    router.refresh();
  }

  const nav = [
    { href: "/app", label: "Recipes", icon: LayoutGrid, exact: true, show: true },
    {
      href: "/app/recipes/new",
      label: "New",
      icon: Plus,
      exact: false,
      show: canCreate,
    },
    {
      href: "/app/requests",
      label: "Request",
      icon: Inbox,
      exact: false,
      show: showRequests,
      badge: pendingRequestCount,
    },
    {
      href: "/app/settings",
      label: "Settings",
      icon: Settings,
      exact: false,
      show: true,
    },
  ].filter((i) => i.show);

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-zinc-950/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/app"
              className="flex items-center gap-2.5 font-semibold text-white"
            >
              <span className="flex size-10 items-center justify-center rounded-xl bg-orange-500 shadow-lg shadow-orange-500/25">
                <Flame className="size-5" />
              </span>
              <span className="hidden text-lg tracking-tight sm:inline">
                Easy Press
              </span>
            </Link>
            <nav className="flex items-center gap-1">
              {nav.map((item) => {
                const active = item.exact
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "relative inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition",
                      active
                        ? "bg-white/10 text-white"
                        : "text-zinc-400 hover:bg-white/5 hover:text-white",
                    )}
                  >
                    <Icon className="size-4" />
                    <span className="hidden sm:inline">{item.label}</span>
                    {item.badge != null && item.badge > 0 ? (
                      <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <div className="text-sm font-medium text-zinc-100">
                {companyName}
              </div>
              <div className="text-xs text-zinc-500">
                {userName}
                {role ? ` · ${role}` : ""}
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => void signOut()}>
              <LogOut className="size-4" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
