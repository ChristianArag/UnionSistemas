import type { PostulanteCard } from "@/lib/data";

export function MarqueePostulantes({ postulantes }: { postulantes: PostulanteCard[] }) {
  if (!postulantes.length) return null;
  // Se duplica la lista para que la animación se repita sin saltos.
  const pista = [...postulantes, ...postulantes];
  return (
    <section className="w-full overflow-hidden">
      <h2 className="mb-4 text-[1.15rem] font-bold text-[#0F2C59]">Postulantes en PoliEmpleo</h2>
      <div className="marquee-track flex w-max gap-4 py-1">
        {pista.map((p, i) => (
          <div key={`${p.id}-${i}`} className="flex w-60 shrink-0 items-center gap-3 rounded-[10px] border border-[#E5E7EB] bg-white p-3 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
            <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full bg-[#EEF2F8] text-sm font-bold text-[#0F2C59]">
              {p.foto ? <img src={p.foto} alt={`Foto de ${p.name}`} className="size-full object-cover" /> : p.name.charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-[#1F2937]">{p.name}</span>
              <span className="block truncate text-xs text-[#6B7280]">{p.career || (p.origin === "EXTERNO" ? "Externo" : "Estudiante EPN")}</span>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
