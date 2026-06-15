import { useState } from "react";
import {
  useListTasks, getListTasksQueryKey,
  useCreateTask, useUpdateTask, useDeleteTask,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { CheckSquare, Plus, Trash2, Check, Clock, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { tr } from "date-fns/locale";

const PRIORITY_LABELS: Record<string, { label: string; color: string }> = {
  high: { label: "Yüksek", color: "bg-red-100 text-red-700 border-red-200" },
  medium: { label: "Orta", color: "bg-yellow-100 text-yellow-700 border-yellow-200" },
  low: { label: "Düşük", color: "bg-green-100 text-green-700 border-green-200" },
};

export default function Tasks() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"all" | "pending" | "completed">("pending");
  const [showDialog, setShowDialog] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", assignedTo: "", dueDate: "", priority: "medium" as const });

  const params = filter === "all" ? {} : { completed: filter === "completed" };
  const { data: tasks, isLoading } = useListTasks(params, { query: { queryKey: getListTasksQueryKey(params) } });
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: getListTasksQueryKey({}) });
    qc.invalidateQueries({ queryKey: getListTasksQueryKey({ completed: false }) });
    qc.invalidateQueries({ queryKey: getListTasksQueryKey({ completed: true }) });
    qc.invalidateQueries({ queryKey: ["/api/dashboard/summary"] });
  };

  const handleCreate = () => {
    if (!form.title.trim()) return;
    createTask.mutate(
      { data: { title: form.title, description: form.description || null, assignedTo: form.assignedTo || null, dueDate: form.dueDate || null, priority: form.priority } },
      {
        onSuccess: () => {
          setShowDialog(false);
          setForm({ title: "", description: "", assignedTo: "", dueDate: "", priority: "medium" });
          invalidate();
        },
      }
    );
  };

  const handleToggle = (id: number, completed: boolean) => {
    updateTask.mutate({ id, data: { completed: !completed } }, { onSuccess: invalidate });
  };

  const handleDelete = (id: number) => {
    deleteTask.mutate({ id }, { onSuccess: invalidate });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Görevler</h1>
          <p className="text-muted-foreground">Çalışan görev listesi ve iş takibi.</p>
        </div>
        <Button onClick={() => setShowDialog(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Yeni Görev
        </Button>
      </div>

      <div className="flex gap-2">
        {(["pending", "all", "completed"] as const).map((f) => (
          <Button
            key={f}
            variant={filter === f ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter(f)}
          >
            {f === "pending" ? "Bekleyen" : f === "completed" ? "Tamamlanan" : "Tümü"}
          </Button>
        ))}
      </div>

      <div className="grid gap-3">
        {isLoading ? (
          <div className="text-center py-8 text-muted-foreground">Yükleniyor...</div>
        ) : !tasks?.length ? (
          <Card className="p-12 text-center flex flex-col items-center border-dashed">
            <CheckSquare className="w-12 h-12 text-muted-foreground/30 mb-4" />
            <h3 className="text-lg font-medium">Görev Yok</h3>
            <p className="text-muted-foreground mt-1">
              {filter === "pending" ? "Bekleyen görev bulunmuyor." : filter === "completed" ? "Henüz tamamlanan görev yok." : "Henüz görev oluşturulmamış."}
            </p>
          </Card>
        ) : (
          tasks.map((task) => {
            const p = PRIORITY_LABELS[task.priority] ?? PRIORITY_LABELS.medium;
            const isOverdue = task.dueDate && !task.completed && new Date(task.dueDate) < new Date();
            return (
              <Card key={task.id} className={`p-4 flex gap-4 items-start transition-opacity ${task.completed ? "opacity-60" : ""}`}>
                <button
                  onClick={() => handleToggle(task.id, task.completed)}
                  className={`mt-0.5 w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                    task.completed ? "bg-green-500 border-green-500 text-white" : "border-gray-300 hover:border-green-400"
                  }`}
                >
                  {task.completed && <Check className="w-3 h-3" />}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start gap-2 flex-wrap">
                    <span className={`font-semibold ${task.completed ? "line-through text-muted-foreground" : ""}`}>
                      {task.title}
                    </span>
                    <Badge variant="outline" className={`text-xs ${p.color}`}>{p.label}</Badge>
                    {isOverdue && (
                      <Badge variant="outline" className="text-xs bg-red-50 text-red-600 border-red-200">
                        <AlertCircle className="w-3 h-3 mr-1" />
                        Gecikmiş
                      </Badge>
                    )}
                  </div>
                  {task.description && (
                    <p className="text-sm text-muted-foreground mt-0.5">{task.description}</p>
                  )}
                  <div className="flex gap-4 mt-1.5 text-xs text-muted-foreground flex-wrap">
                    {task.assignedTo && <span>Sorumlu: <span className="font-medium text-foreground">{task.assignedTo}</span></span>}
                    {task.dueDate && (
                      <span className={`flex items-center gap-1 ${isOverdue ? "text-red-500 font-medium" : ""}`}>
                        <Clock className="w-3 h-3" />
                        {format(new Date(task.dueDate), "dd MMM yyyy", { locale: tr })}
                      </span>
                    )}
                    {task.productName && <span>Ürün: <span className="font-medium text-foreground">{task.productName}</span></span>}
                  </div>
                </div>

                <Button
                  variant="ghost"
                  size="icon"
                  className="shrink-0 text-muted-foreground hover:text-red-500"
                  onClick={() => handleDelete(task.id)}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </Card>
            );
          })
        )}
      </div>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Yeni Görev Ekle</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium mb-1.5 block">Başlık *</label>
              <Input
                placeholder="Görev başlığı"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1.5 block">Açıklama</label>
              <Input
                placeholder="Opsiyonel açıklama"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium mb-1.5 block">Sorumlu</label>
                <Input
                  placeholder="Çalışan adı"
                  value={form.assignedTo}
                  onChange={(e) => setForm((f) => ({ ...f, assignedTo: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1.5 block">Bitiş Tarihi</label>
                <Input
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
                />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium mb-1.5 block">Öncelik</label>
              <Select value={form.priority} onValueChange={(v) => setForm((f) => ({ ...f, priority: v as any }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="high">Yüksek</SelectItem>
                  <SelectItem value="medium">Orta</SelectItem>
                  <SelectItem value="low">Düşük</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>İptal</Button>
            <Button onClick={handleCreate} disabled={!form.title.trim() || createTask.isPending}>
              {createTask.isPending ? "Kaydediliyor..." : "Kaydet"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
