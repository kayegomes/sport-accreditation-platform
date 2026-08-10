import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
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
const createCollaboratorSchema = z.object({
  supplierId: z.number().optional(),
  name: z.string().min(3, "Nome deve ter pelo menos 3 caracteres"),
  cpf: z.string().regex(/^\d{11}$/, "CPF deve conter 11 dígitos"),
  email: z.string().email("Email inválido").optional().or(z.literal("")),
  phone: z.string().optional().or(z.literal("")),
  jobFunctionId: z.number().optional(),
  vehicleInfo: z.string().optional(),
  access: z.string().min(1, "Selecione a área de acesso"),
  photo: z.string().optional(),
});

// Schema para edição inteligente: todos os campos opcionais (enviar apenas o que mudou)
const editCollaboratorSchema = z.object({
  name: z.string().min(3, "Nome deve ter pelo menos 3 caracteres").optional().or(z.literal("")),
  cpf: z.string().regex(/^\d{11}$/, "CPF deve conter 11 dígitos").optional().or(z.literal("")),
  email: z.string().email("Email inválido").optional().or(z.literal("")),
  phone: z.string().min(10, "Telefone inválido").optional().or(z.literal("")),
  supplierId: z.number().optional(),
  jobFunctionId: z.number().optional(),
  vehicleInfo: z.string().optional(),
  access: z.string().optional(),
  photo: z.string().optional(),
});

type CreateCollaboratorValues = z.infer<typeof createCollaboratorSchema>;
type EditCollaboratorValues = z.infer<typeof editCollaboratorSchema>;
type CollaboratorFormValues = CreateCollaboratorValues | EditCollaboratorValues;

interface CollaboratorFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  collaborator?: any;
}

