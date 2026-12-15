import Link from "next/link";
import { getSession } from "@/lib/auth";
import { adminStats, listCompaniesWithLogos, listPostulantesForMarquee } from "@/lib/data";
import { getObservatorioData } from "@/lib/observatorioIntegrado";
import { Badge, Card, CardBody, Stat } from "@/components/ui";
import { MarqueePostulantes } from "@/components/home/MarqueePostulantes";
import { MarqueeEmpresas } from "@/components/login/MarqueeEmpresas";

export const metadata = {
  title: "Empresas y Aliados · poliEmpleo",
  description: "Publica vacantes, pasantías y prácticas preprofesionales para conectar con talento de la FIS-EPN.",
};

export default function EmpresaAccesoPage() {
  const user = getSession();
  const { kpis } = adminStats();
  const { practicas } = getObservatorioData();
  const postulantes = listPostulantesForMarquee();
  const empresas = listCompaniesWithLogos();

  return (
    <div className="flex flex-col gap-10">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0a1a26] via-[#0f2b38] to-[#145962] p-8 text-white shadow-lg md:p-11">
        <div className="relative z-10 max-w-3xl">
          <Badge variant="theme" className="mb-3 border-teal-300/30 bg-teal-400/15 text-teal-200">
            Empresas y Aliados · FIS EPN
          </Badge>
          <h1 className="text-2xl font-bold leading-tight tracking-tight md:text-3xl">
            Encuentra talento universitario y gestiona tus procesos de selección
          </h1>
          <p className="mt-3 text-[0.9rem] leading-relaxed text-slate-200">
            Publica vacantes de empleo, pasantías y prácticas preprofesionales, filtra postulantes por competencias y
            afinidad, y vincula tu organización a la red de convenios de la Facultad de Ingeniería de Sistemas.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {user?.role === "company" ? (
              <>
                <Link
                  href="/empresa"
                  className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-[0.875rem] font-semibold text-[#0a1a26] shadow-sm transition hover:bg-teal-50"
                >
                  Ir a mi panel de empresa
                </Link>
                <Link
                  href="/empresa/vacantes/nueva"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-5 py-2.5 text-[0.875rem] font-semibold text-white transition hover:bg-white/20"
                >
                  Publicar vacante
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login?marquesina=postulantes"
                  className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-[0.875rem] font-semibold text-[#0a1a26] shadow-sm transition hover:bg-teal-50"
                >
                  Ingresar como empresa
                </Link>
                <Link
                  href="/registro"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-5 py-2.5 text-[0.875rem] font-semibold text-white transition hover:bg-white/20"
                >
                  Registrar nueva empresa
                </Link>
              </>
            )}
            <Link
              href="/empleos"
              className="inline-flex items-center gap-2 rounded-lg border border-teal-300/40 bg-teal-500/15 px-4 py-2.5 text-[0.875rem] font-medium text-teal-100 transition hover:bg-teal-500/25"
            >
              Ver bolsa activa
            </Link>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Talento registrado" value={kpis.students} hint={`${kpis.epn} EPN · ${kpis.external} externos`} />
        <Stat label="Empresas activas" value={kpis.companies} hint="en la plataforma" />
        <Stat label="Convenios vigentes" value={practicas.totalConvenios} hint="DGIP + poliEmpleo" />
        <Stat label="Contrataciones" value={kpis.selected} hint="candidatos seleccionados" />
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardBody className="flex flex-col gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-theme">01 · Vacantes con afinidad</span>
            <h2 className="text-base font-semibold text-slate-900">Ranking automático de candidatos</h2>
            <p className="text-[0.85rem] text-slate-600">
              Define las etiquetas técnicas de cada puesto y recibe postulantes ordenados según su afinidad real y su CV Harvard.
            </p>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex flex-col gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-theme">02 · Seguimiento ágil</span>
            <h2 className="text-base font-semibold text-slate-900">Gestión completa del proceso</h2>
            <p className="text-[0.85rem] text-slate-600">
              Actualiza estados de postulación (revisión, entrevista, selección) y notifica automáticamente a los estudiantes.
            </p>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex flex-col gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-theme">03 · Convenios y Prácticas</span>
            <h2 className="text-base font-semibold text-slate-900">Vínculo directo con la FIS-EPN</h2>
            <p className="text-[0.85rem] text-slate-600">
              Las empresas con convenio vigente aparecen integradas en el catálogo institucional de prácticas preprofesionales.
            </p>
          </CardBody>
        </Card>
      </section>

      <MarqueePostulantes postulantes={postulantes} />
      <MarqueeEmpresas empresas={empresas} />
    </div>
  );
}
