import { useState, useRef } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFlexyRecharge, useGetFlexyHistory, FlexyRechargeRequestOperator } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { arDZ } from "date-fns/locale";
import { Smartphone, CheckCircle2, XCircle, Clock, CreditCard, Copy, Check, ShoppingBag, Download, Printer } from "lucide-react";
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
import { getGetWalletBalanceQueryKey, getGetDashboardStatsQueryKey } from "@workspace/api-client-react";
import { QRCodeSVG } from "qrcode.react";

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

const MOBILE_DENOMINATIONS = [100, 500, 1000, 2000];
const IDOOM_DENOMINATIONS = [500, 1000, 2000];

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
      queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
      queryClient.invalidateQueries({ queryKey: ["flexy-cards-availability"] });
      queryClient.invalidateQueries({ queryKey: ["flexy-card-purchases"] });
    },
  });
}

function CardReceiptModal({ code, operator, denomination, purchaseDate, onClose }: {
  code: string; operator: string; denomination: number; purchaseDate?: string; onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const receiptRef = useRef<HTMLDivElement>(null);
  const opInfo = CARD_OPERATORS.find((o) => o.id === operator);
  const dateStr = purchaseDate ? format(new Date(purchaseDate), "d MMM yyyy  HH:mm", { locale: arDZ }) : format(new Date(), "d MMM yyyy  HH:mm", { locale: arDZ });

  const handleCopy = () => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handlePrint = () => {
    const printContent = receiptRef.current?.innerHTML;
    if (!printContent) return;
    const win = window.open("", "_blank", "width=400,height=600");
    if (!win) return;
    win.document.write(`
      <html><head><title>إيصال بطاقة تعبئة</title>
      <style>
        body { font-family: Arial, sans-serif; direction: rtl; text-align: center; padding: 20px; background: #fff; color: #000; }
        .receipt { max-width: 320px; margin: auto; border: 2px dashed #ccc; border-radius: 12px; padding: 20px; }
        .code { font-family: monospace; font-size: 24px; font-weight: bold; letter-spacing: 4px; color: #1a1a1a; padding: 12px; background: #f5f5f5; border-radius: 8px; }
        .label { font-size: 12px; color: #666; margin: 4px 0; }
        .title { font-size: 18px; font-weight: bold; margin: 8px 0; }
        canvas, img { display: block; margin: 12px auto; }
      </style></head><body>
      ${printContent}
      </body></html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); win.close(); }, 500);
  };

  const handleDownloadPDF = async () => {
    if (!receiptRef.current) return;
    try {
      const { default: html2canvas } = await import("html2canvas");
      const { default: jsPDF } = await import("jspdf");
      const canvas = await html2canvas(receiptRef.current, { scale: 2, backgroundColor: "#ffffff", useCORS: true });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: [80, 130] });
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);
      pdf.save(`بطاقة-${operator}-${denomination}DA-${code.slice(0, 8)}.pdf`);
    } catch {
      window.print();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-xs">
        <div ref={receiptRef} className="receipt-card bg-white dark:bg-gray-900 rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-600 p-5 space-y-4 text-center shadow-2xl">
          <div className="flex flex-col items-center gap-1 pt-1">
            <div className={`w-10 h-10 rounded-full ${opInfo?.color || "bg-gray-500"} flex items-center justify-center`}>
              <CreditCard className="w-5 h-5 text-white" />
            </div>
            <p className="font-bold text-lg text-gray-900 dark:text-gray-100">إيصال بطاقة تعبئة</p>
            <p className="text-sm text-gray-500">SAMER FLEXY DZ</p>
          </div>

          <div className="border-t border-dashed border-gray-300 dark:border-gray-600 pt-3 space-y-1">
            <p className="text-xs text-gray-500">المتعامل</p>
            <p className="font-bold text-gray-900 dark:text-gray-100">{opInfo?.name || operator}</p>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-gray-500">الفئة السعرية</p>
            <p className="font-mono font-bold text-xl text-gray-900 dark:text-gray-100">{denomination} <span className="text-sm font-normal">DA</span></p>
          </div>

          <div className="bg-gray-100 dark:bg-gray-800 rounded-xl p-3 space-y-1">
            <p className="text-xs text-gray-500">كود البطاقة</p>
            <p className="font-mono font-bold text-2xl tracking-widest text-gray-900 dark:text-gray-100" dir="ltr">{code}</p>
          </div>

          <div className="flex justify-center py-1">
            <QRCodeSVG value={code} size={100} level="M" includeMargin bgColor="#ffffff" fgColor="#1a1a1a" />
          </div>

          <div className="border-t border-dashed border-gray-300 dark:border-gray-600 pt-2 space-y-0.5">
            <p className="text-xs text-gray-400">{dateStr}</p>
            <p className="text-[10px] text-gray-400">SAMER FLEXY DZ — بطاقة رقمية</p>
          </div>
        </div>

        <div className="mt-3 space-y-2">
          <div className="grid grid-cols-3 gap-2">
            <Button size="sm" variant={copied ? "default" : "outline"} onClick={handleCopy} className="gap-1 text-xs">
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copied ? "تم!" : "نسخ"}
            </Button>
            <Button size="sm" variant="outline" onClick={handlePrint} className="gap-1 text-xs">
              <Printer className="w-3 h-3" /> طباعة
            </Button>
            <Button size="sm" variant="outline" onClick={handleDownloadPDF} className="gap-1 text-xs">
              <Download className="w-3 h-3" /> PDF
            </Button>
          </div>
          <Button variant="ghost" onClick={onClose} className="w-full text-sm">إغلاق</Button>
        </div>
      </div>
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
        <CardReceiptModal
          code={purchasedCode.code}
          operator={purchasedCode.operator}
          denomination={purchasedCode.denomination}
          onClose={() => setPurchasedCode(null)}
        />
      )}

      {showPurchased && (
        <CardReceiptModal
          code={showPurchased.code}
          operator={showPurchased.operator}
          denomination={Number(showPurchased.denomination)}
          purchaseDate={showPurchased.createdAt}
          onClose={() => setShowPurchased(null)}
        />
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
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(cardOperator === "idoom" ? IDOOM_DENOMINATIONS : MOBILE_DENOMINATIONS).map((value) => {
                    const available = getAvailableCount(cardOperator, value);
                    const isSelected = cardDenomination === value;
                    const opInfo = CARD_OPERATORS.find((o) => o.id === cardOperator);
                    return (
                      <button
                        key={value}
                        onClick={() => available > 0 && setCardDenomination(value)}
                        disabled={available === 0}
                        className={`relative rounded-xl border-2 p-4 transition-all flex flex-col items-center gap-3 ${
                          isSelected
                            ? `${opInfo?.activeClasses || "border-primary bg-primary/10"} shadow-lg scale-[1.02]`
                            : available === 0
                            ? "border-border opacity-50 cursor-not-allowed"
                            : "border-border hover:border-primary/50 bg-card"
                        }`}
                      >
                        <div className="text-center">
                          <span className="font-mono font-bold text-2xl text-foreground">{value}</span>
                          <span className="text-sm font-semibold text-muted-foreground ms-1">DA</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className={`w-1.5 h-1.5 rounded-full ${available > 0 ? "bg-emerald-500" : "bg-red-500"}`} />
                          <span className={`text-xs font-medium ${available > 0 ? "text-emerald-600" : "text-red-500"}`}>
                            {available > 0 ? `${available} متاح` : "غير متاح"}
                          </span>
                        </div>
                        {isSelected && (
                          <div className="absolute top-2 left-2">
                            <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                              <Check className="w-3 h-3 text-white" />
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
