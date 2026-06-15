import { useState, useRef } from "react";
import { useParams, useLocation } from "wouter";
import {
  useGetProduct, getGetProductQueryKey,
  useUpdateProduct, useDeleteProduct,
  useListCategories, getListCategoriesQueryKey,
  useListSuppliers, getListSuppliersQueryKey,
  getListProductsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ArrowLeft, Edit2, Trash2, Save, X, Package, Upload, Camera, ImageOff } from "lucide-react";
import { compressImage } from "@/lib/compress-image";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { getStatusColor, getStatusLabel } from "@/lib/status-colors";
import { PhotoLightbox, ClickablePhoto } from "@/components/photo-lightbox";
import { format } from "date-fns";
import { tr } from "date-fns/locale";

const STORES = ["Mağaza", "Depo", "Mağaza 2", "Mağaza 3"];

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const productId = Number(id);
  const { data: product, isLoading, error } = useGetProduct(productId, {
    query: { queryKey: getGetProductQueryKey(productId) },
  });
  const { data: categories } = useListCategories({ query: { queryKey: getListCategoriesQueryKey() } });
  const { data: suppliers } = useListSuppliers({ query: { queryKey: getListSuppliersQueryKey() } });

  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();

  const [editing, setEditing] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [editForm, setEditForm] = useState<Record<string, any>>({});
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const startEdit = () => {
    if (!product) return;
    setEditForm({
      name: product.name,
      barcode: product.barcode ?? "",
      brand: product.brand ?? "",
      categoryId: product.categoryId ? String(product.categoryId) : "",
      supplierId: product.supplierId ? String(product.supplierId) : "",
      purchaseDate: product.purchaseDate ?? "",
      expiryDate: product.expiryDate,
      boxQuantity: product.boxQuantity != null ? String(product.boxQuantity) : "",
      shelfLocation: product.shelfLocation ?? "",
      storeOrWarehouse: product.storeOrWarehouse ?? "Mağaza",
      notes: product.notes ?? "",
      photoUrl: product.photoUrl ?? "",
    });
    setPhotoPreview(null);
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setPhotoPreview(null);
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImage(file);
      setPhotoPreview(dataUrl);
      setEditForm((f) => ({ ...f, photoUrl: dataUrl }));
    } catch {
      toast({ title: "Hata", description: "Resim yüklenemedi.", variant: "destructive" });
    }
  };

  const removePhoto = () => {
    setPhotoPreview(null);
    setEditForm((f) => ({ ...f, photoUrl: "" }));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const saveEdit = () => {
    if (!editForm.name?.trim() || !editForm.expiryDate) {
      toast({ title: "Hata", description: "Ürün adı ve son kullanma tarihi zorunludur.", variant: "destructive" });
      return;
    }

    updateProduct.mutate(
      {
        id: productId,
        data: {
          name: editForm.name.trim(),
          barcode: editForm.barcode || null,
          brand: editForm.brand || null,
          categoryId: editForm.categoryId && editForm.categoryId !== "none" ? Number(editForm.categoryId) : null,
          supplierId: editForm.supplierId && editForm.supplierId !== "none" ? Number(editForm.supplierId) : null,
          purchaseDate: editForm.purchaseDate || null,
          expiryDate: editForm.expiryDate,
          boxQuantity: editForm.boxQuantity ? Number(editForm.boxQuantity) : null,
          shelfLocation: editForm.shelfLocation || null,
          storeOrWarehouse: editForm.storeOrWarehouse || null,
          notes: editForm.notes || null,
          photoUrl: editForm.photoUrl || null,
        },
      },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getGetProductQueryKey(productId) });
          qc.invalidateQueries({ queryKey: getListProductsQueryKey() });
          qc.invalidateQueries({ queryKey: ["/api/dashboard/summary"] });
          setEditing(false);
          setPhotoPreview(null);
          toast({ title: "Ürün güncellendi" });
        },
        onError: () => {
          toast({ title: "Hata", description: "Güncelleme başarısız.", variant: "destructive" });
        },
      }
    );
  };

  const handleDelete = () => {
    deleteProduct.mutate(
      { id: productId },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getListProductsQueryKey() });
          qc.invalidateQueries({ queryKey: ["/api/dashboard/summary"] });
          toast({ title: "Ürün silindi" });
          setLocation("/products");
        },
      }
    );
  };

  const field = (key: string) => ({
    value: editForm[key] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setEditForm((f) => ({ ...f, [key]: e.target.value })),
  });

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse max-w-2xl">
        <div className="h-8 w-64 bg-muted rounded" />
        <div className="h-48 bg-muted rounded" />
        <div className="h-48 bg-muted rounded" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="text-center py-16">
        <Package className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
        <h2 className="text-lg font-semibold">Ürün bulunamadı</h2>
        <p className="text-muted-foreground mt-1">Bu ürün silinmiş veya mevcut değil.</p>
        <Link href="/products">
          <Button className="mt-4" variant="outline">Ürünlere Dön</Button>
        </Link>
      </div>
    );
  }

  // Which photo URL to show in view mode
  const displayPhotoUrl = product.photoUrl;
  // While editing: show newly picked preview, else the saved one
  const editPhotoUrl = photoPreview ?? (editForm.photoUrl || null);

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Lightbox */}
      {lightboxOpen && displayPhotoUrl && (
        <PhotoLightbox
          src={displayPhotoUrl}
          alt={product.name}
          onClose={() => setLightboxOpen(false)}
        />
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/products">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold">{product.name}</h1>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <Badge variant="outline" className={getStatusColor(product.status)}>
                {getStatusLabel(product.status)}
              </Badge>
              <span className="text-sm text-muted-foreground">
                {product.daysUntilExpiry < 0
                  ? `${Math.abs(product.daysUntilExpiry)} gün önce geçti`
                  : product.daysUntilExpiry === 0
                  ? "Bugün sona eriyor"
                  : `${product.daysUntilExpiry} gün kaldı`}
              </span>
            </div>
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          {editing ? (
            <>
              <Button onClick={saveEdit} disabled={updateProduct.isPending} size="sm">
                <Save className="w-4 h-4 mr-1.5" />
                {updateProduct.isPending ? "Kaydediliyor..." : "Kaydet"}
              </Button>
              <Button variant="outline" size="sm" onClick={cancelEdit}>
                <X className="w-4 h-4 mr-1.5" />
                İptal
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" size="sm" onClick={startEdit}>
                <Edit2 className="w-4 h-4 mr-1.5" />
                Düzenle
              </Button>
              <Button variant="destructive" size="sm" onClick={() => setShowDelete(true)}>
                <Trash2 className="w-4 h-4" />
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Photo — view mode */}
      {!editing && displayPhotoUrl && (
        <Card className="overflow-hidden">
          <ClickablePhoto
            src={displayPhotoUrl}
            alt={product.name}
            className="w-full max-h-72"
            onClick={() => setLightboxOpen(true)}
          />
          <p className="text-center text-xs text-muted-foreground py-2">
            Büyütmek için fotoğrafa tıklayın
          </p>
        </Card>
      )}

      {/* No photo placeholder — view mode */}
      {!editing && !displayPhotoUrl && (
        <Card className="p-6 flex flex-col items-center gap-2 text-muted-foreground border-dashed">
          <ImageOff className="w-8 h-8 opacity-30" />
          <p className="text-sm">Fotoğraf eklenmemiş</p>
          <Button variant="outline" size="sm" onClick={startEdit}>
            <Upload className="w-4 h-4 mr-2" />
            Fotoğraf Ekle
          </Button>
        </Card>
      )}

      {/* Photo — edit mode */}
      {editing && (
        <Card className="p-4">
          <p className="text-sm font-medium mb-3">Ürün Fotoğrafı</p>
          <div className="flex items-start gap-4">
            <div
              className="w-28 h-28 rounded-lg border-2 border-dashed border-muted-foreground/30 flex items-center justify-center bg-muted/30 overflow-hidden cursor-pointer hover:border-primary transition-colors shrink-0"
              onClick={() => fileInputRef.current?.click()}
            >
              {editPhotoUrl ? (
                <img src={editPhotoUrl} alt="Ürün" className="w-full h-full object-cover" />
              ) : (
                <Camera className="w-8 h-8 text-muted-foreground/40" />
              )}
            </div>
            <div className="flex flex-col gap-2 justify-center">
              <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                <Upload className="w-4 h-4 mr-2" />
                {editPhotoUrl ? "Fotoğrafı Değiştir" : "Fotoğraf Seç"}
              </Button>
              {editPhotoUrl && (
                <Button type="button" variant="ghost" size="sm" className="text-red-500" onClick={removePhoto}>
                  <X className="w-4 h-4 mr-1" />
                  Fotoğrafı Kaldır
                </Button>
              )}
              <p className="text-xs text-muted-foreground">JPG, PNG, WebP desteklenir.</p>
            </div>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handlePhotoChange}
          />
        </Card>
      )}

      {/* Temel Bilgiler */}
      <Card className="p-5 space-y-4">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Temel Bilgiler</p>
        <div className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
          <InfoField label="Ürün Adı" editing={editing}>
            {editing
              ? <Input {...field("name")} />
              : <span className="font-medium">{product.name}</span>}
          </InfoField>
          <InfoField label="Barkod" editing={editing}>
            {editing
              ? <Input {...field("barcode")} placeholder="Barkod" />
              : <span className="font-mono">{product.barcode || "—"}</span>}
          </InfoField>
          <InfoField label="Marka" editing={editing}>
            {editing
              ? <Input {...field("brand")} placeholder="Marka" />
              : <span>{product.brand || "—"}</span>}
          </InfoField>
          <InfoField label="Kategori" editing={editing}>
            {editing
              ? (
                <Select value={editForm.categoryId || ""} onValueChange={(v) => setEditForm((f) => ({ ...f, categoryId: v }))}>
                  <SelectTrigger><SelectValue placeholder="Seçin..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— Seçilmedi —</SelectItem>
                    {categories?.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              )
              : <span>{product.categoryName || "—"}</span>}
          </InfoField>
          <InfoField label="Tedarikçi" editing={editing}>
            {editing
              ? (
                <Select value={editForm.supplierId || ""} onValueChange={(v) => setEditForm((f) => ({ ...f, supplierId: v }))}>
                  <SelectTrigger><SelectValue placeholder="Seçin..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— Seçilmedi —</SelectItem>
                    {suppliers?.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              )
              : <span>{product.supplierName || "—"}</span>}
          </InfoField>
        </div>
      </Card>

      {/* Tarihler */}
      <Card className="p-5 space-y-4">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Tarihler</p>
        <div className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
          <InfoField label="Alış Tarihi" editing={editing}>
            {editing
              ? <Input type="date" {...field("purchaseDate")} />
              : <span>{product.purchaseDate ? format(new Date(product.purchaseDate), "dd MMM yyyy", { locale: tr }) : "—"}</span>}
          </InfoField>
          <InfoField label="Son Kullanma Tarihi" editing={editing}>
            {editing
              ? <Input type="date" value={editForm.expiryDate ?? ""} onChange={(e) => setEditForm((f) => ({ ...f, expiryDate: e.target.value }))} />
              : (
                <span className="font-semibold">
                  {format(new Date(product.expiryDate), "dd MMM yyyy", { locale: tr })}
                </span>
              )}
          </InfoField>
          <InfoField label="Sisteme Eklenme" editing={false}>
            <span>{format(new Date(product.createdAt), "dd MMM yyyy HH:mm", { locale: tr })}</span>
          </InfoField>
          <InfoField label="Son Güncelleme" editing={false}>
            <span>{format(new Date(product.updatedAt), "dd MMM yyyy HH:mm", { locale: tr })}</span>
          </InfoField>
        </div>
      </Card>

      {/* Depo / Raf */}
      <Card className="p-5 space-y-4">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Depo & Raf Bilgileri</p>
        <div className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
          <InfoField label="Koli Adedi" editing={editing}>
            {editing
              ? <Input type="number" min={0} {...field("boxQuantity")} placeholder="0" />
              : <span>{product.boxQuantity ?? "—"}</span>}
          </InfoField>
          <InfoField label="Raf Lokasyonu" editing={editing}>
            {editing
              ? <Input {...field("shelfLocation")} placeholder="örn: A-01" />
              : <span className="font-mono">{product.shelfLocation || "—"}</span>}
          </InfoField>
          <InfoField label="Mağaza / Depo" editing={editing}>
            {editing
              ? (
                <Select value={editForm.storeOrWarehouse || "Mağaza"} onValueChange={(v) => setEditForm((f) => ({ ...f, storeOrWarehouse: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STORES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              )
              : <span>{product.storeOrWarehouse || "—"}</span>}
          </InfoField>
        </div>
      </Card>

      {/* Notlar */}
      {(product.notes || editing) && (
        <Card className="p-5 space-y-3">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Notlar</p>
          {editing
            ? (
              <textarea
                className="w-full min-h-[80px] rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
                placeholder="Not..."
                value={editForm.notes ?? ""}
                onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))}
              />
            )
            : <p className="text-sm">{product.notes}</p>}
        </Card>
      )}

      {/* Delete Dialog */}
      <AlertDialog open={showDelete} onOpenChange={setShowDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ürünü sil?</AlertDialogTitle>
            <AlertDialogDescription>
              <strong>"{product.name}"</strong> kalıcı olarak silinecek. Bu işlem geri alınamaz.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>İptal</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Evet, Sil
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function InfoField({ label, editing, children }: { label: string; editing: boolean; children: React.ReactNode }) {
  return (
    <div className={editing ? "col-span-1" : ""}>
      <p className="text-xs text-muted-foreground mb-1">{label}</p>
      {children}
    </div>
  );
}
