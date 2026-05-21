import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { trpc } from "@/lib/trpc";
import React, { useState, useMemo } from "react";
import { ChevronDown, ChevronRight, AlertCircle, X, User, Calendar, Package, Users, Truck, FileText, Shield, Upload, Lock, Settings } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

type ActionType = "CREATE" | "UPDATE" | "DELETE" | "ALL";
type EntityType = "EVENT" | "COLLABORATOR" | "ACCREDITATION" | "SUPPLIER" | "JOB_FUNCTION" | "USER" | "ALL";

// ============================================================================
// Mapeamento de ações e entidades para linguagem amigável
// ============================================================================

const ACTION_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  CREATE:       { label: "Criação",           color: "text-emerald-700", bg: "bg-emerald-50 border-emerald-200" },
  UPDATE:       { label: "Atualização",       color: "text-blue-700",    bg: "bg-blue-50 border-blue-200" },
  DELETE:       { label: "Exclusão",          color: "text-red-700",     bg: "bg-red-50 border-red-200" },
  LOGIN:        { label: "Login",             color: "text-purple-700",  bg: "bg-purple-50 border-purple-200" },
  LOGOUT:       { label: "Logout",            color: "text-gray-700",    bg: "bg-gray-50 border-gray-200" },
  UPLOAD:       { label: "Upload de arquivo", color: "text-orange-700",  bg: "bg-orange-50 border-orange-200" },
  EXPORT:       { label: "Exportação",        color: "text-teal-700",    bg: "bg-teal-50 border-teal-200" },
  GRANT_ACCESS: { label: "Acesso concedido",  color: "text-emerald-700", bg: "bg-emerald-50 border-emerald-200" },
  REVOKE_ACCESS:{ label: "Acesso revogado",   color: "text-red-700",     bg: "bg-red-50 border-red-200" },
  ACCESS_DENIED:{ label: "Acesso negado",     color: "text-red-700",     bg: "bg-red-50 border-red-200" },
  SET_LIMIT:    { label: "Limite definido",   color: "text-yellow-700",  bg: "bg-yellow-50 border-yellow-200" },
};

const ENTITY_LABELS: Record<string, { label: string; icon: React.ReactNode }> = {
  EVENT:                { label: "Evento",              icon: <Calendar className="h-3.5 w-3.5" /> },
  COLLABORATOR:         { label: "Colaborador",         icon: <User className="h-3.5 w-3.5" /> },
  ACCREDITATION:        { label: "Credenciamento",      icon: <Shield className="h-3.5 w-3.5" /> },
  SUPPLIER:             { label: "Fornecedor",          icon: <Package className="h-3.5 w-3.5" /> },
  JOB_FUNCTION:         { label: "Função",              icon: <Settings className="h-3.5 w-3.5" /> },
  USER:                 { label: "Usuário",             icon: <Users className="h-3.5 w-3.5" /> },
  VEHICLE:              { label: "Veículo",             icon: <Truck className="h-3.5 w-3.5" /> },
  EVENT_VEHICLE:        { label: "Veículo no evento",   icon: <Truck className="h-3.5 w-3.5" /> },
  EVENT_SUPPLIER:       { label: "Fornecedor no evento",icon: <Package className="h-3.5 w-3.5" /> },
  EVENT_FUNCTION_LIMIT: { label: "Limite de função",    icon: <Settings className="h-3.5 w-3.5" /> },
  DOCUMENT:             { label: "Documento",           icon: <FileText className="h-3.5 w-3.5" /> },
  ADMIN_FUNCTION:       { label: "Função administrativa",icon: <Lock className="h-3.5 w-3.5" /> },
  BATCH_IMPORT_VEHICLES:{ label: "Importação em lote",  icon: <Upload className="h-3.5 w-3.5" /> },
};

/**
 * Gera uma descrição legível da ação com base na ação, entidade e detalhes.
 */
function buildDescription(action: string, entityType: string, details: any): string {
  const entity = ENTITY_LABELS[entityType]?.label ?? entityType;
  const actionLabel = ACTION_LABELS[action]?.label ?? action;

  // Detalhes extras para deixar mais descritivo
  let extra = "";
  if (details) {
    try {
      const d = typeof details === "string" ? JSON.parse(details) : details;
      if (d.name) extra = `"${d.name}"`;
      else if (d.email) extra = `(${d.email})`;
      else if (d.plate) extra = `placa ${d.plate}`;
      else if (d.cpf) extra = `CPF ${d.cpf}`;
      else if (d.wo) extra = `WO ${d.wo}`;
      else if (d.status) extra = `→ status "${d.status}"`;
      else if (d.role) extra = `→ perfil "${d.role}"`;
      else if (d.action === "change_password") return "Senha alterada pelo próprio usuário";
      else if (d.maxCount !== undefined) extra = `(limite: ${d.maxCount})`;
    } catch {
      // ignore parse errors
    }
  }

  if (action === "GRANT_ACCESS") return `Fornecedor vinculado ao evento`;
  if (action === "REVOKE_ACCESS") return `Fornecedor removido do evento`;
  if (action === "ACCESS_DENIED") return `Tentativa de acesso negada a ${entity}`;
  if (action === "EXPORT") return `Exportação de dados de ${entity}`;
  if (action === "UPLOAD") return `Arquivo enviado para ${entity} ${extra}`.trim();
  if (action === "SET_LIMIT") return `Limite de vagas definido para função ${extra}`.trim();
  if (action === "LOGIN") return "Usuário realizou login";
  if (action === "LOGOUT") return "Usuário realizou logout";

  return `${actionLabel} de ${entity}${extra ? " " + extra : ""}`.trim();
}

