import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession, homeFor } from "@/lib/auth";
import { listJobs, adminStats, listCompaniesWithLogos } from "@/lib/data";
import { JobCard } from "@/components/JobCard";
import { MarqueeEmpresas } from "@/components/login/MarqueeEmpresas";
import { AffinityRing, LinkButton, Stat } from "@/components/ui";

const QUICK_SEARCH = ["Python", "React", "SQL", "Ciencia de Datos", "Pasantía"];

const ROLES = [
  {
    href: "/postulante",
    badge: "Postulantes",
    title: "Estudiantes y Alumni",
    desc: "Vacantes ordenadas por afinidad y CV Harvard.",
  },
  {
    href: "/empresa-acceso",
    badge: "Empresas",
    title: "Sector Productivo",
    desc: "Publica ofertas y filtra candidatos por etapas.",
  },
  {
    href: "/admin-acceso",
    badge: "FIS · EPN",
    title: "Coordinación",
    desc: "Verifica aliados, analítica y observatorio.",
  },
];

export default function Home() {
  const user = getSession();
  if (user) redirect(homeFor(user.role));
  const jobs = listJobs().slice(0, 6);
  const { kpis } = adminStats();
  const empresas = listCompaniesWithLogos();

  return (
    <div className="flex flex-col gap-12">
      {/* Hero Editorial Asimétrico */}
      <section className="relative overflow-hidden rounded-[28px] border border-slate-200/90 bg-white p-7 shadow-[0_14px_44px_-16px_rgba(15,23,42,0.1)] md:p-12">
        <div aria-hidden className="bg-grid-subtle pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_55%,transparent_100%)]" />
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-teal-400/15 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 left-1/3 size-80 rounded-full bg-sky-400/15 blur-3xl" />

        <div className="relative grid items-center gap-10 lg:grid-cols-[1.15fr_0.95fr]">
          {/* Columna izquierda */}
          <div className="flex flex-col items-start gap-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-200/80 bg-teal-50/90 px-3.5 py-1 text-xs font-semibold text-theme">
              <span className="size-2 rounded-full bg-emerald-500" />
              Escuela Politécnica Nacional · Facultad de Ingeniería de Sistemas
            </span>

            <div>
              <h1 className="text-3xl font-extrabold leading-[1.12] tracking-tight text-slate-900 md:text-[46px]">
                Tu talento politécnico, conectado con{" "}
                <span className="bg-gradient-to-r from-[#0d535c] via-[#0f766e] to-[#0284c7] bg-clip-text text-transparent">
                  oportunidades reales
                </span>
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 md:text-[17px]">
                Encuentra pasantías, prácticas preprofesionales y empleos con cálculo automático de afinidad, constructor de CV en formato Harvard y seguimiento transparente.
              </p>
            </div>

            {/* Buscador elevado */}
            <div className="w-full max-w-xl">
              <form
                action="/buscar"
                method="get"
                className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.12)] sm:flex-row sm:items-center"
              >
                <div className="relative flex flex-1 items-center">
                  <svg viewBox="0 0 24 24" className="pointer-events-none ml-3 size-4.5 shrink-0 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                    <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
                  </svg>
                  <input
                    name="q"
                    placeholder="Cargo, tecnología, empresa o ciudad…"
                    aria-label="Buscar oportunidades"
                    className="h-11 w-full bg-transparent px-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-[#12707c] to-[#0d535c] px-6 text-sm font-semibold text-white shadow-xs transition hover:from-[#157e8b] hover:to-[#0f5e68]"
                >
                  Buscar vacantes
                </button>
              </form>

              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                <span className="font-medium text-slate-400">Populares:</span>
                {QUICK_SEARCH.map((term) => (
                  <Link
                    key={term}
                    href={`/buscar?q=${encodeURIComponent(term)}`}
                    className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-600 transition hover:border-theme/40 hover:bg-teal-50/70 hover:text-theme"
                  >
                    {term}
                  </Link>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <LinkButton href="/empleos" size="lg">
                Explorar todas las vacantes ({kpis.activeJobs})
              </LinkButton>
              <LinkButton href="/registro" variant="cancel" size="lg">
                Crear cuenta gratis
              </LinkButton>
            </div>
          </div>

          {/* Columna derecha: Vitrina visual de producto + Dock de acceso por rol */}
          <div className="flex flex-col gap-4">
            <div className="relative rounded-3xl border border-slate-200/90 bg-gradient-to-br from-slate-50 to-white p-5 shadow-[0_14px_32px_-14px_rgba(15,23,42,0.12)]">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    ✓ Empresa verificada
                  </span>
                  <div className="mt-1.5 text-base font-bold text-slate-900">Desarrollador Full Stack Jr.</div>
                  <div className="text-xs text-slate-500">Andes Software Lab · Quito · Híbrido</div>
                </div>
                <AffinityRing score={94} size={56} strokeWidth={5} />
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">✓ TypeScript</span>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">✓ React</span>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">✓ SQL</span>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs text-slate-500">Docker</span>
              </div>

              <div className="mt-4 flex items-center justify-between rounded-2xl border border-slate-200/80 bg-[#0b192c] px-4 py-3 text-white">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-teal-300">CV Formato Harvard</div>
                  <div className="text-xs text-slate-300">Editor en vivo · Exporta Word & PDF</div>
                </div>
                <span className="rounded-lg bg-white/10 px-2.5 py-1 font-mono text-xs font-semibold text-teal-200">
                  .DOCX / .PDF
                </span>
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              {ROLES.map((r) => (
                <Link
                  key={r.href}
                  href={r.href}
                  className="group rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs transition hover:-translate-y-0.5 hover:border-theme/40 hover:shadow-md"
                >
                  <span className="inline-block rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-theme">
                    {r.badge}
                  </span>
                  <div className="mt-1.5 text-sm font-bold text-slate-900 group-hover:text-theme">{r.title}</div>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{r.desc}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Marquesina de empresas aliadas */}
      {empresas.length > 0 ? <MarqueeEmpresas empresas={empresas} /> : null}

      {/* 4 Tarjetas KPI */}
      <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat
          label="Vacantes activas"
          value={kpis.activeJobs}
          hint={`${kpis.totalJobs} publicadas en total`}
          tone="teal"
          icon={
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
              <rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
          }
        />
        <Stat
          label="Empresas aliadas"
          value={kpis.companies}
          hint="Organizaciones registradas"
          tone="indigo"
          icon={
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
              <path d="M4 21V5a1 1 0 0 1 1-1h8v17M13 9h6a1 1 0 0 1 1 1v11M3 21h18" />
            </svg>
          }
        />
        <Stat
          label="Postulantes"
          value={kpis.students}
          hint={`${kpis.epn} EPN · ${kpis.external} externos`}
          tone="amber"
          icon={
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
              <circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 11a3 3 0 1 0 0-6M18 14c2 .6 3 2.6 3 6" />
            </svg>
          }
        />
        <Stat
          label="Seleccionados"
          value={kpis.selected}
          hint="Procesos exitosos"
          tone="emerald"
          icon={
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
              <circle cx="12" cy="12" r="9" /><path d="M8.5 12.5l2.5 2.5 4.5-5" />
            </svg>
          }
        />
      </section>

      {/* Bento Grid de Capacidades */}
      <section id="conecta" className="scroll-mt-24">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-theme">Diseñado para tu carrera</span>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 md:text-3xl">
              Todo tu proceso de empleabilidad en un solo lugar
            </h2>
          </div>
          <LinkButton href="/registro" variant="cancel" size="sm">Crear cuenta →</LinkButton>
        </div>

        <div className="grid gap-4 lg:grid-cols-12">
          {/* Card 1: Afinidad */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xs lg:col-span-7">
            <span className="inline-block rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-theme">Motor de afinidad</span>
            <h3 className="mt-3 text-xl font-bold text-slate-900">Descubre al instante qué vacantes encajan contigo</h3>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-600">
              Cruza automáticamente tus etiquetas, carrera afín y contenido del CV contra cada oferta, mostrando exactamente qué competencias cumples y cuáles reforzar.
            </p>
            <div className="mt-5 grid gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-4 sm:grid-cols-2">
              <div className="flex items-center gap-3">
                <AffinityRing score={88} size={48} />
                <div>
                  <div className="text-xs font-bold text-slate-900">Alta afinidad</div>
                  <div className="text-[11px] text-slate-500">4 de 5 habilidades coinciden</div>
                </div>
              </div>
              <div className="flex flex-col justify-center gap-1.5">
                <div className="flex justify-between text-[11px] font-medium text-slate-600">
                  <span>Coincidencia técnica</span>
                  <span>88%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full w-[88%] rounded-full bg-emerald-500" />
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Estudio CV Harvard */}
          <div className="flex flex-col justify-between rounded-3xl bg-gradient-to-br from-[#0b192c] to-[#113d4a] p-6 text-white shadow-md lg:col-span-5">
            <div>
              <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-teal-200">Estudio de CV</span>
              <h3 className="mt-3 text-xl font-bold">Currículum formato Harvard con lectura de PDF</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                Edita directo sobre la hoja con vista previa en vivo, importa datos desde un PDF existente y exporta a Word o PDF limpio.
              </p>
            </div>
            <div className="mt-5 rounded-2xl border border-white/15 bg-white/95 p-4 text-slate-900">
              <div className="font-garamond text-center text-sm font-bold tracking-wide">CAMILA ANDRADE RIVAS</div>
              <div className="mt-1 border-b border-slate-900 pb-0.5 font-garamond text-[10px] font-bold uppercase tracking-widest">Educación & Experiencia</div>
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-600">
                <span>Escuela Politécnica Nacional</span>
                <span className="rounded bg-teal-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-theme">Word · PDF</span>
              </div>
            </div>
          </div>

          {/* Card 3: Seguimiento */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xs lg:col-span-4">
            <h3 className="text-lg font-bold text-slate-900">Seguimiento en 4 etapas</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Visualiza tu avance paso a paso y recibe notificaciones cuando una empresa cambie tu estado.
            </p>
            <div className="mt-4 flex items-center gap-1.5 text-[11px] font-semibold">
              <span className="rounded-full bg-theme px-2.5 py-1 text-white">1. Revisión</span>
              <span className="h-0.5 w-3 bg-theme" />
              <span className="rounded-full bg-theme px-2.5 py-1 text-white">2. Entrevista</span>
              <span className="h-0.5 w-3 bg-slate-200" />
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-500">3. Selección</span>
            </div>
          </div>

          {/* Card 4: Empresas verificadas */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xs lg:col-span-4">
            <h3 className="text-lg font-bold text-slate-900">Empresas verificadas</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              La coordinación valida el RUC y gestiona convenios para ofrecer convocatorias confiables y tablero Kanban por vacante.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              ✓ Sello de verificación institucional
            </div>
          </div>

          {/* Card 5: Prácticas F_AA_119 */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xs lg:col-span-4">
            <h3 className="text-lg font-bold text-slate-900">Conectado con Prácticas F_AA_119</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Cuentas institucionales y convenios vigentes sincronizados en la misma base de datos con el sistema de informes de prácticas.
            </p>
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
              <span className="size-2 rounded-full bg-emerald-500" />
              Base unificada EPN
            </div>
          </div>
        </div>
      </section>

      {/* Vacantes recientes */}
      <section>
        <div className="mb-5 flex items-end justify-between gap-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-theme">Convocatorias abiertas</span>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">Vacantes recientes</h2>
          </div>
          <LinkButton href="/empleos" variant="cancel" size="sm">Ver todas ({kpis.activeJobs}) →</LinkButton>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {jobs.map((j) => <JobCard key={j.id} job={j} />)}
        </div>
      </section>
    </div>
  );
}
