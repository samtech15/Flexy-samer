import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useListRepairTickets, useCreateRepairTicket, useUpdateRepairTicket, RepairTicketStatus } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Wrench, Plus, Smartphone, Clock, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";
import { arDZ } from "date-fns/locale";

const STATUS_COLORS: Record<string, string> = {
  received: "bg-blue-500/10 text-blue-500 border-blue-500/20",
  diagnosing: "bg-orange-500/10 text-orange-500 border-orange-500/20",
  repairing: "bg-purple-500/10 text-purple-500 border-purple-500/20",
  ready: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
  delivered: "bg-muted text-muted-foreground border-border",
};

const STATUS_LABELS: Record<string, string> = {
  received: "مستلم",
  diagnosing: "تشخيص",
  repairing: "إصلاح",
  ready: "جاهز",
  delivered: "مسلّم",
};

const STATUS_COLUMNS = ["received", "diagnosing", "repairing", "ready"];

export default function ShopRepairPage() {
  const { data, refetch } = useListRepairTickets();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deviceModel, setDeviceModel] = useState("");
  const [issue, setIssue] = useState("");
  const [estimatedCost, setEstimatedCost] = useState("");

  const { mutate: create, isPending } = useCreateRepairTicket({
    mutation: {
      onSuccess: () => {
        toast({ title: "تم إنشاء التذكرة" });
        setOpen(false);
        refetch();
        setCustomerName(""); setCustomerPhone(""); setDeviceModel(""); setIssue(""); setEstimatedCost("");
      }
    }
  });

  const { mutate: update } = useUpdateRepairTicket({
    mutation: {
      onSuccess: () => { toast({ title: "تم تحديث الحالة" }); refetch(); }
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    create({ data: { customerName, customerPhone, deviceModel, issue, estimatedCost: estimatedCost ? Number(estimatedCost) : undefined }});
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-display font-bold flex items-center gap-3">
              <Wrench className="h-8 w-8 text-primary" />
              تذاكر الإصلاح
            </h1>
            <p className="text-muted-foreground mt-2">إدارة إصلاحات أجهزة العملاء.</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="shadow-lg"><Plus className="w-5 h-5 ml-2" /> تذكرة جديدة</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>إنشاء تذكرة إصلاح</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>اسم العميل</Label>
                    <Input required value={customerName} onChange={e => setCustomerName(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>رقم الهاتف</Label>
                    <Input required value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} dir="ltr" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>موديل الجهاز</Label>
                  <Input required value={deviceModel} onChange={e => setDeviceModel(e.target.value)} placeholder="مثال: iPhone 13 Pro" />
                </div>
                <div className="space-y-2">
                  <Label>وصف العطل</Label>
                  <Textarea required value={issue} onChange={e => setIssue(e.target.value)} rows={3} />
                </div>
                <div className="space-y-2">
                  <Label>التكلفة التقديرية (DA) - اختياري</Label>
                  <Input type="number" value={estimatedCost} onChange={e => setEstimatedCost(e.target.value)} dir="ltr" />
                </div>
                <Button type="submit" className="w-full" disabled={isPending}>إنشاء التذكرة</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {STATUS_COLUMNS.map(statusCol => {
            const columnTickets = data?.tickets.filter(t => t.status === statusCol) || [];
            
            return (
              <div key={statusCol} className="bg-muted/30 rounded-2xl p-4 border border-border/50">
                <h3 className="font-bold uppercase tracking-wider text-sm mb-4 text-muted-foreground flex justify-between items-center">
                  {STATUS_LABELS[statusCol]}
                  <span className="bg-background px-2 py-0.5 rounded-full text-xs">{columnTickets.length}</span>
                </h3>
                
                <div className="space-y-3">
                  {columnTickets.map(t => (
                    <Card key={t.id} className="p-4 shadow-sm cursor-pointer hover:border-primary/50 transition-colors">
                      <div className="flex justify-between items-start mb-2">
                        <Badge variant="outline" className={STATUS_COLORS[t.status]}>{STATUS_LABELS[t.status]}</Badge>
                        <span className="text-[10px] text-muted-foreground">{format(new Date(t.createdAt), "d MMM", { locale: arDZ })}</span>
                      </div>
                      <h4 className="font-bold flex items-center gap-1.5 mt-1"><Smartphone className="w-4 h-4 text-muted-foreground"/> {t.deviceModel}</h4>
                      <p className="text-sm text-muted-foreground line-clamp-2 mt-1 mb-3">{t.issue}</p>
                      
                      <div className="flex items-center justify-between pt-3 border-t border-border/50 text-xs font-medium">
                        <span>{t.customerName}</span>
                        <Select value={t.status} onValueChange={(v) => update({ id: t.id, data: { status: v as RepairTicketStatus }})}>
                          <SelectTrigger className="h-6 w-[100px] text-[10px] px-2"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {Object.entries(STATUS_LABELS).map(([val, label]) => (
                              <SelectItem key={val} value={val}>{label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </Card>
                  ))}
                  {columnTickets.length === 0 && (
                    <div className="text-center p-4 border-2 border-dashed border-border/50 rounded-xl text-muted-foreground text-sm">
                      فارغ
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
}
