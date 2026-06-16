import React, { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Tag, Plus, Trash2, Printer, SendHorizonal, ChevronDown, ChevronUp,
  PackageSearch, Pencil, Check, X, Percent, ShoppingCart
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

// ─── API helpers ──────────────────────────────────────────────────────────────

const API = "/api";

async function apiFetch(path: string, opts?: RequestInit) {
  const res = await fetch(`${API}${path}`, {
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    ...opts,
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Hata");
  if (res.status === 204) return null;
  return res.json();
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface Campaign {
  id: number;
  name: string;
  discountPercent: number;
  status: "draft" | "active" | "ended";
  notes: string | null;
  startDate: string | null;
  endDate: string | null;
  productCount: number;
  createdAt: string;
}

interface CampaignProduct {
  id: number;
  name: string;
  brand: string | null;
  barcode: string | null;
  expiryDate: string;
  daysUntilExpiry: number;
  status: string;
  shelfLocation: string | null;
  storeOrWarehouse: string | null;
  boxQuantity: number | null;
  discountPercent: number;
}

interface Suggestion {
  id: number;
  name: string;
  brand: string | null;
  barcode: string | null;
  expiryDate: string;
  daysUntilExpiry: number;
  status: string;
  shelfLocation: string | null;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  expired:    { label: "Süresi Geçmiş", cls: "bg-gray-100 text-gray-800" },
  warning_7:  { label: "Kritik ≤7g",   cls: "bg-red-100 text-red-700" },
  warning_14: { label: "14 Gün Kaldı", cls: "bg-orange-100 text-orange-700" },
  warning_30: { label: "30 Gün Kaldı", cls: "bg-yellow-100 text-yellow-700" },
  safe:       { label: "Güvenli",       cls: "bg-green-100 text-green-700" },
};

const STATUS_OPT = { "draft": "Taslak", "active": "Aktif", "ended": "Sona Erdi" };
const STATUS_CLS: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700",
  active: "bg-green-100 text-green-700",
  ended: "bg-gray-100 text-gray-500",
};

function fmtDate(s: string) {
  try { return new Date(s).toLocaleDateString("tr-TR"); } catch { return s; }
}

// ─── Label Print Component ────────────────────────────────────────────────────

function printLabels(products: CampaignProduct[], campaignName: string) {
  const html = `<!DOCTYPE html><html><head>
<meta charset="utf-8"/>
<title>İndirim Etiketleri — ${campaignName}</title>
<style>
  @page { size: 80mm 50mm; margin: 0; }
  body { margin: 0; font-family: Arial, sans-serif; background: #fff; }
  .label {
    width: 76mm; height: 46mm;
    border: 2px solid #0f172a; border-radius: 6px;
    margin: 2mm; padding: 4mm 5mm;
    display: inline-flex; flex-direction: column; justify-content: space-between;
    page-break-after: always; box-sizing: border-box;
  }
  .badge { background: #0f172a; color: #fff; border-radius: 4px; padding: 2px 7px; font-size: 11px; font-weight: bold; display: inline-block; }
  .discount { font-size: 28px; font-weight: 900; color: #dc2626; line-height: 1; }
  .product-name { font-size: 13px; font-weight: bold; color: #0f172a; margin: 4px 0 2px; }
  .brand { font-size: 11px; color: #64748b; }
  .expiry { font-size: 10px; color: #64748b; }
  .shelf { font-size: 10px; color: #64748b; font-style: italic; }
</style>
</head><body>
${products.map(p => `
<div class="label">
  <div>
    <span class="badge">İNDİRİM</span>
    <div class="product-name">${p.name}</div>
    ${p.brand ? `<div class="brand">${p.brand}</div>` : ""}
  </div>
  <div>
    <div class="discount">%${p.discountPercent} İNDİRİM</div>
    <div class="expiry">SKT: ${fmtDate(p.expiryDate)}</div>
    ${p.shelfLocation ? `<div class="shelf">Raf: ${p.shelfLocation}</div>` : ""}
  </div>
</div>`).join("")}
</body></html>`;

  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.onload = () => win.print();
}

// ─── Cashier Sheet Print ──────────────────────────────────────────────────────

function printCashierSheet(campaign: Campaign & { products: CampaignProduct[] }) {
  const html = `<!DOCTYPE html><html><head>
<meta charset="utf-8"/>
<title>Kasa İndirim Listesi — ${campaign.name}</title>
<style>
  body { font-family: Arial, sans-serif; padding: 20px; color: #0f172a; font-size: 13px; }
  h1 { font-size: 20px; margin-bottom: 4px; }
  .sub { color: #64748b; margin-bottom: 16px; font-size: 12px; }
  table { width: 100%; border-collapse: collapse; }
  th { background: #0f172a; color: #fff; padding: 8px 10px; text-align: left; font-size: 12px; }
  td { padding: 7px 10px; border-bottom: 1px solid #e2e8f0; font-size: 12px; }
  tr:nth-child(even) td { background: #f8fafc; }
  .discount { color: #dc2626; font-weight: bold; font-size: 15px; }
  .footer { margin-top: 20px; font-size: 11px; color: #94a3b8; }
  @media print { body { padding: 10px; } }
</style>
</head><body>
<h1>🏷 Kasa İndirim Listesi</h1>
<div class="sub">Kampanya: <b>${campaign.name}</b> &nbsp;|&nbsp; ${new Date().toLocaleDateString("tr-TR")} tarihinde oluşturuldu</div>
<table>
  <thead><tr>
    <th>#</th><th>Ürün Adı</th><th>Barkod</th><th>Raf</th><th>SKT</th><th>İndirim</th>
  </tr></thead>
  <tbody>
    ${campaign.products.map((p, i) => `
    <tr>
      <td>${i + 1}</td>
      <td><b>${p.name}</b>${p.brand ? `<br/><small style="color:#64748b">${p.brand}</small>` : ""}</td>
      <td style="font-family:monospace">${p.barcode ?? "—"}</td>
      <td>${p.shelfLocation ?? "—"}</td>
      <td>${fmtDate(p.expiryDate)}<br/><small style="color:#ef4444">${p.daysUntilExpiry < 0 ? "Geçmiş" : p.daysUntilExpiry + " gün kaldı"}</small></td>
      <td class="discount">%${p.discountPercent}</td>
    </tr>`).join("")}
  </tbody>
</table>
<div class="footer">Toplam ${campaign.products.length} ürün &nbsp;|&nbsp; Son Kullanma Tarihi Takip Sistemi</div>
</body></html>`;

  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.onload = () => win.print();
}

// ─── Campaign Detail Panel ────────────────────────────────────────────────────

function CampaignDetail({ campaign, onClose }: { campaign: Campaign; onClose: () => void }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const { data: detail } = useQuery<Campaign & { products: CampaignProduct[] }>({
    queryKey: ["/api/campaigns", campaign.id],
    queryFn: () => apiFetch(`/campaigns/${campaign.id}`),
  });

  const { data: suggestions = [] } = useQuery<Suggestion[]>({
    queryKey: ["/api/campaigns/suggestions"],
    queryFn: () => apiFetch("/campaigns/suggestions"),
  });

  const addProducts = useMutation({
    mutationFn: (ids: number[]) =>
      apiFetch(`/campaigns/${campaign.id}/products`, {
        method: "POST",
        body: JSON.stringify({ productIds: ids }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/campaigns", campaign.id] });
      qc.invalidateQueries({ queryKey: ["/api/campaigns"] });
      setSelected(new Set());
      toast({ title: "Ürünler kampanyaya eklendi" });
    },
  });

  const removeProduct = useMutation({
    mutationFn: (productId: number) =>
      apiFetch(`/campaigns/${campaign.id}/products/${productId}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/campaigns", campaign.id] });
      qc.invalidateQueries({ queryKey: ["/api/campaigns"] });
    },
  });

  const updateStatus = useMutation({
    mutationFn: (status: string) =>
      apiFetch(`/campaigns/${campaign.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/campaigns"] });
      qc.invalidateQueries({ queryKey: ["/api/campaigns", campaign.id] });
      toast({ title: "Kampanya durumu güncellendi" });
    },
  });

  // Suggestions not already in this campaign
  const inCampaign = new Set(detail?.products.map((p) => p.id) ?? []);
  const available = suggestions.filter((s) => !inCampaign.has(s.id));

  const toggleSelect = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b">
          <div>
            <h2 className="font-bold text-lg text-slate-900">{campaign.name}</h2>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className="text-2xl font-black text-red-500">%{campaign.discountPercent}</span>
              <span className="text-slate-400 text-sm">indirim</span>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_CLS[campaign.status]}`}>
                {STATUS_OPT[campaign.status]}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {campaign.status === "draft" && (
              <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white gap-1"
                onClick={() => updateStatus.mutate("active")}>
                <Check className="w-3.5 h-3.5" /> Aktifleştir
              </Button>
            )}
            {campaign.status === "active" && (
              <Button size="sm" variant="outline" className="text-slate-500 gap-1"
                onClick={() => updateStatus.mutate("ended")}>
                Sonlandır
              </Button>
            )}
            <Button variant="ghost" size="icon" onClick={onClose}><X className="w-4 h-4" /></Button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-5 space-y-5">
          {/* Action buttons */}
          {detail && detail.products.length > 0 && (
            <div className="flex gap-2 flex-wrap">
              <Button size="sm" variant="outline" className="gap-1.5"
                onClick={() => printLabels(detail.products, campaign.name)}>
                <Printer className="w-3.5 h-3.5" /> Etiket Bas
              </Button>
              <Button size="sm" variant="outline" className="gap-1.5"
                onClick={() => printCashierSheet(detail)}>
                <SendHorizonal className="w-3.5 h-3.5" /> Kasaya Gönder
              </Button>
            </div>
          )}

          {/* Products in campaign */}
          <div>
            <h3 className="font-semibold text-sm text-slate-700 mb-2">
              Kampanya Ürünleri ({detail?.products.length ?? 0})
            </h3>
            {(!detail?.products.length) ? (
              <p className="text-sm text-slate-400 italic py-3">Henüz ürün eklenmedi.</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {detail?.products.map((p) => {
                  const st = STATUS_LABELS[p.status];
                  return (
                    <div key={p.id} className="flex items-center justify-between px-4 py-3 bg-white hover:bg-slate-50">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm text-slate-900 truncate">{p.name}</p>
                        <p className="text-xs text-slate-400">{fmtDate(p.expiryDate)} · {p.daysUntilExpiry < 0 ? "Süresi geçmiş" : `${p.daysUntilExpiry} gün kaldı`}{p.shelfLocation ? ` · Raf: ${p.shelfLocation}` : ""}</p>
                      </div>
                      <div className="flex items-center gap-2 ml-3 shrink-0">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${st?.cls}`}>{st?.label}</span>
                        <span className="text-red-500 font-bold text-sm">%{p.discountPercent}</span>
                        <Button variant="ghost" size="icon" className="w-7 h-7 text-slate-400 hover:text-red-500"
                          onClick={() => removeProduct.mutate(p.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Suggestions */}
          {available.length > 0 && (
            <div>
              <h3 className="font-semibold text-sm text-slate-700 mb-2 flex items-center gap-1.5">
                <PackageSearch className="w-4 h-4 text-amber-500" />
                Önerilen Ürünler ({available.length})
                <span className="text-xs font-normal text-slate-400">— süresi yaklaşan ürünler</span>
              </h3>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {available.map((s) => {
                  const st = STATUS_LABELS[s.status];
                  const checked = selected.has(s.id);
                  return (
                    <div key={s.id}
                      className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors ${checked ? "bg-indigo-50" : "bg-white hover:bg-slate-50"}`}
                      onClick={() => toggleSelect(s.id)}>
                      <div className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${checked ? "bg-indigo-600 border-indigo-600" : "border-slate-300"}`}>
                        {checked && <Check className="w-3 h-3 text-white" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm text-slate-900 truncate">{s.name}{s.brand ? ` — ${s.brand}` : ""}</p>
                        <p className="text-xs text-slate-400">{fmtDate(s.expiryDate)} · {s.daysUntilExpiry < 0 ? "Süresi geçmiş" : `${s.daysUntilExpiry} gün kaldı`}{s.shelfLocation ? ` · Raf: ${s.shelfLocation}` : ""}</p>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${st?.cls}`}>{st?.label}</span>
                    </div>
                  );
                })}
              </div>
              {selected.size > 0 && (
                <Button className="mt-3 w-full bg-indigo-600 hover:bg-indigo-700 text-white gap-2"
                  onClick={() => addProducts.mutate([...selected])}
                  disabled={addProducts.isPending}>
                  <Plus className="w-4 h-4" />
                  {selected.size} Ürünü Kampanyaya Ekle
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── New Campaign Modal ───────────────────────────────────────────────────────

function NewCampaignModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [discount, setDiscount] = useState(50);

  const create = useMutation({
    mutationFn: () =>
      apiFetch("/campaigns", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), discountPercent: discount }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/campaigns"] });
      toast({ title: "Kampanya oluşturuldu" });
      onClose();
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
        <h2 className="font-bold text-lg mb-4 text-slate-900">Yeni Kampanya Oluştur</h2>
        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium text-slate-700 block mb-1">Kampanya Adı</label>
            <Input
              placeholder="örn. Hafta Sonu İndirimi"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 block mb-1">İndirim Oranı</label>
            <div className="flex items-center gap-3">
              {[10, 20, 30, 50, 70].map((v) => (
                <button key={v}
                  className={`px-3 py-1.5 rounded-lg border text-sm font-bold transition-colors ${discount === v ? "bg-slate-900 text-white border-slate-900" : "border-slate-200 text-slate-700 hover:bg-slate-50"}`}
                  onClick={() => setDiscount(v)}>
                  %{v}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex gap-2 mt-6">
          <Button variant="outline" className="flex-1" onClick={onClose}>İptal</Button>
          <Button className="flex-1 bg-slate-900 hover:bg-slate-800 text-white"
            disabled={!name.trim() || create.isPending}
            onClick={() => create.mutate()}>
            Oluştur
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function CampaignsPage() {
  const [newModal, setNewModal] = useState(false);
  const [openCampaign, setOpenCampaign] = useState<Campaign | null>(null);
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: campaigns = [], isLoading } = useQuery<Campaign[]>({
    queryKey: ["/api/campaigns"],
    queryFn: () => apiFetch("/campaigns"),
  });

  const { data: suggestions = [] } = useQuery<Suggestion[]>({
    queryKey: ["/api/campaigns/suggestions"],
    queryFn: () => apiFetch("/campaigns/suggestions"),
  });

  const deleteCampaign = useMutation({
    mutationFn: (id: number) => apiFetch(`/campaigns/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/campaigns"] });
      toast({ title: "Kampanya silindi" });
    },
  });

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">İndirim Yönetimi</h1>
          <p className="text-slate-500 text-sm mt-0.5">Son kullanma tarihi yaklaşan ürünler için kampanya oluşturun.</p>
        </div>
        <Button className="bg-slate-900 hover:bg-slate-800 text-white gap-2" onClick={() => setNewModal(true)}>
          <Plus className="w-4 h-4" /> Yeni Kampanya
        </Button>
      </div>

      {/* Auto-suggestion banner */}
      {suggestions.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
          <Tag className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-amber-800 text-sm">
              {suggestions.length} ürünün son kullanma tarihi yaklaşıyor
            </p>
            <p className="text-amber-600 text-xs mt-0.5">
              Bu ürünler için indirim kampanyası oluşturmanız önerilir. Kampanya oluşturup ürünleri ekleyebilirsiniz.
            </p>
          </div>
        </div>
      )}

      {/* Campaign list */}
      {isLoading ? (
        <div className="text-center py-16 text-slate-400">Yükleniyor...</div>
      ) : campaigns.length === 0 ? (
        <div className="text-center py-20 text-slate-400">
          <ShoppingCart className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">Henüz kampanya yok</p>
          <p className="text-sm mt-1">İlk kampanyanızı oluşturmak için "Yeni Kampanya" butonuna tıklayın.</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {campaigns.map((c) => (
            <div key={c.id}
              className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-4 hover:border-slate-300 transition-colors">
              {/* Discount badge */}
              <div className="w-14 h-14 rounded-xl bg-red-50 flex flex-col items-center justify-center shrink-0">
                <span className="text-xl font-black text-red-500 leading-none">%{c.discountPercent}</span>
                <span className="text-[9px] text-red-400 font-medium">İNDİRİM</span>
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-semibold text-slate-900">{c.name}</p>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_CLS[c.status]}`}>
                    {STATUS_OPT[c.status]}
                  </span>
                </div>
                <p className="text-sm text-slate-400 mt-0.5">
                  {c.productCount} ürün · {fmtDate(c.createdAt)} tarihinde oluşturuldu
                </p>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1 shrink-0">
                <Button size="sm" variant="outline" className="gap-1.5 text-xs"
                  onClick={() => setOpenCampaign(c)}>
                  <Pencil className="w-3.5 h-3.5" /> Düzenle
                </Button>
                <Button size="sm" variant="ghost" className="text-slate-400 hover:text-red-500 w-8 h-8 p-0"
                  onClick={() => {
                    if (confirm(`"${c.name}" kampanyasını silmek istiyor musunuz?`))
                      deleteCampaign.mutate(c.id);
                  }}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modals */}
      {newModal && <NewCampaignModal onClose={() => setNewModal(false)} />}
      {openCampaign && (
        <CampaignDetail
          campaign={openCampaign}
          onClose={() => setOpenCampaign(null)}
        />
      )}
    </div>
  );
}
