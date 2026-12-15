import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession, homeFor } from "@/lib/auth";
import { CAREERS } from "@/lib/catalog";
import { Card } from "@/components/ui";
import { RegisterForm } from "./RegisterForm";

export const metadata = { title: "Crear cuenta" };

export default function RegisterPage() {
  const u = getSession();
  if (u) redirect(homeFor(u.role));
  return (
    <Card className="mx-auto max-w-lg p-6 md:p-7">
      <h1 className="text-[1.35rem] font-bold text-[#0F2C59]">Crear cuenta</h1>
      <p className="mb-6 mt-1 text-[0.83rem] text-[#6B7280]">Las empresas nuevas quedan pendientes de verificación por la coordinación.</p>
      <RegisterForm careers={CAREERS} />
      <p className="mt-4 text-sm text-[#6B7280]">¿Ya tienes cuenta? <Link href="/login" className="font-semibold text-[#0F2C59] hover:text-[#1A3E75] hover:underline">Ingresa</Link></p>
    </Card>
  );
}
