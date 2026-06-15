import { useListAlerts, getListAlertsQueryKey, useAcknowledgeAlert } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bell, Check, Clock } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { getStatusColor, getStatusLabel } from "@/lib/status-colors";
import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { Link } from "wouter";

export default function Alerts() {
  const { data: alerts, isLoading } = useListAlerts({ acknowledged: false }, {
    query: { queryKey: getListAlertsQueryKey({ acknowledged: false }) }
  });
  const queryClient = useQueryClient();
  const acknowledgeAlert = useAcknowledgeAlert();

  const handleAcknowledge = (id: number) => {
    acknowledgeAlert.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListAlertsQueryKey({ acknowledged: false }) });
        queryClient.invalidateQueries({ queryKey: ["/api/dashboard/summary"] });
      }
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Uyarılar</h1>
        <p className="text-muted-foreground">Sistemin oluşturduğu onay bekleyen uyarılar.</p>
      </div>

      <div className="grid gap-4">
        {isLoading ? (
          <div className="text-center py-8 text-muted-foreground">Yükleniyor...</div>
        ) : alerts?.length === 0 ? (
          <Card className="p-12 text-center flex flex-col items-center justify-center border-dashed">
            <Bell className="w-12 h-12 text-muted-foreground/30 mb-4" />
            <h3 className="text-lg font-medium text-foreground">Yeni Uyarı Yok</h3>
            <p className="text-muted-foreground mt-1">Harika! Tüm uyarılarla ilgilenilmiş.</p>
          </Card>
        ) : (
          alerts?.map(alert => {
            const statusColor = alert.alertType === "expired" ? "expired" :
                                alert.alertType === "days_7" ? "warning_7" :
                                alert.alertType === "days_14" ? "warning_14" :
                                "warning_30";
                                
            return (
              <Card key={alert.id} className="p-4 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
                <div className="flex gap-4 items-start">
                  <div className={`mt-1 w-2 h-2 rounded-full mt-2 shrink-0 ${getStatusColor(statusColor as any)}`} />
                  <div>
                    <h3 className="font-semibold text-lg">
                      <Link href={`/products/${alert.productId}`} className="hover:underline">
                        {alert.productName}
                      </Link>
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 mt-1 text-sm text-muted-foreground">
                      <Badge variant="outline" className={getStatusColor(statusColor as any)}>
                        {getStatusLabel(statusColor as any)}
                      </Badge>
                      <span className="flex items-center">
                        <Clock className="w-3 h-3 mr-1" />
                        {format(new Date(alert.expiryDate), "dd MMM yyyy", { locale: tr })}
                      </span>
                    </div>
                  </div>
                </div>
                <Button 
                  onClick={() => handleAcknowledge(alert.id)}
                  disabled={acknowledgeAlert.isPending}
                  className="w-full sm:w-auto"
                >
                  <Check className="w-4 h-4 mr-2" />
                  Onayla
                </Button>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
