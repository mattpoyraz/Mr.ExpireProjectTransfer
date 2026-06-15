import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { BrowserMultiFormatReader } from "@zxing/library";
import { useQueryClient } from "@tanstack/react-query";
import { getGetProductByBarcodeQueryKey } from "@workspace/api-client-react";
import { AlertCircle, Camera, CheckCircle2, Keyboard, RefreshCw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

type ScanState = "idle" | "requesting" | "scanning" | "found" | "error";

function getCameraErrorMessage(err: unknown): string {
  if (err instanceof DOMException) {
    switch (err.name) {
      case "NotAllowedError":
        return "Kamera izni reddedildi. Tarayıcı ayarlarından kamera iznini açın, ardından sayfayı yenileyin.";
      case "NotFoundError":
        return "Kamera bulunamadı. Cihazınızda kamera olduğundan emin olun.";
      case "NotReadableError":
        return "Kamera başka bir uygulama tarafından kullanılıyor. Diğer sekmeleri kapatıp tekrar deneyin.";
      case "OverconstrainedError":
        return "Kamera desteklenen çözünürlükte açılamadı. Farklı bir kamera deneyin.";
      case "SecurityError":
        return "Güvenlik hatası: Bu sayfa kamera erişimine izin vermiyor. HTTPS bağlantısı gereklidir.";
      default:
        return `Kamera hatası: ${err.message}`;
    }
  }
  if (err instanceof Error) return `Hata: ${err.message}`;
  return "Kamera başlatılamadı. Lütfen kamera iznini kontrol edin.";
}

export default function BarcodeScanner() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const videoRef = useRef<HTMLVideoElement>(null);
  const readerRef = useRef<BrowserMultiFormatReader | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [scanState, setScanState] = useState<ScanState>("idle");
  const [scannedBarcode, setScannedBarcode] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [manualBarcode, setManualBarcode] = useState("");

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const stopCamera = useCallback(() => {
    readerRef.current?.reset();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startScanning = useCallback(async () => {
    setScanState("requesting");
    setErrorMsg(null);
    setScannedBarcode(null);

    // Try back camera first, then any camera
    const constraints: MediaStreamConstraints[] = [
      { video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } },
      { video: { facingMode: "user" } },
      { video: true },
    ];

    let stream: MediaStream | null = null;
    let lastErr: unknown = null;

    for (const c of constraints) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(c);
        break;
      } catch (e) {
        lastErr = e;
      }
    }

    if (!stream) {
      setErrorMsg(getCameraErrorMessage(lastErr));
      setScanState("error");
      return;
    }

    streamRef.current = stream;

    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      await videoRef.current.play().catch(() => {});
    }

    setScanState("scanning");

    // Init reader
    if (!readerRef.current) {
      readerRef.current = new BrowserMultiFormatReader();
    } else {
      readerRef.current.reset();
    }

    try {
      readerRef.current.decodeFromStream(stream, videoRef.current!, (result, err) => {
        if (result) {
          const barcode = result.getText();
          setScannedBarcode(barcode);
          setScanState("found");
          stopCamera();
          checkProduct(barcode);
        }
        // NotFoundException fires continuously — ignore silently
      });
    } catch (e) {
      setErrorMsg(getCameraErrorMessage(e));
      setScanState("error");
      stopCamera();
    }
  }, [stopCamera]);

  const handleStop = useCallback(() => {
    stopCamera();
    setScanState("idle");
  }, [stopCamera]);

  const handleRetry = useCallback(() => {
    setScanState("idle");
    setErrorMsg(null);
    setTimeout(startScanning, 100);
  }, [startScanning]);

  const checkProduct = async (barcode: string) => {
    try {
      const product = await queryClient.fetchQuery({
        queryKey: getGetProductByBarcodeQueryKey(barcode),
        queryFn: async () => {
          const base = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
          const res = await fetch(`${base}/api/products/barcode/${encodeURIComponent(barcode)}`);
          if (!res.ok) throw new Error("Not found");
          return res.json();
        },
      });
      setLocation(`/products/${product.id}`);
    } catch {
      setLocation(`/products/new?barcode=${encodeURIComponent(barcode)}`);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const b = manualBarcode.trim();
    if (b) {
      setScannedBarcode(b);
      setScanState("found");
      checkProduct(b);
    }
  };

  const isScanning = scanState === "scanning";
  const isRequesting = scanState === "requesting";

  return (
    <div className="space-y-6 max-w-lg mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Barkod Tarayıcı</h1>
        <p className="text-muted-foreground">Kameranızı kullanarak barkod tarayın veya manuel girin.</p>
      </div>

      {/* Camera card */}
      <Card className="p-6">
        <div className="flex flex-col items-center space-y-5">

          {/* Viewfinder */}
          <div className="relative w-full aspect-video bg-black rounded-xl overflow-hidden border-2 border-muted">
            <video
              ref={videoRef}
              className="absolute inset-0 w-full h-full object-cover"
              playsInline
              muted
            />

            {/* Overlay when idle / requesting */}
            {(scanState === "idle" || scanState === "requesting") && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 text-white gap-3">
                <Camera className="w-14 h-14 opacity-40" />
                <p className="text-sm opacity-60">
                  {isRequesting ? "Kamera izni isteniyor..." : "Kamera kapalı"}
                </p>
              </div>
            )}

            {/* Scanning crosshair */}
            {isScanning && (
              <div className="absolute inset-0 pointer-events-none">
                {/* Dimmed edges */}
                <div className="absolute inset-0 bg-black/30" />
                {/* Bright center box */}
                <div className="absolute inset-[20%] border-2 border-white/80 rounded-md shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
                {/* Corner accents */}
                <div className="absolute inset-[20%]">
                  <span className="absolute top-0 left-0 w-5 h-5 border-t-4 border-l-4 border-primary rounded-tl-sm" />
                  <span className="absolute top-0 right-0 w-5 h-5 border-t-4 border-r-4 border-primary rounded-tr-sm" />
                  <span className="absolute bottom-0 left-0 w-5 h-5 border-b-4 border-l-4 border-primary rounded-bl-sm" />
                  <span className="absolute bottom-0 right-0 w-5 h-5 border-b-4 border-r-4 border-primary rounded-br-sm" />
                </div>
                {/* Scan line */}
                <div className="absolute inset-x-[20%] top-[20%] bottom-[20%] overflow-hidden rounded-md">
                  <div className="w-full h-0.5 bg-primary/90 shadow-[0_0_8px_2px_rgba(99,102,241,0.6)] animate-[scan_2s_ease-in-out_infinite]" />
                </div>
              </div>
            )}

            {/* Found state */}
            {scanState === "found" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-green-900/80 text-white gap-2">
                <CheckCircle2 className="w-12 h-12 text-green-300" />
                <p className="text-sm font-medium">Barkod okundu, yönlendiriliyor...</p>
              </div>
            )}
          </div>

          {/* Error alert */}
          {scanState === "error" && errorMsg && (
            <Alert variant="destructive" className="w-full">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Kamera açılamadı</AlertTitle>
              <AlertDescription className="mt-1 text-sm leading-relaxed">{errorMsg}</AlertDescription>
            </Alert>
          )}

          {/* Scanned result */}
          {scanState === "found" && scannedBarcode && (
            <Alert className="w-full bg-green-50 border-green-200">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <AlertTitle className="text-green-800">Barkod Okundu</AlertTitle>
              <AlertDescription className="font-mono text-base text-green-700 mt-1">{scannedBarcode}</AlertDescription>
            </Alert>
          )}

          {/* Action buttons */}
          <div className="flex gap-3">
            {scanState === "idle" && (
              <Button size="lg" onClick={startScanning} className="gap-2">
                <Camera className="w-5 h-5" />
                Kamerayı Başlat
              </Button>
            )}
            {isRequesting && (
              <Button size="lg" disabled className="gap-2">
                <RefreshCw className="w-4 h-4 animate-spin" />
                İzin Bekleniyor...
              </Button>
            )}
            {isScanning && (
              <Button variant="destructive" size="lg" onClick={handleStop} className="gap-2">
                Kamerayı Kapat
              </Button>
            )}
            {scanState === "error" && (
              <Button size="lg" onClick={handleRetry} className="gap-2">
                <RefreshCw className="w-4 h-4" />
                Tekrar Dene
              </Button>
            )}
          </div>

          {/* Tips */}
          {isScanning && (
            <p className="text-xs text-muted-foreground text-center max-w-xs">
              Barkodu çerçeve içine getirin. Yeterli ışık olduğundan emin olun.
            </p>
          )}
        </div>
      </Card>

      {/* Manual entry */}
      <Card className="p-6">
        <div className="flex items-center gap-2 mb-4">
          <Keyboard className="w-4 h-4 text-muted-foreground" />
          <h3 className="text-base font-semibold">Manuel Barkod Girişi</h3>
        </div>
        <form onSubmit={handleManualSubmit} className="flex gap-2">
          <Input
            placeholder="Barkod numarasını yazın..."
            value={manualBarcode}
            onChange={(e) => setManualBarcode(e.target.value)}
            className="flex-1 font-mono"
          />
          <Button type="submit" disabled={!manualBarcode.trim()}>
            Sorgula
          </Button>
        </form>
        <p className="text-xs text-muted-foreground mt-2">
          Kamera çalışmıyorsa barkod numarasını buraya girin.
        </p>
      </Card>
    </div>
  );
}
