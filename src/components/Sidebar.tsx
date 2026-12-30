"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type ComponentType } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  History,
  Library,
  LogOut,
  Play,
  User,
  Users,
  type LucideProps,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { InstallAppBanner } from "@/components/InstallAppBanner";
import { MainActions } from "@/components/MainActions";
import { SyncStatus } from "@/components/SyncStatus";
import { subscribeSnapshots } from "@/lib/offline/snapshot";

const nav: {
  href: string;
  label: string;
  shortLabel: string;
  icon: ComponentType<LucideProps>;
}[] = [
  {
    href: "/collection",
    label: "My Collection",
    shortLabel: "Collection",
    icon: Library,
  },
  {
    href: "/sessions",
    label: "Recent Sessions",
    shortLabel: "Sessions",
    icon: History,
  },
  {
    href: "/statistics",
    label: "Statistics",
    shortLabel: "Statistics",
    icon: BarChart3,
  },
  { href: "/friends", label: "Friends", shortLabel: "Friends", icon: Users },
  { href: "/profile", label: "Profile", shortLabel: "Profile", icon: User },
];

const mobileNav = nav.filter((item) => item.href !== "/profile");

function isNavActive(pathname: string, href: string) {
  if (href === "/collection") {
    return (
      pathname === "/collection" ||
      (pathname.startsWith("/games/") && pathname !== "/games/add")
    );
  }
  if (href === "/sessions") {
    return (
      pathname === "/sessions" ||
      (pathname.startsWith("/sessions/") && pathname !== "/sessions/new")
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function initialsFrom(displayName: string, email: string) {
  const source = displayName.trim() || email.trim();
  if (!source) return "?";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function NavPanel({
  pathname,
  onSignOut,
}: {
  pathname: string;
  onSignOut: () => void;
}) {
  return (
    <>
      <div className="mb-8 flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2.5">
            <Image
              src="/tablist.png"
              alt=""
              width={48}
              height={48}
              className="aspect-square size-12 shrink-0 object-contain"
              priority
            />
            <h1 className="font-[family-name:var(--font-brand)] text-2xl text-primary">
              Tablist
            </h1>
          </div>
          <p className="mt-1 text-xs font-medium tracking-wide text-on-surface-variant">
            Game Night Ready
          </p>
        </div>
      </div>

      <MainActions />

      <div className="flex flex-1 flex-col gap-2">
        {nav.map((item) => {
          const active = isNavActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold tracking-wide transition-all ${
                active
                  ? "bg-surface-container-high text-primary"
                  : "text-on-surface-variant hover:bg-surface-container-high/70"
              }`}
            >
              <Icon className={`size-6 ${active ? "text-primary" : ""}`} />
              {item.label}
            </Link>
          );
        })}
      </div>

      <div className="mt-auto space-y-3">
        <SyncStatus />
        <InstallAppBanner />
        <button
          type="button"
          onClick={onSignOut}
          className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm font-semibold tracking-wide text-on-surface-variant transition-all hover:bg-surface-container-high"
        >
          <LogOut className="size-6" />
          Sign out
        </button>
      </div>
    </>
  );
}

function MobileNavItem({
  item,
  pathname,
}: {
  item: (typeof nav)[number];
  pathname: string;
}) {
  const active = isNavActive(pathname, item.href);
  const Icon = item.icon;
  return (
    <li className="min-w-0 flex-1">
      <Link
        href={item.href}
        aria-label={item.label}
        aria-current={active ? "page" : undefined}
        className={`flex h-full flex-col items-center justify-center gap-0.5 px-0.5 text-center text-[11px] font-semibold leading-tight tracking-wide transition-colors ${
          active ? "text-primary" : "text-on-surface-variant"
        }`}
      >
        <Icon
          className={`size-5 shrink-0 ${active ? "text-primary" : ""}`}
          aria-hidden
        />
        <span className="w-full truncate">{item.shortLabel}</span>
      </Link>
    </li>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [initials, setInitials] = useState("?");

  useEffect(() => {
    let cancelled = false;

    async function hydrateProfile() {
      const { loadMeOfflineAware } = await import("@/lib/offline/mutations");
      const me = await loadMeOfflineAware();
      if (cancelled || !me) return;
      setAvatarUrl(me.profile?.avatarUrl ?? null);
      setInitials(
        initialsFrom(me.profile?.displayName ?? "", me.email ?? "")
      );
    }

    void hydrateProfile();
    const unsubscribe = subscribeSnapshots(() => {
      void hydrateProfile();
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const profileActive = isNavActive(pathname, "/profile");
  const createActive =
    pathname === "/sessions/new" || pathname.startsWith("/sessions/new/");

  return (
    <>
      <nav className="fixed left-0 top-0 z-50 hidden h-screen w-64 flex-col gap-2 overflow-y-auto border-r border-outline-variant/20 bg-surface-container-low p-6 shadow-md md:flex">
        <NavPanel pathname={pathname} onSignOut={signOut} />
      </nav>

      <header className="fixed top-0 z-50 w-full border-b border-outline-variant/10 bg-background shadow-sm md:hidden">
        <div className="mx-auto flex h-16 w-full items-center justify-between px-4">
          <Link
            href="/collection"
            className="flex items-center gap-2"
            aria-label="Tablist — My Collection"
          >
            <Image
              src="/tablist.png"
              alt=""
              width={44}
              height={44}
              className="aspect-square size-11 shrink-0 object-contain"
              priority
            />
            <h1 className="font-[family-name:var(--font-brand)] text-xl text-primary">
              Tablist
            </h1>
          </Link>
          <div className="flex items-center gap-2">
            <MainActions icons showCreate={false} />
            <Link
              href="/profile"
              aria-label="Profile"
              aria-current={profileActive ? "page" : undefined}
              className={`inline-flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 bg-primary-container text-xs font-semibold text-on-primary-container ${
                profileActive ? "border-primary" : "border-surface"
              }`}
            >
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="size-full object-cover"
                />
              ) : (
                <span aria-hidden>{initials}</span>
              )}
            </Link>
          </div>
        </div>
      </header>

      <nav
        className="fixed inset-x-0 bottom-0 z-50 overflow-visible border-t border-outline-variant/20 bg-background pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-4px_16px_rgba(27,28,25,0.06)] md:hidden"
        aria-label="Main"
      >
        <div className="relative">
          <ul className="mx-auto flex h-[4.5rem] w-full items-stretch">
            <MobileNavItem item={mobileNav[0]!} pathname={pathname} />
            <MobileNavItem item={mobileNav[1]!} pathname={pathname} />
            <li className="relative w-[4.75rem] shrink-0">
              <Link
                href="/sessions/new"
                aria-label="Create session"
                aria-current={createActive ? "page" : undefined}
                className={`flex h-full flex-col items-center justify-center gap-0.5 text-center text-[11px] font-semibold leading-tight tracking-wide ${
                  createActive ? "text-accent" : "text-on-surface-variant"
                }`}
              >
                <span className="absolute left-1/2 top-0 z-10 inline-flex size-12 -translate-x-1/2 -translate-y-3.5 items-center justify-center rounded-full bg-accent text-white shadow-[0_4px_14px_rgba(100,63,25,0.28)] ring-[3px] ring-background transition-transform duration-200 hover:scale-105 hover:bg-[#ff933f] active:scale-95">
                  <Play
                    className="size-5 translate-x-px"
                    fill="currentColor"
                    strokeWidth={0}
                    aria-hidden
                  />
                </span>
                <span className="size-5" aria-hidden />
                <span className="relative">Play</span>
              </Link>
            </li>
            <MobileNavItem item={mobileNav[2]!} pathname={pathname} />
            <MobileNavItem item={mobileNav[3]!} pathname={pathname} />
          </ul>
        </div>
      </nav>
    </>
  );
}
