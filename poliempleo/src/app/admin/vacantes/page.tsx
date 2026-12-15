import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listJobs } from "@/lib/data";
import { setJobStatusAction } from "@/app/actions";
import { JOB_STATUS_LABEL } from "@/lib/catalog";
import { Badge, Card, PageHeader, fmtDate } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "Moderación de vacantes" };

export default function AdminJobs({ searchParams }: { searchParams: { estado?: string } }) {
  requireUser("admin");
  const estado = ["active", "paused", "closed"].includes(searchParams.estado ?? "") ? searchParams.estado! : "all";
  const jobs = listJobs({ status: estado });
  const here = `/admin/vacantes${estado !== "all" ? `?estado=${estado}` : ""}`;
  return (
    <>
      <PageHeader title="Moderación de vacantes" description="Pausa o cierra ofertas que no cumplan las políticas. La empresa recibe una notificación." />
      <div className="mb-4 flex flex-wrap gap-2 text-xs">
        {[["all", "Todas"], ["active", "Activas"], ["paused", "Pausadas"], ["closed", "Cerradas"]].map(([v, l]) => (
          <Link key={v} href={v === "all" ? "?" : `?estado=${v}`} className={`rounded-full border px-3 py-1.5 font-semibold transition ${estado === v ? "border-[#0F2C59] bg-[#0F2C59] text-white" : "border-[#CBD5E1] bg-white text-[#475569] hover:border-[#0F2C59] hover:bg-[#EEF2F8] hover:text-[#0F2C59]"}`}>{l}</Link>
        ))}
      </div>
      <Card className="custom-scrollbar overflow-x-auto border-[#CBD5E1]">
        <table className="w-full border-collapse text-[0.85rem]">
          <thead><tr className="bg-[#0F2C59] text-left text-[0.75rem] uppercase tracking-[0.04em] text-white"><th className="px-4 py-3 font-bold">Vacante</th><th className="px-3 py-3 font-bold">Empresa</th><th className="px-3 py-3 font-bold">Estado</th><th className="px-3 py-3 font-bold">Postulantes</th><th className="px-3 py-3 font-bold">Publicada</th><th className="px-4 py-3 text-right font-bold">Acciones</th></tr></thead>
          <tbody>
            {jobs.map((j) => (
              <tr key={j.id} className="border-b border-[#E5E7EB] transition-colors duration-150 last:border-0 even:bg-[#F8FAFC] hover:bg-[#EFF6FF]/60">
                <td className="px-4 py-3"><Link href={`/empresa/vacantes/${j.id}`} className="font-semibold text-[#0F2C59] hover:text-[#1A3E75] hover:underline">{j.title}</Link><div className="text-xs text-[#6B7280]">{j.modality} · {j.job_type}</div></td>
                <td className="px-3 text-sm text-[#1F2937]">{j.company_name} {j.company_verified ? <span className="font-bold text-[#0F2C59]">✓</span> : null}</td>
                <td className="px-3"><Badge variant={j.status === "active" ? "success" : j.status === "paused" ? "warning" : "secondary"} className="uppercase tracking-[0.03em]">{JOB_STATUS_LABEL[j.status]}</Badge></td>
                <td className="px-3 font-mono font-semibold tabular-nums text-[#0F2C59]">{j.applicant_count}</td>
                <td className="px-3 font-mono text-xs text-[#6B7280] whitespace-nowrap">{fmtDate(j.created_at)}</td>
                <td className="px-4"><div className="flex justify-end gap-1.5">
                  {(["active", "paused", "closed"] as const).filter((s) => s !== j.status).map((s) => (
                    <form key={s} action={setJobStatusAction}>
                      <input type="hidden" name="id" value={j.id} /><input type="hidden" name="status" value={s} /><input type="hidden" name="back" value={here} />
                      <SubmitButton size="sm" variant="ghost">{s === "active" ? "Activar" : s === "paused" ? "Pausar" : "Cerrar"}</SubmitButton>
                    </form>
                  ))}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
