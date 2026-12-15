import type { ReactNode } from "react";
import { requireAdminScope } from "@/lib/auth";
import { AdminTabs } from "@/components/admin/AdminTabs";

export default function AdminLayout({ children }: { children: ReactNode }) {
  requireAdminScope("general");
  return (
    <div className="flex flex-col">
      <AdminTabs />
      <div>{children}</div>
    </div>
  );
}
