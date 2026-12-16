"use client";

import type { ReactNode } from "react";

import { AppHeader } from "@/components/dashboard/AppHeader";
import type { TabId } from "@/types/tab";
import { ToastContainer } from "@/components/ui/Toast";
import { useToast } from "@/hooks/useToast";

interface DashboardShellProps {
  onTabChange: (tab: TabId) => void;
  onNewReport: () => void;
  children: ReactNode;
}

export function DashboardShell({
  onTabChange,
  onNewReport,
  children,
}: DashboardShellProps) {
  const { toasts, dismissToast } = useToast();

  return (
    <div className="dashboard-root">
      <AppHeader
        onTabChange={onTabChange}
        onNewReport={onNewReport}
      />

      <div className="dashboard-body">
        <main className="dashboard-main">{children}</main>
      </div>

      {/* Toast portal */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
