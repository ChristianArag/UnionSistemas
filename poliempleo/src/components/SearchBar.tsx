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
      <form onSubmit={(e) => { e.preventDefault(); go(); }} className="flex w-full max-w-md items-center gap-1.5" role="search">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={canSeeStudents ? "Buscar vacantes, empresas o estudiantes…" : "Buscar vacantes o empresas…"}
          aria-label="Buscar" className="h-8 w-full min-w-0 rounded-[8px] border border-white/20 bg-white px-3 text-[0.85rem] text-[#1F2937] placeholder:text-[#6B7280] outline-none transition focus-visible:border-[#DAC0A3] focus-visible:shadow-[0_0_0_3px_rgba(255,255,255,0.20)]" />
        <button type="submit" className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[6px] bg-[#2563EB] px-3 text-xs font-semibold text-white transition hover:bg-[#1D4ED8]">
          <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
          Buscar
        </button>
      </form>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-[rgba(15,23,42,0.50)] p-4 pt-20 backdrop-blur-[4px]" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label="Filtros de búsqueda" onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-[16px] border border-[#E2E8F0] bg-white p-6 text-sm text-[#1F2937] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.25)]">
            <div className="mb-4 flex items-center justify-between border-b border-[#F1F5F9] pb-3">
              <h2 className="text-[1.05rem] font-bold text-[#0F2C59]">Filtros y etiquetas</h2>
              <button onClick={() => setOpen(false)} aria-label="Cerrar" className="grid size-7 place-items-center rounded-full text-[#6B7280] transition hover:bg-[#F3F4F6] hover:text-[#1F2937]">×</button>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="flex flex-col gap-1.5"><span className="text-[0.8rem] font-semibold text-[#1F2937]">Buscar en</span>
                <select value={cat} onChange={(e) => setCat(e.target.value)} className="h-9 rounded-[6px] border border-[#CBD5E1] bg-white px-2.5 text-sm outline-none focus:border-[#0F2C59] focus:shadow-[0_0_0_3px_rgba(15,44,89,0.10)]">
                  <option value="all">Todo</option><option value="jobs">Vacantes</option><option value="companies">Empresas</option>
                  {canSeeStudents ? <option value="students">Postulantes</option> : null}
                </select></label>
              <label className="flex flex-col gap-1.5"><span className="text-[0.8rem] font-semibold text-[#1F2937]">Modalidad</span>
                <select value={modality} onChange={(e) => setModality(e.target.value)} className="h-9 rounded-[6px] border border-[#CBD5E1] bg-white px-2.5 text-sm outline-none focus:border-[#0F2C59] focus:shadow-[0_0_0_3px_rgba(15,44,89,0.10)]">
                  <option value="">Cualquiera</option>{modalities.map((m) => <option key={m}>{m}</option>)}
                </select></label>
              <label className="flex flex-col gap-1.5"><span className="text-[0.8rem] font-semibold text-[#1F2937]">Carrera</span>
                <select value={career} onChange={(e) => setCareer(e.target.value)} className="h-9 rounded-[6px] border border-[#CBD5E1] bg-white px-2.5 text-sm outline-none focus:border-[#0F2C59] focus:shadow-[0_0_0_3px_rgba(15,44,89,0.10)]">
                  <option value="">Cualquiera</option>{careers.map((m) => <option key={m}>{m}</option>)}
                </select></label>
            </div>
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[0.8rem] font-semibold text-[#1F2937]">Etiquetas</span>
                <div className="flex overflow-hidden rounded-[6px] border border-[#CBD5E1] text-xs">
                  <button type="button" onClick={() => setMode("or")} className={`px-2.5 py-1 font-medium transition ${mode === "or" ? "bg-[#0F2C59] text-white" : "text-[#475569] hover:bg-[#F3F4F6]"}`}>Alguna (OR)</button>
                  <button type="button" onClick={() => setMode("and")} className={`px-2.5 py-1 font-medium transition ${mode === "and" ? "bg-[#0F2C59] text-white" : "text-[#475569] hover:bg-[#F3F4F6]"}`}>Todas (AND)</button>
                </div>
              </div>
              <input value={tagQ} onChange={(e) => setTagQ(e.target.value)} placeholder="Filtrar etiquetas…" className="mb-2 h-8 w-full rounded-[6px] border border-[#CBD5E1] px-2.5 text-sm outline-none focus-visible:border-[#0F2C59] focus-visible:shadow-[0_0_0_3px_rgba(15,44,89,0.10)]" />
              <div className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
                {tags.filter((t) => t.toLowerCase().includes(tagQ.toLowerCase())).map((t) => {
                  const on = sel.includes(t);
                  return (
                    <button type="button" key={t} onClick={() => setSel((s) => (on ? s.filter((x) => x !== t) : [...s, t]))}
                      className={`h-6 rounded-full border px-2.5 text-xs font-medium transition ${on ? "border-[#0F2C59] bg-[#0F2C59] text-white" : "border-[#CBD5E1] text-[#334155] hover:bg-[#F3F4F6]"}`}>{t}</button>
                  );
                })}
              </div>
            </div>
            <div className="mt-6 flex justify-between gap-2 border-t border-[#F1F5F9] pt-4">
              <button type="button" onClick={() => { setCat("all"); setModality(""); setCareer(""); setSel([]); setMode("or"); }} className="h-9 rounded-[6px] px-3 text-sm font-medium text-[#475569] transition hover:bg-[#F3F4F6] hover:text-[#1F2937]">Limpiar</button>
              <button type="button" onClick={go} className="h-9 rounded-[6px] bg-[#0F2C59] px-4 text-sm font-semibold text-white transition hover:bg-[#1A3E75]">Aplicar y buscar</button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
