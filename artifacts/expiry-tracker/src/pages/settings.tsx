import { useState, useEffect } from "react";
import {
  useListCategories, getListCategoriesQueryKey, useCreateCategory, useDeleteCategory,
  useListSuppliers, getListSuppliersQueryKey, useCreateSupplier, useDeleteSupplier,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Trash2, Plus, Mail, CheckCircle2, XCircle, Send, Info, Settings as SettingsIcon, Bell } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface NotificationSetting {
  id: number;
  email: string;
  active: boolean;
  alertDays60: boolean;
  alertDays30: boolean;
  alertDays14: boolean;
  alertDays7: boolean;
  alertExpired: boolean;
  createdAt: string;
}

interface SmtpStatus {
  configured: boolean;
  host: string | null;
  user: string | null;
  from: string | null;
}

interface NotificationLog {
  id: number;
  productId: number;
  productName: string | null;
  alertType: string;
  email: string;
  sentAt: string;
}

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function apiFetch(path: string, opts?: RequestInit) {
  const r = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  if (!r.ok) {
    const err = await r.json().catch(() => ({ error: "Hata" }));
    throw new Error(err.error || "Sunucu hatası");
  }
  if (r.status === 204) return null;
  return r.json();
}

function AlertTypeCheckbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 cursor-pointer select-none">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 rounded border-gray-300"
      />
      <span className="text-sm">{label}</span>
    </label>
  );
}

