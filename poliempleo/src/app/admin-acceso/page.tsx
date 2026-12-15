import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { ObservatorioIntegradoView } from "@/components/admin/ObservatorioIntegradoView";

export const metadata = {
  title: "Observatorio de Datos · Administración",
  description:
    "Observatorio integrado de la FIS-EPN que combina indicadores en tiempo real de PoliEmpleo y el Sistema de Prácticas Preprofesionales F_AA_119.",
};

export default function AdminObservatorioPage({
  searchParams,
}: {
  searchParams: { anio?: string; empresa?: string; carrera?: string };
}) {
  const user = getSession();
  if (user?.role === "admin") {
    if (user.admin_scope === "perfiles") redirect("/secretaria-perfiles");
    if (user.admin_scope === "observatorio") redirect("/observatorio");
    redirect("/admin");
  }
  return (
    <ObservatorioIntegradoView
      basePath="/admin-acceso"
      filters={{
        anio: searchParams.anio,
        empresa: searchParams.empresa,
        carrera: searchParams.carrera,
      }}
    />
  );
}
