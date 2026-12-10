"use client";

/**
 * pdfExport.ts
 *
 * Estrategia: el backend POST /formularios/export/pdf:
 *   1. Genera el mismo .xlsx oficial (openpyxl + plantilla).
 *   2. Lo convierte a PDF con LibreOffice headless (Docker/Linux)
 *      o Excel COM en Windows si LibreOffice no está disponible.
 */

import type { ConfigPlantilla } from "@/types/plantilla";
import type { FormDocument } from "@/types/formDocument";
import type { InformePracticas } from "@/types/informe";
import { downloadBlob } from "@/lib/api";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

// ─── Función pública — firma INTACTA (NO MODIFICAR) ──────────────────────────
export async function exportToPdf(form: FormDocument, _config: ConfigPlantilla) {
  // Normalizar versión de plantilla (igual que exportExcel en api.ts)
  const version_plantilla =
    form.version_plantilla === "template_f_aa_119_v4"
      ? "F_AA_119_v4"
      : form.version_plantilla || "F_AA_119_v4";

  const datos = form.datos as InformePracticas;

  let blob: Blob;
  try {
    const res = await fetch(`${API_URL}/formularios/export/pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        version_plantilla,
        datos,
        formulario_id: form.id || undefined,
      }),
    });

    if (!res.ok) {
      const detail = await res.text();
      throw new Error(detail || `HTTP ${res.status}`);
    }

    blob = await res.blob();
  } catch (err) {
    console.error("Error al exportar PDF:", err);
    alert(
      "Hubo un error al exportar el documento PDF.\n" +
        "Verifica que el backend esté disponible y que LibreOffice esté instalado en el servidor."
    );
    return;
  }

  // Nombre de archivo: mismo patrón que el Excel
  const nombre =
    `${form.datos_estudiante?.nombres ?? ""}_${form.datos_estudiante?.apellidos ?? ""}`.trim() ||
    form.datos_estudiante?.cedula ||
    form.id.slice(0, 8);

  downloadBlob(blob, `Informe_Practicas_${nombre}.pdf`);
}
