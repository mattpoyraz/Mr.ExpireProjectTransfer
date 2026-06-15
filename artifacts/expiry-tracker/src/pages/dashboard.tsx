import React from "react";
import { useGetDashboardSummary } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Package, AlertOctagon, CheckCircle2, AlertTriangle, XCircle, ListTodo, Bell } from "lucide-react";
import { Link } from "wouter";

export default function Dashboard() {
  const { data, isLoading } = useGetDashboardSummary({
    query: {
      queryKey: ["/api/dashboard/summary"]
    }
  });

  if (isLoading) {
    return <div className="p-8 space-y-4">
      <div className="h-8 w-64 bg-muted rounded animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[1,2,3,4,5,6].map(i => <div key={i} className="h-32 bg-muted rounded animate-pulse" />)}
      </div>
    </div>;
  }

  if (!data) return <div className="p-8 text-center text-muted-foreground">Veri yüklenemedi.</div>;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Gösterge Paneli</h1>
        <p className="text-muted-foreground mt-2">Mağaza ürün süreleri ve kritik uyarılar.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Link href="/products">
          <Card className="hover:border-primary transition-colors cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Toplam Ürün</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{data.totalProducts}</div>
            </CardContent>
          </Card>
        </Link>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Bugün Kontrol Edilecek</CardTitle>
            <ListTodo className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.checkToday}</div>
          </CardContent>
        </Card>
        <Link href="/products?status=safe">
          <Card className="hover:border-status-safe transition-colors cursor-pointer bg-status-safe/10">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-status-safe">Güvenli Ürünler</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-status-safe" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-status-safe">{data.safe}</div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/products?status=warning_30">
          <Card className="hover:border-status-warning-30 transition-colors cursor-pointer bg-status-warning-30/10">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-status-warning-30">30 Gün İçinde Bitiyor</CardTitle>
              <AlertTriangle className="h-4 w-4 text-status-warning-30" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-status-warning-30">{data.expiring30Days}</div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/products?status=warning_7">
          <Card className="hover:border-status-warning-7 transition-colors cursor-pointer bg-status-warning-7/10">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-status-warning-7">7 Gün İçinde Bitiyor</CardTitle>
              <AlertOctagon className="h-4 w-4 text-status-warning-7" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-status-warning-7">{data.expiring7Days}</div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/products?status=expired">
          <Card className="hover:border-status-expired transition-colors cursor-pointer bg-status-expired/10">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-status-expired">Süresi Geçmiş</CardTitle>
              <XCircle className="h-4 w-4 text-status-expired" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-status-expired">{data.expired}</div>
            </CardContent>
          </Card>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-4">
          <h2 className="text-xl font-bold">En Riskli Kategoriler</h2>
          <div className="border rounded-md overflow-hidden bg-card">
            {data.riskCategories.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">Riskli kategori bulunmuyor.</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium">Kategori</th>
                    <th className="px-4 py-3 text-right font-medium">Süresi Geçen</th>
                    <th className="px-4 py-3 text-right font-medium">Yaklaşan</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.riskCategories.map(cat => (
                    <tr key={cat.categoryId || cat.categoryName}>
                      <td className="px-4 py-3 font-medium">{cat.categoryName}</td>
                      <td className="px-4 py-3 text-right text-status-expired font-bold">{cat.expiredCount}</td>
                      <td className="px-4 py-3 text-right text-status-warning-7 font-bold">{cat.expiringSoonCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-bold">Aksiyon Bekleyenler</h2>
          <div className="flex flex-col gap-3">
            <Link href="/alerts" className="flex items-center justify-between p-4 rounded-lg border bg-card hover:border-primary transition-colors">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-destructive/10 rounded-full">
                  <Bell className="w-5 h-5 text-destructive" />
                </div>
                <div className="font-medium">Onaylanmamış Uyarılar</div>
              </div>
              <div className="text-xl font-bold">{data.unacknowledgedAlerts}</div>
            </Link>
            <Link href="/tasks" className="flex items-center justify-between p-4 rounded-lg border bg-card hover:border-primary transition-colors">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary/10 rounded-full">
                  <ListTodo className="w-5 h-5 text-primary" />
                </div>
                <div className="font-medium">Bekleyen Görevler</div>
              </div>
              <div className="text-xl font-bold">{data.pendingTasks}</div>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
