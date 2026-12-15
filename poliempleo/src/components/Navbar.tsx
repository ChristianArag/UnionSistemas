import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { getSession, homeFor } from "@/lib/auth";
import { unreadCount, allTagNames, getStudent } from "@/lib/data";
import { CAREERS, MODALITIES } from "@/lib/catalog";
import { logoutAction } from "@/app/actions";
import { FotoPerfil } from "@/components/explore/FotoPerfil";
import { UserMenu } from "./UserMenu";
import { PortalLink } from "./PortalLink";
import { SearchBar } from "./SearchBar";
import { Avatar, Badge } from "./ui";

const PRACTICAS_SSO_HREF = "/api/sso/to-practicas";

const LINKS: Record<string, { href: string; label: string }[]> = {
  guest: [{ href: "/empleos", label: "Buscar empleo" }],
  student: [
    { href: "/empleos", label: "Buscar empleo" },
  ],
  company: [
    { href: "/empresa", label: "Panel" },
    { href: "/empresa/vacantes/nueva", label: "Publicar vacante" },
    { href: "/empleos", label: "Buscar empleo" },
    { href: "/empresa/perfil", label: "Perfil" },
  ],
  admin: [
    { href: "/admin", label: "Analítica" },
    { href: "/admin/usuarios", label: "Usuarios" },
    { href: "/admin/vacantes", label: "Vacantes" },
    { href: "/admin/postulaciones", label: "Postulaciones" },
    { href: "/admin/reportes", label: "Reportes" },
    { href: "/admin/retos", label: "Retos" },
    { href: "/admin/aliados", label: "Aliados" },
    { href: "/admin/atenciones", label: "Consultorio" },
    { href: "/admin/datos", label: "Datos" },
    { href: "/empleos", label: "Buscar empleo" },
  ],
};

type IconName = "home" | "doc" | "check" | "megaphone" | "gear" | "logout" | "mail" | "bell";

