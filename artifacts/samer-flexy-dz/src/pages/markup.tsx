import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Loader2, TrendingUp, Smartphone, Tv, Gamepad2, Save } from "lucide-react";

const MARKUP_OPTIONS = [2, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50];

type MarkupConfig = { flexy?: number; iptv?: number; games?: number };

async function fetchMarkup(): Promise<{ markupConfig: MarkupConfig }> {
  const res = await fetch("/api/markup/config", { credentials: "include" });
  return res.json();
}

export default function MarkupPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["markup-config"],
    queryFn: fetchMarkup,
  });

  const [local, setLocal] = useState<MarkupConfig>({});

  const config: MarkupConfig = {
    flexy: 5, iptv: 5, games: 5,
    ...(data?.markupConfig ?? {}),
    ...local,
  };

  const mutation = useMutation({
    mutationFn: async (cfg: MarkupConfig) => {
      const res = await fetch("/api/markup/config", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cfg),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.message ?? "فشل الحفظ");
      return d;
    },
    onSuccess: (d) => {
      toast({ title: `✅ ${d.message}` });
      setLocal({});
      queryClient.invalidateQueries({ queryKey: ["markup-config"] });
    },
    onError: (e: Error) => {
      toast({ title: "فشل الحفظ", description: e.message, variant: "destructive" });
    },
  });

  const services = [
    {
      key: "flexy" as const,
      label: "شحن فليكسي",
      desc: "هامش الربح على عمليات شحن فليكسي",
      icon: Smartphone,
      color: "text-blue-500",
      bg: "bg-blue-500/10",
    },
    {
      key: "iptv" as const,
      label: "اشتراكات IPTV",
      desc: "هامش الربح على اشتراكات IPTV",
      icon: Tv,
      color: "text-purple-500",
      bg: "bg-purple-500/10",
    },
    {
      key: "games" as const,
      label: "شحن الألعاب",
      desc: "هامش الربح على شحن الألعاب",
      icon: Gamepad2,
      color: "text-green-500",
      bg: "bg-green-500/10",
    },
  ];

  return (
    <AppLayout>
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="animate-spin w-8 h-8 text-primary" />
        </div>
      ) : (
        <div className="max-w-2xl mx-auto p-4 md:p-6 space-y-6" dir="rtl">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-bold">هوامش الربح</h1>
              <p className="text-sm text-muted-foreground">تحديد نسبة ربحك على كل خدمة</p>
            </div>
          </div>

          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="pt-4 pb-3">
              <p className="text-sm text-primary font-medium">
                💡 هامش الربح هو النسبة التي تضيفها فوق سعر التكلفة. مثلاً: 10% على سعر 100 دج = بيع بـ 110 دج.
              </p>
            </CardContent>
          </Card>

          <div className="space-y-4">
            {services.map(({ key, label, desc, icon: Icon, color, bg }) => (
              <Card key={key} className="border-border/60">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center shrink-0`}>
                      <Icon className={`w-5 h-5 ${color}`} />
                    </div>
                    <div className="flex-1">
                      <CardTitle className="text-base">{label}</CardTitle>
                      <CardDescription className="text-xs">{desc}</CardDescription>
                    </div>
                    <span className={`text-2xl font-bold ${color}`}>{config[key]}%</span>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {MARKUP_OPTIONS.map((v) => (
                      <button
                        key={v}
                        onClick={() => setLocal((p) => ({ ...p, [key]: v }))}
                        className={`px-3 py-1.5 rounded-lg text-sm font-semibold border transition-all ${
                          config[key] === v
                            ? "bg-primary text-primary-foreground border-primary scale-105 shadow-sm"
                            : "bg-muted hover:bg-muted/70 border-transparent text-muted-foreground"
                        }`}
                      >
                        {v}%
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Button
            className="w-full gap-2"
            size="lg"
            disabled={mutation.isPending || Object.keys(local).length === 0}
            onClick={() => mutation.mutate(config)}
          >
            {mutation.isPending ? (
              <Loader2 className="animate-spin w-4 h-4" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            حفظ هوامش الربح
          </Button>
        </div>
      )}
    </AppLayout>
  );
}
