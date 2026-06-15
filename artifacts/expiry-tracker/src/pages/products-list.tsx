import { useState } from "react";
import { Link } from "wouter";
import { useListProducts, ListProductsParams, ListProductsStatus, getListProductsQueryKey } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Search, Plus, FilterX } from "lucide-react";
import { getStatusColor, getStatusLabel } from "@/lib/status-colors";

export default function ProductsList() {
  const [params, setParams] = useState<ListProductsParams>({});
  const [searchInput, setSearchInput] = useState("");

  const { data: products, isLoading } = useListProducts(params, {
    query: { queryKey: getListProductsQueryKey(params) }
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setParams(prev => ({ ...prev, search: searchInput || undefined }));
  };

  const handleStatusFilter = (val: string) => {
    setParams(prev => ({ ...prev, status: val === "all" ? undefined : (val as ListProductsStatus) }));
  };

  const clearFilters = () => {
    setParams({});
    setSearchInput("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Ürünler</h1>
          <p className="text-muted-foreground">Tüm ürünlerin listesi ve durumları.</p>
        </div>
        <Link href="/products/new">
          <Button>
            <Plus className="w-4 h-4 mr-2" />
            Yeni Ürün Ekle
          </Button>
        </Link>
      </div>

      <Card className="p-4 flex flex-col sm:flex-row gap-4">
        <form onSubmit={handleSearch} className="flex-1 flex gap-2">
          <Input 
            placeholder="Ürün adı, barkod..." 
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <Button type="submit" variant="secondary">
            <Search className="w-4 h-4" />
          </Button>
        </form>
        <Select value={params.status || "all"} onValueChange={handleStatusFilter}>
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="Durum Seç" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tüm Durumlar</SelectItem>
            <SelectItem value="safe">Güvenli</SelectItem>
            <SelectItem value="warning_30">30 Gün Kaldı</SelectItem>
            <SelectItem value="warning_14">14 Gün Kaldı</SelectItem>
            <SelectItem value="warning_7">Kritik (≤7 gün)</SelectItem>
            <SelectItem value="expired">Süresi Geçmiş</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={clearFilters}>
          <FilterX className="w-4 h-4 mr-2" />
          Temizle
        </Button>
      </Card>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Ürün Adı</TableHead>
              <TableHead>Barkod</TableHead>
              <TableHead>Kategori</TableHead>
              <TableHead>Son Kullanma Tarihi</TableHead>
              <TableHead>Durum</TableHead>
              <TableHead className="text-right">Kalan Gün</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  Yükleniyor...
                </TableCell>
              </TableRow>
            ) : products?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  Ürün bulunamadı.
                </TableCell>
              </TableRow>
            ) : (
              products?.map(product => (
                <TableRow key={product.id}>
                  <TableCell className="font-medium">
                    <Link href={`/products/${product.id}`} className="hover:underline">
                      {product.name}
                    </Link>
                  </TableCell>
                  <TableCell>{product.barcode || "-"}</TableCell>
                  <TableCell>{product.categoryName || "-"}</TableCell>
                  <TableCell>{new Date(product.expiryDate).toLocaleDateString("tr-TR")}</TableCell>
                  <TableCell>
                    <Badge className={getStatusColor(product.status)} variant="outline">
                      {getStatusLabel(product.status)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-bold">
                    {product.daysUntilExpiry}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
