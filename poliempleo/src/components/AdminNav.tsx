"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ADMIN_TABS = [
  { href: "/admin", label: "Analítica" },
  { href: "/admin/usuarios", label: "Usuarios" },
  { href: "/admin/vacantes", label: "Vacantes" },
  { href: "/admin/postulaciones", label: "Postulaciones" },
  { href: "/admin/reportes", label: "Reportes KPI" },
  { href: "/admin/retos", label: "Retos" },
  { href: "/admin/aliados", label: "Aliados" },
  { href: "/admin/atenciones", label: "Consultorio" },
  { href: "/admin/datos", label: "Datos CSV" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Módulos de administración"
      className="mb-6 flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-2xs"
    >
      {ADMIN_TABS.map((tab) => {
        const active =
          tab.href === "/admin"
            ? pathname === "/admin"
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition md:text-sm ${
              active
                ? "bg-theme text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