export default function Settings() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: categories } = useListCategories({ query: { queryKey: getListCategoriesQueryKey() } });
  const { data: suppliers } = useListSuppliers({ query: { queryKey: getListSuppliersQueryKey() } });
  const createCategory = useCreateCategory();
  const deleteCategory = useDeleteCategory();
  const createSupplier = useCreateSupplier();
  const deleteSupplier = useDeleteSupplier();

  const [newCategory, setNewCategory] = useState("");
  const [newSupplier, setNewSupplier] = useState({ name: "", contactInfo: "" });

  const [smtpStatus, setSmtpStatus] = useState<SmtpStatus | null>(null);
  const [notifSettings, setNotifSettings] = useState<NotificationSetting[]>([]);
  const [notifLogs, setNotifLogs] = useState<NotificationLog[]>([]);
  const [newEmail, setNewEmail] = useState("");
  const [newEmailOpts, setNewEmailOpts] = useState({ alertDays60: true, alertDays30: true, alertDays14: true, alertDays7: true, alertExpired: true });
  const [testEmail, setTestEmail] = useState("");
  const [sendingTest, setSendingTest] = useState(false);
  const [addingEmail, setAddingEmail] = useState(false);

  const loadNotifData = async () => {
    const [status, settings, logs] = await Promise.all([
      apiFetch("/api/notifications/smtp-status"),
      apiFetch("/api/notifications/settings"),
      apiFetch("/api/notifications/logs"),
    ]);
    setSmtpStatus(status);
    setNotifSettings(settings);
    setNotifLogs(logs);
  };

  useEffect(() => { loadNotifData(); }, []);

  const handleAddCategory = () => {
    if (!newCategory.trim()) return;
    createCategory.mutate({ data: { name: newCategory.trim() } }, {
      onSuccess: () => {
        setNewCategory("");
        qc.invalidateQueries({ queryKey: getListCategoriesQueryKey() });
        toast({ title: "Kategori eklendi" });
      },
    });
  };

  const handleDeleteCategory = (id: number) => {
    deleteCategory.mutate({ id }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListCategoriesQueryKey() });
        toast({ title: "Kategori silindi" });
      },
    });
  };

  const handleAddSupplier = () => {
    if (!newSupplier.name.trim()) return;
    createSupplier.mutate({ data: { name: newSupplier.name.trim(), contactInfo: newSupplier.contactInfo || null } }, {
      onSuccess: () => {
        setNewSupplier({ name: "", contactInfo: "" });
        qc.invalidateQueries({ queryKey: getListSuppliersQueryKey() });
        toast({ title: "Tedarikçi eklendi" });
      },
    });
  };

  const handleDeleteSupplier = (id: number) => {
    deleteSupplier.mutate({ id }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListSuppliersQueryKey() });
        toast({ title: "Tedarikçi silindi" });
      },
    });
  };

  const handleAddEmail = async () => {
    if (!newEmail.trim()) return;
    setAddingEmail(true);
    try {
      await apiFetch("/api/notifications/settings", {
        method: "POST",
        body: JSON.stringify({ email: newEmail.trim(), ...newEmailOpts }),
      });
      setNewEmail("");
      setNewEmailOpts({ alertDays60: true, alertDays30: true, alertDays14: true, alertDays7: true, alertExpired: true });
      await loadNotifData();
      toast({ title: "E-posta alıcısı eklendi" });
    } catch (e: any) {
      toast({ title: "Hata", description: e.message, variant: "destructive" });
    } finally {
      setAddingEmail(false);
    }
  };

  const handleDeleteEmail = async (id: number) => {
    await apiFetch(`/api/notifications/settings/${id}`, { method: "DELETE" });
    await loadNotifData();
    toast({ title: "E-posta alıcısı silindi" });
  };

  const handleToggleEmail = async (id: number, active: boolean) => {
    await apiFetch(`/api/notifications/settings/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ active: !active }),
    });
    await loadNotifData();
  };

  const handleSendTest = async () => {
    if (!testEmail.trim()) return;
    setSendingTest(true);
    try {
      await apiFetch("/api/notifications/send-test", {
        method: "POST",
        body: JSON.stringify({ email: testEmail }),
      });
      toast({ title: "Test e-postası gönderildi", description: `${testEmail} adresine gönderildi.` });
    } catch (e: any) {
      toast({ title: "Gönderilemedi", description: e.message, variant: "destructive" });
    } finally {
      setSendingTest(false);
    }
  };

  const alertTypeLabel: Record<string, string> = {
    days_60: "60 Gün", days_30: "30 Gün", days_14: "14 Gün", days_7: "7 Gün", expired: "Süresi Geçmiş",
  };
  const alertTypeColor: Record<string, string> = {
    days_60: "bg-blue-50 text-blue-700 border-blue-200",
    days_30: "bg-yellow-50 text-yellow-700 border-yellow-200",
    days_14: "bg-orange-50 text-orange-700 border-orange-200",
    days_7: "bg-red-50 text-red-700 border-red-200",
    expired: "bg-gray-100 text-gray-700 border-gray-200",
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Ayarlar</h1>
        <p className="text-muted-foreground">Kategori, tedarikçi ve bildirim yönetimi.</p>
      </div>

      {/* EMAIL NOTIFICATIONS */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5" />
          <h2 className="text-xl font-semibold">E-posta Bildirimleri</h2>
        </div>

        {/* SMTP Status */}
        <Card className="p-4">
          <div className="flex items-start gap-3">
            {smtpStatus?.configured ? (
              <CheckCircle2 className="w-5 h-5 text-green-500 mt-0.5 shrink-0" />
            ) : (
              <XCircle className="w-5 h-5 text-red-500 mt-0.5 shrink-0" />
            )}
            <div className="flex-1">
              <p className="font-medium">
                SMTP: {smtpStatus?.configured ? "Yapılandırıldı" : "Yapılandırılmamış"}
              </p>
              {smtpStatus?.configured ? (
                <p className="text-sm text-muted-foreground">
                  {smtpStatus.host} — {smtpStatus.user}
                </p>
              ) : (
                <div className="mt-2 space-y-1.5 text-sm text-muted-foreground">
                  <p>E-posta gönderebilmek için şu ortam değişkenlerini ekleyin:</p>
                  <div className="font-mono bg-muted rounded px-3 py-2 text-xs space-y-1">
                    <div><span className="text-foreground">SMTP_HOST</span> — örn: smtp.gmail.com</div>
                    <div><span className="text-foreground">SMTP_PORT</span> — örn: 587</div>
                    <div><span className="text-foreground">SMTP_USER</span> — e-posta adresiniz</div>
                    <div><span className="text-foreground">SMTP_PASS</span> — uygulama şifreniz</div>
                    <div><span className="text-foreground">SMTP_FROM</span> — gönderici adı (opsiyonel)</div>
                  </div>
                  <p className="flex items-start gap-1.5 mt-2">
                    <Info className="w-4 h-4 shrink-0 mt-0.5" />
                    Gmail kullanıyorsanız 2FA açıkken bir "Uygulama Şifresi" oluşturun.
                  </p>
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Test email */}
        {smtpStatus?.configured && (
          <Card className="p-4 space-y-3">
            <p className="font-medium text-sm">Test E-postası Gönder</p>
            <div className="flex gap-2">
              <Input
                type="email"
                placeholder="test@sirket.com"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
              />
              <Button onClick={handleSendTest} disabled={!testEmail.trim() || sendingTest} variant="outline">
                <Send className="w-4 h-4 mr-2" />
                {sendingTest ? "Gönderiliyor..." : "Gönder"}
              </Button>
            </div>
          </Card>
        )}

        {/* Recipients list */}
        <Card className="p-4 space-y-4">
          <p className="font-medium">E-posta Alıcıları</p>
          <div className="text-sm text-muted-foreground bg-blue-50 border border-blue-100 rounded px-3 py-2 flex items-start gap-2">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-500" />
            Sistem her gün saat 08:00'de (İstanbul saati) kontrol yapar ve seçtiğiniz eşiklere uyan ürünler için e-posta gönderir. Aynı ürün için günde yalnızca bir bildirim gönderilir.
          </div>

          <div className="space-y-2">
            {notifSettings.length === 0 && (
              <p className="text-sm text-muted-foreground">Henüz alıcı eklenmemiş.</p>
            )}
            {notifSettings.map((s) => (
              <div key={s.id} className="flex items-center gap-3 p-3 rounded-lg border bg-card">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-sm">{s.email}</span>
                    <Badge variant="outline" className={s.active ? "text-green-600 border-green-200 bg-green-50" : "text-gray-500"}>
                      {s.active ? "Aktif" : "Pasif"}
                    </Badge>
                  </div>
                  <div className="flex gap-1.5 mt-1.5 flex-wrap">
                    {s.alertExpired && <Badge variant="outline" className="text-xs bg-gray-100 text-gray-700">Geçmiş</Badge>}
                    {s.alertDays7 && <Badge variant="outline" className="text-xs bg-red-50 text-red-700">7G</Badge>}
                    {s.alertDays14 && <Badge variant="outline" className="text-xs bg-orange-50 text-orange-700">14G</Badge>}
                    {s.alertDays30 && <Badge variant="outline" className="text-xs bg-yellow-50 text-yellow-700">30G</Badge>}
                    {s.alertDays60 && <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700">60G</Badge>}
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => handleToggleEmail(s.id, s.active)}>
                  {s.active ? "Durdur" : "Aktifleştir"}
                </Button>
                <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-red-500" onClick={() => handleDeleteEmail(s.id)}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>

          {/* Add recipient form */}
          <div className="border-t pt-4 space-y-3">
            <p className="text-sm font-medium">Yeni Alıcı Ekle</p>
            <Input
              type="email"
              placeholder="ornek@sirket.com"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
            />
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <AlertTypeCheckbox label="60 Gün Uyarısı" checked={newEmailOpts.alertDays60} onChange={(v) => setNewEmailOpts((o) => ({ ...o, alertDays60: v }))} />
              <AlertTypeCheckbox label="30 Gün Uyarısı" checked={newEmailOpts.alertDays30} onChange={(v) => setNewEmailOpts((o) => ({ ...o, alertDays30: v }))} />
              <AlertTypeCheckbox label="14 Gün Uyarısı" checked={newEmailOpts.alertDays14} onChange={(v) => setNewEmailOpts((o) => ({ ...o, alertDays14: v }))} />
              <AlertTypeCheckbox label="7 Gün Uyarısı" checked={newEmailOpts.alertDays7} onChange={(v) => setNewEmailOpts((o) => ({ ...o, alertDays7: v }))} />
              <AlertTypeCheckbox label="Süresi Geçenler" checked={newEmailOpts.alertExpired} onChange={(v) => setNewEmailOpts((o) => ({ ...o, alertExpired: v }))} />
            </div>
            <Button onClick={handleAddEmail} disabled={!newEmail.trim() || addingEmail}>
              <Plus className="w-4 h-4 mr-2" />
              {addingEmail ? "Ekleniyor..." : "Alıcı Ekle"}
            </Button>
          </div>
        </Card>

        {/* Notification Logs */}
        {notifLogs.length > 0 && (
          <Card className="p-4 space-y-3">
            <p className="font-medium text-sm">Son Gönderilen Bildirimler</p>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {notifLogs.slice(0, 20).map((log) => (
                <div key={log.id} className="flex items-center gap-3 text-sm py-1 border-b last:border-0">
                  <Badge variant="outline" className={`text-xs shrink-0 ${alertTypeColor[log.alertType] || ""}`}>
                    {alertTypeLabel[log.alertType] || log.alertType}
                  </Badge>
                  <span className="font-medium truncate">{log.productName}</span>
                  <span className="text-muted-foreground truncate">{log.email}</span>
                  <span className="text-muted-foreground ml-auto shrink-0 text-xs">
                    {new Date(log.sentAt).toLocaleDateString("tr-TR")}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        )}
      </section>

      {/* CATEGORIES */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <SettingsIcon className="w-5 h-5" />
          <h2 className="text-xl font-semibold">Kategoriler</h2>
        </div>
        <Card className="p-4 space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="Yeni kategori adı"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddCategory()}
            />
            <Button onClick={handleAddCategory} disabled={!newCategory.trim() || createCategory.isPending}>
              <Plus className="w-4 h-4 mr-2" />
              Ekle
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {categories?.map((cat) => (
              <div key={cat.id} className="flex items-center gap-1 bg-muted rounded-full px-3 py-1">
                <span className="text-sm font-medium">{cat.name}</span>
                <button
                  onClick={() => handleDeleteCategory(cat.id)}
                  className="ml-1 text-muted-foreground hover:text-red-500 transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
            {!categories?.length && (
              <p className="text-sm text-muted-foreground">Henüz kategori eklenmemiş.</p>
            )}
          </div>
        </Card>
      </section>

      {/* SUPPLIERS */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <SettingsIcon className="w-5 h-5" />
          <h2 className="text-xl font-semibold">Tedarikçiler</h2>
        </div>
        <Card className="p-4 space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="Tedarikçi adı"
              value={newSupplier.name}
              onChange={(e) => setNewSupplier((s) => ({ ...s, name: e.target.value }))}
            />
            <Input
              placeholder="İletişim bilgisi (opsiyonel)"
              value={newSupplier.contactInfo}
              onChange={(e) => setNewSupplier((s) => ({ ...s, contactInfo: e.target.value }))}
            />
            <Button onClick={handleAddSupplier} disabled={!newSupplier.name.trim() || createSupplier.isPending}>
              <Plus className="w-4 h-4 mr-2" />
              Ekle
            </Button>
          </div>
          <div className="space-y-2">
            {suppliers?.map((sup) => (
              <div key={sup.id} className="flex items-center gap-3 p-2 rounded-lg border">
                <div className="flex-1">
                  <span className="font-medium text-sm">{sup.name}</span>
                  {sup.contactInfo && (
                    <span className="text-xs text-muted-foreground ml-2">{sup.contactInfo}</span>
                  )}
                </div>
                <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-red-500" onClick={() => handleDeleteSupplier(sup.id)}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
            {!suppliers?.length && (
              <p className="text-sm text-muted-foreground">Henüz tedarikçi eklenmemiş.</p>
            )}
          </div>
        </Card>
      </section>
    </div>
  );
}
