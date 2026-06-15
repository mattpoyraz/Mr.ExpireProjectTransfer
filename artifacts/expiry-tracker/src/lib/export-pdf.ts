import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { Product } from "@workspace/api-client-react";

// ── Brand colors ─────────────────────────────────────────────────────
const C = {
  navy:       [15,  23,  42]  as [number,number,number],
  navyLight:  [30,  41,  59]  as [number,number,number],
  slate:      [71,  85, 105]  as [number,number,number],
  slateLight: [148,163,184]  as [number,number,number],
  border:     [226,232,240]  as [number,number,number],
  rowAlt:     [248,250,252]  as [number,number,number],
  white:      [255,255,255]  as [number,number,number],

  expired:    [17,  24,  39]  as [number,number,number],
  expiredBg:  [243,244,246]  as [number,number,number],
  red:        [185,  28,  28] as [number,number,number],
  redBg:      [254,226,226]  as [number,number,number],
  orange:     [154,  52,  18] as [number,number,number],
  orangeBg:   [255,237,213]  as [number,number,number],
  yellow:     [133,  77,  14] as [number,number,number],
  yellowBg:   [254,249,195]  as [number,number,number],
  green:      [20,  83,  45]  as [number,number,number],
  greenBg:    [220,252,231]  as [number,number,number],
};

const STATUS_MAP: Record<string, {
  label: string;
  text: [number,number,number];
  bg:   [number,number,number];
}> = {
  expired:    { label: "Süresi Geçmiş",  text: C.expired, bg: C.expiredBg },
  warning_7:  { label: "Kritik (≤7g)",   text: C.red,     bg: C.redBg    },
  warning_14: { label: "14 Gün Kaldı",   text: C.orange,  bg: C.orangeBg },
  warning_30: { label: "30 Gün Kaldı",   text: C.yellow,  bg: C.yellowBg },
  safe:       { label: "Güvenli",         text: C.green,   bg: C.greenBg  },
};

const PRIORITY = ["expired","warning_7","warning_14","warning_30","safe"];

function fmtDate(s: string): string {
  try { return new Date(s).toLocaleDateString("tr-TR",{day:"2-digit",month:"2-digit",year:"numeric"}); }
  catch { return s; }
}

function fmtDays(p: Product): string {
  const d = p.daysUntilExpiry;
  if (d < 0)  return `−${Math.abs(d)} gün`;
  if (d === 0) return "Bugün";
  return `${d} gün`;
}

// Draw a rounded pill (filled rectangle with text) — simulated with rect
function pill(
  doc: jsPDF,
  text: string,
  x: number, y: number,
  textColor: [number,number,number],
  bgColor: [number,number,number],
) {
  doc.setFontSize(7.5);
  const tw = doc.getTextWidth(text);
  const pw = tw + 7, ph = 6.5;
  doc.setFillColor(...bgColor);
  doc.roundedRect(x, y - 4.5, pw, ph, 1.5, 1.5, "F");
  doc.setTextColor(...textColor);
  doc.text(text, x + 3.5, y);
  return pw + 3;
}

// Horizontal rule
function hRule(doc: jsPDF, y: number, pageWidth: number, margin = 12) {
  doc.setDrawColor(...C.border);
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageWidth - margin, y);
}

