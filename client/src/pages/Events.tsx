import { useState, useMemo } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, Edit, Trash2, RotateCcw, Upload, FileSpreadsheet, Download, CheckCircle, AlertTriangle, Calendar, Search, X } from "lucide-react";
import { FileDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { EventForm } from "@/components/EventForm";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

type FilterType = "todos" | "ativos" | "concluidos";

// Safely format a date field that may come as a Date object or a 'YYYY-MM-DD' string
function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "";
  // Extract YYYY-MM-DD from ISO string to avoid UTC offset shifting the day
  // MySQL DATE fields come back as Date objects with time 04:00:00Z (UTC-3 offset)
  // Using toISOString().slice(0,10) gives the correct calendar date regardless of timezone
  let isoStr: string;
  if (value instanceof Date) {
    isoStr = value.toISOString().slice(0, 10); // "2026-05-06"
  } else {
    // If it's already a date string like "2026-05-06" or ISO string
    isoStr = value.length >= 10 ? value.slice(0, 10) : value;
  }
  // Parse as local date by appending T12:00:00 (noon, safe for any timezone)
  const d = new Date(isoStr + 'T12:00:00');
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString('pt-BR');
}

function isEventPast(eventDate: string | Date): boolean {
  // Compare YYYY-MM-DD strings to avoid UTC offset issues
  const todayStr = new Date().toLocaleDateString('en-CA'); // "2026-05-21"
  const eventStr = eventDate instanceof Date
    ? eventDate.toISOString().slice(0, 10)
    : eventDate.slice(0, 10);
  return eventStr < todayStr;
}

