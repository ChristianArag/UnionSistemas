"use client";
import { useMemo, useState } from "react";

/** Selector de etiquetas: catálogo por categoría, búsqueda y etiquetas personalizadas.
 *  Envía el valor como un input oculto "tags" con las etiquetas separadas por "|".
 *  Solo muestra el estado toggle en azul directamente en la lista (sin caja duplicada arriba). */
export function TagPicker({ catalog, initial = [], name = "tags", max = 30, full = false }: { catalog: Record<string, string[]>; initial?: string[]; name?: string; max?: number; full?: boolean }) {
  const [selected, setSelected] = useState<string[]>(initial);
  const [q, setQ] = useState("");
  const toggle = (t: string) =>
    setSelected((s) => (s.some((x) => x.toLowerCase() === t.toLowerCase()) ? s.filter((x) => x.toLowerCase() !== t.toLowerCase()) : s.length >= max ? s : [...s, t]));
  const filtered = useMemo(() => {
    const out: [string, string[]][] = [];
    for (const [cat, list] of Object.entries(catalog)) {
      const l = list.filter((t) => t.toLowerCase().includes(q.toLowerCase()));
      if (l.length) out.push([cat, l]);
    }
    const catalogLower = Object.values(catalog).flat().map((t) => t.toLowerCase());
    const custom = selected.filter((t) => !catalogLower.includes(t.toLowerCase()) && t.toLowerCase().includes(q.toLowerCase()));
    if (custom.length) out.push(["Personalizadas", custom]);
    return out;
  }, [catalog, q, selected]);
  const canAdd = q.trim().length > 1 && !Object.values(catalog).flat().concat(selected).some((t) => t.toLowerCase() === q.trim().toLowerCase());
  const isOn = (t: string) => selected.some((x) => x.toLowerCase() === t.toLowerCase());
  return (
    <div className="flex flex-col gap-3">
      <input type="hidden" name={name} value={selected.join("|")} />
      <div className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar o crear etiqueta…"
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (canAdd) { toggle(q.trim()); setQ(""); } } }}
          className="h-8 w-full rounded-[6px] border border-[#CBD5E1] bg-white px-2.5 text-sm outline-none transition focus-visible:border-[#0F2C59] focus-visible:shadow-[0_0_0_3px_rgba(15,44,89,0.10)]" />
        {canAdd ? (
          <button type="button" onClick={() => { toggle(q.trim()); setQ(""); }} className="h-8 shrink-0 rounded-[6px] border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F2C59] transition hover:bg-[#EEF2F8]">
            + Crear «{q.trim()}»
          </button>
        ) : null}
      </div>
      <div className={`flex flex-col gap-3 overflow-y-auto pr-1 ${full ? "h-[65vh] min-h-[420px]" : "max-h-64"}`}>
        {filtered.map(([cat, list]) => (
          <div key={cat}>
            <div className="mb-1.5 text-[0.7rem] font-bold uppercase tracking-[0.05em] text-[#6B7280]">{cat}</div>
            <div className="flex flex-wrap gap-1.5">
              {list.map((t) => {
                const on = isOn(t);
                return (
                  <button type="button" key={t} aria-pressed={on} onClick={() => toggle(t)}
                    className={`h-6 rounded-full border px-2.5 text-xs font-medium transition-colors ${on ? "border-[#0F2C59] bg-[#0F2C59] font-semibold text-white hover:bg-[#1A3E75]" : "border-[#CBD5E1] bg-white text-[#334155] hover:border-[#0F2C59] hover:bg-[#EEF2F8]"}`}>
                    {t}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
