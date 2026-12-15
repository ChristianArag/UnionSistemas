import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getObservatorioData } from "@/lib/observatorioIntegrado";
import { SCREENING_LABEL } from "@/lib/screening";

function esc(v: unknown): string {
  const s = String(v ?? "");
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Genera reporte CSV filtrado del Observatorio Integrado (solo Secretaría de Observatorio o Coordinación general). */
export async function GET(req: NextRequest) {
  const user = getSession();
  if (!user || user.role !== "admin" || (user.admin_scope !== "observatorio" && user.admin_scope !== "general")) {
    return NextResponse.json({ error: "No autorizado para generar reportes del Observatorio." }, { status: 403 });
  }

  const sp = req.nextUrl.searchParams;
  const anio = sp.get("anio") ?? "";
  const empresa = sp.get("empresa") ?? "";
  const carrera = sp.get("carrera") ?? "";

  const data = getObservatorioData({ anio, empresa, carrera });

  const header = [
    "Anio",
    "Estudiante",
    "Carrera",
    "Origen",
    "Empresa",
    "Vacante",
    "Tipo",
    "Afinidad_Pct",
    "Filtro_Secretaria",
    "Estado_Empresa",
    "Horas_Practicas_FAA119",
  ].join(",");

  const lines = data.relaciones.map((r) =>
    [
      r.anio,
      r.estudiante,
      r.carrera,
      r.origen,
      r.empresa,
      r.vacante,
      r.tipoVacante,
      r.afinidad,
      SCREENING_LABEL[r.filtroSecretaria],
      r.estadoEmpresa,
      r.horasPracticas,
    ]
      .map(esc)
      .join(","),
  );

  const csv = "\uFEFF" + [header, ...lines].join("\r\n");
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `reporte_observatorio_${anio || "todos"}_${stamp}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
