import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFlexyRecharge, useGetFlexyHistory, FlexyRechargeRequestOperator } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { arDZ } from "date-fns/locale";
import { Smartphone, CheckCircle2, XCircle, Clock, CreditCard, Copy, Check, Tag, ShoppingBag } from "lucide-react";
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
import { getGetWalletBalanceQueryKey } from "@workspace/api-client-react";

const OPERATORS = [
  { id: "mobilis", name: "موبيليس", color: "bg-emerald-500", activeClasses: "border-emerald-500 bg-emerald-500/10", prefix: ["06"] },
  { id: "djezzy", name: "جيزي", color: "bg-red-500", activeClasses: "border-red-500 bg-red-500/10", prefix: ["07"] },
  { id: "ooredoo", name: "أوريدو", color: "bg-orange-500", activeClasses: "border-orange-500 bg-orange-500/10", prefix: ["05"] },
];

const CARD_OPERATORS = [
  { id: "mobilis", name: "موبيليس", color: "bg-emerald-500", activeClasses: "border-emerald-500 bg-emerald-500/10" },
  { id: "djezzy", name: "جيزي", color: "bg-red-500", activeClasses: "border-red-500 bg-red-500/10" },
  { id: "ooredoo", name: "أوريدو", color: "bg-orange-500", activeClasses: "border-orange-500 bg-orange-500/10" },
  { id: "idoom", name: "إيدوم", color: "bg-blue-500", activeClasses: "border-blue-500 bg-blue-500/10" },
];

const DENOMINATIONS = [
  {
    value: 500,
    image: "/card-500.png",
    fallbackImage: null,
  },
  {
    value: 1000,
    image: "https://khamsat.hsoubcdn.com/images/services/57803/63d6d111467f59902fdb528e80e48bd2.jpg",
  },
  {
    value: 2000,
    image: "https://i.colnect.net/f/4852/746/Idoom-ADSL.jpg",
  },
];

interface CardGroup {
  operator: string;
  denomination: number;
  availableCount: number;
}

interface CardPurchase {
  id: string;
  operator: string;
  denomination: string;
  code: string;
  amountPaid: string;
  createdAt: string;
}

function useCardAvailability() {
  return useQuery({
    queryKey: ["flexy-cards-availability"],
    queryFn: async () => {
      const res = await fetch("/api/flexy/cards/availability", { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json() as Promise<{ groups: CardGroup[] }>;
    },
  });
}

function useMyCardPurchases() {
  return useQuery({
    queryKey: ["flexy-card-purchases"],
    queryFn: async () => {
      const res = await fetch("/api/flexy/cards/my-purchases", { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json() as Promise<{ purchases: CardPurchase[] }>;
    },
  });
}

function usePurchaseCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: { operator: string; denomination: number }) => {
      const res = await fetch("/api/flexy/cards/purchase", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw { data };
      return data as { purchase: CardPurchase; code: string; newBalance: string };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: getGetWalletBalanceQueryKey() });
      queryClient.invalidateQueries({ queryKey: ["flexy-cards-availability"] });
      queryClient.invalidateQueries({ queryKey: ["flexy-card-purchases"] });
    },
  });
}

function CardCodeModal({ code, operator, denomination, onClose }: { code: string; operator: string; denomination: number; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const opInfo = CARD_OPERATORS.find((o) => o.id === operator);

  const handleCopy = () => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <Card className="w-full max-w-sm p-6 shadow-2xl border-primary/20 space-y-5 text-center">
        <div className="flex flex-col items-center gap-2">
          <div className={`w-12 h-12 rounded-full ${opInfo?.color || "bg-gray-500"} flex items-center justify-center`}>
            <CreditCard className="w-6 h-6 text-white" />
          </div>
          <h2 className="text-xl font-bold">كود البطاقة</h2>
          <p className="text-sm text-muted-foreground">{opInfo?.name || operator} — {denomination} DA</p>
        </div>

        <div className="bg-muted rounded-xl p-4 border border-border">
          <p className="font-mono text-2xl font-bold tracking-widest text-primary" dir="ltr">{code}</p>
        </div>

        <div className="flex flex-col gap-2">
          <Button onClick={handleCopy} variant={copied ? "default" : "outline"} className="w-full gap-2">
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? "تم النسخ!" : "نسخ الكود"}
          </Button>
          <Button variant="ghost" onClick={onClose} className="w-full">إغلاق</Button>
        </div>

        <p className="text-xs text-muted-foreground">احتفظ بهذا الكود في مكان آمن. يمكنك الاطلاع عليه لاحقاً من قائمة "بطاقاتي".</p>
      </Card>
    </div>
  );
}

