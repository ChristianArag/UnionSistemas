import { requireUser } from "@/lib/auth";
import { ObservatorioIntegradoView } from "@/components/admin/ObservatorioIntegradoView";

export const metadata = { title: "Observatorio y Administración" };

export default function AdminHome() {
  requireUser("admin");
  return <ObservatorioIntegradoView isAdminPanel />;
}
