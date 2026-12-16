import Link from "next/link";
import { getSession, homeFor } from "@/lib/auth";
import { listJobs, adminStats } from "@/lib/data";
import { JobCard } from "@/components/JobCard";
import { LinkButton, Stat } from "@/components/ui";
import { DialHero } from "@/components/landing/DialHero";

const ESTUDIANTE_ITEMS = [
  "Prácticas preprofesionales, pasantías y vinculación social.",
  "Vacantes ordenadas según la afinidad con tus habilidades.",
  "Currículum en formato Harvard, descargable en Word o PDF.",
  "Seguimiento del estado de tus postulaciones.",
];

const EMPRESA_ITEMS = [
  "Publicación de vacantes con etiquetas y carreras afines.",
  "Revisión de postulantes ordenados por afinidad.",
  "Gestión de candidatos durante el proceso de selección.",
  "Conexión con estudiantes y profesionales de la EPN.",
];

function CheckItem({ text }: { text: string }) {
  return (
    <li className="flex items-start gap-2.5 text-[0.9rem] text-[#475569]">
      <svg
        viewBox="0 0 20 20"
        className="mt-0.5 size-4 shrink-0 text-[#10B981]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M4.5 10.5l3.5 3.5 7.5-8" />
      </svg>
      <span>{text}</span>
    </li>
  );
}

export default function Home() {
  const user = getSession();
  const jobs = listJobs().slice(0, 6);
  const { kpis } = adminStats();
  return (
    <div className="flex flex-col gap-12">
      <section className="relative left-1/2 -mt-8 flex min-h-[calc(100svh-4rem)] w-screen -translate-x-1/2 flex-col items-center justify-center gap-10 border-b border-[#E5E7EB] bg-white px-6 py-12 text-center text-[#1F2937]">
        <h1 className="sr-only">Conecta tu talento con las empresas que te buscan</h1>
        <DialHero />
        <div className="flex flex-col items-center gap-5">
          <div className="flex flex-wrap items-center justify-center gap-3">
            {user ? (
              <Link
                href={homeFor(user.role)}
                className="inline-flex items-center gap-3 rounded-full bg-[#0F2C59] px-6 py-3 text-[15px] font-semibold text-white shadow-xs transition-colors hover:bg-[#1A3E75]"
              >
                Ir a mi panel
                <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#DAC0A3]">{user.name}</span>
              </Link>
            ) : (
              <Link
                href="/registro"
                className="inline-flex items-center gap-3 rounded-full bg-[#0F2C59] px-6 py-3 text-[15px] font-semibold text-white shadow-xs transition-colors hover:bg-[#1A3E75]"
              >
                Crear cuenta gratis
                <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#DAC0A3]">Estudiantes y empresas</span>
              </Link>
            )}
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

      <section id="que-encuentras" className="scroll-mt-24 flex flex-col gap-8">
        <p className="text-center text-xs font-semibold uppercase tracking-[0.26em] text-[#64748B]">
          Tu talento tiene futuro. Conéctalo.
        </p>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Box Estudiantes */}
          <div className="flex flex-col rounded-2xl border border-[#E2E8F0] bg-[#F4F7FB] p-7 shadow-[0_2px_10px_rgba(15,44,89,0.04)] md:p-9">
            <h2 className="text-2xl font-bold text-[#0F2C59]">Estudiantes</h2>
            <p className="mt-3 text-[0.95rem] leading-relaxed text-[#475569]">
              Convierte tus conocimientos en experiencia. Encuentra oportunidades acordes con tu perfil y construye tu trayectoria profesional.
            </p>
            <ul className="mt-5 flex flex-col gap-2.5">
              {ESTUDIANTE_ITEMS.map((item) => (
                <CheckItem key={item} text={item} />
              ))}
            </ul>
            <div className="mt-7 flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={user?.role === "student" ? "/estudiante/cv" : "/registro"}
                className="inline-flex items-center gap-2.5 rounded-full border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-medium text-[#1F2937] shadow-2xs transition hover:border-[#0F2C59] hover:text-[#0F2C59]"
              >
                <span className="grid size-6 place-items-center rounded-full bg-[#F59E0B] text-[11px] font-bold text-white">01</span>
                Crea tu perfil
              </Link>
              <Link
                href="/empleos"
                className="inline-flex items-center gap-2.5 rounded-full border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-medium text-[#1F2937] shadow-2xs transition hover:border-[#0F2C59] hover:text-[#0F2C59]"
              >
                <span className="grid size-6 place-items-center rounded-full bg-[#F59E0B] text-[11px] font-bold text-white">02</span>
                Ver vacantes
              </Link>
            </div>
          </div>

          {/* Box Empresas */}
          <div className="flex flex-col rounded-2xl border border-[#E2E8F0] bg-white p-7 shadow-[0_2px_10px_rgba(15,44,89,0.04)] md:p-9">
            <h2 className="text-2xl font-bold text-[#0F2C59]">Empresas</h2>
            <p className="mt-3 text-[0.95rem] leading-relaxed text-[#475569]">
              Encuentra el talento que tu organización necesita y gestiona tus procesos de selección desde un solo lugar.
            </p>
            <ul className="mt-5 flex flex-col gap-2.5">
              {EMPRESA_ITEMS.map((item) => (
                <CheckItem key={item} text={item} />
              ))}
            </ul>
            <div className="mt-7 flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={user?.role === "company" ? "/empresa" : "/registro"}
                className="inline-flex items-center gap-2.5 rounded-full bg-[#0A1F40] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#1A3E75]"
              >
                Crear cuenta gratis
                <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#CBD5E1]">Postulante y empresa</span>
              </Link>
              <Link
                href="/empleos"
                className="inline-flex items-center rounded-full border border-[#CBD5E1] bg-white px-5 py-2.5 text-sm font-medium text-[#1F2937] transition hover:border-[#0F2C59] hover:bg-[#EEF2F8] hover:text-[#0F2C59]"
              >
                Ver vacantes
              </Link>
            </div>
          </div>
        </div>

        <p className="text-center text-xs font-semibold uppercase tracking-[0.26em] text-[#64748B]">
          Simple. Cercano. Efectivo.
        </p>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Vacantes activas" value={kpis.activeJobs} />
          <Stat label="Empresas" value={kpis.companies} />
          <Stat label="Postulantes" value={kpis.students} hint={`${kpis.epn} EPN · ${kpis.external} externos`} />
          <Stat label="Contrataciones" value={kpis.selected} hint="candidatos seleccionados" />
        </div>
      </section>

      <section id="conecta" className="scroll-mt-24">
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
