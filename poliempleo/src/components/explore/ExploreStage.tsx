"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Job, Plazo } from "@/lib/data";
import { QUICK_OPTIONS, kindOf, rankJobs } from "@/lib/explore";
import { AffinityRing } from "@/components/ui";
import { FilterModal } from "./FilterModal";
import { JobRow } from "./JobRow";
import { FotoPerfil } from "./FotoPerfil";

interface Viewer { name: string; role: string }
interface Perfil { foto: string; headline: string; bio: string }
interface Props { jobs: Job[]; viewer: Viewer | null; cvPercent: number; cvMissing: string[]; perfil?: Perfil | null }

const QUICK = QUICK_OPTIONS.map((o) => o.label);
const KIND_DOT: Record<string, string> = {
  Tipo: "bg-theme",
  Modalidad: "bg-sky-500",
  Carrera: "bg-violet-500",
  Habilidad: "bg-amber-500",
};

function plazoTexto(p: Plazo) {
  if (p.unidad === "A") return "Abierta (sin fecha límite)";
  if (p.unidad === "C") return "Convocatoria cerrada";
  const n = parseInt(p.etiqueta, 10);
  const unidad = p.unidad === "H" ? "horas" : p.unidad === "S" ? "semanas" : "meses";
  return `Cierra en ${n} ${unidad}`;
}

