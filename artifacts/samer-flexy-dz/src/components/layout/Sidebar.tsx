import { Link, useLocation } from "wouter";
import { 
  Home, 
  Smartphone, 
  Tv, 
  Gamepad2, 
  Wrench, 
  Package, 
  ReceiptText, 
  Wallet, 
  Users, 
  PackageSearch,
  Network,
  Bell,
  LogOut,
  Moon,
  Sun,
  Store,
  Languages
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { 
  Sidebar, 
  SidebarContent, 
  SidebarFooter, 
  SidebarGroup, 
  SidebarGroupContent, 
  SidebarGroupLabel, 
  SidebarHeader, 
  SidebarMenu, 
  SidebarMenuButton, 
  SidebarMenuItem,
  useSidebar
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";

export function AppSidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const { setOpenMobile } = useSidebar();
  const [isDark, setIsDark] = useState(false);
  const [isRtl, setIsRtl] = useState(false);

  useEffect(() => {
    const isDarkMode = document.documentElement.classList.contains("dark");
    setIsDark(isDarkMode);
    const dir = document.documentElement.getAttribute("dir");
    setIsRtl(dir === "rtl");
  }, []);

  const toggleTheme = () => {
    const newDark = !isDark;
    setIsDark(newDark);
    document.documentElement.classList.toggle("dark", newDark);
  };

  const toggleDirection = () => {
    const newRtl = !isRtl;
    setIsRtl(newRtl);
    document.documentElement.setAttribute("dir", newRtl ? "rtl" : "ltr");
    document.documentElement.setAttribute("lang", newRtl ? "ar" : "fr");
  };

  const navItems = [
    { title: "Dashboard", url: "/", icon: Home, roles: ["admin", "wholesale", "retail"] },
    { title: "Flexy Recharge", url: "/flexy", icon: Smartphone, roles: ["admin", "wholesale", "retail"] },
    { title: "IPTV Subscriptions", url: "/iptv", icon: Tv, roles: ["admin", "wholesale", "retail"] },
    { title: "Game Top-ups", url: "/games", icon: Gamepad2, roles: ["admin", "wholesale", "retail"] },
  ];

  const shopItems = [
    { title: "Repair Tickets", url: "/shop/repair", icon: Wrench, roles: ["admin", "wholesale", "retail"] },
    { title: "Inventory", url: "/shop/inventory", icon: Package, roles: ["admin", "wholesale", "retail"] },
    { title: "Sales & Invoices", url: "/shop/sales", icon: ReceiptText, roles: ["admin", "wholesale", "retail"] },
  ];

  const adminItems = [
    { title: "Manage Users", url: "/admin/users", icon: Users, roles: ["admin"] },
    { title: "Manage Products", url: "/admin/products", icon: PackageSearch, roles: ["admin"] },
  ];

  const wholesaleItems = [
    { title: "My Network", url: "/wholesale/commissions", icon: Network, roles: ["wholesale", "admin"] },
  ];

  const filteredNav = navItems.filter(item => item.roles.includes(user?.role as string));
  const filteredShop = shopItems.filter(item => item.roles.includes(user?.role as string));
  const filteredAdmin = adminItems.filter(item => item.roles.includes(user?.role as string));
  const filteredWholesale = wholesaleItems.filter(item => item.roles.includes(user?.role as string));

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader className="py-6 flex items-center justify-center">
        <img 
          src={`${import.meta.env.BASE_URL}images/logo.png`} 
          alt="Samer Flexy DZ" 
          className="h-12 w-12 rounded-xl object-contain bg-primary/10 p-1"
        />
        <div className="mt-3 text-center group-data-[collapsible=icon]:hidden">
          <h2 className="font-display font-bold text-lg text-primary-foreground tracking-wide">SAMER FLEXY</h2>
          <p className="text-xs text-sidebar-foreground/60 uppercase tracking-widest mt-0.5">Telecom Services</p>
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2">
        <SidebarGroup>
          <SidebarGroupLabel>Services</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {filteredNav.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={location === item.url} tooltip={item.title}>
                    <Link href={item.url} onClick={() => setOpenMobile(false)} className="w-full">
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>My Shop</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {filteredShop.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={location === item.url} tooltip={item.title}>
                    <Link href={item.url} onClick={() => setOpenMobile(false)} className="w-full">
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {filteredWholesale.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Wholesale</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {filteredWholesale.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={location === item.url} tooltip={item.title}>
                      <Link href={item.url} onClick={() => setOpenMobile(false)} className="w-full">
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {filteredAdmin.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Administration</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {filteredAdmin.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={location === item.url} tooltip={item.title}>
                      <Link href={item.url} onClick={() => setOpenMobile(false)} className="w-full">
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        <SidebarGroup className="mt-auto">
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={location === "/wallet"} tooltip="My Wallet">
                  <Link href="/wallet" onClick={() => setOpenMobile(false)} className="w-full">
                    <Wallet className="h-4 w-4 text-emerald-400" />
                    <span>My Wallet</span>
                    <span className="ml-auto font-mono font-semibold text-emerald-400 text-xs">
                      {user?.balance} DA
                    </span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={location === "/notifications"} tooltip="Notifications">
                  <Link href="/notifications" onClick={() => setOpenMobile(false)} className="w-full">
                    <Bell className="h-4 w-4" />
                    <span>Notifications</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-4 pt-0">
        <div className="flex items-center justify-between mb-4 group-data-[collapsible=icon]:hidden">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold uppercase">
              {user?.name?.charAt(0) || "U"}
            </div>
            <div className="text-sm overflow-hidden">
              <p className="font-semibold truncate text-sidebar-foreground">{user?.name}</p>
              <p className="text-xs text-sidebar-foreground/60 capitalize truncate">{user?.role}</p>
            </div>
          </div>
        </div>
        
        <div className="flex gap-2 group-data-[collapsible=icon]:flex-col">
          <Button variant="outline" size="icon" onClick={toggleTheme} className="flex-1 group-data-[collapsible=icon]:flex-none" title={isDark ? "Light mode" : "Dark mode"}>
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <Button variant="outline" size="icon" onClick={toggleDirection} className="flex-1 group-data-[collapsible=icon]:flex-none" title={isRtl ? "Switch to LTR (French)" : "Switch to RTL (Arabic)"}>
            <Languages className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={logout} className="flex-1 group-data-[collapsible=icon]:flex-none text-destructive hover:text-destructive">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