export default function Events() {
  const { user } = useAuth();
  const { data: events, isLoading } = trpc.events.list.useQuery();
  const [selectedEvent, setSelectedEvent] = useState<any | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [filter, setFilter] = useState<FilterType>("todos");
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const utils = trpc.useUtils();

  // Export state
  const [exportEventId, setExportEventId] = useState<number | null>(null);
  const [exportStatusFilter, setExportStatusFilter] = useState<("aprovado" | "credenciado" | "pendente" | "rejeitado")[]>(["aprovado", "credenciado"]);
  const toggleExportStatus = (status: "aprovado" | "credenciado" | "pendente" | "rejeitado") => {
    setExportStatusFilter(prev =>
      prev.includes(status) ? prev.filter(s => s !== status) : [...prev, status]
    );
  };
  const exportEventFull = trpc.exports.exportEventFull.useMutation({
    onSuccess: (data) => {
      toast.success(`Exportação gerada! ${data.totalExported} registro(s).`);
      window.open(data.url, "_blank");
      setExportEventId(null);
    },
    onError: (err) => toast.error(err.message || "Erro ao exportar"),
  });

  // Perfis com permissão de exportação
  const canExport = user?.role === "admin" || user?.role === "tecnologia" || user?.role === "esporte";

  // Batch import state
  const [batchImportOpen, setBatchImportOpen] = useState(false);
  const [batchFile, setBatchFile] = useState<File | null>(null);
  const [batchStep, setBatchStep] = useState<"upload" | "preview" | "done">("upload");
  const [batchPreviewData, setBatchPreviewData] = useState<any[]>([]);
  const [batchAllData, setBatchAllData] = useState<any[]>([]);
  const [batchParseErrors, setBatchParseErrors] = useState<any[]>([]);
  const [batchResult, setBatchResult] = useState<any>(null);

  const updateMutation = trpc.events.update.useMutation({
    onSuccess: () => {
      toast.success("Evento atualizado com sucesso!");
      utils.events.list.invalidate();
    },
    onError: (error) => toast.error(error.message || "Erro ao atualizar evento"),
  });

  const deleteMutation = trpc.events.delete.useMutation({
    onSuccess: () => {
      toast.success("Evento excluído com sucesso!");
      utils.events.list.invalidate();
      utils.dashboard.stats.invalidate();
    },
    onError: (error) => {
      toast.error(error.message || "Erro ao excluir evento");
    },
  });

  const downloadTemplateMutation = trpc.exports.downloadEventsTemplate.useMutation({
    onSuccess: (data: any) => {
      window.open(data.url, "_blank");
      toast.success("Template baixado com sucesso!");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const parseBatchMutation = trpc.batchImports.batchImportEvents.useMutation({
    onSuccess: (data: any) => {
      if (!data.success && data.totalRows === 0) {
        setBatchParseErrors(data.errors || []);
        toast.error(`Arquivo inválido: ${data.errors?.length || 0} erros encontrados.`);
        return;
      }
      setBatchPreviewData(data.preview || []);
      setBatchAllData(data.allData || []);
      setBatchParseErrors(data.errors || []);
      setBatchStep("preview");
      toast.success(`Arquivo lido: ${data.totalRows} evento(s) encontrado(s).`);
    },
    onError: (err: any) => toast.error(err.message),
  });

  const confirmBatchMutation = trpc.batchImports.confirmBatchImportEvents.useMutation({
    onSuccess: (data: any) => {
      setBatchResult(data);
      setBatchStep("done");
      utils.events.list.invalidate();
      utils.dashboard.stats.invalidate();
      if (data.success) {
        toast.success(`Importação concluída! ${data.successRows} evento(s) criado(s).`);
      } else {
        toast.warning(`Importação parcial: ${data.successRows} sucesso, ${data.errorRows} erros.`);
      }
    },
    onError: (err: any) => toast.error(err.message),
  });

  async function handleBatchUpload() {
    if (!batchFile) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = (e.target?.result as string).split(",")[1];
      parseBatchMutation.mutate({
        fileBuffer: base64,
        fileName: batchFile.name,
      });
    };
    reader.readAsDataURL(batchFile);
  }

  function handleBatchConfirm() {
    if (!batchAllData.length) return;
    confirmBatchMutation.mutate({ events: batchAllData });
  }

  function resetBatchImport() {
    setBatchFile(null);
    setBatchStep("upload");
    setBatchPreviewData([]);
    setBatchAllData([]);
    setBatchParseErrors([]);
    setBatchResult(null);
    setBatchImportOpen(false);
  }

  const handleDelete = (eventId: number, eventName: string) => {
    if (confirm(`Tem certeza que deseja excluir o evento "${eventName}"?`)) {
      deleteMutation.mutate({ id: eventId });
    }
  };

  const getEffectiveStatus = (event: any): string => {
    if (event.status === "concluido") return "concluido";
    if (isEventPast(event.eventDate)) return "concluido";
    return event.status;
  };

  const getStatusBadge = (effectiveStatus: string) => {
    const variants: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; className?: string }> = {
      aberto: { label: "Aberto", variant: "default" },
      em_verificacao: { label: "Em Verificação", variant: "secondary" },
      extraido: { label: "Extraído", variant: "outline" },
      enviado: { label: "Enviado", variant: "outline" },
      concluido: { label: "Concluído", variant: "secondary", className: "bg-gray-200 text-gray-700 hover:bg-gray-200" },
    };
    const config = variants[effectiveStatus] || { label: effectiveStatus, variant: "outline" as const };
    return <Badge variant={config.variant} className={config.className}>{config.label}</Badge>;
  };

  const filteredEvents = useMemo(() => {
    if (!events) return [];
    return events.filter((event) => {
      // Status filter
      const effectiveStatus = getEffectiveStatus(event);
      if (filter === "ativos" && effectiveStatus === "concluido") return false;
      if (filter === "concluidos" && effectiveStatus !== "concluido") return false;

      // Text search: name, location, confronto
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = event.name?.toLowerCase().includes(q);
        const matchLocation = event.location?.toLowerCase().includes(q);
        const matchConfronto = (event as any).confronto?.toLowerCase().includes(q);
        const matchWo = event.wo?.toLowerCase().includes(q);
        if (!matchName && !matchLocation && !matchConfronto && !matchWo) return false;
      }

      // Date range filter — extract YYYY-MM-DD from Date objects to avoid UTC offset
      const toDateStr = (v: string | Date): string =>
        v instanceof Date ? v.toISOString().slice(0, 10) : v.slice(0, 10);
      if (dateFrom) {
        const evDateStr = toDateStr(event.eventDate);
        if (evDateStr < dateFrom) return false;
      }
      if (dateTo) {
        const evDateStr = toDateStr(event.eventDate);
        if (evDateStr > dateTo) return false;
      }

      return true;
    });
  }, [events, filter, searchQuery, dateFrom, dateTo]);

  const counts = useMemo(() => {
    if (!events) return { todos: 0, ativos: 0, concluidos: 0 };
    return events.reduce(
      (acc, event) => {
        const effectiveStatus = getEffectiveStatus(event);
        acc.todos++;
        if (effectiveStatus === "concluido") acc.concluidos++;
        else acc.ativos++;
        return acc;
      },
      { todos: 0, ativos: 0, concluidos: 0 }
    );
  }, [events]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold">Eventos</h1>
        </div>
        <p className="text-muted-foreground">Carregando eventos...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Eventos</h1>
          <p className="text-muted-foreground">
            Gerencie eventos esportivos e credenciamento
          </p>
        </div>
        {user?.role === 'admin' && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => downloadTemplateMutation.mutate()}
              disabled={downloadTemplateMutation.isPending}
            >
              <Download className="mr-2 h-4 w-4" />
              {downloadTemplateMutation.isPending ? "Baixando..." : "Template Excel"}
            </Button>
            <Button
              variant="outline"
              onClick={() => setBatchImportOpen(true)}
            >
              <Upload className="mr-2 h-4 w-4" />
              Importar em Lote
            </Button>
            <Button onClick={() => {
              setSelectedEvent(null);
              setFormOpen(true);
            }}>
              <Plus className="mr-2 h-4 w-4" />
              Novo Evento
            </Button>
          </div>
        )}
      </div>

      {/* Filter tabs + search + date range */}
      <div className="space-y-3">
        {/* Status tabs */}
        <div className="flex gap-2">
          {(["todos", "ativos", "concluidos"] as FilterType[]).map((f) => (
            <Button
              key={f}
              variant={filter === f ? "default" : "outline"}
              size="sm"
              onClick={() => setFilter(f)}
            >
              {f === "todos" && `Todos (${counts.todos})`}
              {f === "ativos" && `Ativos (${counts.ativos})`}
              {f === "concluidos" && `Concluídos (${counts.concluidos})`}
            </Button>
          ))}
        </div>

        {/* Search + date range */}
        <div className="flex flex-wrap gap-3 items-center">
          {/* Text search */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              placeholder="Buscar por nome, local, confronto ou WO..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-9"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Date from */}
          <div className="flex items-center gap-2">
            <label className="text-sm text-muted-foreground whitespace-nowrap">De:</label>
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-[150px]"
            />
          </div>

          {/* Date to */}
          <div className="flex items-center gap-2">
            <label className="text-sm text-muted-foreground whitespace-nowrap">Até:</label>
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-[150px]"
            />
          </div>

          {/* Clear filters button — only when any filter is active */}
          {(searchQuery || dateFrom || dateTo) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { setSearchQuery(""); setDateFrom(""); setDateTo(""); }}
              className="text-muted-foreground"
            >
              <X className="mr-1 h-3 w-3" />
              Limpar filtros
            </Button>
          )}

          {/* Result count when filters active */}
          {(searchQuery || dateFrom || dateTo) && (
            <span className="text-sm text-muted-foreground">
              {filteredEvents.length} evento{filteredEvents.length !== 1 ? "s" : ""} encontrado{filteredEvents.length !== 1 ? "s" : ""}
            </span>
          )}
        </div>
      </div>

      <div className="grid gap-4">
        {filteredEvents.length > 0 ? (
          filteredEvents.map((event) => {
            const effectiveStatus = getEffectiveStatus(event);
            const isConcluded = effectiveStatus === "concluido";
            return (
              <Card key={event.id} className={isConcluded ? "opacity-75" : ""}>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      {(event as any).confronto ? (
                        <>
                          <CardTitle className="text-base font-bold uppercase tracking-wide">{(event as any).confronto}</CardTitle>
                          <p className="text-sm text-muted-foreground mt-0.5 font-medium">{event.name}</p>
                        </>
                      ) : (
                        <CardTitle>{event.name}</CardTitle>
                      )}
                      <CardDescription className="mt-1">
                        {event.location && `${event.location} • `}
                        {formatDate(event.eventDate)}
                      </CardDescription>
                    </div>
                    {getStatusBadge(effectiveStatus)}
                  </div>
                </CardHeader>
                <CardContent>
                  {user?.role === 'admin' && (
                    <div className="flex gap-2 mb-4">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedEvent(event);
                          setFormOpen(true);
                        }}
                      >
                        <Edit className="mr-2 h-4 w-4" />
                        Editar
                      </Button>
                      {isConcluded && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (confirm(`Deseja reabrir o evento "${event.name}"?`)) {
                              updateMutation.mutate({ id: event.id, status: "aberto" });
                            }
                          }}
                          disabled={updateMutation.isPending}
                        >
                          <RotateCcw className="mr-2 h-4 w-4" />
                          Reabrir
                        </Button>
                      )}
                      {!isConcluded && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (confirm(`Deseja encerrar o evento "${event.name}"?`)) {
                              updateMutation.mutate({ id: event.id, status: "concluido" });
                            }
                          }}
                          disabled={updateMutation.isPending}
                        >
                          Encerrar
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleDelete(event.id, event.name)}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Excluir
                      </Button>
                      {canExport && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setExportEventId(event.id)}
                          disabled={exportEventFull.isPending}
                        >
                          <FileDown className="mr-2 h-4 w-4" />
                          Exportar
                        </Button>
                      )}
                    </div>
                  )}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    {event.wo && (
                      <div>
                        <p className="text-muted-foreground">WO</p>
                        <p className="font-medium">{event.wo}</p>
                      </div>
                    )}
                    {event.federation && (
                      <div>
                        <p className="text-muted-foreground">Federação</p>
                        <p className="font-medium">{event.federation}</p>
                      </div>
                    )}
                    {event.eventType && (
                      <div>
                        <p className="text-muted-foreground">Tipo</p>
                        <p className="font-medium">{event.eventType}</p>
                      </div>
                    )}
                    {event.credentialReleaseDate && (
                      <div>
                        <p className="text-muted-foreground">Fechamento</p>
                        <p className="font-medium">
                          {formatDate(event.credentialReleaseDate)}
                        </p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })
        ) : (
          <Card>
            <CardContent className="py-10 text-center text-muted-foreground">
              {filter === "concluidos"
                ? "Nenhum evento concluído"
                : filter === "ativos"
                ? "Nenhum evento ativo"
                : "Nenhum evento cadastrado"}
            </CardContent>
          </Card>
        )}
      </div>

      <EventForm
        open={formOpen}
        onOpenChange={setFormOpen}
        event={selectedEvent}
      />

      {/* Batch Import Modal */}
      {batchImportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-background rounded-lg shadow-xl p-6 w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold mb-1 flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-primary" />
              Importar Eventos em Lote
            </h2>
            <p className="text-sm text-muted-foreground mb-4">
              Use o botão <strong>Template Excel</strong> para baixar o modelo correto antes de importar.
            </p>

            {/* Step: Upload */}
            {batchStep === "upload" && (
              <div className="space-y-4">
                <div
                  className="border-2 border-dashed border-border rounded-lg p-8 text-center cursor-pointer hover:border-primary transition-colors"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files[0];
                    if (file) setBatchFile(file);
                  }}
                  onClick={() => document.getElementById("events-batch-input")?.click()}
                >
                  <FileSpreadsheet className="h-10 w-10 text-muted-foreground mx-auto mb-2" />
                  {batchFile ? (
                    <div>
                      <p className="font-medium text-foreground">{batchFile.name}</p>
                      <p className="text-sm text-muted-foreground">{(batchFile.size / 1024).toFixed(1)} KB</p>
                    </div>
                  ) : (
                    <div>
                      <p className="font-medium">Arraste o arquivo aqui ou clique para selecionar</p>
                      <p className="text-sm text-muted-foreground mt-1">Apenas arquivos .xlsx</p>
                    </div>
                  )}
                  <input
                    id="events-batch-input"
                    type="file"
                    accept=".xlsx"
                    className="hidden"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) setBatchFile(f); }}
                  />
                </div>

                {/* Parse errors shown during upload step */}
                {batchParseErrors.length > 0 && (
                  <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3">
                    <p className="text-sm font-medium text-destructive mb-2 flex items-center gap-1">
                      <AlertTriangle className="h-4 w-4" />
                      {batchParseErrors.length} erro(s) encontrado(s) no arquivo:
                    </p>
                    <ul className="text-xs text-destructive space-y-1 max-h-32 overflow-y-auto">
                      {batchParseErrors.map((e: any, i: number) => (
                        <li key={i}>Linha {e.row}: {e.message}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={resetBatchImport}>Cancelar</Button>
                  <Button
                    onClick={handleBatchUpload}
                    disabled={!batchFile || parseBatchMutation.isPending}
                  >
                    {parseBatchMutation.isPending ? "Lendo arquivo..." : "Próximo"}
                  </Button>
                </div>
              </div>
            )}

            {/* Step: Preview */}
            {batchStep === "preview" && (
              <div className="space-y-4">
                <div className="rounded-lg bg-muted p-3 flex items-center gap-3">
                  <Calendar className="h-5 w-5 text-primary shrink-0" />
                  <div>
                    <p className="text-sm font-medium">{batchAllData.length} evento(s) prontos para importar</p>
                    {batchParseErrors.length > 0 && (
                      <p className="text-xs text-destructive">{batchParseErrors.length} linha(s) com erro serão ignoradas</p>
                    )}
                  </div>
                </div>

                {/* Preview table */}
                <div className="rounded-lg border overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-muted">
                        <tr>
                          <th className="text-left p-2 font-medium">Nome do Evento</th>
                          <th className="text-left p-2 font-medium">Data</th>
                          <th className="text-left p-2 font-medium">Local</th>
                          <th className="text-left p-2 font-medium">Confronto</th>
                          <th className="text-left p-2 font-medium">WO</th>
                        </tr>
                      </thead>
                      <tbody>
                        {batchPreviewData.map((ev: any, i: number) => (
                          <tr key={i} className="border-t">
                            <td className="p-2 max-w-[200px] truncate">{ev.name}</td>
                            <td className="p-2 whitespace-nowrap">{ev.eventDate ? formatDate(ev.eventDate) : '-'}</td>
                            <td className="p-2 max-w-[150px] truncate">{ev.location || '-'}</td>
                            <td className="p-2 max-w-[150px] truncate">{ev.confronto || '-'}</td>
                            <td className="p-2">{ev.wo || '-'}</td>
                          </tr>
                        ))}
                        {batchAllData.length > 10 && (
                          <tr className="border-t bg-muted/50">
                            <td colSpan={5} className="p-2 text-center text-muted-foreground">
                              ... e mais {batchAllData.length - 10} evento(s)
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Parse errors in preview */}
                {batchParseErrors.length > 0 && (
                  <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3">
                    <p className="text-sm font-medium text-destructive mb-1 flex items-center gap-1">
                      <AlertTriangle className="h-4 w-4" />
                      Linhas com erro (serão ignoradas):
                    </p>
                    <ul className="text-xs text-destructive space-y-0.5 max-h-24 overflow-y-auto">
                      {batchParseErrors.map((e: any, i: number) => (
                        <li key={i}>Linha {e.row}: {e.message}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setBatchStep("upload")}>Voltar</Button>
                  <Button
                    onClick={handleBatchConfirm}
                    disabled={confirmBatchMutation.isPending || batchAllData.length === 0}
                  >
                    {confirmBatchMutation.isPending ? "Importando..." : `Confirmar Importação (${batchAllData.length})`}
                  </Button>
                </div>
              </div>
            )}

            {/* Step: Done */}
            {batchStep === "done" && batchResult && (
              <div className="space-y-4 text-center">
                <div className={`rounded-full p-4 w-16 h-16 mx-auto flex items-center justify-center ${batchResult.success ? 'bg-green-100' : 'bg-yellow-100'}`}>
                  {batchResult.success
                    ? <CheckCircle className="h-8 w-8 text-green-600" />
                    : <AlertTriangle className="h-8 w-8 text-yellow-600" />
                  }
                </div>
                <p className="font-medium text-lg">
                  {batchResult.success ? "Importação Concluída!" : "Importação Parcial"}
                </p>
                <div className="rounded-lg bg-muted p-4 text-left space-y-1">
                  <p className="text-sm"><span className="font-medium">Total processado:</span> {batchResult.totalRows}</p>
                  <p className="text-sm text-green-600"><span className="font-medium">Criados com sucesso:</span> {batchResult.successRows}</p>
                  {batchResult.errorRows > 0 && (
                    <p className="text-sm text-destructive"><span className="font-medium">Erros:</span> {batchResult.errorRows}</p>
                  )}
                </div>
                {batchResult.errors?.length > 0 && (
                  <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-left">
                    <p className="text-xs font-medium text-destructive mb-1">Detalhes dos erros:</p>
                    <ul className="text-xs text-destructive space-y-0.5 max-h-24 overflow-y-auto">
                      {batchResult.errors.map((e: any, i: number) => (
                        <li key={i}>{e.name}: {e.error}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="flex justify-end">
                  <Button onClick={resetBatchImport}>Fechar</Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {/* Export Dialog */}
      <Dialog open={!!exportEventId} onOpenChange={(open) => !open && setExportEventId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Exportar Credenciamentos</DialogTitle>
            <DialogDescription>Selecione os status que deseja incluir na exportação.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {[
              { value: "aprovado" as const, label: "Aprovado" },
              { value: "credenciado" as const, label: "Credenciado" },
            ].map(opt => (
              <div key={opt.value} className="flex items-center gap-2">
                <Checkbox
                  id={`exp-status-${opt.value}`}
                  checked={exportStatusFilter.includes(opt.value)}
                  onCheckedChange={() => toggleExportStatus(opt.value)}
                />
                <Label htmlFor={`exp-status-${opt.value}`}>{opt.label}</Label>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExportEventId(null)}>Cancelar</Button>
            <Button
              disabled={exportEventFull.isPending || exportStatusFilter.length === 0}
              onClick={() => {
                if (!exportEventId) return;
                exportEventFull.mutate({ eventId: exportEventId, statusFilter: exportStatusFilter });
              }}
            >
              {exportEventFull.isPending ? "Exportando..." : "Exportar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
