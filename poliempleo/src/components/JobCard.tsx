import Link from "next/link";
import type { Job } from "@/lib/data";
import { Badge, Card, ScoreBadge, StatusBadge, TagList, fmtDate } from "./ui";

export function JobCard({ job, showMatch = false }: { job: Job; showMatch?: boolean }) {
  return (
    <Card className="flex flex-col gap-3 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#1A3E75]/50 hover:shadow-[0_6px_16px_rgba(0,0,0,0.08)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/empleos/${job.id}`} className="text-[1rem] font-bold text-[#0F2C59] transition-colors hover:text-[#1A3E75]">{job.title}</Link>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[0.82rem] text-[#6B7280]">
            <Link href={`/empresas/${job.company_id}`} className="font-medium hover:text-[#0F2C59] hover:underline">{job.company_name}</Link>
            {job.company_verified ? <span title="Empresa verificada" className="font-bold text-[#0F2C59]">✓</span> : null}
            <span>· {job.city}</span>
          </div>
        </div>
        {showMatch && job.match ? <ScoreBadge score={job.match.score} /> : null}
      </div>
      <p className="line-clamp-2 text-[0.85rem] leading-relaxed text-[#475569]">{job.description}</p>
      <div className="flex flex-wrap gap-1.5">
        <Badge variant="theme">{job.modality}</Badge>
        <Badge variant="secondary">{job.job_type}</Badge>
        {job.status !== "active" ? <Badge variant="warning">{job.status === "paused" ? "Pausada" : "Cerrada"}</Badge> : null}
        {job.my_status ? <StatusBadge status={job.my_status} /> : null}
      </div>
      <TagList tags={job.tags} highlight={job.match?.matched} max={6} />
      <div className="mt-auto flex items-center justify-between border-t border-[#E5E7EB] pt-3 text-xs text-[#6B7280]">
        <span className="font-medium text-[#1F2937]">{job.salary}</span>
        <span className="font-mono text-[11px] tabular-nums">Publicada {fmtDate(job.created_at)} · {job.applicant_count} postulante{job.applicant_count === 1 ? "" : "s"}</span>
      </div>
    </Card>
  );
}
