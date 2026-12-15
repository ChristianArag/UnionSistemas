import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession, homeFor } from "@/lib/auth";
import { listJobs, adminStats } from "@/lib/data";
import { JobCard } from "@/components/JobCard";
import { LinkButton, Stat } from "@/components/ui";
import { DialHero } from "@/components/landing/DialHero";
import { Categorias } from "@/components/landing/Categorias";

export default function Home() {
  const user = getSession();
  if (user) redirect(homeFor(user.role));
  const jobs = listJobs().slice(0, 6);
  const { kpis } = adminStats();
  return (
    <div className="flex flex-col gap-12">
      <section className="relative left-1/2 -mt-8 flex min-h-[calc(100svh-4rem)] w-screen -translate-x-1/2 flex-col items-center justify-center gap-10 border-b border-[#E5E7EB] bg-white px-6 py-12 text-center text-[#1F2937]">
        <h1 className="sr-only">Conecta tu talento con las empresas que te buscan</h1>
        <DialHero />
        <div className="flex flex-col items-center gap-5">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/registro"
              className="inline-flex items-center gap-3 rounded-full bg-[#0F2C59] px-6 py-3 text-[15px] font-semibold text-white shadow-xs transition-colors hover:bg-[#1A3E75]"
            >
              Crear cuenta gratis
              <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#DAC0A3]">Estudiantes y empresas</span>
            </Link>
            <Link
              href="/empleos"
              className="inline-flex items-center rounded-full border border-[#CBD5E1] bg-white px-6 py-3 text-[15px] font-medium text-[#1F2937] transition-colors hover:border-[#0F2C59] hover:bg-[#EEF2F8] hover:text-[#0F2C59]"
            >
              Ver vacantes
            </Link>
          </div>
          <a href="#que-encuentras" className="text-xs font-semibold uppercase tracking-[0.25em] text-[#6B7280] transition-colors hover:text-[#0F2C59]">
            Desplázate para ver
          </a>
        </div>
      </section>

      <section id="conecta" className="scroll-mt-24 rounded-[12px] border border-[#E5E7EB] bg-white p-8 shadow-[0_1px_3px_rgba(0,0,0,0.05)] md:p-12">
        <h2 className="mt-2 text-2xl font-bold leading-tight text-[#0F2C59] md:text-[34px]">Conecta tu talento con las empresas que te buscan</h2>
        <p className="mt-4 max-w-3xl text-[0.95rem] leading-relaxed text-[#475569]">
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
        <h2 className="mb-4 text-[1.35rem] font-bold text-[#0F2C59]">¿Qué encuentras aquí?</h2>
        <Categorias />
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-[1.25rem] font-bold text-[#0F2C59]">Vacantes recientes</h2>
          <LinkButton href="/empleos" variant="link">Ver todas →</LinkButton>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {jobs.map((j) => <JobCard key={j.id} job={j} />)}
        </div>
      </section>
    </div>
  );
}
