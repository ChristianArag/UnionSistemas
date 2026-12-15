import type { CompanyLogo } from "@/lib/data";

export function MarqueeEmpresas({ empresas }: { empresas: CompanyLogo[] }) {
  if (!empresas.length) return null;
  // Se duplica la lista para que la animación se repita sin saltos.
  const pista = [...empresas, ...empresas];
  return (
    <section className="mx-auto mt-10 w-full max-w-4xl overflow-hidden">
      <h2 className="mb-4 text-center text-[1.1rem] font-bold text-[#0F2C59]">Estas empresas necesitan tu talento</h2>
      <div className="marquee-track flex w-max gap-4 py-1">
        {pista.map((e, i) => (
          <div key={`${e.id}-${i}`} className="flex w-60 shrink-0 items-center gap-3 rounded-[10px] border border-[#E5E7EB] bg-white p-3 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
            <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-[8px] bg-[#F8FAFC] text-sm font-bold text-[#64748B]">
              {e.logo ? <img src={e.logo} alt={`Logo de ${e.name}`} className="size-full object-contain" /> : e.name.charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-[#1F2937]">{e.name}</span>
              <span className="mt-1 flex items-center gap-1.5 text-xs text-[#6B7280]">
                <span className="rounded-full bg-[#E0F2FE] px-2 py-0.5 font-mono font-semibold tabular-nums text-[#0369A1]">{e.vacantes}</span>
                vacante{e.vacantes === 1 ? "" : "s"} activa{e.vacantes === 1 ? "" : "s"}
              </span>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
