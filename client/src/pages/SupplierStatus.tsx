import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { formatDate } from "@/lib/dateUtils";
import DashboardLayout from "@/components/DashboardLayout";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ClipboardList, CheckCircle2, Clock, Users, Building2 } from "lucide-react";

export default function SupplierStatus() {
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);

  const { data: events, isLoading: eventsLoading } = trpc.events.list.useQuery();

  const { data: supplierStatusList, isLoading: statusLoading } =
    trpc.events.supplierStatus.useQuery(
      { eventId: selectedEventId! },
      { enabled: selectedEventId !== null }
    );

  const selectedEvent = events?.find((e) => e.id === selectedEventId);

  const totalFilled = supplierStatusList?.filter((s) => s.status === "filled").length ?? 0;
  const totalPending = supplierStatusList?.filter((s) => s.status === "pending").length ?? 0;
  const totalSuppliers = supplierStatusList?.length ?? 0;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <ClipboardList className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Status por Fornecedor</h1>
            <p className="text-sm text-muted-foreground">
              Acompanhe quais fornecedores já preencheram credenciamentos para cada evento.
            </p>
          </div>
        </div>

        {/* Event selector */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Selecionar Evento</CardTitle>
            <CardDescription>
              Escolha um evento para visualizar o status de credenciamento por fornecedor.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {eventsLoading ? (
              <Skeleton className="h-10 w-full max-w-sm" />
            ) : (
              <Select
                value={selectedEventId?.toString() ?? ""}
                onValueChange={(val) => setSelectedEventId(Number(val))}
              >
                <SelectTrigger className="max-w-sm">
                  <SelectValue placeholder="Selecione um evento..." />
                </SelectTrigger>
                <SelectContent>
                  {events?.map((event) => (
                    <SelectItem key={event.id} value={event.id.toString()}>
                      {event.confronto || event.name}
                      {event.eventDate
                        ? ` — ${formatDate(event.eventDate)}`
                        : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </CardContent>
        </Card>

        {/* Summary cards */}
        {selectedEventId !== null && !statusLoading && supplierStatusList && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <CardContent className="pt-5 pb-4">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-muted flex items-center justify-center">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{totalSuppliers}</p>
                    <p className="text-xs text-muted-foreground">Fornecedores vinculados</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5 pb-4">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                    <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-green-600 dark:text-green-400">{totalFilled}</p>
                    <p className="text-xs text-muted-foreground">Já preencheram</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5 pb-4">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center">
                    <Clock className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">{totalPending}</p>
                    <p className="text-xs text-muted-foreground">Aguardando preenchimento</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Table */}
        {selectedEventId !== null && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="h-4 w-4" />
                {selectedEvent ? selectedEvent.name : "Fornecedores"}
              </CardTitle>
              <CardDescription>
                Status de credenciamento de cada fornecedor vinculado ao evento.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {statusLoading ? (
                <div className="p-6 space-y-3">
                  {[...Array(4)].map((_, i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : !supplierStatusList || supplierStatusList.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
                  <Building2 className="h-10 w-10 mb-3 opacity-30" />
                  <p className="font-medium">Nenhum fornecedor vinculado a este evento.</p>
                  <p className="text-sm mt-1">
                    Acesse a página <strong>Acesso a Eventos</strong> para vincular fornecedores.
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fornecedor</TableHead>
                      <TableHead>Contato</TableHead>
                      <TableHead className="text-center">Colaboradores</TableHead>
                      <TableHead className="text-center">Credenciamentos</TableHead>
                      <TableHead className="text-center">Pendentes</TableHead>
                      <TableHead className="text-center">Aprovados</TableHead>
                      <TableHead className="text-center">Credenciados</TableHead>
                      <TableHead className="text-center">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {supplierStatusList.map((row) => (
                      <TableRow key={row.supplierId}>
                        <TableCell className="font-medium">{row.supplierName || "—"}</TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {row.supplierContact && (
                              <p className="font-medium">{row.supplierContact}</p>
                            )}
                            {row.supplierEmail && (
                              <p className="text-muted-foreground text-xs">{row.supplierEmail}</p>
                            )}
                            {!row.supplierContact && !row.supplierEmail && (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <span className="font-mono text-sm">{row.totalCollaborators}</span>
                        </TableCell>
                        <TableCell className="text-center">
                          <span className="font-mono text-sm">{row.totalAccreditations}</span>
                        </TableCell>
                        <TableCell className="text-center">
                          {row.pendingAccreditations > 0 ? (
                            <span className="font-mono text-sm text-yellow-600 dark:text-yellow-400">
                              {row.pendingAccreditations}
                            </span>
                          ) : (
                            <span className="font-mono text-sm text-muted-foreground">0</span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          {row.approvedAccreditations > 0 ? (
                            <span className="font-mono text-sm text-green-600 dark:text-green-400">
                              {row.approvedAccreditations}
                            </span>
                          ) : (
                            <span className="font-mono text-sm text-muted-foreground">0</span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          {row.credentialedAccreditations > 0 ? (
                            <span className="font-mono text-sm text-blue-600 dark:text-blue-400">
                              {row.credentialedAccreditations}
                            </span>
                          ) : (
                            <span className="font-mono text-sm text-muted-foreground">0</span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          {row.status === "filled" ? (
                            <Badge
                              variant="outline"
                              className="border-green-500 text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20"
                            >
                              <CheckCircle2 className="h-3 w-3 mr-1" />
                              Preenchido
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="border-yellow-500 text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20"
                            >
                              <Clock className="h-3 w-3 mr-1" />
                              Pendente
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        )}

        {/* Empty state when no event selected */}
        {selectedEventId === null && !eventsLoading && (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-20 text-center text-muted-foreground">
              <ClipboardList className="h-12 w-12 mb-4 opacity-20" />
              <p className="font-medium text-base">Selecione um evento acima</p>
              <p className="text-sm mt-1">
                O status de credenciamento por fornecedor será exibido aqui.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
