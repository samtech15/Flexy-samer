import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useListInventory, useCreateInventoryItem, useUpdateInventoryItem, ListInventoryCategory, CreateInventoryRequestCategory } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Package, Plus, Smartphone, Headphones, Wrench, AlertCircle, type LucideIcon } from "lucide-react";

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  phones: Smartphone,
  accessories: Headphones,
  spare_parts: Wrench,
};

const CATEGORY_LABELS: Record<string, string> = {
  phones: "Téléphones",
  accessories: "Accessoires",
  spare_parts: "Pièces détachées",
};

export default function ShopInventoryPage() {
  const [selectedCategory, setSelectedCategory] = useState<ListInventoryCategory | undefined>(undefined);
  const { data, refetch } = useListInventory({ category: selectedCategory });
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", category: "phones", quantity: "", buyPrice: "", sellPrice: "", description: "" });

  const { mutate: create, isPending } = useCreateInventoryItem({
    mutation: {
      onSuccess: () => {
        toast({ title: "Article ajouté", description: `${form.name} ajouté à l'inventaire` });
        setOpen(false);
        setForm({ name: "", category: "phones", quantity: "", buyPrice: "", sellPrice: "", description: "" });
        refetch();
      },
      onError: () => toast({ title: "Erreur", description: "Échec de l'ajout", variant: "destructive" }),
    }
  });

  const { mutate: update } = useUpdateInventoryItem({
    mutation: {
      onSuccess: () => { toast({ title: "Article mis à jour" }); refetch(); },
    }
  });

  const handleCreate = () => {
    create({ data: {
      name: form.name,
      category: form.category as CreateInventoryRequestCategory,
      quantity: parseInt(form.quantity),
      buyPrice: parseFloat(form.buyPrice),
      sellPrice: parseFloat(form.sellPrice),
      description: form.description || undefined,
    }});
  };

  const items = data?.items || [];

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Inventaire</h1>
            <p className="text-muted-foreground mt-1">Gérez votre stock de produits</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Ajouter un article
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Nouvel article</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-2">
                <div>
                  <Label>Nom</Label>
                  <Input value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))} placeholder="Ex: Samsung Galaxy A15" className="mt-1" />
                </div>
                <div>
                  <Label>Catégorie</Label>
                  <Select value={form.category} onValueChange={v => setForm(f => ({...f, category: v}))}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="phones">Téléphones</SelectItem>
                      <SelectItem value="accessories">Accessoires</SelectItem>
                      <SelectItem value="spare_parts">Pièces détachées</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Quantité</Label>
                    <Input type="number" value={form.quantity} onChange={e => setForm(f => ({...f, quantity: e.target.value}))} placeholder="0" className="mt-1" />
                  </div>
                  <div>
                    <Label>Prix d'achat (DA)</Label>
                    <Input type="number" value={form.buyPrice} onChange={e => setForm(f => ({...f, buyPrice: e.target.value}))} placeholder="0.00" className="mt-1" />
                  </div>
                </div>
                <div>
                  <Label>Prix de vente (DA)</Label>
                  <Input type="number" value={form.sellPrice} onChange={e => setForm(f => ({...f, sellPrice: e.target.value}))} placeholder="0.00" className="mt-1" />
                </div>
                <div>
                  <Label>Description (optionnel)</Label>
                  <Input value={form.description} onChange={e => setForm(f => ({...f, description: e.target.value}))} placeholder="Détails..." className="mt-1" />
                </div>
                <Button onClick={handleCreate} disabled={isPending || !form.name || !form.quantity || !form.sellPrice} className="w-full">
                  {isPending ? "Ajout..." : "Ajouter l'article"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="flex gap-2 flex-wrap">
          {([undefined, "phones", "accessories", "spare_parts"] as (ListInventoryCategory | undefined)[]).map((cat) => (
            <Button
              key={cat ?? "all"}
              variant={selectedCategory === cat ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedCategory(cat)}
              className="gap-2"
            >
              {cat ? CATEGORY_LABELS[cat] : "Tous"}
            </Button>
          ))}
        </div>

        {items.length === 0 ? (
          <Card className="p-12 text-center">
            <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold">Aucun article</h3>
            <p className="text-muted-foreground mt-1">Ajoutez des articles à votre inventaire</p>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const Icon = CATEGORY_ICONS[item.category] || Package;
              const isLowStock = item.quantity <= 3;
              return (
                <Card key={item.id} className="p-5 hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-lg bg-primary/10">
                        <Icon className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-sm">{item.name}</h3>
                        <p className="text-xs text-muted-foreground">{CATEGORY_LABELS[item.category]}</p>
                      </div>
                    </div>
                    <Badge variant={isLowStock ? "destructive" : "secondary"} className="text-xs">
                      {isLowStock && <AlertCircle className="h-3 w-3 mr-1" />}
                      {item.quantity} en stock
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm mt-3 pt-3 border-t border-border/50">
                    <div>
                      <p className="text-xs text-muted-foreground">Prix d'achat</p>
                      <p className="font-mono font-semibold">{item.buyPrice} DA</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Prix de vente</p>
                      <p className="font-mono font-semibold text-emerald-600">{item.sellPrice} DA</p>
                    </div>
                  </div>
                  {item.description && (
                    <p className="text-xs text-muted-foreground mt-2 pt-2 border-t border-border/50">{item.description}</p>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
