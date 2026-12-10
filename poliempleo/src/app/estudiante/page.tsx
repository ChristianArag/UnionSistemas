import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getStudent, listJobs, studentApplications } from "@/lib/data";
import { APP_STATUSES } from "@/lib/catalog";
import { JobCard } from "@/components/JobCard";
import { HorizontalCarousel } from "@/components/explore/HorizontalCarousel";
import { ApplicationCard } from "@/components/ApplicationCard";
import { FotoPerfil } from "@/components/explore/FotoPerfil";
import { AffinityRing, Alert, Empty, LinkButton, Stat, daysSince, fmtDate } from "@/components/ui";

export const metadata = { title: "Inicio estudiante" };

/** Inicio del estudiante: resumen, sus postulaciones con filtro por estado y las vacantes recomendadas. */
export default function StudentHome({ searchParams }: { searchParams: { estado?: string } }) {
  const u = requireUser("student");
  const st = getStudent(u.id)!;
  const all = studentApplications(u.id);
  const estado = searchParams.estado;
  const apps = estado ? all.filter((a) => a.status === estado) : all;
  const jobs = listJobs({}, u.id).filter((j) => !j.my_status).sort((a, b) => (b.match?.score ?? 0) - (a.match?.score ?? 0));
  const cvAge = daysSince(st.cv_updated_at);
  const count = (s: string) => all.filter((a) => a.status === s).length;
  const completeness = [st.career, st.headline, st.bio, st.phone, st.tags.length >= 3, st.cv_updated_at].filter(Boolean).length;
  const completenessPct = Math.round((completeness / 6) * 100);

  return (
    <div className="flex flex-col gap-8">
      {/* Banner del estudiante */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-6 shadow-[0_10px_30px_-12px_rgba(15,23,42,0.08)] md:p-7">
        <div aria-hidden className="pointer-events-none absolute right-0 top-0 h-full w-1/3 bg-gradient-to-l from-teal-50/70 to-transparent" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <FotoPerfil
              foto={st.foto}
              alt={st.name}
              className="size-16 shrink-0 rounded-full object-cover ring-2 ring-theme/25 md:size-20"
            />
            <div className="min-w-0">
              <span className="inline-block rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-theme">
                {st.origin === "EPN" ? "Estudiante EPN" : st.institution}
              </span>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 md:text-[28px]">
                Hola, {st.name.split(" ")[0]}
              </h1>
              <p className="text-sm text-slate-600">{st.career || "Completa tu carrera en tu CV"}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-4 py-2.5">
              <AffinityRing score={completenessPct} size={46} strokeWidth={4.5} />
              <div>
                <div className="text-xs font-bold text-slate-900">Perfil completo</div>
                <div className="text-[11px] text-slate-500">{completeness}/6 apartados</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <LinkButton href="/estudiante/cv" variant="cancel">Editar mi CV</LinkButton>
              <LinkButton href="/empleos">Explorar vacantes</LinkButton>
            </div>
          </div>
        </div>
      </div>

      {cvAge > 30 ? (
        <Alert
          variant="theme"
          title={st.cv_updated_at ? "Recordatorio mensual: actualiza tu CV" : "Aún no tienes CV"}
          action={<LinkButton href="/estudiante/cv" size="sm">{st.cv_updated_at ? "Actualizar CV" : "Crear CV"}</LinkButton>}
        >
          {st.cv_updated_at
            ? `Última actualización hace ${cvAge} días (${fmtDate(st.cv_updated_at)}). Un CV reciente mejora tu afinidad con las vacantes.`
            : "Crea tu CV en formato Harvard o sube tu PDF para que detectemos tus habilidades."}
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Postulaciones" value={all.length} hint="Total enviadas" tone="teal" />
        <Stat label="En revisión" value={count("En revisión")} hint="Pendientes de respuesta" tone="indigo" />
        <Stat label="Entrevistas" value={count("Entrevista")} hint="Etapa activa" tone="amber" />
        <Stat label="Seleccionado" value={count("Seleccionado")} hint="Ofertas aceptadas" tone="emerald" />
      </div>

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Mis postulaciones</h2>
            <p className="text-xs text-slate-500">Sigue el avance de cada proceso en tiempo real.</p>
          </div>
          <div className="flex flex-wrap gap-1 rounded-full bg-slate-100 p-1 text-xs ring-1 ring-slate-200/70">
            {["", ...APP_STATUSES].map((s) => {
              const active = (estado ?? "") === s;
              return (
                <Link
                  key={s || "todas"}
                  href={s ? `/estudiante?estado=${encodeURIComponent(s)}` : "/estudiante"}
                  className={`rounded-full px-3 py-1.5 font-semibold transition ${
                    active ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {s || "Todas"} ({s ? count(s) : all.length})
                </Link>
              );
            })}
          </div>
        </div>

        {apps.length === 0 ? (
          <Empty title="Sin postulaciones" action={<LinkButton href="/empleos">Buscar vacantes</LinkButton>}>
            Cuando te postules a una vacante aparecerá aquí con su estado.
          </Empty>
        ) : (
          <div className="flex flex-col gap-4">
            {apps.map((a) => (
              <ApplicationCard key={a.id} a={a} />
            ))}
          </div>
        )}
      </section>

      <section className="min-w-0 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xs">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-theme">Según tu perfil y CV</span>
            <h2 className="text-xl font-bold text-slate-900">Recomendadas para ti</h2>
          </div>
          <span className="text-xs text-slate-500">{jobs.length} vacante{jobs.length === 1 ? "" : "s"} · desliza para ver más</span>
        </div>
        {jobs.length ? (
          <HorizontalCarousel>
            {jobs.map((j) => <JobCard key={j.id} job={j} showMatch />)}
          </HorizontalCarousel>
        ) : (
          <Empty title="No hay nuevas vacantes">Ya te postulaste a todas las vacantes activas. Vuelve pronto.</Empty>
        )}
      </section>
    </div>
  );
}
