import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { getSession, homeFor } from "@/lib/auth";
import { unreadCount, allTagNames, getStudent } from "@/lib/data";
import { CAREERS, MODALITIES } from "@/lib/catalog";
import { logoutAction } from "@/app/actions";
import { FotoPerfil } from "@/components/explore/FotoPerfil";
import { NavLinks } from "./NavLinks";
import { UserMenu } from "./UserMenu";
import { SearchBar } from "./SearchBar";
import { Avatar, LinkButton } from "./ui";

const PRACTICAS_URL = process.env.NEXT_PUBLIC_PRACTICAS_URL || "http://localhost:3002";

const LINKS: Record<string, { href: string; label: string }[]> = {
  guest: [
    { href: "/", label: "Inicio" },
    { href: "/empleos", label: "Vacantes" },
  ],
  student: [
    { href: "/empleos", label: "Vacantes" },
    { href: "/estudiante", label: "Postulaciones" },
    { href: "/estudiante/cv", label: "Mi CV" },
  ],
  company: [
    { href: "/empresa", label: "Panel" },
    { href: "/empresa/vacantes/nueva", label: "Publicar" },
    { href: "/empleos", label: "Vacantes" },
    { href: "/empresa/perfil", label: "Perfil" },
  ],
  admin: [
    { href: "/admin", label: "Analítica" },
    { href: "/admin/usuarios", label: "Usuarios" },
    { href: "/admin/vacantes", label: "Vacantes" },
    { href: "/admin/reportes", label: "Reportes" },
    { href: "/empleos", label: "Explorar" },
  ],
};

type IconName = "home" | "doc" | "check" | "megaphone" | "gear" | "logout" | "bell";

function Icon({ name, className = "size-5" }: { name: IconName; className?: string }) {
  const base = { viewBox: "0 0 24 24", className, fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (name) {
    case "home":
      return <svg {...base}><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /></svg>;
    case "doc":
      return <svg {...base}><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5M9.5 13h5M9.5 17h5" /></svg>;
    case "check":
      return <svg {...base}><circle cx="12" cy="12" r="9" /><path d="M8.5 12.5l2.5 2.5 4.5-5" /></svg>;
    case "megaphone":
      return <svg {...base}><path d="M3 10v4h4l9 4V6L7 10z" /><path d="M19 9a3 3 0 0 1 0 6" /></svg>;
    case "gear":
      return <svg {...base}><circle cx="12" cy="12" r="3" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" /></svg>;
    case "logout":
      return <svg {...base}><path d="M15 4h4v16h-4" /><path d="M10 8l-4 4 4 4M6 12h10" /></svg>;
    case "bell":
      return <svg {...base}><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>;
  }
}

function MenuItem({ href, label, icon }: { href: string; label: string; icon: IconName }) {
  return (
    <Link href={href} role="menuitem" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">
      <Icon name={icon} className="size-4 text-slate-500" />
      {label}
    </Link>
  );
}

/** Opciones del menú de usuario según el rol. */
function menuFor(role: string): { href: string; label: string; icon: IconName }[] {
  const inicio = { href: homeFor(role as "student" | "company" | "admin"), label: "Inicio", icon: "home" as const };
  const buscar = { href: "/empleos", label: "Explorar vacantes", icon: "check" as const };
  const ajustes = { href: "/notificaciones", label: "Notificaciones y alertas", icon: "megaphone" as const };
  if (role === "student") return [inicio, { href: "/estudiante", label: "Mis postulaciones", icon: "check" }, { href: "/estudiante/cv", label: "Mi CV Harvard", icon: "doc" }, buscar, ajustes];
  if (role === "company") return [inicio, { href: "/empresa/vacantes/nueva", label: "Publicar vacante", icon: "doc" }, buscar, ajustes, { href: "/empresa/perfil", label: "Perfil de empresa", icon: "gear" }];
  return [
    inicio,
    { href: "/admin/usuarios", label: "Usuarios", icon: "gear" },
    { href: "/admin/vacantes", label: "Vacantes", icon: "doc" },
    { href: "/admin/postulaciones", label: "Postulaciones", icon: "check" },
    { href: "/admin/reportes", label: "Reportes KPI", icon: "doc" },
    buscar,
    ajustes,
  ];
}

export function Logo() {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2.5 font-semibold tracking-tight text-slate-900">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/epn.png" alt="EPN" className="hidden h-7 w-auto object-contain sm:block" />
      <span aria-hidden className="hidden h-5 w-px bg-slate-200 sm:block" />
      <span className="grid size-8 place-items-center rounded-xl bg-gradient-to-br from-[#12707c] to-[#0b4a52] shadow-xs" aria-hidden>
        <svg viewBox="0 0 24 24" className="size-4.5" fill="none" stroke="white" strokeWidth="2.1" strokeLinecap="round">
          <circle cx="6" cy="6" r="2.5" /><circle cx="18" cy="6" r="2.5" /><circle cx="12" cy="18" r="2.5" />
          <path d="M8 7.5l3 8.5M16 7.5l-3 8.5M8.5 6h7" />
        </svg>
      </span>
      <span className="text-[18px] font-extrabold tracking-tight text-slate-900">
        poli<span className="text-theme">Empleo</span>
      </span>
    </Link>
  );
}

