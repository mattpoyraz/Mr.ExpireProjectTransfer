import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { Product } from "@workspace/api-client-react";

const STATUS_LABELS: Record<string, string> = {
  expired: "Süresi Geçmiş",
  warning_7: "Kritik (≤7 gün)",
  warning_14: "14 Gün Kaldı",
  warning_30: "30 Gün Kaldı",
  safe: "Güvenli",
};

const STATUS_COLORS: Record<string, [number, number, number]> = {
  expired: [30, 30, 30],
  warning_7: [220, 38, 38],
  warning_14: [234, 88, 12],
  warning_30: [161, 98, 7],
  safe: [22, 101, 52],
};

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });
  } catch {
    return dateStr;
  }
}

export function exportProductsPDF(
  products: Product[],
  filterLabel: string = "Tüm Ürünler"
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const now = new Date().toLocaleDateString("tr-TR", {
    day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit",
  });

  // ── Header ──────────────────────────────────────────────────────
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 22, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont("helvetica", "bold");
  doc.text("Son Kullanma Tarihi Takip", 12, 10);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(`Filtre: ${filterLabel}`, 12, 16);
  doc.text(`Oluşturma: ${now}`, pageWidth - 12, 16, { align: "right" });
  doc.text(`Toplam: ${products.length} ürün`, pageWidth - 12, 10, { align: "right" });

  // ── Summary pills ───────────────────────────────────────────────
  const counts = {
    expired: products.filter((p) => p.status === "expired").length,
    warning_7: products.filter((p) => p.status === "warning_7").length,
    warning_14: products.filter((p) => p.status === "warning_14").length,
    warning_30: products.filter((p) => p.status === "warning_30").length,
    safe: products.filter((p) => p.status === "safe").length,
  };

  const pills = [
    { label: `Süresi Geçmiş: ${counts.expired}`, color: STATUS_COLORS.expired },
    { label: `Kritik: ${counts.warning_7}`, color: STATUS_COLORS.warning_7 },
    { label: `Uyarı: ${counts.warning_14}`, color: STATUS_COLORS.warning_14 },
    { label: `Dikkat: ${counts.warning_30}`, color: STATUS_COLORS.warning_30 },
    { label: `Güvenli: ${counts.safe}`, color: STATUS_COLORS.safe },
  ];

  let pillX = 12;
  doc.setFontSize(8);
  for (const pill of pills) {
    const [r, g, b] = pill.color;
    doc.setFillColor(r, g, b);
    doc.setTextColor(255, 255, 255);
    const tw = doc.getTextWidth(pill.label);
    doc.roundedRect(pillX, 25, tw + 6, 7, 1.5, 1.5, "F");
    doc.text(pill.label, pillX + 3, 30);
    pillX += tw + 10;
  }

  // ── Table ────────────────────────────────────────────────────────
  const rows = products.map((p) => [
    p.name,
    p.brand ?? "—",
    p.barcode ?? "—",
    p.categoryName ?? "—",
    p.supplierName ?? "—",
    formatDate(p.expiryDate),
    p.daysUntilExpiry < 0
      ? `${Math.abs(p.daysUntilExpiry)} gün önce`
      : p.daysUntilExpiry === 0
      ? "Bugün"
      : `${p.daysUntilExpiry} gün`,
    STATUS_LABELS[p.status] ?? p.status,
    p.shelfLocation ?? "—",
    p.storeOrWarehouse ?? "—",
    p.boxQuantity != null ? String(p.boxQuantity) : "—",
  ]);

  autoTable(doc, {
    startY: 35,
    head: [[
      "Ürün Adı", "Marka", "Barkod", "Kategori", "Tedarikçi",
      "SKT", "Kalan", "Durum", "Raf", "Mağaza/Depo", "Koli",
    ]],
    body: rows,
    styles: {
      fontSize: 8,
      cellPadding: 2.5,
      overflow: "linebreak",
      font: "helvetica",
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: 255,
      fontStyle: "bold",
      halign: "left",
    },
    columnStyles: {
      0: { cellWidth: 38 },  // Ürün Adı
      1: { cellWidth: 24 },  // Marka
      2: { cellWidth: 28, font: "courier" }, // Barkod
      3: { cellWidth: 22 },  // Kategori
      4: { cellWidth: 24 },  // Tedarikçi
      5: { cellWidth: 20 },  // SKT
      6: { cellWidth: 16, halign: "center" }, // Kalan
      7: { cellWidth: 26 },  // Durum
      8: { cellWidth: 16, halign: "center" }, // Raf
      9: { cellWidth: 22 },  // Mağaza
      10: { cellWidth: 12, halign: "center" }, // Koli
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    didParseCell(data) {
      // Color the "Durum" column (index 7)
      if (data.column.index === 7 && data.section === "body") {
        const status = products[data.row.index]?.status;
        if (status) {
          const [r, g, b] = STATUS_COLORS[status] ?? [60, 60, 60];
          data.cell.styles.textColor = [r, g, b];
          data.cell.styles.fontStyle = "bold";
        }
      }
      // Color the "Kalan" column (index 6)
      if (data.column.index === 6 && data.section === "body") {
        const status = products[data.row.index]?.status;
        if (status && status !== "safe") {
          const [r, g, b] = STATUS_COLORS[status] ?? [60, 60, 60];
          data.cell.styles.textColor = [r, g, b];
          data.cell.styles.fontStyle = "bold";
        }
      }
    },
  });

  // ── Footer on every page ─────────────────────────────────────────
  const totalPages = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(150);
    doc.text(
      `Sayfa ${i} / ${totalPages}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 5,
      { align: "center" }
    );
  }

  // ── Save ─────────────────────────────────────────────────────────
  const fileName = `urunler_${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(fileName);
}