export function ExploreStage({ jobs, viewer, cvPercent, cvMissing, perfil = null }: Props) {
  const router = useRouter();
  const fotoInput = useRef<HTMLInputElement>(null);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [errorFoto, setErrorFoto] = useState("");

  async function subirFoto(archivo: File) {
    setErrorFoto("");
    setSubiendoFoto(true);
    try {
      const body = new FormData();
      body.append("foto", archivo);
      const r = await fetch("/api/foto", { method: "POST", body });
      const datos = await r.json().catch(() => ({}));
      if (!r.ok) { setErrorFoto(datos.error ?? "No se pudo subir la foto."); return; }
      router.refresh();
    } catch {
      setErrorFoto("Sin conexión con el servidor. Intenta de nuevo.");
    } finally {
      setSubiendoFoto(false);
      if (fotoInput.current) fotoInput.current.value = "";
    }
  }

  const esEstudiante = viewer?.role === "student";
  const [nodes, setNodes] = useState<string[]>(QUICK);
  const [selected, setSelected] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<"relevancia" | "recientes">("relevancia");
  const [modalOpen, setModalOpen] = useState(false);
  const [activeJobId, setActiveJobId] = useState<number | null>(jobs[0]?.id ?? null);

  const ranked = useMemo(() => {
    let list = rankJobs(jobs, selected);
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(({ job }) =>
        [job.title, job.company_name, job.city, job.modality, job.job_type, job.description, ...job.tags, ...job.careers]
          .join(" ")
          .toLowerCase()
          .includes(q),
      );
    }
    if (sortBy === "recientes") {
      list = [...list].sort((a, b) => b.job.created_at.localeCompare(a.job.created_at));
    }
    return list;
  }, [jobs, selected, query, sortBy]);

  useEffect(() => {
    if (!ranked.length) {
      setActiveJobId(null);
      return;
    }
    if (!ranked.some((r) => r.job.id === activeJobId)) {
      setActiveJobId(ranked[0].job.id);
    }
  }, [ranked, activeJobId]);

  const activeEntry = useMemo(
    () => ranked.find((r) => r.job.id === activeJobId) ?? ranked[0] ?? null,
    [ranked, activeJobId],
  );

  const applyFilters = (sel: string[]) => {
    setNodes((n) => [...n, ...sel.filter((x) => !n.includes(x))]);
    setSelected(sel);
    setModalOpen(false);
  };

  const toggle = (label: string) =>
    setSelected((s) => (s.includes(label) ? s.filter((x) => x !== label) : [...s, label]));

  const removeNode = (label: string) => {
    setNodes((n) => n.filter((x) => x !== label));
    setSelected((s) => s.filter((x) => x !== label));
  };

  const clearAll = () => {
    setSelected([]);
    setQuery("");
  };

  const fotoActual = esEstudiante ? perfil?.foto ?? "" : "";
  const primerNombre = viewer ? viewer.name.split(" ")[0] : "Visitante";
  const hasFilters = selected.length > 0 || query.trim().length > 0;

  return (
    <section className="flex flex-col gap-5 text-slate-900">
      {/* Banner superior */}
      {esEstudiante ? (
        <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_24px_-10px_rgba(15,23,42,0.06)] md:p-6">
          <div aria-hidden className="pointer-events-none absolute right-0 top-0 h-full w-1/3 bg-gradient-to-l from-teal-50/70 to-transparent" />
          <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <FotoPerfil
                  key={fotoActual}
                  foto={fotoActual}
                  alt={`Foto de ${primerNombre}`}
                  className="size-16 rounded-full object-cover ring-2 ring-theme/25 md:size-20"
                />
                <input
                  ref={fotoInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) subirFoto(f); }}
                />
                <button
                  type="button"
                  aria-label="Actualizar foto"
                  title="Actualizar foto"
                  disabled={subiendoFoto}
                  onClick={() => fotoInput.current?.click()}
                  className="absolute -bottom-1 -right-1 grid size-7 place-items-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-xs transition hover:border-theme hover:text-theme disabled:opacity-50"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
                  </svg>
                </button>
              </div>
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-theme">
                  Panel de oportunidades
                </span>
                <h1 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900 md:text-2xl">
                  Hola, {primerNombre}
                </h1>
                <p className="truncate text-sm text-slate-500">
                  {perfil?.headline || "Completa tu perfil y etiquetas para calcular tu afinidad."}
                </p>
                {subiendoFoto || errorFoto ? (
                  <p role="status" className={`mt-1 text-xs ${errorFoto ? "text-rose-600" : "text-slate-500"}`}>
                    {errorFoto || "Subiendo foto..."}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 md:min-w-[340px]">
              <AffinityRing score={cvPercent} size={52} strokeWidth={5} />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-900">Tu CV Harvard</div>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {cvMissing.length ? `Pendiente: ${cvMissing.slice(0, 2).join(", ")}` : "¡Perfil listo para destacar!"}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Link
                    href="/estudiante/cv"
                    className="inline-flex h-7 items-center rounded-lg bg-theme px-3 text-xs font-semibold text-white hover:bg-theme-hover"
                  >
                    Editar CV
                  </Link>
                  <Link
                    href="/estudiante"
                    className="inline-flex h-7 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Postulaciones
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/80 pb-5">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-theme">Bolsa de empleo EPN</span>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 md:text-[30px]">
              Explorar vacantes y pasantías
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Selecciona una vacante para inspeccionar requisitos, habilidades y compatibilidad en tiempo real.
            </p>
          </div>
          {!viewer ? (
            <Link
              href="/login"
              className="inline-flex h-10 items-center rounded-xl bg-gradient-to-b from-[#12707c] to-[#0d535c] px-5 text-sm font-semibold text-white shadow-xs hover:from-[#157e8b] hover:to-[#0f5e68]"
            >
              Ingresar para ver tu afinidad
            </Link>
          ) : null}
        </div>
      )}

      {/* Barra horizontal de búsqueda y filtros */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
          <div className="relative flex-1">
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
            </svg>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar por cargo, empresa, ciudad o tecnología…"
              aria-label="Filtrar vacantes"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-theme focus:bg-white focus:ring-3 focus:ring-theme/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "relevancia" | "recientes")}
              aria-label="Ordenar por"
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 outline-none focus:border-theme"
            >
              <option value="relevancia">{esEstudiante ? "Orden: Mayor afinidad" : "Orden: Relevancia"}</option>
              <option value="recientes">Orden: Más recientes</option>
            </select>

            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-b from-[#12707c] to-[#0d535c] px-4 text-sm font-semibold text-white shadow-xs transition hover:from-[#157e8b] hover:to-[#0f5e68]"
            >
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d="M4 6h16M7 12h10M10 18h4" />
              </svg>
              Filtros y etiquetas
              {selected.length > 0 ? (
                <span className="inline-flex size-5 items-center justify-center rounded-full bg-white text-[11px] font-bold text-theme">
                  {selected.length}
                </span>
              ) : null}
            </button>

            {hasFilters ? (
              <button
                type="button"
                onClick={clearAll}
                className="inline-flex h-10 items-center rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                Limpiar
              </button>
            ) : null}
          </div>
        </div>

        {/* Chips rápidos */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Rápidos:</span>
          {nodes.map((label) => {
            const on = selected.includes(label);
            const kind = kindOf(label);
            const custom = !QUICK.includes(label);
            return (
              <span key={label} className="inline-flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => toggle(label)}
                  aria-pressed={on}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                    on
                      ? "border-theme bg-theme text-white shadow-2xs"
                      : "border-slate-200 bg-slate-50/80 text-slate-700 hover:border-theme/40 hover:bg-white"
                  }`}
                >
                  <span className={`size-1.5 shrink-0 rounded-full ${on ? "bg-white" : KIND_DOT[kind]}`} />
                  <span className="max-w-[11rem] truncate" title={label}>{label}</span>
                </button>
                {custom ? (
                  <button
                    type="button"
                    onClick={() => removeNode(label)}
                    aria-label={`Quitar ${label}`}
                    className="rounded-full px-1 text-xs text-slate-400 hover:text-slate-700"
                  >
                    ×
                  </button>
                ) : null}
              </span>
            );
          })}
          <span className="ml-auto text-xs font-medium text-slate-500">
            {ranked.length} vacante{ranked.length === 1 ? "" : "s"}
          </span>
        </div>
      </div>

      {/* Workspace Master-Detail */}
      {ranked.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <p className="text-base font-semibold text-slate-900">Sin vacantes con esas opciones</p>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            Prueba quitando alguno de los filtros activos o buscando otro término.
          </p>
          {hasFilters ? (
            <button
              type="button"
              onClick={clearAll}
              className="mt-4 inline-flex h-10 items-center rounded-xl bg-theme px-5 text-sm font-semibold text-white hover:bg-theme-hover"
            >
              Mostrar todas las vacantes
            </button>
          ) : null}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_410px]">
          {/* Lista izquierda */}
          <div className="flex min-w-0 flex-col gap-3">
            {ranked.map((r) => (
              <JobRow
                key={r.job.id}
                r={r}
                selectedCount={selected.length}
                active={activeEntry?.job.id === r.job.id}
                onSelect={() => setActiveJobId(r.job.id)}
              />
            ))}
          </div>

          {/* Inspector derecho (desktop sticky) */}
          {activeEntry ? (
            <aside className="hidden lg:block lg:sticky lg:top-20 lg:self-start">
              <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_14px_34px_-12px_rgba(15,23,42,0.1)]">
                <div className="border-b border-slate-100 bg-gradient-to-br from-slate-50/90 to-white p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white p-1.5 ring-1 ring-slate-200">
                        {activeEntry.job.company_logo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={activeEntry.job.company_logo} alt={activeEntry.job.company_name} className="size-full object-contain" />
                        ) : (
                          <span className="text-base font-bold text-slate-500">{activeEntry.job.company_name.charAt(0).toUpperCase()}</span>
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                          <Link href={`/empresas/${activeEntry.job.company_id}`} className="font-semibold text-slate-800 hover:text-theme hover:underline">
                            {activeEntry.job.company_name}
                          </Link>
                          {activeEntry.job.company_verified ? (
                            <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-theme">✓ Verificada</span>
                          ) : null}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {activeEntry.job.city} · {activeEntry.job.modality}
                        </div>
                      </div>
                    </div>
                    {activeEntry.job.match ? <AffinityRing score={activeEntry.job.match.score} size={48} strokeWidth={4.5} /> : null}
                  </div>

                  <h2 className="mt-4 text-xl font-extrabold leading-snug text-slate-900">{activeEntry.job.title}</h2>

                  <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">{activeEntry.job.job_type}</span>
                    <span className="rounded-full bg-teal-50 px-2.5 py-1 font-semibold text-theme">{activeEntry.job.salary}</span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">{plazoTexto(activeEntry.job.plazo)}</span>
                  </div>

                  <div className="mt-5 flex gap-2.5">
                    <Link
                      href={`/empleos/${activeEntry.job.id}`}
                      className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-gradient-to-b from-[#12707c] to-[#0d535c] px-4 text-sm font-semibold text-white shadow-xs transition hover:from-[#157e8b] hover:to-[#0f5e68]"
                    >
                      {activeEntry.job.my_status ? `Postulado (${activeEntry.job.my_status}) · Ver` : "Postularme y ver detalle →"}
                    </Link>
                  </div>
                </div>

                <div className="max-h-[54vh] space-y-5 overflow-y-auto p-6 text-sm leading-relaxed text-slate-700">
                  {activeEntry.job.match ? (
                    <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5">
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Compatibilidad</div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {activeEntry.job.match.matched.map((t) => (
                          <span key={t} className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                            ✓ {t}
                          </span>
                        ))}
                        {activeEntry.job.match.missing.slice(0, 4).map((t) => (
                          <span key={t} className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs text-slate-500">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : activeEntry.job.tags.length ? (
                    <div>
                      <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Etiquetas requeridas</div>
                      <div className="flex flex-wrap gap-1.5">
                        {activeEntry.job.tags.map((t) => (
                          <span key={t} className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs text-slate-700">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div>
                    <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">Descripción</div>
                    <p className="whitespace-pre-line text-slate-700">{activeEntry.job.description}</p>
                  </div>

                  {activeEntry.job.responsibilities ? (
                    <div>
                      <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">Responsabilidades</div>
                      <p className="whitespace-pre-line text-slate-700">{activeEntry.job.responsibilities}</p>
                    </div>
                  ) : null}

                  {activeEntry.job.requirements ? (
                    <div>
                      <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">Requisitos</div>
                      <p className="whitespace-pre-line text-slate-700">{activeEntry.job.requirements}</p>
                    </div>
                  ) : null}

                  {activeEntry.job.careers.length ? (
                    <div>
                      <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">Carreras afines</div>
                      <div className="flex flex-wrap gap-1.5">
                        {activeEntry.job.careers.map((c) => (
                          <span key={c} className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs text-slate-700">
                            {c}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            </aside>
          ) : null}
        </div>
      )}

      <FilterModal open={modalOpen} initial={selected} onClose={() => setModalOpen(false)} onApply={applyFilters} />
    </section>
  );
}
