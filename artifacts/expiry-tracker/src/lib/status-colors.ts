import { ProductStatus } from "@workspace/api-client-react";

export function getStatusColor(status: ProductStatus): string {
  switch (status) {
    case "safe":
      return "bg-status-safe text-white border-status-safe";
    case "warning_30":
      return "bg-status-warning-30 text-white border-status-warning-30";
    case "warning_14":
      return "bg-status-warning-14 text-white border-status-warning-14";
    case "warning_7":
      return "bg-status-warning-7 text-white border-status-warning-7";
    case "expired":
      return "bg-status-expired text-white border-status-expired";
    default:
      return "bg-gray-200 text-gray-800 border-gray-200";
  }
}

export function getStatusLabel(status: ProductStatus): string {
  switch (status) {
    case "safe":
      return "Güvenli (>30 gün)";
    case "warning_30":
      return "30 Gün Kaldı";
    case "warning_14":
      return "14 Gün Kaldı";
    case "warning_7":
      return "Kritik (≤7 gün)";
    case "expired":
      return "Süresi Geçmiş";
    default:
      return "Bilinmiyor";
  }
}
