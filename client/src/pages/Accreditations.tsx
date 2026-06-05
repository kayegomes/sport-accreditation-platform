import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { formatDate, toDateString } from "@/lib/dateUtils";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { Search, UserPlus, X, AlertCircle, Car, Plus, CheckCircle, XCircle, Download } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function Accreditations() {
  const { user, loading: authLoading } = useAuth();
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);

  // Collaborators state
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCollaborators, setSelectedCollaborators] = useState<number[]>([]);
  const [selectedAccreditations, setSelectedAccreditations] = useState<number[]>([]);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);

  // Vehicles state
  const [vehicleSearchTerm, setVehicleSearchTerm] = useState("");
  const [showAddVehicleDialog, setShowAddVehicleDialog] = useState(false);
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | null>(null);
  const [vehicleDriverName, setVehicleDriverName] = useState("");
  const [vehicleDriverCpf, setVehicleDriverCpf] = useState("");
  const [vehicleArrivalDateTime, setVehicleArrivalDateTime] = useState("");
  const [vehicleNotes, setVehicleNotes] = useState("");
  const [selectedEventVehicles, setSelectedEventVehicles] = useState<number[]>([]);

  // Fetch data
  const { data: events } = trpc.events.list.useQuery(undefined, { enabled: !authLoading });
  const { data: collaborators } = trpc.collaborators.list.useQuery(undefined, { enabled: !authLoading });
  const { data: jobFunctions } = trpc.jobFunctions.list.useQuery(undefined, { enabled: !authLoading });
  const { data: accreditations, refetch: refetchAccreditations } = trpc.accreditations.listByEvent.useQuery(
    { eventId: selectedEventId! },
    { enabled: !!selectedEventId }
  );
  const { data: functionLimits } = trpc.events.getFunctionLimits.useQuery(
    { eventId: selectedEventId! },
    { enabled: !!selectedEventId }
  );

  // Vehicles data
  const { data: myVehicles } = trpc.vehicles.list.useQuery(
    { supplierId: user?.supplierId ?? undefined },
    { enabled: !authLoading && !!user }
  );
  const { data: eventVehicles, refetch: refetchEventVehicles } = trpc.vehicles.listByEvent.useQuery(
    { eventId: selectedEventId! },
    { enabled: !!selectedEventId }
  );

  // Mutations - Collaborators
  const createAccreditation = trpc.accreditations.create.useMutation({
    onSuccess: () => {
      toast.success("Credenciamento realizado com sucesso!");
      refetchAccreditations();
      setSelectedCollaborators([]);
      setShowConfirmDialog(false);
    },
    onError: (error) => {
      toast.error(error.message || "Erro ao credenciar colaborador");
    },
  });

  const removeAccreditation = trpc.accreditations.delete.useMutation({
    onSuccess: () => {
      toast.success("Credenciamento removido com sucesso!");
      refetchAccreditations();
      setSelectedAccreditations(prev => prev.filter(id => !accreditations?.find(a => a.id === id)));
    },
    onError: (error) => {
      toast.error(error.message || "Erro ao remover credenciamento");
    },
  });

  // Mutations - Vehicles
  const addVehicleToEvent = trpc.vehicles.addToEvent.useMutation({
    onSuccess: () => {
      toast.success("Veículo vinculado ao evento com sucesso!");
      refetchEventVehicles();
      setShowAddVehicleDialog(false);
      setSelectedVehicleId(null);
      setVehicleDriverName("");
      setVehicleDriverCpf("");
      setVehicleNotes("");
    },
    onError: (error) => {
      toast.error(error.message || "Erro ao vincular veículo");
    },
  });

  const updateAccreditationStatus = trpc.accreditations.update.useMutation({
    onSuccess: () => {
      toast.success("Status atualizado!");
      refetchAccreditations();
    },
    onError: (err) => toast.error(err.message || "Erro ao atualizar status"),
  });

  // Export dialog state
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [exportStatusFilter, setExportStatusFilter] = useState<string[]>(["aprovado", "credenciado"]);

  const STATUS_OPTIONS = [
    { value: "aprovado", label: "Aprovado", color: "text-green-600" },
    { value: "credenciado", label: "Credenciado", color: "text-blue-600" },
    { value: "pendente", label: "Pendente", color: "text-yellow-600" },
    { value: "rejeitado", label: "Rejeitado", color: "text-red-600" },
  ];

  const toggleExportStatus = (status: string) => {
    setExportStatusFilter(prev =>
      prev.includes(status) ? prev.filter(s => s !== status) : [...prev, status]
    );
  };

  const exportEventFull = trpc.exports.exportEventFull.useMutation({
    onSuccess: (data) => {
      toast.success(`Exportação gerada com sucesso! ${data.totalExported} registro(s) incluído(s).`);
      window.open(data.url, "_blank");
      setShowExportDialog(false);
    },
    onError: (err) => toast.error(err.message || "Erro ao exportar evento"),
  });

  const updateVehicleStatus = trpc.vehicles.updateInEvent.useMutation({
    onSuccess: () => {
      toast.success("Status do veículo atualizado!");
      refetchEventVehicles();
    },
    onError: (err) => toast.error(err.message || "Erro ao atualizar status"),
  });

  const removeVehicleFromEvent = trpc.vehicles.removeFromEvent.useMutation({
    onSuccess: () => {
      toast.success("Veículo removido do evento com sucesso!");
      refetchEventVehicles();
      setSelectedEventVehicles(prev => prev.filter(id => !eventVehicles?.find((ev: any) => ev.id === id)));
    },
    onError: (error) => {
      toast.error(error.message || "Erro ao remover veículo");
    },
  });

  // Get selected event
  const selectedEvent = events?.find(e => e.id === selectedEventId);

  // Check if registration deadline has passed
  const isRegistrationClosed = useMemo(() => {
    if (!selectedEvent) return false;
    const now = new Date();
    // Use toDateString to get YYYY-MM-DD without UTC offset, then parse at end of day
    const deadlineStr = toDateString(selectedEvent.registrationDeadline);
    const deadline = new Date(deadlineStr + 'T23:59:59');
    return now > deadline || selectedEvent.status !== "aberto";
  }, [selectedEvent]);

  // Admin can always act; others are blocked after deadline
  const canAction = user?.role === "admin" || !isRegistrationClosed;

  // Filter collaborators - exclude already accredited
  const filteredCollaborators = useMemo(() => {
    if (!collaborators) return [];
    const accreditedIds = new Set(accreditations?.map(a => a.collaboratorId) || []);
    return collaborators.filter(c =>
      !accreditedIds.has(c.id) && (
        c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.cpf.includes(searchTerm) ||
        (c.email ?? "").toLowerCase().includes(searchTerm.toLowerCase())
      )
    );
  }, [collaborators, searchTerm, accreditations]);

  // Filter vehicles - exclude already added to event
  const filteredVehicles = useMemo(() => {
    if (!myVehicles) return [];
    const addedVehicleIds = new Set(eventVehicles?.map((ev: any) => ev.vehicleId) || []);
    return myVehicles.filter((v: any) =>
      v.active !== false &&
      !addedVehicleIds.has(v.id) && (
        v.plate.toLowerCase().includes(vehicleSearchTerm.toLowerCase()) ||
        v.model.toLowerCase().includes(vehicleSearchTerm.toLowerCase()) ||
        (v.brand ?? "").toLowerCase().includes(vehicleSearchTerm.toLowerCase())
      )
    );
  }, [myVehicles, vehicleSearchTerm, eventVehicles]);

  // Calculate function usage
  const functionUsage = useMemo(() => {
    if (!accreditations || !functionLimits) return {};
    const usage: Record<number, { current: number; max: number; name: string }> = {};
    functionLimits.forEach(limit => {
      const func = jobFunctions?.find(f => f.id === limit.jobFunctionId);
      usage[limit.jobFunctionId] = {
        current: accreditations.filter(a => a.jobFunctionId === limit.jobFunctionId).length,
        max: limit.maxCount,
        name: func?.name || "Desconhecida",
      };
    });
    return usage;
  }, [accreditations, functionLimits, jobFunctions]);

  const canAddFunction = (functionId: number | null) => {
    if (!functionId || !functionUsage[functionId]) return true;
    const { current, max } = functionUsage[functionId];
    return current < max;
  };

  const handleCredential = () => {
    if (!selectedEventId || selectedCollaborators.length === 0) return;
    if (!canAction) {
      toast.error("O prazo de cadastro para este evento já encerrou.");
      return;
    }
    setShowConfirmDialog(true);
  };

  const confirmCredential = () => {
    if (!selectedEventId) return;
    selectedCollaborators.forEach(collabId => {
      const collab = collaborators?.find(c => c.id === collabId);
      if (!collab) return;
      createAccreditation.mutate({
        eventId: selectedEventId,
        collaboratorId: collabId,
        jobFunctionId: collab.defaultJobFunctionId ?? 0,
      });
    });
  };

  // Bulk update status for accreditations (collaborators)
  const bulkUpdateAccreditationStatus = (status: "aprovado" | "rejeitado" | "credenciado") => {
    if (selectedAccreditations.length === 0) return;
    Promise.all(
      selectedAccreditations.map(id => updateAccreditationStatus.mutateAsync({ id, status }))
    ).then(() => {
      toast.success(`${selectedAccreditations.length} credenciamento(s) atualizados para "${status}"`);
      setSelectedAccreditations([]);
    }).catch(() => {
      toast.error("Erro ao atualizar alguns credenciamentos");
    });
  };

  // Bulk update status for event vehicles
  const bulkUpdateVehicleStatus = (status: "aprovado" | "rejeitado" | "credenciado") => {
    if (selectedEventVehicles.length === 0) return;
    Promise.all(
      selectedEventVehicles.map(id => updateVehicleStatus.mutateAsync({ id, status }))
    ).then(() => {
      toast.success(`${selectedEventVehicles.length} veículo(s) atualizados para "${status}"`);
      setSelectedEventVehicles([]);
    }).catch(() => {
      toast.error("Erro ao atualizar alguns veículos");
    });
  };

  const handleAddVehicle = () => {
    if (!selectedEventId || !selectedVehicleId) return;
    addVehicleToEvent.mutate({
      eventId: selectedEventId,
      vehicleId: selectedVehicleId,
      driverName: vehicleDriverName || undefined,
      driverCpf: vehicleDriverCpf || undefined,
      arrivalDateTime: vehicleArrivalDateTime || undefined,
      notes: vehicleNotes || undefined,
    });
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      aprovado: "default",
      credenciado: "default",
      pendente: "secondary",
      rejeitado: "destructive",
    };
    return <Badge variant={variants[status] ?? "outline"}>{status}</Badge>;
  };

  if (authLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-96">
          <div className="text-muted-foreground">Carregando...</div>
        </div>
      </DashboardLayout>
    );
  }

  if (user?.role === "consulta") {
    return (
      <DashboardLayout>
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>Você não tem permissão para acessar esta página.</AlertDescription>
        </Alert>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Credenciamentos</h1>
          <p className="text-muted-foreground">
            Vincule colaboradores e veículos a eventos esportivos
          </p>
        </div>

        {/* Event Selection */}
        <Card>
          <CardHeader>
            <CardTitle>Selecione o Evento</CardTitle>
            <CardDescription>Escolha o evento para gerenciar credenciamentos</CardDescription>
          </CardHeader>
          <CardContent>
            <Select value={selectedEventId?.toString() || ""} onValueChange={(v) => {
              setSelectedEventId(Number(v));
              setSelectedAccreditations([]);
              setSelectedEventVehicles([]);
            }}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione um evento..." />
              </SelectTrigger>
              <SelectContent>
                {events?.filter(e => e.active).map(event => {
                  const deadline = new Date(toDateString(event.registrationDeadline) + 'T23:59:59');
                  deadline.setHours(23, 59, 59, 999);
                  const closed = new Date() > deadline || event.status !== "aberto";
                  return (
                    <SelectItem key={event.id} value={event.id.toString()}>
                      <div className="flex items-center gap-2">
                        <span>{event.confronto || event.name} — {formatDate(event.eventDate)}</span>
                        {closed && <Badge variant="secondary" className="text-[10px] h-4 ml-1">Prazo Encerrado</Badge>}
                      </div>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {selectedEventId && (
          <>
            {/* Deadline warning */}
            {isRegistrationClosed && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  O prazo de cadastro para este evento encerrou em{" "}
                  {formatDate(selectedEvent?.registrationDeadline)}.
                  {user?.role === "admin"
                    ? " Como administrador, você ainda pode realizar alterações."
                    : " Somente administradores podem realizar novos credenciamentos agora."}
                </AlertDescription>
              </Alert>
            )}

            {/* Export Button */}
            {user?.role === "admin" && (
              <div className="flex justify-end">
                <Button
                  variant="outline"
                  onClick={() => setShowExportDialog(true)}
                  disabled={exportEventFull.isPending}
                >
                  <Download className="mr-2 h-4 w-4" />
                  {exportEventFull.isPending ? "Exportando..." : "Exportar Credenciamento (Excel)"}
                </Button>
              </div>
            )}

            {/* Function Limits Overview */}
            {Object.keys(functionUsage).length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Limites de Função</CardTitle>
                  <CardDescription>Vagas disponíveis por função neste evento</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {Object.entries(functionUsage).map(([funcId, data]) => {
                      const percentage = (data.current / data.max) * 100;
                      const isNearLimit = percentage >= 80;
                      const isFull = percentage >= 100;
                      return (
                        <div key={funcId} className="p-4 border rounded-lg">
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-medium">{data.name}</span>
                            <Badge variant={isFull ? "destructive" : isNearLimit ? "secondary" : "default"}>
                              {data.current}/{data.max}
                            </Badge>
                          </div>
                          <div className="w-full bg-secondary h-2 rounded-full overflow-hidden">
                            <div
                              className={`h-full transition-all ${isFull ? "bg-destructive" : isNearLimit ? "bg-yellow-500" : "bg-primary"}`}
                              style={{ width: `${Math.min(percentage, 100)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Tabs: Colaboradores | Veículos */}
            <Tabs defaultValue="colaboradores">
              <TabsList className="mb-4">
                <TabsTrigger value="colaboradores" className="flex items-center gap-2">
                  <UserPlus className="h-4 w-4" />
                  Colaboradores
                  {accreditations && accreditations.length > 0 && (
                    <Badge variant="secondary" className="ml-1">{accreditations.length}</Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="veiculos" className="flex items-center gap-2">
                  <Car className="h-4 w-4" />
                  Veículos
                  {eventVehicles && eventVehicles.length > 0 && (
                    <Badge variant="secondary" className="ml-1">{eventVehicles.length}</Badge>
                  )}
                </TabsTrigger>
              </TabsList>

              {/* ── ABA COLABORADORES ── */}
              <TabsContent value="colaboradores" className="space-y-4">
                {/* Add Collaborators */}
                {canAction && (
                  <Card>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle>Adicionar Colaboradores</CardTitle>
                          <CardDescription>
                            Selecione os colaboradores para credenciar ({selectedCollaborators.length} selecionados)
                          </CardDescription>
                        </div>
                        <div className="flex gap-2">
                          {filteredCollaborators.length > 0 && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const allPossibleIds = filteredCollaborators
                                  .filter(c => canAddFunction(c.defaultJobFunctionId))
                                  .map(c => c.id);
                                if (selectedCollaborators.length === allPossibleIds.length) {
                                  setSelectedCollaborators([]);
                                } else {
                                  setSelectedCollaborators(allPossibleIds);
                                }
                              }}
                            >
                              {selectedCollaborators.length === filteredCollaborators.filter(c => canAddFunction(c.defaultJobFunctionId)).length
                                ? "Desmarcar Todos"
                                : "Selecionar Todos"}
                            </Button>
                          )}
                          {selectedCollaborators.length > 0 && (
                            <Button onClick={handleCredential}>
                              <UserPlus className="mr-2 h-4 w-4" />
                              Credenciar Selecionados
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="Buscar por nome, CPF ou email..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="pl-10"
                        />
                      </div>
                      <div className="space-y-2 max-h-80 overflow-y-auto">
                        {filteredCollaborators.length === 0 ? (
                          <div className="text-center py-8 text-muted-foreground">
                            Nenhum colaborador disponível para credenciamento
                          </div>
                        ) : (
                          filteredCollaborators.map(collab => {
                            const func = jobFunctions?.find(f => f.id === collab.defaultJobFunctionId);
                            const canAdd = canAddFunction(collab.defaultJobFunctionId);
                            return (
                              <div
                                key={collab.id}
                                className={`flex items-center gap-4 p-3 border rounded-lg ${!canAdd ? "opacity-50 bg-muted" : "hover:bg-accent cursor-pointer"}`}
                                onClick={() => {
                                  if (!canAdd) return;
                                  setSelectedCollaborators(prev =>
                                    prev.includes(collab.id) ? prev.filter(id => id !== collab.id) : [...prev, collab.id]
                                  );
                                }}
                              >
                                <Checkbox
                                  checked={selectedCollaborators.includes(collab.id)}
                                  disabled={!canAdd}
                                  onCheckedChange={(checked) => {
                                    if (!canAdd) return;
                                    setSelectedCollaborators(prev =>
                                      checked ? [...prev, collab.id] : prev.filter(id => id !== collab.id)
                                    );
                                  }}
                                />
                                <div className="flex-1">
                                  <div className="font-medium">{collab.name}</div>
                                  <div className="text-sm text-muted-foreground">
                                    CPF: {collab.cpf} • {collab.email}
                                  </div>
                                </div>
                                {func && (
                                  <Badge variant={canAdd ? "outline" : "secondary"}>
                                    {func.name}{!canAdd && " (Limite atingido)"}
                                  </Badge>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Accredited Collaborators */}
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle>Colaboradores Credenciados</CardTitle>
                        <CardDescription>
                          {accreditations?.length || 0} colaboradores credenciados neste evento
                          {selectedAccreditations.length > 0 && ` • ${selectedAccreditations.length} selecionado(s)`}
                        </CardDescription>
                      </div>
                      {user?.role === "admin" && accreditations && accreditations.length > 0 && (
                        <div className="flex gap-2 flex-wrap justify-end">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              if (selectedAccreditations.length === accreditations.length) {
                                setSelectedAccreditations([]);
                              } else {
                                setSelectedAccreditations(accreditations.map(a => a.id));
                              }
                            }}
                          >
                            {selectedAccreditations.length === accreditations.length ? "Desmarcar Todos" : "Selecionar Todos"}
                          </Button>
                          {selectedAccreditations.length > 0 && (
                            <>
                              <Button size="sm" onClick={() => bulkUpdateAccreditationStatus("aprovado")}>
                                <CheckCircle className="mr-1 h-4 w-4" />
                                Aprovar Selecionados
                              </Button>
                              <Button size="sm" variant="destructive" onClick={() => bulkUpdateAccreditationStatus("rejeitado")}>
                                <XCircle className="mr-1 h-4 w-4" />
                                Rejeitar Selecionados
                              </Button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {!accreditations || accreditations.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          Nenhum colaborador credenciado ainda
                        </div>
                      ) : (
                        accreditations.map(accred => {
                          const collab = collaborators?.find(c => c.id === accred.collaboratorId);
                          const func = jobFunctions?.find(f => f.id === accred.jobFunctionId);
                          if (!collab) return null;
                          return (
                            <div key={accred.id} className="flex items-center gap-4 p-3 border rounded-lg">
                              {user?.role === "admin" && (
                                <Checkbox
                                  checked={selectedAccreditations.includes(accred.id)}
                                  onCheckedChange={(checked) => {
                                    setSelectedAccreditations(prev =>
                                      checked
                                        ? [...prev, accred.id]
                                        : prev.filter(id => id !== accred.id)
                                    );
                                  }}
                                />
                              )}
                              <div className="flex-1">
                                <div className="font-medium">{collab.name}</div>
                                <div className="text-sm text-muted-foreground">CPF: {collab.cpf}</div>
                              </div>
                              {func && <Badge variant="outline">{func.name}</Badge>}
                              {getStatusBadge(accred.status)}
                              {user?.role === "admin" && (
                                <div className="flex items-center gap-1">
                                  {accred.status === "pendente" && (
                                    <>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        title="Aprovar"
                                        onClick={() => updateAccreditationStatus.mutate({ id: accred.id, status: "aprovado" })}
                                      >
                                        <CheckCircle className="h-4 w-4 text-green-600" />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        title="Rejeitar"
                                        onClick={() => updateAccreditationStatus.mutate({ id: accred.id, status: "rejeitado" })}
                                      >
                                        <XCircle className="h-4 w-4 text-red-500" />
                                      </Button>
                                    </>
                                  )}
                                  {accred.status === "aprovado" && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      title="Marcar como Credenciado"
                                      onClick={() => updateAccreditationStatus.mutate({ id: accred.id, status: "credenciado" })}
                                    >
                                      <CheckCircle className="h-4 w-4 text-blue-600" />
                                    </Button>
                                  )}
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    title="Remover"
                                    onClick={() => {
                                      if (confirm("Deseja remover este credenciamento?")) {
                                        removeAccreditation.mutate({ id: accred.id });
                                      }
                                    }}
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* ── ABA VEÍCULOS ── */}
              <TabsContent value="veiculos" className="space-y-4">
                {/* Add Vehicle */}
                {canAction && (
                  <Card>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle>Adicionar Veículo</CardTitle>
                          <CardDescription>
                            Vincule um veículo cadastrado a este evento
                          </CardDescription>
                        </div>
                        <Button onClick={() => setShowAddVehicleDialog(true)}>
                          <Plus className="mr-2 h-4 w-4" />
                          Vincular Veículo
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="Buscar veículo disponível por placa ou modelo..."
                          value={vehicleSearchTerm}
                          onChange={(e) => setVehicleSearchTerm(e.target.value)}
                          className="pl-10"
                        />
                      </div>
                      {vehicleSearchTerm && (
                        <div className="mt-3 space-y-2 max-h-60 overflow-y-auto">
                          {filteredVehicles.length === 0 ? (
                            <div className="text-center py-4 text-muted-foreground text-sm">
                              Nenhum veículo disponível encontrado
                            </div>
                          ) : (
                            filteredVehicles.map((v: any) => (
                              <div
                                key={v.id}
                                className="flex items-center gap-3 p-3 border rounded-lg hover:bg-accent cursor-pointer"
                                onClick={() => {
                                  setSelectedVehicleId(v.id);
                                  setVehicleSearchTerm(`${v.plate} — ${v.model}`);
                                  setShowAddVehicleDialog(true);
                                }}
                              >
                                <Car className="h-4 w-4 text-muted-foreground shrink-0" />
                                <div className="flex-1">
                                  <div className="font-medium">{v.plate}</div>
                                  <div className="text-sm text-muted-foreground">
                                    {v.brand ? `${v.brand} ` : ""}{v.model}{v.color ? ` • ${v.color}` : ""}
                                  </div>
                                </div>
                                <Badge variant="outline">Disponível</Badge>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}

                {/* Vehicles in Event */}
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle>Veículos Vinculados ao Evento</CardTitle>
                        <CardDescription>
                          {eventVehicles?.length || 0} veículo(s) vinculado(s) a este evento
                          {selectedEventVehicles.length > 0 && ` • ${selectedEventVehicles.length} selecionado(s)`}
                        </CardDescription>
                      </div>
                      {user?.role === "admin" && eventVehicles && eventVehicles.length > 0 && (
                        <div className="flex gap-2 flex-wrap justify-end">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              if (selectedEventVehicles.length === eventVehicles.length) {
                                setSelectedEventVehicles([]);
                              } else {
                                setSelectedEventVehicles(eventVehicles.map((ev: any) => ev.id));
                              }
                            }}
                          >
                            {selectedEventVehicles.length === eventVehicles.length ? "Desmarcar Todos" : "Selecionar Todos"}
                          </Button>
                          {selectedEventVehicles.length > 0 && (
                            <>
                              <Button size="sm" onClick={() => bulkUpdateVehicleStatus("aprovado")}>
                                <CheckCircle className="mr-1 h-4 w-4" />
                                Aprovar Selecionados
                              </Button>
                              <Button size="sm" variant="destructive" onClick={() => bulkUpdateVehicleStatus("rejeitado")}>
                                <XCircle className="mr-1 h-4 w-4" />
                                Rejeitar Selecionados
                              </Button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {!eventVehicles || eventVehicles.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          Nenhum veículo vinculado a este evento ainda
                        </div>
                      ) : (
                        eventVehicles.map((ev: any) => {
                          const vehicle = myVehicles?.find((v: any) => v.id === ev.vehicleId);
                          return (
                            <div key={ev.id} className="flex items-center gap-4 p-3 border rounded-lg">
                              {user?.role === "admin" && (
                                <Checkbox
                                  checked={selectedEventVehicles.includes(ev.id)}
                                  onCheckedChange={(checked) => {
                                    setSelectedEventVehicles(prev =>
                                      checked
                                        ? [...prev, ev.id]
                                        : prev.filter(id => id !== ev.id)
                                    );
                                  }}
                                />
                              )}
                              <Car className="h-5 w-5 text-muted-foreground shrink-0" />
                              <div className="flex-1">
                                <div className="font-medium">
                                  {ev.plate ?? vehicle?.plate ?? "—"}
                                  {(ev.model ?? vehicle?.model) && (
                                    <span className="font-normal text-muted-foreground ml-2 text-sm">
                                      {ev.brand ?? vehicle?.brand ? `${ev.brand ?? vehicle?.brand} ` : ""}{ev.model ?? vehicle?.model}
                                    </span>
                                  )}
                                </div>
                                <div className="text-sm text-muted-foreground">
                                  {ev.color ?? vehicle?.color ? `Cor: ${ev.color ?? vehicle?.color}` : ""}
                                  {ev.driverName ? ` • Motorista: ${ev.driverName}` : ""}
                                  {ev.driverCpf ? ` (CPF: ${ev.driverCpf})` : ""}
                                </div>
                                {ev.notes && (
                                  <div className="text-xs text-muted-foreground mt-1">Obs: {ev.notes}</div>
                                )}
                              </div>
                              {getStatusBadge(ev.status ?? "pendente")}
                              {user?.role === "admin" && (
                                <div className="flex items-center gap-1">
                                  {ev.status === "pendente" && (
                                    <>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        title="Aprovar"
                                        onClick={() => updateVehicleStatus.mutate({ id: ev.id, status: "aprovado" })}
                                      >
                                        <CheckCircle className="h-4 w-4 text-green-600" />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        title="Rejeitar"
                                        onClick={() => updateVehicleStatus.mutate({ id: ev.id, status: "rejeitado" })}
                                      >
                                        <XCircle className="h-4 w-4 text-red-500" />
                                      </Button>
                                    </>
                                  )}
                                  {ev.status === "aprovado" && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      title="Marcar como Credenciado"
                                      onClick={() => updateVehicleStatus.mutate({ id: ev.id, status: "credenciado" })}
                                    >
                                      <CheckCircle className="h-4 w-4 text-blue-600" />
                                    </Button>
                                  )}
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    title="Remover"
                                    onClick={() => {
                                      if (confirm("Deseja remover este veículo do evento?")) {
                                        removeVehicleFromEvent.mutate({ id: ev.id });
                                      }
                                    }}
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </div>
                              )}
                              {(user?.role === "fornecedor" || user?.role === "esporte") && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="Remover"
                                  onClick={() => {
                                    if (confirm("Deseja remover este veículo do evento?")) {
                                      removeVehicleFromEvent.mutate({ id: ev.id });
                                    }
                                  }}
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </>
        )}

        {/* Confirm Collaborators Dialog */}
        <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirmar Credenciamento</DialogTitle>
              <DialogDescription>
                Você está prestes a credenciar {selectedCollaborators.length} colaborador(es) para o evento:
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <div className="font-medium">{selectedEvent?.name}</div>
              <div className="text-sm text-muted-foreground">
                Data: {selectedEvent && formatDate(selectedEvent.eventDate)}
              </div>
              <div className="text-sm text-muted-foreground">Local: {selectedEvent?.location}</div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowConfirmDialog(false)}>Cancelar</Button>
              <Button onClick={confirmCredential} disabled={createAccreditation.isPending}>
                {createAccreditation.isPending ? "Credenciando..." : "Confirmar"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Add Vehicle Dialog */}
        <Dialog open={showAddVehicleDialog} onOpenChange={(open) => {
          setShowAddVehicleDialog(open);
          if (!open) {
            setSelectedVehicleId(null);
            setVehicleDriverName("");
            setVehicleDriverCpf("");
            setVehicleArrivalDateTime("");
            setVehicleNotes("");
          }
        }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Vincular Veículo ao Evento</DialogTitle>
              <DialogDescription>
                Selecione o veículo e informe os dados do motorista (opcional)
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              {/* Vehicle selector */}
              <div className="space-y-2">
                <Label>Veículo *</Label>
                <Select
                  value={selectedVehicleId?.toString() || ""}
                  onValueChange={(v) => setSelectedVehicleId(Number(v))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione um veículo..." />
                  </SelectTrigger>
                  <SelectContent>
                    {(myVehicles ?? [])
                      .filter((v: any) => {
                        const addedIds = new Set(eventVehicles?.map((ev: any) => ev.vehicleId) || []);
                        return v.active !== false && !addedIds.has(v.id);
                      })
                      .map((v: any) => (
                        <SelectItem key={v.id} value={v.id.toString()}>
                          {v.plate} — {v.brand ? `${v.brand} ` : ""}{v.model}{v.color ? ` (${v.color})` : ""}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Nome do Motorista</Label>
                <Input
                  placeholder="Nome completo do motorista"
                  value={vehicleDriverName}
                  onChange={(e) => setVehicleDriverName(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>CPF do Motorista</Label>
                <Input
                  placeholder="000.000.000-00"
                  value={vehicleDriverCpf}
                  onChange={(e) => setVehicleDriverCpf(e.target.value)}
                  maxLength={14}
                />
              </div>

              <div className="space-y-2">
                <Label>Data e Horário de Chegada</Label>
                <Input
                  placeholder="Ex: 01/01/2026 08:00"
                  value={vehicleArrivalDateTime}
                  onChange={(e) => setVehicleArrivalDateTime(e.target.value)}
                  maxLength={50}
                />
              </div>

              <div className="space-y-2">
                <Label>Observações</Label>
                <Textarea
                  placeholder="Informações adicionais sobre o veículo ou motorista..."
                  value={vehicleNotes}
                  onChange={(e) => setVehicleNotes(e.target.value)}
                  rows={3}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAddVehicleDialog(false)}>Cancelar</Button>
              <Button
                onClick={handleAddVehicle}
                disabled={!selectedVehicleId || addVehicleToEvent.isPending}
              >
                {addVehicleToEvent.isPending ? "Vinculando..." : "Vincular Veículo"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Export Filter Dialog */}
        <Dialog open={showExportDialog} onOpenChange={setShowExportDialog}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Exportar Credenciamento (Excel)</DialogTitle>
              <DialogDescription>
                Selecione quais status de credenciamento incluir na planilha exportada.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <p className="text-sm font-medium text-foreground">Filtrar por status:</p>
              <div className="space-y-3">
                {STATUS_OPTIONS.map((opt) => {
                  const count = (accreditations ?? []).filter((a: any) => a.status === opt.value).length;
                  return (
                    <div key={opt.value} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Checkbox
                          id={`export-status-${opt.value}`}
                          checked={exportStatusFilter.includes(opt.value)}
                          onCheckedChange={() => toggleExportStatus(opt.value)}
                        />
                        <label
                          htmlFor={`export-status-${opt.value}`}
                          className={`text-sm font-medium cursor-pointer ${opt.color}`}
                        >
                          {opt.label}
                        </label>
                      </div>
                      <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                        {count} registro{count !== 1 ? 's' : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="border-t pt-3">
                <p className="text-xs text-muted-foreground">
                  {exportStatusFilter.length === 0
                    ? "Nenhum status selecionado — nenhum credenciamento será exportado."
                    : exportStatusFilter.length === 4
                    ? "Todos os status selecionados — todos os credenciamentos serão exportados."
                    : `Exportando apenas: ${exportStatusFilter.map(s => STATUS_OPTIONS.find(o => o.value === s)?.label).join(', ')}.`
                  }
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowExportDialog(false)}>Cancelar</Button>
              <Button
                onClick={() => {
                  if (!selectedEventId) return;
                  exportEventFull.mutate({
                    eventId: selectedEventId,
                    statusFilter: exportStatusFilter.length > 0 ? exportStatusFilter as any : undefined,
                  });
                }}
                disabled={exportEventFull.isPending || exportStatusFilter.length === 0}
              >
                <Download className="mr-2 h-4 w-4" />
                {exportEventFull.isPending ? "Exportando..." : "Gerar Excel"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
