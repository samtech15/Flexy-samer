import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useListSales, useCreateSale, useListInventory, type Sale } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { ShoppingCart, Plus, Package, FileText, TrendingUp } from "lucide-react";
import { format } from "date-fns";

export default function ShopSalesPage() {
  const { data: salesData, refetch } = useListSales();
  const { data: inventoryData } = useListInventory({});
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ inventoryId: "", quantity: "1", customerName: "", customerPhone: "", notes: "" });

  const { mutate: create, isPending } = useCreateSale({
    mutation: {
      onSuccess: (sale: Sale) => {
        toast({ title: "Vente enregistrée", description: `Total: ${sale.totalAmount} DA` });
        setOpen(false);
        setForm({ inventoryId: "", quantity: "1", customerName: "", customerPhone: "", notes: "" });
        refetch();
      },
      onError: (err: { data?: { message?: string } }) => {
        const msg = err?.data?.message || "Erreur lors de la vente";
        toast({ title: "Erreur", description: msg, variant: "destructive" });
      },
    }
  });

  const handleCreate = () => {
    create({ data: {
      inventoryId: form.inventoryId,
      quantity: parseInt(form.quantity),
      customerName: form.customerName || undefined,
      customerPhone: form.customerPhone || undefined,
      notes: form.notes || undefined,
    }});
  };

  const sales = salesData?.sales || [];
  const inventory = inventoryData?.items || [];
  const selectedItem = inventory.find(i => i.id === form.inventoryId);
  const estimatedTotal = selectedItem ? (parseFloat(selectedItem.sellPrice) * parseInt(form.quantity || "0")).toFixed(2) : "0.00";
  const totalRevenue = sales.reduce((sum, s) => sum + parseFloat(s.totalAmount), 0).toFixed(2);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Ventes</h1>
            <p className="text-muted-foreground mt-1">Historique et enregistrement des ventes</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Nouvelle vente
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Enregistrer une vente</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-2">
                <div>
                  <Label>Produit</Label>
                  <Select value={form.inventoryId} onValueChange={v => setForm(f => ({...f, inventoryId: v}))}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Sélectionner un produit..." />
                    </SelectTrigger>
                    <SelectContent>
                      {inventory.filter(i => i.quantity > 0).map(item => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.name} — {item.sellPrice} DA (stock: {item.quantity})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Quantité</Label>
                  <Input type="number" min="1" value={form.quantity} onChange={e => setForm(f => ({...f, quantity: e.target.value}))} className="mt-1" />
                </div>
                {selectedItem && (
                  <Card className="p-4 bg-primary/5 border-primary/20">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Total estimé</span>
                      <span className="font-mono font-bold text-lg text-primary">{estimatedTotal} DA</span>
                    </div>
                  </Card>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Nom client (opt.)</Label>
                    <Input value={form.customerName} onChange={e => setForm(f => ({...f, customerName: e.target.value}))} placeholder="Nom..." className="mt-1" />
                  </div>
                  <div>
                    <Label>Tél. client (opt.)</Label>
                    <Input value={form.customerPhone} onChange={e => setForm(f => ({...f, customerPhone: e.target.value}))} placeholder="05..." className="mt-1" />
                  </div>
                </div>
                <div>
                  <Label>Notes (opt.)</Label>
                  <Input value={form.notes} onChange={e => setForm(f => ({...f, notes: e.target.value}))} placeholder="Remarques..." className="mt-1" />
                </div>
                <Button onClick={handleCreate} disabled={isPending || !form.inventoryId || !form.quantity} className="w-full">
                  {isPending ? "Enregistrement..." : "Valider la vente"}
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
                <p className="text-xs text-muted-foreground">Revenus totaux</p>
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
                <p className="text-xs text-muted-foreground">Total ventes</p>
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
                <p className="text-xs text-muted-foreground">Produits vendus</p>
                <p className="font-mono font-bold text-lg">{sales.reduce((s, sale) => s + sale.quantity, 0)}</p>
              </div>
            </div>
          </Card>
        </div>

        {sales.length === 0 ? (
          <Card className="p-12 text-center">
            <ShoppingCart className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold">Aucune vente</h3>
            <p className="text-muted-foreground mt-1">Enregistrez votre première vente</p>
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
                      <p className="font-semibold text-sm">{sale.inventoryItem?.name || "Produit"}</p>
                      <p className="text-xs text-muted-foreground">
                        Qté: {sale.quantity} × {sale.unitPrice} DA
                        {sale.customerName && ` • ${sale.customerName}`}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {format(new Date(sale.createdAt), "d MMM yyyy, HH:mm")}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-bold text-emerald-600">{sale.totalAmount} DA</p>
                    {sale.customerPhone && (
                      <p className="text-xs text-muted-foreground">{sale.customerPhone}</p>
                    )}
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
