import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "@/components/layout";
import Dashboard from "@/pages/dashboard";
import ProductsList from "@/pages/products-list";
import BarcodeScanner from "@/pages/barcode-scanner";
import Alerts from "@/pages/alerts";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient();

// Stubs for remaining pages
const ProductForm = () => <div className="p-8">Yeni Ürün Ekle (Yapım Aşamasında)</div>;
const ProductDetail = () => <div className="p-8">Ürün Detayı (Yapım Aşamasında)</div>;
const Calendar = () => <div className="p-8">Takvim (Yapım Aşamasında)</div>;
const Tasks = () => <div className="p-8">Görevler (Yapım Aşamasında)</div>;
const Settings = () => <div className="p-8">Ayarlar (Yapım Aşamasında)</div>;

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/products" component={ProductsList} />
        <Route path="/products/new" component={ProductForm} />
        <Route path="/products/:id" component={ProductDetail} />
        <Route path="/barcode" component={BarcodeScanner} />
        <Route path="/calendar" component={Calendar} />
        <Route path="/alerts" component={Alerts} />
        <Route path="/tasks" component={Tasks} />
        <Route path="/settings" component={Settings} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
