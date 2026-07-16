import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

// Schema para criação: campos obrigatórios
const createEventSchema = z.object({
  name: z.string().min(3, "Nome deve ter pelo menos 3 caracteres"),
  eventDate: z.string().min(1, "Data do evento é obrigatória"),
  registrationDeadline: z.string().min(1, "Prazo de cadastro é obrigatório"),
  credentialReleaseDate: z.string().min(1, "Data de fechamento é obrigatória"),
  location: z.string().optional(),
  confronto: z.string().optional(),
  wo: z.string().optional(),
  federation: z.string().optional(),
  eventType: z.string().optional(),
  notes: z.string().optional(),
});

// Schema para edição inteligente: todos os campos opcionais
const editEventSchema = z.object({
  name: z.string().min(3, "Nome deve ter pelo menos 3 caracteres").optional().or(z.literal("")),
  eventDate: z.string().min(1, "Data do evento é obrigatória").optional().or(z.literal("")),
  registrationDeadline: z.string().min(1, "Prazo de cadastro é obrigatório").optional().or(z.literal("")),
  credentialReleaseDate: z.string().min(1, "Data de fechamento é obrigatória").optional().or(z.literal("")),
  location: z.string().optional(),
  confronto: z.string().optional(),
  wo: z.string().optional(),
  federation: z.string().optional(),
  eventType: z.string().optional(),
  notes: z.string().optional(),
});

type CreateEventValues = z.infer<typeof createEventSchema>;
type EditEventValues = z.infer<typeof editEventSchema>;
type EventFormValues = CreateEventValues | EditEventValues;

interface EventFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event?: any;
}

