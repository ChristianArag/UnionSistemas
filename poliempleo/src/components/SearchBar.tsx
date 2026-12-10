"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

interface Props { tags: string[]; careers: readonly string[]; modalities: readonly string[]; canSeeStudents: boolean }

/** Buscador global de la barra superior + ventana emergente de filtros y etiquetas. */
export function SearchBar({ tags, careers, modalities, canSeeStudents }: Props) {
  const router = useRouter();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [open, setOpen] = useState(false);
  const [cat, setCat] = useState(sp.get("cat") ?? "all");
  const [modality, setModality] = useState(sp.get("modality") ?? "");
  const [career, setCareer] = useState(sp.get("career") ?? "");
  const [sel, setSel] = useState<string[]>(sp.getAll("tag"));
  const [mode, setMode] = useState(sp.get("mode") ?? "or");
  const [tagQ, setTagQ] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = () => {
    const p = new URLSearchParams();
    if (q.trim()) p.set("q", q.trim());
    if (cat !== "all") p.set("cat", cat);
    if (modality) p.set("modality", modality);
    if (career) p.set("career", career);
    sel.forEach((t) => p.append("tag", t));
    if (sel.length > 1 && mode === "and") p.set("mode", "and");
    setOpen(false);
    router.push(`/buscar?${p.toString()}`);
  };
  const activeFilters = (cat !== "all" ? 1 : 0) + (modality ? 1 : 0) + (career ? 1 : 0) + sel.length;

  return (
    <>
      <form
        onSubmit={(e) => { e.preventDefault(); go(); }}
        className="flex w-full max-w-sm items-center gap-1 rounded-full border border-slate-200 bg-slate-50/90 p-1 shadow-2xs transition focus-within:border-theme focus-within:bg-white focus-within:ring-4 focus-within:ring-theme/10"
        role="search"
      >
        <div className="relative flex flex-1 items-center">
          <svg viewBox="0 0 24 24" className="pointer-events-none ml-2.5 size-4 shrink-0 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
          </svg>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={canSeeStudents ? "Buscar vacantes, talento…" : "Buscar vacantes o empresas…"}
            aria-label="Buscar"
            className="h-7 w-full min-w-0 bg-transparent px-2 text-xs text-slate-900 placeholder:text-slate-400 outline-none md:text-[13px]"
          />
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          title="Filtros avanzados"
          className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition ${
            activeFilters > 0
              ? "bg-teal-50 text-theme ring-1 ring-theme/25"
              : "text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
          }`}
        >
          <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M4 6h16M7 12h10M10 18h4" />
          </svg>
          <span className="hidden lg:inline">Filtros</span>
          {activeFilters > 0 ? (
            <span className="inline-flex size-4 items-center justify-center rounded-full bg-theme text-[10px] font-bold text-white">
              {activeFilters}
            </span>
          ) : null}
        </button>
        <button type="submit" className="inline-flex h-7 shrink-0 items-center rounded-full bg-theme px-3 text-xs font-semibold text-white transition hover:bg-theme-hover">
          Ir
        </button>
      </form>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/45 p-4 pt-20 backdrop-blur-xs" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label="Filtros de búsqueda" onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-900 shadow-2xl">
            <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Filtros y etiquetas</h2>
                <p className="text-xs text-slate-500">Combina categoría, modalidad, carrera y habilidades.</p>
              </div>
              <button onClick={() => setOpen(false)} aria-label="Cerrar" className="rounded-lg p-1.5 text-xl leading-none text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">×</button>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="flex flex-col gap-1.5"><span className="font-medium text-slate-700">Buscar en</span>
                <select value={cat} onChange={(e) => setCat(e.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-2.5 outline-none focus:border-theme">
                  <option value="all">Todo</option><option value="jobs">Vacantes</option><option value="companies">Empresas</option>
                  {canSeeStudents ? <option value="students">Postulantes</option> : null}
                </select></label>
              <label className="flex flex-col gap-1.5"><span className="font-medium text-slate-700">Modalidad</span>
                <select value={modality} onChange={(e) => setModality(e.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-2.5 outline-none focus:border-theme">
                  <option value="">Cualquiera</option>{modalities.map((m) => <option key={m}>{m}</option>)}
                </select></label>
              <label className="flex flex-col gap-1.5"><span className="font-medium text-slate-700">Carrera</span>
                <select value={career} onChange={(e) => setCareer(e.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-2.5 outline-none focus:border-theme">
                  <option value="">Cualquiera</option>{careers.map((m) => <option key={m}>{m}</option>)}
                </select></label>
            </div>
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-medium text-slate-700">Etiquetas ({sel.length} seleccionadas)</span>
                <div className="flex overflow-hidden rounded-lg border border-slate-200 text-xs">
                  <button type="button" onClick={() => setMode("or")} className={`px-2.5 py-1 font-medium ${mode === "or" ? "bg-theme text-white" : "text-slate-600 hover:bg-slate-50"}`}>Alguna (OR)</button>
                  <button type="button" onClick={() => setMode("and")} className={`px-2.5 py-1 font-medium ${mode === "and" ? "bg-theme text-white" : "text-slate-600 hover:bg-slate-50"}`}>Todas (AND)</button>
                </div>
              </div>
              <input value={tagQ} onChange={(e) => setTagQ(e.target.value)} placeholder="Filtrar etiquetas…" className="mb-3 h-9 w-full rounded-xl border border-slate-200 px-3 outline-none focus:border-theme" />
              <div className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto p-0.5">
                {tags.filter((t) => t.toLowerCase().includes(tagQ.toLowerCase())).map((t) => {
                  const on = sel.includes(t);
                  return (
                    <button type="button" key={t} onClick={() => setSel((s) => (on ? s.filter((x) => x !== t) : [...s, t]))}
                      className={`h-7 rounded-full border px-3 text-xs font-medium transition ${on ? "border-theme bg-theme text-white shadow-2xs" : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"}`}>{t}</button>
                  );
                })}
              </div>
            </div>
            <div className="mt-6 flex justify-between gap-2 border-t border-slate-100 pt-4">
              <button type="button" onClick={() => { setCat("all"); setModality(""); setCareer(""); setSel([]); setMode("or"); }} className="h-9 rounded-xl px-3.5 text-sm font-medium text-slate-600 hover:bg-slate-100">Limpiar</button>
              <button type="button" onClick={go} className="h-9 rounded-xl bg-theme px-5 text-sm font-semibold text-white shadow-xs hover:bg-theme-hover">Aplicar y buscar</button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
