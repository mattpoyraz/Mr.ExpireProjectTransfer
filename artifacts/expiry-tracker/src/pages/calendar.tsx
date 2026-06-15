import { useState, useMemo } from "react";
import { useListProducts, getListProductsQueryKey, Product } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import {
  ChevronLeft, ChevronRight, X,
  CalendarDays, Package,
} from "lucide-react";
import {
  format, startOfMonth, endOfMonth, startOfWeek, endOfWeek,
  eachDayOfInterval, isSameMonth, isSameDay, isToday, addMonths, subMonths,
  parseISO,
} from "date-fns";
import { tr } from "date-fns/locale";

const DAYS_TR = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

const STATUS_DOT: Record<string, string> = {
  expired: "bg-gray-900",
  warning_7: "bg-red-500",
  warning_14: "bg-orange-500",
  warning_30: "bg-yellow-400",
  safe: "bg-green-500",
};

const STATUS_BADGE: Record<string, string> = {
  expired: "bg-gray-900 text-white border-gray-900",
  warning_7: "bg-red-100 text-red-700 border-red-300",
  warning_14: "bg-orange-100 text-orange-700 border-orange-300",
  warning_30: "bg-yellow-100 text-yellow-700 border-yellow-300",
  safe: "bg-green-100 text-green-700 border-green-300",
};

const STATUS_LABEL: Record<string, string> = {
  expired: "Süresi Geçmiş",
  warning_7: "Kritik",
  warning_14: "Uyarı",
  warning_30: "Dikkat",
  safe: "Güvenli",
};

// Priority order for rendering (worst first)
const STATUS_PRIORITY: Record<string, number> = {
  expired: 0, warning_7: 1, warning_14: 2, warning_30: 3, safe: 4,
};

type DayProducts = Map<string, Product[]>;

