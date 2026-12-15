import Link from "next/link";
import { getSession } from "@/lib/auth";
import { adminStats, listCompaniesWithLogos } from "@/lib/data";
import { Badge, Card, CardBody, Stat } from "@/components/ui";
import { MarqueeEmpresas } from "@/components/login/MarqueeEmpresas";

export const metadata = {
  title: "Postulantes · poliEmpleo",
  description: "Explora vacantes, prácticas preprofesionales, pasantías y gestiona tu CV Harvard en la FIS-EPN.",
};

const PRACTICAS_URL = process.env.NEXT_PUBLIC_PRACTICAS_URL || "http://localhost:3002";

export default function PostulantePage() {
  const user = getSession();
  const { kpis } = adminStats();
  const empresas = listCompaniesWithLogos();

  return (
    <div className="flex flex-col gap-10">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0a1a26] via-[#0f2b38] to-[#145962] p-8 text-white shadow-lg md:p-11">
        <div className="relative z-10 max-w-3xl">
          <Badge variant="theme" className="mb-3 border-teal-300/30 bg-teal-400/15 text-teal-200">
            Portal de Postulantes · FIS EPN
          </Badge>
          <h1 className="text-2xl font-bold leading-tight tracking-tight md:text-3xl">
            Impulsa tu carrera profesional y tus prácticas preprofesionales
          </h1>
          <p className="mt-3 text-[0.9rem] leading-relaxed text-slate-200">
            Conecta con empresas aliadas, calcula tu porcentaje de afinidad por competencias, genera tu hoja de vida en
            formato Harvard y da seguimiento a tus postulaciones e informes de prácticas en un solo ecosistema.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/empleos"
              className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-[0.875rem] font-semibold text-[#0a1a26] shadow-sm transition hover:bg-teal-50"
            >
              Explorar vacantes
            </Link>
            {user?.role === "student" ? (
              <Link
                href="/estudiante/cv"
                className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-5 py-2.5 text-[0.875rem] font-semibold text-white transition hover:bg-white/20"
              >
                Mi HV formato Harvard
              </Link>
            ) : (
              <Link
                href="/login?marquesina=empresas"
                className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-5 py-2.5 text-[0.875rem] font-semibold text-white transition hover:bg-white/20"
              >
                Ingresar como postulante
              </Link>
            )}
            <a
              href={PRACTICAS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-teal-300/40 bg-teal-500/15 px-4 py-2.5 text-[0.875rem] font-medium text-teal-100 transition hover:bg-teal-500/25"
            >
              Prácticas F_AA_119 ↗
            </a>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Vacantes activas" value={kpis.activeJobs} hint={`${kpis.totalJobs} publicadas`} />
        <Stat label="Empresas aliadas" value={kpis.companies} hint="buscando talento" />
        <Stat label="Postulantes" value={kpis.students} hint={`${kpis.epn} EPN · ${kpis.external} externos`} />
        <Stat label="Seleccionados" value={kpis.selected} hint="colocaciones exitosas" />
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardBody className="flex flex-col gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-theme">01 · Afinidad inteligente</span>
            <h2 className="text-base font-semibold text-slate-900">Emparejamiento por etiquetas</h2>
            <p className="text-[0.85rem] text-slate-600">
              Cada vacante calcula automáticamente qué porcentaje de habilidades técnicas y blandas coincide con tu perfil.
            </p>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex flex-col gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-theme">02 · Hoja de Vida Harvard</span>
            <h2 className="text-base font-semibold text-slate-900">CV listo para imprimir o compartir</h2>
            <p className="text-[0.85rem] text-slate-600">
              Edita tu formación, experiencia y proyectos directamente sobre la plantilla Harvard estandarizada.
            </p>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex flex-col gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-theme">03 · Integración F_AA_119</span>
            <h2 className="text-base font-semibold text-slate-900">Prácticas preprofesionales conectadas</h2>
            <p className="text-[0.85rem] text-slate-600">
              Tu cuenta institucional está sincronizada con el sistema de informes de prácticas preprofesionales de la FIS.
            </p>
          </CardBody>
        </Card>
      </section>

      <MarqueeEmpresas empresas={empresas} />
    </div>
  );
}
