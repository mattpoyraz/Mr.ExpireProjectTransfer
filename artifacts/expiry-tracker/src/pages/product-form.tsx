import { useState, useRef } from "react";
import { useLocation, useSearch } from "wouter";
import {
  useCreateProduct,
  useListCategories, getListCategoriesQueryKey,
  useListSuppliers, getListSuppliersQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Upload, X, Camera } from "lucide-react";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { getListProductsQueryKey } from "@workspace/api-client-react";
import { compressImage } from "@/lib/compress-image";

interface FormData {
  name: string;
  barcode: string;
  brand: string;
  categoryId: string;
  supplierId: string;
  purchaseDate: string;
  expiryDate: string;
  boxQuantity: string;
  shelfLocation: string;
  storeOrWarehouse: string;
  notes: string;
  photoUrl: string;
}

const STORES = ["Mağaza", "Depo", "Mağaza 2", "Mağaza 3"];

export default function ProductForm() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const prefillBarcode = params.get("barcode") || "";
  const prefillExpiryDate = params.get("expiryDate") || "";

  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<FormData>({
    name: "",
    barcode: prefillBarcode,
    brand: "",
    categoryId: "",
    supplierId: "",
    purchaseDate: "",
    expiryDate: prefillExpiryDate,
    boxQuantity: "",
    shelfLocation: "",
    storeOrWarehouse: "Mağaza",
    notes: "",
    photoUrl: "",
  });
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});

  const { data: categories } = useListCategories({ query: { queryKey: getListCategoriesQueryKey() } });
  const { data: suppliers } = useListSuppliers({ query: { queryKey: getListSuppliersQueryKey() } });
  const createProduct = useCreateProduct();

  const set = (key: keyof FormData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const setVal = (key: keyof FormData) => (val: string) =>
    setForm((f) => ({ ...f, [key]: val }));

  const validate = (): boolean => {
    const errs: Partial<Record<keyof FormData, string>> = {};
    if (!form.name.trim()) errs.name = "Ürün adı zorunludur";
    if (!form.expiryDate) errs.expiryDate = "Son kullanma tarihi zorunludur";
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImage(file);
      setPhotoPreview(dataUrl);
      setForm((f) => ({ ...f, photoUrl: dataUrl }));
    } catch {
      toast({ title: "Hata", description: "Resim yüklenemedi.", variant: "destructive" });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    createProduct.mutate(
      {
        data: {
          name: form.name.trim(),
          barcode: form.barcode.trim() || null,
          brand: form.brand.trim() || null,
          categoryId: form.categoryId ? Number(form.categoryId) : null,
          supplierId: form.supplierId ? Number(form.supplierId) : null,
          purchaseDate: form.purchaseDate || null,
          expiryDate: form.expiryDate,
          boxQuantity: form.boxQuantity ? Number(form.boxQuantity) : null,
          shelfLocation: form.shelfLocation.trim() || null,
          storeOrWarehouse: form.storeOrWarehouse || null,
          notes: form.notes.trim() || null,
          photoUrl: form.photoUrl || null,
        },
      },
      {
        onSuccess: (product) => {
          qc.invalidateQueries({ queryKey: getListProductsQueryKey() });
          qc.invalidateQueries({ queryKey: ["/api/dashboard/summary"] });
          toast({ title: "Ürün eklendi", description: `"${product.name}" başarıyla kaydedildi.` });
          setLocation(`/products/${product.id}`);
        },
        onError: () => {
          toast({ title: "Hata", description: "Ürün kaydedilemedi.", variant: "destructive" });
        },
      }
    );
  };

  const getExpiryStatus = () => {
    if (!form.expiryDate) return null;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const expiry = new Date(form.expiryDate); expiry.setHours(0, 0, 0, 0);
    const days = Math.floor((expiry.getTime() - today.getTime()) / 86400000);
    if (days < 0) return { label: "Süresi Geçmiş", cls: "bg-gray-900 text-white" };
    if (days <= 7) return { label: `${days} gün — Kritik`, cls: "bg-red-100 text-red-700 border-red-300" };
    if (days <= 14) return { label: `${days} gün — Uyarı`, cls: "bg-orange-100 text-orange-700 border-orange-300" };
    if (days <= 30) return { label: `${days} gün — Dikkat`, cls: "bg-yellow-100 text-yellow-700 border-yellow-300" };
    return { label: `${days} gün — Güvenli`, cls: "bg-green-100 text-green-700 border-green-300" };
  };

  const expiryStatus = getExpiryStatus();

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-4">
        <Link href="/products">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Yeni Ürün Ekle</h1>
          <p className="text-muted-foreground">
            {prefillBarcode ? `Barkod: ${prefillBarcode}` : "Ürün bilgilerini doldurun."}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Photo upload */}
        <Card className="p-4">
          <p className="text-sm font-medium mb-3">Ürün Fotoğrafı</p>
          <div className="flex items-start gap-4">
            <div
              className="w-24 h-24 rounded-lg border-2 border-dashed border-muted-foreground/30 flex items-center justify-center bg-muted/30 overflow-hidden cursor-pointer hover:border-primary transition-colors shrink-0"
              onClick={() => fileInputRef.current?.click()}
            >
              {photoPreview ? (
                <img src={photoPreview} alt="Ürün" className="w-full h-full object-cover" />
              ) : (
                <Camera className="w-8 h-8 text-muted-foreground/50" />
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                <Upload className="w-4 h-4 mr-2" />
                Fotoğraf Seç
              </Button>
              {photoPreview && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-red-500"
                  onClick={() => { setPhotoPreview(null); setForm((f) => ({ ...f, photoUrl: "" })); }}
                >
                  <X className="w-4 h-4 mr-1" />
                  Kaldır
                </Button>
              )}
              <p className="text-xs text-muted-foreground">JPG, PNG, WebP desteklenir.</p>
            </div>
          </div>
          <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
        </Card>

        {/* Temel Bilgiler */}
        <Card className="p-4 space-y-4">
          <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Temel Bilgiler</p>

          <div>
            <label className="text-sm font-medium mb-1.5 block">Ürün Adı *</label>
            <Input placeholder="örn: Yoğurt 500g" value={form.name} onChange={set("name")} className={errors.name ? "border-red-500" : ""} />
            {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium mb-1.5 block">Barkod</label>
              <Input placeholder="0000000000000" value={form.barcode} onChange={set("barcode")} />
            </div>
            <div>
              <label className="text-sm font-medium mb-1.5 block">Marka</label>
              <Input placeholder="örn: Pınar" value={form.brand} onChange={set("brand")} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium mb-1.5 block">Kategori</label>
              <Select value={form.categoryId} onValueChange={setVal("categoryId")}>
                <SelectTrigger>
                  <SelectValue placeholder="Seçin..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Seçilmedi —</SelectItem>
                  {categories?.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1.5 block">Tedarikçi</label>
              <Select value={form.supplierId} onValueChange={setVal("supplierId")}>
                <SelectTrigger>
                  <SelectValue placeholder="Seçin..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Seçilmedi —</SelectItem>
                  {suppliers?.map((s) => (
                    <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </Card>

        {/* Tarihler */}
        <Card className="p-4 space-y-4">
          <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Tarihler</p>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium mb-1.5 block">Alış Tarihi</label>
              <Input type="date" value={form.purchaseDate} onChange={set("purchaseDate")} />
            </div>
            <div>
              <label className="text-sm font-medium mb-1.5 block">Son Kullanma Tarihi *</label>
              <Input type="date" value={form.expiryDate} onChange={set("expiryDate")} className={errors.expiryDate ? "border-red-500" : ""} />
              {errors.expiryDate && <p className="text-xs text-red-500 mt-1">{errors.expiryDate}</p>}
            </div>
          </div>

          {expiryStatus && (
            <Badge variant="outline" className={`${expiryStatus.cls} text-sm px-3 py-1`}>
              {expiryStatus.label}
            </Badge>
          )}
        </Card>

        {/* Depo / Raf */}
        <Card className="p-4 space-y-4">
          <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Depo & Raf Bilgileri</p>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium mb-1.5 block">Koli Adedi</label>
              <Input type="number" placeholder="0" min={0} value={form.boxQuantity} onChange={set("boxQuantity")} />
            </div>
            <div>
              <label className="text-sm font-medium mb-1.5 block">Raf Lokasyonu</label>
              <Input placeholder="örn: A-01" value={form.shelfLocation} onChange={set("shelfLocation")} />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium mb-1.5 block">Mağaza / Depo</label>
            <Select value={form.storeOrWarehouse} onValueChange={setVal("storeOrWarehouse")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STORES.map((s) => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </Card>

        {/* Notlar */}
        <Card className="p-4 space-y-3">
          <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Notlar</p>
          <textarea
            className="w-full min-h-[80px] rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
            placeholder="İsteğe bağlı not..."
            value={form.notes}
            onChange={set("notes")}
          />
        </Card>

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          <Button type="submit" disabled={createProduct.isPending} className="flex-1">
            {createProduct.isPending ? "Kaydediliyor..." : "Kaydet"}
          </Button>
          <Link href="/products">
            <Button type="button" variant="outline">İptal</Button>
          </Link>
        </div>
      </form>
    </div>
  );
}
