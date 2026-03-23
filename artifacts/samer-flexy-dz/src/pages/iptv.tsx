import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useListIptvProducts, usePurchaseIptv, useListIptvSubscriptions } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Tv, MonitorPlay, Calendar, Key } from "lucide-react";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { getGetWalletBalanceQueryKey } from "@workspace/api-client-react";

export default function IptvPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data: productsData, isLoading: loadingProducts } = useListIptvProducts();
  const { data: subsData, refetch: refetchSubs } = useListIptvSubscriptions();
  
  const { mutate: purchase, isPending } = usePurchaseIptv({
    mutation: {
      onSuccess: (data) => {
        toast({ 
          title: "Subscription Purchased!", 
          description: `Your code: ${data.code}` 
        });
        refetchSubs();
        queryClient.invalidateQueries({ queryKey: getGetWalletBalanceQueryKey() });
      },
      onError: (err) => {
        toast({ title: "Purchase failed", description: err.data?.message || "Error", variant: "destructive" });
      }
    }
  });

  return (
    <AppLayout>
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold flex items-center gap-3">
            <Tv className="h-8 w-8 text-primary" />
            IPTV Subscriptions
          </h1>
          <p className="text-muted-foreground mt-2">Premium IPTV servers with 4K channels and VODs.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {loadingProducts ? (
            Array(3).fill(0).map((_, i) => <Card key={i} className="h-48 animate-pulse bg-muted" />)
          ) : productsData?.products.filter(p => p.isActive).map(product => (
            <Card key={product.id} className="p-6 flex flex-col relative overflow-hidden group border-border hover:border-primary/50 transition-colors shadow-lg hover:shadow-xl hover:-translate-y-1">
              <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                <MonitorPlay className="w-24 h-24 text-primary" />
              </div>
              
              <Badge variant="outline" className="w-fit mb-4 border-primary/30 text-primary bg-primary/5">
                {product.duration.replace('months', ' Months').replace('1month', '1 Month')}
              </Badge>
              
              <h3 className="text-2xl font-bold font-display z-10">{product.name}</h3>
              <div className="mt-2 mb-6 z-10 flex items-baseline gap-1">
                <span className="text-3xl font-mono font-bold text-foreground">{product.price}</span>
                <span className="text-sm font-semibold text-muted-foreground">DA</span>
              </div>
              
              <Button 
                onClick={() => purchase({ data: { productId: product.id } })}
                disabled={isPending}
                className="mt-auto w-full group-hover:bg-primary/90 z-10"
              >
                Purchase Now
              </Button>
            </Card>
          ))}
        </div>

        <div className="mt-12">
          <h2 className="text-2xl font-display font-bold mb-6">My Subscriptions</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {subsData?.subscriptions?.length ? subsData.subscriptions.map(sub => (
              <Card key={sub.id} className="p-5 border-l-4 border-l-primary flex items-center justify-between">
                <div>
                  <h4 className="font-bold">{sub.product?.name}</h4>
                  <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1"><Calendar className="w-4 h-4" /> {format(new Date(sub.createdAt), "MMM d, yyyy")}</span>
                    <span className="flex items-center gap-1 text-foreground font-mono bg-muted px-2 py-0.5 rounded"><Key className="w-3 h-3" /> {sub.code}</span>
                  </div>
                </div>
              </Card>
            )) : (
              <div className="col-span-full p-8 text-center text-muted-foreground bg-muted/20 rounded-xl border border-dashed">
                You haven't purchased any IPTV subscriptions yet.
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
