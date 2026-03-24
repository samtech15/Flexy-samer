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
  TrendingUp,
  Bell,
  LogOut,
  Moon,
  Sun,
  Store,
  Languages,
  Settings,
  ArrowLeftRight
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
  const [location, setLocation] = useLocation();
  const { user, logout } = useAuth();

  const handleLogout = () => {
    setLocation("/auth/login");
    setTimeout(() => logout(), 50);
  };
  const { setOpenMobile } = useSidebar();
  const [isDark, setIsDark] = useState(() => {
    const stored = localStorage.getItem("theme");
    if (stored) return stored === "dark";
    return document.documentElement.classList.contains("dark");
  });
  const [isRtl, setIsRtl] = useState(true);

  useEffect(() => {
    const dir = document.documentElement.getAttribute("dir");
    setIsRtl(dir !== "ltr");
  }, []);

  const toggleTheme = () => {
    const newDark = !isDark;
    setIsDark(newDark);
    document.documentElement.classList.toggle("dark", newDark);
    localStorage.setItem("theme", newDark ? "dark" : "light");
  };

  const toggleDirection = () => {
    const newRtl = !isRtl;
    setIsRtl(newRtl);
    document.documentElement.setAttribute("dir", newRtl ? "rtl" : "ltr");
    document.documentElement.setAttribute("lang", newRtl ? "ar" : "fr");
  };

  const navItems = [
    { title: "لوحة التحكم", url: "/", icon: Home, roles: ["admin", "wholesale", "retail"] },
    { title: "شحن فليكسي", url: "/flexy", icon: Smartphone, roles: ["admin", "wholesale", "retail"] },
    { title: "اشتراكات IPTV", url: "/iptv", icon: Tv, roles: ["admin", "wholesale", "retail"] },
    { title: "شحن الألعاب", url: "/games", icon: Gamepad2, roles: ["admin", "wholesale", "retail"] },
  ];

  const shopItems = [
    { title: "تذاكر الإصلاح", url: "/shop/repair", icon: Wrench, roles: ["admin", "wholesale", "retail"] },
    { title: "المخزون", url: "/shop/inventory", icon: Package, roles: ["admin", "wholesale", "retail"] },
    { title: "المبيعات والفواتير", url: "/shop/sales", icon: ReceiptText, roles: ["admin", "wholesale", "retail"] },
  ];

  const adminItems = [
    { title: "إدارة المستخدمين", url: "/admin/users", icon: Users, roles: ["admin"] },
    { title: "إدارة المنتجات", url: "/admin/products", icon: PackageSearch, roles: ["admin"] },
  ];

  const wholesaleItems = [
    { title: "شبكتي", url: "/wholesale/commissions", icon: Network, roles: ["wholesale", "admin"] },
    { title: "تحويل الرصيد", url: "/wholesale/transfer", icon: ArrowLeftRight, roles: ["wholesale"] },
    { title: "هوامش الربح", url: "/markup", icon: TrendingUp, roles: ["wholesale"] },
    { title: "أسعار التجزئة", url: "/wholesale/retail-pricing", icon: TrendingUp, roles: ["wholesale"] },
  ];

  const filteredNav = navItems.filter(item => item.roles.includes(user?.role as string));
  const filteredShop = shopItems.filter(item => item.roles.includes(user?.role as string));
  const filteredAdmin = adminItems.filter(item => item.roles.includes(user?.role as string));
  const filteredWholesale = wholesaleItems.filter(item => item.roles.includes(user?.role as string));

  return (
    <Sidebar side="right" variant="inset" collapsible="icon">
      <SidebarHeader className="py-6 flex items-center justify-center">
        <img 
          src={`${import.meta.env.BASE_URL}images/logo.png`} 
          alt="سامر فليكسي DZ" 
          className="h-12 w-12 rounded-xl object-contain bg-primary/10 p-1"
        />
        <div className="mt-3 text-center group-data-[collapsible=icon]:hidden">
          <h2 className="font-display font-bold text-lg text-primary-foreground tracking-wide">سامر فليكسي</h2>
          <p className="text-xs text-sidebar-foreground/60 uppercase tracking-widest mt-0.5">خدمات الاتصالات</p>
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2">
        <SidebarGroup>
          <SidebarGroupLabel>الخدمات</SidebarGroupLabel>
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
          <SidebarGroupLabel>متجري</SidebarGroupLabel>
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
            <SidebarGroupLabel>الجملة</SidebarGroupLabel>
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
            <SidebarGroupLabel>الإدارة</SidebarGroupLabel>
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
                <SidebarMenuButton asChild isActive={location === "/wallet"} tooltip="محفظتي">
                  <Link href="/wallet" onClick={() => setOpenMobile(false)} className="w-full">
                    <Wallet className="h-4 w-4 text-emerald-400" />
                    <span>محفظتي</span>
                    <span className="ml-auto font-mono font-semibold text-emerald-400 text-xs">
                      {user?.balance} DA
                    </span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={location === "/notifications"} tooltip="الإشعارات">
                  <Link href="/notifications" onClick={() => setOpenMobile(false)} className="w-full">
                    <Bell className="h-4 w-4" />
                    <span>الإشعارات</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={location === "/settings"} tooltip="الإعدادات">
                  <Link href="/settings" onClick={() => setOpenMobile(false)} className="w-full">
                    <Settings className="h-4 w-4" />
                    <span>الإعدادات</span>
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
              {user?.name?.charAt(0) || "م"}
            </div>
            <div className="text-sm overflow-hidden">
              <p className="font-semibold truncate text-sidebar-foreground">{user?.name}</p>
              <p className="text-xs text-sidebar-foreground/60 capitalize truncate">
                {user?.role === "admin" ? "مدير" : user?.role === "wholesale" ? "بائع جملة" : "بائع تجزئة"}
              </p>
            </div>
          </div>
        </div>
        
        <div className="flex gap-2 group-data-[collapsible=icon]:flex-col">
          <Button variant="outline" size="icon" onClick={toggleTheme} className="flex-1 group-data-[collapsible=icon]:flex-none" title={isDark ? "الوضع النهاري" : "الوضع الليلي"}>
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <Button variant="outline" size="icon" onClick={toggleDirection} className="flex-1 group-data-[collapsible=icon]:flex-none" title={isRtl ? "تبديل للغة الفرنسية" : "تبديل للغة العربية"}>
            <Languages className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={handleLogout} className="flex-1 group-data-[collapsible=icon]:flex-none text-destructive hover:text-destructive">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