function iniciales(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
}

const ROLE_LABEL: Record<string, string> = {
  student: "Postulante",
  company: "Empresa",
  admin: "Administración",
};

export function Navbar() {
  const user = getSession();
  const links = LINKS[user?.role ?? "guest"];
  const unread = user ? unreadCount(user.id) : 0;
  const foto = user?.role === "student" ? getStudent(user.id)?.foto ?? "" : "";
  const trigger: ReactNode = user?.role === "student"
    ? <FotoPerfil foto={foto} alt={user.name} className="size-9 rounded-full object-cover" />
    : <Avatar name={user?.name ?? ""} />;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3.5 gap-y-2.5 px-4 py-2.5 md:px-6">
        <Logo />

        <NavLinks items={links} />

        <a
          href={PRACTICAS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/90 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
        >
          <span className="size-1.5 rounded-full bg-emerald-500" />
          Prácticas F_AA_119 ↗
        </a>

        <div className="ml-auto flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto sm:flex-nowrap">
          <Suspense fallback={null}>
            <SearchBar tags={allTagNames()} careers={CAREERS} modalities={MODALITIES} canSeeStudents={user?.role === "company" || user?.role === "admin"} />
          </Suspense>

          {user ? (
            <div className="flex items-center gap-1.5">
              <Link
                href="/notificaciones"
                className="relative inline-flex size-9 items-center justify-center rounded-full border border-slate-200/80 bg-white text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                aria-label={`Notificaciones (${unread} sin leer)`}
              >
                <Icon name="bell" className="size-4.5" />
                {unread ? (
                  <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-rose-500 px-1 text-center text-[10px] font-bold leading-4 text-white ring-2 ring-white">
                    {unread}
                  </span>
                ) : null}
              </Link>
              <div className="ml-0.5">
                <UserMenu trigger={trigger}>
                  <div className="flex items-center gap-3.5 border-b border-slate-100 pb-4 pr-6">
                    {user.role === "student" ? (
                      <FotoPerfil foto={foto} alt={user.name} className="size-12 shrink-0 rounded-full object-cover ring-2 ring-theme/20" />
                    ) : (
                      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-teal-50 text-base font-bold text-theme ring-1 ring-theme/20">{iniciales(user.name)}</span>
                    )}
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-900">{user.name}</div>
                      <div className="truncate text-xs text-slate-500" title={user.email}>{user.email}</div>
                      <span className="mt-1 inline-block rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-theme">
                        {ROLE_LABEL[user.role] ?? user.role}
                      </span>
                    </div>
                  </div>
                  <nav className="mt-3 flex flex-col gap-0.5" role="none">
                    {menuFor(user.role).map((m) => <MenuItem key={m.label} {...m} />)}
                    {(user.role === "student" || user.role === "admin") && (
                      <a
                        href={PRACTICAS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        role="menuitem"
                        className="mt-1 flex items-center gap-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
                      >
                        <Icon name="doc" className="size-4 text-emerald-700" />
                        Prácticas F_AA_119 ↗
                      </a>
                    )}
                  </nav>
                  <form action={logoutAction} className="mt-3 border-t border-slate-100 pt-2">
                    <button role="menuitem" className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-rose-600 transition hover:bg-rose-50">
                      <Icon name="logout" className="size-4 text-rose-500" />
                      Cerrar sesión
                    </button>
                  </form>
                </UserMenu>
              </div>
            </div>
          ) : (
            <div className="flex shrink-0 gap-2">
              <LinkButton href="/login" variant="cancel" size="sm" className="rounded-full">
                Ingresar
              </LinkButton>
              <LinkButton href="/registro" size="sm" className="rounded-full">
                Crear cuenta
              </LinkButton>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
