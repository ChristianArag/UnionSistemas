"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin", label: "Observatorio" },
  { href: "/admin/usuarios", label: "Usuarios" },
  { href: "/admin/vacantes", label: "Vacantes" },
  { href: "/admin/postulaciones", label: "Postulaciones" },
  { href: "/admin/reportes", label: "Reportes" },
  { href: "/admin/retos", label: "Retos" },
  { href: "/admin/aliados", label: "Aliados" },
  { href: "/admin/atenciones", label: "Consultorio" },
  { href: "/admin/datos", label: "Datos TIC" },
] as const;

const PRACTICAS_URL = process.env.NEXT_PUBLIC_PRACTICAS_URL || "http://localhost:3002";

/** Barra persistente de pestañas para navegar todos los módulos de administración en una sola vista fluida. */
export function AdminTabs() {
  const pathname = usePathname();

  return (
    <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-theme">
            Administración · FIS EPN
          </span>
          <h1 className="text-[1.25rem] font-bold leading-tight text-slate-900">
            Centro de Control y Observatorio Integrado
          </h1>
        </div>
        <a
          href={PRACTICAS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-theme/30 bg-theme/10 px-3 py-1.5 text-xs font-semibold text-theme transition hover:bg-theme hover:text-white"
        >
          Sistema Prácticas F_AA_119 ↗
        </a>
      </div>

      <nav
        aria-label="Módulos de administración"
        className="flex gap-1.5 overflow-x-auto border-t border-slate-100 pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {TABS.map((t) => {
          const active = t.href === "/admin" ? pathname === "/admin" : pathname.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              scroll={false}
              className={`shrink-0 rounded-lg px-3.5 py-2 text-[0.83rem] font-medium transition-colors ${
                active
                  ? "bg-theme text-white shadow-xs"
                  : "bg-slate-100/80 text-slate-600 hover:bg-theme/10 hover:text-theme"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