export default function FlexyPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [pageTab, setPageTab] = useState<"recharge" | "cards">("recharge");

  const [operator, setOperator] = useState<FlexyRechargeRequestOperator | null>(null);
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("");

  const [cardOperator, setCardOperator] = useState<string | null>(null);
  const [cardDenomination, setCardDenomination] = useState<number | null>(null);
  const [purchasedCode, setPurchasedCode] = useState<{ code: string; operator: string; denomination: number } | null>(null);
  const [confirmPurchase, setConfirmPurchase] = useState(false);
  const [showPurchased, setShowPurchased] = useState<CardPurchase | null>(null);

  const { data: historyData, refetch } = useGetFlexyHistory();
  const { data: availabilityData } = useCardAvailability();
  const { data: myPurchasesData } = useMyCardPurchases();
  const { mutate: purchaseCard, isPending: purchasePending } = usePurchaseCard();

  const { mutate: recharge, isPending } = useFlexyRecharge({
    mutation: {
      onSuccess: () => {
        toast({ title: "تم الشحن بنجاح", description: `تم إرسال ${amount} DA إلى ${phone}` });
        setPhone("");
        setAmount("");
        refetch();
        queryClient.invalidateQueries({ queryKey: getGetWalletBalanceQueryKey() });
      },
      onError: (err) => {
        toast({
          title: "فشل الشحن",
          description: err.data?.message || "رصيد غير كافٍ أو معلومات غير صحيحة",
          variant: "destructive"
        });
      }
    }
  });

  const handlePhoneChange = (val: string) => {
    setPhone(val);
    if (val.length >= 2) {
      const pref = val.substring(0, 2);
      const matched = OPERATORS.find(o => o.prefix.includes(pref));
      if (matched) setOperator(matched.id as FlexyRechargeRequestOperator);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!operator || !phone || !amount) return;
    recharge({
      data: {
        operator,
        phoneNumber: phone,
        amount: Number(amount)
      }
    });
  };

  const getAvailableCount = (op: string, denom: number) => {
    return availabilityData?.groups.find((g) => g.operator === op && g.denomination === denom)?.availableCount ?? 0;
  };

  const handleBuyCard = () => {
    if (!cardOperator || !cardDenomination) return;
    purchaseCard(
      { operator: cardOperator, denomination: cardDenomination },
      {
        onSuccess: (data) => {
          setPurchasedCode({ code: data.code, operator: cardOperator, denomination: cardDenomination });
          setConfirmPurchase(false);
        },
        onError: (err: unknown) => {
          const msg = (err as { data?: { message?: string } })?.data?.message;
          toast({
            title: "فشل شراء البطاقة",
            description: msg || "رصيد غير كافٍ أو لا توجد بطاقات متاحة",
            variant: "destructive",
          });
          setConfirmPurchase(false);
        },
      }
    );
  };

  return (
    <AppLayout>
      {purchasedCode && (
        <CardCodeModal
          code={purchasedCode.code}
          operator={purchasedCode.operator}
          denomination={purchasedCode.denomination}
          onClose={() => setPurchasedCode(null)}
        />
      )}

      {showPurchased && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <Card className="w-full max-w-sm p-6 shadow-2xl border-primary/20 space-y-5 text-center">
            <h2 className="text-xl font-bold">كود البطاقة</h2>
            <p className="text-sm text-muted-foreground">
              {CARD_OPERATORS.find((o) => o.id === showPurchased.operator)?.name || showPurchased.operator} — {showPurchased.denomination} DA
            </p>
            <div className="bg-muted rounded-xl p-4 border border-border">
              <p className="font-mono text-2xl font-bold tracking-widest text-primary" dir="ltr">{showPurchased.code}</p>
            </div>
            <Button
              onClick={() => {
                navigator.clipboard.writeText(showPurchased.code);
                toast({ title: "تم نسخ الكود" });
              }}
              variant="outline"
              className="w-full gap-2"
            >
              <Copy className="w-4 h-4" /> نسخ الكود
            </Button>
            <Button variant="ghost" onClick={() => setShowPurchased(null)} className="w-full">إغلاق</Button>
          </Card>
        </div>
      )}

      <div className="max-w-5xl mx-auto">
        <div className="mb-6">
          <h1 className="text-3xl font-display font-bold flex items-center gap-3">
            <Smartphone className="h-8 w-8 text-primary" />
            فليكسي DZ
          </h1>
          <p className="text-muted-foreground mt-2">شحن فوري وبطاقات رقمية للشبكات الجزائرية</p>
        </div>

        {/* Page Tabs */}
        <div className="flex rounded-xl border border-border/60 bg-card p-1 gap-1 mb-6 w-fit">
          <button
            onClick={() => setPageTab("recharge")}
            className={`px-5 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${pageTab === "recharge" ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-foreground"}`}
          >
            <Smartphone className="h-4 w-4" />
            شحن مباشر
          </button>
          <button
            onClick={() => setPageTab("cards")}
            className={`px-5 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${pageTab === "cards" ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-foreground"}`}
          >
            <CreditCard className="h-4 w-4" />
            بطاقات
          </button>
        </div>

        {/* === RECHARGE TAB === */}
        {pageTab === "recharge" && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
            <Card className="lg:col-span-2 p-6 shadow-xl border-primary/20 bg-gradient-to-b from-card to-card/50">
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-3">
                  <Label>اختر الشبكة</Label>
                  <div className="grid grid-cols-3 gap-3">
                    {OPERATORS.map(op => (
                      <button
                        key={op.id}
                        type="button"
                        onClick={() => setOperator(op.id as FlexyRechargeRequestOperator)}
                        className={`py-3 px-2 rounded-xl border-2 transition-all flex flex-col items-center justify-center gap-2 ${
                          operator === op.id ? op.activeClasses : 'border-border hover:border-border/80'
                        }`}
                      >
                        <div className={`w-3 h-3 rounded-full ${op.color}`} />
                        <span className="text-xs font-semibold">{op.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">رقم الهاتف</Label>
                  <Input
                    id="phone"
                    value={phone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    placeholder="مثال: 0555000000"
                    className="h-12 text-lg font-mono tracking-wider"
                    maxLength={10}
                    dir="ltr"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="amount">المبلغ (DA)</Label>
                  <div className="relative">
                    <Input
                      id="amount"
                      type="number"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="1000"
                      className="h-12 text-lg font-mono pl-12"
                      dir="ltr"
                    />
                    <span className="absolute left-4 top-3.5 font-bold text-muted-foreground">DA</span>
                  </div>
                  <div className="flex gap-2 mt-2">
                    {[100, 500, 1000, 2000].map(val => (
                      <span
                        key={val}
                        onClick={() => setAmount(val.toString())}
                        className="text-xs bg-muted hover:bg-muted/80 px-2 py-1 rounded cursor-pointer font-mono transition-colors"
                      >
                        +{val}
                      </span>
                    ))}
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full h-14 text-lg shadow-lg hover:-translate-y-1 transition-all"
                  disabled={!operator || phone.length !== 10 || !amount || isPending}
                >
                  {isPending ? "جارٍ المعالجة..." : `شحن ${amount ? amount + ' DA' : ''}`}
                </Button>
              </form>
            </Card>

            <Card className="lg:col-span-3 p-0 overflow-hidden flex flex-col shadow-md">
              <div className="p-6 border-b border-border/50 bg-muted/20">
                <h3 className="text-lg font-bold flex items-center gap-2">
                  <Clock className="h-5 w-5 text-muted-foreground" />
                  آخر عمليات الشحن
                </h3>
              </div>
              <div className="flex-1 overflow-auto p-0">
                {historyData?.recharges?.length ? (
                  <div className="divide-y divide-border/50">
                    {historyData.recharges.map((item) => (
                      <div key={item.id} className="p-4 flex items-center justify-between hover:bg-muted/10">
                        <div className="flex items-center gap-4">
                          <div className={`w-2 h-10 rounded-full ${OPERATORS.find(o => o.id === item.operator)?.color || 'bg-gray-500'}`} />
                          <div>
                            <p className="font-mono font-bold text-lg" dir="ltr">{item.phoneNumber}</p>
                            <p className="text-xs text-muted-foreground">
                              {OPERATORS.find(o => o.id === item.operator)?.name || item.operator} • {format(new Date(item.createdAt), "d MMM yyyy HH:mm", { locale: arDZ })}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-mono font-bold">{item.amount} DA</p>
                          <div className="flex items-center justify-end gap-1 mt-1">
                            {item.status === 'completed' ? (
                              <><CheckCircle2 className="w-3 h-3 text-emerald-500" /><span className="text-[10px] text-emerald-500 uppercase tracking-wider font-bold">ناجح</span></>
                            ) : (
                              <><XCircle className="w-3 h-3 text-destructive" /><span className="text-[10px] text-destructive uppercase tracking-wider font-bold">فاشل</span></>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="h-full flex items-center justify-center text-muted-foreground p-12">
                    لا توجد عمليات شحن سابقة.
                  </div>
                )}
              </div>
            </Card>
          </div>
        )}

        {/* === CARDS TAB === */}
        {pageTab === "cards" && (
          <div className="space-y-8">
            {/* Step 1: Select Operator */}
            <div>
              <h2 className="text-lg font-bold mb-3 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs flex items-center justify-center font-bold">1</span>
                اختر المتعامل
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {CARD_OPERATORS.map((op) => (
                  <button
                    key={op.id}
                    onClick={() => { setCardOperator(op.id); setCardDenomination(null); }}
                    className={`py-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${
                      cardOperator === op.id ? op.activeClasses : "border-border hover:border-border/80"
                    }`}
                  >
                    <div className={`w-4 h-4 rounded-full ${op.color}`} />
                    <span className="text-sm font-semibold">{op.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Step 2: Select Denomination */}
            {cardOperator && (
              <div>
                <h2 className="text-lg font-bold mb-3 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs flex items-center justify-center font-bold">2</span>
                  اختر الفئة السعرية
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {DENOMINATIONS.map((denom) => {
                    const available = getAvailableCount(cardOperator, denom.value);
                    const isSelected = cardDenomination === denom.value;
                    return (
                      <button
                        key={denom.value}
                        onClick={() => available > 0 && setCardDenomination(denom.value)}
                        disabled={available === 0}
                        className={`relative rounded-xl border-2 overflow-hidden transition-all flex flex-col ${
                          isSelected ? "border-primary shadow-lg scale-[1.02]" : available === 0 ? "border-border opacity-60 cursor-not-allowed" : "border-border hover:border-primary/50"
                        }`}
                      >
                        <div className="h-36 bg-muted overflow-hidden">
                          <img
                            src={denom.image}
                            alt={`${denom.value} DA`}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display = "none";
                            }}
                          />
                        </div>
                        <div className="p-3 text-right bg-card">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              <div className={`w-1.5 h-1.5 rounded-full ${available > 0 ? "bg-emerald-500" : "bg-red-500"}`} />
                              <span className={`text-xs font-medium ${available > 0 ? "text-emerald-600" : "text-red-500"}`}>
                                {available > 0 ? `${available} متاح` : "غير متاح"}
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Tag className="w-3.5 h-3.5 text-primary" />
                              <span className="font-bold font-mono text-primary">{denom.value} DA</span>
                            </div>
                          </div>
                        </div>
                        {isSelected && (
                          <div className="absolute top-2 right-2">
                            <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center">
                              <Check className="w-3.5 h-3.5 text-white" />
                            </div>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Step 3: Buy */}
            {cardOperator && cardDenomination && (
              <div>
                <Card className="p-5 border-primary/20 bg-primary/5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold">{CARD_OPERATORS.find((o) => o.id === cardOperator)?.name} — {cardDenomination} DA</p>
                      <p className="text-sm text-muted-foreground mt-0.5">سيتم خصم {cardDenomination} DA من رصيدك</p>
                    </div>
                    {!confirmPurchase ? (
                      <Button onClick={() => setConfirmPurchase(true)} className="gap-2 shadow">
                        <CreditCard className="w-4 h-4" />
                        شراء
                      </Button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => setConfirmPurchase(false)}>إلغاء</Button>
                        <Button
                          size="sm"
                          className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                          disabled={purchasePending}
                          onClick={handleBuyCard}
                        >
                          {purchasePending ? "جارٍ المعالجة..." : "تأكيد الشراء"}
                        </Button>
                      </div>
                    )}
                  </div>
                  {confirmPurchase && (
                    <p className="text-xs text-amber-600 mt-3">⚠️ هل أنت متأكد؟ سيتم خصم {cardDenomination} DA من رصيدك وعرض الكود فوراً.</p>
                  )}
                </Card>
              </div>
            )}

            {/* My Card Purchases */}
            <div>
              <h2 className="text-lg font-bold mb-3 flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-primary" />
                بطاقاتي المشتراة
              </h2>
              {myPurchasesData?.purchases?.length ? (
                <div className="grid gap-3">
                  {myPurchasesData.purchases.map((p) => {
                    const opInfo = CARD_OPERATORS.find((o) => o.id === p.operator);
                    return (
                      <Card key={p.id} className="p-4 flex items-center justify-between hover:bg-muted/10 transition-colors">
                        <div className="flex items-center gap-4">
                          <div className={`w-2 h-10 rounded-full ${opInfo?.color || "bg-gray-500"}`} />
                          <div>
                            <p className="font-semibold text-sm">{opInfo?.name || p.operator} — {p.denomination} DA</p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {format(new Date(p.createdAt), "d MMM yyyy HH:mm", { locale: arDZ })}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <p className="font-mono font-bold text-sm text-muted-foreground">{p.amountPaid} DA</p>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setShowPurchased(p)}
                            className="gap-1.5 text-xs"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            عرض الكود
                          </Button>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              ) : (
                <div className="py-12 text-center text-muted-foreground border border-border/40 rounded-xl bg-muted/10">
                  <ShoppingBag className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p>لم تقم بشراء أي بطاقة بعد</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
