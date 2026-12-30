"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Play, Plus } from "lucide-react";

const actions = [
  {
    href: "/games/add",
    label: "Add game",
    icon: Plus,
  },
  {
    href: "/sessions/new",
    label: "Create session",
    icon: Play,
  },
] as const;

function isCurrent(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function MainActions({
  onNavigate,
  icons = false,
  showCreate = true,
}: {
  onNavigate?: () => void;
  icons?: boolean;
  showCreate?: boolean;
}) {
  const pathname = usePathname();
  const visibleActions = showCreate
    ? actions
    : actions.filter((action) => action.href !== "/sessions/new");

  return (
    <div
      className={
        icons ? "flex items-center gap-2" : "mb-6 flex flex-col gap-2"
      }
      role="group"
      aria-label="Main actions"
    >
      {visibleActions.map((action) => {
        const current = isCurrent(pathname, action.href);
        const Icon = action.icon;
        const tone = icons
          ? action.href === "/games/add"
            ? "text-primary hover:opacity-70"
            : "text-accent hover:opacity-70"
          : action.href === "/games/add"
            ? "bg-primary text-on-primary shadow-sm hover:opacity-90"
            : "bg-accent text-white shadow-sm hover:opacity-90";

        return (
          <Link
            key={action.href}
            href={action.href}
            onClick={onNavigate}
            aria-label={icons ? action.label : undefined}
            aria-current={current ? "page" : undefined}
            className={`inline-flex items-center justify-center rounded-lg transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${tone} ${
              icons
                ? "size-10"
                : `w-full gap-2 px-3 py-3 text-sm font-bold tracking-wide ${
                    current ? "ring-2 ring-inset ring-white" : ""
                  }`
            }`}
          >
            <Icon
              className="size-5 shrink-0"
              fill={action.href === "/sessions/new" ? "currentColor" : undefined}
              strokeWidth={action.href === "/sessions/new" ? 0 : undefined}
              aria-hidden
            />
            {icons ? null : action.label}
          </Link>
        );
      })}
    </div>
  );
}