/**
 * Formata os detalhes JSON de forma legível, traduzindo chaves técnicas.
 */
const FIELD_LABELS: Record<string, string> = {
  name: "Nome",
  email: "E-mail",
  role: "Perfil",
  status: "Status",
  cpf: "CPF",
  phone: "Telefone",
  notes: "Observações",
  active: "Ativo",
  supplierId: "ID do Fornecedor",
  eventId: "ID do Evento",
  collaboratorId: "ID do Colaborador",
  jobFunctionId: "ID da Função",
  maxCount: "Limite máximo",
  plate: "Placa",
  model: "Modelo",
  brand: "Marca",
  color: "Cor",
  wo: "WO",
  location: "Local",
  eventDate: "Data do evento",
  federation: "Federação",
  eventType: "Tipo de evento",
  contactName: "Contato",
  contactEmail: "E-mail do contato",
  contactPhone: "Telefone do contato",
  cnpj: "CNPJ",
  action: "Ação interna",
  documentType: "Tipo de documento",
  fileName: "Nome do arquivo",
  mimeType: "Tipo de arquivo",
  fileSize: "Tamanho",
};

const ROLE_LABELS: Record<string, string> = {
  admin: "Administrador",
  tecnologia: "Tecnologia",
  fornecedor: "Fornecedor",
  consulta: "Consulta",
};

const STATUS_LABELS: Record<string, string> = {
  pendente: "Pendente",
  aprovado: "Aprovado",
  rejeitado: "Rejeitado",
  credenciado: "Credenciado",
  aberto: "Aberto",
  em_verificacao: "Em verificação",
  extraido: "Extraído",
  enviado: "Enviado",
  concluido: "Concluído",
};

function formatDetailsReadable(data: any): React.ReactNode {
  if (!data) return <span className="text-muted-foreground">Sem detalhes</span>;
  try {
    const parsed = typeof data === "string" ? JSON.parse(data) : data;
    const entries = Object.entries(parsed).filter(([, v]) => v !== undefined && v !== null && v !== "");
    if (entries.length === 0) return <span className="text-muted-foreground">Sem detalhes</span>;
    return (
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
        {entries.map(([key, value]) => {
          const label = FIELD_LABELS[key] ?? key;
          let displayValue: string = String(value);
          if (key === "role") displayValue = ROLE_LABELS[displayValue] ?? displayValue;
          if (key === "status") displayValue = STATUS_LABELS[displayValue] ?? displayValue;
          if (key === "active") displayValue = value ? "Sim" : "Não";
          if (typeof value === "boolean") displayValue = value ? "Sim" : "Não";
          return (
            <div key={key} className="flex gap-2 text-sm">
              <dt className="font-medium text-muted-foreground min-w-[120px]">{label}:</dt>
              <dd className="text-foreground break-all">{displayValue}</dd>
            </div>
          );
        })}
      </dl>
    );
  } catch {
    return <span className="text-sm text-muted-foreground">{String(data)}</span>;
  }
}

