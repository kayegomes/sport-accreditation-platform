import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Plus, Search, Edit, Trash2, Car, AlertCircle, Download, Upload, FileSpreadsheet } from "lucide-react";

type VehicleFormData = {
  supplierId: number;
  plate: string;
  model: string;
  brand: string;
  color: string;
  year: string;
  notes: string;
};

const emptyForm: VehicleFormData = {
  supplierId: 0,
  plate: "",
  model: "",
  brand: "",
  color: "",
  year: "",
  notes: "",
};

export default function Vehicles() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<VehicleFormData>(emptyForm);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

  const utils = trpc.useUtils();

  const { data: vehicles = [], isLoading } = trpc.vehicles.list.useQuery({});
  const { data: suppliers = [] } = trpc.suppliers.list.useQuery(
    undefined,
    { enabled: user?.role === "admin" }
  );

  const createMutation = trpc.vehicles.create.useMutation({
    onSuccess: () => {
      toast.success("Veículo cadastrado com sucesso!");
      utils.vehicles.list.invalidate();
      setModalOpen(false);
      setForm(emptyForm);
    },
    onError: (err) => toast.error(err.message),
  });

  const updateMutation = trpc.vehicles.update.useMutation({
    onSuccess: () => {
      toast.success("Veículo atualizado com sucesso!");
      utils.vehicles.list.invalidate();
      setModalOpen(false);
      setEditingId(null);
      setForm(emptyForm);
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = trpc.vehicles.delete.useMutation({
    onSuccess: () => {
      toast.success("Veículo removido com sucesso!");
      utils.vehicles.list.invalidate();
      setDeleteConfirm(null);
    },
    onError: (err) => toast.error(err.message),
  });

  const filtered = vehicles.filter((v) => {
    const q = search.toLowerCase();
    return (
      v.plate.toLowerCase().includes(q) ||
      v.model.toLowerCase().includes(q) ||
      (v.brand ?? "").toLowerCase().includes(q) ||
      (v.supplierName ?? "").toLowerCase().includes(q)
    );
  });

  function openCreate() {
    setEditingId(null);
    setForm({
      ...emptyForm,
      supplierId: (user?.role === "fornecedor" || user?.role === "esporte") && user.supplierId ? user.supplierId : 0,
    });
    setModalOpen(true);
  }

  function openEdit(v: typeof vehicles[0]) {
    setEditingId(v.id);
    setForm({
      supplierId: v.supplierId,
      plate: v.plate,
      model: v.model,
      brand: v.brand ?? "",
      color: v.color ?? "",
      year: v.year ? String(v.year) : "",
      notes: v.notes ?? "",
    });
    setModalOpen(true);
  }

  function handleSubmit() {
    if (!form.plate || !form.model) {
      toast.error("Placa e modelo são obrigatórios");
      return;
    }
    const supplierId = (user?.role === "fornecedor" || user?.role === "esporte") ? (user.supplierId ?? 0) : form.supplierId;
    if (!supplierId) {
      toast.error("Selecione um fornecedor");
      return;
    }

    const payload = {
      supplierId,
      plate: form.plate,
      model: form.model,
      brand: form.brand || undefined,
      color: form.color || undefined,
      year: form.year ? parseInt(form.year) : undefined,
      notes: form.notes || undefined,
    };

    if (editingId) {
      updateMutation.mutate({ id: editingId, ...payload });
    } else {
      createMutation.mutate(payload);
    }
  }

  const [batchImportOpen, setBatchImportOpen] = useState(false);
  const [batchFile, setBatchFile] = useState<File | null>(null);
  const [batchPreview, setBatchPreview] = useState<any[]>([]);
  const [batchErrors, setBatchErrors] = useState<any[]>([]);
  const [batchStep, setBatchStep] = useState<"upload" | "preview" | "done">("upload");
  const [batchImportId, setBatchImportId] = useState<number | null>(null);

  const downloadTemplateMutation = trpc.vehicles.downloadTemplate.useMutation({
    onSuccess: (data) => {
      window.open(data.url, "_blank");
      toast.success("Template baixado com sucesso!");
    },
    onError: (err) => toast.error(err.message),
  });

  const uploadBatchMutation = trpc.vehicles.uploadBatchFile.useMutation({
    onSuccess: (data) => {
      setBatchImportId(data.batchImportId);
      setBatchStep("preview");
      toast.success("Arquivo carregado! Revise os dados antes de importar.");
    },
    onError: (err) => toast.error(err.message),
  });

  const processBatchMutation = trpc.vehicles.processBatchImport.useMutation({
    onSuccess: (data) => {
      setBatchStep("done");
      utils.vehicles.list.invalidate();
      if (data.success) {
        toast.success(`Importação concluída! ${data.successRows} veículos importados.`);
      } else {
        toast.warning(`Importação parcial: ${data.successRows} sucesso, ${data.errorRows} erros.`);
      }
    },
    onError: (err) => toast.error(err.message),
  });

  async function handleBatchFileSelect(file: File) {
    setBatchFile(file);
    // Simple preview: just show file name and size
    setBatchPreview([{ name: file.name, size: `${(file.size / 1024).toFixed(1)} KB` }]);
    setBatchErrors([]);
  }

  async function handleBatchUpload() {
    if (!batchFile) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = (e.target?.result as string).split(",")[1];
      uploadBatchMutation.mutate({
        fileBuffer: base64,
        fileName: batchFile.name,
      });
    };
    reader.readAsDataURL(batchFile);
  }

  function handleBatchConfirm() {
    if (!batchImportId) return;
    processBatchMutation.mutate({ batchImportId });
  }

  function resetBatchImport() {
    setBatchFile(null);
    setBatchPreview([]);
    setBatchErrors([]);
    setBatchStep("upload");
    setBatchImportId(null);
    setBatchImportOpen(false);
  }

  const isReadOnly = user?.role === "consulta";

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <Car className="h-6 w-6 text-primary" />
              Veículos
            </h1>
            <p className="text-muted-foreground mt-1">
              Gerencie os veículos cadastrados por fornecedor
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!isReadOnly && (
              <>
                <Button
                  variant="outline"
                  onClick={() => downloadTemplateMutation.mutate()}
                  disabled={downloadTemplateMutation.isPending}
                  className="gap-2"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  Template Excel
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setBatchImportOpen(true)}
                  className="gap-2"
                >
                  <Upload className="h-4 w-4" />
                  Importar Lote
                </Button>
                <Button onClick={openCreate} className="gap-2">
                  <Plus className="h-4 w-4" />
                  Novo Veículo
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-primary">{vehicles.length}</div>
              <div className="text-sm text-muted-foreground">Total de Veículos</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-green-600">
                {vehicles.filter((v) => v.active).length}
              </div>
              <div className="text-sm text-muted-foreground">Ativos</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-blue-600">
                {new Set(vehicles.map((v) => v.supplierId)).size}
              </div>
              <div className="text-sm text-muted-foreground">Fornecedores</div>
            </CardContent>
          </Card>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por placa, modelo, marca ou fornecedor..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        {/* Table */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {filtered.length} veículo{filtered.length !== 1 ? "s" : ""} encontrado{filtered.length !== 1 ? "s" : ""}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-8 text-center text-muted-foreground">Carregando...</div>
            ) : filtered.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">
                <Car className="h-12 w-12 mx-auto mb-3 opacity-30" />
                <p>Nenhum veículo encontrado</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Placa</TableHead>
                    <TableHead>Modelo / Marca</TableHead>
                    <TableHead>Cor</TableHead>
                    <TableHead>Ano</TableHead>
                    <TableHead>Fornecedor</TableHead>
                    <TableHead>Status</TableHead>
                    {!isReadOnly && <TableHead className="text-right">Ações</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((v) => (
                    <TableRow key={v.id}>
                      <TableCell className="font-mono font-bold text-primary">{v.plate}</TableCell>
                      <TableCell>
                        <div className="font-medium">{v.model}</div>
                        {v.brand && <div className="text-xs text-muted-foreground">{v.brand}</div>}
                      </TableCell>
                      <TableCell>{v.color ?? "—"}</TableCell>
                      <TableCell>{v.year ?? "—"}</TableCell>
                      <TableCell>
                        <span className="text-sm">{v.supplierName ?? "—"}</span>
                      </TableCell>
                      <TableCell>
                        <Badge variant={v.active ? "default" : "secondary"}>
                          {v.active ? "Ativo" : "Inativo"}
                        </Badge>
                      </TableCell>
                      {!isReadOnly && (
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openEdit(v)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-destructive hover:text-destructive"
                              onClick={() => setDeleteConfirm(v.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Create/Edit Modal */}
        <Dialog open={modalOpen} onOpenChange={setModalOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{editingId ? "Editar Veículo" : "Novo Veículo"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              {user?.role === "admin" && (
                <div className="space-y-1">
                  <Label>Fornecedor *</Label>
                  <Select
                    value={form.supplierId ? String(form.supplierId) : "NONE"}
                    onValueChange={(v) => setForm((f) => ({ ...f, supplierId: v === "NONE" ? 0 : parseInt(v) }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione o fornecedor" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">Selecione...</SelectItem>
                      {suppliers.map((s) => (
                        <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label>Placa *</Label>
                  <Input
                    placeholder="ABC1234 ou ABC1D23"
                    value={form.plate}
                    onChange={(e) => setForm((f) => ({ ...f, plate: e.target.value.toUpperCase() }))}
                    maxLength={8}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Modelo *</Label>
                  <Input
                    placeholder="Ex: Corolla"
                    value={form.model}
                    onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label>Marca</Label>
                  <Input
                    placeholder="Ex: Toyota"
                    value={form.brand}
                    onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Cor</Label>
                  <Input
                    placeholder="Ex: Prata"
                    value={form.color}
                    onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label>Ano</Label>
                <Input
                  type="number"
                  placeholder="Ex: 2022"
                  value={form.year}
                  onChange={(e) => setForm((f) => ({ ...f, year: e.target.value }))}
                  min={1900}
                  max={new Date().getFullYear() + 1}
                />
              </div>

              <div className="space-y-1">
                <Label>Observações</Label>
                <Textarea
                  placeholder="Informações adicionais..."
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  rows={2}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setModalOpen(false)}>Cancelar</Button>
              <Button
                onClick={handleSubmit}
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                {editingId ? "Salvar Alterações" : "Cadastrar Veículo"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Batch Import Modal */}
        <Dialog open={batchImportOpen} onOpenChange={(open) => { if (!open) resetBatchImport(); }}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Upload className="h-5 w-5 text-primary" />
                Importar Veículos em Lote
              </DialogTitle>
            </DialogHeader>

            {batchStep === "upload" && (
              <div className="space-y-4 py-2">
                <p className="text-sm text-muted-foreground">
                  Faça upload de uma planilha Excel (.xlsx) com os dados dos veículos.
                  Use o botão <strong>Template Excel</strong> para baixar o modelo correto.
                </p>
                <div
                  className="border-2 border-dashed border-border rounded-lg p-8 text-center cursor-pointer hover:border-primary transition-colors"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files[0];
                    if (file) handleBatchFileSelect(file);
                  }}
                  onClick={() => document.getElementById("vehicle-batch-input")?.click()}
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
                    id="vehicle-batch-input"
                    type="file"
                    accept=".xlsx"
                    className="hidden"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) handleBatchFileSelect(f); }}
                  />
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={resetBatchImport}>Cancelar</Button>
                  <Button
                    onClick={handleBatchUpload}
                    disabled={!batchFile || uploadBatchMutation.isPending}
                  >
                    {uploadBatchMutation.isPending ? "Carregando..." : "Próximo"}
                  </Button>
                </DialogFooter>
              </div>
            )}

            {batchStep === "preview" && (
              <div className="space-y-4 py-2">
                <div className="rounded-lg bg-muted p-4">
                  <p className="text-sm font-medium">Arquivo carregado com sucesso!</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Clique em <strong>Confirmar Importação</strong> para processar os veículos.
                    O sistema validará os dados e importará os registros válidos.
                  </p>
                </div>
                {batchErrors.length > 0 && (
                  <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-4">
                    <p className="text-sm font-medium text-destructive mb-2">Erros encontrados:</p>
                    {batchErrors.map((err, i) => (
                      <p key={i} className="text-xs text-destructive">Linha {err.row}: {err.message}</p>
                    ))}
                  </div>
                )}
                <DialogFooter>
                  <Button variant="outline" onClick={() => setBatchStep("upload")}>Voltar</Button>
                  <Button
                    onClick={handleBatchConfirm}
                    disabled={processBatchMutation.isPending}
                  >
                    {processBatchMutation.isPending ? "Importando..." : "Confirmar Importação"}
                  </Button>
                </DialogFooter>
              </div>
            )}

            {batchStep === "done" && (
              <div className="space-y-4 py-2 text-center">
                <div className="rounded-full bg-green-100 p-4 w-16 h-16 mx-auto flex items-center justify-center">
                  <Car className="h-8 w-8 text-green-600" />
                </div>
                <p className="font-medium text-lg">Importação Concluída!</p>
                <p className="text-sm text-muted-foreground">Os veículos foram importados com sucesso.</p>
                <DialogFooter>
                  <Button onClick={resetBatchImport}>Fechar</Button>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Delete Confirm */}
        <Dialog open={deleteConfirm !== null} onOpenChange={() => setDeleteConfirm(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <AlertCircle className="h-5 w-5" />
                Confirmar Remoção
              </DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              Tem certeza que deseja remover este veículo? Esta ação não pode ser desfeita.
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeleteConfirm(null)}>Cancelar</Button>
              <Button
                variant="destructive"
                onClick={() => deleteConfirm && deleteMutation.mutate({ id: deleteConfirm })}
                disabled={deleteMutation.isPending}
              >
                Remover
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
