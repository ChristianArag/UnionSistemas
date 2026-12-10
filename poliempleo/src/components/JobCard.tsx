import Link from "next/link";
import type { Job } from "@/lib/data";
import { AffinityRing, Badge, Card, StatusBadge, TagList, fmtDate } from "./ui";

export function JobCard({ job, showMatch = false }: { job: Job; showMatch?: boolean }) {
  return (
    <Card className="group flex flex-col gap-3.5 p-5 transition hover:-translate-y-0.5 hover:border-theme/45 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white p-1.5 text-slate-400 ring-1 ring-slate-200/80 shadow-2xs">
            {job.company_logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={job.company_logo} alt={`Logo de ${job.company_name}`} className="size-full object-contain" />
            ) : (
              <span className="text-sm font-bold text-slate-500">{job.company_name.charAt(0).toUpperCase()}</span>
            )}
          </span>
          <div className="min-w-0">
            <Link href={`/empleos/${job.id}`} className="line-clamp-1 text-base font-bold text-slate-900 transition-colors group-hover:text-theme">
              {job.title}
            </Link>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              <Link href={`/empresas/${job.company_id}`} className="font-semibold text-slate-700 hover:text-theme hover:underline">{job.company_name}</Link>
              {job.company_verified ? <span title="Empresa verificada" className="font-bold text-theme">✓</span> : null}
              <span>· {job.city}</span>
            </div>
          </div>
        </div>
        {showMatch && job.match ? <AffinityRing score={job.match.score} size={42} strokeWidth={4} /> : null}
      </div>

      <p className="line-clamp-2 text-sm leading-relaxed text-slate-600">{job.description}</p>

      <div className="flex flex-wrap gap-1.5">
        <Badge variant="theme">{job.modality}</Badge>
        <Badge variant="secondary">{job.job_type}</Badge>
        {job.status !== "active" ? <Badge variant="warning">{job.status === "paused" ? "Pausada" : "Cerrada"}</Badge> : null}
        {job.my_status ? <StatusBadge status={job.my_status} /> : null}
      </div>

      <TagList tags={job.tags} highlight={job.match?.matched} max={5} />

      <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span className="font-semibold text-slate-800">{job.salary}</span>
        <span>{fmtDate(job.created_at)} · {job.applicant_count} postulante{job.applicant_count === 1 ? "" : "s"}</span>
      </div>
    </Card>
  );
}
