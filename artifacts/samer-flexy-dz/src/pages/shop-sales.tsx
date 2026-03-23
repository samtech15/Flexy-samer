import { useState, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useListSales, useCreateSale, useListInventory, type Sale } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { ShoppingCart, Plus, Package, FileText, TrendingUp, Printer, QrCode } from "lucide-react";
import { format } from "date-fns";
import { arDZ } from "date-fns/locale";

interface InvoiceData {
  invoiceNumber: string;
  saleId: string;
  date: string;
  seller: { name: string; referralCode: string | null };
  customer: { name: string; phone: string | null };
  item: { name: string; category: string | null; quantity: number; unitPrice: string; totalAmount: string };
  notes: string | null;
  qrData: string;
}

function InvoiceDialog({ saleId, onClose }: { saleId: string; onClose: () => void }) {
  const [invoice, setInvoice] = useState<InvoiceData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/shop/sales/${saleId}/invoice`, { credentials: "include" })
      .then((res) => {
        if (!res.ok) throw new Error("الفاتورة غير موجودة");
        return res.json() as Promise<InvoiceData>;
      })
      .then((data) => {
        if (!cancelled) setInvoice(data);
      })
      .catch(() => {
        if (!cancelled) setError("فشل تحميل الفاتورة");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [saleId]);

  const qrUrl = invoice
    ? `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(invoice.qrData)}`
    : null;

  const handlePrint = () => window.print();
  const handleDownloadPdf = () => {
    window.open(`/api/shop/sales/${saleId}/invoice/pdf`, "_blank");
  };

  return (
    <DialogContent className="max-w-lg">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5" />
          الفاتورة
        </DialogTitle>
      </DialogHeader>
      {loading && <div className="text-center py-8 text-muted-foreground">جارٍ التحميل...</div>}
      {error && <div className="text-center py-8 text-destructive">{error}</div>}
      {invoice && (
        <div className="space-y-4" id="invoice-print-area">
          <div className="flex justify-between items-start border-b pb-4">
            <div>
              <h2 className="text-xl font-bold">سامر فليكسي DZ</h2>
              <p className="text-sm text-muted-foreground">فاتورة #{invoice.invoiceNumber}</p>
              <p className="text-sm text-muted-foreground">{format(new Date(invoice.date), "d MMM yyyy، HH:mm", { locale: arDZ })}</p>
            </div>
            {qrUrl && (
              <img src={qrUrl} alt="رمز QR الفاتورة" className="w-20 h-20 rounded" />
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="font-semibold text-muted-foreground uppercase text-xs mb-1">البائع</p>
              <p className="font-medium">{invoice.seller.name}</p>
              {invoice.seller.referralCode && (
                <p className="text-muted-foreground text-xs" dir="ltr">Code: {invoice.seller.referralCode}</p>
              )}
            </div>
            <div>
              <p className="font-semibold text-muted-foreground uppercase text-xs mb-1">العميل</p>
              <p className="font-medium">{invoice.customer.name}</p>
              {invoice.customer.phone && (
                <p className="text-muted-foreground text-xs" dir="ltr">{invoice.customer.phone}</p>
              )}
            </div>
          </div>

          <div className="rounded-lg border overflow-hidden text-sm">
            <table className="w-full">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-right p-3 font-medium">المنتج</th>
                  <th className="text-right p-3 font-medium">الكمية</th>
                  <th className="text-right p-3 font-medium">السعر</th>
                  <th className="text-left p-3 font-medium">المجموع</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t">
                  <td className="p-3">{invoice.item.name}</td>
                  <td className="p-3 text-right">{invoice.item.quantity}</td>
                  <td className="p-3 text-right font-mono">{invoice.item.unitPrice} DA</td>
                  <td className="p-3 text-left font-mono font-bold">{invoice.item.totalAmount} DA</td>
                </tr>
              </tbody>
              <tfoot className="bg-muted/30 border-t">
                <tr>
                  <td colSpan={3} className="p-3 font-bold text-right">المجموع الكلي</td>
                  <td className="p-3 text-left font-mono font-bold text-lg text-primary">{invoice.item.totalAmount} DA</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {invoice.notes && (
            <div className="text-sm">
              <p className="font-semibold text-muted-foreground uppercase text-xs mb-1">ملاحظات</p>
              <p>{invoice.notes}</p>
            </div>
          )}

          <div className="flex items-center gap-2 text-xs text-muted-foreground border-t pt-3">
            <QrCode className="h-3 w-3" />
            <span className="font-mono truncate" dir="ltr">{invoice.qrData}</span>
          </div>

          <div className="flex gap-2">
            <Button onClick={handlePrint} variant="outline" className="flex-1 gap-2">
              <Printer className="h-4 w-4" />
              طباعة
            </Button>
            <Button onClick={handleDownloadPdf} className="flex-1 gap-2">
              <FileText className="h-4 w-4" />
              تحميل PDF
            </Button>
          </div>
        </div>
      )}
    </DialogContent>
  );
}

export default function ShopSalesPage() {
  const { data: salesData, refetch } = useListSales();
  const { data: inventoryData } = useListInventory({});
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [invoiceSaleId, setInvoiceSaleId] = useState<string | null>(null);
  const [form, setForm] = useState({ inventoryId: "", quantity: "1", customerName: "", customerPhone: "", notes: "" });

  const { mutate: create, isPending } = useCreateSale({
    mutation: {
      onSuccess: (sale: Sale) => {
        toast({ title: "تم تسجيل البيع", description: `المجموع: ${sale.totalAmount} DA` });
        setOpen(false);
        setForm({ inventoryId: "", quantity: "1", customerName: "", customerPhone: "", notes: "" });
        refetch();
      },
      onError: (err: { data?: { message?: string } }) => {
        const msg = err?.data?.message || "خطأ أثناء البيع";
        toast({ title: "خطأ", description: msg, variant: "destructive" });
      },
    },
  });

  const handleCreate = () => {
    create({
      data: {
        inventoryId: form.inventoryId,
        quantity: parseInt(form.quantity),
        customerName: form.customerName || undefined,
        customerPhone: form.customerPhone || undefined,
        notes: form.notes || undefined,
      },
    });
  };

  const sales = salesData?.sales || [];
  const inventory = inventoryData?.items || [];
  const selectedItem = inventory.find((i) => i.id === form.inventoryId);
  const estimatedTotal = selectedItem
    ? (parseFloat(selectedItem.sellPrice) * parseInt(form.quantity || "0")).toFixed(2)
    : "0.00";
  const totalRevenue = sales.reduce((sum, s) => sum + parseFloat(s.totalAmount), 0).toFixed(2);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">المبيعات</h1>
            <p className="text-muted-foreground mt-1">سجل المبيعات وتسجيل عمليات بيع جديدة</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                بيع جديد
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>تسجيل عملية بيع</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-2">
                <div>
                  <Label>المنتج</Label>
                  <Select value={form.inventoryId} onValueChange={(v) => setForm((f) => ({ ...f, inventoryId: v }))}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="اختر منتجاً..." />
                    </SelectTrigger>
                    <SelectContent>
                      {inventory
                        .filter((i) => i.quantity > 0)
                        .map((item) => (
                          <SelectItem key={item.id} value={item.id}>
                            {item.name} — {item.sellPrice} DA (المخزون: {item.quantity})
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>الكمية</Label>
                  <Input
                    type="number"
                    min="1"
                    value={form.quantity}
                    onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))}
                    className="mt-1"
                    dir="ltr"
                  />
                </div>
                {selectedItem && (
                  <Card className="p-4 bg-primary/5 border-primary/20">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">المجموع التقديري</span>
                      <span className="font-mono font-bold text-lg text-primary">{estimatedTotal} DA</span>
                    </div>
                  </Card>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>اسم العميل (اختياري)</Label>
                    <Input
                      value={form.customerName}
                      onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value }))}
                      placeholder="الاسم..."
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label>هاتف العميل (اختياري)</Label>
                    <Input
                      value={form.customerPhone}
                      onChange={(e) => setForm((f) => ({ ...f, customerPhone: e.target.value }))}
                      placeholder="05..."
                      className="mt-1"
                      dir="ltr"
                    />
                  </div>
                </div>
                <div>
                  <Label>ملاحظات (اختياري)</Label>
                  <Input
                    value={form.notes}
                    onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                    placeholder="ملاحظات..."
                    className="mt-1"
                  />
                </div>
                <Button
                  onClick={handleCreate}
                  disabled={isPending || !form.inventoryId || !form.quantity}
                  className="w-full"
                >
                  {isPending ? "جارٍ الحفظ..." : "تأكيد البيع"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-emerald-500/10">
                <TrendingUp className="h-5 w-5 text-emerald-500" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">إجمالي الإيرادات</p>
                <p className="font-mono font-bold text-lg">{totalRevenue} DA</p>
              </div>
            </div>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-blue-500/10">
                <ShoppingCart className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">إجمالي المبيعات</p>
                <p className="font-mono font-bold text-lg">{sales.length}</p>
              </div>
            </div>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-purple-500/10">
                <Package className="h-5 w-5 text-purple-500" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">المنتجات المباعة</p>
                <p className="font-mono font-bold text-lg">{sales.reduce((s, sale) => s + sale.quantity, 0)}</p>
              </div>
            </div>
          </Card>
        </div>

        {sales.length === 0 ? (
          <Card className="p-12 text-center">
            <ShoppingCart className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold">لا توجد مبيعات</h3>
            <p className="text-muted-foreground mt-1">سجّل أول عملية بيع</p>
          </Card>
        ) : (
          <div className="space-y-3">
            {sales.map((sale) => (
              <Card key={sale.id} className="p-4 hover:shadow-sm transition-shadow">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="p-2 rounded-lg bg-muted">
                      <FileText className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="font-semibold text-sm">{sale.inventoryItem?.name || "منتج"}</p>
                      <p className="text-xs text-muted-foreground">
                        الكمية: {sale.quantity} × {sale.unitPrice} DA
                        {sale.customerName && ` • ${sale.customerName}`}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {format(new Date(sale.createdAt), "d MMM yyyy، HH:mm", { locale: arDZ })}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-left">
                      <p className="font-mono font-bold text-emerald-600">{sale.totalAmount} DA</p>
                      {sale.customerPhone && <p className="text-xs text-muted-foreground" dir="ltr">{sale.customerPhone}</p>}
                    </div>
                    <Dialog open={invoiceSaleId === sale.id} onOpenChange={(v) => setInvoiceSaleId(v ? sale.id : null)}>
                      <DialogTrigger asChild>
                        <Button variant="outline" size="sm" className="gap-1.5">
                          <FileText className="h-3.5 w-3.5" />
                          فاتورة
                        </Button>
                      </DialogTrigger>
                      {invoiceSaleId === sale.id && (
                        <InvoiceDialog saleId={sale.id} onClose={() => setInvoiceSaleId(null)} />
                      )}
                    </Dialog>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
