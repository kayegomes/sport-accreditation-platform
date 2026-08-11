import { useState, useMemo } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Shield, UserPlus, UserMinus, Clock, User, Search } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { formatDate } from "@/lib/dateUtils";

function isTodayOrFuture(eventDate: string | Date | null | undefined): boolean {
  if (!eventDate) return false;

  const eventDateString = eventDate instanceof Date
    ? eventDate.toISOString().slice(0, 10)
    : eventDate.slice(0, 10);
  const now = new Date();
  const todayString = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  return eventDateString >= todayString;
}

export default function EventAccess() {
  const { user, loading: authLoading } = useAuth();
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [showGrantDialog, setShowGrantDialog] = useState(false);
  const [selectedSupplierIds, setSelectedSupplierIds] = useState<Set<number>>(new Set());
  const [notes, setNotes] = useState("");
  const [supplierSearch, setSupplierSearch] = useState("");

  const { data: events, isLoading: eventsLoading } = trpc.events.list.useQuery();
  const { data: suppliers, isLoading: suppliersLoading } = trpc.suppliers.list.useQuery();
  const { data: eventSuppliers, isLoading: eventSuppliersLoading, refetch } =
    trpc.eventSuppliers.getEventSuppliers.useQuery(
      { eventId: selectedEventId! },
      { enabled: selectedEventId !== null }
    );

  const grantAccessBatch = trpc.eventSuppliers.grantAccessBatch.useMutation({
    onSuccess: (data) => {
      if (data.skipped > 0 && data.granted === 0) {
        toast.warning(`${data.skipped} fornecedor(es) já possuem acesso a este evento.`);
      } else if (data.skipped > 0) {
        toast.success(`Acesso concedido a ${data.granted} fornecedor(es). ${data.skipped} já tinham acesso.`);
      } else {
        toast.success(`Acesso concedido a ${data.granted} fornecedor(es) com sucesso!`);
      }
      refetch();
      setShowGrantDialog(false);
      setSelectedSupplierIds(new Set());
      setNotes("");
      setSupplierSearch("");
    },
    onError: (error: any) => {
      toast.error(`Erro ao conceder acesso: ${error.message}`);
    },
  });

  const revokeAccess = trpc.eventSuppliers.revokeAccess.useMutation({
    onSuccess: () => {
      toast.success("Acesso revogado com sucesso!");
      refetch();
    },
    onError: (error: any) => {
      toast.error(`Erro ao revogar acesso: ${error.message}`);
    },
  });

  // IDs dos fornecedores que já têm acesso ativo ao evento selecionado
  const supplierIdsWithAccess = useMemo(() => {
    return new Set(
      (eventSuppliers ?? [])
        .filter((es) => es.active)
        .map((es) => es.supplierId)
    );
  }, [eventSuppliers]);

  // Fornecedores disponíveis para concessão (ativos e sem acesso ainda)
  const availableSuppliers = useMemo(() => {
    return (suppliers ?? [])
      .filter((s) => s.active && !supplierIdsWithAccess.has(s.id))
      .filter((s) =>
        supplierSearch.trim() === "" ||
        s.name.toLowerCase().includes(supplierSearch.toLowerCase())
      );
  }, [suppliers, supplierIdsWithAccess, supplierSearch]);

  const allAvailableSelected =
    availableSuppliers.length > 0 &&
    availableSuppliers.every((s) => selectedSupplierIds.has(s.id));

  const toggleSupplier = (id: number) => {
    setSelectedSupplierIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (allAvailableSelected) {
      setSelectedSupplierIds(new Set());
    } else {
      setSelectedSupplierIds(new Set(availableSuppliers.map((s) => s.id)));
    }
  };

  if (authLoading || eventsLoading || suppliersLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  if (user?.role !== "admin" && user?.role !== "tecnologia") {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Acesso Restrito
            </CardTitle>
            <CardDescription>
              Apenas administradores e tecnologiaes podem acessar esta página.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const handleGrantAccess = () => {
    if (!selectedEventId || selectedSupplierIds.size === 0) {
      toast.error("Selecione ao menos um fornecedor");
      return;
    }

    grantAccessBatch.mutate({
      eventId: selectedEventId,
      supplierIds: Array.from(selectedSupplierIds),
      notes: notes || undefined,
    });
  };

  const handleRevokeAccess = (supplierId: number) => {
    if (!selectedEventId) return;
    if (confirm("Tem certeza que deseja revogar o acesso deste fornecedor?")) {
      revokeAccess.mutate({ eventId: selectedEventId, supplierId });
    }
  };

  const handleOpenDialog = () => {
    setSelectedSupplierIds(new Set());
    setNotes("");
    setSupplierSearch("");
    setShowGrantDialog(true);
  };

  return (
    <div className="container mx-auto py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Controle de Acesso a Eventos</h1>
          <p className="text-muted-foreground mt-2">
            Gerencie quais fornecedores podem acessar cada evento
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Selecione um Evento</CardTitle>
          <CardDescription>
            Escolha um evento para gerenciar os fornecedores com acesso
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Select
            value={selectedEventId?.toString() || ""}
            onValueChange={(value) => setSelectedEventId(parseInt(value))}
          >
            <SelectTrigger>
              <SelectValue placeholder="Selecione um evento" />
            </SelectTrigger>
            <SelectContent>
              {events?.filter((event) => isTodayOrFuture(event.eventDate)).map((event) => (
                <SelectItem key={event.id} value={event.id.toString()}>
                  {event.confronto ? `${event.confronto} — ` : ""}{event.name}
                  {event.eventDate
                    ? ` · ${formatDate(event.eventDate)}`
                    : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {selectedEventId && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Fornecedores com Acesso</CardTitle>
                <CardDescription>
                  Lista de fornecedores autorizados a acessar este evento
                </CardDescription>
              </div>
              <Button onClick={handleOpenDialog}>
                <UserPlus className="mr-2 h-4 w-4" />
                Conceder Acesso
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {eventSuppliersLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
              </div>
            ) : eventSuppliers && eventSuppliers.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fornecedor</TableHead>
                    <TableHead>CNPJ</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Concedido Por</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead>Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {eventSuppliers.map((es) => (
                    <TableRow key={es.id}>
                      <TableCell className="font-medium">
                        {es.supplier?.name || "N/A"}
                      </TableCell>
                      <TableCell>{es.supplier?.cnpj || "-"}</TableCell>
                      <TableCell>
                        {es.active ? (
                          <Badge variant="default">Ativo</Badge>
                        ) : (
                          <Badge variant="destructive">Revogado</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-muted-foreground" />
                          {es.grantedByUser?.name || "N/A"}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                          {format(new Date(es.grantedAt), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                        </div>
                      </TableCell>
                      <TableCell>
                        {es.active && (
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => handleRevokeAccess(es.supplierId)}
                            disabled={revokeAccess.isPending}
                          >
                            <UserMinus className="mr-2 h-4 w-4" />
                            Revogar
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                Nenhum fornecedor com acesso a este evento
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Grant Access Dialog — multi-select */}
      <Dialog open={showGrantDialog} onOpenChange={setShowGrantDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Conceder Acesso ao Evento</DialogTitle>
            <DialogDescription>
              Selecione um ou mais fornecedores para conceder acesso a este evento.
              Fornecedores que já possuem acesso não são exibidos.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Buscar fornecedor..."
                value={supplierSearch}
                onChange={(e) => setSupplierSearch(e.target.value)}
              />
            </div>

            {/* Select all toggle */}
            {availableSuppliers.length > 0 && (
              <div
                className="flex items-center gap-2 cursor-pointer select-none pb-1 border-b"
                onClick={toggleSelectAll}
              >
                <Checkbox
                  checked={allAvailableSelected}
                  onCheckedChange={toggleSelectAll}
                  id="select-all"
                />
                <label htmlFor="select-all" className="text-sm font-medium cursor-pointer">
                  {allAvailableSelected ? "Desmarcar todos" : "Selecionar todos"}
                  <span className="ml-1 text-muted-foreground font-normal">
                    ({availableSuppliers.length})
                  </span>
                </label>
              </div>
            )}

            {/* Supplier list */}
            <div className="max-h-56 overflow-y-auto space-y-1 pr-1">
              {availableSuppliers.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  {supplierSearch
                    ? "Nenhum fornecedor encontrado para esta busca."
                    : "Todos os fornecedores ativos já têm acesso a este evento."}
                </p>
              ) : (
                availableSuppliers.map((supplier) => (
                  <div
                    key={supplier.id}
                    className="flex items-center gap-3 rounded-md px-2 py-2 hover:bg-muted cursor-pointer"
                    onClick={() => toggleSupplier(supplier.id)}
                  >
                    <Checkbox
                      checked={selectedSupplierIds.has(supplier.id)}
                      onCheckedChange={() => toggleSupplier(supplier.id)}
                      id={`supplier-${supplier.id}`}
                    />
                    <label
                      htmlFor={`supplier-${supplier.id}`}
                      className="text-sm cursor-pointer flex-1"
                    >
                      <span className="font-medium">{supplier.name}</span>
                      {supplier.cnpj && (
                        <span className="ml-2 text-muted-foreground text-xs">{supplier.cnpj}</span>
                      )}
                    </label>
                  </div>
                ))
              )}
            </div>

            {/* Selection summary */}
            {selectedSupplierIds.size > 0 && (
              <p className="text-sm text-primary font-medium">
                {selectedSupplierIds.size} fornecedor(es) selecionado(s)
              </p>
            )}

            {/* Notes */}
            <div>
              <label className="text-sm font-medium mb-2 block">
                Observações (opcional)
              </label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Motivo da concessão de acesso..."
                rows={2}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowGrantDialog(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleGrantAccess}
              disabled={grantAccessBatch.isPending || selectedSupplierIds.size === 0}
            >
              {grantAccessBatch.isPending
                ? "Concedendo..."
                : `Conceder Acesso${selectedSupplierIds.size > 0 ? ` (${selectedSupplierIds.size})` : ""}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
