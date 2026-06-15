import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { Product } from "@workspace/api-client-react";

// Vite serves these as hashed asset URLs
import fontRegularUrl from "@fontsource/noto-sans/files/noto-sans-latin-ext-400-normal.woff2?url";
import fontBoldUrl from "@fontsource/noto-sans/files/noto-sans-latin-ext-700-normal.woff2?url";

// ─── Helpers ──────────────────────────────────────────────────────────────────

// Convert ArrayBuffer → base64 string (chunked to avoid call-stack overflow)
function bufToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = "";
  const CHUNK = 8192;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(
      ...bytes.subarray(i, Math.min(i + CHUNK, bytes.length))
    );
  }
  return btoa(binary);
}

// Cache so we only fetch once per session
let fontCache: { regular: string; bold: string } | null = null;

async function loadFonts(): Promise<{ regular: string; bold: string } | null> {
  if (fontCache) return fontCache;
  try {
    const [regBuf, boldBuf] = await Promise.all([
      fetch(fontRegularUrl).then((r) => r.arrayBuffer()),
      fetch(fontBoldUrl).then((r) => r.arrayBuffer()),
    ]);
    fontCache = { regular: bufToBase64(regBuf), bold: bufToBase64(boldBuf) };
    return fontCache;
  } catch {
    return null; // Graceful fallback to Helvetica
  }
}

function embedFonts(doc: jsPDF, fonts: { regular: string; bold: string }) {
  doc.addFileToVFS("NotoSans-Regular.woff2", fonts.regular);
  doc.addFont("NotoSans-Regular.woff2", "NotoSans", "normal");
  doc.addFileToVFS("NotoSans-Bold.woff2", fonts.bold);
  doc.addFont("NotoSans-Bold.woff2", "NotoSans", "bold");
}

// ─── Brand / design tokens ────────────────────────────────────────────────────

type RGB = [number, number, number];

const C = {
  navy:      [15,  23,  42] as RGB,
  navyMid:   [30,  41,  59] as RGB,
  slate:     [71,  85, 105] as RGB,
  muted:     [148,163,184] as RGB,
  border:    [226,232,240] as RGB,
  rowAlt:    [248,250,252] as RGB,
  white:     [255,255,255] as RGB,
  accent:    [99, 102,241] as RGB,   // indigo-500
};

const STATUS: Record<string, { label: string; text: RGB; bg: RGB }> = {
  expired:    { label: "Süresi Geçmiş",  text: [17, 24, 39],   bg: [243,244,246] },
  warning_7:  { label: "Kritik (≤7g)",   text: [185, 28, 28],  bg: [254,226,226] },
  warning_14: { label: "14 Gün Kaldı",   text: [154, 52, 18],  bg: [255,237,213] },
  warning_30: { label: "30 Gün Kaldı",   text: [133, 77, 14],  bg: [254,249,195] },
  safe:       { label: "Güvenli",         text: [20,  83, 45],  bg: [220,252,231] },
};

const STATUS_ORDER = ["expired","warning_7","warning_14","warning_30","safe"];

// ─── Formatting helpers ───────────────────────────────────────────────────────

function fmtDate(s: string) {
  try { return new Date(s).toLocaleDateString("tr-TR", { day:"2-digit", month:"2-digit", year:"numeric" }); }
  catch { return s; }
}

function fmtDays(p: Product) {
  const d = p.daysUntilExpiry;
  if (d < 0)   return `−${Math.abs(d)} gün`;
  if (d === 0) return "Bugün";
  return `${d} gün`;
}

// ─── Main export function ─────────────────────────────────────────────────────

