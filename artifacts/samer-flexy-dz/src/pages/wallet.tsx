import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/ui/card";
import { useGetWalletBalance, useGetTransactions } from "@workspace/api-client-react";
import { Wallet, ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { format } from "date-fns";
import { arDZ } from "date-fns/locale";

const TX_TYPES: Record<string, string> = {
  wallet_topup: "شحن المحفظة",
  flexy_recharge: "شحن فليكسي",
  iptv_purchase: "اشتراك IPTV",
  game_topup: "شحن لعبة",
  shop_sale: "بيع متجر",
  commission_credit: "عمولة",
};

export default function WalletPage() {
  const { data: balanceData } = useGetWalletBalance();
  const { data: txData, isLoading } = useGetTransactions({ limit: 50 });

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold flex items-center gap-3">
            <Wallet className="h-8 w-8 text-primary" />
            محفظتي
          </h1>
          <p className="text-muted-foreground mt-2">إدارة رصيدك وعرض سجل المعاملات.</p>
        </div>

        <Card className="p-8 bg-gradient-to-br from-primary to-primary/80 text-primary-foreground shadow-xl shadow-primary/20 border-none relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3" />
          
          <p className="text-primary-foreground/80 font-medium mb-2 relative z-10">الرصيد المتاح</p>
          <div className="flex items-baseline gap-2 relative z-10">
            <h2 className="text-5xl font-display font-bold tracking-tight">{balanceData?.balance || "0.00"}</h2>
            <span className="text-2xl font-semibold opacity-80">DA</span>
          </div>
          
          <div className="mt-8 pt-6 border-t border-white/20 flex gap-6 relative z-10">
            <div className="text-sm">
              <span className="opacity-80 block mb-1">حالة الحساب</span>
              <span className="font-semibold bg-white/20 px-2 py-1 rounded-md">نشط</span>
            </div>
          </div>
        </Card>

        <div>
          <h3 className="text-xl font-bold mb-4">سجل المعاملات</h3>
          <Card className="overflow-hidden">
            {isLoading ? (
              <div className="p-8 text-center text-muted-foreground animate-pulse">جارٍ تحميل المعاملات...</div>
            ) : (
              <div className="divide-y divide-border">
                {txData?.transactions.map(tx => {
                  const isCredit = !tx.amount.startsWith('-');
                  const Icon = isCredit ? ArrowDownToLine : ArrowUpFromLine;
                  
                  return (
                    <div key={tx.id} className="p-4 flex items-center justify-between hover:bg-muted/50 transition-colors">
                      <div className="flex items-center gap-4">
                        <div className={`p-3 rounded-full ${isCredit ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">{TX_TYPES[tx.type] || tx.type}</p>
                          <p className="text-xs text-muted-foreground">{tx.description || "معاملة نظام"}</p>
                        </div>
                      </div>
                      <div className="text-left">
                        <p className={`font-mono font-bold ${isCredit ? 'text-emerald-500' : 'text-foreground'}`}>
                          {isCredit ? '+' : ''}{tx.amount} DA
                        </p>
                        <p className="text-xs text-muted-foreground">{format(new Date(tx.createdAt), "d MMM، HH:mm", { locale: arDZ })}</p>
                      </div>
                    </div>
                  );
                })}
                {!txData?.transactions.length && (
                  <div className="p-8 text-center text-muted-foreground">لا توجد معاملات</div>
                )}
              </div>
            )}
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
