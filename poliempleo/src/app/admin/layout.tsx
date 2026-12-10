import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth";
import { AdminNav } from "@/components/AdminNav";

export default function AdminLayout({ children }: { children: ReactNode }) {
  requireUser("admin");
  return (
    <>
      <AdminNav />
      {children}
    </>
  );
}
