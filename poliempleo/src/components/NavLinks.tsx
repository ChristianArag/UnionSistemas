"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({ items }: { items: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <nav
      className="flex flex-wrap items-center gap-1 rounded-full bg-slate-100/90 p-1 text-[13px] ring-1 ring-slate-200/70"
      aria-label="Navegación principal"
    >
      {items.map((l) => {
        const active =
          l.href === "/"
            ? pathname === "/"
            : pathname === l.href || (l.href !== "/admin" && pathname.startsWith(`${l.href}/`));
        return (
          <Link
            key={l.href + l.label}
            href={l.href}
            className={`rounded-full px-3.5 py-1.5 font-semibold transition ${
              active
                ? "bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/70"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