export function EventForm({ open, onOpenChange, event }: EventFormProps) {
  const utils = trpc.useUtils();
  const isEditing = !!event;

  const form = useForm<EventFormValues>({
    resolver: zodResolver(isEditing ? editEventSchema : createEventSchema),
    defaultValues: event ? {
      name: event.name,
      eventDate: new Date(event.eventDate).toISOString().split('T')[0],
      registrationDeadline: new Date(event.registrationDeadline).toISOString().split('T')[0],
      credentialReleaseDate: new Date(event.credentialReleaseDate).toISOString().split('T')[0],
      location: event.location || "",
      confronto: event.confronto || "",
      wo: event.wo || "",
      federation: event.federation || "",
      eventType: event.eventType || "",
      notes: event.notes || "",
    } : {
      name: "",
      eventDate: "",
      registrationDeadline: "",
      credentialReleaseDate: "",
      location: "",
      confronto: "",
      wo: "",
      federation: "",
      eventType: "",
      notes: "",
    },
  });

  // Reset form when event changes (edit mode: populate with existing data)
  useEffect(() => {
    if (event) {
      form.reset({
        name: event.name || "",
        eventDate: event.eventDate ? new Date(event.eventDate).toISOString().split('T')[0] : "",
        registrationDeadline: event.registrationDeadline ? new Date(event.registrationDeadline).toISOString().split('T')[0] : "",
        credentialReleaseDate: event.credentialReleaseDate ? new Date(event.credentialReleaseDate).toISOString().split('T')[0] : "",
        location: event.location || "",
        confronto: event.confronto || "",
        wo: event.wo || "",
        federation: event.federation || "",
        eventType: event.eventType || "",
        notes: event.notes || "",
      });
    } else {
      form.reset({
        name: "",
        eventDate: "",
        registrationDeadline: "",
        credentialReleaseDate: "",
        location: "",
        confronto: "",
        wo: "",
        federation: "",
        eventType: "",
        notes: "",
      });
    }
  }, [event]);

  // Watch eventDate to auto-calculate deadlines (only for new events)
  const eventDate = form.watch("eventDate");
  useEffect(() => {
    if (!event && eventDate) {
      // Parse date as local date to avoid timezone shifting
      const [year, month, day] = eventDate.split("-").map(Number);
      const date = new Date(year, month - 1, day);

      // Default registration deadline: D-4
      const deadline = new Date(date);
      deadline.setDate(date.getDate() - 4);
      form.setValue("registrationDeadline", deadline.toISOString().split('T')[0]);

      // Default credential release: D-3
      const release = new Date(date);
      release.setDate(date.getDate() - 3);
      form.setValue("credentialReleaseDate", release.toISOString().split('T')[0]);
    }
  }, [eventDate, event, form]);

  const createMutation = trpc.events.create.useMutation({
    onSuccess: () => {
      toast.success("Evento criado com sucesso!");
      utils.events.list.invalidate();
      utils.dashboard.stats.invalidate();
      onOpenChange(false);
      form.reset();
    },
    onError: (error) => {
      toast.error(error.message || "Erro ao criar evento");
    },
  });

  const updateMutation = trpc.events.update.useMutation({
    onSuccess: () => {
      toast.success("Evento atualizado com sucesso!");
      utils.events.list.invalidate();
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(error.message || "Erro ao atualizar evento");
    },
  });

  const onSubmit = (data: EventFormValues) => {
    if (event) {
      // Edição inteligente: enviar apenas campos não-vazios
      const nonEmptyFields: Record<string, any> = {};
      Object.entries(data).forEach(([key, value]) => {
        if (value !== "" && value !== undefined) {
          nonEmptyFields[key] = value;
        }
      });
      // Garantir que sempre haja pelo menos um campo para atualizar
      const updateData = Object.keys(nonEmptyFields).length > 0
        ? { id: event.id, ...nonEmptyFields }
        : { id: event.id, name: event.name, eventDate: event.eventDate, registrationDeadline: event.registrationDeadline, credentialReleaseDate: event.credentialReleaseDate };
      updateMutation.mutate(updateData as any);
    } else {
      createMutation.mutate(data as CreateEventValues);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{event ? "Editar Evento" : "Novo Evento"}</DialogTitle>
          <DialogDescription>
            {event ? "Atualize as informações do evento" : "Preencha os dados para criar um novo evento"}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome do Evento *</FormLabel>
                  <FormControl>
                    <Input placeholder="Ex: Campeonato Brasileiro 2026" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="eventDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Data do Evento *</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    {!event && (
                      <FormDescription>
                        Prazo e fechamento serão calculados automaticamente
                      </FormDescription>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="location"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Local</FormLabel>
                    <FormControl>
                      <Input placeholder="Ex: Maracanã" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="confronto"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Confronto</FormLabel>
                  <FormControl>
                    <Input placeholder="Ex: Flamengo x Vasco" {...field} />
                  </FormControl>
                  <FormDescription>Aparece na linha CONFRONTO do Excel exportado</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="registrationDeadline"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Prazo de Cadastro *</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormDescription>Dia em que o aviso de encerramento é enviado por email (D-4)</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="credentialReleaseDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fechamento *</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormDescription>Dia em que o evento fecha às 17h (D-3)</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <FormField
                control={form.control}
                name="wo"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>WO</FormLabel>
                    <FormControl>
                      <Input placeholder="Ex: WO123456" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="federation"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Federação</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="CBF">CBF</SelectItem>
                        <SelectItem value="CONMEBOL">CONMEBOL</SelectItem>
                        <SelectItem value="FIFA">FIFA</SelectItem>
                        <SelectItem value="FPF">FPF</SelectItem>
                        <SelectItem value="FERJ">FERJ</SelectItem>
                        <SelectItem value="Outra">Outra</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="eventType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tipo de Evento</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Futebol">Futebol</SelectItem>
                        <SelectItem value="Vôlei">Vôlei</SelectItem>
                        <SelectItem value="Basquete">Basquete</SelectItem>
                        <SelectItem value="Tênis">Tênis</SelectItem>
                        <SelectItem value="Automobilismo">Automobilismo</SelectItem>
                        <SelectItem value="Outro">Outro</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Observações</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Informações adicionais sobre o evento"
                      className="resize-none"
                      rows={3}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                {createMutation.isPending || updateMutation.isPending
                  ? "Salvando..."
                  : event
                  ? "Atualizar"
                  : "Criar Evento"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
