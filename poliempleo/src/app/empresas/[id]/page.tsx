import { notFound } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getCompany, listCompaniesWithLogos, listJobs } from "@/lib/data";
import { JobCard } from "@/components/JobCard";
import { Badge, Card, Empty, TagList } from "@/components/ui";

export default function CompanyPage({ params }: { params: { id: string } }) {
  const c = getCompany(Number(params.id));
  if (!c || !c.active) notFound();
  const logo = listCompaniesWithLogos().find((x) => x.id === c.id)?.logo ?? "";
  const user = getSession();
  const jobs = listJobs({ companyId: c.id }, user?.role === "student" ? user.id : undefined);

  return (
    <div className="flex flex-col gap-6">
      <Card className="relative overflow-hidden p-6 md:p-8">
        <div aria-hidden className="pointer-events-none absolute right-0 top-0 h-full w-1/3 bg-gradient-to-l from-teal-50/70 to-transparent" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-start">
          <span className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white p-2 ring-1 ring-slate-200 shadow-xs">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt={c.name} className="size-full object-contain" />
            ) : (
              <span className="text-2xl font-bold text-theme">{c.name.charAt(0).toUpperCase()}</span>
            )}
          </span>
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 md:text-3xl">{c.name}</h1>
              {c.verified ? <Badge variant="theme">✓ Empresa verificada</Badge> : <Badge variant="warning">Verificación pendiente</Badge>}
            </div>
            <div className="mt-1 text-sm font-medium text-slate-500">{[c.sector, c.size, c.city].filter(Boolean).join(" · ")}</div>
            {c.description ? <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-slate-700">{c.description}</p> : null}
            <div className="mt-4"><TagList tags={c.tags} /></div>
            {c.website ? (
              <a href={c.website} target="_blank" rel="noreferrer noopener" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-theme hover:underline">
                {c.website} ↗
              </a>
            ) : null}
          </div>
        </div>
      </Card>

      <h2 className="text-xl font-bold text-slate-900">Vacantes activas ({jobs.length})</h2>
      {jobs.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {jobs.map((j) => <JobCard key={j.id} job={j} showMatch={user?.role === "student"} />)}
        </div>
      ) : (
        <Empty title="Sin vacantes activas">Esta empresa no tiene ofertas publicadas en este momento.</Empty>
      )}
    </div>
  );
}
