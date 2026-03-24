import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useState, useRef, useEffect, useCallback } from "react";
import { useListNotifications } from "@workspace/api-client-react";

import SmartHomePage from "@/pages/home";
import LoginPage from "@/pages/auth/login";
import RegisterPage from "@/pages/auth/register";
import ForgotPasswordPage from "@/pages/auth/forgot-password";
import ProfileCompletePage from "@/pages/profile-complete";
import FlexyPage from "@/pages/flexy";
import IptvPage from "@/pages/iptv";
import GamesPage from "@/pages/games";
import ShopRepairPage from "@/pages/shop-repair";
import ShopInventoryPage from "@/pages/shop-inventory";
import ShopSalesPage from "@/pages/shop-sales";
import WalletPage from "@/pages/wallet";
import AdminUsersPage from "@/pages/admin-users";
import AdminProductsPage from "@/pages/admin-products";
import CommissionsPage from "@/pages/commissions";
import MarkupPage from "@/pages/markup";
import NotificationsPage from "@/pages/notifications";
import SettingsPage from "@/pages/settings";
import TransferPage from "@/pages/transfer";
import RetailPricingPage from "@/pages/retail-pricing";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      retry: 1,
    },
  },
});

function playNotificationSound() {
  try {
    const ctx = new (window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext)();
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();
    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(880, ctx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.15);
    gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + 0.4);
  } catch {}
}

function NotificationSoundWatcher() {
  const { data } = useListNotifications({
    query: { refetchInterval: 15000 },
  });
  const prevCountRef = useRef<number | null>(null);

  useEffect(() => {
    const count = data?.notifications?.filter((n: {isRead: boolean}) => !n.isRead).length ?? 0;
    if (prevCountRef.current !== null && count > prevCountRef.current) {
      playNotificationSound();
    }
    prevCountRef.current = count;
  }, [data]);

  return null;
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
    </svg>
  );
}

function DeveloperFloat() {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ x: 24, y: -90 });
  const dragging = useRef(false);
  const dragStart = useRef({ mx: 0, my: 0, px: 0, py: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const phone = "213778539501";
  const waLink = `https://wa.me/${phone}`;

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("a,button:not(.dev-drag-handle)")) return;
    dragging.current = true;
    dragStart.current = { mx: e.clientX, my: e.clientY, px: pos.x, py: pos.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    e.preventDefault();
  }, [pos]);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragging.current) return;
    const dx = e.clientX - dragStart.current.mx;
    const dy = e.clientY - dragStart.current.my;
    setPos({ x: dragStart.current.px + dx, y: dragStart.current.py + dy });
  }, []);

  const onPointerUp = useCallback((e: React.PointerEvent) => {
    if (!dragging.current) return;
    const dx = Math.abs(e.clientX - dragStart.current.mx);
    const dy = Math.abs(e.clientY - dragStart.current.my);
    if (dx < 5 && dy < 5) setOpen(v => !v);
    dragging.current = false;
  }, []);

  const style: React.CSSProperties = {
    position: "fixed",
    left: pos.x > 0 ? pos.x : undefined,
    right: pos.x <= 0 ? Math.abs(pos.x) : undefined,
    bottom: pos.y <= 0 ? Math.abs(pos.y) : undefined,
    top: pos.y > 0 ? pos.y : undefined,
    zIndex: 9999,
    cursor: dragging.current ? "grabbing" : "grab",
    userSelect: "none",
    touchAction: "none",
  };

  return (
    <div
      ref={containerRef}
      style={style}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      className="flex flex-col items-start gap-3"
    >
      {open && (
        <div
          className="bg-card border border-border/60 rounded-2xl shadow-2xl p-4 w-64 animate-in slide-in-from-bottom-2 duration-200"
          dir="rtl"
          onPointerDown={e => e.stopPropagation()}
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
              <span className="text-lg">👨‍💻</span>
            </div>
            <div>
              <p className="font-bold text-sm">سامر عبد النور</p>
              <p className="text-xs text-muted-foreground font-mono tracking-wide">SAMER ABDENNOUR</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mb-3">مطوّر المنصة — تواصل معي</p>
          <a
            href="mailto:samtech9715@gmail.com"
            className="flex items-center gap-2 w-full bg-muted hover:bg-muted/80 text-foreground rounded-xl px-3 py-2 transition-colors text-xs mb-2"
            dir="ltr"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4 shrink-0"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>
            samtech9715@gmail.com
          </a>
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 w-full bg-[#25D366] hover:bg-[#20b858] text-white rounded-xl px-3 py-2.5 transition-colors font-mono text-sm font-semibold"
            dir="ltr"
          >
            <WhatsAppIcon />
            0778 539 501
          </a>
          <p className="text-[10px] text-muted-foreground/50 text-center mt-2 select-none">اسحب الأيقونة لتحريكها</p>
        </div>
      )}

      <button
        className={`dev-drag-handle w-14 h-14 rounded-full shadow-2xl flex items-center justify-center transition-all duration-300 ${
          open ? "bg-[#25D366] text-white scale-110 rotate-12" : "bg-[#25D366] text-white hover:scale-110"
        }`}
        title="تواصل مع المطور — اسحب لتحريك"
        style={{ cursor: "inherit" }}
      >
        <WhatsAppIcon />
      </button>
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={SmartHomePage} />
      <Route path="/auth/login" component={LoginPage} />
      <Route path="/auth/register" component={RegisterPage} />
      <Route path="/auth/forgot-password" component={ForgotPasswordPage} />
      <Route path="/profile/complete" component={ProfileCompletePage} />
      <Route path="/flexy" component={FlexyPage} />
      <Route path="/iptv" component={IptvPage} />
      <Route path="/games" component={GamesPage} />
      <Route path="/shop/repair" component={ShopRepairPage} />
      <Route path="/shop/inventory" component={ShopInventoryPage} />
      <Route path="/shop/sales" component={ShopSalesPage} />
      <Route path="/wallet" component={WalletPage} />
      <Route path="/admin/users" component={AdminUsersPage} />
      <Route path="/admin/products" component={AdminProductsPage} />
      <Route path="/wholesale/commissions" component={CommissionsPage} />
      <Route path="/wholesale/transfer" component={TransferPage} />
      <Route path="/wholesale/retail-pricing" component={RetailPricingPage} />
      <Route path="/markup" component={MarkupPage} />
      <Route path="/notifications" component={NotificationsPage} />
      <Route path="/settings" component={SettingsPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
          <NotificationSoundWatcher />
        </WouterRouter>
        <DeveloperFloat />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