export function CollaboratorForm({ open, onOpenChange, collaborator }: CollaboratorFormProps) {
  const utils = trpc.useUtils();
  const { user } = useAuth();
  const { data: jobFunctions } = trpc.jobFunctions.list.useQuery();
  const { data: suppliers } = trpc.suppliers.list.useQuery();
  const isEditing = !!collaborator;
  const isAdmin = user?.role === 'admin' || user?.role === 'tecnologia';

  // Photo upload state
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uploadPhotoMutation = trpc.collaborators.uploadPhoto.useMutation({
    onError: (error) => {
      toast.error(error.message || "Erro ao fazer upload da foto");
      setIsUploadingPhoto(false);
    },
  });

  const form = useForm<CollaboratorFormValues>({
    resolver: zodResolver(isEditing ? editCollaboratorSchema : createCollaboratorSchema),
    defaultValues: collaborator ? {
      name: collaborator.name || "",
      cpf: collaborator.cpf || "",
      email: collaborator.email || "",
      phone: collaborator.phone || "",
      jobFunctionId: collaborator.defaultJobFunctionId || collaborator.jobFunctionId || undefined,
      vehicleInfo: collaborator.vehicleInfo || "",
      access: collaborator.access || "",
      photo: collaborator.photoUrl || collaborator.photo || "",
    } : {
      supplierId: undefined,
      name: "",
      cpf: "",
      email: "",
      phone: "",
      vehicleInfo: "",
      access: "",
      photo: "",
    },
  });

  // Reset form when collaborator changes (edit mode: populate with existing data)
  useEffect(() => {
    if (collaborator) {
      const existingPhoto = collaborator.photoUrl || collaborator.photo || "";
      form.reset({
        name: collaborator.name || "",
        cpf: collaborator.cpf || "",
        email: collaborator.email || "",
        phone: collaborator.phone || "",
        supplierId: collaborator.supplierId || undefined,
        jobFunctionId: collaborator.defaultJobFunctionId || collaborator.jobFunctionId || undefined,
        vehicleInfo: collaborator.vehicleInfo || "",
        access: collaborator.access || "",
        photo: existingPhoto,
      });
      setPhotoPreview(existingPhoto || null);
    } else {
      form.reset({
        supplierId: undefined,
        name: "",
        cpf: "",
        email: "",
        phone: "",
        vehicleInfo: "",
        access: "",
        photo: "",
      });
      setPhotoPreview(null);
    }
  }, [collaborator]);

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith("image/")) {
      toast.error("Selecione um arquivo de imagem válido (JPG, PNG, etc.)");
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error("A imagem deve ter no máximo 5MB");
      return;
    }

    setIsUploadingPhoto(true);

    // Read file as base64
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const base64 = ev.target?.result as string;
      setPhotoPreview(base64);

      try {
        const result = await uploadPhotoMutation.mutateAsync({
          base64,
          mimeType: file.type,
          fileName: file.name,
        });
        form.setValue("photo", result.url);
        toast.success("Foto enviada com sucesso!");
      } catch {
        // error handled by onError
        setPhotoPreview(form.getValues("photo") || null);
      } finally {
        setIsUploadingPhoto(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setPhotoPreview(null);
    form.setValue("photo", "");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const createMutation = trpc.collaborators.create.useMutation({
    onSuccess: () => {
      toast.success("Colaborador criado com sucesso!");
      utils.collaborators.list.invalidate();
      utils.dashboard.stats.invalidate();
      onOpenChange(false);
      form.reset();
      setPhotoPreview(null);
    },
    onError: (error) => {
      toast.error(error.message || "Erro ao criar colaborador");
    },
  });

  const updateMutation = trpc.collaborators.update.useMutation({
    onSuccess: () => {
      toast.success("Colaborador atualizado com sucesso!");
      utils.collaborators.list.invalidate();
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(error.message || "Erro ao atualizar colaborador");
    },
  });

  const onSubmit = (data: CollaboratorFormValues) => {
    if (collaborator) {
      // Edição inteligente: enviar apenas campos não-vazios
      const nonEmptyFields: Record<string, any> = {};
      Object.entries(data).forEach(([key, value]) => {
        if (value !== "" && value !== undefined) {
          nonEmptyFields[key] = value;
        }
      });
      // Garantir que sempre haja pelo menos um campo para atualizar
      const updateData = Object.keys(nonEmptyFields).length > 0
        ? { id: collaborator.id, ...nonEmptyFields }
        : { id: collaborator.id, name: collaborator.name, cpf: collaborator.cpf, email: collaborator.email, phone: collaborator.phone };
      updateMutation.mutate(updateData as any);
    } else {
      createMutation.mutate(data as CreateCollaboratorValues);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{collaborator ? "Editar Colaborador" : "Novo Colaborador"}</DialogTitle>
          <DialogDescription>
            {collaborator
              ? "Atualize apenas os campos que deseja alterar. Campos em branco serão mantidos com os valores atuais."
              : "Preencha os dados para cadastrar um novo colaborador"}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">

            {/* Seletor de fornecedor: visível apenas para admin — no modo criação e na edição */}
            {isAdmin && (
              <FormField
                control={form.control}
                name="supplierId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fornecedor {!isEditing && "*"}</FormLabel>
                    <Select
                      onValueChange={(value) => field.onChange(Number(value))}
                      value={field.value?.toString()}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione o fornecedor" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {suppliers?.map((s) => (
                          <SelectItem key={s.id} value={s.id.toString()}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome Completo {!isEditing && "*"}</FormLabel>
                  <FormControl>
                    <Input placeholder="Ex: João Silva Santos" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="cpf"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>CPF {!isEditing && "*"}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="12345678901"
                        maxLength={11}
                        {...field}
                        onChange={(e) => {
                          const value = e.target.value.replace(/\D/g, '');
                          field.onChange(value);
                        }}
                      />
                    </FormControl>
                    <FormDescription>Apenas números</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Telefone</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="(11) 99999-9999"
                        {...field}
                        value={field.value || ""}
                        onChange={(e) => {
                          // Máscara: (XX) XXXXX-XXXX ou (XX) XXXX-XXXX
                          const digits = e.target.value.replace(/\D/g, "").slice(0, 11);
                          let masked = digits;
                          if (digits.length > 10) {
                            masked = `(${digits.slice(0,2)}) ${digits.slice(2,7)}-${digits.slice(7,11)}`;
                          } else if (digits.length > 6) {
                            masked = `(${digits.slice(0,2)}) ${digits.slice(2,6)}-${digits.slice(6,10)}`;
                          } else if (digits.length > 2) {
                            masked = `(${digits.slice(0,2)}) ${digits.slice(2)}`;
                          } else if (digits.length > 0) {
                            masked = `(${digits}`;
                          }
                          field.onChange(masked);
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="joao@example.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="jobFunctionId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Função</FormLabel>
                  <Select
                    onValueChange={(value) => field.onChange(Number(value))}
                    value={field.value?.toString()}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione uma função" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {jobFunctions?.map((func) => (
                        <SelectItem key={func.id} value={func.id.toString()}>
                          {func.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="access"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Acesso *</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value || ""}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione a área de acesso" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="TV Compound">TV Compound</SelectItem>
                      <SelectItem value="Cabine">Cabine</SelectItem>
                      <SelectItem value="Tribuna">Tribuna</SelectItem>
                      <SelectItem value="Campo">Campo</SelectItem>
                      <SelectItem value="Zona Mista">Zona Mista</SelectItem>
                      <SelectItem value="Todos">Todos</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormDescription>Área de acesso do colaborador no evento</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Photo upload — replaces URL field */}
            <FormField
              control={form.control}
              name="photo"
              render={() => (
                <FormItem>
                  <FormLabel>Foto do Colaborador</FormLabel>
                  <div className="flex items-start gap-4">
                    {/* Preview */}
                    <div className="shrink-0">
                      {photoPreview ? (
                        <img
                          src={photoPreview}
                          alt="Preview da foto"
                          className="w-20 h-20 rounded-full object-cover border border-border"
                        />
                      ) : (
                        <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center border border-border text-muted-foreground text-xs text-center leading-tight px-1">
                          Sem foto
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col gap-2 justify-center pt-1">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handlePhotoFileChange}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isUploadingPhoto}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        {isUploadingPhoto ? "Enviando..." : photoPreview ? "Trocar foto" : "Selecionar foto"}
                      </Button>
                      {photoPreview && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={handleRemovePhoto}
                        >
                          Remover foto
                        </Button>
                      )}
                      <p className="text-xs text-muted-foreground">JPG, PNG, WebP — máx. 5MB</p>
                    </div>
                  </div>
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
                disabled={createMutation.isPending || updateMutation.isPending || isUploadingPhoto}
              >
                {createMutation.isPending || updateMutation.isPending
                  ? "Salvando..."
                  : collaborator
                  ? "Atualizar"
                  : "Cadastrar"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
