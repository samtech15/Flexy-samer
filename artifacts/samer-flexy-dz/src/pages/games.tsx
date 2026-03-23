import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useListGameProducts, usePurchaseGame, useListGamePurchases, ListGameProductsGame } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Gamepad2, Key, Target, Flame } from "lucide-react";
import { format } from "date-fns";
import { arDZ } from "date-fns/locale";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

const GAME_TABS = [
  { id: "freefire", name: "فري فاير", icon: Flame, activeClasses: "bg-orange-500 text-white shadow-lg shadow-orange-500/30" },
  { id: "pubg", name: "PUBG موبايل", icon: Target, activeClasses: "bg-yellow-500 text-white shadow-lg shadow-yellow-500/30" },
  { id: "steam", name: "محفظة ستيم", icon: Gamepad2, activeClasses: "bg-blue-500 text-white shadow-lg shadow-blue-500/30" },
];

const GAME_NAMES: Record<string, string> = {
  freefire: "فري فاير",
  pubg: "PUBG",
  steam: "ستيم",
};

export default function GamesPage() {
  const [activeTab, setActiveTab] = useState<ListGameProductsGame>("freefire");
  const { toast } = useToast();
  const [playerId, setPlayerId] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const { data: productsData, isLoading } = useListGameProducts({ game: activeTab });
  const { data: purchasesData, refetch } = useListGamePurchases();

  const { mutate: purchase, isPending } = usePurchaseGame({
    mutation: {
      onSuccess: (data) => {
        toast({ title: "تم الشراء بنجاح", description: `الرمز: ${data.code}` });
        setDialogOpen(false);
        setPlayerId("");
        refetch();
      },
      onError: (err) => toast({ title: "فشل الشراء", description: err.data?.message, variant: "destructive" })
    }
  });

  const handlePurchase = () => {
    if (!selectedProduct) return;
    purchase({ data: { productId: selectedProduct, playerId: playerId || undefined } });
  };

  return (
    <AppLayout>
      <div className="space-y-8 max-w-6xl mx-auto">
        <div>
          <h1 className="text-3xl font-display font-bold flex items-center gap-3">
            <Gamepad2 className="h-8 w-8 text-primary" />
            شحن الألعاب
          </h1>
          <p className="text-muted-foreground mt-2">تسليم رقمي فوري لألعابك المفضلة.</p>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
          {GAME_TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as ListGameProductsGame)}
              className={`px-6 py-3 rounded-full font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                activeTab === tab.id 
                  ? tab.activeClasses
                  : "bg-card border border-border hover:bg-muted"
              }`}
            >
              <tab.icon className="w-5 h-5" />
              {tab.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {isLoading ? (
            Array(4).fill(0).map((_, i) => <Card key={i} className="h-32 animate-pulse" />)
          ) : productsData?.products.filter(p => p.isActive).map(product => (
            <Dialog key={product.id} open={dialogOpen && selectedProduct === product.id} onOpenChange={(open) => {
              if (open) setSelectedProduct(product.id);
              setDialogOpen(open);
            }}>
              <DialogTrigger asChild>
                <Card className="p-5 cursor-pointer hover:border-primary transition-all hover:shadow-md group">
                  <h3 className="font-bold text-lg">{product.name}</h3>
                  <p className="text-sm text-muted-foreground mt-1 line-clamp-2 min-h-10">{product.description}</p>
                  <div className="mt-4 pt-4 border-t border-border flex items-center justify-between">
                    <span className="font-mono font-bold text-lg text-primary">{product.price} DA</span>
                    <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded font-semibold group-hover:bg-primary group-hover:text-primary-foreground transition-colors">اشترِ</span>
                  </div>
                </Card>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>شراء {product.name}</DialogTitle>
                </DialogHeader>
                <div className="space-y-6 py-4">
                  <div className="bg-muted p-4 rounded-lg flex justify-between items-center">
                    <span className="font-medium text-muted-foreground">السعر</span>
                    <span className="font-mono text-xl font-bold text-foreground">{product.price} DA</span>
                  </div>
                  
                  {activeTab !== 'steam' && (
                    <div className="space-y-2">
                      <Label>معرف اللاعب / Tag</Label>
                      <Input 
                        placeholder="أدخل معرف اللاعب للشحن المباشر" 
                        value={playerId}
                        onChange={(e) => setPlayerId(e.target.value)}
                        className="h-12 font-mono"
                        dir="ltr"
                      />
                      <p className="text-xs text-muted-foreground">اتركه فارغاً للحصول على رمز كوبون فقط.</p>
                    </div>
                  )}

                  <Button className="w-full h-12 text-lg" onClick={handlePurchase} disabled={isPending}>
                    {isPending ? "جارٍ المعالجة..." : "تأكيد الشراء"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          ))}
        </div>

        <div className="pt-8">
          <h2 className="text-2xl font-display font-bold mb-6">آخر المشتريات</h2>
          <Card className="overflow-hidden border-border/50">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="text-xs text-muted-foreground uppercase bg-muted/50">
                  <tr>
                    <th className="px-6 py-4">اللعبة والمنتج</th>
                    <th className="px-6 py-4">معرف اللاعب / الرمز</th>
                    <th className="px-6 py-4 text-left">التاريخ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {purchasesData?.purchases.map(p => (
                    <tr key={p.id} className="hover:bg-muted/20">
                      <td className="px-6 py-4 font-medium">
                        <span className="block text-xs text-muted-foreground mb-0.5">{GAME_NAMES[p.product?.game || ""] || p.product?.game}</span>
                        {p.product?.name}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1">
                          {p.playerId && <span className="text-xs" dir="ltr">ID: {p.playerId}</span>}
                          <span className="font-mono bg-primary/10 text-primary px-2 py-1 rounded w-fit flex items-center gap-1 font-bold tracking-wider" dir="ltr">
                            <Key className="w-3 h-3" /> {p.code}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-left text-muted-foreground whitespace-nowrap">
                        {format(new Date(p.createdAt), "d MMM، HH:mm", { locale: arDZ })}
                      </td>
                    </tr>
                  ))}
                  {!purchasesData?.purchases.length && (
                    <tr>
                      <td colSpan={3} className="px-6 py-8 text-center text-muted-foreground">لا توجد مشتريات بعد</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
