import { requireUser } from "@/lib/auth";
import { listNotifications } from "@/lib/data";
import { markAllReadAction, openNotificationAction } from "@/app/actions";
import { Button, Card, Empty, PageHeader, fmtDate } from "@/components/ui";

export const metadata = { title: "Notificaciones" };

export default function NotificationsPage() {
  const u = requireUser();
  const items = listNotifications(u.id);
  const unread = items.filter((i) => !i.is_read).length;
  return (
    <>
      <PageHeader title="Notificaciones" description={`${unread} sin leer`}
        action={unread ? <form action={markAllReadAction}><Button variant="cancel" size="sm">Marcar todas como leídas</Button></form> : null} />
      {items.length === 0 ? <Empty title="No tienes notificaciones">Aquí verás los cambios de estado de tus postulaciones y los avisos de la plataforma.</Empty> : (
        <Card className="divide-y divide-[#E5E7EB] overflow-hidden">
          {items.map((n) => (
            <form key={n.id} action={openNotificationAction}>
              <input type="hidden" name="id" value={n.id} />
              <button className={`flex w-full items-start gap-3 px-5 py-4 text-left transition hover:bg-[#F8FAFC] ${n.is_read ? "" : "bg-[#EFF6FF]/70"}`}>
                <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.is_read ? "bg-transparent" : "bg-[#2563EB]"}`} />
                <span className="flex-1">
                  <span className="block text-sm font-semibold text-[#0F2C59]">{n.title}</span>
                  <span className="block text-[0.83rem] text-[#6B7280]">{n.message}</span>
                </span>
                <span className="shrink-0 font-mono text-xs text-[#6B7280]">{fmtDate(n.created_at)}</span>
              </button>
            </form>
          ))}
        </Card>
      )}
    </>
  );
}
