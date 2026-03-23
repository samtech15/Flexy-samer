import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useListIptvProducts,
  useCreateIptvProduct,
  useUpdateIptvProduct,
  useDeleteIptvProduct,
  useListGameProducts,
  useCreateGameProduct,
  useUpdateGameProduct,
  useDeleteGameProduct,
} from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { PackageSearch, Plus, Pencil, Trash2, Tv, Gamepad2 } from "lucide-react";
import { useRequireAuth } from "@/hooks/use-auth";

export default function AdminProductsPage() {
  const { user } = useRequireAuth();
  const { toast } = useToast();

  const { data: iptvData, refetch: refetchIptv } = useListIptvProducts();
  const { data: gamesData, refetch: refetchGames } = useListGameProducts({});

  const [iptvForm, setIptvForm] = useState({ name: "", duration: "1month" as "1month" | "3months" | "12months", price: "" });
  const [gameForm, setGameForm] = useState({ name: "", game: "freefire" as "freefire" | "pubg" | "steam", price: "", description: "" });
  const [editIptvId, setEditIptvId] = useState<string | null>(null);
  const [editGameId, setEditGameId] = useState<string | null>(null);
  const [iptvDialogOpen, setIptvDialogOpen] = useState(false);
  const [gameDialogOpen, setGameDialogOpen] = useState(false);

  const { mutate: createIptv } = useCreateIptvProduct({
    mutation: {
      onSuccess: () => { toast({ title: "Produit IPTV créé" }); refetchIptv(); setIptvDialogOpen(false); setIptvForm({ name: "", duration: "1month", price: "" }); },
      onError: () => { toast({ title: "Erreur", description: "Échec de la création", variant: "destructive" }); },
    },
  });

  const { mutate: updateIptv } = useUpdateIptvProduct({
    mutation: {
      onSuccess: () => { toast({ title: "Produit IPTV mis à jour" }); refetchIptv(); setIptvDialogOpen(false); setEditIptvId(null); },
      onError: () => { toast({ title: "Erreur", description: "Échec de la mise à jour", variant: "destructive" }); },
    },
  });

  const { mutate: deleteIptv } = useDeleteIptvProduct({
    mutation: {
      onSuccess: () => { toast({ title: "Produit IPTV supprimé" }); refetchIptv(); },
    },
  });

  const { mutate: createGame } = useCreateGameProduct({
    mutation: {
      onSuccess: () => { toast({ title: "Produit jeu créé" }); refetchGames(); setGameDialogOpen(false); setGameForm({ name: "", game: "freefire", price: "", description: "" }); },
      onError: () => { toast({ title: "Erreur", description: "Échec de la création", variant: "destructive" }); },
    },
  });

  const { mutate: updateGame } = useUpdateGameProduct({
    mutation: {
      onSuccess: () => { toast({ title: "Produit jeu mis à jour" }); refetchGames(); setGameDialogOpen(false); setEditGameId(null); },
      onError: () => { toast({ title: "Erreur", description: "Échec de la mise à jour", variant: "destructive" }); },
    },
  });

  const { mutate: deleteGame } = useDeleteGameProduct({
    mutation: {
      onSuccess: () => { toast({ title: "Produit jeu supprimé" }); refetchGames(); },
    },
  });

  if (!user || user.role !== "admin") {
    return (
      <AppLayout>
        <div className="text-center py-16 text-muted-foreground">Accès refusé — Admin uniquement</div>
      </AppLayout>
    );
  }

  const iptvProducts = iptvData?.products ?? [];
  const gameProducts = gamesData?.products ?? [];

  const durationLabel = (d: string) => {
    if (d === "1month") return "1 mois";
    if (d === "3months") return "3 mois";
    return "12 mois";
  };

  const gameLabel = (g: string) => ({ freefire: "Free Fire", pubg: "PUBG", steam: "Steam" }[g] ?? g);

  const handleIptvSave = () => {
    const price = parseFloat(iptvForm.price);
    if (!iptvForm.name || isNaN(price) || price <= 0) {
      toast({ title: "Remplissez tous les champs obligatoires", variant: "destructive" });
      return;
    }
    if (editIptvId) {
      updateIptv({ id: editIptvId, data: { name: iptvForm.name, price } });
    } else {
      createIptv({ data: { name: iptvForm.name, duration: iptvForm.duration, price } });
    }
  };

  const handleGameSave = () => {
    const price = parseFloat(gameForm.price);
    if (!gameForm.name || isNaN(price) || price <= 0) {
      toast({ title: "Remplissez tous les champs obligatoires", variant: "destructive" });
      return;
    }
    if (editGameId) {
      updateGame({ id: editGameId, data: { name: gameForm.name, price, description: gameForm.description || undefined } });
    } else {
      createGame({ data: { name: gameForm.name, game: gameForm.game, price, description: gameForm.description || undefined } });
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6 p-6">
        <div className="flex items-center gap-3">
          <PackageSearch className="h-7 w-7 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Gérer les Produits</h1>
            <p className="text-muted-foreground text-sm">Catalogue IPTV et jeux</p>
          </div>
        </div>

        <Tabs defaultValue="iptv">
          <TabsList>
            <TabsTrigger value="iptv" className="flex items-center gap-1.5">
              <Tv className="h-4 w-4" /> IPTV
            </TabsTrigger>
            <TabsTrigger value="games" className="flex items-center gap-1.5">
              <Gamepad2 className="h-4 w-4" /> Jeux
            </TabsTrigger>
          </TabsList>

          <TabsContent value="iptv" className="mt-4 space-y-4">
            <div className="flex justify-end">
              <Dialog open={iptvDialogOpen} onOpenChange={(open) => { setIptvDialogOpen(open); if (!open) { setEditIptvId(null); setIptvForm({ name: "", duration: "1month", price: "" }); } }}>
                <DialogTrigger asChild>
                  <Button size="sm" className="flex items-center gap-1.5">
                    <Plus className="h-4 w-4" /> Nouveau produit IPTV
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editIptvId ? "Modifier produit IPTV" : "Nouveau produit IPTV"}</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label>Nom</Label>
                      <Input value={iptvForm.name} onChange={(e) => setIptvForm((f) => ({ ...f, name: e.target.value }))} placeholder="IPTV Premium..." />
                    </div>
                    {!editIptvId && (
                      <div>
                        <Label>Durée</Label>
                        <Select value={iptvForm.duration} onValueChange={(v) => setIptvForm((f) => ({ ...f, duration: v as typeof iptvForm.duration }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="1month">1 mois</SelectItem>
                            <SelectItem value="3months">3 mois</SelectItem>
                            <SelectItem value="12months">12 mois</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                    <div>
                      <Label>Prix (DA)</Label>
                      <Input type="number" min="0" step="0.01" value={iptvForm.price} onChange={(e) => setIptvForm((f) => ({ ...f, price: e.target.value }))} placeholder="500.00" />
                    </div>
                    <Button onClick={handleIptvSave} className="w-full">{editIptvId ? "Enregistrer" : "Créer"}</Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {iptvProducts.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">Aucun produit IPTV</div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {iptvProducts.map((p) => (
                  <Card key={p.id} className="relative">
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between">
                        <CardTitle className="text-base">{p.name}</CardTitle>
                        <Badge variant="secondary">{durationLabel(p.duration)}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="text-2xl font-bold">{parseFloat(p.price).toFixed(2)} DA</div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          onClick={() => {
                            setEditIptvId(p.id);
                            setIptvForm({ name: p.name, duration: p.duration as typeof iptvForm.duration, price: p.price });
                            setIptvDialogOpen(true);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5 mr-1" /> Modifier
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => deleteIptv({ id: p.id })}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="games" className="mt-4 space-y-4">
            <div className="flex justify-end">
              <Dialog open={gameDialogOpen} onOpenChange={(open) => { setGameDialogOpen(open); if (!open) { setEditGameId(null); setGameForm({ name: "", game: "freefire", price: "", description: "" }); } }}>
                <DialogTrigger asChild>
                  <Button size="sm" className="flex items-center gap-1.5">
                    <Plus className="h-4 w-4" /> Nouveau produit jeu
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editGameId ? "Modifier produit jeu" : "Nouveau produit jeu"}</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label>Nom</Label>
                      <Input value={gameForm.name} onChange={(e) => setGameForm((f) => ({ ...f, name: e.target.value }))} placeholder="100 Diamonds..." />
                    </div>
                    {!editGameId && (
                      <div>
                        <Label>Jeu</Label>
                        <Select value={gameForm.game} onValueChange={(v) => setGameForm((f) => ({ ...f, game: v as typeof gameForm.game }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="freefire">Free Fire</SelectItem>
                            <SelectItem value="pubg">PUBG</SelectItem>
                            <SelectItem value="steam">Steam</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                    <div>
                      <Label>Prix (DA)</Label>
                      <Input type="number" min="0" step="0.01" value={gameForm.price} onChange={(e) => setGameForm((f) => ({ ...f, price: e.target.value }))} placeholder="200.00" />
                    </div>
                    <div>
                      <Label>Description (optionnel)</Label>
                      <Input value={gameForm.description} onChange={(e) => setGameForm((f) => ({ ...f, description: e.target.value }))} placeholder="..." />
                    </div>
                    <Button onClick={handleGameSave} className="w-full">{editGameId ? "Enregistrer" : "Créer"}</Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {gameProducts.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">Aucun produit jeu</div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {gameProducts.map((p) => (
                  <Card key={p.id} className="relative">
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between">
                        <CardTitle className="text-base">{p.name}</CardTitle>
                        <Badge variant="secondary">{gameLabel(p.game)}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {p.description && <p className="text-sm text-muted-foreground">{p.description}</p>}
                      <div className="text-2xl font-bold">{parseFloat(p.price).toFixed(2)} DA</div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          onClick={() => {
                            setEditGameId(p.id);
                            setGameForm({ name: p.name, game: p.game as typeof gameForm.game, price: p.price, description: p.description ?? "" });
                            setGameDialogOpen(true);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5 mr-1" /> Modifier
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => deleteGame({ id: p.id })}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
