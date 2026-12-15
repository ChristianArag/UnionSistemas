import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth";
import { AdminTabs } from "@/components/admin/AdminTabs";

export default function AdminLayout({ children }: { children: ReactNode }) {
  requireUser("admin");
  return (
    <div className="flex flex-col">
      <AdminTabs />
      <div>{children}</div>
    </div>
  );
}
