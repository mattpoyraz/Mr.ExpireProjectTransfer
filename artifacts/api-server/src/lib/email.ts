import nodemailer from "nodemailer";
import { logger } from "./logger";

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
}

function createTransport() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || "587");
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || user;

  if (!host || !user || !pass) {
    return null;
  }

  return {
    transporter: nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    }),
    from: from || user,
  };
}

export async function sendEmail(payload: EmailPayload): Promise<boolean> {
  const config = createTransport();
  if (!config) {
    logger.warn("SMTP not configured — email not sent to " + payload.to);
    return false;
  }

  try {
    await config.transporter.sendMail({
      from: `"Son Kullanma Takip" <${config.from}>`,
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
    });
    logger.info("Email sent to " + payload.to);
    return true;
  } catch (err) {
    logger.error({ err }, "Failed to send email to " + payload.to);
    return false;
  }
}

export function buildExpiryEmailHtml(products: Array<{
  name: string;
  barcode: string | null;
  expiryDate: string;
  daysUntilExpiry: number;
  shelfLocation: string | null;
  storeOrWarehouse: string | null;
  status: string;
}>): string {
  const statusLabel: Record<string, { label: string; color: string }> = {
    expired: { label: "SÜRESİ GEÇMİŞ", color: "#1a1a1a" },
    warning_7: { label: "7 GÜN KALDI", color: "#ef4444" },
    warning_14: { label: "14 GÜN KALDI", color: "#f97316" },
    warning_30: { label: "30 GÜN KALDI", color: "#eab308" },
    safe: { label: "GÜVENLİ", color: "#22c55e" },
  };

  const rows = products.map((p) => {
    const s = statusLabel[p.status] || { label: p.status, color: "#666" };
    const daysText = p.daysUntilExpiry < 0
      ? `${Math.abs(p.daysUntilExpiry)} gün önce geçti`
      : p.daysUntilExpiry === 0
      ? "Bugün sona eriyor"
      : `${p.daysUntilExpiry} gün kaldı`;

    return `
      <tr style="border-bottom:1px solid #e5e7eb">
        <td style="padding:12px 16px;font-weight:600">${p.name}</td>
        <td style="padding:12px 16px;color:#6b7280">${p.barcode || "—"}</td>
        <td style="padding:12px 16px">${p.expiryDate}</td>
        <td style="padding:12px 16px">${daysText}</td>
        <td style="padding:12px 16px">
          <span style="background:${s.color};color:${p.status === "warning_30" ? "#1a1a1a" : "#fff"};padding:2px 8px;border-radius:4px;font-size:12px;font-weight:700">${s.label}</span>
        </td>
        <td style="padding:12px 16px;color:#6b7280">${p.shelfLocation || "—"}</td>
      </tr>`;
  }).join("");

  return `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="font-family:system-ui,-apple-system,sans-serif;background:#f9fafb;margin:0;padding:24px">
  <div style="max-width:800px;margin:0 auto;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1)">
    <div style="background:#0f172a;padding:24px 32px">
      <h1 style="color:#fff;margin:0;font-size:20px">Son Kullanma Tarihi Uyarisi</h1>
      <p style="color:#94a3b8;margin:4px 0 0">Dikkat gerektiren urunler asagida listelenmistir.</p>
    </div>
    <div style="padding:24px 32px">
      <table style="width:100%;border-collapse:collapse">
        <thead>
          <tr style="background:#f1f5f9">
            <th style="padding:10px 16px;text-align:left;font-size:12px;font-weight:700;color:#374151;text-transform:uppercase">Urun</th>
            <th style="padding:10px 16px;text-align:left;font-size:12px;font-weight:700;color:#374151;text-transform:uppercase">Barkod</th>
            <th style="padding:10px 16px;text-align:left;font-size:12px;font-weight:700;color:#374151;text-transform:uppercase">SKT</th>
            <th style="padding:10px 16px;text-align:left;font-size:12px;font-weight:700;color:#374151;text-transform:uppercase">Sure</th>
            <th style="padding:10px 16px;text-align:left;font-size:12px;font-weight:700;color:#374151;text-transform:uppercase">Durum</th>
            <th style="padding:10px 16px;text-align:left;font-size:12px;font-weight:700;color:#374151;text-transform:uppercase">Raf</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <div style="padding:16px 32px;background:#f8fafc;border-top:1px solid #e2e8f0">
      <p style="margin:0;font-size:12px;color:#94a3b8">Bu e-posta Son Kullanma Takip sistemi tarafindan otomatik gonderilmistir.</p>
    </div>
  </div>
</body>
</html>`;
}
