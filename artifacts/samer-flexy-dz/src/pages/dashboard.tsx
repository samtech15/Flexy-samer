import { useGetDashboardStats } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/ui/card";
import { Wallet, ArrowUpRight, ArrowDownRight, Activity, Users, CreditCard } from "lucide-react";
import { format } from "date-fns";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as RechartsTooltip, 
  ResponsiveContainer 
} from "recharts";
import { motion } from "framer-motion";
import { useAuth } from "@/hooks/use-auth";

export default function DashboardPage() {
  const { data: stats, isLoading } = useGetDashboardStats();
  const { user } = useAuth();

  if (isLoading) {
    return <AppLayout><div className="animate-pulse flex space-x-4">Loading stats...</div></AppLayout>;
  }

  const chartData = stats?.monthlyData || [
    { month: 'Jan', amount: 4000 },
    { month: 'Feb', amount: 3000 },
    { month: 'Mar', amount: 2000 },
    { month: 'Apr', amount: 2780 },
    { month: 'May', amount: 1890 },
    { month: 'Jun', amount: 2390 },
  ];

  const statCards = [
    { title: "Total Balance", value: `${stats?.totalBalance || "0.00"} DA`, icon: Wallet, color: "text-emerald-500", bg: "bg-emerald-500/10" },
    { title: "Transactions", value: stats?.totalTransactions || 0, icon: Activity, color: "text-blue-500", bg: "bg-blue-500/10" },
    ...(user?.role === "admin" || user?.role === "wholesale" 
      ? [{ title: "Commissions", value: `${stats?.totalCommissions || "0.00"} DA`, icon: ArrowUpRight, color: "text-purple-500", bg: "bg-purple-500/10" }] 
      : []),
    ...(user?.role === "admin" 
      ? [{ title: "Total Users", value: stats?.totalUsers || 0, icon: Users, color: "text-orange-500", bg: "bg-orange-500/10" }] 
      : [])
  ];

  return (
    <AppLayout>
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold">Welcome back, {user?.name?.split(' ')[0]} 👋</h1>
          <p className="text-muted-foreground mt-1">Here's what's happening with your business today.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((stat, idx) => (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
            >
              <Card className="p-6 hover:shadow-lg transition-all border-border/50">
                <div className="flex items-center gap-4">
                  <div className={`p-4 rounded-xl ${stat.bg}`}>
                    <stat.icon className={`h-6 w-6 ${stat.color}`} />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{stat.title}</p>
                    <h3 className="text-2xl font-bold font-mono tracking-tight mt-1">{stat.value}</h3>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <Card className="lg:col-span-2 p-6 border-border/50 shadow-md">
            <h3 className="text-lg font-bold mb-6 flex items-center gap-2">
              <Activity className="h-5 w-5 text-primary" />
              Transaction Volume
            </h3>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis 
                    dataKey="month" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                    dy={10}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                  />
                  <RechartsTooltip 
                    cursor={{ fill: 'hsl(var(--muted)/0.5)' }}
                    contentStyle={{ borderRadius: '12px', border: '1px solid hsl(var(--border))', backgroundColor: 'hsl(var(--card))' }}
                  />
                  <Bar dataKey="amount" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} maxBarSize={50} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-0 overflow-hidden border-border/50 shadow-md flex flex-col">
            <div className="p-6 border-b border-border/50 bg-muted/20">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-primary" />
                Recent Activity
              </h3>
            </div>
            <div className="p-0 flex-1 overflow-auto max-h-[300px]">
              {stats?.recentTransactions?.length ? (
                <div className="divide-y divide-border/50">
                  {stats.recentTransactions.map((tx) => (
                    <div key={tx.id} className="p-4 flex items-center justify-between hover:bg-muted/10 transition-colors">
                      <div>
                        <p className="font-medium text-sm capitalize">{tx.type.replace('_', ' ')}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {format(new Date(tx.createdAt), "MMM d, h:mm a")}
                        </p>
                      </div>
                      <div className={`font-mono font-semibold text-sm ${
                        tx.amount.startsWith('-') ? "text-destructive" : "text-emerald-500"
                      }`}>
                        {tx.amount.startsWith('-') ? "" : "+"}{tx.amount} DA
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground text-sm p-6 text-center">
                  No recent transactions found.
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
