import { useState, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { TrendingUp, Save, RefreshCw, Info } from "lucide-react";

type PriceSection = Record<string, number>;
type PriceConfig = {
  flexy: PriceSection;
  cards_mobile: PriceSection;
  idoom_cards: PriceSection;
  idoom_direct: PriceSection;
};

const SECTION_LABELS: Record<keyof PriceConfig, string> = {
  flexy: "شحن فليكسي مباشر (رقم الهاتف) — موبيليس/جيزي/أوريدو",
  cards_mobile: "بطاقات التعبئة — موبيليس/جيزي/أوريدو",
  idoom_cards: "بطاقات إيدوم للأنترنت",
  idoom_direct: "شحن إيدوم مباشر (ADSL/Fiber/4G)",
};

const DEFAULT_COST: PriceConfig = {
  flexy: { 100: 98, 500: 480, 1000: 950, 2000: 1950 },
  cards_mobile: { 100: 98, 500: 480, 1000: 950, 2000: 1950 },
  idoom_cards: { 500: 480, 1000: 970, 1500: 1450, 2000: 1950 },
  idoom_direct: { 500: 480, 1000: 980, 2000: 1950 },
};

export default function RetailPricingPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [costPrices, setCostPrices] = useState<PriceConfig>(DEFAULT_COST);
  const [retailConfig, setRetailConfig] = useState<PriceConfig>({ flexy: {}, cards_mobile: {}, idoom_cards: {}, idoom_direct: {} });

  const fetchConfig = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/retail-price-config`, { credentials: "include" });
      const data = await res.json() as { costPrices: PriceConfig; retailPriceConfig: PriceConfig };
      if (data.costPrices) setCostPrices(data.costPrices);
      if (data.retailPriceConfig) setRetailConfig(data.retailPriceConfig);
    } catch {
      toast({ title: "خطأ في جلب الأسعار", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchConfig(); }, []);

  const handlePriceChange = (section: keyof PriceConfig, denom: string, value: string) => {
    const num = parseFloat(value);
    setRetailConfig(prev => ({
      ...prev,
      [section]: { ...prev[section], [denom]: isNaN(num) ? 0 : num },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/retail-price-config`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(retailConfig),
      });
      const data = await res.json() as { message?: string };
      if (res.ok) {
        toast({ title: "تم الحفظ", description: data.message ?? "تم تحديث أسعار التجزئة" });
      } else {
        toast({ title: "خطأ", description: "فشل في الحفظ", variant: "destructive" });
      }
    } catch {
      toast({ title: "خطأ في الاتصال", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <AppLayout><div className="animate-pulse p-8 text-muted-foreground">جارٍ التحميل...</div></AppLayout>;
  }

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <TrendingUp className="h-6 w-6 text-primary" />
              أسعار التجزئة
            </h1>
            <p className="text-muted-foreground text-sm mt-1">حدد الأسعار التي يدفعها تجار التجزئة التابعون لك</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={fetchConfig} className="gap-1">
              <RefreshCw className="w-4 h-4" /> تحديث
            </Button>
            <Button onClick={handleSave} disabled={saving} className="gap-1">
              <Save className="w-4 h-4" />
              {saving ? "جارٍ الحفظ..." : "حفظ الأسعار"}
            </Button>
          </div>
        </div>

        <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4 flex gap-3 items-start">
          <Info className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
          <div className="text-sm text-blue-300">
            <p className="font-semibold mb-1">كيف يعمل نظام الأسعار؟</p>
            <p>أنت تدفع سعر التكلفة المحدد من المطور. تجار التجزئة يدفعون السعر الذي تحدده هنا (الافتراضي = القيمة الاسمية الكاملة). الفرق بين ما يدفعه التاجر وتكلفتك هو ربحك المباشر. الزبون دائماً يستقبل القيمة الاسمية الكاملة على وصله.</p>
          </div>
        </div>

        {(Object.keys(SECTION_LABELS) as (keyof PriceConfig)[]).map(section => {
          const cost = costPrices[section] ?? {};
          const retail = retailConfig[section] ?? {};
          const denoms = Object.keys(cost).map(Number).sort((a, b) => a - b);

          return (
            <Card key={section} className="p-5 border-border/50">
              <h3 className="font-bold text-base mb-4 text-foreground">{SECTION_LABELS[section]}</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border/50">
                      <th className="text-right py-2 px-3 text-muted-foreground font-medium">الفئة</th>
                      <th className="text-center py-2 px-3 text-muted-foreground font-medium">سعر تكلفتك</th>
                      <th className="text-center py-2 px-3 text-muted-foreground font-medium">سعر التجزئة</th>
                      <th className="text-center py-2 px-3 text-muted-foreground font-medium">هامش ربحك</th>
                    </tr>
                  </thead>
                  <tbody>
                    {denoms.map(denom => {
                      const costPrice = cost[denom] ?? denom;
                      const retailPrice = retail[String(denom)] ?? denom;
                      const margin = retailPrice - costPrice;
                      return (
                        <tr key={denom} className="border-b border-border/30 hover:bg-muted/10">
                          <td className="py-3 px-3 font-mono font-bold text-primary">{denom} DA</td>
                          <td className="py-3 px-3 text-center">
                            <span className="font-mono text-muted-foreground bg-muted px-2 py-1 rounded">{costPrice} DA</span>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <Input
                              type="number"
                              value={retail[String(denom)] ?? denom}
                              onChange={e => handlePriceChange(section, String(denom), e.target.value)}
                              className="w-28 text-center font-mono h-8 mx-auto"
                              min={costPrice}
                              max={denom * 1.5}
                              step={1}
                            />
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span className={`font-mono font-bold ${margin > 0 ? "text-emerald-500" : margin < 0 ? "text-red-500" : "text-muted-foreground"}`}>
                              {margin > 0 ? "+" : ""}{margin.toFixed(0)} DA
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          );
        })}
      </div>
    </AppLayout>
  );
}
