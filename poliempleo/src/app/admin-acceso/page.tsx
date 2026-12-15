import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { ObservatorioIntegradoView } from "@/components/admin/ObservatorioIntegradoView";

export const metadata = {
  title: "Observatorio de Datos · Administración",
  description:
    "Observatorio integrado de la FIS-EPN que combina indicadores en tiempo real de PoliEmpleo y el Sistema de Prácticas Preprofesionales F_AA_119.",
};

export default function AdminObservatorioPage() {
  const user = getSession();
  // Si ya inició sesión como administración, entra directo al espacio unificado con pestañas.
  if (user?.role === "admin") redirect("/admin");
  return <ObservatorioIntegradoView />;
}