export function exportProductsPDF(
  products: Product[],
  filterLabel = "Tüm Ürünler",
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const PW = doc.internal.pageSize.getWidth();   // 297
  const PH = doc.internal.pageSize.getHeight();  // 210
  const M  = 12; // margin

  const now = new Date();
  const nowStr = now.toLocaleDateString("tr-TR",{
    day:"2-digit", month:"long", year:"numeric",
  }) + " " + now.toLocaleTimeString("tr-TR",{hour:"2-digit",minute:"2-digit"});

  // ── Count by status ──────────────────────────────────────────────
  const counts: Record<string,number> = {};
  for (const p of products) counts[p.status] = (counts[p.status]??0)+1;

  // ╔══════════════════════════════════════════════════════════╗
  // ║  HEADER BAND                                             ║
  // ╚══════════════════════════════════════════════════════════╝
  const HEADER_H = 28;
  doc.setFillColor(...C.navy);
  doc.rect(0, 0, PW, HEADER_H, "F");

  // Left: app name + subtitle
  doc.setTextColor(...C.white);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text("Son Kullanma Tarihi Takip", M, 11);

  doc.setFontSize(8.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...C.slateLight);
  doc.text("Ürün Envanter Raporu", M, 18);

  // Right: date + total
  doc.setTextColor(...C.white);
  doc.setFontSize(8.5);
  doc.setFont("helvetica", "bold");
  doc.text(`${products.length} Ürün`, PW - M, 11, { align: "right" });

  doc.setFont("helvetica","normal");
  doc.setTextColor(...C.slateLight);
  doc.text(nowStr, PW - M, 18, { align: "right" });

  // ── Accent line under header ──────────────────────────────────
  doc.setFillColor(99, 102, 241); // indigo-500
  doc.rect(0, HEADER_H, PW, 1.5, "F");

  // ╔══════════════════════════════════════════════════════════╗
  // ║  SUMMARY BAR                                             ║
  // ╚══════════════════════════════════════════════════════════╝
  const SUM_Y  = HEADER_H + 1.5;
  const SUM_H  = 20;
  doc.setFillColor(...C.rowAlt);
  doc.rect(0, SUM_Y, PW, SUM_H, "F");

  // Filter label
  doc.setTextColor(...C.slate);
  doc.setFontSize(7.5);
  doc.setFont("helvetica","italic");
  doc.text(`Filtre: ${filterLabel}`, M, SUM_Y + 7.5);

  // Status pills
  let pillX = M + doc.getTextWidth(`Filtre: ${filterLabel}`) + 8;
  doc.setFont("helvetica","normal");
  for (const key of PRIORITY) {
    const cnt = counts[key] ?? 0;
    if (cnt === 0) continue;
    const info = STATUS_MAP[key];
    const label = `${info.label}: ${cnt}`;
    pillX += pill(doc, label, pillX, SUM_Y + 8, info.text, info.bg);
  }

  hRule(doc, SUM_Y + SUM_H, PW, 0);

  // ╔══════════════════════════════════════════════════════════╗
  // ║  TABLE                                                    ║
  // ╚══════════════════════════════════════════════════════════╝
  const tableStartY = SUM_Y + SUM_H + 2;

  const rows = products.map((p) => [
    p.name + (p.brand ? `\n${p.brand}` : ""),
    p.barcode ?? "—",
    p.categoryName ?? "—",
    p.supplierName ?? "—",
    fmtDate(p.expiryDate),
    fmtDays(p),
    STATUS_MAP[p.status]?.label ?? p.status,
    p.shelfLocation ?? "—",
    p.storeOrWarehouse ?? "—",
    p.boxQuantity != null ? String(p.boxQuantity) : "—",
  ]);

  autoTable(doc, {
    startY: tableStartY,
    margin: { left: M, right: M },
    head: [[
      "Ürün Adı / Marka", "Barkod", "Kategori", "Tedarikçi",
      "Son Kullanma", "Kalan", "Durum",
      "Raf", "Mağaza/Depo", "Koli",
    ]],
    body: rows,
    theme: "plain",
    styles: {
      fontSize: 7.8,
      cellPadding: { top: 3, bottom: 3, left: 3, right: 3 },
      overflow: "linebreak",
      lineColor: C.border,
      lineWidth: 0.25,
      textColor: C.navyLight,
      font: "helvetica",
    },
    headStyles: {
      fillColor: C.navyLight,
      textColor: C.white,
      fontStyle: "bold",
      fontSize: 7.5,
      halign: "left",
      cellPadding: { top: 4, bottom: 4, left: 3, right: 3 },
    },
    alternateRowStyles: {
      fillColor: C.rowAlt,
    },
    columnStyles: {
      0: { cellWidth: 44, fontStyle: "bold" },
      1: { cellWidth: 28, font: "courier", fontSize: 7, textColor: C.slate },
      2: { cellWidth: 24 },
      3: { cellWidth: 26 },
      4: { cellWidth: 22 },
      5: { cellWidth: 16, halign: "center" },
      6: { cellWidth: 26 },
      7: { cellWidth: 16, halign: "center", font: "courier" },
      8: { cellWidth: 24 },
      9: { cellWidth: 12, halign: "center" },
    },
    didParseCell(data) {
      if (data.section !== "body") return;
      const p = products[data.row.index];
      if (!p) return;
      const info = STATUS_MAP[p.status];
      if (!info) return;

      // Durum column — colored pill-like cell
      if (data.column.index === 6) {
        data.cell.styles.textColor = info.text;
        data.cell.styles.fontStyle = "bold";
      }
      // Kalan column — color by severity
      if (data.column.index === 5 && p.status !== "safe") {
        data.cell.styles.textColor = info.text;
        data.cell.styles.fontStyle = "bold";
      }
    },
    willDrawCell(data) {
      if (data.section !== "body") return;
      const p = products[data.row.index];
      if (!p || data.column.index !== 6) return;
      const info = STATUS_MAP[p.status];
      if (!info) return;

      // Draw colored left border accent on status column
      doc.setFillColor(...info.bg);
      doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, "F");
      doc.setTextColor(...info.text);
    },
    didDrawCell(data) {
      // Draw bottom border for every cell (theme: plain removes them)
      if (data.section === "body") {
        doc.setDrawColor(...C.border);
        doc.setLineWidth(0.2);
        doc.line(
          data.cell.x, data.cell.y + data.cell.height,
          data.cell.x + data.cell.width, data.cell.y + data.cell.height,
        );
      }
    },
  });

  // ╔══════════════════════════════════════════════════════════╗
  // ║  FOOTER on every page                                     ║
  // ╚══════════════════════════════════════════════════════════╝
  const totalPages: number = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);

    // Footer band
    doc.setFillColor(...C.navy);
    doc.rect(0, PH - 10, PW, 10, "F");

    doc.setFontSize(7);
    doc.setFont("helvetica","normal");
    doc.setTextColor(...C.slateLight);
    doc.text("Son Kullanma Tarihi Takip Sistemi", M, PH - 3.5);
    doc.text(`Sayfa ${i} / ${totalPages}`, PW / 2, PH - 3.5, { align: "center" });
    doc.text(nowStr, PW - M, PH - 3.5, { align: "right" });
  }

  const fileName = `urunler_${now.toISOString().slice(0,10)}.pdf`;
  doc.save(fileName);
}
