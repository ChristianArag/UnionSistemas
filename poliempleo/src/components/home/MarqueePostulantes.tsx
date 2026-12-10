import type { PostulanteCard } from "@/lib/data";
import { FotoPerfil } from "@/components/explore/FotoPerfil";

export function MarqueePostulantes({ postulantes }: { postulantes: PostulanteCard[] }) {
  if (!postulantes.length) return null;
  const pista = [...postulantes, ...postulantes];
  return (
    <section className="w-full overflow-hidden">
      <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-500">
        Postulantes activos en poliEmpleo
      </p>
      <div className="mask-fade-x overflow-hidden py-1">
        <div className="marquee-track flex w-max gap-4">
          {pista.map((p, i) => (
            <div key={`${p.id}-${i}`} className="flex w-64 shrink-0 items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
              <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full bg-slate-100 ring-1 ring-slate-200">
                <FotoPerfil foto={p.foto} alt={`Foto de ${p.name}`} className="size-full object-cover" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-slate-900">{p.name}</span>
                <span className="mt-0.5 block truncate text-xs text-slate-500">
                  {p.career || (p.origin === "EXTERNO" ? "Externo" : "Estudiante EPN")}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
