import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

import SmartHomePage from "@/pages/home";
import LoginPage from "@/pages/auth/login";
import RegisterPage from "@/pages/auth/register";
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
import NotificationsPage from "@/pages/notifications";
import SettingsPage from "@/pages/settings";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/" component={SmartHomePage} />
      <Route path="/auth/login" component={LoginPage} />
      <Route path="/auth/register" component={RegisterPage} />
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
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
