import { requireUser } from "@/lib/auth";
import { ObservatorioIntegradoView } from "@/components/admin/ObservatorioIntegradoView";

export const metadata = { title: "Observatorio y Administración" };

export default function AdminHome({
  searchParams,
}: {
  searchParams: { anio?: string; empresa?: string; carrera?: string };
}) {
  requireUser("admin");
  return (
    <ObservatorioIntegradoView
      isAdminPanel
      basePath="/admin"
      filters={{
        anio: searchParams.anio,
        empresa: searchParams.empresa,
        carrera: searchParams.carrera,
      }}
    />
  );
}
