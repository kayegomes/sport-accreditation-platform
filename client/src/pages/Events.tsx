import { useState, useMemo } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, Edit, Trash2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { EventForm } from "@/components/EventForm";

type FilterType = "todos" | "ativos" | "concluidos";

function isEventPast(eventDate: string | Date): boolean {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const date = new Date(eventDate);
  date.setHours(0, 0, 0, 0);
  return date < today;
}

export default function Events() {
  const { user } = useAuth();
  const { data: events, isLoading } = trpc.events.list.useQuery();
  const [selectedEvent, setSelectedEvent] = useState<any | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [filter, setFilter] = useState<FilterType>("todos");
  const utils = trpc.useUtils();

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

  const handleDelete = (eventId: number, eventName: string) => {
    if (confirm(`Tem certeza que deseja excluir o evento "${eventName}"?`)) {
      deleteMutation.mutate({ id: eventId });
    }
  };

  // Compute effective status: if event date is past and status is not already 'concluido', treat as concluded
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
      const effectiveStatus = getEffectiveStatus(event);
      if (filter === "ativos") return effectiveStatus !== "concluido";
      if (filter === "concluidos") return effectiveStatus === "concluido";
      return true;
    });
  }, [events, filter]);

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
        {(user?.role === 'admin' || user?.role === 'gestor') && (
          <Button onClick={() => {
            setSelectedEvent(null);
            setFormOpen(true);
          }}>
            <Plus className="mr-2 h-4 w-4" />
            Novo Evento
          </Button>
        )}
      </div>

      {/* Filter tabs */}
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
                      <CardTitle>{event.name}</CardTitle>
                      {(event as any).confronto && (
                        <p className="text-sm font-medium text-muted-foreground mt-0.5">{(event as any).confronto}</p>
                      )}
                      <CardDescription>
                        {event.location && `${event.location} • `}
                        {new Date(event.eventDate).toLocaleDateString('pt-BR')}
                      </CardDescription>
                    </div>
                    {getStatusBadge(effectiveStatus)}
                  </div>
                </CardHeader>
                <CardContent>
                  {(user?.role === 'admin' || user?.role === 'gestor') && (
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
                    <div>
                      <p className="text-muted-foreground">Prazo de Cadastro</p>
                      <p className="font-medium">
                        {new Date(event.registrationDeadline).toLocaleDateString('pt-BR')}
                      </p>
                    </div>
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
    </div>
  );
}
