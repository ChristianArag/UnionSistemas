import Link from "next/link";
import { getSession, homeFor } from "@/lib/auth";
import { listJobs, adminStats } from "@/lib/data";
import { VacantesCarousel } from "@/components/landing/VacantesCarousel";
import { LinkButton, Stat } from "@/components/ui";
import { DialHero } from "@/components/landing/DialHero";
import { Categorias } from "@/components/landing/Categorias";

export default function Home() {
  const user = getSession();
  const jobs = listJobs().slice(0, 12);
  const { kpis } = adminStats();
  return (
    <div className="flex flex-col gap-12">
      <section className="relative left-1/2 -mt-8 flex min-h-[calc(100svh-4rem)] w-screen -translate-x-1/2 flex-col items-center justify-center gap-10 bg-white px-6 py-12 text-center text-slate-900">
        <h1 className="sr-only">Conecta tu talento con las empresas que te buscan</h1>
        <DialHero />
        <div className="flex flex-col items-center gap-5">
          <div className="flex flex-wrap items-center justify-center gap-3">
            {user ? (
              <Link
                href={homeFor(user.role, user.admin_scope)}
                className="inline-flex items-center gap-3 rounded-full bg-theme px-6 py-3 text-[0.875rem] font-semibold text-white transition-colors hover:bg-theme-hover"
              >
                Ir a mi panel
                <span className="text-[11px] uppercase tracking-[0.12em] opacity-75">{user.name}</span>
              </Link>
            ) : (
              <Link
                href="/registro"
                className="inline-flex items-center gap-3 rounded-full bg-theme px-6 py-3 text-[0.875rem] font-semibold text-white transition-colors hover:bg-theme-hover"
              >
                Crear cuenta gratis
                <span className="text-[11px] uppercase tracking-[0.12em] opacity-75">Estudiantes y empresas</span>
              </Link>
            )}
            <Link
              href="/empleos"
              className="inline-flex items-center rounded-full border border-theme/40 px-6 py-3 text-[0.875rem] font-medium text-theme transition-colors hover:border-theme hover:bg-theme/5"
            >
              Ver vacantes
            </Link>
          </div>
          <a href="#que-encuentras" className="text-xs uppercase tracking-[0.25em] text-slate-500 hover:text-slate-900">
            Desplázate para ver
          </a>
        </div>
      </section>

      <section id="conecta" className="scroll-mt-24 rounded-2xl bg-white p-7 ring-1 ring-slate-200 md:p-10">
        <h2 className="mt-1 text-[1.35rem] font-bold leading-tight text-theme md:text-[1.6rem]">Conecta tu talento con las empresas que te buscan</h2>
        <p className="mt-3 max-w-3xl text-[0.875rem] leading-relaxed text-slate-600">
          Estudiantes, alumni y empresas encuentran en poliEmpleo las ventajas de la plataforma: prácticas preprofesionales,
          pasantías y vinculación social con su porcentaje de afinidad, y un CV en formato Harvard para los estudiantes y
          alumni, además de publicación de vacantes y filtros por etiquetas para las empresas. Crea tu perfil, publica vacantes
          y gestiona tu proceso de selección en un solo lugar.
        </p>
      </section>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Vacantes activas" value={kpis.activeJobs} />
        <Stat label="Empresas" value={kpis.companies} />
        <Stat label="Postulantes" value={kpis.students} hint={`${kpis.epn} EPN · ${kpis.external} externos`} />
        <Stat label="Contrataciones" value={kpis.selected} hint="candidatos seleccionados" />
      </section>

      <section id="que-encuentras" className="scroll-mt-24">
        <h2 className="mb-4 text-[1.35rem] font-bold text-theme">¿Qué encuentras aquí?</h2>
        <Categorias />
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-[1.35rem] font-bold text-theme">Vacantes recientes</h2>
          <LinkButton href="/empleos" variant="link">Ver todas →</LinkButton>
        </div>
        <VacantesCarousel jobs={jobs} />
      </section>
    </div>
  );
}
