import Link from "next/link";
import type { CompanyLogo } from "@/lib/data";

export function MarqueeEmpresas({ empresas }: { empresas: CompanyLogo[] }) {
  if (!empresas.length) return null;
  const pista = [...empresas, ...empresas];
  return (
    <section className="w-full overflow-hidden">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Empresas aliadas que buscan talento politécnico
        </p>
        <Link href="/empleos" className="text-xs font-semibold text-theme hover:underline">
          Ver vacantes →
        </Link>
      </div>
      <div className="mask-fade-x overflow-hidden py-1">
        <div className="marquee-track flex w-max gap-4">
          {pista.map((e, i) => (
            <Link
              key={`${e.id}-${i}`}
              href={`/empresas/${e.id}`}
              className="flex w-64 shrink-0 items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs transition hover:border-theme/40 hover:shadow-sm"
            >
              <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-50 p-1 text-sm font-bold text-slate-500 ring-1 ring-slate-200/70">
                {e.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={e.logo} alt={`Logo de ${e.name}`} className="size-full object-contain" />
                ) : (
                  e.name.charAt(0).toUpperCase()
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-slate-900">{e.name}</span>
                <span className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-theme">{e.vacantes}</span>
                  vacante{e.vacantes === 1 ? "" : "s"} activa{e.vacantes === 1 ? "" : "s"}
                </span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
