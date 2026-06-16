import { Link } from "wouter";
import { Package, ShieldCheck, CalendarDays, Bell, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function LandingPage() {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-slate-50">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 bg-white border-b border-slate-200">
        <div className="flex items-center gap-2 font-bold text-lg text-slate-900">
          <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center">
            <Package className="w-4 h-4 text-white" />
          </div>
          <span>Son Kullanma Takip</span>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/sign-in">
            <Button variant="ghost" size="sm" className="text-slate-600">
              Giriş Yap
            </Button>
          </Link>
          <Link href="/sign-up">
            <Button size="sm" className="bg-slate-900 hover:bg-slate-800 text-white">
              Hesap Oluştur
            </Button>
          </Link>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center">
        <div className="w-16 h-16 rounded-2xl bg-slate-900 flex items-center justify-center mb-6 shadow-lg">
          <Package className="w-8 h-8 text-white" />
        </div>

        <h1 className="text-4xl md:text-5xl font-bold text-slate-900 mb-4 max-w-2xl leading-tight">
          Son Kullanma Tarihlerini<br />
          <span className="text-indigo-600">Kolayca Takip Edin</span>
        </h1>

        <p className="text-lg text-slate-500 mb-10 max-w-xl">
          Ürünlerinizin son kullanma tarihlerini takip edin, uyarı alın ve 
          stok yönetiminizi verimli hale getirin.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 mb-16">
          <Link href="/sign-up">
            <Button size="lg" className="bg-slate-900 hover:bg-slate-800 text-white px-8 gap-2">
              Ücretsiz Başlayın
              <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
          <Link href="/sign-in">
            <Button size="lg" variant="outline" className="px-8 border-slate-200 text-slate-700 hover:bg-slate-100">
              Giriş Yap
            </Button>
          </Link>
        </div>

        {/* Feature cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl w-full">
          {[
            {
              icon: ShieldCheck,
              color: "text-green-600 bg-green-50",
              title: "Renk Kodlu Uyarılar",
              desc: "Kritik, yaklaşan ve güvenli ürünleri anında ayırt edin.",
            },
            {
              icon: Bell,
              color: "text-indigo-600 bg-indigo-50",
              title: "Otomatik Bildirimler",
              desc: "Son kullanma tarihi yaklaşan ürünler için e-posta alın.",
            },
            {
              icon: CalendarDays,
              color: "text-amber-600 bg-amber-50",
              title: "Takvim Görünümü",
              desc: "Tüm ürünleri aylık takvimde takip edin.",
            },
          ].map((f) => (
            <div
              key={f.title}
              className="bg-white rounded-xl border border-slate-200 p-5 text-left shadow-sm"
            >
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center mb-3 ${f.color}`}>
                <f.icon className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-slate-900 mb-1">{f.title}</h3>
              <p className="text-sm text-slate-500">{f.desc}</p>
            </div>
          ))}
        </div>
      </main>

      {/* Footer */}
      <footer className="py-5 text-center text-sm text-slate-400 border-t border-slate-200 bg-white">
        Son Kullanma Takip Sistemi &copy; {new Date().getFullYear()}
      </footer>
    </div>
  );
}
