import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/ui/card";
import { useGetCommissionStats, useGetRetailUsers, useListCommissions } from "@workspace/api-client-react";
import { useAuth } from "@/hooks/use-auth";
import { Network, TrendingUp, Users, Copy, CheckCheck } from "lucide-react";
import { format } from "date-fns";
import { arDZ } from "date-fns/locale";
import { useState } from "react";

export default function CommissionsPage() {
  const { user } = useAuth();
  const { data: stats } = useGetCommissionStats();
  const { data: retailUsers } = useGetRetailUsers();
  const { data: history } = useListCommissions();
  const [copied, setCopied] = useState(false);

  const referralLink = `${window.location.origin}/auth/register?ref=${user?.referralCode}`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AppLayout>
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold flex items-center gap-3">
            <Network className="h-8 w-8 text-primary" />
            شبكتي
          </h1>
          <p className="text-muted-foreground mt-2">تابع بائعي التجزئة التابعين لك والعمولات المكتسبة.</p>
        </div>

        <Card className="p-6 border-primary/20 bg-primary/5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h3 className="font-bold text-lg mb-1">رابط الإحالة الخاص بك</h3>
              <p className="text-sm text-muted-foreground mb-3">شارك هذا الرابط لاستقطاب بائعي تجزئة تحت شبكتك.</p>
              <div className="flex items-center gap-2 bg-background border border-border rounded-lg p-1.5 pr-2 w-full md:w-auto">
                <code className="px-3 text-sm flex-1 text-primary font-bold overflow-hidden text-ellipsis whitespace-nowrap" dir="ltr">
                  {referralLink}
                </code>
                <button 
                  onClick={copyToClipboard}
                  className="bg-primary text-primary-foreground p-2 rounded-md hover:bg-primary/90 transition-colors"
                >
                  {copied ? <CheckCheck className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>
            
            <div className="flex gap-8 md:px-8 md:border-r border-border/50">
              <div>
                <p className="text-sm text-muted-foreground mb-1">نسبتك</p>
                <p className="text-3xl font-display font-bold text-primary">{stats?.currentRate || "0"}%</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-1">إجمالي الأرباح</p>
                <p className="text-3xl font-mono font-bold">{stats?.totalEarned || "0.00"} <span className="text-lg text-muted-foreground">DA</span></p>
              </div>
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <Card className="p-0 overflow-hidden flex flex-col h-[500px]">
            <div className="p-5 border-b border-border/50 bg-muted/30 flex justify-between items-center">
              <h3 className="font-bold flex items-center gap-2"><Users className="w-5 h-5 text-blue-500" /> بائعو التجزئة ({stats?.retailCount || 0})</h3>
            </div>
            <div className="flex-1 overflow-auto divide-y divide-border/50">
              {retailUsers?.users.map(u => (
                <div key={u.id} className="p-4 flex items-center justify-between">
                  <div>
                    <p className="font-semibold">{u.name}</p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </div>
                  <div className="text-left">
                    <p className="text-xs text-muted-foreground">انضم</p>
                    <p className="text-sm font-medium">{format(new Date(u.createdAt), "d MMM yyyy", { locale: arDZ })}</p>
                  </div>
                </div>
              ))}
              {!retailUsers?.users.length && <div className="p-8 text-center text-muted-foreground">لا يوجد بائعو تجزئة في شبكتك بعد.</div>}
            </div>
          </Card>

          <Card className="p-0 overflow-hidden flex flex-col h-[500px]">
            <div className="p-5 border-b border-border/50 bg-muted/30 flex justify-between items-center">
              <h3 className="font-bold flex items-center gap-2"><TrendingUp className="w-5 h-5 text-emerald-500" /> سجل العمولات</h3>
            </div>
            <div className="flex-1 overflow-auto divide-y divide-border/50">
              {history?.commissions.map(c => (
                <div key={c.id} className="p-4 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-sm">من: {c.retailUser?.name || 'غير معروف'}</p>
                    <p className="text-xs text-muted-foreground mt-1">{format(new Date(c.createdAt), "d MMM، HH:mm", { locale: arDZ })}</p>
                  </div>
                  <div className="text-left">
                    <p className="font-mono font-bold text-emerald-500">+{c.amount} DA</p>
                    <p className="text-[10px] bg-muted px-1.5 rounded inline-block mt-1">@ {c.percentage}%</p>
                  </div>
                </div>
              ))}
              {!history?.commissions.length && <div className="p-8 text-center text-muted-foreground">لا توجد عمولات بعد.</div>}
            </div>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
