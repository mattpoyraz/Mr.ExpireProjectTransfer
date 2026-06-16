import React from "react";
import { Link, useLocation } from "wouter";
import {
  Package,
  LayoutDashboard,
  CalendarDays,
  Bell,
  ListTodo,
  Settings,
  ScanLine,
  Menu,
  X,
  LogOut,
  Tag,
} from "lucide-react";
import { useGetDashboardSummary } from "@workspace/api-client-react";
import { Button } from "./ui/button";
import { useClerk, useUser } from "@clerk/react";

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const { signOut } = useClerk();
  const { user } = useUser();

  const { data: summary } = useGetDashboardSummary({
    query: {
      queryKey: ["/api/dashboard/summary"],
    },
  });

  const unacknowledgedAlerts = summary?.unacknowledgedAlerts || 0;

  const navItems = [
    { href: "/dashboard", label: "Gösterge Paneli", icon: LayoutDashboard },
    { href: "/products", label: "Ürünler", icon: Package },
    { href: "/barcode", label: "Barkod Tarayıcı", icon: ScanLine },
    { href: "/calendar", label: "Takvim", icon: CalendarDays },
    { href: "/alerts", label: "Uyarılar", icon: Bell, badge: unacknowledgedAlerts },
    { href: "/tasks", label: "Görevler", icon: ListTodo },
    { href: "/indirim", label: "İndirim Yönetimi", icon: Tag },
    { href: "/settings", label: "Ayarlar", icon: Settings },
  ];

  const initials = user?.firstName
    ? (user.firstName[0] + (user.lastName?.[0] ?? "")).toUpperCase()
    : (user?.emailAddresses?.[0]?.emailAddress?.[0] ?? "?").toUpperCase();

  const displayName =
    user?.firstName
      ? `${user.firstName}${user.lastName ? " " + user.lastName : ""}`
      : user?.emailAddresses?.[0]?.emailAddress ?? "";

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar */}
      <aside
        className={`
        fixed inset-y-0 left-0 z-50 w-64 bg-sidebar text-sidebar-foreground transform transition-transform duration-200 ease-in-out
        md:relative md:translate-x-0
        ${mobileOpen ? "translate-x-0" : "-translate-x-full"}
      `}
      >
        <div className="flex items-center justify-between p-4 h-16 border-b border-sidebar-border/50">
          <div className="flex items-center gap-2 font-bold text-lg text-sidebar-primary">
            <Package className="w-6 h-6" />
            <span>Son Kullanma Takip</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden text-sidebar-foreground"
            onClick={() => setMobileOpen(false)}
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        <nav className="p-4 space-y-1 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              location === item.href ||
              (item.href !== "/dashboard" && location.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`
                  flex items-center justify-between px-3 py-2.5 rounded-md transition-colors
                  ${isActive ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium" : "text-sidebar-foreground/80 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"}
                `}
                onClick={() => setMobileOpen(false)}
              >
                <div className="flex items-center gap-3">
                  <Icon className="w-5 h-5" />
                  <span>{item.label}</span>
                </div>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="bg-destructive text-destructive-foreground text-xs font-bold px-2 py-0.5 rounded-full">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* User info + sign out at bottom of sidebar */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-sidebar-border/50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-sidebar-accent text-sidebar-accent-foreground flex items-center justify-center font-bold text-sm shrink-0">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-sidebar-foreground truncate">{displayName}</p>
              <p className="text-xs text-sidebar-foreground/50 truncate">
                {user?.emailAddresses?.[0]?.emailAddress}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="text-sidebar-foreground/60 hover:text-sidebar-foreground shrink-0"
              title="Çıkış Yap"
              onClick={() => signOut({ redirectUrl: "/" })}
            >
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 flex items-center justify-between px-4 md:px-8 border-b bg-card text-card-foreground">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="w-5 h-5" />
          </Button>
          <div className="flex-1" />
          <div className="flex items-center gap-4">
            <Link
              href="/alerts"
              className="relative p-2 text-muted-foreground hover:text-foreground transition-colors"
            >
              <Bell className="w-5 h-5" />
              {unacknowledgedAlerts > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-destructive rounded-full" />
              )}
            </Link>
            <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-sm">
              {initials}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-auto p-4 md:p-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
