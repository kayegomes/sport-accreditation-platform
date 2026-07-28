import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar, Users, CheckCircle, Clock } from "lucide-react";

export default function Home() {
  const { user } = useAuth();
  const { data: stats, isLoading } = trpc.dashboard.stats.useQuery();

  const isSupplierOrEsporte = user?.role === 'fornecedor' || user?.role === 'esporte';

  const eventsLabel = isSupplierOrEsporte ? 'Eventos Liberados' : 'Total de Eventos';
  const eventsSubtitle = isSupplierOrEsporte ? 'Eventos vinculados ao seu fornecedor' : 'Todos os eventos cadastrados';
  const collaboratorsLabel = isSupplierOrEsporte ? 'Meus Colaboradores' : 'Total de Colaboradores';
  const collaboratorsSubtitle = isSupplierOrEsporte ? 'Cadastrados pelo seu fornecedor' : 'Cadastrados no sistema';

  const roleLabel: Record<string, string> = {
    admin: 'Administrador',
    tecnologia: 'Tecnologia',
    fornecedor: 'Fornecedor',
    esporte: 'Esporte',
    consulta: 'Consulta',
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground">Carregando estatísticas...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">
          Bem-vindo, {user?.name || 'Usuário'}!
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{eventsLabel}</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalEvents || 0}</div>
            <p className="text-xs text-muted-foreground">
              {eventsSubtitle}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Eventos Ativos</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.activeEvents || 0}</div>
            <p className="text-xs text-muted-foreground">
              Em andamento ou verificação
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Eventos Concluídos</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.completedEvents || 0}</div>
            <p className="text-xs text-muted-foreground">
              Finalizados com sucesso
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{collaboratorsLabel}</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalCollaborators || 0}</div>
            <p className="text-xs text-muted-foreground">
              {collaboratorsSubtitle}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Sobre o Sistema</CardTitle>
            <CardDescription>
              Plataforma de Credenciamento Esporte Globo
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Sistema completo para gestão de credenciamento de colaboradores em eventos esportivos.
            </p>
            <div className="space-y-1">
              <p className="text-sm"><strong>Perfil:</strong> {roleLabel[user?.role || ''] || user?.role}</p>
              <p className="text-sm"><strong>Email:</strong> {user?.email}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Funcionalidades</CardTitle>
            <CardDescription>
              Principais recursos disponíveis
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>✓ Gestão completa de eventos esportivos</li>
              <li>✓ Cadastro e controle de colaboradores</li>
              <li>✓ Sistema de credenciamento automatizado</li>
              <li>✓ Exportação de dados em Excel</li>
              <li>✓ Logs de auditoria completos</li>
              <li>✓ Consulta pública de credenciamento</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
