import { useState, useRef } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { Building2, Edit, Plus, Trash2, Download, Upload, CheckCircle, XCircle, AlertCircle } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";

export default function Suppliers() {
  const { user, loading: authLoading } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  // Batch import state
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [importResult, setImportResult] = useState<{
    success: boolean;
    totalRows: number;
    successRows: number;
    errorRows: number;
    errors: Array<{ row: number; name: string; error: string }>;
  } | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    name: "",
    cnpj: "",
    contactName: "",
    contactPhone: "",
    contactEmail: "",
  });

  const { data: suppliers, isLoading, refetch } = trpc.suppliers.list.useQuery(
    undefined,
    { enabled: !authLoading && (user?.role === "admin" || user?.role === "tecnologia") }
  );

  const createMutation = trpc.suppliers.create.useMutation({
    onSuccess: () => {
      toast.success("Fornecedor criado com sucesso!");
      refetch();
      closeDialog();
    },
    onError: (error) => {
      toast.error(`Erro ao criar fornecedor: ${error.message}`);
    },
  });

  const updateMutation = trpc.suppliers.update.useMutation({
    onSuccess: () => {
      toast.success("Fornecedor atualizado com sucesso!");
      refetch();
      closeDialog();
    },
    onError: (error) => {
      toast.error(`Erro ao atualizar fornecedor: ${error.message}`);
    },
  });

  const deleteMutation = trpc.suppliers.delete.useMutation({
    onSuccess: () => {
      toast.success("Fornecedor excluído com sucesso!");
      refetch();
    },
    onError: (error: any) => {
      toast.error(`Erro ao excluir fornecedor: ${error.message}`);
    },
  });

  const downloadTemplateMutation = trpc.exports.downloadSuppliersTemplate.useMutation({
    onSuccess: (data: any) => {
      window.open(data.url, "_blank");
      toast.success("Template baixado com sucesso!");
    },
    onError: (error: any) => {
      toast.error(`Erro ao baixar template: ${error.message}`);
    },
  });

  const batchImportMutation = trpc.batchImports.batchImportSuppliers.useMutation({
    onSuccess: (data: any) => {
      setImportResult(data);
      setIsImporting(false);
      if (data.successRows > 0) {
        refetch();
      }
    },
    onError: (error: any) => {
      setIsImporting(false);
      toast.error(`Erro na importação: ${error.message}`);
    },
  });

  const openCreateDialog = () => {
    setEditingId(null);
    setFormData({
      name: "",
      cnpj: "",
      contactName: "",
      contactPhone: "",
      contactEmail: "",
    });
    setIsDialogOpen(true);
  };

  const openEditDialog = (supplier: any) => {
    setEditingId(supplier.id);
    setFormData({
      name: supplier.name,
      cnpj: supplier.cnpj || "",
      contactName: supplier.contactName || "",
      contactPhone: supplier.contactPhone || "",
      contactEmail: supplier.contactEmail || "",
    });
    setIsDialogOpen(true);
  };

  const closeDialog = () => {
    setIsDialogOpen(false);
    setEditingId(null);
    setFormData({
      name: "",
      cnpj: "",
      contactName: "",
      contactPhone: "",
      contactEmail: "",
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast.error("Nome do fornecedor é obrigatório");
      return;
    }

    if (editingId) {
      updateMutation.mutate({
        id: editingId,
        ...formData,
      });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleDelete = (id: number, name: string) => {
    if (confirm(`Tem certeza que deseja excluir o fornecedor "${name}"?`)) {
      deleteMutation.mutate({ id });
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith(".xlsx") && !file.name.endsWith(".xls")) {
      toast.error("Apenas arquivos Excel (.xlsx ou .xls) são aceitos");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast.error("Arquivo muito grande. Máximo 10MB.");
      return;
    }

    setIsImporting(true);
    setImportResult(null);
    setIsImportDialogOpen(true);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const base64 = btoa(
        new Uint8Array(arrayBuffer).reduce((data, byte) => data + String.fromCharCode(byte), "")
      );

      batchImportMutation.mutate({
        fileBuffer: base64,
        fileName: file.name,
      });
    } catch {
      setIsImporting(false);
      toast.error("Erro ao ler o arquivo");
    }

    // Reset input so same file can be re-selected
    e.target.value = "";
  };

  const filteredSuppliers = suppliers?.filter(s =>
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.cnpj?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.contactName?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (authLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <p>Carregando...</p>
        </div>
      </DashboardLayout>
    );
  }

  if (user?.role !== "admin" && user?.role !== "tecnologia") {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <p className="text-destructive">Acesso negado. Apenas administradores e tecnologia podem acessar esta página.</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Fornecedores</h1>
            <p className="text-muted-foreground">Gerencie os fornecedores cadastrados no sistema</p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => downloadTemplateMutation.mutate()}
              disabled={downloadTemplateMutation.isPending}
            >
              <Download className="mr-2 h-4 w-4" />
              {downloadTemplateMutation.isPending ? "Gerando..." : "Template Excel"}
            </Button>
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="mr-2 h-4 w-4" />
              Importar Lote
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={handleFileSelect}
            />
            <Button onClick={openCreateDialog}>
              <Plus className="mr-2 h-4 w-4" />
              Novo Fornecedor
            </Button>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Lista de Fornecedores
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-4">
              <Input
                placeholder="Buscar por nome, CNPJ ou contato..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="max-w-md"
              />
            </div>

            {isLoading ? (
              <div className="text-center py-8">Carregando fornecedores...</div>
            ) : filteredSuppliers && filteredSuppliers.length > 0 ? (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nome</TableHead>
                      <TableHead>CNPJ</TableHead>
                      <TableHead>Contato</TableHead>
                      <TableHead>Telefone</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead className="text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredSuppliers.map((supplier) => (
                      <TableRow key={supplier.id}>
                        <TableCell className="font-medium">{supplier.name}</TableCell>
                        <TableCell>{supplier.cnpj || "-"}</TableCell>
                        <TableCell>{supplier.contactName || "-"}</TableCell>
                        <TableCell>{supplier.contactPhone || "-"}</TableCell>
                        <TableCell>{supplier.contactEmail || "-"}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditDialog(supplier)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => handleDelete(supplier.id, supplier.name)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                {searchTerm ? "Nenhum fornecedor encontrado com esse critério de busca" : "Nenhum fornecedor cadastrado"}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Create/Edit Dialog */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="sm:max-w-[500px]">
            <form onSubmit={handleSubmit}>
              <DialogHeader>
                <DialogTitle>
                  {editingId ? "Editar Fornecedor" : "Novo Fornecedor"}
                </DialogTitle>
                <DialogDescription>
                  {editingId
                    ? "Atualize as informações do fornecedor"
                    : "Preencha os dados do novo fornecedor"}
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="name">
                    Nome <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="cnpj">CNPJ</Label>
                  <Input
                    id="cnpj"
                    value={formData.cnpj}
                    onChange={(e) => setFormData({ ...formData, cnpj: e.target.value })}
                    placeholder="00.000.000/0000-00"
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="contactName">Nome do Contato</Label>
                  <Input
                    id="contactName"
                    value={formData.contactName}
                    onChange={(e) => setFormData({ ...formData, contactName: e.target.value })}
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="contactPhone">Telefone</Label>
                  <Input
                    id="contactPhone"
                    type="tel"
                    value={formData.contactPhone}
                    onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                    placeholder="(00) 00000-0000"
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="contactEmail">Email</Label>
                  <Input
                    id="contactEmail"
                    type="email"
                    value={formData.contactEmail}
                    onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                    placeholder="contato@fornecedor.com"
                  />
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={closeDialog}>
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? "Salvando..."
                    : editingId
                    ? "Atualizar"
                    : "Criar"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Batch Import Result Dialog */}
        <Dialog open={isImportDialogOpen} onOpenChange={(open) => {
          if (!isImporting) setIsImportDialogOpen(open);
        }}>
          <DialogContent className="sm:max-w-[560px]">
            <DialogHeader>
              <DialogTitle>Importação em Lote — Fornecedores</DialogTitle>
              <DialogDescription>
                Resultado do processamento do arquivo Excel
              </DialogDescription>
            </DialogHeader>

            <div className="py-4">
              {isImporting ? (
                <div className="flex flex-col items-center gap-3 py-8">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                  <p className="text-muted-foreground">Processando arquivo...</p>
                </div>
              ) : importResult ? (
                <div className="space-y-4">
                  {/* Summary */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-lg border p-3 text-center">
                      <p className="text-2xl font-bold">{importResult.totalRows}</p>
                      <p className="text-xs text-muted-foreground">Total</p>
                    </div>
                    <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-center">
                      <p className="text-2xl font-bold text-green-700">{importResult.successRows}</p>
                      <p className="text-xs text-green-600">Importados</p>
                    </div>
                    <div className={`rounded-lg border p-3 text-center ${importResult.errorRows > 0 ? "border-red-200 bg-red-50" : "border-gray-200"}`}>
                      <p className={`text-2xl font-bold ${importResult.errorRows > 0 ? "text-red-700" : "text-muted-foreground"}`}>{importResult.errorRows}</p>
                      <p className={`text-xs ${importResult.errorRows > 0 ? "text-red-600" : "text-muted-foreground"}`}>Erros</p>
                    </div>
                  </div>

                  {/* Status message */}
                  {importResult.success && importResult.successRows > 0 && (
                    <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-3">
                      <CheckCircle className="h-5 w-5 text-green-600 shrink-0" />
                      <p className="text-sm text-green-700">
                        {importResult.successRows} fornecedor{importResult.successRows !== 1 ? "es" : ""} importado{importResult.successRows !== 1 ? "s" : ""} com sucesso!
                      </p>
                    </div>
                  )}

                  {importResult.errorRows > 0 && importResult.successRows > 0 && (
                    <div className="flex items-center gap-2 rounded-lg border border-yellow-200 bg-yellow-50 p-3">
                      <AlertCircle className="h-5 w-5 text-yellow-600 shrink-0" />
                      <p className="text-sm text-yellow-700">
                        Importação parcial: {importResult.successRows} sucesso{importResult.successRows !== 1 ? "s" : ""}, {importResult.errorRows} erro{importResult.errorRows !== 1 ? "s" : ""}.
                      </p>
                    </div>
                  )}

                  {importResult.errorRows > 0 && importResult.successRows === 0 && (
                    <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3">
                      <XCircle className="h-5 w-5 text-red-600 shrink-0" />
                      <p className="text-sm text-red-700">
                        Nenhum fornecedor foi importado. Verifique os erros abaixo.
                      </p>
                    </div>
                  )}

                  {/* Error list */}
                  {importResult.errors.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-sm font-medium">Detalhes dos erros:</p>
                      <div className="max-h-48 overflow-y-auto rounded-md border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="w-16">Linha</TableHead>
                              <TableHead>Nome</TableHead>
                              <TableHead>Motivo</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {importResult.errors.map((err, idx) => (
                              <TableRow key={idx}>
                                <TableCell className="text-muted-foreground">{err.row}</TableCell>
                                <TableCell className="font-medium">{err.name || "-"}</TableCell>
                                <TableCell className="text-red-600 text-sm">{err.error}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setIsImportDialogOpen(false);
                  setImportResult(null);
                }}
                disabled={isImporting}
              >
                Fechar
              </Button>
              {!isImporting && (
                <Button
                  onClick={() => {
                    setImportResult(null);
                    setIsImportDialogOpen(false);
                    setTimeout(() => fileInputRef.current?.click(), 100);
                  }}
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Importar outro arquivo
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
