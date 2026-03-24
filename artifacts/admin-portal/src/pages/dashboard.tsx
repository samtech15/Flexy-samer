import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  Shield, LogOut, Users, Wallet, TrendingUp, Search,
  Loader2, SendHorizonal, ToggleLeft, ToggleRight,
  RefreshCw, UserCheck, UserX, Trash2, KeyRound, Mail, Pencil, Check, UserPlus, X,
  CreditCard, Plus, PackageOpen,
} from "lucide-react";
import { format } from "date-fns";
import { arDZ } from "date-fns/locale";

interface AppUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  shopName: string | null;
  role: string;
  balance: string;
  referralCode: string | null;
  isActive: boolean;
  commissionRate: string;
  createdAt: string;
}

export default function DashboardPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  const [searchTerm, setSearchTerm] = useState("");
  const [topUpAmounts, setTopUpAmounts] = useState<Record<string, string>>({});
  const [topUpNotes, setTopUpNotes] = useState<Record<string, string>>({});
  const [loadingTopUp, setLoadingTopUp] = useState<string | null>(null);
  const [loadingToggle, setLoadingToggle] = useState<string | null>(null);
  const [loadingDelete, setLoadingDelete] = useState<string | null>(null);
  const [loadingChangePass, setLoadingChangePass] = useState<string | null>(null);
  const [changePwdUserId, setChangePwdUserId] = useState<string | null>(null);
  const [newPassInputs, setNewPassInputs] = useState<Record<string, string>>({});
  const [sendEmailOnPass, setSendEmailOnPass] = useState<Record<string, boolean>>({});
  const [editUserId, setEditUserId] = useState<string | null>(null);
  const [editUserData, setEditUserData] = useState<Record<string, { name: string; shopName: string; phone: string; email: string; commissionRate: string }>>({});
  const [loadingEdit, setLoadingEdit] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"wholesale" | "all" | "forgot" | "cards">("wholesale");
  const [showAddUser, setShowAddUser] = useState(false);

  const [cardForm, setCardForm] = useState({ operator: "mobilis", denomination: "500", codesText: "" });
  const [loadingAddCards, setLoadingAddCards] = useState(false);
  const [cardsFilterOp, setCardsFilterOp] = useState("");
  const [cardsFilterDenom, setCardsFilterDenom] = useState("");
  const [cardsFilterStatus, setCardsFilterStatus] = useState("");
  const [loadingAddUser, setLoadingAddUser] = useState(false);
  const [addForm, setAddForm] = useState({ role: "wholesale" as "wholesale" | "retail", name: "", shopName: "", phone: "", email: "", password: "", commissionRate: "5", referredBy: "" });
  const [editReferredBy, setEditReferredBy] = useState<Record<string, string>>({});
  const [loadingEditReferredBy, setLoadingEditReferredBy] = useState<string | null>(null);

  const { data: meData } = useQuery({
    queryKey: ["admin-user"],
    queryFn: async () => {
      const res = await fetch("/api/auth/user", { credentials: "include" });
      return res.json();
    },
  });

  const { data: wholesaleData, isLoading: wholesaleLoading, refetch: refetchWholesale } = useQuery({
    queryKey: ["admin-wholesale-users"],
    queryFn: async () => {
      const res = await fetch("/api/admin/wholesale-users", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load");
      return res.json() as Promise<{ users: AppUser[]; total: number }>;
    },
  });

  const { data: allUsersData, isLoading: allLoading, refetch: refetchAll } = useQuery({
    queryKey: ["admin-all-users"],
    queryFn: async () => {
      const res = await fetch("/api/admin/all-users", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load");
      return res.json() as Promise<{ users: AppUser[]; total: number }>;
    },
    enabled: activeTab === "all",
  });

  const { data: forgotData, isLoading: forgotLoading, refetch: refetchForgot } = useQuery({
    queryKey: ["admin-forgot-requests"],
    queryFn: async () => {
      const res = await fetch("/api/admin/forgot-password-requests", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load");
      return res.json() as Promise<{ requests: Array<{ id: string; userId: string; userName: string; userPhone: string | null; userEmail: string | null; userRole: string; status: string; note: string | null; createdAt: string }> }>;
    },
    enabled: activeTab === "forgot",
  });

  interface FlexyCard {
    id: string;
    operator: string;
    denomination: string;
    code: string;
    isUsed: boolean;
    usedBy: string | null;
    usedAt: string | null;
    addedBy: string | null;
    createdAt: string;
  }

  const cardsQueryKey = ["admin-flexy-cards", cardsFilterOp, cardsFilterDenom, cardsFilterStatus];
  const { data: cardsData, isLoading: cardsLoading, refetch: refetchCards } = useQuery({
    queryKey: cardsQueryKey,
    queryFn: async () => {
      const params = new URLSearchParams();
      if (cardsFilterOp) params.set("operator", cardsFilterOp);
      if (cardsFilterDenom) params.set("denomination", cardsFilterDenom);
      if (cardsFilterStatus) params.set("status", cardsFilterStatus);
      const res = await fetch(`/api/admin/flexy-cards?${params}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load");
      return res.json() as Promise<{ cards: FlexyCard[]; total: number }>;
    },
    enabled: activeTab === "cards",
  });

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    queryClient.clear();
    setLocation("/login");
  };

  const handleCreateUser = async () => {
    if (!addForm.name.trim() || !addForm.email.trim() || !addForm.password.trim()) {
      toast({ title: "يرجى إدخال جميع الحقول المطلوبة", variant: "destructive" });
      return;
    }
    if (addForm.password.length < 6) {
      toast({ title: "كلمة المرور يجب أن تكون 6 أحرف على الأقل", variant: "destructive" });
      return;
    }
    setLoadingAddUser(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(addForm),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "فشل إنشاء الحساب", description: data.message, variant: "destructive" });
      } else {
        toast({ title: `✅ ${data.message}` });
        setAddForm({ role: "wholesale", name: "", shopName: "", phone: "", email: "", password: "", commissionRate: "5", referredBy: "" });
        setShowAddUser(false);
        refetchWholesale();
        if (activeTab === "all") refetchAll();
      }
    } catch {
      toast({ title: "خطأ في الاتصال", variant: "destructive" });
    } finally {
      setLoadingAddUser(false);
    }
  };

  const handleTopUp = async (userId: string, userName: string) => {
    const rawAmount = topUpAmounts[userId];
    const amount = parseFloat(rawAmount || "0");
    if (!amount || amount === 0) {
      toast({ title: "يرجى إدخال مبلغ صحيح (موجب للإضافة، سالب للإنقاص)", variant: "destructive" });
      return;
    }

    setLoadingTopUp(userId);
    try {
      const res = await fetch(`/api/admin/wholesale-users/${userId}/top-up`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, note: topUpNotes[userId] || "" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "فشل الشحن", description: data.message, variant: "destructive" });
      } else {
        toast({ title: "✅ " + data.message });
        setTopUpAmounts((p) => ({ ...p, [userId]: "" }));
        setTopUpNotes((p) => ({ ...p, [userId]: "" }));
        refetchWholesale();
        if (activeTab === "all") refetchAll();
      }
    } catch {
      toast({ title: "خطأ في الاتصال", variant: "destructive" });
    } finally {
      setLoadingTopUp(null);
    }
  };

  const handleDelete = async (userId: string, userName: string) => {
    if (!window.confirm(`هل أنت متأكد من حذف حساب "${userName}"؟ لا يمكن التراجع عن هذا.`)) return;
    setLoadingDelete(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "فشل الحذف", description: data.message, variant: "destructive" });
      } else {
        toast({ title: data.message });
        refetchWholesale();
        if (activeTab === "all") refetchAll();
      }
    } catch {
      toast({ title: "خطأ في الاتصال", variant: "destructive" });
    } finally {
      setLoadingDelete(null);
    }
  };

  const handleToggle = async (userId: string) => {
    setLoadingToggle(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}/toggle-active`, {
        method: "PATCH",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "فشل التعديل", description: data.message, variant: "destructive" });
      } else {
        toast({ title: data.message });
        refetchWholesale();
        if (activeTab === "all") refetchAll();
      }
    } catch {
      toast({ title: "خطأ في الاتصال", variant: "destructive" });
    } finally {
      setLoadingToggle(null);
    }
  };

  const handleChangePassword = async (userId: string, userName: string) => {
    const password = newPassInputs[userId];
    if (!password || password.length < 6) {
      toast({ title: "كلمة المرور قصيرة جداً", description: "يجب أن تكون 6 أحرف على الأقل", variant: "destructive" });
      return;
    }
    setLoadingChangePass(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}/change-password`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: password, sendEmail: sendEmailOnPass[userId] ?? false }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "فشل تغيير كلمة المرور", description: data.message, variant: "destructive" });
      } else {
        toast({ title: `✅ ${data.message}`, description: data.emailSent ? "تم إرسال البريد الإلكتروني" : "" });
        setNewPassInputs((p) => ({ ...p, [userId]: "" }));
        setChangePwdUserId(null);
      }
    } catch {
      toast({ title: "خطأ في الاتصال", variant: "destructive" });
    } finally {
      setLoadingChangePass(null);
    }
  };

  const openEditUser = (u: AppUser) => {
    if (editUserId === u.id) {
      setEditUserId(null);
      return;
    }
    setEditUserId(u.id);
    setChangePwdUserId(null);
    if (!editUserData[u.id]) {
      setEditUserData((p) => ({
        ...p,
        [u.id]: {
          name: u.name,
          shopName: u.shopName ?? "",
          phone: u.phone ?? "",
          email: u.email,
          commissionRate: u.commissionRate,
        },
      }));
    }
  };

  const handleSaveEdit = async (userId: string, userName: string) => {
    const data = editUserData[userId];
    if (!data) return;
    setLoadingEdit(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}/edit`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const resData = await res.json();
      if (!res.ok) {
        toast({ title: "فشل التعديل", description: resData.message, variant: "destructive" });
      } else {
        toast({ title: `✅ ${resData.message}` });
        setEditUserId(null);
        refetchWholesale();
        if (activeTab === "all") refetchAll();
      }
    } catch {
      toast({ title: "خطأ في الاتصال", variant: "destructive" });
    } finally {
      setLoadingEdit(null);
    }
  };

  const handleSaveReferredBy = async (userId: string, userName: string) => {
    setLoadingEditReferredBy(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ referredBy: editReferredBy[userId] || null }),
      });
      const resData = await res.json();
      if (!res.ok) {
        toast({ title: "فشل التحديث", description: resData.message, variant: "destructive" });
      } else {
        toast({ title: `✅ ${resData.message}` });
        refetchWholesale();
        if (activeTab === "all") refetchAll();
      }
    } catch {
      toast({ title: "خطأ في الاتصال", variant: "destructive" });
    } finally {
      setLoadingEditReferredBy(null);
    }
  };

  const handleAddCards = async () => {
    const codes = cardForm.codesText.split("\n").map((c) => c.trim()).filter(Boolean);
    if (codes.length === 0) {
      toast({ title: "يرجى إدخال أكواد البطاقات", variant: "destructive" });
      return;
    }
    setLoadingAddCards(true);
    try {
      const res = await fetch("/api/admin/flexy-cards", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operator: cardForm.operator, denomination: Number(cardForm.denomination), codes }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "فشل إضافة البطاقات", description: data.message || data.error, variant: "destructive" });
      } else {
        toast({ title: `✅ تم إضافة ${data.inserted} بطاقة بنجاح` });
        setCardForm((p) => ({ ...p, codesText: "" }));
        refetchCards();
      }
    } catch {
      toast({ title: "خطأ في الاتصال", variant: "destructive" });
    } finally {
      setLoadingAddCards(false);
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    if (!window.confirm("هل أنت متأكد من حذف هذه البطاقة؟")) return;
    try {
      const res = await fetch(`/api/admin/flexy-cards/${cardId}`, { method: "DELETE", credentials: "include" });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "فشل الحذف", description: data.message || data.error, variant: "destructive" });
      } else {
        toast({ title: data.message });
        refetchCards();
      }
    } catch {
      toast({ title: "خطأ في الاتصال", variant: "destructive" });
    }
  };

  const displayedUsers = (activeTab === "wholesale" ? wholesaleData?.users : allUsersData?.users) ?? [];
  const filteredUsers = displayedUsers.filter((u) =>
    [u.name, u.email, u.phone, u.shopName, u.referralCode].some(
      (v) => v && v.toLowerCase().includes(searchTerm.toLowerCase())
    )
  );

  const totalBalance = displayedUsers.reduce((sum, u) => sum + parseFloat(u.balance), 0);
  const activeCount = displayedUsers.filter((u) => u.isActive).length;

  const isLoading = activeTab === "wholesale" ? wholesaleLoading : allLoading;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border/60 bg-card/50 backdrop-blur sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
              <Shield className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="font-bold text-sm leading-tight">لوحة المطور</h1>
              <p className="text-xs text-muted-foreground">مرحباً، {meData?.user?.name}</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={handleLogout} className="gap-2">
            <LogOut className="h-3.5 w-3.5" />
            خروج
          </Button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="p-4 bg-card border-border/60">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-blue-500/10 flex items-center justify-center">
                <Users className="w-4.5 h-4.5 text-blue-400" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">إجمالي</p>
                <p className="text-xl font-bold font-mono">{displayedUsers.length}</p>
              </div>
            </div>
          </Card>
          <Card className="p-4 bg-card border-border/60">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                <UserCheck className="w-4.5 h-4.5 text-emerald-400" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">نشط</p>
                <p className="text-xl font-bold font-mono">{activeCount}</p>
              </div>
            </div>
          </Card>
          <Card className="p-4 bg-card border-border/60">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-red-500/10 flex items-center justify-center">
                <UserX className="w-4.5 h-4.5 text-red-400" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">موقوف</p>
                <p className="text-xl font-bold font-mono">{displayedUsers.length - activeCount}</p>
              </div>
            </div>
          </Card>
          <Card className="p-4 bg-card border-border/60">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
                <Wallet className="w-4.5 h-4.5 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">مجموع الأرصدة</p>
                <p className="text-lg font-bold font-mono">{totalBalance.toFixed(0)} DA</p>
              </div>
            </div>
          </Card>
        </div>

        {/* Tabs + Search */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex rounded-lg border border-border/60 bg-card p-1 gap-1 flex-wrap">
            <button
              onClick={() => setActiveTab("wholesale")}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${activeTab === "wholesale" ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-foreground"}`}
            >
              تجار الجملة
            </button>
            <button
              onClick={() => setActiveTab("all")}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${activeTab === "all" ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-foreground"}`}
            >
              كل المستخدمين
            </button>
            <button
              onClick={() => setActiveTab("forgot")}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${activeTab === "forgot" ? "bg-amber-500 text-white shadow" : "text-muted-foreground hover:text-foreground"}`}
            >
              طلبات كلمة المرور
            </button>
            <button
              onClick={() => setActiveTab("cards")}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all flex items-center gap-1.5 ${activeTab === "cards" ? "bg-violet-600 text-white shadow" : "text-muted-foreground hover:text-foreground"}`}
            >
              <CreditCard className="h-3.5 w-3.5" />
              بطاقات فليكسي
            </button>
          </div>

          <div className="flex-1 relative">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="بحث بالاسم أو البريد أو الهاتف..."
              className="pr-9 h-9 bg-card/50"
            />
          </div>

          <Button variant="outline" size="sm" onClick={() => { refetchWholesale(); if (activeTab === "all") refetchAll(); }} className="gap-2">
            <RefreshCw className="h-3.5 w-3.5" />
            تحديث
          </Button>

          <Button
            size="sm"
            className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
            onClick={() => setShowAddUser((v) => !v)}
          >
            {showAddUser ? <X className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
            {showAddUser ? "إلغاء" : "إضافة تاجر"}
          </Button>
        </div>

        {/* Add User Form */}
        {showAddUser && (
          <Card className="border-primary/30 bg-primary/5 p-5">
            <p className="text-sm font-bold mb-4 flex items-center gap-2 text-primary">
              <UserPlus className="h-4 w-4" />
              إضافة حساب تاجر جديد
            </p>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {/* Role */}
              <div className="space-y-1 col-span-2 md:col-span-1">
                <label className="text-xs text-muted-foreground font-medium">نوع الحساب *</label>
                <select
                  value={addForm.role}
                  onChange={(e) => setAddForm((p) => ({ ...p, role: e.target.value as "wholesale" | "retail" }))}
                  className="h-8 w-full rounded-md border border-input bg-background px-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="wholesale">🏪 تاجر جملة</option>
                  <option value="retail">🛒 تاجر تجزئة</option>
                </select>
              </div>
              {/* Name */}
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground font-medium">الاسم الكامل *</label>
                <Input value={addForm.name} onChange={(e) => setAddForm((p) => ({ ...p, name: e.target.value }))} className="h-8 text-xs bg-background" placeholder="مثال: محمد أمين" />
              </div>
              {/* Shop Name */}
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground font-medium">اسم المحل</label>
                <Input value={addForm.shopName} onChange={(e) => setAddForm((p) => ({ ...p, shopName: e.target.value }))} className="h-8 text-xs bg-background" placeholder="اختياري" />
              </div>
              {/* Phone */}
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground font-medium">رقم الهاتف</label>
                <Input dir="ltr" value={addForm.phone} onChange={(e) => setAddForm((p) => ({ ...p, phone: e.target.value }))} className="h-8 text-xs bg-background" placeholder="0550..." />
              </div>
              {/* Email */}
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground font-medium">البريد الإلكتروني *</label>
                <Input dir="ltr" type="email" value={addForm.email} onChange={(e) => setAddForm((p) => ({ ...p, email: e.target.value }))} className="h-8 text-xs bg-background" placeholder="example@email.com" />
              </div>
              {/* Password */}
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground font-medium">كلمة المرور *</label>
                <Input dir="ltr" type="text" value={addForm.password} onChange={(e) => setAddForm((p) => ({ ...p, password: e.target.value }))} className="h-8 text-xs bg-background font-mono" placeholder="6 أحرف على الأقل" />
              </div>
              {/* Commission Rate (wholesale only) */}
              {addForm.role === "wholesale" && (
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground font-medium">هامش الربح (%)</label>
                  <select
                    value={addForm.commissionRate}
                    onChange={(e) => setAddForm((p) => ({ ...p, commissionRate: e.target.value }))}
                    className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                    dir="ltr"
                  >
                    {[2,5,10,15,20,25,30,35,40,45,50].map((v) => (
                      <option key={v} value={String(v)}>{v}%</option>
                    ))}
                  </select>
                </div>
              )}
              {/* Referred By Wholesale (retail only) */}
              {addForm.role === "retail" && (
                <div className="space-y-1 col-span-2 md:col-span-1">
                  <label className="text-xs text-muted-foreground font-medium">تاجر الجملة (اختياري)</label>
                  <select
                    value={addForm.referredBy}
                    onChange={(e) => setAddForm((p) => ({ ...p, referredBy: e.target.value }))}
                    className="h-8 w-full rounded-md border border-input bg-background px-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">— بدون تاجر جملة —</option>
                    {(wholesaleData?.users ?? []).map((w) => (
                      <option key={w.id} value={w.id}>{w.name}{w.shopName ? ` — ${w.shopName}` : ""}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div className="flex justify-end mt-4">
              <Button
                size="sm"
                className="gap-2"
                disabled={loadingAddUser}
                onClick={handleCreateUser}
              >
                {loadingAddUser ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                إنشاء الحساب
              </Button>
            </div>
          </Card>
        )}

        {/* Forgot Password Requests Tab */}
        {activeTab === "forgot" && (
          <Card className="border-border/60 overflow-hidden">
            <div className="px-5 py-3 bg-amber-500/10 border-b border-amber-500/20 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-amber-500" />
                <span className="text-sm font-semibold text-amber-700 dark:text-amber-400">طلبات استرداد كلمة المرور</span>
              </div>
              <button onClick={() => refetchForgot()} className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1">
                <RefreshCw className="h-3 w-3" /> تحديث
              </button>
            </div>
            {forgotLoading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
              </div>
            ) : !forgotData?.requests?.length ? (
              <div className="py-16 text-center text-muted-foreground">
                <KeyRound className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>لا توجد طلبات استرداد كلمة مرور</p>
              </div>
            ) : (
              <div className="divide-y divide-border/40">
                {forgotData.requests.map((req) => (
                  <div key={req.id} className="px-5 py-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-amber-500/10 flex items-center justify-center text-amber-600 font-bold text-sm">
                        {req.userName?.charAt(0) || "؟"}
                      </div>
                      <div>
                        <p className="font-semibold text-sm">{req.userName}</p>
                        <p className="text-xs text-muted-foreground">{req.userEmail || req.userPhone || "—"}</p>
                        {req.note && <p className="text-xs text-muted-foreground mt-0.5 italic">"{req.note}"</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge className={req.userRole === "wholesale" ? "bg-blue-500/10 text-blue-600 border-blue-500/20" : "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"}>
                        {req.userRole === "wholesale" ? "جملة" : "تجزئة"}
                      </Badge>
                      <Badge className={req.status === "pending" ? "bg-amber-500/10 text-amber-600 border-amber-500/20" : "bg-green-500/10 text-green-600 border-green-500/20"}>
                        {req.status === "pending" ? "قيد الانتظار" : "تم"}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {req.createdAt ? new Date(req.createdAt).toLocaleDateString("ar-DZ") : "—"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {/* Flexy Cards Tab */}
        {activeTab === "cards" && (
          <div className="space-y-6">
            {/* Add Cards Form */}
            <Card className="border-violet-500/30 bg-violet-500/5 p-5">
              <p className="text-sm font-bold mb-4 flex items-center gap-2 text-violet-400">
                <Plus className="h-4 w-4" />
                إضافة أكواد بطاقات
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground font-medium">المتعامل</label>
                  <select
                    value={cardForm.operator}
                    onChange={(e) => setCardForm((p) => ({ ...p, operator: e.target.value }))}
                    className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="mobilis">موبيليس (Mobilis)</option>
                    <option value="djezzy">جيزي (Djezzy)</option>
                    <option value="ooredoo">أوريدو (Ooredoo)</option>
                    <option value="idoom">إيدوم / اتصالات الجزائر (Idoom)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground font-medium">الفئة السعرية (DA)</label>
                  <select
                    value={cardForm.denomination}
                    onChange={(e) => setCardForm((p) => ({ ...p, denomination: e.target.value }))}
                    className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="100">100 DA</option>
                    <option value="500">500 DA</option>
                    <option value="1000">1000 DA</option>
                    <option value="2000">2000 DA</option>
                  </select>
                </div>
                <div className="space-y-1 md:col-span-1">
                  <label className="text-xs text-muted-foreground font-medium">أكواد البطاقات (كود في كل سطر)</label>
                  <textarea
                    value={cardForm.codesText}
                    onChange={(e) => setCardForm((p) => ({ ...p, codesText: e.target.value }))}
                    placeholder={"CODE001\nCODE002\nCODE003"}
                    rows={4}
                    dir="ltr"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                  />
                </div>
              </div>
              <div className="flex justify-end mt-4">
                <Button size="sm" className="gap-2 bg-violet-600 hover:bg-violet-700 text-white" disabled={loadingAddCards} onClick={handleAddCards}>
                  {loadingAddCards ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  إضافة البطاقات
                </Button>
              </div>
            </Card>

            {/* Cards Filter + List */}
            <Card className="border-border/60 overflow-hidden">
              <div className="px-5 py-3 bg-muted/20 border-b border-border/40 flex flex-wrap items-center gap-3 justify-between">
                <div className="flex items-center gap-2">
                  <PackageOpen className="h-4 w-4 text-violet-400" />
                  <span className="text-sm font-semibold">مخزون البطاقات</span>
                  {cardsData && <Badge variant="outline" className="text-xs">{cardsData.total} بطاقة</Badge>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={cardsFilterOp}
                    onChange={(e) => setCardsFilterOp(e.target.value)}
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs focus:outline-none"
                  >
                    <option value="">كل المتعاملين</option>
                    <option value="mobilis">موبيليس</option>
                    <option value="djezzy">جيزي</option>
                    <option value="ooredoo">أوريدو</option>
                    <option value="idoom">إيدوم</option>
                  </select>
                  <select
                    value={cardsFilterDenom}
                    onChange={(e) => setCardsFilterDenom(e.target.value)}
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs focus:outline-none"
                  >
                    <option value="">كل الفئات</option>
                    <option value="100">100 DA</option>
                    <option value="500">500 DA</option>
                    <option value="1000">1000 DA</option>
                    <option value="2000">2000 DA</option>
                  </select>
                  <select
                    value={cardsFilterStatus}
                    onChange={(e) => setCardsFilterStatus(e.target.value)}
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs focus:outline-none"
                  >
                    <option value="">الكل</option>
                    <option value="available">متاحة</option>
                    <option value="used">مستخدمة</option>
                  </select>
                  <button onClick={() => refetchCards()} className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1">
                    <RefreshCw className="h-3 w-3" /> تحديث
                  </button>
                </div>
              </div>

              {cardsLoading ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
                </div>
              ) : !cardsData?.cards?.length ? (
                <div className="py-16 text-center text-muted-foreground">
                  <CreditCard className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p>لا توجد بطاقات</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/40 bg-muted/20 text-xs text-muted-foreground">
                        <th className="px-4 py-2.5 text-right font-medium">المتعامل</th>
                        <th className="px-4 py-2.5 text-right font-medium">الفئة</th>
                        <th className="px-4 py-2.5 text-right font-medium">الكود</th>
                        <th className="px-4 py-2.5 text-center font-medium">الحالة</th>
                        <th className="px-4 py-2.5 text-right font-medium">تاريخ الإضافة</th>
                        <th className="px-4 py-2.5 text-center font-medium">حذف</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/30">
                      {cardsData.cards.map((card) => (
                        <tr key={card.id} className="hover:bg-muted/10 transition-colors">
                          <td className="px-4 py-3 font-medium capitalize">{card.operator}</td>
                          <td className="px-4 py-3 font-mono">{card.denomination} DA</td>
                          <td className="px-4 py-3 font-mono text-xs" dir="ltr">{card.code}</td>
                          <td className="px-4 py-3 text-center">
                            {card.isUsed ? (
                              <Badge className="bg-red-500/10 text-red-500 border-red-500/20 text-xs">مستخدمة</Badge>
                            ) : (
                              <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 text-xs">متاحة</Badge>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {format(new Date(card.createdAt), "d MMM yyyy HH:mm", { locale: arDZ })}
                          </td>
                          <td className="px-4 py-3 text-center">
                            {!card.isUsed && (
                              <button
                                onClick={() => handleDeleteCard(card.id)}
                                className="inline-flex items-center justify-center w-7 h-7 rounded-md text-red-400 hover:bg-red-500/10 hover:text-red-500 transition-colors"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        )}

        {/* Users Table */}
        {activeTab !== "forgot" && activeTab !== "cards" && (
        <Card className="border-border/60 overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground">
              <Users className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>لا يوجد مستخدمون</p>
            </div>
          ) : (
            <div className="divide-y divide-border/40">
              {/* Table Header */}
              <div className="grid grid-cols-12 gap-4 px-5 py-3 bg-muted/30 text-xs font-medium text-muted-foreground">
                <div className="col-span-3">المستخدم</div>
                <div className="col-span-2">التواصل</div>
                <div className="col-span-1 text-center">النوع</div>
                <div className="col-span-1 text-center">الحالة</div>
                <div className="col-span-2 text-left">الرصيد</div>
                <div className="col-span-2 text-center">شحن الرصيد</div>
                <div className="col-span-1 text-center">إجراءات</div>
              </div>

              {filteredUsers.map((u) => (
                <div key={u.id} className="border-b border-border/30 last:border-0">
                <div className="grid grid-cols-12 gap-4 px-5 py-4 items-center hover:bg-muted/20 transition-colors">
                  {/* Name + Shop */}
                  <div className="col-span-3">
                    <p className="font-semibold text-sm">{u.name}</p>
                    <p className="text-xs text-muted-foreground">{u.shopName || "—"}</p>
                    <p className="text-xs text-muted-foreground/60 mt-0.5">
                      {format(new Date(u.createdAt), "d MMM yyyy", { locale: arDZ })}
                    </p>
                  </div>

                  {/* Contact */}
                  <div className="col-span-2">
                    <p className="text-xs text-muted-foreground font-mono" dir="ltr">{u.email}</p>
                    <p className="text-xs text-muted-foreground font-mono mt-0.5" dir="ltr">{u.phone || "—"}</p>
                    {u.referralCode && (
                      <p className="text-xs font-mono text-primary/70 mt-0.5" dir="ltr">{u.referralCode}</p>
                    )}
                  </div>

                  {/* Role */}
                  <div className="col-span-1 text-center">
                    <Badge variant="outline" className={`text-xs ${u.role === "wholesale" ? "border-violet-500/40 text-violet-400" : u.role === "admin" ? "border-amber-500/40 text-amber-400" : "border-blue-500/40 text-blue-400"}`}>
                      {u.role === "wholesale" ? "جملة" : u.role === "admin" ? "مدير" : "تجزئة"}
                    </Badge>
                  </div>

                  {/* Status */}
                  <div className="col-span-1 text-center">
                    <button
                      onClick={() => handleToggle(u.id)}
                      disabled={loadingToggle === u.id}
                      className={`inline-flex items-center gap-1 text-xs rounded-full px-2 py-0.5 transition-all ${u.isActive ? "bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20" : "bg-red-500/10 text-red-400 hover:bg-red-500/20"}`}
                    >
                      {loadingToggle === u.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : u.isActive ? (
                        <ToggleRight className="h-3 w-3" />
                      ) : (
                        <ToggleLeft className="h-3 w-3" />
                      )}
                      {u.isActive ? "نشط" : "موقوف"}
                    </button>
                  </div>

                  {/* Balance */}
                  <div className="col-span-2">
                    <div className="flex items-center gap-1.5">
                      <TrendingUp className="h-3.5 w-3.5 text-primary" />
                      <span className="font-mono font-bold text-primary">
                        {parseFloat(u.balance).toFixed(2)}
                      </span>
                      <span className="text-xs text-muted-foreground">DA</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">عمولة: {u.commissionRate}%</p>
                  </div>

                  {/* Top-Up */}
                  <div className="col-span-2">
                    {u.role !== "admin" ? (
                      <div className="flex items-center gap-1.5">
                        <Input
                          type="number"
                          dir="ltr"
                          step="any"
                          placeholder="+/- DA"
                          title="موجب للإضافة، سالب للإنقاص"
                          value={topUpAmounts[u.id] || ""}
                          onChange={(e) =>
                            setTopUpAmounts((p) => ({ ...p, [u.id]: e.target.value }))
                          }
                          className="h-8 text-xs text-left bg-input/50 w-20"
                        />
                        <Button
                          size="sm"
                          className="h-8 text-xs gap-1 shrink-0"
                          disabled={loadingTopUp === u.id}
                          onClick={() => handleTopUp(u.id, u.name)}
                        >
                          {loadingTopUp === u.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <SendHorizonal className="h-3 w-3" />
                          )}
                          شحن
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </div>

                  {/* Actions: Edit + Change Password + Delete */}
                  <div className="col-span-1 flex justify-center gap-1">
                    {u.role !== "admin" && (
                      <>
                        <button
                          onClick={() => openEditUser(u)}
                          title="تعديل البيانات"
                          className={`inline-flex items-center justify-center w-8 h-8 rounded-md transition-colors ${editUserId === u.id ? "bg-amber-500/20 text-amber-400" : "text-muted-foreground hover:bg-amber-500/10 hover:text-amber-400"}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => { setChangePwdUserId(changePwdUserId === u.id ? null : u.id); setEditUserId(null); }}
                          title="تغيير كلمة المرور"
                          className={`inline-flex items-center justify-center w-8 h-8 rounded-md transition-colors ${changePwdUserId === u.id ? "bg-primary/20 text-primary" : "text-muted-foreground hover:bg-primary/10 hover:text-primary"}`}
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(u.id, u.name)}
                          disabled={loadingDelete === u.id}
                          title="حذف الحساب"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-md text-red-400 hover:bg-red-500/10 hover:text-red-500 transition-colors disabled:opacity-50"
                        >
                          {loadingDelete === u.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Expandable: Change Password */}
                {changePwdUserId === u.id && (
                  <div className="mx-5 mb-4 p-4 bg-muted/30 rounded-lg border border-border/40 space-y-3">
                    <p className="text-xs font-semibold text-muted-foreground">تغيير كلمة مرور — {u.name}</p>
                    <div className="flex gap-2">
                      <Input
                        type="text"
                        dir="ltr"
                        placeholder="كلمة المرور الجديدة (6 أحرف على الأقل)"
                        value={newPassInputs[u.id] || ""}
                        onChange={(e) => setNewPassInputs((p) => ({ ...p, [u.id]: e.target.value }))}
                        className="h-8 text-xs bg-background flex-1"
                      />
                      <Button
                        size="sm"
                        className="h-8 text-xs gap-1 shrink-0"
                        disabled={loadingChangePass === u.id}
                        onClick={() => handleChangePassword(u.id, u.name)}
                      >
                        {loadingChangePass === u.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <KeyRound className="h-3 w-3" />}
                        حفظ
                      </Button>
                    </div>
                    <label className="flex items-center gap-2 text-xs cursor-pointer text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={sendEmailOnPass[u.id] ?? false}
                        onChange={(e) => setSendEmailOnPass((p) => ({ ...p, [u.id]: e.target.checked }))}
                        className="rounded"
                      />
                      <Mail className="h-3 w-3" />
                      إرسال كلمة المرور الجديدة عبر البريد الإلكتروني ({u.email})
                    </label>
                  </div>
                )}

                {/* Expandable: Edit User Info */}
                {editUserId === u.id && editUserData[u.id] && (
                  <div className="mx-5 mb-4 p-4 bg-amber-500/5 rounded-lg border border-amber-500/20 space-y-3">
                    <p className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
                      <Pencil className="h-3 w-3" />
                      تعديل بيانات — {u.name}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-xs text-muted-foreground">الاسم الكامل</label>
                        <Input
                          value={editUserData[u.id].name}
                          onChange={(e) => setEditUserData((p) => ({ ...p, [u.id]: { ...p[u.id], name: e.target.value } }))}
                          className="h-8 text-xs bg-background"
                          placeholder="الاسم"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-muted-foreground">اسم المحل</label>
                        <Input
                          value={editUserData[u.id].shopName}
                          onChange={(e) => setEditUserData((p) => ({ ...p, [u.id]: { ...p[u.id], shopName: e.target.value } }))}
                          className="h-8 text-xs bg-background"
                          placeholder="اسم المحل"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-muted-foreground">رقم الهاتف</label>
                        <Input
                          dir="ltr"
                          value={editUserData[u.id].phone}
                          onChange={(e) => setEditUserData((p) => ({ ...p, [u.id]: { ...p[u.id], phone: e.target.value } }))}
                          className="h-8 text-xs bg-background"
                          placeholder="0550..."
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-muted-foreground">البريد الإلكتروني</label>
                        <Input
                          dir="ltr"
                          type="email"
                          value={editUserData[u.id].email}
                          onChange={(e) => setEditUserData((p) => ({ ...p, [u.id]: { ...p[u.id], email: e.target.value } }))}
                          className="h-8 text-xs bg-background"
                          placeholder="email@example.com"
                        />
                      </div>
                      {u.role === "wholesale" && (
                        <div className="space-y-1">
                          <label className="text-xs text-muted-foreground">هامش الربح (%)</label>
                          <select
                            dir="ltr"
                            value={editUserData[u.id].commissionRate}
                            onChange={(e) => setEditUserData((p) => ({ ...p, [u.id]: { ...p[u.id], commissionRate: e.target.value } }))}
                            className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                          >
                            {[2,5,10,15,20,25,30,35,40,45,50].map((v) => (
                              <option key={v} value={String(v)}>{v}%</option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        className="h-8 text-xs gap-1 bg-amber-500 hover:bg-amber-600 text-white"
                        disabled={loadingEdit === u.id}
                        onClick={() => handleSaveEdit(u.id, u.name)}
                      >
                        {loadingEdit === u.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                        حفظ التعديلات
                      </Button>
                    </div>
                    {u.role === "retail" && (
                      <div className="border-t border-amber-500/20 pt-3 space-y-2">
                        <p className="text-xs text-muted-foreground font-medium">ربط بتاجر الجملة</p>
                        <div className="flex gap-2 items-center">
                          <select
                            value={editReferredBy[u.id] ?? ""}
                            onChange={(e) => setEditReferredBy((p) => ({ ...p, [u.id]: e.target.value }))}
                            className="h-8 flex-1 rounded-md border border-input bg-background px-2 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                          >
                            <option value="">— بدون تاجر جملة —</option>
                            {(wholesaleData?.users ?? []).map((w) => (
                              <option key={w.id} value={w.id}>{w.name}{w.shopName ? ` — ${w.shopName}` : ""}</option>
                            ))}
                          </select>
                          <Button
                            size="sm"
                            className="h-8 text-xs gap-1"
                            disabled={loadingEditReferredBy === u.id}
                            onClick={() => handleSaveReferredBy(u.id, u.name)}
                          >
                            {loadingEditReferredBy === u.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                            ربط
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                </div>
              ))}
            </div>
          )}
        </Card>
        )}

        <p className="text-center text-xs text-muted-foreground">
          هذه اللوحة مخصصة للمطور فقط • سامر فليكسي DZ
        </p>
      </div>
    </div>
  );
}
