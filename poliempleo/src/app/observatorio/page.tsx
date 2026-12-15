import { requireAdminScope } from "@/lib/auth";
import { ObservatorioIntegradoView } from "@/components/admin/ObservatorioIntegradoView";

export const metadata = {
  title: "Observatorio y Reportes · Secretaría",
  description: "Vista de solo lectura para Secretaría del Observatorio: filtrado multidimensional, gráfico de araña y exportación de reportes.",
};

export default function SecretariaObservatorioPage({
  searchParams,
}: {
  searchParams: { anio?: string; empresa?: string; carrera?: string };
}) {
  requireAdminScope("observatorio", "general");
  return (
    <ObservatorioIntegradoView
      isObservatorioRole
      basePath="/observatorio"
      filters={{
        anio: searchParams.anio,
        empresa: searchParams.empresa,
        carrera: searchParams.carrera,
      }}
    />
  );
}
