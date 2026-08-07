import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { trpc } from "@/lib/trpc";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { Search, Pencil, AlertCircle, Users, ShieldCheck, Building2, Eye, UserPlus } from "lucide-react";

type UserRow = {
  id: number;
  name: string | null;
  email: string | null;
  role: "admin" | "tecnologia" | "fornecedor" | "esporte" | "consulta";
  supplierId: number | null;
  active: boolean;
  createdAt: Date;
  lastSignedIn: Date;
  supplierName: string | null;
};

const ROLE_LABELS: Record<string, string> = {
  admin: "Administrador",
  tecnologia: "Tecnologia",
  fornecedor: "Fornecedor",
  esporte: "Esporte",
  consulta: "Consulta",
};

const ROLE_COLORS: Record<string, "default" | "secondary" | "outline"> = {
  admin: "default",
  tecnologia: "secondary",
  fornecedor: "secondary",
  esporte: "secondary",
  consulta: "outline",
};

export default function UsersPage() {
  const { user: currentUser, loading: authLoading } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [editingUser, setEditingUser] = useState<UserRow | null>(null);
  const [editRole, setEditRole] = useState<"admin" | "tecnologia" | "fornecedor" | "esporte" | "consulta">("fornecedor");
  const [editSupplierId, setEditSupplierId] = useState<string>("");
  const [editActive, setEditActive] = useState(true);
  const [editName, setEditName] = useState("");
  // Create user state
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"admin" | "tecnologia" | "fornecedor" | "esporte" | "consulta">("fornecedor");
  const [newSupplierId, setNewSupplierId] = useState<string>("");
  const [newMustChange, setNewMustChange] = useState(true);
  const [newSendWelcome, setNewSendWelcome] = useState(true);

  const utils = trpc.useUtils();

  const { data: users, isLoading } = trpc.users.list.useQuery(undefined, {
    enabled: !authLoading && currentUser?.role === "admin",
  });

  const { data: suppliers } = trpc.suppliers.list.useQuery(undefined, {
    enabled: !authLoading && currentUser?.role === "admin",
  });

  const createUser = trpc.auth.createUser.useMutation();

  const updateUser = trpc.users.update.useMutation({
    onSuccess: () => {
      toast.success("Usuário atualizado com sucesso!");
      utils.users.list.invalidate();
      setEditingUser(null);
    },
    onError: (error) => {
      toast.error(error.message || "Erro ao atualizar usuário");
    },
  });

  const filteredUsers = useMemo(() => {
    if (!users) return [];
    return users.filter((u) => {
      const matchesSearch =
        !searchTerm ||
        (u.name ?? "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (u.email ?? "").toLowerCase().includes(searchTerm.toLowerCase());
      const matchesRole = roleFilter === "ALL" || u.role === roleFilter;
      return matchesSearch && matchesRole;
    });
  }, [users, searchTerm, roleFilter]);

  const openEditDialog = (u: UserRow) => {
    setEditingUser(u);
    setEditRole(u.role);
    setEditSupplierId(u.supplierId?.toString() ?? "NONE");
    setEditActive(u.active);
    setEditName(u.name ?? "");
  };

  const handleSave = () => {
    if (!editingUser) return;
    updateUser.mutate({
      userId: editingUser.id,
      name: editName.trim() || undefined,
      role: editRole,
      supplierId: editSupplierId === "NONE" ? null : Number(editSupplierId),
      active: editActive,
    });
  };

  // Stats
  const stats = useMemo(() => {
    if (!users) return { total: 0, admins: 0, tecnologias: 0, fornecedores: 0, esportes: 0, consultas: 0, inactive: 0 };
    return {
      total: users.length,
      admins: users.filter((u) => u.role === "admin").length,
      tecnologias: users.filter((u) => u.role === "tecnologia").length,
      fornecedores: users.filter((u) => u.role === "fornecedor").length,
      esportes: users.filter((u) => u.role === "esporte").length,
      consultas: users.filter((u) => u.role === "consulta").length,
      inactive: users.filter((u) => !u.active).length,
    };
  }, [users]);

  if (authLoading) {
    return (
        <div className="flex items-center justify-center h-96">
          <div className="text-muted-foreground">Carregando...</div>
        </div>
    );
  }

  if (currentUser?.role !== "admin") {
    return (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>Acesso restrito a administradores.</AlertDescription>
        </Alert>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Gestão de Usuários</h1>
            <p className="text-muted-foreground">
              Gerencie perfis, vínculos com fornecedores e status de acesso
            </p>
          </div>
          {currentUser?.role === 'admin' && (
            <Button onClick={() => setShowCreateDialog(true)} className="shrink-0">
              <UserPlus className="h-4 w-4 mr-2" />
              Novo Usuário
            </Button>
          )}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <Users className="h-8 w-8 text-primary" />
                <div>
                  <div className="text-2xl font-bold">{stats.total}</div>
                  <div className="text-sm text-muted-foreground">Total</div>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-8 w-8 text-blue-500" />
                <div>
                  <div className="text-2xl font-bold">{stats.admins}</div>
                  <div className="text-sm text-muted-foreground">Admins</div>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <Building2 className="h-8 w-8 text-green-500" />
                <div>
                  <div className="text-2xl font-bold">{stats.fornecedores}</div>
                  <div className="text-sm text-muted-foreground">Fornecedores</div>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <Eye className="h-8 w-8 text-orange-500" />
                <div>
                  <div className="text-2xl font-bold">{stats.consultas}</div>
                  <div className="text-sm text-muted-foreground">Consulta</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card>
          <CardHeader>
            <CardTitle>Usuários Cadastrados</CardTitle>
            <CardDescription>
              {filteredUsers.length} de {users?.length ?? 0} usuários
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por nome ou email..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger className="w-full sm:w-48">
                  <SelectValue placeholder="Filtrar por perfil" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos os perfis</SelectItem>
                  <SelectItem value="admin">Administrador</SelectItem>
                  <SelectItem value="tecnologia">Tecnologia</SelectItem>
                  <SelectItem value="fornecedor">Fornecedor</SelectItem>
                  <SelectItem value="esporte">Esporte</SelectItem>
                  <SelectItem value="consulta">Consulta</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {isLoading ? (
              <div className="text-center py-8 text-muted-foreground">Carregando usuários...</div>
            ) : filteredUsers.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">Nenhum usuário encontrado</div>
            ) : (
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nome / Email</TableHead>
                      <TableHead>Perfil</TableHead>
                      <TableHead>Fornecedor</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Último Acesso</TableHead>
                      <TableHead className="text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers.map((u) => (
                      <TableRow key={u.id} data-inactive={!u.active} style={!u.active ? { opacity: 0.5 } : undefined}>
                        <TableCell>
                          <div className="font-medium">{u.name ?? "—"}</div>
                          <div className="text-sm text-muted-foreground">{u.email ?? "—"}</div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={ROLE_COLORS[u.role]}>
                            {ROLE_LABELS[u.role]}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {u.supplierName ? (
                            <span className="text-sm">{u.supplierName}</span>
                          ) : (
                            <span className="text-sm text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={u.active ? "default" : "destructive"}>
                            {u.active ? "Ativo" : "Inativo"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground">
                            {new Date(u.lastSignedIn).toLocaleDateString("pt-BR")}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditDialog(u as UserRow)}
                            disabled={u.id === currentUser?.id}
                            title={u.id === currentUser?.id ? "Você não pode editar sua própria conta aqui" : "Editar usuário"}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edit Dialog */}
      <Dialog open={!!editingUser} onOpenChange={(open) => !open && setEditingUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Usuário</DialogTitle>
            <DialogDescription>
              {editingUser?.name ?? editingUser?.email ?? "Usuário"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Nome do usuário"
              />
            </div>

            <div className="space-y-2">
              <Label>Perfil de Acesso</Label>
              <Select value={editRole} onValueChange={(v) => setEditRole(v as typeof editRole)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Administrador</SelectItem>
                  <SelectItem value="tecnologia">Tecnologia</SelectItem>
                  <SelectItem value="fornecedor">Fornecedor</SelectItem>
                  <SelectItem value="esporte">Esporte</SelectItem>
                  <SelectItem value="consulta">Consulta (somente leitura)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {editRole === "admin" && "Acesso total: pode gerenciar eventos, usuários e credenciamentos."}
                {editRole === "tecnologia" && "Pode gerenciar usuários, eventos e fornecedores, mas não aprova credenciamentos."}
                {editRole === "fornecedor" && "Pode cadastrar colaboradores e veículos nos eventos vinculados."}
                {editRole === "esporte" && "Pode cadastrar colaboradores e veículos nos eventos vinculados (perfil Esporte)."}
                {editRole === "consulta" && "Apenas visualização. Não pode criar ou editar dados."}
              </p>
            </div>

            <div className="space-y-2">
              <Label>Fornecedor Vinculado</Label>
              <Select value={editSupplierId} onValueChange={setEditSupplierId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um fornecedor..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">Nenhum</SelectItem>
                  {suppliers?.map((s) => (
                    <SelectItem key={s.id} value={s.id.toString()}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Obrigatório para perfis "Fornecedor" e "Esporte". Define quais eventos o usuário pode acessar.
              </p>
            </div>

            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div>
                <div className="font-medium">Conta Ativa</div>
                <div className="text-sm text-muted-foreground">
                  Usuários inativos não conseguem fazer login
                </div>
              </div>
              <Switch
                checked={editActive}
                onCheckedChange={setEditActive}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingUser(null)}>
              Cancelar
            </Button>
            <Button onClick={handleSave} disabled={updateUser.isPending}>
              {updateUser.isPending ? "Salvando..." : "Salvar Alterações"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Create User Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Novo Usuário</DialogTitle>
            <DialogDescription>Crie um usuário com email e senha para acesso ao sistema.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Nome completo</Label>
              <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Nome do usuário" />
            </div>
            <div className="space-y-1">
              <Label>Email</Label>
              <Input type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} placeholder="email@exemplo.com" />
            </div>
            <div className="space-y-1">
              <Label>Senha inicial</Label>
              <Input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="Mínimo 8 caracteres" />
            </div>
            <div className="space-y-1">
              <Label>Perfil</Label>
              <Select value={newRole} onValueChange={v => setNewRole(v as typeof newRole)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Administrador</SelectItem>
                  <SelectItem value="tecnologia">Tecnologia</SelectItem>
                  <SelectItem value="fornecedor">Fornecedor</SelectItem>
                  <SelectItem value="esporte">Esporte</SelectItem>
                  <SelectItem value="consulta">Consulta</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {(newRole === "fornecedor" || newRole === "esporte") && (
              <div className="space-y-1">
                <Label>Fornecedor</Label>
                <Select value={newSupplierId} onValueChange={setNewSupplierId}>
                  <SelectTrigger><SelectValue placeholder="Selecione o fornecedor" /></SelectTrigger>
                  <SelectContent>
                    {suppliers?.map(s => (
                      <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="flex items-center gap-3">
              <Switch checked={newMustChange} onCheckedChange={setNewMustChange} id="mustChange" />
              <Label htmlFor="mustChange" className="cursor-pointer">Exigir troca de senha no primeiro acesso</Label>
            </div>
            <div className="flex items-center gap-3">
              <Switch checked={newSendWelcome} onCheckedChange={setNewSendWelcome} id="sendWelcome" />
              <Label htmlFor="sendWelcome" className="cursor-pointer">Enviar email de boas-vindas com credenciais</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>Cancelar</Button>
            <Button
              onClick={() => {
                if (!newName.trim() || !newEmail.trim() || newPassword.length < 8) {
                  toast.error("Preencha todos os campos. A senha deve ter no mínimo 8 caracteres.");
                  return;
                }
                createUser.mutate({
                  name: newName,
                  email: newEmail,
                  password: newPassword,
                  role: newRole,
                  supplierId: newSupplierId ? Number(newSupplierId) : null,
                  mustChangePassword: newMustChange,
                  sendWelcomeEmail: newSendWelcome,
                  loginUrl: `${window.location.origin}/login`,
                }, {
                  onSuccess: (data) => {
                    if (newSendWelcome) {
                      toast.success(data.emailSent ? "Usuário criado e email enviado!" : "Usuário criado (email não pôde ser enviado)");
                    } else {
                      toast.success("Usuário criado com sucesso!");
                    }
                    setShowCreateDialog(false);
                    setNewName(""); setNewEmail(""); setNewPassword("");
                    setNewRole("fornecedor" as typeof newRole); setNewSupplierId(""); setNewMustChange(true); setNewSendWelcome(true);
                    utils.users.list.invalidate();
                  },
                  onError: (err) => toast.error(err.message || "Erro ao criar usuário"),
                });
              }}
              disabled={createUser.isPending}
            >
              {createUser.isPending ? "Criando..." : "Criar Usuário"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
