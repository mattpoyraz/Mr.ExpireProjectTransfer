import { useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { BrowserMultiFormatReader } from "@zxing/library";
import { useGetProductByBarcode, getGetProductByBarcodeQueryKey } from "@workspace/api-client-react";
import { QueryClient, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Camera, CheckCircle2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function BarcodeScanner() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const videoRef = useRef<HTMLVideoElement>(null);
  const readerRef = useRef<BrowserMultiFormatReader | null>(null);
  const [scannedBarcode, setScannedBarcode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);

  useEffect(() => {
    readerRef.current = new BrowserMultiFormatReader();
    return () => {
      if (readerRef.current) {
        readerRef.current.reset();
      }
    };
  }, []);

  const startScanning = async () => {
    if (!readerRef.current || !videoRef.current) return;
    setError(null);
    setScannedBarcode(null);
    setIsScanning(true);
    try {
      await readerRef.current.decodeFromConstraints(null, videoRef.current, (result, err) => {
        if (result) {
          const barcode = result.getText();
          setScannedBarcode(barcode);
          readerRef.current?.reset();
          setIsScanning(false);
          checkProduct(barcode);
        }
        if (err && !(err.name === "NotFoundException")) {
          // Ignore not found as it fires continuously while scanning
        }
      });
    } catch (e: any) {
      setError("Kamera başlatılamadı. Lütfen kamera izinlerini kontrol edin.");
      setIsScanning(false);
    }
  };

  const stopScanning = () => {
    if (readerRef.current) {
      readerRef.current.reset();
    }
    setIsScanning(false);
  };

  const checkProduct = async (barcode: string) => {
    try {
      // pre-fetch
      const product = await queryClient.fetchQuery({
        queryKey: getGetProductByBarcodeQueryKey(barcode),
        queryFn: async () => {
           const res = await fetch(`/api/products/barcode/${barcode}`);
           if (!res.ok) throw new Error("Not found");
           return res.json();
        }
      });
      // Found product
      setLocation(`/products/${product.id}`);
    } catch (e) {
      // Not found, go to new
      setLocation(`/products/new?barcode=${barcode}`);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Barkod Tarayıcı</h1>
        <p className="text-muted-foreground">Kameranızı kullanarak barkod tarayın.</p>
      </div>

      <Card className="p-6">
        <div className="flex flex-col items-center space-y-4">
          <div className="relative w-full max-w-sm aspect-video bg-black rounded-lg overflow-hidden flex items-center justify-center border-4 border-muted">
            <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" />
            {!isScanning && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
                <Camera className="w-12 h-12 opacity-50" />
              </div>
            )}
            {isScanning && (
              <div className="absolute inset-0 border-2 border-primary/50 animate-pulse pointer-events-none">
                <div className="w-full h-0.5 bg-primary/80 absolute top-1/2 -translate-y-1/2 animate-[scan_2s_ease-in-out_infinite]" />
              </div>
            )}
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Hata</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {scannedBarcode && (
            <Alert className="bg-status-safe/10 text-status-safe border-status-safe/20">
              <CheckCircle2 className="h-4 w-4 text-status-safe" />
              <AlertTitle>Barkod Bulundu</AlertTitle>
              <AlertDescription className="font-mono text-lg mt-1">{scannedBarcode}</AlertDescription>
            </Alert>
          )}

          <div className="flex gap-4">
            {isScanning ? (
              <Button variant="destructive" onClick={stopScanning}>Aramayı Durdur</Button>
            ) : (
              <Button onClick={startScanning} size="lg">Aramayı Başlat</Button>
            )}
          </div>
        </div>
      </Card>
      
      <Card className="p-6">
        <h3 className="text-lg font-medium mb-4">Manuel Barkod Girişi</h3>
        <form onSubmit={(e) => {
          e.preventDefault();
          const target = e.target as any;
          if (target.barcode.value) checkProduct(target.barcode.value);
        }} className="flex gap-2">
          <Input name="barcode" placeholder="Barkod numarası girin..." className="flex-1" />
          <Button type="submit">Sorgula</Button>
        </form>
      </Card>
    </div>
  );
}