export async function exportProductsPDF(
  products: Product[],
  filterLabel = "Tüm Ürünler"
) {
  // Load Turkish-capable fonts
  const fonts = await loadFonts();

  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const PW = doc.internal.pageSize.getWidth();   // 297
  const PH = doc.internal.pageSize.getHeight();  // 210
  const MH = 10; // horizontal margin
  const FONT = fonts ? "NotoSans" : "helvetica";

  if (fonts) embedFonts(doc, fonts);

  const now = new Date();
  const nowFull = now.toLocaleDateString("tr-TR", {
    day:"2-digit", month:"long", year:"numeric",
  }) + "  " + now.toLocaleTimeString("tr-TR", { hour:"2-digit", minute:"2-digit" });

  // Count by status
  const counts: Record<string,number> = {};
  for (const p of products) counts[p.status] = (counts[p.status] ?? 0) + 1;

  // ══════════════════════════════════════════════════════════════════
  // HEADER BAND
  // ══════════════════════════════════════════════════════════════════
  const HDR_H = 26;
  doc.setFillColor(...C.navy); doc.rect(0, 0, PW, HDR_H, "F");

  // Left: brand
  doc.setFont(FONT, "bold");
  doc.setFontSize(13); doc.setTextColor(...C.white);
  doc.text("Son Kullanma Tarihi Takip", MH, 11);

  doc.setFont(FONT, "normal");
  doc.setFontSize(8); doc.setTextColor(...C.muted);
  doc.text("Urun Envanter Raporu", MH, 19);

  // Right: meta
  doc.setFont(FONT, "bold");
  doc.setFontSize(11); doc.setTextColor(...C.white);
  doc.text(`${products.length} Urun`, PW - MH, 11, { align: "right" });

  doc.setFont(FONT, "normal");
  doc.setFontSize(8); doc.setTextColor(...C.muted);
  doc.text(nowFull, PW - MH, 19, { align: "right" });

  // Accent stripe
  doc.setFillColor(...C.accent);
  doc.rect(0, HDR_H, PW, 1.5, "F");

  // ══════════════════════════════════════════════════════════════════
  // SUMMARY STRIP
  // ══════════════════════════════════════════════════════════════════
  const SUM_Y = HDR_H + 1.5;
  const SUM_H = 19;
  doc.setFillColor(...C.rowAlt); doc.rect(0, SUM_Y, PW, SUM_H, "F");

  // Filter label
  doc.setFont(FONT, "italic"); doc.setFontSize(7.5); doc.setTextColor(...C.slate);
  doc.text(`Filtre: ${filterLabel}`, MH, SUM_Y + 7.5);

  // Status pills
  let px = MH + doc.getTextWidth(`Filtre: ${filterLabel}`) + 7;
  doc.setFont(FONT, "normal"); doc.setFontSize(7.5);
  for (const key of STATUS_ORDER) {
    const cnt = counts[key] ?? 0;
    if (!cnt) continue;
    const st = STATUS[key];
    const label = `${st.label}: ${cnt}`;
    const tw = doc.getTextWidth(label);
    const pw = tw + 6, ph = 6;
    doc.setFillColor(...st.bg);
    doc.roundedRect(px, SUM_Y + 4.5, pw, ph, 1.2, 1.2, "F");
    doc.setTextColor(...st.text); doc.setFont(FONT, "bold");
    doc.text(label, px + 3, SUM_Y + 9);
    doc.setFont(FONT, "normal");
    px += pw + 4;
  }

  // Border under summary
  doc.setDrawColor(...C.border); doc.setLineWidth(0.3);
  doc.line(0, SUM_Y + SUM_H, PW, SUM_Y + SUM_H);

  // ══════════════════════════════════════════════════════════════════
  // TABLE
  // Landscape A4 = 297mm wide | margins 10+10 = content 277mm
  // Column widths must sum ≤ 277mm
  //  42+26+23+23+20+17+26+15+22+12 = 226mm (comfortable fit)
  // ══════════════════════════════════════════════════════════════════
  const startY = SUM_Y + SUM_H + 2;

  const rows = products.map((p) => [
    p.name + (p.brand ? `\n${p.brand}` : ""),
    p.barcode ?? "—",
    p.categoryName ?? "—",
    p.supplierName ?? "—",
    fmtDate(p.expiryDate),
    fmtDays(p),
    STATUS[p.status]?.label ?? p.status,
    p.shelfLocation ?? "—",
    p.storeOrWarehouse ?? "—",
    p.boxQuantity != null ? String(p.boxQuantity) : "—",
  ]);

  autoTable(doc, {
    startY,
    margin: { left: MH, right: MH },
    head: [[
      "Urun Adi / Marka", "Barkod",
      "Kategori", "Tedarikci",
      "Son Kullanma", "Kalan",
      "Durum", "Raf",
      "Magaza/Depo", "Koli",
    ]],
    body: rows,
    theme: "plain",
    styles: {
      font: FONT,
      fontSize: 8,
      cellPadding: { top: 3.5, bottom: 3.5, left: 3, right: 3 },
      overflow: "linebreak",
      lineColor: C.border,
      lineWidth: 0.25,
      textColor: C.navyMid,
      minCellHeight: 10,
    },
    headStyles: {
      font: FONT,
      fontStyle: "bold",
      fontSize: 7.5,
      fillColor: C.navyMid,
      textColor: C.white,
      cellPadding: { top: 4, bottom: 4, left: 3, right: 3 },
      halign: "left",
      lineColor: C.navyMid,
      lineWidth: 0,
    },
    alternateRowStyles: { fillColor: C.rowAlt },
    columnStyles: {
      0: { cellWidth: 42, fontStyle: "bold" },         // Ürün / Marka
      1: { cellWidth: 26, fontSize: 7.2, textColor: C.slate }, // Barkod
      2: { cellWidth: 23 },                             // Kategori
      3: { cellWidth: 23 },                             // Tedarikçi
      4: { cellWidth: 20 },                             // SKT
      5: { cellWidth: 17, halign: "center" },           // Kalan
      6: { cellWidth: 26 },                             // Durum
      7: { cellWidth: 15, halign: "center", fontSize: 7.2 }, // Raf
      8: { cellWidth: 22 },                             // Mağaza/Depo
      9: { cellWidth: 12, halign: "center" },           // Koli
    },
    willDrawCell(data) {
      if (data.section !== "body") return;
      const p = products[data.row.index];
      if (!p) return;
      const st = STATUS[p.status];
      if (!st) return;
      // Durum sütunu — renkli arka plan
      if (data.column.index === 6) {
        doc.setFillColor(...st.bg);
        doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, "F");
      }
    },
    didParseCell(data) {
      if (data.section !== "body") return;
      const p = products[data.row.index];
      if (!p) return;
      const st = STATUS[p.status];
      if (!st) return;
      if (data.column.index === 6) {
        data.cell.styles.textColor = st.text;
        data.cell.styles.fontStyle = "bold";
      }
      if (data.column.index === 5 && p.status !== "safe") {
        data.cell.styles.textColor = st.text;
        data.cell.styles.fontStyle = "bold";
      }
    },
    didDrawCell(data) {
      if (data.section !== "body") return;
      doc.setDrawColor(...C.border);
      doc.setLineWidth(0.2);
      doc.line(
        data.cell.x,
        data.cell.y + data.cell.height,
        data.cell.x + data.cell.width,
        data.cell.y + data.cell.height,
      );
    },
  });

  // ══════════════════════════════════════════════════════════════════
  // FOOTER — every page
  // ══════════════════════════════════════════════════════════════════
  const totalPages: number = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFillColor(...C.navy); doc.rect(0, PH - 9, PW, 9, "F");
    doc.setFont(FONT, "normal"); doc.setFontSize(7); doc.setTextColor(...C.muted);
    doc.text("Son Kullanma Tarihi Takip Sistemi", MH, PH - 3);
    doc.text(`Sayfa ${i} / ${totalPages}`, PW / 2, PH - 3, { align: "center" });
    doc.text(nowFull, PW - MH, PH - 3, { align: "right" });
  }

  doc.save(`urunler_${now.toISOString().slice(0,10)}.pdf`);
}
