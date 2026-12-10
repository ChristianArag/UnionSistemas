"use client";

/**
 * BandejaAprobacionesTab — punto de entrada del tab "approvals".
 * Delega en TutorDashboard (lógica + UI del rol tutor).
 */

import { TutorDashboard } from "@/components/dashboard/TutorDashboard";
import { SecretariaDashboard } from "@/components/dashboard/SecretariaDashboard";
import { useAuth } from "@/contexts/AuthContext";

interface BandejaAprobacionesTabProps {
  isActive: boolean;
}

export function BandejaAprobacionesTab({ isActive }: BandejaAprobacionesTabProps) {
  const { user } = useAuth();

  if (user?.rol === "secretaria") {
    return <SecretariaDashboard isActive={isActive} />;
  }

  return <TutorDashboard isActive={isActive} />;
}