export default function AuditLogs() {
  const { user, loading: authLoading } = useAuth();
  const [expandedRows, setExpandedRows] = useState<Set<number>>(new Set());
  const [actionFilter, setActionFilter] = useState<ActionType>("ALL");
  const [entityFilter, setEntityFilter] = useState<EntityType>("ALL");
  const [userFilter, setUserFilter] = useState<string>("ALL_USERS");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  const { data: logs, isLoading } = trpc.auditLogs.list.useQuery(
    {
      action: actionFilter === "ALL" ? undefined : actionFilter,
      entityType: entityFilter === "ALL" ? undefined : entityFilter,
      userId: userFilter && userFilter !== "ALL_USERS" ? Number(userFilter) : undefined,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
    },
    { enabled: !authLoading && user?.role === "admin" }
  );

  const uniqueUsers = useMemo(() => {
    if (!logs) return [];
    const map = new Map<number, string>();
    logs.forEach(log => {
      if (log.userId && log.userName) map.set(log.userId, log.userName);
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [logs]);

  const toggleRow = (id: number) => {
    setExpandedRows(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const clearFilters = () => {
    setActionFilter("ALL");
    setEntityFilter("ALL");
    setUserFilter("ALL_USERS");
    setStartDate("");
    setEndDate("");
  };

  const hasActiveFilters = actionFilter !== "ALL" || entityFilter !== "ALL" || (userFilter && userFilter !== "ALL_USERS") || startDate || endDate;

  const formatDate = (date: Date) =>
    new Date(date).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

  if (authLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-96">
          <div className="text-muted-foreground">Carregando...</div>
        </div>
      </DashboardLayout>
    );
  }

  if (user?.role !== "admin") {
    return (
      <DashboardLayout>
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>Apenas administradores podem acessar os logs de auditoria.</AlertDescription>
        </Alert>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Histórico de Atividades</h1>
          <p className="text-muted-foreground">Registro de todas as ações realizadas no sistema</p>
        </div>

        {/* Filters */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Filtros</CardTitle>
                <CardDescription>Refine a busca por período, usuário ou tipo de ação</CardDescription>
              </div>
              {hasActiveFilters && (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  <X className="mr-2 h-4 w-4" />
                  Limpar Filtros
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              <div>
                <label className="text-sm font-medium mb-2 block">Tipo de Ação</label>
                <Select value={actionFilter} onValueChange={(v) => setActionFilter(v as ActionType)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Todas as ações</SelectItem>
                    <SelectItem value="CREATE">Criação</SelectItem>
                    <SelectItem value="UPDATE">Atualização</SelectItem>
                    <SelectItem value="DELETE">Exclusão</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Área do Sistema</label>
                <Select value={entityFilter} onValueChange={(v) => setEntityFilter(v as EntityType)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Todas as áreas</SelectItem>
                    <SelectItem value="EVENT">Eventos</SelectItem>
                    <SelectItem value="COLLABORATOR">Colaboradores</SelectItem>
                    <SelectItem value="ACCREDITATION">Credenciamentos</SelectItem>
                    <SelectItem value="SUPPLIER">Fornecedores</SelectItem>
                    <SelectItem value="JOB_FUNCTION">Funções</SelectItem>
                    <SelectItem value="USER">Usuários</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Usuário</label>
                <Select value={userFilter} onValueChange={setUserFilter}>
                  <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL_USERS">Todos os usuários</SelectItem>
                    {uniqueUsers.map(u => (
                      <SelectItem key={u.id} value={u.id.toString()}>{u.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Data Início</label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Data Fim</label>
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Logs Table */}
        <Card>
          <CardHeader>
            <CardTitle>Registros de Atividade</CardTitle>
            <CardDescription>{logs?.length || 0} registro(s) encontrado(s)</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8 text-muted-foreground">Carregando registros...</div>
            ) : !logs || logs.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">Nenhum registro encontrado para os filtros selecionados</div>
            ) : (
              <div className="border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12"></TableHead>
                      <TableHead>Data e Hora</TableHead>
                      <TableHead>Usuário</TableHead>
                      <TableHead>O que aconteceu</TableHead>
                      <TableHead>Área</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {logs.map(log => {
                      const actionInfo = ACTION_LABELS[log.action] ?? { label: log.action, color: "text-gray-700", bg: "bg-gray-50 border-gray-200" };
                      const entityInfo = ENTITY_LABELS[log.entityType] ?? { label: log.entityType, icon: null };
                      const description = buildDescription(log.action, log.entityType, log.details);
                      return (
                        <React.Fragment key={log.id}>
                          <TableRow
                            className="cursor-pointer hover:bg-accent"
                            onClick={() => toggleRow(log.id)}
                          >
                            <TableCell>
                              <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); toggleRow(log.id); }}>
                                {expandedRows.has(log.id) ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                              </Button>
                            </TableCell>
                            <TableCell className="text-sm whitespace-nowrap">
                              {formatDate(log.createdAt)}
                            </TableCell>
                            <TableCell>
                              <div className="font-medium text-sm">{log.userName ?? "Sistema"}</div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <span className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-medium ${actionInfo.bg} ${actionInfo.color}`}>
                                  {actionInfo.label}
                                </span>
                                <span className="text-sm">{description}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                                {entityInfo.icon}
                                <span>{entityInfo.label}</span>
                              </div>
                            </TableCell>
                          </TableRow>
                          {expandedRows.has(log.id) && (
                            <TableRow key={`expanded-${log.id}`}>
                              <TableCell colSpan={5} className="bg-muted/30">
                                <div className="p-4 space-y-3">
                                  <h4 className="font-semibold text-sm">Detalhes da ação</h4>
                                  {formatDetailsReadable(log.details)}
                                  <div className="flex gap-6 text-xs text-muted-foreground pt-2 border-t">
                                    {log.entityId && <span>ID do registro: <strong>{log.entityId}</strong></span>}
                                    {log.ipAddress && <span>IP de origem: <strong>{log.ipAddress}</strong></span>}
                                    {log.userAgent && <span className="truncate max-w-xs" title={log.userAgent}>Navegador: <strong>{log.userAgent.split(" ")[0]}</strong></span>}
                                  </div>
                                </div>
                              </TableCell>
                            </TableRow>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
