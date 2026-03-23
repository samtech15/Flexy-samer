import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/ui/card";
import { useListUsers, useUpdateUser, useTopupWallet, useCreateUser, useDeleteUser, UserRole } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { Users, MoreVertical, Wallet, Plus, Trash2 } from "lucide-react";
import { format } from "date-fns";

export default function AdminUsersPage() {
  const { data, refetch } = useListUsers();
  const { toast } = useToast();
  
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [topupAmount, setTopupAmount] = useState("");
  const [editRole, setEditRole] = useState<UserRole>("retail");
  const [editRate, setEditRate] = useState("");

  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("retail");
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  const { mutate: topup } = useTopupWallet({
    mutation: {
      onSuccess: () => {
        toast({ title: "Wallet topped up successfully" });
        refetch();
        setTopupAmount("");
      }
    }
  });

  const { mutate: update } = useUpdateUser({
    mutation: {
      onSuccess: () => {
        toast({ title: "User updated" });
        refetch();
      }
    }
  });

  const { mutate: createUser, isPending: isCreating } = useCreateUser({
    mutation: {
      onSuccess: () => {
        toast({ title: "User created successfully" });
        refetch();
        setCreateDialogOpen(false);
        setNewName("");
        setNewEmail("");
        setNewRole("retail");
      },
      onError: () => {
        toast({ title: "Failed to create user", variant: "destructive" });
      }
    }
  });

  const { mutate: deleteUser } = useDeleteUser({
    mutation: {
      onSuccess: () => {
        toast({ title: "User deactivated" });
        refetch();
      },
      onError: () => {
        toast({ title: "Failed to deactivate user", variant: "destructive" });
      }
    }
  });

  const handleTopup = (userId: string) => {
    topup({ data: { userId, amount: Number(topupAmount), description: "Admin manual topup" } });
  };

  const handleUpdate = (userId: string) => {
    update({ id: userId, data: { role: editRole, commissionRate: editRate } });
  };

  const handleCreate = () => {
    if (!newName.trim() || !newEmail.trim()) {
      toast({ title: "Name and email are required", variant: "destructive" });
      return;
    }
    createUser({ data: { name: newName.trim(), email: newEmail.trim(), role: newRole } });
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-display font-bold flex items-center gap-3">
              <Users className="h-8 w-8 text-primary" />
              User Management
            </h1>
            <p className="text-muted-foreground mt-2">Manage roles, commission rates, and wallet balances.</p>
          </div>

          <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button className="flex items-center gap-2">
                <Plus className="h-4 w-4" />
                Add User
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Create New User</DialogTitle></DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Full Name</Label>
                  <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Ahmed Benali" />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} placeholder="ahmed@example.dz" />
                </div>
                <div className="space-y-2">
                  <Label>Role</Label>
                  <Select value={newRole} onValueChange={(v) => setNewRole(v as UserRole)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="retail">Retail Seller</SelectItem>
                      <SelectItem value="wholesale">Wholesale Seller</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button className="w-full" onClick={handleCreate} disabled={isCreating}>
                  {isCreating ? "Creating..." : "Create User"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <Card className="overflow-hidden border-border/50 shadow-md">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/50 text-muted-foreground uppercase text-xs">
                <tr>
                  <th className="px-6 py-4">User</th>
                  <th className="px-6 py-4">Role & Rate</th>
                  <th className="px-6 py-4 text-right">Balance (DA)</th>
                  <th className="px-6 py-4">Joined</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {data?.users.map(user => (
                  <tr key={user.id} className={`hover:bg-muted/20 ${!user.isActive ? "opacity-50" : ""}`}>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-foreground">{user.name}</div>
                      <div className="text-xs text-muted-foreground">{user.email}</div>
                      {user.referralCode && <div className="text-[10px] text-primary mt-1">Ref: {user.referralCode}</div>}
                      {!user.isActive && <div className="text-[10px] text-destructive mt-1">Deactivated</div>}
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={user.role === 'admin' ? 'destructive' : user.role === 'wholesale' ? 'default' : 'secondary'} className="capitalize">
                        {user.role}
                      </Badge>
                      {user.role === 'wholesale' && (
                        <span className="ml-2 text-xs font-mono bg-muted px-1.5 py-0.5 rounded">{user.commissionRate}%</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right font-mono font-bold">
                      {user.balance}
                    </td>
                    <td className="px-6 py-4 text-muted-foreground text-xs whitespace-nowrap">
                      {format(new Date(user.createdAt), "MMM d, yyyy")}
                    </td>
                    <td className="px-6 py-4 text-right flex justify-end gap-2">
                      
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button variant="outline" size="sm" className="h-8"><Wallet className="w-4 h-4 mr-1"/> Topup</Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader><DialogTitle>Topup Wallet: {user.name}</DialogTitle></DialogHeader>
                          <div className="space-y-4 py-4">
                            <div className="space-y-2">
                              <Label>Amount (DA)</Label>
                              <Input type="number" value={topupAmount} onChange={e => setTopupAmount(e.target.value)} />
                            </div>
                            <Button className="w-full" onClick={() => handleTopup(user.id)}>Process Topup</Button>
                          </div>
                        </DialogContent>
                      </Dialog>

                      <Dialog onOpenChange={(open) => {
                        if(open) { setEditRole(user.role); setEditRate(user.commissionRate); }
                      }}>
                        <DialogTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8"><MoreVertical className="w-4 h-4"/></Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader><DialogTitle>Edit User: {user.name}</DialogTitle></DialogHeader>
                          <div className="space-y-4 py-4">
                            <div className="space-y-2">
                              <Label>Role</Label>
                              <Select value={editRole} onValueChange={(v) => setEditRole(v as UserRole)}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="retail">Retail</SelectItem>
                                  <SelectItem value="wholesale">Wholesale</SelectItem>
                                  <SelectItem value="admin">Admin</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            {editRole === 'wholesale' && (
                              <div className="space-y-2">
                                <Label>Commission Rate (%)</Label>
                                <Input type="number" step="0.1" value={editRate} onChange={e => setEditRate(e.target.value)} />
                              </div>
                            )}
                            <Button className="w-full" onClick={() => handleUpdate(user.id)}>Save Changes</Button>
                          </div>
                        </DialogContent>
                      </Dialog>

                      {user.isActive && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive"
                          title="Deactivate user"
                          onClick={() => {
                            if (confirm(`Deactivate ${user.name}?`)) {
                              deleteUser({ id: user.id });
                            }
                          }}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}

                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}
