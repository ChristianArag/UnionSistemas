import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { toggleActiveAction, toggleVerifyAction } from "@/app/actions";
import { Avatar, Badge, Card, PageHeader, fmtDate } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "Usuarios" };

export default function AdminUsers({ searchParams }: { searchParams: { rol?: string; q?: string } }) {
  requireUser("admin");
  const rol = ["student", "company", "admin"].includes(searchParams.rol ?? "") ? searchParams.rol! : "";
  const q = (searchParams.q ?? "").trim();
  const rows = getDb().prepare(`
    SELECT u.id, u.name, u.email, u.role, u.active, u.created_at, u.last_login,
           sp.origin, sp.condicion, sp.career, cp.verified, cp.ruc, cp.sector,
           (SELECT COUNT(*) FROM applications a WHERE a.student_id = u.id) AS apps,
           (SELECT COUNT(*) FROM jobs j WHERE j.company_id = u.id) AS jobs
    FROM users u LEFT JOIN student_profiles sp ON sp.user_id = u.id LEFT JOIN company_profiles cp ON cp.user_id = u.id
    WHERE (? = '' OR u.role = ?) AND (? = '' OR u.name LIKE ? OR u.email LIKE ?)
    ORDER BY u.created_at DESC`).all(rol, rol, q, `%${q}%`, `%${q}%`);
  const label: Record<string, string> = { student: "Postulante", company: "Empresa", admin: "Admin" };
  return (
    <>
      <PageHeader title="Usuarios" description={`${rows.length} cuenta${rows.length === 1 ? "" : "s"}`} />
      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
        {[["", "Todos"], ["student", "Postulantes"], ["company", "Empresas"], ["admin", "Administración"]].map(([v, l]) => (
          <Link key={v} href={v ? `?rol=${v}` : "?"} className={`rounded-full border px-3 py-1.5 font-semibold transition ${rol === v ? "border-[#0F2C59] bg-[#0F2C59] text-white" : "border-[#CBD5E1] bg-white text-[#475569] hover:border-[#0F2C59] hover:bg-[#EEF2F8] hover:text-[#0F2C59]"}`}>{l}</Link>
        ))}
        <form className="ml-auto flex gap-2"><input type="hidden" name="rol" value={rol} />
          <input name="q" defaultValue={q} placeholder="Nombre o correo" className="h-8 rounded-[8px] border border-[#CBD5E1] bg-white px-3 text-sm text-[#1F2937] placeholder:text-[#94A3B8] outline-none transition focus:border-[#0F2C59] focus:shadow-[0_0_0_3px_rgba(15,44,89,0.10)]" /></form>
      </div>
      <Card className="custom-scrollbar overflow-x-auto border-[#CBD5E1]">
        <table className="w-full border-collapse text-[0.85rem]">
          <thead><tr className="bg-[#0F2C59] text-left text-[0.75rem] uppercase tracking-[0.04em] text-white"><th className="px-4 py-3 font-bold">Usuario</th><th className="px-3 py-3 font-bold">Rol</th><th className="px-3 py-3 font-bold">Detalle</th><th className="px-3 py-3 font-bold">Alta</th><th className="px-4 py-3 text-right font-bold">Acciones</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.id)} className={`border-b border-[#E5E7EB] transition-colors duration-150 last:border-0 even:bg-[#F8FAFC] hover:bg-[#EFF6FF]/60 ${Number(r.active) ? "" : "opacity-60"}`}>
                <td className="px-4 py-3"><div className="flex items-center gap-2.5"><Avatar name={String(r.name)} size="sm" />
                  <div><div className="font-semibold text-[#1F2937]">{r.role === "company" ? <Link className="text-[#0F2C59] hover:text-[#1A3E75] hover:underline" href={`/empresas/${r.id}`}>{String(r.name)}</Link> : r.role === "student" ? <Link className="text-[#0F2C59] hover:text-[#1A3E75] hover:underline" href={`/candidatos/${r.id}`}>{String(r.name)}</Link> : String(r.name)}</div>
                  <div className="text-xs text-[#6B7280]">{String(r.email)}</div></div></div></td>
                <td className="px-3"><Badge variant={r.role === "admin" ? "warning" : r.role === "company" ? "theme" : "success"} className="uppercase tracking-[0.03em]">{label[String(r.role)]}</Badge> {!Number(r.active) ? <Badge variant="destructive" className="uppercase tracking-[0.03em]">Inactiva</Badge> : null}</td>
                <td className="px-3 text-xs text-[#6B7280]">
                  {r.role === "student" ? <>{String(r.condicion || "Postulante")} · {String(r.career || "—")} · <span className="font-mono font-semibold text-[#0F2C59]">{Number(r.apps)}</span> postulaciones</> : null}
                  {r.role === "company" ? <>{Number(r.verified) ? <Badge variant="success">Verificada</Badge> : <Badge variant="warning">Pendiente</Badge>} RUC <span className="font-mono">{String(r.ruc || "—")}</span> · <span className="font-mono font-semibold text-[#0F2C59]">{Number(r.jobs)}</span> vacantes</> : null}
                </td>
                <td className="px-3 font-mono text-xs text-[#6B7280] whitespace-nowrap">{fmtDate(String(r.created_at))}</td>
                <td className="px-4"><div className="flex justify-end gap-1.5">
                  {r.role === "company" ? (
                    <form action={toggleVerifyAction}><input type="hidden" name="id" value={String(r.id)} />
                      <SubmitButton size="sm" variant={Number(r.verified) ? "ghost" : "default"}>{Number(r.verified) ? "Quitar verificación" : "Verificar"}</SubmitButton></form>
                  ) : null}
                  {r.role !== "admin" ? (
                    <form action={toggleActiveAction}><input type="hidden" name="id" value={String(r.id)} /><input type="hidden" name="rol" value={rol} />
                      <SubmitButton size="sm" variant="ghost" confirm={Number(r.active) ? "¿Desactivar esta cuenta? No podrá ingresar." : undefined}>{Number(r.active) ? "Desactivar" : "Activar"}</SubmitButton></form>
                  ) : null}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
