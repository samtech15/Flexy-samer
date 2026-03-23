import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFlexyRecharge, useGetFlexyHistory, FlexyRechargeRequestOperator } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Smartphone, CheckCircle2, XCircle, Clock } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetWalletBalanceQueryKey } from "@workspace/api-client-react";

const OPERATORS = [
  { id: "mobilis", name: "Mobilis", color: "bg-emerald-500", activeClasses: "border-emerald-500 bg-emerald-500/10", prefix: ["06"] },
  { id: "djezzy", name: "Djezzy", color: "bg-red-500", activeClasses: "border-red-500 bg-red-500/10", prefix: ["07"] },
  { id: "ooredoo", name: "Ooredoo", color: "bg-orange-500", activeClasses: "border-orange-500 bg-orange-500/10", prefix: ["05"] },
];

export default function FlexyPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [operator, setOperator] = useState<FlexyRechargeRequestOperator | null>(null);
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("");

  const { data: historyData, refetch } = useGetFlexyHistory();
  const { mutate: recharge, isPending } = useFlexyRecharge({
    mutation: {
      onSuccess: () => {
        toast({ title: "Recharge Successful", description: `${amount} DA sent to ${phone}` });
        setPhone("");
        setAmount("");
        refetch();
        queryClient.invalidateQueries({ queryKey: getGetWalletBalanceQueryKey() });
      },
      onError: (err) => {
        toast({ 
          title: "Recharge Failed", 
          description: err.data?.message || "Insufficient balance or invalid details", 
          variant: "destructive" 
        });
      }
    }
  });

  const handlePhoneChange = (val: string) => {
    // Auto-detect operator based on prefix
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

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-display font-bold flex items-center gap-3">
            <Smartphone className="h-8 w-8 text-primary" />
            Flexy Recharge
          </h1>
          <p className="text-muted-foreground mt-2">Instantly top up mobile credit for any Algerian operator.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          <Card className="lg:col-span-2 p-6 shadow-xl border-primary/20 bg-gradient-to-b from-card to-card/50">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-3">
                <Label>Select Operator</Label>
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
                <Label htmlFor="phone">Phone Number</Label>
                <Input 
                  id="phone" 
                  value={phone}
                  onChange={(e) => handlePhoneChange(e.target.value)}
                  placeholder="e.g. 0555000000" 
                  className="h-12 text-lg font-mono tracking-wider"
                  maxLength={10}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="amount">Amount (DA)</Label>
                <div className="relative">
                  <Input 
                    id="amount" 
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="1000" 
                    className="h-12 text-lg font-mono pl-12"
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
                {isPending ? "Processing..." : `Recharge ${amount ? amount + ' DA' : ''}`}
              </Button>
            </form>
          </Card>

          <Card className="lg:col-span-3 p-0 overflow-hidden flex flex-col shadow-md">
            <div className="p-6 border-b border-border/50 bg-muted/20">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <Clock className="h-5 w-5 text-muted-foreground" />
                Recent Recharges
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
                          <p className="font-mono font-bold text-lg">{item.phoneNumber}</p>
                          <p className="text-xs text-muted-foreground capitalize">
                            {item.operator} • {format(new Date(item.createdAt), "MMM d, yyyy HH:mm")}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-mono font-bold">{item.amount} DA</p>
                        <div className="flex items-center justify-end gap-1 mt-1">
                          {item.status === 'completed' ? (
                            <><CheckCircle2 className="w-3 h-3 text-emerald-500" /><span className="text-[10px] text-emerald-500 uppercase tracking-wider font-bold">Success</span></>
                          ) : (
                            <><XCircle className="w-3 h-3 text-destructive" /><span className="text-[10px] text-destructive uppercase tracking-wider font-bold">Failed</span></>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground p-12">
                  No recharge history yet.
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
