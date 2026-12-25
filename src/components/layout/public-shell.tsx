"use client";

import { usePathname } from "next/navigation";

/**
 * Wraps the public site chrome in a `data-public-shell` scope.
 *
 * The gold light-mode theme in globals.css is gated on
 * `html:not(.dark) [data-public-shell]`, so this attribute is only applied on
 * public routes — `/admin` keeps the neutral light tokens for readable
 * CMS/tables, and dark mode is unaffected either way.
 */
export function PublicShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");

  return (
    <div
      data-public-shell={isAdmin ? undefined : ""}
      className="relative z-10 flex min-h-screen flex-col"
    >
      {children}
    </div>
  );
}