export default function Calendar() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);

  const { data: products, isLoading } = useListProducts(
    {},
    { query: { queryKey: getListProductsQueryKey({}) } }
  );

  // Map expiryDate → products
  const dayProducts: DayProducts = useMemo(() => {
    const map = new Map<string, Product[]>();
    if (!products) return map;
    for (const p of products) {
      const key = p.expiryDate.slice(0, 10); // "YYYY-MM-DD"
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(p);
    }
    return map;
  }, [products]);

  // Compute calendar grid (always Mon–Sun)
  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [currentMonth]);

  const selectedKey = selectedDay ? format(selectedDay, "yyyy-MM-dd") : null;
  const selectedProducts = selectedKey ? (dayProducts.get(selectedKey) ?? []) : [];

  // Sort selected products: expired → critical → warning → safe
  const sortedSelected = [...selectedProducts].sort(
    (a, b) => STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status]
  );

  // Summary counts for current month
  const monthSummary = useMemo(() => {
    if (!products) return { expired: 0, critical: 0, warning: 0, safe: 0 };
    const monthStr = format(currentMonth, "yyyy-MM");
    let expired = 0, critical = 0, warning = 0, safe = 0;
    for (const p of products) {
      if (!p.expiryDate.startsWith(monthStr)) continue;
      if (p.status === "expired") expired++;
      else if (p.status === "warning_7") critical++;
      else if (p.status === "warning_14" || p.status === "warning_30") warning++;
      else safe++;
    }
    return { expired, critical, warning, safe };
  }, [products, currentMonth]);

  const getDotColors = (day: Date): string[] => {
    const key = format(day, "yyyy-MM-dd");
    const prods = dayProducts.get(key);
    if (!prods?.length) return [];
    // Unique statuses, sorted by priority
    const statuses = [...new Set(prods.map((p) => p.status))].sort(
      (a, b) => STATUS_PRIORITY[a] - STATUS_PRIORITY[b]
    );
    return statuses.map((s) => STATUS_DOT[s] ?? "bg-gray-400");
  };

  const getCellBg = (day: Date) => {
    if (!isSameMonth(day, currentMonth)) return "";
    const key = format(day, "yyyy-MM-dd");
    const prods = dayProducts.get(key);
    if (!prods?.length) return "";
    const topStatus = [...prods].sort(
      (a, b) => STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status]
    )[0].status;
    const map: Record<string, string> = {
      expired: "bg-gray-900/8",
      warning_7: "bg-red-50",
      warning_14: "bg-orange-50",
      warning_30: "bg-yellow-50",
      safe: "bg-green-50",
    };
    return map[topStatus] ?? "";
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Takvim</h1>
          <p className="text-muted-foreground">Son kullanma tarihlerine göre aylık görünüm.</p>
        </div>
      </div>

      {/* Month summary pills */}
      {!isLoading && (
        <div className="flex flex-wrap gap-2">
          {monthSummary.expired > 0 && (
            <Badge variant="outline" className="bg-gray-100 text-gray-800 border-gray-300 gap-1.5">
              <span className="w-2 h-2 rounded-full bg-gray-900 inline-block" />
              {monthSummary.expired} süresi geçmiş
            </Badge>
          )}
          {monthSummary.critical > 0 && (
            <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 gap-1.5">
              <span className="w-2 h-2 rounded-full bg-red-500 inline-block" />
              {monthSummary.critical} kritik (≤7 gün)
            </Badge>
          )}
          {monthSummary.warning > 0 && (
            <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200 gap-1.5">
              <span className="w-2 h-2 rounded-full bg-orange-500 inline-block" />
              {monthSummary.warning} uyarı
            </Badge>
          )}
          {monthSummary.safe > 0 && (
            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 gap-1.5">
              <span className="w-2 h-2 rounded-full bg-green-500 inline-block" />
              {monthSummary.safe} güvenli
            </Badge>
          )}
        </div>
      )}

      <div className="flex gap-6 items-start">
        {/* Calendar card */}
        <Card className="flex-1 overflow-hidden min-w-0">
          {/* Month navigation */}
          <div className="flex items-center justify-between px-5 py-4 border-b">
            <Button variant="ghost" size="icon" onClick={() => { setCurrentMonth(subMonths(currentMonth, 1)); setSelectedDay(null); }}>
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <h2 className="text-lg font-semibold capitalize">
              {format(currentMonth, "MMMM yyyy", { locale: tr })}
            </h2>
            <Button variant="ghost" size="icon" onClick={() => { setCurrentMonth(addMonths(currentMonth, 1)); setSelectedDay(null); }}>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>

          {/* Day headers */}
          <div className="grid grid-cols-7 border-b">
            {DAYS_TR.map((d) => (
              <div key={d} className="py-2 text-center text-xs font-semibold text-muted-foreground tracking-wide">
                {d}
              </div>
            ))}
          </div>

          {/* Calendar grid */}
          {isLoading ? (
            <div className="h-96 flex items-center justify-center text-muted-foreground">
              Yükleniyor...
            </div>
          ) : (
            <div className="grid grid-cols-7">
              {calendarDays.map((day, idx) => {
                const inMonth = isSameMonth(day, currentMonth);
                const today = isToday(day);
                const selected = selectedDay ? isSameDay(day, selectedDay) : false;
                const dots = getDotColors(day);
                const cellBg = getCellBg(day);
                const key = format(day, "yyyy-MM-dd");
                const count = dayProducts.get(key)?.length ?? 0;

                return (
                  <button
                    key={idx}
                    onClick={() => {
                      if (!inMonth) return;
                      setSelectedDay(isSameDay(day, selectedDay ?? new Date(0)) ? null : day);
                    }}
                    disabled={!inMonth}
                    className={[
                      "relative min-h-[72px] p-2 text-left border-r border-b transition-colors",
                      "last:border-r-0 [&:nth-child(7n)]:border-r-0",
                      inMonth ? "hover:bg-accent/50 cursor-pointer" : "opacity-30 cursor-default",
                      cellBg,
                      selected ? "ring-2 ring-inset ring-primary bg-primary/5" : "",
                      today ? "font-bold" : "",
                    ].join(" ")}
                  >
                    {/* Day number */}
                    <span className={[
                      "text-sm leading-none",
                      today
                        ? "inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs"
                        : inMonth ? "text-foreground" : "text-muted-foreground",
                    ].join(" ")}>
                      {format(day, "d")}
                    </span>

                    {/* Product count badge */}
                    {inMonth && count > 0 && (
                      <span className="absolute top-2 right-2 text-xs font-semibold text-muted-foreground">
                        {count}
                      </span>
                    )}

                    {/* Status dots */}
                    {inMonth && dots.length > 0 && (
                      <div className="flex gap-1 mt-1.5 flex-wrap">
                        {dots.slice(0, 4).map((color, i) => (
                          <span key={i} className={`w-2 h-2 rounded-full ${color} shrink-0`} />
                        ))}
                        {dots.length > 4 && (
                          <span className="text-[10px] text-muted-foreground">+{dots.length - 4}</span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Legend */}
          <div className="px-5 py-3 border-t bg-muted/30 flex flex-wrap gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-gray-900" /> Süresi geçmiş</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-red-500" /> 7 gün</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-orange-500" /> 14 gün</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-yellow-400" /> 30 gün</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-green-500" /> Güvenli</span>
          </div>
        </Card>

        {/* Day detail panel */}
        {selectedDay && (
          <Card className="w-80 shrink-0 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/30">
              <div>
                <p className="font-semibold capitalize">
                  {format(selectedDay, "d MMMM yyyy", { locale: tr })}
                </p>
                <p className="text-xs text-muted-foreground">
                  {sortedSelected.length} ürün
                </p>
              </div>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setSelectedDay(null)}>
                <X className="w-4 h-4" />
              </Button>
            </div>

            {sortedSelected.length === 0 ? (
              <div className="py-10 text-center">
                <CalendarDays className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">Bu gün ürün yok.</p>
              </div>
            ) : (
              <div className="divide-y max-h-[600px] overflow-y-auto">
                {sortedSelected.map((product) => (
                  <Link
                    key={product.id}
                    href={`/products/${product.id}`}
                    className="flex items-start gap-3 p-4 hover:bg-accent/40 transition-colors block"
                  >
                    {/* Status stripe */}
                    <div className={`w-1 self-stretch rounded-full shrink-0 ${STATUS_DOT[product.status]}`} />

                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{product.name}</p>
                      {product.brand && (
                        <p className="text-xs text-muted-foreground">{product.brand}</p>
                      )}
                      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        <Badge
                          variant="outline"
                          className={`text-[10px] px-1.5 py-0.5 ${STATUS_BADGE[product.status]}`}
                        >
                          {STATUS_LABEL[product.status]}
                        </Badge>
                        {product.shelfLocation && (
                          <span className="text-[10px] text-muted-foreground font-mono">
                            {product.shelfLocation}
                          </span>
                        )}
                        {product.categoryName && (
                          <span className="text-[10px] text-muted-foreground">
                            {product.categoryName}
                          </span>
                        )}
                      </div>
                      {product.boxQuantity != null && (
                        <p className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-1">
                          <Package className="w-3 h-3" />
                          {product.boxQuantity} koli
                        </p>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {/* Quick add button for this date */}
            <div className="p-3 border-t">
              <Link href={`/products/new?expiryDate=${format(selectedDay, "yyyy-MM-dd")}`}>
                <Button variant="outline" size="sm" className="w-full">
                  Bu tarihe ürün ekle
                </Button>
              </Link>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
