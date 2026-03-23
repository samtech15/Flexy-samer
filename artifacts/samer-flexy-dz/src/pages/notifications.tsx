import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useListNotifications, useMarkNotificationRead, useMarkAllNotificationsRead } from "@workspace/api-client-react";
import { Bell, Wallet, Network, Activity, Info, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";
import { arDZ } from "date-fns/locale";

const ICONS: Record<string, React.ElementType> = {
  transaction: Wallet,
  commission: Network,
  low_balance: Activity,
  system: Info,
};

const COLORS: Record<string, string> = {
  transaction: "text-blue-500 bg-blue-500/10",
  commission: "text-emerald-500 bg-emerald-500/10",
  low_balance: "text-rose-500 bg-rose-500/10",
  system: "text-purple-500 bg-purple-500/10",
};

export default function NotificationsPage() {
  const { data, refetch } = useListNotifications();
  const { mutate: markRead } = useMarkNotificationRead({ mutation: { onSuccess: () => refetch() } });
  const { mutate: markAllRead } = useMarkAllNotificationsRead({ mutation: { onSuccess: () => refetch() } });

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-display font-bold flex items-center gap-3">
              <Bell className="h-8 w-8 text-primary" />
              الإشعارات
              {data?.unreadCount ? (
                <span className="bg-destructive text-destructive-foreground text-sm px-2 py-0.5 rounded-full font-bold">
                  {data.unreadCount} جديد
                </span>
              ) : null}
            </h1>
          </div>
          {data?.unreadCount ? (
            <Button variant="outline" size="sm" onClick={() => markAllRead()}>
              <CheckCircle2 className="w-4 h-4 ml-2" /> تعليم الكل كمقروء
            </Button>
          ) : null}
        </div>

        <Card className="divide-y divide-border/50 border-border/50 shadow-md">
          {data?.notifications.map(n => {
            const Icon = ICONS[n.type] || Info;
            return (
              <div 
                key={n.id} 
                className={`p-5 flex items-start gap-4 transition-colors ${n.isRead ? 'opacity-70 bg-background' : 'bg-primary/5 cursor-pointer hover:bg-primary/10'}`}
                onClick={() => !n.isRead && markRead({ id: n.id })}
              >
                <div className={`p-3 rounded-full mt-1 shrink-0 ${COLORS[n.type] || COLORS.system}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <div className="flex justify-between items-start mb-1">
                    <h4 className={`font-bold ${!n.isRead ? 'text-foreground' : 'text-foreground/80'}`}>{n.title}</h4>
                    <span className="text-xs text-muted-foreground whitespace-nowrap mr-4">
                      {format(new Date(n.createdAt), "d MMM، h:mm a", { locale: arDZ })}
                    </span>
                  </div>
                  <p className={`text-sm ${!n.isRead ? 'text-foreground/90' : 'text-muted-foreground'}`}>{n.message}</p>
                </div>
                {!n.isRead && <div className="w-2 h-2 rounded-full bg-primary mt-2 shrink-0" />}
              </div>
            );
          })}
          
          {!data?.notifications.length && (
            <div className="p-12 text-center text-muted-foreground flex flex-col items-center justify-center">
              <Bell className="w-12 h-12 mb-4 opacity-20" />
              <p>لا توجد إشعارات بعد.</p>
            </div>
          )}
        </Card>
      </div>
    </AppLayout>
  );
}