function Icon({ name, className = "size-[18px]" }: { name: IconName; className?: string }) {
  const base = { viewBox: "0 0 24 24", className, fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (name) {
    case "home":
      return <svg {...base}><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /></svg>;
    case "doc":
      return <svg {...base}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></svg>;
    case "check":
      return <svg {...base}><circle cx="12" cy="12" r="9" /><path d="M8.5 12.5l2.5 2.5 4.5-5" /></svg>;
    case "megaphone":
      return <svg {...base}><path d="M3 10v4h4l9 4V6L7 10z" /><path d="M19 9a3 3 0 0 1 0 6" /></svg>;
    case "gear":
      return <svg {...base}><circle cx="12" cy="12" r="3" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" /></svg>;
    case "logout":
      return <svg {...base}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>;
    case "mail":
      return <svg {...base}><rect width="20" height="16" x="2" y="4" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" /></svg>;
    case "bell":
      return <svg {...base}><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>;
  }
}

function MenuItem({ href, label, icon }: { href: string; label: string; icon: IconName }) {
  return (
    <Link href={href} role="menuitem" className="flex items-center gap-2.5 rounded-[7px] px-3 py-2 text-[0.85rem] font-medium text-[#6B7280] transition-colors duration-150 hover:bg-[#F3F4F6] hover:text-[#1F2937]">
      <Icon name={icon} className="size-4 text-[#6B7280]" />
      {label}
    </Link>
  );
}

/** Opciones del menú de usuario según el rol (antes estaban en la cabecera). */
function menuFor(role: string): { href: string; label: string; icon: IconName }[] {
  const inicio = { href: homeFor(role as "student" | "company" | "admin"), label: "Inicio", icon: "home" as const };
  const buscar = { href: "/empleos", label: "Buscar empleo", icon: "check" as const };
  const ajustes = { href: "/notificaciones", label: "Ajustes de notificaciones y alertas", icon: "megaphone" as const };
  if (role === "student") return [inicio, { href: "/estudiante/cv", label: "Mi HV", icon: "doc" }, buscar, ajustes, { href: "/estudiante/perfil", label: "Mi cuenta", icon: "gear" }];
  if (role === "company") return [inicio, { href: "/empresa/vacantes/nueva", label: "Publicar vacante", icon: "doc" }, buscar, ajustes, { href: "/empresa/perfil", label: "Mi cuenta", icon: "gear" }];
  const adminPages = LINKS.admin.filter((l) => !["/admin", "/empleos"].includes(l.href)).map((l) => ({ href: l.href, label: l.label, icon: "doc" as const }));
  return [inicio, ...adminPages, buscar, ajustes];
}

function roleBadgeInfo(role: string): { label: string; variant: "success" | "info" | "warning" } {
  if (role === "admin") return { label: "Administración", variant: "warning" };
  if (role === "company") return { label: "Empresa", variant: "info" };
  return { label: "Postulante", variant: "success" };
}

export function Logo() {
  return (
    <Link href="/" className="group flex items-center gap-2.5 text-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo-poli.png"
        alt="Escuela Politécnica Nacional"
        className="h-8 w-auto shrink-0 object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)] transition-transform group-hover:scale-[1.03] md:h-9"
      />
      <span className="flex flex-col">
        <span className="text-[0.95rem] font-bold uppercase leading-[1.2] tracking-[0.4px] text-white">
          Poli<span className="text-[#DAC0A3]">Empleo</span>
        </span>
        <span className="hidden text-[0.72rem] font-normal leading-none text-white/75 sm:block">
          EPN · Facultad de Ingeniería en Sistemas
        </span>
      </span>
    </Link>
  );
}

function iniciales(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
}

export function Navbar() {
  const user = getSession();
  const links = LINKS[user?.role ?? "guest"];
  const unread = user ? unreadCount(user.id) : 0;
  const foto = user?.role === "student" ? getStudent(user.id)?.foto ?? "" : "";
  const trigger: ReactNode = user?.role === "student"
    ? <FotoPerfil foto={foto} alt={user.name} className="size-9 rounded-full object-cover" />
    : <Avatar name={user?.name ?? ""} />;
  const roleInfo = user ? roleBadgeInfo(user.role) : null;

  return (
    <header className="epn-header sticky top-0 z-50 text-white">
      <div className="mx-auto flex min-h-[56px] max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-2 md:min-h-[64px]">
        <Logo />
        <nav className="flex flex-wrap items-center gap-1.5 text-sm">
          {!user && links.map((l) => (
            <Link key={l.href + l.label} href={l.href} className="rounded-[6px] px-2.5 py-1.5 text-[0.85rem] font-medium text-white/85 transition hover:bg-white/12 hover:text-[#DAC0A3]">{l.label}</Link>
          ))}
          <PortalLink
            clearSession={Boolean(user)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border border-[#DAC0A3]/55 bg-[#DAC0A3]/16 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#DAC0A3] hover:bg-[#DAC0A3]/28 hover:text-[#DAC0A3] disabled:cursor-wait disabled:opacity-70"
          />
          <a
            href={PRACTICAS_SSO_HREF}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-white/25 bg-white/12 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 hover:text-[#DAC0A3]"
          >
            Prácticas F_AA_119 ↗
          </a>
        </nav>
        <div className="ml-auto flex flex-1 items-center justify-end gap-2.5">
          <Suspense fallback={null}>
            <SearchBar tags={allTagNames()} careers={CAREERS} modalities={MODALITIES} canSeeStudents={user?.role === "company" || user?.role === "admin"} />
          </Suspense>
          {user ? (
            <div className="flex items-center gap-1">
              {/* Mensajes: aún no existe la función; el icono queda visible como lugar reservado. */}
              <span title="Mensajes (próximamente)" aria-label="Mensajes (próximamente)" className="inline-flex size-9 items-center justify-center rounded-full text-white/80">
                <Icon name="mail" />
              </span>
              <Link href="/notificaciones" className="relative inline-flex size-9 items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 hover:text-[#DAC0A3]" aria-label={`Notificaciones (${unread} sin leer)`}>
                <Icon name="bell" />
                {unread ? <span className="absolute right-0.5 top-0.5 min-w-4 rounded-full bg-[#EF4444] px-1 text-center font-mono text-[10px] font-bold leading-4 text-white">{unread}</span> : null}
              </Link>
              <div className="ml-1.5">
                <UserMenu trigger={trigger}>
                  <div className="flex items-center gap-3.5 pr-6">
                    {user.role === "student" ? (
                      <FotoPerfil foto={foto} alt={user.name} className="size-13 shrink-0 rounded-full object-cover ring-1 ring-[#E2E8F0]" />
                    ) : (
                      <span className="grid size-13 shrink-0 place-items-center rounded-full bg-[#EEF2F8] text-base font-bold text-[#0F2C59] ring-1 ring-[#0F2C59]/15">{iniciales(user.name)}</span>
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-[#0F2C59]">{user.name}</div>
                      <div className="truncate text-xs text-[#6B7280]" title={user.email}>{user.email}</div>
                      {roleInfo ? (
                        <div className="mt-1">
                          <Badge variant={roleInfo.variant === "info" ? "theme" : roleInfo.variant} className="uppercase tracking-[0.03em]">
                            {roleInfo.label}
                          </Badge>
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <nav className="mt-4 flex flex-col gap-0.5 border-t border-[#F1F5F9] pt-3" role="none">
                    {menuFor(user.role).map((m) => <MenuItem key={m.label} {...m} />)}
                    {(user.role === "student" || user.role === "admin") && (
                      <a
                        href={PRACTICAS_SSO_HREF}
                        target="_blank"
                        rel="noopener noreferrer"
                        role="menuitem"
                        className="mt-1 flex items-center gap-2.5 rounded-[7px] bg-[#EEF2F8] px-3 py-2 text-[0.85rem] font-semibold text-[#0F2C59] transition hover:bg-[#E0EAFF]"
                      >
                        <Icon name="doc" className="size-4 text-[#0F2C59]" />
                        Prácticas F_AA_119 ↗
                      </a>
                    )}
                  </nav>
                  <div className="mt-2 flex flex-col gap-1 border-t border-[#E5E7EB] pt-2">
                    <PortalLink
                      clearSession
                      role="menuitem"
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-[7px] px-3 py-2 text-left text-[0.85rem] font-medium text-[#0F2C59] transition hover:bg-[#EEF2F8] disabled:cursor-wait disabled:opacity-70"
                    >
                      <svg viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M19 12H5" />
                        <path d="m12 19-7-7 7-7" />
                      </svg>
                      Cambiar perfil (Portal inicial)
                    </PortalLink>
                    <form action={logoutAction}>
                      <button role="menuitem" className="flex w-full items-center gap-2.5 rounded-[7px] px-3 py-2 text-left text-[0.85rem] font-medium text-[#6B7280] transition hover:bg-[#FEF2F2] hover:text-[#991B1B]">
                        <Icon name="logout" className="size-4" />
                        Cerrar Sesión
                      </button>
                    </form>
                  </div>
                </UserMenu>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/login" className="inline-flex h-8 items-center justify-center rounded-[6px] border border-white/30 bg-white/12 px-3 text-[0.82rem] font-semibold text-white transition hover:bg-white/20 hover:text-[#DAC0A3]">
                Ingresar
              </Link>
              <Link href="/registro" className="inline-flex h-8 items-center justify-center rounded-[6px] bg-white px-3 text-[0.82rem] font-semibold text-[#0F2C59] shadow-xs transition hover:bg-[#EEF2F8]">
                Crear cuenta
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
