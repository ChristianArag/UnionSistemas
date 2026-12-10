"use client";

import { useState, useEffect, type ReactNode } from "react";

import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/dashboard/AppHeader";
import { Sidebar, type TabId } from "@/components/dashboard/Sidebar";
import { ToastContainer } from "@/components/ui/Toast";
import { useToast } from "@/hooks/useToast";

interface DashboardShellProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  horasAcumuladas: number;
  tipoPractica?: string | null;
  children: ReactNode;
}

export function DashboardShell({
  activeTab,
  onTabChange,
  horasAcumuladas,
  tipoPractica,
  children,
}: DashboardShellProps) {
  const { user } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const { toasts, dismissToast } = useToast();

  useEffect(() => {
    const handleFocusMode = (e: Event) => {
      const customEvent = e as CustomEvent<{ focus: boolean }>;
      setIsFocusMode(!!customEvent.detail?.focus);
    };
    window.addEventListener("toggle-focus-mode", handleFocusMode);
    return () => window.removeEventListener("toggle-focus-mode", handleFocusMode);
  }, []);

  useEffect(() => {
    setIsFocusMode(false);
  }, [activeTab]);

  function toggleSidebar() {
    // On small screens: toggle mobile overlay; on desktop: collapse
    const isMobile = window.innerWidth <= 768;
    if (isMobile) {
      setMobileSidebarOpen((prev) => !prev);
    } else {
      setSidebarCollapsed((prev) => !prev);
    }
  }

  function closeMobileSidebar() {
    setMobileSidebarOpen(false);
  }

  const isStudent = user?.rol === "estudiante";
  const hideSidebar = isStudent || user?.rol === "tutor";

  return (
    <div className="dashboard-root">
      <AppHeader onToggleSidebar={toggleSidebar} />

      <div className="dashboard-body">
        {/* Mobile backdrop */}
        {!hideSidebar && (
          <div
            className={`sidebar-backdrop${mobileSidebarOpen ? " visible" : ""}`}
            onClick={closeMobileSidebar}
            aria-hidden="true"
            id="sidebar-backdrop"
          />
        )}

        {/* Sidebar */}
        {!hideSidebar && (
          <Sidebar
            activeTab={activeTab}
            onTabChange={(tab) => {
              onTabChange(tab);
              closeMobileSidebar();
            }}
            horasAcumuladas={horasAcumuladas}
            tipoPractica={tipoPractica}
            collapsed={sidebarCollapsed || isFocusMode}
          />
        )}

        {/* Main content */}
        <main className="dashboard-main">{children}</main>
      </div>

      {/* Toast portal */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
