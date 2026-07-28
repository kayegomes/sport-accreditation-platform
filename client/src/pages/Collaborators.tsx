import { useState, useEffect } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Plus, Edit, Trash2, User, Upload, FileSpreadsheet, Search, X } from "lucide-react";
import { toast } from "sonner";
import { CollaboratorForm } from "@/components/CollaboratorForm";

// Hook de debounce para evitar requisições a cada tecla pressionada
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debouncedValue;
}

// Detecta se o texto digitado é um CPF (apenas dígitos, possivelmente com máscara)
function isCpfInput(text: string): boolean {
  const digits = text.replace(/\D/g, "");
  return digits.length >= 3 && /^\d/.test(text.trim());
}

export default function Collaborators() {
  const { user } = useAuth();
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounce(searchInput, 400);

  const [selectedCollaborator, setSelectedCollaborator] = useState<any | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const utils = trpc.useUtils();

  // Determina se a busca é por CPF ou nome
  const isSearchingByCpf = debouncedSearch.trim() !== "" && isCpfInput(debouncedSearch);
  const searchName = debouncedSearch.trim() !== "" && !isSearchingByCpf ? debouncedSearch.trim() : undefined;
  const searchCpf = isSearchingByCpf ? debouncedSearch.replace(/\D/g, "") : undefined;

  // Query de listagem completa (sem filtro)
  const { data: allCollaborators, isLoading: isLoadingAll } = trpc.collaborators.list.useQuery(
    undefined,
    { enabled: debouncedSearch.trim() === "" }
  );

  // Query de busca com filtro (ativada somente quando há texto)
  const { data: searchedCollaborators, isLoading: isLoadingSearch } = trpc.collaborators.search.useQuery(
    { name: searchName, cpf: searchCpf },
    { enabled: debouncedSearch.trim() !== "" }
  );

  const collaborators = debouncedSearch.trim() === "" ? allCollaborators : searchedCollaborators;
  const isLoading = debouncedSearch.trim() === "" ? isLoadingAll : isLoadingSearch;

  const { data: jobFunctions } = trpc.jobFunctions.list.useQuery();

  const deleteMutation = trpc.collaborators.delete.useMutation({
    onSuccess: () => {
      toast.success("Colaborador excluído com sucesso!");
      utils.collaborators.list.invalidate();
      utils.collaborators.search.invalidate();
      utils.dashboard.stats.invalidate();
    },
    onError: (error: any) => {
      toast.error(error.message || "Erro ao excluir colaborador");
    },
  });

  const handleDelete = (collaboratorId: number, collaboratorName: string) => {
    if (confirm(`Tem certeza que deseja excluir o colaborador "${collaboratorName}"?`)) {
      deleteMutation.mutate({ id: collaboratorId });
    }
  };

  const [batchImportOpen, setBatchImportOpen] = useState(false);
  const [batchFile, setBatchFile] = useState<File | null>(null);
  const [batchStep, setBatchStep] = useState<"upload" | "preview" | "done">("upload");
  const [batchImportId, setBatchImportId] = useState<number | null>(null);
  const [batchResult, setBatchResult] = useState<{ success: boolean; successRows: number; errorRows: number; errors: any[] } | null>(null);

  const downloadTemplateMutation = trpc.exports.downloadCollaboratorsTemplate.useMutation({
    onSuccess: (data) => {
      window.open(data.url, "_blank");
      toast.success("Template baixado com sucesso!");
    },
    onError: (err) => toast.error(err.message),
  });

  const uploadBatchMutation = trpc.batchImports.uploadBatchFile.useMutation({
    onSuccess: (data: any) => {
      setBatchImportId(data.batchImportId);
      setBatchStep("preview");
      toast.success("Arquivo carregado! Revise os dados antes de importar.");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const processBatchMutation = trpc.batchImports.processBatchImport.useMutation({
    onSuccess: (data: any) => {
      setBatchStep("done");
      setBatchResult({
        success: data.success,
        successRows: data.successRows ?? 0,
        errorRows: data.errorRows ?? 0,
        errors: data.errors ?? [],
      });
      utils.collaborators.list.invalidate();
      utils.collaborators.search.invalidate();
      if (data.success) {
        toast.success(`Importação concluída! ${data.successRows} colaboradores importados.`);
      } else if ((data.successRows ?? 0) > 0) {
        toast.warning(`Importação parcial: ${data.successRows} importados, ${data.errorRows} com erro.`);
      } else {
        toast.error(`Importação falhou: ${data.errorRows} erro(s) encontrado(s).`);
      }
    },
    onError: (err: any) => toast.error(err.message),
  });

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
    setBatchStep("upload");
    setBatchImportId(null);
    setBatchResult(null);
    setBatchImportOpen(false);
  }

  if (isLoading && debouncedSearch.trim() === "") {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold">Colaboradores</h1>
        </div>
        <p className="text-muted-foreground">Carregando colaboradores...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Colaboradores</h1>
          <p className="text-muted-foreground">
            Gerencie colaboradores e equipes
          </p>
        </div>
        {(user?.role === 'admin' || user?.role === 'tecnologia' || user?.role === 'fornecedor' || user?.role === 'esporte') && (
          <div className="flex items-center gap-2">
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
            <Button onClick={() => {
              setSelectedCollaborator(null);
              setFormOpen(true);
            }}>
              <Plus className="mr-2 h-4 w-4" />
              Novo Colaborador
            </Button>
          </div>
        )}
      </div>

      {/* Campo de Busca */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        <Input
          type="text"
          placeholder="Buscar por nome ou CPF..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="pl-9 pr-9"
        />
        {searchInput && (
          <button
            onClick={() => setSearchInput("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Limpar busca"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Indicador de busca ativa */}
      {debouncedSearch.trim() !== "" && (
        <p className="text-sm text-muted-foreground -mt-2">
          {isLoading
            ? "Buscando..."
            : `${collaborators?.length ?? 0} resultado(s) para "${debouncedSearch.trim()}"`}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {isLoading ? (
          <Card className="col-span-full">
            <CardContent className="py-10 text-center text-muted-foreground">
              Buscando colaboradores...
            </CardContent>
          </Card>
        ) : collaborators && collaborators.length > 0 ? (
          collaborators.map((collaborator) => (
            <Card key={collaborator.id}>
              <CardHeader>
                <div className="flex items-start gap-4">
                  <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                    {collaborator.photoUrl ? (
                      <img 
                        src={collaborator.photoUrl} 
                        alt={collaborator.name}
                        className="h-12 w-12 rounded-full object-cover"
                      />
                    ) : (
                      <User className="h-6 w-6 text-primary" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <CardTitle className="truncate">{collaborator.name}</CardTitle>
                    <CardDescription className="truncate">
                      CPF: {collaborator.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-sm">
                  <div>
                    <p className="text-muted-foreground">Email</p>
                    <p className="font-medium truncate">{collaborator.email}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Telefone</p>
                    <p className="font-medium">{collaborator.phone}</p>
                  </div>
                  {collaborator.defaultJobFunctionId && (
                    <div>
                      <p className="text-muted-foreground">Função</p>
                      <Badge variant="outline">
                        {jobFunctions?.find(f => f.id === collaborator.defaultJobFunctionId)?.name ?? `ID ${collaborator.defaultJobFunctionId}`}
                      </Badge>
                    </div>
                  )}
                  {(user?.role === 'admin' || user?.role === 'consulta') && (collaborator as any).supplierName && (
                    <div>
                      <p className="text-muted-foreground">Fornecedor</p>
                      <Badge variant="secondary" className="truncate max-w-full">{(collaborator as any).supplierName}</Badge>
                    </div>
                  )}
                  {collaborator.vehicleInfo && (
                    <div>
                      <p className="text-muted-foreground">Veículo</p>
                      <p className="font-medium text-xs">{collaborator.vehicleInfo}</p>
                    </div>
                  )}
                </div>

                {(user?.role === 'admin' || user?.role === 'tecnologia' ||
                  ((user?.role === 'fornecedor' || user?.role === 'esporte') && user.supplierId === collaborator.supplierId)) && (
                  <div className="flex gap-2 mt-4">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => {
                        setSelectedCollaborator(collaborator);
                        setFormOpen(true);
                      }}
                    >
                      <Edit className="mr-2 h-4 w-4" />
                      Editar
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleDelete(collaborator.id, collaborator.name)}
                      disabled={deleteMutation.isPending}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        ) : (
          <Card className="col-span-full">
            <CardContent className="py-10 text-center text-muted-foreground">
              {debouncedSearch.trim() !== ""
                ? `Nenhum colaborador encontrado para "${debouncedSearch.trim()}"`
                : "Nenhum colaborador cadastrado"}
            </CardContent>
          </Card>
        )}
      </div>

      <CollaboratorForm
        open={formOpen}
        onOpenChange={setFormOpen}
        collaborator={selectedCollaborator}
      />

      {/* Batch Import Modal */}
      {batchImportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-background rounded-lg shadow-xl p-6 w-full max-w-lg mx-4">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Upload className="h-5 w-5 text-primary" />
              Importar Colaboradores em Lote
            </h2>

            {batchStep === "upload" && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Faça upload de uma planilha Excel (.xlsx) com os dados dos colaboradores.
                  Use o botão <strong>Template Excel</strong> para baixar o modelo correto.
                </p>
                <div
                  className="border-2 border-dashed border-border rounded-lg p-8 text-center cursor-pointer hover:border-primary transition-colors"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files[0];
                    if (file) setBatchFile(file);
                  }}
                  onClick={() => document.getElementById("collab-batch-input")?.click()}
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
                    id="collab-batch-input"
                    type="file"
                    accept=".xlsx"
                    className="hidden"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) setBatchFile(f); }}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={resetBatchImport}>Cancelar</Button>
                  <Button
                    onClick={handleBatchUpload}
                    disabled={!batchFile || uploadBatchMutation.isPending}
                  >
                    {uploadBatchMutation.isPending ? "Carregando..." : "Próximo"}
                  </Button>
                </div>
              </div>
            )}

            {batchStep === "preview" && (
              <div className="space-y-4">
                <div className="rounded-lg bg-muted p-4">
                  <p className="text-sm font-medium">Arquivo carregado com sucesso!</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Clique em <strong>Confirmar Importação</strong> para processar os colaboradores.
                  </p>
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setBatchStep("upload")}>Voltar</Button>
                  <Button
                    onClick={handleBatchConfirm}
                    disabled={processBatchMutation.isPending}
                  >
                    {processBatchMutation.isPending ? "Importando..." : "Confirmar Importação"}
                  </Button>
                </div>
              </div>
            )}

            {batchStep === "done" && batchResult && (
              <div className="space-y-4">
                <div className="text-center">
                  <div className={`rounded-full p-4 w-16 h-16 mx-auto flex items-center justify-center ${batchResult.success ? 'bg-green-100' : batchResult.successRows > 0 ? 'bg-yellow-100' : 'bg-red-100'}`}>
                    <User className={`h-8 w-8 ${batchResult.success ? 'text-green-600' : batchResult.successRows > 0 ? 'text-yellow-600' : 'text-red-600'}`} />
                  </div>
                  <p className="font-medium text-lg mt-3">
                    {batchResult.success ? 'Importação Concluída!' : batchResult.successRows > 0 ? 'Importação Parcial' : 'Importação com Erros'}
                  </p>
                  <div className="flex justify-center gap-4 mt-2">
                    {batchResult.successRows > 0 && (
                      <span className="text-sm text-green-600 font-medium">{batchResult.successRows} importado(s) com sucesso</span>
                    )}
                    {batchResult.errorRows > 0 && (
                      <span className="text-sm text-red-600 font-medium">{batchResult.errorRows} erro(s)</span>
                    )}
                  </div>
                </div>
                {batchResult.errors.length > 0 && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-3 max-h-48 overflow-y-auto">
                    <p className="text-sm font-medium text-red-700 mb-2">Detalhes dos erros:</p>
                    {batchResult.errors.map((err: any, i: number) => (
                      <p key={i} className="text-xs text-red-600">
                        {err.row ? `Linha ${err.row}: ` : err.cpf ? `CPF ${err.cpf}: ` : ''}{err.message || err.error}
                      </p>
                    ))}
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
    </div>
  );
}
