import type { ToastItem, ToastType } from "@/hooks/useToast";
import { Icon } from "@/components/ui/Icons";

function ToastIcon({ type }: { type: ToastType }) {
  switch (type) {
    case "info":
      return <Icon.Info size={16} />;
    case "success":
      return <Icon.Check size={16} strokeWidth={2.5} />;
    case "danger":
      return <Icon.X size={16} strokeWidth={2.5} />;
    case "warning":
      return <Icon.AlertTriangle size={16} />;
    default:
      return <Icon.Info size={16} />;
  }
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  return (
    <div className="toast-container">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast toast-${toast.type}`}
          onClick={() => onDismiss(toast.id)}
        >
          <span className="shrink-0 flex items-center justify-center">
            <ToastIcon type={toast.type} />
          </span>
          <span>{toast.message}</span>
        </div>
      ))}
    </div>
  );
}

export function Badge({
  children,
  variant = "info",
}: {
  children: React.ReactNode;
  variant?: "info" | "success" | "warning" | "danger";
}) {
  return <span className={`badge badge-${variant}`}>{children}</span>;
}
